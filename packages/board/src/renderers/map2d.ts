import type { BoardState, LocationName } from '../state/boardState';
import { adversaryOf, buildingAt, monumentAt } from '../state/selectors';
import type { BoardKingdom } from '../data/udtReexports';
import type { BoardDefImageInfo, BoardDefinition, ResolvedBoard } from '../data/boardDefinition';
import {
  boardScaleFactor,
  resolveBoard,
  resolveBuildingSpot,
  resolveSpot,
  spotPxFor,
} from '../data/boardDefinition';
import type { BoardFocus, BoardRenderer } from './shared';
import { DEFAULT_FOCUS, focusEquals } from './shared';
import { normalizeAssetBaseUrl, resolveTokenImageFor, tintFor, zFor2D } from './assetPaths';
import { panRect, rectToViewBox, zoomRect } from './zoom';
import type { Rect } from './zoom';
import { pointerAngleDeg, viewBoxPointToClient } from './rotate';
import type { ClientPoint } from './rotate';
import type { TokenSelection, TokenArtRef, TokenArtConfig, BoardView } from './assetPaths';
import {
  skullFan,
  customTokenKindsPresent,
  fanOffset,
  groupByLocation,
  selectionKey,
  tokensOfKind,
} from './tokenLayout';
import type { LocatedEntry } from './tokenLayout';
// Type-only — no runtime dependency on the UI layer (the store instance is supplied by the caller).
import type { LocationPickStore } from '../ui/stores';

// Re-export the shared token-art convention so existing consumers keep importing
// `TokenSelection`/`TokenArtRef`/`kebab` from here (and via the package barrel).
export {
  kebab,
  lookupTokenArt,
  resolveTokenImageFor,
  makeTokenImageResolver,
  DEFAULT_KIND_TINT,
  DEFAULT_KIND_Z_2D,
  DEFAULT_KIND_Z_3D,
  KIND_TINT,
  KIND_Z_2D,
  KIND_Z_3D,
  tintFor,
  zFor2D,
  zFor3D,
} from './assetPaths';
export type {
  TokenSelection,
  TokenArtRef,
  TokenArt,
  TokenArtConfig,
  TokenModelRef,
  BoardView,
} from './assetPaths';

const SVG_NS = 'http://www.w3.org/2000/svg';
const XLINK_NS = 'http://www.w3.org/1999/xlink';

/**
 * Token box (image-space px) and fan/selection geometry, tuned against the 4096² RtDT
 * board image. A custom board of a different size scales these by `boardScaleFactor` —
 * see {@link boardGeometry}. The RtDT factor is exactly 1, so its numbers are unchanged.
 */
const SLOT_SIZE = 150;
const SKULL_SIZE = 90;
const FAN_RADIUS = 55;
const SELECTION_RING_R = 95;
const DIM_OPACITY = 0.22;
const VIEWBOX_PAD = 250;
const SPACE_HIT_R = 130;

/** The above, scaled to a given board's image size. */
interface BoardGeometry {
  slotSize: number;
  skullSize: number;
  fanRadius: number;
  selectionRingR: number;
  viewboxPad: number;
  spaceHitR: number;
}

function boardGeometry(info: BoardDefImageInfo): BoardGeometry {
  const f = boardScaleFactor(info);
  return {
    slotSize: SLOT_SIZE * f,
    skullSize: SKULL_SIZE * f,
    fanRadius: FAN_RADIUS * f,
    selectionRingR: SELECTION_RING_R * f,
    viewboxPad: VIEWBOX_PAD * f,
    spaceHitR: SPACE_HIT_R * f,
  };
}

/** Mouse-zoom tuning. One wheel notch scales the view by `WHEEL_STEP`; `DEFAULT_MAX_ZOOM`
 *  caps how far in you can go (base width ÷ this). `DRAG_THRESHOLD_PX` is the movement that
 *  turns a click into a pan (and suppresses the trailing token-select click). */
const WHEEL_STEP = 1.15;
const DEFAULT_MAX_ZOOM = 8;
const DRAG_THRESHOLD_PX = 4;

export interface BoardMap2DOptions {
  /** Token-art root, e.g. `'./tokens/'`. Art is loaded at runtime — never bundled. */
  assetBaseUrl?: string;
  /** Base-layer board image, e.g. `'./board.png'`. Omit to draw tokens over a blank board. */
  boardImageUrl?: string;
  /**
   * Per-token art overrides, keyed by kind → art id. Used here for the 2D `image2d` slot;
   * pass the SAME object to the 3D plugin for the `image3d`/`model3d` slots. See {@link TokenArtConfig}.
   */
  tokenArt?: TokenArtConfig;
  /**
   * Override the default `{assetBaseUrl}{group}/{kebab(id)}.png` convention. Return `null` for "no art"
   * (→ fallback). `view` is `'2d'` here; the same callback shape is reused by the 3D plugin.
   */
  resolveTokenImage?: (ref: TokenArtRef, view: BoardView) => string | null;
  /**
   * A name to write beside a token, at a size that reads without zooming in. `null`/omitted → none.
   */
  tokenLabel?: (ref: TokenArtRef) => string | null | undefined;
  /** Fired when a token is clicked. Selection is renderer-local UI state — it is never written to BoardState. */
  onTokenSelect?: (selection: TokenSelection) => void;
  /**
   * Drives the armed space-pick (M4 editing). When the store reports armed, the map renders
   * clickable space targets at the anchors and, on a space click, calls `store.pick(loc)`.
   */
  locationPick?: LocationPickStore;
  /** Fired when a space target is clicked while armed (in addition to `locationPick.pick`). */
  onLocationPick?: (location: LocationName) => void;
  /**
   * Mouse zoom/pan: scroll the wheel to zoom toward the cursor, drag to pan once zoomed in,
   * double-click (or {@link BoardMap2D.resetView}) to return to the focus view. Default `true`.
   * Set `false` for embeds that don't want the wheel to hijack page scroll over the map.
   */
  enableZoom?: boolean;
  /** Max zoom-in factor relative to the current focus view (default `8`). */
  maxZoom?: number;
  /**
   * Fired whenever the zoom level changes — wheel, {@link BoardMap2D.zoomBy}, a focus change
   * (which re-bases the view to 100%), or {@link BoardMap2D.resetView}. `percent` is relative
   * to the current focus view (`100` = the focus's fit, unzoomed).
   */
  onZoomChange?: (percent: number) => void;
  /**
   * What a left-drag does on the map. `'rotate'` (default) spins the whole board (image + tokens)
   * about its center — grab a point and it follows the cursor, like a lazy-susan. `'pan'` is the
   * classic "move the image around" once zoomed in. Switch at runtime with {@link BoardMap2D.setDragMode}.
   * Wheel-zoom and double-click-reset work in both modes.
   */
  dragMode?: DragMode;
  /**
   * The board to render. Omit for the built-in Return to Dark Tower board — existing
   * consumers need no change. A custom board supplies its own locations, spots and
   * image size; token geometry scales to that size automatically.
   */
  board?: BoardDefinition;
}

/** Left-drag behavior on the 2D map; see {@link BoardMap2DOptions.dragMode}. */
export type DragMode = 'rotate' | 'pan';

/**
 * 2D overhead map renderer. Draws the board image and places tokens at the board's
 * normalized spots (resolution-independent). Each token is rotated so
 * its "up" faces inward toward the central tower, matching the board's radially-printed
 * spaces. Inline SVG: jsdom-testable, DOM hit-testing for click-to-select, crisp scaling.
 * Display-/three-free.
 */
export class BoardMap2D implements BoardRenderer {
  private readonly assetBaseUrl: string;
  private readonly boardImageUrl?: string;
  private readonly resolve: (ref: TokenArtRef) => string | null;
  private readonly onTokenSelect?: (selection: TokenSelection) => void;
  private readonly locationPick?: LocationPickStore;
  private readonly onLocationPick?: (location: LocationName) => void;
  private readonly enableZoom: boolean;
  private readonly maxZoom: number;
  private readonly onZoomChange?: (percent: number) => void;
  private dragMode: DragMode;
  private readonly unsubPick?: () => void;
  /** The board being rendered (RtDT unless `options.board` said otherwise). */
  private readonly boardData: ResolvedBoard;
  /** Token/fan geometry scaled to `boardData`'s image size. */
  private readonly geom: BoardGeometry;
  private readonly tokenLabel: BoardMap2DOptions['tokenLabel'];

  private svg?: SVGSVGElement;
  private rotateLayer?: SVGGElement;
  private selectionLayer?: SVGGElement;
  private selectedKey: string | null = null;
  private lastState?: BoardState;
  private lastFocus: BoardFocus = DEFAULT_FOCUS;
  private readonly onClick = (event: Event): void => this.handleClick(event);

  /** The focus-derived view (recomputed each render); zoom/pan stay inside it. */
  private baseViewBox: Rect;
  /** Present once the user has zoomed/panned; cleared by focus change or `resetView`. */
  private userViewBox?: Rect;
  /** In-flight drag-pan state (mouse events; jsdom has no PointerEvent). */
  private panStart?: { clientX: number; clientY: number; view: Rect };
  private panMoved = false;
  /** In-flight grab-&-spin state: the on-screen pivot (board center) plus the angle/rotation at grab. */
  private rotateStart?: {
    pivot: ClientPoint;
    downX: number;
    downY: number;
    startAngle: number;
    startRotation: number;
  };
  private rotateMoved = false;
  /** Current spin about the board center, in degrees (applied to `rotateLayer`). */
  private rotationDeg = 0;
  /** Set when a pan/rotate drag occurs so the trailing `click` doesn't select a token. */
  private suppressClick = false;
  private readonly onWheel = (event: WheelEvent): void => this.handleWheel(event);
  private readonly onMouseDown = (event: MouseEvent): void => this.handleMouseDown(event);
  private readonly onMouseMove = (event: MouseEvent): void => this.handleMouseMove(event);
  private readonly onMouseUp = (): void => this.handleMouseUp();
  private readonly onDblClick = (): void => this.resetView();

  constructor(
    private readonly container: HTMLElement,
    options: BoardMap2DOptions = {},
  ) {
    this.boardData = resolveBoard(options.board);
    this.geom = boardGeometry(this.boardData.def.imageInfo);
    const { width, height } = this.boardData.def.imageInfo;
    this.baseViewBox = { x: 0, y: 0, w: width, h: height };
    this.assetBaseUrl = normalizeAssetBaseUrl(options.assetBaseUrl);
    this.tokenLabel = options.tokenLabel;
    this.boardImageUrl = options.boardImageUrl;
    this.onTokenSelect = options.onTokenSelect;
    this.locationPick = options.locationPick;
    this.onLocationPick = options.onLocationPick;
    this.enableZoom = options.enableZoom ?? true;
    this.maxZoom = options.maxZoom ?? DEFAULT_MAX_ZOOM;
    this.onZoomChange = options.onZoomChange;
    this.dragMode = options.dragMode ?? 'rotate';
    this.resolve = (ref) =>
      resolveTokenImageFor(ref, '2d', {
        tokenArt: options.tokenArt,
        resolveTokenImage: options.resolveTokenImage,
        assetBaseUrl: this.assetBaseUrl,
      });
    // Re-render to add/remove the space-pick layer when the armed state changes.
    this.unsubPick = this.locationPick?.subscribe((event) => {
      if (event.type === 'armed' || event.type === 'disarmed') this.rerender();
    });
  }

  render(state: BoardState, focus: BoardFocus = DEFAULT_FOCUS): void {
    if (this.lastState === state && this.svg && focusEquals(this.lastFocus, focus)) return;
    // A focus change re-bases the view, so any manual zoom/pan is dropped; a plain state
    // change (token moved) keeps the current zoom by re-applying `userViewBox` below.
    if (!focusEquals(this.lastFocus, focus)) this.userViewBox = undefined;
    this.lastState = state;
    this.lastFocus = focus;

    const { width, height } = this.boardData.def.imageInfo;
    this.baseViewBox = this.focusViewBox(focus, width, height);
    const svg = document.createElementNS(SVG_NS, 'svg');
    svg.setAttribute('viewBox', rectToViewBox(this.userViewBox ?? this.baseViewBox));
    svg.setAttribute('preserveAspectRatio', 'xMidYMid meet');
    svg.setAttribute('class', 'udt-board-map');
    svg.style.width = '100%';
    svg.style.height = 'auto';
    svg.style.display = 'block';
    const interactive = this.isInteractive();
    if (interactive) svg.style.cursor = 'grab';

    // All content lives in a single rotate layer so a drag-spin turns the whole board
    // (image + tokens + selection ring) about its center, like a lazy-susan. The pivot is
    // the fixed board center, so re-renders re-apply the same transform from `rotationDeg`.
    const rotate = document.createElementNS(SVG_NS, 'g');
    rotate.setAttribute('class', 'udt-board-rotate');
    rotate.setAttribute('transform', this.rotateTransform());

    if (this.boardImageUrl) {
      const image = document.createElementNS(SVG_NS, 'image');
      setHref(image, this.boardImageUrl);
      image.setAttribute('x', '0');
      image.setAttribute('y', '0');
      image.setAttribute('width', String(width));
      image.setAttribute('height', String(height));
      rotate.appendChild(image);
    }

    const tokens = document.createElementNS(SVG_NS, 'g');
    tokens.setAttribute('class', 'udt-board-tokens');
    this.renderTokens(tokens, state, focus);
    rotate.appendChild(tokens);

    const selectionLayer = document.createElementNS(SVG_NS, 'g');
    selectionLayer.setAttribute('class', 'udt-board-selection');
    rotate.appendChild(selectionLayer);

    // Armed space-pick: clickable targets at the spots, drawn on top (M4 editing).
    if (this.locationPick?.isArmed()) {
      const spaces = document.createElementNS(SVG_NS, 'g');
      spaces.setAttribute('class', 'udt-board-spaces');
      this.renderSpaceTargets(spaces, focus);
      rotate.appendChild(spaces);
    }

    svg.appendChild(rotate);

    svg.addEventListener('click', this.onClick);
    if (this.enableZoom) svg.addEventListener('wheel', this.onWheel, { passive: false });
    if (interactive) {
      svg.addEventListener('mousedown', this.onMouseDown);
      svg.addEventListener('dblclick', this.onDblClick);
    }

    this.container.replaceChildren(svg);
    this.svg = svg;
    this.rotateLayer = rotate;
    this.selectionLayer = selectionLayer;
    this.redrawSelection();
    this.onZoomChange?.(this.zoomPercent());
  }

  dispose(): void {
    this.svg?.removeEventListener('click', this.onClick);
    this.svg?.removeEventListener('wheel', this.onWheel);
    this.svg?.removeEventListener('mousedown', this.onMouseDown);
    this.svg?.removeEventListener('dblclick', this.onDblClick);
    this.endDrag(); // drop any in-flight drag's document listeners
    this.unsubPick?.();
    this.container.replaceChildren();
    this.svg = undefined;
    this.rotateLayer = undefined;
    this.selectionLayer = undefined;
    this.lastState = undefined;
  }

  /** Return the 2D map to its focus view, dropping any manual zoom/pan and spin. */
  resetView(): void {
    if (!this.userViewBox && this.rotationDeg === 0) return;
    this.userViewBox = undefined;
    this.rotationDeg = 0;
    this.svg?.setAttribute('viewBox', rectToViewBox(this.baseViewBox));
    this.rotateLayer?.setAttribute('transform', this.rotateTransform());
    this.onZoomChange?.(this.zoomPercent());
  }

  /**
   * Zoom without a wheel event — the imperative equivalent of a wheel notch, for zoom
   * buttons. `factor` < 1 zooms in, > 1 out; `fx`/`fy` ∈ [0,1] are the anchor's fractional
   * position within the view (default: its center). Clamped to `maxZoom` and the focus
   * view exactly like the wheel. Unlike the wheel this is NOT gated on `enableZoom` —
   * that option exists to stop the wheel hijacking page scroll, not to forbid an explicit call.
   */
  zoomBy(factor: number, fx = 0.5, fy = 0.5): void {
    this.applyView(zoomRect(this.currentViewBox(), this.baseViewBox, fx, fy, factor, this.maxZoom));
  }

  /**
   * Switch what a left-drag does (`'rotate'` spin vs `'pan'`). Takes effect immediately; any
   * in-flight drag is cancelled. When zoom is off, this also (un)binds the drag listeners so
   * a rotate-only map still responds to the mouse.
   */
  setDragMode(mode: DragMode): void {
    if (this.dragMode === mode) return;
    const wasInteractive = this.isInteractive();
    this.dragMode = mode;
    this.endDrag();
    const nowInteractive = this.isInteractive();
    if (this.svg && wasInteractive !== nowInteractive) {
      if (nowInteractive) {
        this.svg.addEventListener('mousedown', this.onMouseDown);
        this.svg.addEventListener('dblclick', this.onDblClick);
      } else {
        this.svg.removeEventListener('mousedown', this.onMouseDown);
        this.svg.removeEventListener('dblclick', this.onDblClick);
      }
    }
    if (this.svg) this.svg.style.cursor = nowInteractive ? 'grab' : '';
  }

  /** The map responds to the mouse when zoom is on, or whenever drag-spin is enabled. */
  private isInteractive(): boolean {
    return this.enableZoom || this.dragMode === 'rotate';
  }

  /** The `rotate(...)` transform for the content layer — spin about the board center. */
  private rotateTransform(): string {
    const { width, height } = this.boardData.def.imageInfo;
    return `rotate(${this.rotationDeg} ${width / 2} ${height / 2})`;
  }

  /** Force a full re-render at the last state/focus (used when the armed state toggles). */
  private rerender(): void {
    const state = this.lastState;
    if (!state) return;
    this.lastState = undefined; // bypass the identity early-return
    this.render(state, this.lastFocus);
  }

  /** Invisible-but-clickable space targets at the spots (filtered by the pending placement). */
  private renderSpaceTargets(root: SVGGElement, focus: BoardFocus): void {
    const { width, height } = this.boardData.def.imageInfo;
    const targets = this.locationPick?.getPending()?.targets ?? 'all';
    const typeId = targets === 'buildings' ? 'building' : 'hero';
    for (const loc of Object.keys(this.boardData.def.spots)) {
      const spot =
        targets === 'buildings' && this.lastState?.tokens[loc]?.typeId === 'building'
          ? resolveBuildingSpot(this.boardData, this.lastState, loc, 'building')
          : resolveSpot(this.boardData, loc, typeId);
      if (!spot) continue;
      if (focus.kingdom !== 'all' && this.boardData.locationByName[loc]?.kingdom !== focus.kingdom)
        continue;
      const circle = document.createElementNS(SVG_NS, 'circle');
      circle.setAttribute('class', 'udt-space');
      circle.setAttribute('data-location', loc);
      circle.setAttribute('cx', String(spot.at.x * width));
      circle.setAttribute('cy', String(spot.at.y * height));
      circle.setAttribute('r', String(this.geom.spaceHitR));
      circle.setAttribute('fill', 'rgba(251, 191, 36, 0.18)');
      circle.setAttribute('stroke', '#fbbf24');
      circle.setAttribute('stroke-width', '6');
      circle.style.cursor = 'crosshair';
      circle.style.pointerEvents = 'all';
      root.appendChild(circle);
    }
  }

  // ── token placement ───────────────────────────────────────────────────────

  private renderTokens(root: SVGGElement, state: BoardState, focus: BoardFocus): void {
    const layers: Array<{ z: number; render: () => void }> = [
      {
        z: zFor2D('foe'),
        render: () =>
          this.renderFannedByLocation(
            root,
            focus,
            groupByLocation(tokensOfKind(state, 'foe')),
            'foe',
            (entry) => ({ kind: 'foe', id: entry.id, location: entry.location }),
            (entry) => ({ kind: 'foe', id: entry.art ?? entry.id }),
          ),
      },
      {
        z: zFor2D('adversary'),
        render: () => {
          const adversary = adversaryOf(state);
          if (adversary?.location) {
            // Falls back through `foe` then `building` when the board has no spot that
            // explicitly accepts 'adversary' — the RtDT-generated board always does (its
            // `foe` spot's `accepts` includes it), but a from-scratch custom board may not,
            // and the adversary should still render somewhere rather than vanish.
            const px =
              spotPxFor(this.boardData, adversary.location, 'adversary') ??
              spotPxFor(this.boardData, adversary.location, 'foe') ??
              spotPxFor(this.boardData, adversary.location, 'building');
            if (px) {
              root.appendChild(
                this.makeToken(
                  { kind: 'adversary', id: adversary.id, location: adversary.location },
                  { kind: 'adversary', id: adversary.id },
                  px,
                  this.geom.slotSize,
                  this.dim(adversary.location, focus),
                ),
              );
            }
          }
        },
      },
      {
        z: zFor2D('building'),
        render: () => {
          for (const loc of Object.keys(this.boardData.def.spots)) {
            const opacity = this.dim(loc, focus);
            const skulls = skullFan(state, loc);
            // Even with nothing on it, a building can be clicked.
            const empty = skulls.length === 0 && this.boardData.locationByName[loc]?.building;
            const spot = empty ? spotPxFor(this.boardData, loc, 'building') : undefined;
            if (spot) {
              const group = this.makeSelectableGroup(
                { kind: 'building', id: loc, location: loc },
                spot,
                opacity,
              );
              group.appendChild(hitArea(this.geom.spaceHitR));
              root.appendChild(group);
            }
            const building = buildingAt(state, loc);
            const monument = monumentAt(state, loc);
            if (monument || building.destroyed) {
              const px = this.buildingPx(loc, 'building');
              if (px) {
                const group = this.makeSelectableGroup(
                  { kind: 'building', id: loc, location: loc },
                  px,
                  opacity,
                );
                if (monument)
                  this.appendArtOrFallback(
                    group,
                    { kind: 'monument', id: monument },
                    'building',
                    this.geom.slotSize,
                  );
                if (building.destroyed) {
                  this.appendArtOrFallback(
                    group,
                    { kind: 'marker', id: 'wasteland' },
                    'building',
                    this.geom.slotSize,
                  );
                }
                root.appendChild(group);
              }
            }
            // Above the building, so a Monument doesn't hide what's on it.
            const px = skulls.length > 0 && this.buildingPx(loc, 'skull');
            if (px) {
              const group = this.makeSelectableGroup(
                { kind: 'building', id: loc, location: loc },
                px,
                opacity,
              );
              skulls.forEach((id, i) => {
                const off = fanOffset(i, skulls.length, this.geom.fanRadius);
                if (id === 'doom-skull') group.appendChild(glow(this.geom.skullSize, off));
                this.appendArtOrFallback(
                  group,
                  { kind: 'skull', id },
                  'building',
                  this.geom.skullSize,
                  off,
                );
              });
              root.appendChild(group);
            }
          }
        },
      },
      {
        z: zFor2D('marker'),
        render: () =>
          this.renderFannedByLocation(
            root,
            focus,
            groupByLocation(tokensOfKind(state, 'marker')),
            'marker',
            (entry) => ({ kind: 'marker', id: entry.art ?? entry.id, location: entry.location }),
            (entry) => ({ kind: 'marker', id: entry.art ?? entry.id }),
          ),
      },
      {
        z: zFor2D('quest'),
        render: () =>
          this.renderFannedByLocation(
            root,
            focus,
            groupByLocation(tokensOfKind(state, 'quest')),
            'quest',
            (entry) => ({ kind: 'quest', id: entry.art ?? entry.id, location: entry.location }),
            (entry) => ({ kind: 'quest', id: entry.art ?? entry.id }),
          ),
      },
      {
        z: zFor2D('hero'),
        render: () =>
          this.renderFannedByLocation(
            root,
            focus,
            groupByLocation(tokensOfKind(state, 'hero')),
            'hero',
            (entry) => ({ kind: 'hero', id: entry.id, location: entry.location }),
            (entry) => ({ kind: 'hero', id: entry.art ?? entry.id }),
          ),
      },
      // Author-defined custom types: one layer per type id actually present, drawn with a
      // generic (non-reserved) z-order/tint fallback and art resolved by convention.
      ...customTokenKindsPresent(state).map((typeId) => ({
        z: zFor2D(typeId),
        render: () =>
          this.renderFannedByLocation(
            root,
            focus,
            groupByLocation(tokensOfKind(state, typeId)),
            typeId,
            (entry) => ({ kind: typeId, id: entry.id, location: entry.location }),
            (entry) => ({ kind: typeId, id: entry.art ?? typeId }),
          ),
      })),
    ];
    layers.sort((a, b) => a.z - b.z);
    for (const { render } of layers) render();
  }

  private buildingPx(loc: LocationName, typeId: 'building' | 'skull'): Point | null {
    const spot = resolveBuildingSpot(this.boardData, this.lastState, loc, typeId);
    const { width, height } = this.boardData.def.imageInfo;
    return spot ? { x: spot.at.x * width, y: spot.at.y * height } : null;
  }

  /** Place a group of same-location entries at a resolved spot, fanning when more than one shares it. */
  private renderFannedByLocation(
    root: SVGGElement,
    focus: BoardFocus,
    byLocation: Map<LocationName, LocatedEntry[]>,
    typeId: string,
    toSelection: (entry: LocatedEntry) => TokenSelection,
    toArt: (entry: LocatedEntry) => TokenArtRef,
  ): void {
    for (const [loc, entries] of byLocation) {
      const px = spotPxFor(this.boardData, loc, typeId, entries[0]?.spotId);
      if (!px) continue;
      const opacity = this.dim(loc, focus);
      let names = 0;
      entries.forEach((entry, i) => {
        const off = fanOffset(i, entries.length, this.geom.fanRadius);
        const center = { x: px.x + off.dx, y: px.y + off.dy };
        const selection = toSelection(entry);
        const group = this.makeSelectableGroup(selection, center, opacity);
        if (selection.kind === 'hero' || selection.kind === 'foe')
          group.appendChild(backing(selection.kind, this.geom.slotSize));
        const art = toArt(entry);
        this.appendArtOrFallback(group, art, selection.kind, this.geom.slotSize);
        const name = this.tokenLabel?.(art);
        if (name)
          group.appendChild(
            label(name, this.geom.slotSize, inwardAlignDeg(this.boardData, center), names++),
          );
        root.appendChild(group);
      });
    }
  }

  /** A single token already centered on `px` (no fan) — art with fallback. */
  private makeToken(
    selection: TokenSelection,
    art: TokenArtRef,
    px: Point,
    size: number,
    opacity: number,
  ): SVGGElement {
    const group = this.makeSelectableGroup(selection, px, opacity);
    group.appendChild(backing(selection.kind, size));
    this.appendArtOrFallback(group, art, selection.kind, size);
    return group;
  }

  private makeSelectableGroup(
    selection: TokenSelection,
    center: Point,
    opacity: number,
  ): SVGGElement {
    const group = document.createElementNS(SVG_NS, 'g');
    group.setAttribute('class', 'udt-token');
    group.setAttribute('data-kind', selection.kind);
    group.setAttribute('data-id', selection.id);
    group.setAttribute('data-location', selection.location);
    group.setAttribute('data-cx', String(center.x));
    group.setAttribute('data-cy', String(center.y));
    group.setAttribute(
      'transform',
      `translate(${center.x} ${center.y}) rotate(${inwardAlignDeg(this.boardData, center)})`,
    );
    if (opacity < 1) group.setAttribute('opacity', String(opacity));
    group.style.cursor = 'pointer';
    return group;
  }

  /**
   * Append the art image (with an error→fallback handler) or, when there is no art, the fallback
   * disc directly. `off` positions both the image and the fallback within the group, so skull
   * fans (and any future offset art) get the same graceful fallback as centered tokens.
   */
  private appendArtOrFallback(
    group: SVGGElement,
    art: TokenArtRef,
    kind: string,
    size: number,
    off: Offset = { dx: 0, dy: 0 },
  ): void {
    const addFallback = (): void => {
      const disc = fallbackDisc(kind, art.id, size);
      if (off.dx !== 0 || off.dy !== 0) {
        disc.setAttribute('transform', `translate(${off.dx} ${off.dy})`);
      }
      group.appendChild(disc);
    };
    const url = this.resolve(art);
    if (url === null) {
      addFallback();
      return;
    }
    const image = makeImage(url, size, off);
    image.addEventListener(
      'error',
      () => {
        image.remove();
        addFallback();
      },
      { once: true },
    );
    group.appendChild(image);
  }

  // ── focus / selection ──────────────────────────────────────────────────────

  private dim(loc: LocationName, focus: BoardFocus): number {
    if (focus.kingdom === 'all') return 1;
    return this.boardData.locationByName[loc]?.kingdom === (focus.kingdom as BoardKingdom)
      ? 1
      : DIM_OPACITY;
  }

  private focusViewBox(focus: BoardFocus, width: number, height: number): Rect {
    const full: Rect = { x: 0, y: 0, w: width, h: height };
    if (focus.kingdom === 'all') return full;
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    for (const [loc, spots] of Object.entries(this.boardData.def.spots)) {
      if (this.boardData.locationByName[loc]?.kingdom !== (focus.kingdom as BoardKingdom)) continue;
      for (const spot of spots) {
        minX = Math.min(minX, spot.at.x * width);
        minY = Math.min(minY, spot.at.y * height);
        maxX = Math.max(maxX, spot.at.x * width);
        maxY = Math.max(maxY, spot.at.y * height);
      }
    }
    if (!Number.isFinite(minX)) return full;
    const pad = this.geom.viewboxPad;
    return {
      x: minX - pad,
      y: minY - pad,
      w: maxX - minX + pad * 2,
      h: maxY - minY + pad * 2,
    };
  }

  // ── mouse zoom / pan ─────────────────────────────────────────────────────────

  /** The view currently applied to the svg (manual zoom/pan if any, else the focus base). */
  private currentViewBox(): Rect {
    return this.userViewBox ?? this.baseViewBox;
  }

  /** Zoom relative to the focus view's fit (`100` = unzoomed), rounded for display. */
  private zoomPercent(): number {
    return Math.round((this.baseViewBox.w / this.currentViewBox().w) * 100);
  }

  /** Wheel toward the cursor. Reads the cursor's fractional position from the svg rect;
   *  jsdom (and hidden elements) report a zero-size rect, so we fall back to the center. */
  private handleWheel(event: WheelEvent): void {
    if (!this.svg) return;
    event.preventDefault();
    const rect = this.svg.getBoundingClientRect();
    const fx = rect.width > 0 ? (event.clientX - rect.left) / rect.width : 0.5;
    const fy = rect.height > 0 ? (event.clientY - rect.top) / rect.height : 0.5;
    const factor = event.deltaY < 0 ? 1 / WHEEL_STEP : WHEEL_STEP;
    const next = zoomRect(this.currentViewBox(), this.baseViewBox, fx, fy, factor, this.maxZoom);
    this.applyView(next);
  }

  private handleMouseDown(event: MouseEvent): void {
    const primary = event.button === 0;
    const middle = event.button === 1;
    if (!primary && !middle) return;
    // The middle button runs the OTHER drag action: a quick pan while in spin mode, or a
    // press-and-hold spin while in pan mode (the left button always does the active mode).
    const action: DragMode = middle
      ? this.dragMode === 'rotate'
        ? 'pan'
        : 'rotate'
      : this.dragMode;
    if (middle) event.preventDefault(); // suppress the browser's middle-click autoscroll
    if (action === 'rotate') {
      this.beginRotate(event);
      return;
    }
    // Pan: only when zoomed in (panning the base view is a no-op).
    if (!this.userViewBox) return;
    this.panStart = { clientX: event.clientX, clientY: event.clientY, view: this.userViewBox };
    this.panMoved = false;
    document.addEventListener('mousemove', this.onMouseMove);
    document.addEventListener('mouseup', this.onMouseUp);
    if (this.svg) this.svg.style.cursor = 'grabbing';
  }

  /** Pin the spin pivot (board center on screen) and the grab angle for a grab-&-spin. */
  private beginRotate(event: MouseEvent): void {
    if (!this.svg) return;
    const rect = this.svg.getBoundingClientRect();
    const { width, height } = this.boardData.def.imageInfo;
    const pivot = viewBoxPointToClient(width / 2, height / 2, this.currentViewBox(), rect);
    this.rotateStart = {
      pivot,
      downX: event.clientX,
      downY: event.clientY,
      startAngle: pointerAngleDeg(pivot, { x: event.clientX, y: event.clientY }),
      startRotation: this.rotationDeg,
    };
    this.rotateMoved = false;
    document.addEventListener('mousemove', this.onMouseMove);
    document.addEventListener('mouseup', this.onMouseUp);
    this.svg.style.cursor = 'grabbing';
  }

  private handleMouseMove(event: MouseEvent): void {
    if (this.rotateStart) {
      this.dragRotate(event);
      return;
    }
    if (!this.panStart || !this.svg) return;
    const dxPx = event.clientX - this.panStart.clientX;
    const dyPx = event.clientY - this.panStart.clientY;
    // Flag a real drag from the pixel delta alone (no layout needed) so the trailing click is
    // suppressed even where `getBoundingClientRect` reports nothing (jsdom / hidden element).
    if (Math.abs(dxPx) > DRAG_THRESHOLD_PX || Math.abs(dyPx) > DRAG_THRESHOLD_PX)
      this.panMoved = true;
    const rect = this.svg.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return; // no layout → can't translate the view
    // A drag moves the content under the cursor, so pan the view in the opposite direction.
    const view = this.panStart.view;
    const next = panRect(
      view,
      this.baseViewBox,
      (-dxPx * view.w) / rect.width,
      (-dyPx * view.h) / rect.height,
    );
    this.applyView(next);
  }

  /** Spin the board so the grabbed point tracks the cursor's angle around the board center. */
  private dragRotate(event: MouseEvent): void {
    const start = this.rotateStart;
    if (!start || !this.rotateLayer) return;
    // Flag a real drag from the pixel delta so the trailing click doesn't select a token.
    if (
      Math.abs(event.clientX - start.downX) > DRAG_THRESHOLD_PX ||
      Math.abs(event.clientY - start.downY) > DRAG_THRESHOLD_PX
    ) {
      this.rotateMoved = true;
    }
    const angle = pointerAngleDeg(start.pivot, { x: event.clientX, y: event.clientY });
    this.rotationDeg = start.startRotation + (angle - start.startAngle);
    this.rotateLayer.setAttribute('transform', this.rotateTransform());
  }

  private handleMouseUp(): void {
    if (this.panMoved || this.rotateMoved) {
      this.suppressClick = true; // swallow the trailing click
      // Normally cleared by `handleClick` on the very next click. But if the mouseup lands
      // outside the svg (drag ends off-map), no click ever reaches the svg's listener, so the
      // flag would stick and swallow the NEXT, unrelated click — clear it on a macrotask as a
      // fallback (runs after any same-gesture click, which fires synchronously first).
      setTimeout(() => {
        this.suppressClick = false;
      }, 0);
    }
    this.endDrag();
  }

  /** Drop the in-flight drag's document listeners (also called from `dispose`/`setDragMode`). */
  private endDrag(): void {
    if (!this.panStart && !this.rotateStart) return;
    this.panStart = undefined;
    this.rotateStart = undefined;
    document.removeEventListener('mousemove', this.onMouseMove);
    document.removeEventListener('mouseup', this.onMouseUp);
    if (this.svg) this.svg.style.cursor = this.isInteractive() ? 'grab' : '';
  }

  /** Write a new view to the svg; collapse back to "no manual view" once fully zoomed out
   *  (width reaches the base) so `currentViewBox()` returns the exact base, free of drift.
   *  Also used by pan (which only moves x/y) — only fire `onZoomChange` when the width
   *  actually changed, so a pan-drag's mousemove stream doesn't spam the same percent. */
  private applyView(next: Rect): void {
    const prevW = this.currentViewBox().w;
    this.userViewBox = next.w >= this.baseViewBox.w ? undefined : next;
    this.svg?.setAttribute('viewBox', rectToViewBox(this.currentViewBox()));
    if (this.currentViewBox().w !== prevW) this.onZoomChange?.(this.zoomPercent());
  }

  // ── focus / selection (cont.) ────────────────────────────────────────────────

  private handleClick(event: Event): void {
    if (this.suppressClick) {
      this.suppressClick = false; // this click closed a pan-drag — don't select
      return;
    }
    const target = event.target as Element | null;

    // Armed: a click on a space target, or on any token standing on such a space, reports its
    // location; other clicks are ignored.
    if (this.locationPick?.isArmed()) {
      const location = target?.closest('[data-location]')?.getAttribute('data-location') ?? '';
      const offered = [...(this.svg?.querySelectorAll('.udt-space') ?? [])];
      if (offered.some((space) => space.getAttribute('data-location') === location)) {
        this.onLocationPick?.(location);
        this.locationPick.pick(location);
      }
      return;
    }

    const group = target?.closest('.udt-token') as SVGGElement | null;
    if (!group) return;
    const selection: TokenSelection = {
      kind: group.getAttribute('data-kind') ?? '',
      id: group.getAttribute('data-id') ?? '',
      location: group.getAttribute('data-location') ?? '',
    };
    this.selectedKey = selectionKey(selection);
    this.redrawSelection();
    this.onTokenSelect?.(selection);
  }

  private redrawSelection(): void {
    if (!this.svg || !this.selectionLayer) return;
    this.selectionLayer.replaceChildren();
    if (!this.selectedKey) return;
    // Match on the full key (kind/id/location) so the ring lands on the right token.
    const ringHost = Array.from(this.svg.querySelectorAll<SVGGElement>('.udt-token')).find(
      (g) =>
        selectionKey({
          kind: g.getAttribute('data-kind') ?? '',
          id: g.getAttribute('data-id') ?? '',
          location: g.getAttribute('data-location') ?? '',
        }) === this.selectedKey,
    );
    if (!ringHost) return;
    const ring = document.createElementNS(SVG_NS, 'circle');
    ring.setAttribute('cx', ringHost.getAttribute('data-cx') ?? '0');
    ring.setAttribute('cy', ringHost.getAttribute('data-cy') ?? '0');
    ring.setAttribute('r', String(this.geom.selectionRingR));
    ring.setAttribute('fill', 'none');
    ring.setAttribute('stroke', '#fbbf24');
    ring.setAttribute('stroke-width', '10');
    ring.setAttribute('class', 'udt-selection-ring');
    this.selectionLayer.appendChild(ring);
  }
}

// ── module-local helpers ──────────────────────────────────────────────────────

interface Point {
  x: number;
  y: number;
}
interface Offset {
  dx: number;
  dy: number;
}

function boardCenter(board: ResolvedBoard): Point {
  const { width, height } = board.def.imageInfo;
  return { x: width / 2, y: height / 2 };
}

/**
 * Degrees to rotate a token at `center` so its "up" points inward toward the board center,
 * matching the board's radially-printed spaces. Composes with the lazy-susan layer rotation.
 */
function inwardAlignDeg(board: ResolvedBoard, center: Point): number {
  const origin = boardCenter(board);
  const deg = Math.atan2(center.y - origin.y, center.x - origin.x) * (180 / Math.PI) - 90;
  return Math.round(deg * 100) / 100;
}

function makeImage(url: string, size: number, off: Offset): SVGImageElement {
  const image = document.createElementNS(SVG_NS, 'image');
  setHref(image, url);
  image.setAttribute('x', String(off.dx - size / 2));
  image.setAttribute('y', String(off.dy - size / 2));
  image.setAttribute('width', String(size));
  image.setAttribute('height', String(size));
  image.setAttribute('preserveAspectRatio', 'xMidYMid meet'); // portrait art fits, centered
  return image;
}

/** A token's name under it, level whichever way the token is turned, and below the `above` names of others there. */
function label(name: string, size: number, turned: number, above: number): SVGTextElement {
  const text = document.createElementNS(SVG_NS, 'text');
  text.setAttribute('class', 'udt-token-label');
  text.setAttribute('transform', `rotate(${-turned})`);
  text.setAttribute('y', String(size * (0.95 + above * 0.6)));
  text.setAttribute('text-anchor', 'middle');
  text.setAttribute('font-family', 'sans-serif');
  text.setAttribute('font-weight', 'bold');
  text.setAttribute('font-size', String(size * 0.55));
  text.setAttribute('fill', '#fff');
  text.setAttribute('stroke', '#0f1117');
  text.setAttribute('stroke-width', String(size * 0.14));
  text.setAttribute('stroke-linejoin', 'round');
  text.setAttribute('paint-order', 'stroke');
  text.style.pointerEvents = 'none'; // clicks go to what's under it
  text.textContent = name;
  return text;
}

/** A pale disc behind a black skull, which can't be seen on the dark building cards without it. */
function glow(size: number, off: Offset): SVGCircleElement {
  const circle = document.createElementNS(SVG_NS, 'circle');
  circle.setAttribute('cx', String(off.dx));
  circle.setAttribute('cy', String(off.dy));
  circle.setAttribute('r', String(size * 0.6));
  circle.setAttribute('fill', '#b9a4f0');
  return circle;
}

/** A disc behind a figure, whose art alone is hard to see on the printed board. */
function backing(kind: string, size: number): SVGCircleElement {
  const circle = document.createElementNS(SVG_NS, 'circle');
  circle.setAttribute('class', 'udt-token-backing');
  circle.setAttribute('r', String(size * 0.5));
  circle.setAttribute('fill', tintFor(kind));
  circle.setAttribute('stroke', '#ffffff');
  circle.setAttribute('stroke-width', String(size * 0.05));
  return circle;
}

function hitArea(r: number): SVGCircleElement {
  const circle = document.createElementNS(SVG_NS, 'circle');
  circle.setAttribute('r', String(r));
  circle.setAttribute('fill', 'transparent');
  circle.style.pointerEvents = 'all';
  return circle;
}

function fallbackDisc(kind: string, label: string, size: number): SVGGElement {
  const group = document.createElementNS(SVG_NS, 'g');
  group.setAttribute('class', 'udt-token-fallback');
  const circle = document.createElementNS(SVG_NS, 'circle');
  circle.setAttribute('cx', '0');
  circle.setAttribute('cy', '0');
  circle.setAttribute('r', String(size * 0.42));
  circle.setAttribute('fill', tintFor(kind));
  circle.setAttribute('stroke', '#0b0b0b');
  circle.setAttribute('stroke-width', '4');
  group.appendChild(circle);
  const text = document.createElementNS(SVG_NS, 'text');
  text.setAttribute('x', '0');
  text.setAttribute('y', '0');
  text.setAttribute('text-anchor', 'middle');
  text.setAttribute('dominant-baseline', 'central');
  text.setAttribute('font-size', String(size * 0.22));
  text.setAttribute('fill', '#ffffff');
  text.textContent = label.slice(0, 6);
  group.appendChild(text);
  return group;
}

function setHref(element: SVGImageElement, url: string): void {
  element.setAttribute('href', url);
  element.setAttributeNS(XLINK_NS, 'xlink:href', url); // legacy fallback for older renderers
}
