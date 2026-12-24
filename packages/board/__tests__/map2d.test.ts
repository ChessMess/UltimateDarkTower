import {
  BoardMap2D,
  BOARD_SPOTS,
  BOARD_IMAGE_INFO,
  createDefaultBoardState,
  createLocationPickStore,
} from '../src/index';
import type { BoardState, TokenSelection, DragMode } from '../src/index';

const IDENTITY_ROTATE = `rotate(0 ${BOARD_IMAGE_INFO.width / 2} ${BOARD_IMAGE_INFO.height / 2})`;

function spotOf(location: string, spotId: string): { x: number; y: number } {
  const spot = BOARD_SPOTS[location].find((s) => s.id === spotId);
  if (!spot) throw new Error(`no ${spotId} spot at ${location}`);
  return spot.at;
}

function populated(): BoardState {
  const s = createDefaultBoardState();
  // hero-1 (north, no art → fallback), foe-1 (north), foe-2 (east)
  s.tokens['hero-1'] = { id: 'hero-1', typeId: 'hero', location: 'Broken Lands', art: 'hero-1' };
  s.tokens['foe-1'] = {
    id: 'foe-1',
    typeId: 'foe',
    location: 'Dayside',
    art: 'Brigands',
    data: { status: 'ready' },
  };
  s.tokens['foe-2'] = {
    id: 'foe-2',
    typeId: 'foe',
    location: 'Big Sister',
    art: 'Dragons',
    data: { status: 'ready' },
  };
  return s;
}

function makeMap(
  onTokenSelect?: (s: TokenSelection) => void,
  dragMode?: DragMode,
): { map: BoardMap2D; host: HTMLElement } {
  const host = document.createElement('div');
  const map = new BoardMap2D(host, {
    assetBaseUrl: '/t/',
    boardImageUrl: '/board.png',
    onTokenSelect,
    dragMode,
  });
  return { map, host };
}

describe('BoardMap2D', () => {
  it('renders the board image base layer', () => {
    const { map, host } = makeMap();
    map.render(createDefaultBoardState());
    // The board image lives inside the rotate layer (so a drag-spin turns it with the tokens).
    const image = host.querySelector('svg .udt-board-rotate > image');
    expect(image).not.toBeNull();
    expect(image?.getAttribute('href')).toBe('/board.png');
  });

  it('places a foe at its anchor pixel with art from the convention', () => {
    const { map, host } = makeMap();
    map.render(populated());
    const foe = host.querySelector('.udt-token[data-kind="foe"][data-id="foe-1"]') as SVGGElement;
    expect(foe).not.toBeNull();
    const a = spotOf('Dayside', 'foe');
    const cx = a.x * BOARD_IMAGE_INFO.width;
    const cy = a.y * BOARD_IMAGE_INFO.height;
    const bx = BOARD_IMAGE_INFO.width / 2;
    const by = BOARD_IMAGE_INFO.height / 2;
    const deg = Math.round((Math.atan2(cy - by, cx - bx) * (180 / Math.PI) - 90) * 100) / 100;
    expect(foe.getAttribute('transform')).toBe(`translate(${cx} ${cy}) rotate(${deg})`);
    expect(foe.querySelector('image')?.getAttribute('href')).toBe('/t/foes/brigands-token.png');
  });

  it('renders heroes with the programmatic fallback (no hero art)', () => {
    const { map, host } = makeMap();
    map.render(populated());
    const hero = host.querySelector('.udt-token[data-kind="hero"]') as SVGGElement;
    expect(hero).not.toBeNull();
    expect(hero.querySelector('image')).toBeNull();
    expect(hero.querySelector('circle')).not.toBeNull();
  });

  it('uses a per-token tokenArt.image2d override for the 2D map (kebab-insensitive key)', () => {
    const host = document.createElement('div');
    const map = new BoardMap2D(host, {
      assetBaseUrl: '/t/',
      // `image3d` must NOT affect 2D; the lowercase key matches the `Brigands` foe type.
      tokenArt: {
        foe: {
          brigands: { image2d: '/custom/brigands-2d.png', image3d: '/custom/brigands-3d.png' },
        },
      },
    });
    map.render(populated());
    const foe = host.querySelector('.udt-token[data-kind="foe"][data-id="foe-1"]') as SVGGElement;
    expect(foe.querySelector('image')?.getAttribute('href')).toBe('/custom/brigands-2d.png');
    // A foe without an entry still uses the default convention (2D → official flat icon).
    const dragons = host.querySelector(
      '.udt-token[data-kind="foe"][data-id="foe-2"]',
    ) as SVGGElement;
    expect(dragons.querySelector('image')?.getAttribute('href')).toBe('/t/foes/dragon-token.png');
  });

  it('renders hero art from a tokenArt override (id with no roster-default art)', () => {
    const host = document.createElement('div');
    const map = new BoardMap2D(host, {
      tokenArt: { hero: { 'hero-1': { image2d: '/heroes/hero-1.png' } } },
    });
    map.render(populated());
    const hero = host.querySelector('.udt-token[data-kind="hero"]') as SVGGElement;
    expect(hero.querySelector('image')?.getAttribute('href')).toBe('/heroes/hero-1.png');
    expect(hero.querySelector('.udt-token-fallback')).toBeNull();
    expect(hero.querySelector('.udt-token-backing')).not.toBeNull();
  });

  it('selects a building with nothing on it', () => {
    const picked: TokenSelection[] = [];
    const { map, host } = makeMap((s) => picked.push(s));
    map.render(createDefaultBoardState());
    host
      .querySelector('.udt-token[data-kind="building"][data-location="Dayside"] > circle')
      ?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    expect(picked).toEqual([{ kind: 'building', id: 'Dayside', location: 'Dayside' }]);
    expect(
      host.querySelector('.udt-token[data-kind="building"][data-location="Bone Hills"]'),
    ).toBeNull();
  });

  it('renders a quest marker as its own kind with the official art; unknown quests fall back to a disc', () => {
    const { map, host } = makeMap();
    const s = populated();
    s.tokens['quest:Radiant Mountains:main-goal'] = {
      id: 'quest:Radiant Mountains:main-goal',
      typeId: 'quest',
      location: 'Radiant Mountains',
      art: 'main-goal',
    };
    s.tokens['quest:Broken Lands:some-custom-quest'] = {
      id: 'quest:Broken Lands:some-custom-quest',
      typeId: 'quest',
      location: 'Broken Lands',
      art: 'some-custom-quest',
    };
    map.render(s);
    // A shipped quest marker renders its `quests/<id>.png` art (assetBaseUrl '/t/').
    const mainGoal = host.querySelector(
      '.udt-token[data-kind="quest"][data-id="main-goal"]',
    ) as SVGGElement;
    expect(mainGoal).not.toBeNull();
    expect(mainGoal.querySelector('image')?.getAttribute('href')).toBe('/t/quests/main-goal.png');
    // A quest id with no official art → programmatic gold disc, never a broken request.
    const custom = host.querySelector(
      '.udt-token[data-kind="quest"][data-id="some-custom-quest"]',
    ) as SVGGElement;
    expect(custom.querySelector('image')).toBeNull();
    expect(custom.querySelector('circle')).not.toBeNull();
  });

  it('fires onTokenSelect and draws a selection ring on click', () => {
    const onTokenSelect = vi.fn();
    const { map, host } = makeMap(onTokenSelect);
    map.render(populated());
    const foe = host.querySelector('.udt-token[data-kind="foe"][data-id="foe-1"]') as SVGGElement;
    foe.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    expect(onTokenSelect).toHaveBeenCalledWith({ kind: 'foe', id: 'foe-1', location: 'Dayside' });
    expect(host.querySelector('.udt-selection-ring')).not.toBeNull();
  });

  it('narrows the viewBox to a kingdom on focus', () => {
    const { map, host } = makeMap();
    map.render(createDefaultBoardState(), { kingdom: 'all', angle: 'overhead' });
    const full = host.querySelector('svg')?.getAttribute('viewBox');
    expect(full).toBe(`0 0 ${BOARD_IMAGE_INFO.width} ${BOARD_IMAGE_INFO.height}`);
    map.render(createDefaultBoardState(), { kingdom: 'north', angle: 'overhead' });
    const narrowed = host.querySelector('svg')?.getAttribute('viewBox');
    expect(narrowed).not.toBe(full);
  });

  it('wheel zooms in (shrinks the viewBox); double-click resets to base', () => {
    const { map, host } = makeMap();
    map.render(createDefaultBoardState());
    const svg = host.querySelector('svg') as SVGSVGElement;
    const base = svg.getAttribute('viewBox');
    expect(base).toBe(`0 0 ${BOARD_IMAGE_INFO.width} ${BOARD_IMAGE_INFO.height}`);

    // jsdom getBoundingClientRect() is all-zero → the handler centers on (0.5, 0.5).
    svg.dispatchEvent(new WheelEvent('wheel', { deltaY: -100, bubbles: true, cancelable: true }));
    const zoomed = svg.getAttribute('viewBox') as string;
    expect(zoomed).not.toBe(base);
    const [, , w] = zoomed.split(' ').map(Number);
    expect(w).toBeLessThan(BOARD_IMAGE_INFO.width); // zoomed in

    svg.dispatchEvent(new MouseEvent('dblclick', { bubbles: true }));
    expect(svg.getAttribute('viewBox')).toBe(base);
  });

  it('wheel never zooms out past the base view', () => {
    const { map, host } = makeMap();
    map.render(createDefaultBoardState());
    const svg = host.querySelector('svg') as SVGSVGElement;
    const base = svg.getAttribute('viewBox');
    svg.dispatchEvent(new WheelEvent('wheel', { deltaY: 100, bubbles: true, cancelable: true }));
    expect(svg.getAttribute('viewBox')).toBe(base); // already fully out → unchanged
  });

  it('enableZoom: false ignores the wheel', () => {
    const host = document.createElement('div');
    const map = new BoardMap2D(host, { boardImageUrl: '/b.png', enableZoom: false });
    map.render(createDefaultBoardState());
    const svg = host.querySelector('svg') as SVGSVGElement;
    const base = svg.getAttribute('viewBox');
    svg.dispatchEvent(new WheelEvent('wheel', { deltaY: -100, bubbles: true, cancelable: true }));
    expect(svg.getAttribute('viewBox')).toBe(base);
  });

  it('zoomBy zooms without a wheel event (the button equivalent), and clamps like the wheel', () => {
    const { map, host } = makeMap();
    map.render(createDefaultBoardState());
    const svg = host.querySelector('svg') as SVGSVGElement;
    const base = svg.getAttribute('viewBox') as string;

    map.zoomBy(0.5); // zoom in
    const zoomed = svg.getAttribute('viewBox') as string;
    expect(zoomed).not.toBe(base);
    const [, , w] = zoomed.split(' ').map(Number);
    expect(w).toBeLessThan(BOARD_IMAGE_INFO.width);

    map.zoomBy(4); // zoom back out past the base → collapses to exactly the base string
    expect(svg.getAttribute('viewBox')).toBe(base);
  });

  it('zoomBy respects enableZoom: false (it is an explicit call, not gated on the option) and maxZoom', () => {
    const host = document.createElement('div');
    const map = new BoardMap2D(host, {
      boardImageUrl: '/b.png',
      enableZoom: false,
      maxZoom: 2,
    });
    map.render(createDefaultBoardState());
    const svg = host.querySelector('svg') as SVGSVGElement;

    map.zoomBy(0.1); // way past maxZoom=2 → clamps to base.w / 2
    const [, , w] = (svg.getAttribute('viewBox') as string).split(' ').map(Number);
    expect(w).toBeCloseTo(BOARD_IMAGE_INFO.width / 2);
  });

  it('onZoomChange fires on wheel/zoomBy/resetView, but not for a pure pan (width unchanged)', () => {
    const onZoomChange = vi.fn();
    const host = document.createElement('div');
    const map = new BoardMap2D(host, {
      boardImageUrl: '/b.png',
      dragMode: 'pan',
      onZoomChange,
    });
    map.render(createDefaultBoardState());
    expect(onZoomChange).toHaveBeenLastCalledWith(100); // initial render: unzoomed
    onZoomChange.mockClear();

    const svg = host.querySelector('svg') as SVGSVGElement;
    svg.dispatchEvent(new WheelEvent('wheel', { deltaY: -100, bubbles: true, cancelable: true }));
    expect(onZoomChange).toHaveBeenCalledTimes(1);
    expect(onZoomChange.mock.calls[0][0]).toBeGreaterThan(100);
    onZoomChange.mockClear();

    // A pan-drag (width unchanged) must not spam the callback on every mousemove.
    svg.dispatchEvent(
      new MouseEvent('mousedown', { button: 0, clientX: 0, clientY: 0, bubbles: true }),
    );
    document.dispatchEvent(new MouseEvent('mousemove', { clientX: 40, clientY: 40 }));
    document.dispatchEvent(new MouseEvent('mouseup', {}));
    expect(onZoomChange).not.toHaveBeenCalled();

    map.resetView();
    expect(onZoomChange).toHaveBeenCalledWith(100);
  });

  it('a pan-drag suppresses the trailing token-select click', () => {
    const onTokenSelect = vi.fn();
    const { map, host } = makeMap(onTokenSelect, 'pan'); // pan mode (default is rotate)
    map.render(populated());
    const svg = host.querySelector('svg') as SVGSVGElement;
    // Zoom in first — panning the base view is a no-op (drag only engages when zoomed).
    svg.dispatchEvent(new WheelEvent('wheel', { deltaY: -100, bubbles: true, cancelable: true }));

    // A drag past the threshold; mousemove/mouseup go to `document` (the panel-drag idiom).
    const foe = host.querySelector('.udt-token[data-kind="foe"][data-id="foe-1"]') as SVGGElement;
    svg.dispatchEvent(
      new MouseEvent('mousedown', { button: 0, clientX: 0, clientY: 0, bubbles: true }),
    );
    document.dispatchEvent(new MouseEvent('mousemove', { clientX: 50, clientY: 50 }));
    document.dispatchEvent(new MouseEvent('mouseup', {}));
    foe.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    expect(onTokenSelect).not.toHaveBeenCalled();

    // A subsequent plain click (no drag) still selects.
    foe.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    expect(onTokenSelect).toHaveBeenCalledTimes(1);
  });

  it('a drag whose mouseup lands off-map does not permanently swallow the next click (regression)', async () => {
    const onTokenSelect = vi.fn();
    const { map, host } = makeMap(onTokenSelect, 'pan');
    map.render(populated());
    const svg = host.querySelector('svg') as SVGSVGElement;
    svg.dispatchEvent(new WheelEvent('wheel', { deltaY: -100, bubbles: true, cancelable: true }));

    // A drag past the threshold, but no trailing `click` is fired on the svg at all — this is
    // what happens when the mouseup lands outside the map, so the browser never dispatches a
    // click into the svg's listener (only that listener clears `suppressClick`).
    svg.dispatchEvent(
      new MouseEvent('mousedown', { button: 0, clientX: 0, clientY: 0, bubbles: true }),
    );
    document.dispatchEvent(new MouseEvent('mousemove', { clientX: 50, clientY: 50 }));
    document.dispatchEvent(new MouseEvent('mouseup', {}));

    // Let the fallback timer clear the flag (it runs after any same-gesture click would have).
    await new Promise((resolve) => setTimeout(resolve, 0));

    const foe = host.querySelector('.udt-token[data-kind="foe"][data-id="foe-1"]') as SVGGElement;
    foe.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    expect(onTokenSelect).toHaveBeenCalledTimes(1); // a later, unrelated click still selects
  });

  it('default drag-spins the board: rotate-layer transform changes and the trailing click is suppressed', () => {
    const onTokenSelect = vi.fn();
    const { map, host } = makeMap(onTokenSelect); // default dragMode: 'rotate'
    map.render(populated());
    const svg = host.querySelector('svg') as SVGSVGElement;
    const rotateLayer = host.querySelector('.udt-board-rotate') as SVGGElement;
    expect(rotateLayer).not.toBeNull();
    expect(rotateLayer.getAttribute('transform')).toBe(IDENTITY_ROTATE); // identity at rest

    // jsdom getBoundingClientRect() is all-zero → the pivot collapses to (0,0); a drag from
    // (10,0) to (0,10) sweeps a 90° angle about it, so the board spins.
    const foe = host.querySelector('.udt-token[data-kind="foe"][data-id="foe-1"]') as SVGGElement;
    svg.dispatchEvent(
      new MouseEvent('mousedown', { button: 0, clientX: 10, clientY: 0, bubbles: true }),
    );
    document.dispatchEvent(new MouseEvent('mousemove', { clientX: 0, clientY: 10 }));
    document.dispatchEvent(new MouseEvent('mouseup', {}));
    expect(rotateLayer.getAttribute('transform')).not.toBe(IDENTITY_ROTATE);

    // The drag swallows the trailing click (no selection); a later plain click still selects.
    foe.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    expect(onTokenSelect).not.toHaveBeenCalled();
    foe.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    expect(onTokenSelect).toHaveBeenCalledTimes(1);
  });

  it('resetView clears the spin; setDragMode("pan") stops spinning on drag', () => {
    const { map, host } = makeMap();
    map.render(populated());
    const svg = host.querySelector('svg') as SVGSVGElement;
    const rotateLayer = host.querySelector('.udt-board-rotate') as SVGGElement;

    const spin = (): void => {
      svg.dispatchEvent(
        new MouseEvent('mousedown', { button: 0, clientX: 10, clientY: 0, bubbles: true }),
      );
      document.dispatchEvent(new MouseEvent('mousemove', { clientX: 0, clientY: 10 }));
      document.dispatchEvent(new MouseEvent('mouseup', {}));
    };

    spin();
    expect(rotateLayer.getAttribute('transform')).not.toBe(IDENTITY_ROTATE);

    map.resetView();
    expect(rotateLayer.getAttribute('transform')).toBe(IDENTITY_ROTATE);

    // In pan mode a drag at base zoom is a no-op, so the board no longer spins.
    map.setDragMode('pan');
    spin();
    expect(rotateLayer.getAttribute('transform')).toBe(IDENTITY_ROTATE);
  });

  it('middle-button drag runs the OTHER action: no spin in spin mode', () => {
    const { map, host } = makeMap(); // default dragMode: 'rotate'
    map.render(populated());
    const svg = host.querySelector('svg') as SVGSVGElement;
    const rotateLayer = host.querySelector('.udt-board-rotate') as SVGGElement;
    // Middle-button (button 1) → pan, not spin, so the rotate transform is untouched.
    svg.dispatchEvent(
      new MouseEvent('mousedown', {
        button: 1,
        clientX: 10,
        clientY: 0,
        bubbles: true,
        cancelable: true,
      }),
    );
    document.dispatchEvent(new MouseEvent('mousemove', { clientX: 0, clientY: 10 }));
    document.dispatchEvent(new MouseEvent('mouseup', {}));
    expect(rotateLayer.getAttribute('transform')).toBe(IDENTITY_ROTATE);
  });

  it('middle-button drag runs the OTHER action: spins while in pan mode', () => {
    const { map, host } = makeMap(undefined, 'pan');
    map.render(populated());
    const svg = host.querySelector('svg') as SVGSVGElement;
    const rotateLayer = host.querySelector('.udt-board-rotate') as SVGGElement;
    expect(rotateLayer.getAttribute('transform')).toBe(IDENTITY_ROTATE);
    // Middle-button press-and-hold → spin even though the active mode is pan.
    svg.dispatchEvent(
      new MouseEvent('mousedown', {
        button: 1,
        clientX: 10,
        clientY: 0,
        bubbles: true,
        cancelable: true,
      }),
    );
    document.dispatchEvent(new MouseEvent('mousemove', { clientX: 0, clientY: 10 }));
    document.dispatchEvent(new MouseEvent('mouseup', {}));
    expect(rotateLayer.getAttribute('transform')).not.toBe(IDENTITY_ROTATE);
  });

  it('focus change resets a manual zoom', () => {
    const { map, host } = makeMap();
    map.render(createDefaultBoardState(), { kingdom: 'all', angle: 'overhead' });
    const svg = host.querySelector('svg') as SVGSVGElement;
    svg.dispatchEvent(new WheelEvent('wheel', { deltaY: -100, bubbles: true, cancelable: true }));
    expect(svg.getAttribute('viewBox')).not.toBe(
      `0 0 ${BOARD_IMAGE_INFO.width} ${BOARD_IMAGE_INFO.height}`,
    );
    // Re-render at a new focus → fresh svg at the kingdom base, manual zoom dropped.
    map.render(createDefaultBoardState(), { kingdom: 'north', angle: 'overhead' });
    const next = host.querySelector('svg') as SVGSVGElement;
    expect(map.resetView).toBeDefined();
    // The new view is the (non-full) kingdom base, i.e. not a zoomed-in fraction of it.
    expect(next.getAttribute('viewBox')).not.toBe(svg.getAttribute('viewBox'));
  });

  it('dispose() empties the container', () => {
    const { map, host } = makeMap();
    map.render(populated());
    expect(host.childNodes.length).toBeGreaterThan(0);
    map.dispose();
    expect(host.childNodes.length).toBe(0);
  });

  it('armed space-pick: a space click reports a location; disarmed leaves token-select intact', () => {
    const locationPick = createLocationPickStore();
    const onLocationPick = vi.fn();
    const onTokenSelect = vi.fn();
    const host = document.createElement('div');
    const map = new BoardMap2D(host, {
      boardImageUrl: '/b.png',
      locationPick,
      onLocationPick,
      onTokenSelect,
    });
    map.render(populated());

    // Disarmed → no space layer; token click still selects.
    expect(host.querySelector('.udt-space')).toBeNull();
    (host.querySelector('.udt-token[data-id="foe-1"]') as SVGGElement).dispatchEvent(
      new MouseEvent('click', { bubbles: true }),
    );
    expect(onTokenSelect).toHaveBeenCalledTimes(1);

    // Arm → space targets appear; a space click reports the location and pings the store.
    locationPick.arm({ kind: 'foe', label: 'Brigands (foe)', targets: 'all' });
    const space = host.querySelector('.udt-space[data-location="Radiant Mountains"]') as SVGElement;
    expect(space).not.toBeNull();
    const picked: string[] = [];
    locationPick.subscribe((e) => e.type === 'picked' && picked.push(e.location));
    space.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    expect(onLocationPick).toHaveBeenCalledWith('Radiant Mountains');
    expect(picked).toEqual(['Radiant Mountains']);
    // A token click while armed picks the space it stands on, and selects nothing.
    onTokenSelect.mockClear();
    (host.querySelector('.udt-token[data-id="foe-1"]') as SVGGElement).dispatchEvent(
      new MouseEvent('click', { bubbles: true }),
    );
    expect(onTokenSelect).not.toHaveBeenCalled();
    expect(picked).toHaveLength(2);

    // Unless its space isn't offered.
    locationPick.arm({ kind: 'building', label: 'skull', targets: 'buildings' });
    const again = host.querySelector('.udt-token[data-id="foe-1"]') as SVGGElement;
    again.setAttribute('data-location', 'Broken Lands');
    again.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    expect(picked).toHaveLength(2);
  });

  it('armed skull pick only offers building spaces', () => {
    const locationPick = createLocationPickStore();
    const host = document.createElement('div');
    const map = new BoardMap2D(host, { locationPick });
    map.render(createDefaultBoardState());
    locationPick.arm({ kind: 'building', label: 'skull', targets: 'buildings' });
    expect(host.querySelector('.udt-space[data-location="Dayside"]')).not.toBeNull(); // Bazaar
    expect(host.querySelector('.udt-space[data-location="Broken Lands"]')).toBeNull(); // not a building
  });

  it('draws a building and its skulls where one was moved to, doom skulls black, and names tokens', () => {
    const host = document.createElement('div');
    const map = new BoardMap2D(host, {
      resolveTokenImage: (ref) => `/${ref.id}.png`,
      tokenLabel: (ref) => (ref.kind === 'marker' ? ref.id.toUpperCase() : null),
    });
    const s = createDefaultBoardState();
    const at = { location: 'Bone Hills' }; // no building spot
    s.tokens['monument:Bone Hills'] = {
      id: 'monument:Bone Hills',
      typeId: 'monument',
      art: 'colossus',
      ...at,
    };
    s.tokens['skull:Bone Hills'] = {
      id: 'skull:Bone Hills',
      typeId: 'skull',
      n: 2,
      data: { doom: 1 },
      ...at,
    };
    s.tokens['quarry'] = { id: 'quarry', typeId: 'marker', art: 'quarry', location: 'Dayside' };
    s.tokens['tree'] = { id: 'tree', typeId: 'marker', art: 'tree', location: 'Dayside' };
    map.render(s);
    const art = [...host.querySelectorAll('[data-location="Bone Hills"] image')].map((i) =>
      i.getAttribute('href'),
    );
    expect(art).toEqual(['/colossus.png', '/doom-skull.png', '/skull.png']);
    const names = [...host.querySelectorAll('.udt-token-label')];
    expect(names.map((t) => t.textContent)).toEqual(['QUARRY', 'TREE']);
    expect(names[0].getAttribute('y')).not.toBe(names[1].getAttribute('y'));

    // It keeps off the pieces there, whichever they are.
    const places = () =>
      ['building', 'foe', 'marker'].map(
        (kind) =>
          host
            .querySelector(`.udt-token[data-kind="${kind}"][data-location="Bone Hills"]`)
            ?.getAttribute('transform')
            ?.match(/translate\([^)]*\)/)?.[0],
      );
    s.tokens['foe:1'] = { id: 'foe:1', typeId: 'foe', art: 'oreks', ...at };
    map.render({ ...s, tokens: { ...s.tokens } });
    expect(new Set(places().slice(0, 2)).size).toBe(2);
    expect(places()[1]).toBeDefined();
    s.tokens['waste'] = { id: 'waste', typeId: 'marker', art: 'wasteland', ...at };
    map.render({ ...s, tokens: { ...s.tokens } });
    expect(new Set(places()).size).toBe(3);
    delete s.tokens['foe:1'];
    map.render({ ...s, tokens: { ...s.tokens } });
    expect(places()[0]).not.toBe(places()[2]);
  });
});
