// Stub Display's GLB loader: the real one awaits a bloom prewarm + DRACO setup that throws
// WebGL-free in jsdom. `buildModelToken` builds (and registers) the token's `THREE.Group`
// synchronously before this resolves, so a never-resolving promise is enough to exercise the
// model branch. Only the per-token-model test calls it; the other tests never load a model.
vi.mock('ultimatedarktowerdisplay/physics', () => ({
  loadSkullModel: () => new Promise(() => {}),
}));

import * as THREE from 'three';
import { Tower3DView } from 'ultimatedarktowerdisplay';
import type { PointerTarget } from 'ultimatedarktowerdisplay';
import { attachBoard3D } from '../src/plugin/index';
import type { Board3DHandle, TokenSelection } from '../src/plugin/index';
import { createDefaultBoardState, createLocationPickStore } from '../src/index';
import type { BoardState, BoardFocus } from '../src/index';

// M3 integration smoke: the plugin attaches to a REAL Tower3DView (Display's dist,
// running WebGL-free against the ported three/addons/gsap mocks) and exercises the
// ScenePlugin seam end-to-end. No pixel assertions.

const TEST_MODEL_URL = 'mock://tower.glb';

/** A state with one token per kind at known spotted locations (6 sprites total). */
function makeState(): BoardState {
  const state = createDefaultBoardState();
  state.tokens['h1'] = { id: 'h1', typeId: 'hero', location: 'Broken Lands', art: 'h1' }; // hero spot → 1
  state.tokens['f1'] = {
    id: 'f1',
    typeId: 'foe',
    location: 'Broken Lands',
    art: 'Brigands',
    data: { status: 'ready' },
  }; // foe spot → 1
  state.tokens['marker:Broken Lands:wasteland'] = {
    id: 'marker:Broken Lands:wasteland',
    typeId: 'marker',
    location: 'Broken Lands',
    art: 'wasteland',
  }; // marker spot → 1
  state.tokens['skull:Dayside'] = {
    id: 'skull:Dayside',
    typeId: 'skull',
    location: 'Dayside',
    n: 2,
  }; // skull spot → 2
  state.tokens["monument:Egan's End"] = {
    id: "monument:Egan's End",
    typeId: 'monument',
    location: "Egan's End",
    art: 'argent-oak',
  }; // building spot → 1
  return state;
}
const EXPECTED_TOKENS = 6;

function tokensOf(target: PointerTarget): THREE.Object3D[] {
  return typeof target.objects === 'function' ? target.objects() : target.objects;
}

/** The model loads asynchronously (awaits bloom prewarm); yield to drain microtasks. */
async function flushModelLoad(): Promise<void> {
  for (let i = 0; i < 5; i++) await Promise.resolve();
}

describe('Board3DPlugin ↔ Tower3DView integration', () => {
  let container: HTMLElement;
  let view: Tower3DView;
  let handle: Board3DHandle | undefined;
  let pointerSpy: vi.SpyInstance;

  beforeEach(() => {
    container = document.createElement('div');
    document.body.appendChild(container);
    pointerSpy = vi.spyOn(Tower3DView.prototype, 'registerPointerTarget');
  });

  afterEach(() => {
    handle?.dispose();
    handle = undefined;
    view?.dispose();
    pointerSpy.mockRestore();
    container.remove();
  });

  function registeredTarget(): PointerTarget {
    expect(pointerSpy).toHaveBeenCalledTimes(1);
    return pointerSpy.mock.calls[0][0] as PointerTarget;
  }

  it('places one billboard per token on the disc after the model loads', async () => {
    view = new Tower3DView(container, { modelUrl: TEST_MODEL_URL });
    handle = attachBoard3D(view, { boardState: makeState(), assetBaseUrl: './tokens/' });
    await flushModelLoad();

    const tokens = tokensOf(registeredTarget());
    expect(tokens.length).toBe(EXPECTED_TOKENS);
    const kinds = new Set(tokens.map((t) => (t.userData.selection as TokenSelection).kind));
    expect(kinds).toEqual(new Set(['hero', 'foe', 'marker', 'building']));
  });

  it('renders a per-token tokenArt.model3d as a Group (vs the default Sprite), preferred over resolveTokenModel', async () => {
    view = new Tower3DView(container, { modelUrl: TEST_MODEL_URL });
    handle = attachBoard3D(view, {
      boardState: makeState(),
      assetBaseUrl: './tokens/',
      // The callback returns null for everything; the per-token table must still drive the model.
      resolveTokenModel: () => null,
      tokenArt: { foe: { Brigands: { model3d: { url: 'mock://foe.glb' } } } },
    });
    await flushModelLoad();

    const tokens = tokensOf(registeredTarget());
    const foe = tokens.find((t) => (t.userData.selection as TokenSelection).kind === 'foe');
    const hero = tokens.find((t) => (t.userData.selection as TokenSelection).kind === 'hero');
    expect(foe).toBeInstanceOf(THREE.Group); // model token (the Group is built synchronously)
    expect(hero).toBeInstanceOf(THREE.Sprite); // no entry → default sprite billboard
  });

  it('renders its own board + hides Display’s placeholder only when boardImageUrl is set', async () => {
    const discSpy = vi.spyOn(Tower3DView.prototype, 'setBoardDiscEnabled');

    // No boardImageUrl → Display's board stays visible, no own-board mesh.
    view = new Tower3DView(container, { modelUrl: TEST_MODEL_URL });
    handle = attachBoard3D(view, { boardState: makeState() });
    await flushModelLoad();
    expect(discSpy).not.toHaveBeenCalled();
    discSpy.mockRestore();
  });

  it('with boardImageUrl, hides Display’s board and adds its own board mesh', async () => {
    const discSpy = vi.spyOn(Tower3DView.prototype, 'setBoardDiscEnabled');
    view = new Tower3DView(container, { modelUrl: TEST_MODEL_URL });
    handle = attachBoard3D(view, { boardState: makeState(), boardImageUrl: './board.png' });
    await flushModelLoad();
    expect(discSpy).toHaveBeenCalledWith(false);
    // The board mesh is a non-token child of the plugin group (tokens are the pointer set).
    const tokens = tokensOf(registeredTarget());
    const boardMesh = tokens[0]?.parent?.children.find(
      (c) => c instanceof THREE.Mesh && !tokens.includes(c),
    );
    expect(boardMesh).toBeInstanceOf(THREE.Mesh);
    discSpy.mockRestore();
  });

  it('re-places tokens on setBoardState', async () => {
    view = new Tower3DView(container, { modelUrl: TEST_MODEL_URL });
    handle = attachBoard3D(view, { boardState: makeState() });
    await flushModelLoad();
    const target = registeredTarget();
    expect(tokensOf(target).length).toBe(EXPECTED_TOKENS);

    handle.setBoardState(createDefaultBoardState()); // empty board
    expect(tokensOf(target).length).toBe(0);
  });

  it('emits the M2 TokenSelection on pointer-down and consumes the gesture', async () => {
    const selections: TokenSelection[] = [];
    view = new Tower3DView(container, { modelUrl: TEST_MODEL_URL });
    handle = attachBoard3D(view, {
      boardState: makeState(),
      onTokenSelect: (sel) => selections.push(sel),
    });
    await flushModelLoad();

    const target = registeredTarget();
    const hero = tokensOf(target).find(
      (t) => (t.userData.selection as TokenSelection).kind === 'hero',
    );
    expect(hero).toBeDefined();

    const consumed = target.onPointerDown?.(
      { object: hero } as unknown as THREE.Intersection,
      {} as PointerEvent,
    );
    expect(consumed).toBe(true); // suppress orbit / side-select
    expect(selections).toEqual([{ kind: 'hero', id: 'h1', location: 'Broken Lands' }]);
  });

  it('applies the initial camera config on model load without any setFocus call', async () => {
    const applyCamera = vi.spyOn(Tower3DView.prototype, 'applyCameraConfig');
    view = new Tower3DView(container, { modelUrl: TEST_MODEL_URL });
    handle = attachBoard3D(view, { boardState: makeState() });
    await flushModelLoad();

    // The isometric preset must be applied at startup so the camera matches the UI selection.
    expect(applyCamera).toHaveBeenCalledWith(
      expect.objectContaining({
        elevationFactor: 3,
        targetHeightFactor: -0.3,
        distanceFactor: 1.7,
      }),
    );
    applyCamera.mockRestore();
  });

  it('drives the camera from setFocus (kingdom → side, angle → CameraConfig)', async () => {
    const selectSide = vi.spyOn(Tower3DView.prototype, 'selectSide');
    const applyCamera = vi.spyOn(Tower3DView.prototype, 'applyCameraConfig');
    view = new Tower3DView(container, { modelUrl: TEST_MODEL_URL });
    handle = attachBoard3D(view, { boardState: makeState() });
    await flushModelLoad();

    handle.setFocus({ kingdom: 'east', angle: 'overhead' });
    expect(selectSide).toHaveBeenCalledWith('east');
    // Verify setFocus applied the overhead camera config (startup also calls applyCameraConfig,
    // so we check the specific overhead call rather than an exact invocation count).
    expect(applyCamera).toHaveBeenCalledWith(
      expect.objectContaining({ elevationFactor: 9 }), // overhead preset
    );
    selectSide.mockRestore();
    applyCamera.mockRestore();
  });

  it('reflects camera side changes back out as a focus change', async () => {
    const focuses: BoardFocus[] = [];
    view = new Tower3DView(container, { modelUrl: TEST_MODEL_URL });
    handle = attachBoard3D(view, {
      boardState: makeState(),
      onFocusChange: (f) => focuses.push(f),
    });
    await flushModelLoad();

    view.selectSide('south'); // camera is the focus source of truth
    expect(focuses.some((f) => f.kingdom === 'south')).toBe(true);
  });

  it('armed space-pick: a space click reports a location and consumes the gesture', async () => {
    const locationPick = createLocationPickStore();
    const picked: string[] = [];
    locationPick.subscribe((e) => e.type === 'picked' && picked.push(e.location));
    view = new Tower3DView(container, { modelUrl: TEST_MODEL_URL });
    handle = attachBoard3D(view, { boardState: makeState(), locationPick });
    await flushModelLoad();

    // A second pointer target (the space target) is registered only when space-pick is configured.
    expect(pointerSpy).toHaveBeenCalledTimes(2);
    const spaceTarget = pointerSpy.mock.calls[1][0] as PointerTarget;
    expect(tokensOf(spaceTarget).length).toBe(0); // disarmed → nothing to hit

    locationPick.arm({ kind: 'foe', label: 'Brigands (foe)', targets: 'all' });
    const disc = tokensOf(spaceTarget).find((d) => d.userData.location === 'Dayside');
    expect(disc).toBeDefined();
    const consumed = spaceTarget.onPointerDown?.(
      { object: disc } as unknown as THREE.Intersection,
      {} as PointerEvent,
    );
    expect(consumed).toBe(true);
    expect(picked).toEqual(['Dayside']);

    // A token stands for the space it's on.
    const tokens = pointerSpy.mock.calls[0][0] as PointerTarget;
    const token = tokensOf(tokens)[0];
    const { location } = token.userData.selection as TokenSelection;
    tokens.onPointerDown?.({ object: token } as unknown as THREE.Intersection, {} as PointerEvent);
    expect(picked).toEqual(['Dayside', location]);
  });

  it('armed skull pick exposes only building space targets', async () => {
    const locationPick = createLocationPickStore();
    view = new Tower3DView(container, { modelUrl: TEST_MODEL_URL });
    handle = attachBoard3D(view, { boardState: makeState(), locationPick });
    await flushModelLoad();
    const spaceTarget = pointerSpy.mock.calls[1][0] as PointerTarget;

    locationPick.arm({ kind: 'building', label: 'skull', targets: 'buildings' });
    const locs = new Set(tokensOf(spaceTarget).map((d) => d.userData.location as string));
    expect(locs.has('Dayside')).toBe(true); // a Bazaar
    expect(locs.has('Broken Lands')).toBe(false); // not a building
  });

  it('scales all three axes when a token is selected (not just x/y)', async () => {
    view = new Tower3DView(container, { modelUrl: TEST_MODEL_URL });
    handle = attachBoard3D(view, { boardState: makeState() });
    await flushModelLoad();

    const target = registeredTarget();
    const hero = tokensOf(target).find(
      (t) => (t.userData.selection as TokenSelection).kind === 'hero',
    ) as THREE.Sprite;
    const base = hero.userData.baseScale as THREE.Vector3;

    target.onPointerDown?.({ object: hero } as unknown as THREE.Intersection, {} as PointerEvent);

    // A model3d token is a real 3D Group — leaving z unscaled (a past bug) flattens it when
    // selected. Assert the z ratio matches x/y's, not just that x/y grew.
    const ratioX = hero.scale.x / base.x;
    const ratioZ = hero.scale.z / base.z;
    expect(ratioX).toBeGreaterThan(1);
    expect(ratioZ).toBeCloseTo(ratioX);
  });

  it('keeps the shape of a picture that isn’t square, also while selected', async () => {
    const load = vi.spyOn(THREE.TextureLoader.prototype, 'load').mockImplementation(((
      _url: string,
      onLoad?: (texture: unknown) => void,
    ) => {
      const texture = { image: { width: 758, height: 1024 }, dispose() {} };
      setTimeout(() => onLoad?.(texture));
      return texture;
    }) as never);
    try {
      view = new Tower3DView(container, { modelUrl: TEST_MODEL_URL });
      handle = attachBoard3D(view, { boardState: makeState(), assetBaseUrl: './tokens/' });
      await flushModelLoad();
      const target = registeredTarget();
      const foe = tokensOf(target).find(
        (t) => (t.userData.selection as TokenSelection).kind === 'foe',
      ) as THREE.Sprite;
      const { y } = foe.scale;
      await new Promise((loaded) => setTimeout(loaded, 5));
      expect(foe.scale.y).toBe(y);
      expect(foe.scale.x / foe.scale.y).toBeCloseTo(758 / 1024);

      target.onPointerDown?.({ object: foe } as unknown as THREE.Intersection, {} as PointerEvent);
      expect(foe.scale.y).toBeGreaterThan(y);
      expect(foe.scale.x / foe.scale.y).toBeCloseTo(758 / 1024);
    } finally {
      load.mockRestore();
    }
  });

  it('restores Display’s board disc on dispose after hiding it for boardImageUrl', async () => {
    const discSpy = vi.spyOn(Tower3DView.prototype, 'setBoardDiscEnabled');
    view = new Tower3DView(container, { modelUrl: TEST_MODEL_URL });
    handle = attachBoard3D(view, { boardState: makeState(), boardImageUrl: './board.png' });
    await flushModelLoad();
    expect(discSpy).toHaveBeenCalledWith(false);

    handle.dispose();
    handle = undefined; // already disposed
    expect(discSpy).toHaveBeenCalledWith(true);
    discSpy.mockRestore();
  });

  it('tears down cleanly on dispose', async () => {
    view = new Tower3DView(container, { modelUrl: TEST_MODEL_URL });
    handle = attachBoard3D(view, { boardState: makeState() });
    await flushModelLoad();
    const target = registeredTarget();
    expect(tokensOf(target).length).toBe(EXPECTED_TOKENS);

    handle.dispose();
    expect(tokensOf(target).length).toBe(0);
    handle = undefined; // already disposed
  });
});
