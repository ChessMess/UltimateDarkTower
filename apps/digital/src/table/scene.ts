/**
 * A hand on the 3D scene the board stage already draws: fly the camera to a space, and know where a space is
 * on screen. The stage loads its 3D late and rebuilds it on a pop-out, so this follows whichever view is live.
 */
import * as THREE from 'three';
import type { SkullPhysicsHandle } from 'ultimatedarktowerdisplay/physics';
import gsap from 'gsap';
import { RTDT_BOARD_DEFINITION, resolveBoard, resolveSpot } from 'ultimatedarktowerboard';
import type { BoardStageView } from 'ultimatedarktowerboard/stage';
import { useGameStore } from '@/state/gameStore';
import { KINGDOM_COLOR } from './sigils';
import {
  anchorToWorld,
  type ScenePluginContext,
  type Tower3DView,
  type DiscMetrics,
} from 'ultimatedarktowerdisplay';
import { isScaledDown } from './phone';
import { loadSpaces, type Spaces } from './spaces';

/** The same as `.stat-…` in base.css. */
export const STATUS_COLOR: Record<string, string> = {
  panicked: '#83d3bd',
  unsteady: '#b9d98c',
  ready: '#cdbfcd',
  savage: '#ffb14a',
  lethal: '#ff6a45',
};
const RING = new THREE.RingGeometry(0.72, 1, 48).rotateX(-Math.PI / 2);
const board = resolveBoard(RTDT_BOARD_DEFINITION);
export const calm = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

export interface Shot {
  /** What to look at. */
  target: THREE.Vector3;
  /** From how far, in disc radii. */
  far: number;
  /** Compass turn, and height above the board, in radians. */
  az: number;
  el: number;
}

export class Scene {
  ctx!: ScenePluginContext;
  view!: Tower3DView;
  disc!: DiscMetrics;
  ready = false;
  private waiting: ((s: Scene) => void)[] = [];
  private frames = new Set<(dt: number) => void>();
  private poll: number;
  private tween: gsap.core.Tween | null = null;
  /** Pixels of the screen covered on each side, so the middle of the view is the middle of what's left. */
  private inset = { left: 0, right: 0, top: 0, bottom: 0 };

  /** Every space's shape. Still null if its picture failed: then nothing lights up, and `nearest` makes do. */
  spaces: Spaces | null | undefined;

  /** React mounts twice while developing; only the last stage counts. */
  private static live: Scene | null = null;
  private dead = false;
  private loadedAt = 0;
  static current: Scene | null = null;

  constructor(readonly stage: BoardStageView) {
    Scene.live?.dispose();
    Scene.live = this;
    this.poll = window.setInterval(() => this.follow(), 120);
    Scene.current = this;
    loadSpaces().then(
      (s) => (this.spaces = s),
      () => (this.spaces = null),
    );
    // For checking the view from the console, or a script.
    if (import.meta.env.DEV) (window as unknown as { scene: Scene }).scene = this;
  }

  private follow() {
    if (this.dead) return;
    const view = this.stage.tower3D?.view3D;
    if (!view || view === this.view) return;
    this.view = view;
    view.registerScenePlugin({
      id: 'table:scene',
      attach: (ctx) => {
        this.ctx = ctx;
      },
      onModelLoaded: () => {
        this.loadedAt = performance.now();
        this.begin();
      },
      update: (dt) => {
        if (!this.ready) return this.begin();
        this.enlarge();
        this.ring();
        this.frames.forEach((fn) => fn(dt));
      },
      dispose: () => {},
    });
    this.ctx.renderer.domElement.addEventListener('pointerdown', () => this.tween?.kill());
    this.ctx.renderer.domElement.addEventListener('wheel', () => this.tween?.kill(), {
      passive: true,
    });
  }

  /** Once the tower, the board and its picture are there: a view joined late hears of the tower first. */
  private begin() {
    if (this.dead || this.ready || !this.loadedAt) return;
    const { view } = this;
    const board = this.ctx.scene.getObjectByName('ultimatedarktowerboard:board');
    const surface = board?.children.find((c) => c instanceof THREE.Mesh);
    if (!surface) return;
    // The picture can fail, and the table works without it, so don't wait for ever.
    const { map } = surface.material as THREE.MeshBasicMaterial;
    const waited = performance.now() - this.loadedAt > 10000;
    if (((map && !map.image) || this.spaces === undefined) && !waited) return;
    this.disc = view.getDiscMetrics();
    this.ready = true;
    view.applyLightingConfig({
      scene: {
        background: 0x110c13,
        exposure: 1.2,
        hemisphere: { color: 0xd9cdc6, ground: 0x6b3a2a, intensity: 0.75 },
      },
    });
    this.sharpen();
    this.applyInset();
    for (const fn of this.waiting.splice(0)) fn(this);
  }

  /** Dots drawn per pixel, at most: this costs more than anything else on the table. */
  setSharpness(most: number) {
    const ratio = Math.min(devicePixelRatio, isScaledDown() ? 1 : most);
    this.ctx.renderer.setPixelRatio(ratio);
    this.bloom?.finalComposer.setPixelRatio(ratio);
  }
  private get bloom() {
    const { bloomManager } = this.view as unknown as {
      bloomManager: {
        finalComposer: {
          setPixelRatio(r: number): void;
          renderTarget1: THREE.WebGLRenderTarget;
          renderTarget2: THREE.WebGLRenderTarget;
        };
      } | null;
    };
    return bloomManager;
  }

  /** The glow pass draws into a buffer without smoothing, and the board's lettering blurs at a low angle. */
  private sharpen() {
    const { bloom } = this;
    // Smoothed edges look sharp at 1.5; drawing a big Retina window at 2 halves the frame rate.
    this.setSharpness(1.5);
    if (bloom)
      for (const t of [bloom.finalComposer.renderTarget1, bloom.finalComposer.renderTarget2]) {
        t.samples = 4;
        t.dispose();
      }
    this.ctx.scene.getObjectByName('ultimatedarktowerboard:board')?.traverse((o) => {
      const map = o instanceof THREE.Mesh ? (o.material as THREE.MeshBasicMaterial).map : null;
      if (map) {
        map.anisotropy = 16;
        map.needsUpdate = true;
      }
    });
  }

  /** The pieces are drawn small, for the board's close-ups. They're made afresh on every change, so this looks each frame. */
  private enlarge() {
    const nodes = this.pieces();
    if (nodes.every((n) => n.userData.enlarged)) return;
    const first = this.lastAt.size === 0;
    const now = new Map<string, THREE.Vector3>();
    for (const node of nodes) {
      const { kind, id } = node.userData.selection as { kind: string; id: string };
      const moves = kind === 'hero' || kind === 'foe' || kind === 'adversary';
      const key = `${kind}:${id}`;
      const fresh = !node.userData.enlarged;
      if (!fresh) {
        if (moves) now.set(key, node.userData.rest as THREE.Vector3);
        continue;
      }
      node.userData.enlarged = true;
      // Some art touches its picture's edge, which would show as a straight cut.
      if (moves && node instanceof THREE.Sprite) {
        const dark = kind !== 'hero';
        node.material.onBeforeCompile = (shader) => {
          shader.fragmentShader = shader.fragmentShader.replace(
            '#include <map_fragment>',
            `vec4 art=texture2D(map,vMapUv);
            vec2 rim=vec2(${dark ? '.2,.16' : '.09'});
            vec2 edge=smoothstep(vec2(0.),rim,vMapUv)*smoothstep(vec2(0.),rim,1.-vMapUv);
            float soft=edge.x*mix(1.,edge.y,step(.5,vMapUv.y));
            ${
              dark
                ? `// Black wolves on a black forest: a thin lit edge where solid meets empty, not in the smoke.
            float near=0.; for(int i=0;i<8;i++){ float a=float(i)*.7854; near=max(near,texture2D(map,clamp(vMapUv+vec2(cos(a),sin(a))*.008,.002,.998)).a); }
            float line=smoothstep(.8,.98,near)*smoothstep(.22,.04,art.a)*.6;
            art.rgb=pow(max(art.rgb,vec3(0.)),vec3(.9));
            art=vec4(mix(art.rgb,vec3(.85,.70,.52),line),max(art.a,line));`
                : ''
            }
            art.a*=soft; diffuseColor*=art;`,
          );
        };
        node.material.customProgramCacheKey = () => (dark ? 'table-rim' : 'table-soft');
        node.material.needsUpdate = true;
      }
      const k = (node.userData.selection as { kind: string }).kind === 'building' ? 1.5 : 1.9;
      if (node instanceof THREE.Sprite) node.position.y += (node.scale.y * (k - 1)) / 2;
      node.scale.multiplyScalar(k);
      (node.userData.baseScale as THREE.Vector3).multiplyScalar(k);
      // The table names pieces itself, in letters that stay sharp.
      for (const label of node.children)
        if (label instanceof THREE.Sprite) {
          label.scale.divideScalar(k);
          label.visible = false;
        }
      if (!moves) continue;
      node.userData.rest = node.position.clone();
      now.set(key, node.userData.rest);
      const from = this.lastAt.get(key);
      if (calm() || first) continue;
      if (!from)
        this.travel(
          node,
          node.position.clone().setY(node.position.y + this.disc.radius * 0.6),
          0,
          true,
        );
      else if (from.distanceTo(node.position) > 0.5)
        this.travel(node, from, this.disc.radius * 0.13);
    }
    this.lastAt = now;
  }
  /** Where each piece last stood, so one that moved hops there instead of blinking. */
  private lastAt = new Map<string, THREE.Vector3>();
  readonly onLand = new Set<(at: THREE.Vector3, kind: string, isNew: boolean) => void>();
  private travel(node: THREE.Object3D, from: THREE.Vector3, height: number, isNew = false) {
    const to = (node.userData.rest as THREE.Vector3).clone();
    const p = { t: 0 };
    node.position.copy(from);
    gsap.to(p, {
      t: 1,
      duration: isNew ? 0.55 : 0.5 + Math.min(0.5, from.distanceTo(to) / this.disc.radius / 2),
      ease: isNew ? 'power3.in' : 'power1.inOut',
      onUpdate: () => {
        node.position.lerpVectors(from, to, p.t);
        node.position.y += Math.sin(p.t * Math.PI) * height;
      },
      onComplete: () => this.onLand.forEach((fn) => fn(to, node.userData.selection.kind, isNew)),
    });
  }
  /** A piece let go of somewhere starts its hop from there. */
  letGo(node: THREE.Object3D) {
    const { kind, id } = node.userData.selection as { kind: string; id: string };
    this.lastAt.set(`${kind}:${id}`, node.position.clone());
  }
  back(node: THREE.Object3D) {
    this.travel(node, node.position.clone(), 0);
  }
  /** A coloured base under every foe and hero: the pictures are dark, and a foe's status matters most. */
  readonly rings = new THREE.Group();
  private ringed = '';
  private ring() {
    const pieces = this.pieces().filter((n) =>
      ['foe', 'hero', 'adversary'].includes(n.userData.selection.kind),
    );
    const { boardState, session } = useGameStore.getState();
    const key =
      pieces.map((n) => n.uuid).join() +
      Object.values(boardState?.tokens ?? {})
        .map((t) => t.data?.status ?? '')
        .join();
    if (key === this.ringed || !this.disc) {
      for (const r of this.rings.children) {
        const at = (r.userData.piece as THREE.Object3D).position;
        r.position.set(at.x, r.position.y, at.z);
      }
      return;
    }
    this.ringed = key;
    if (!this.rings.parent) this.ctx.scene.add(this.rings);
    for (const old of this.rings.children.splice(0))
      ((old as THREE.Mesh).material as THREE.Material).dispose();
    for (const n of pieces) {
      const { kind, id } = n.userData.selection as { kind: string; id: string };
      const token = boardState?.tokens[id];
      const home = session.config.heroes.find((h) => h.heroId === id)?.homeKingdom;
      const color =
        kind === 'hero'
          ? KINGDOM_COLOR[home ?? 'north']
          : kind === 'adversary'
            ? '#ff3b2e'
            : STATUS_COLOR[String(token?.data?.status ?? 'ready')];
      const mesh = new THREE.Mesh(
        RING,
        new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.95, depthWrite: false }),
      );
      const size = this.disc.radius * (kind === 'adversary' ? 0.062 : 0.046);
      mesh.scale.setScalar(size);
      mesh.position.set(n.position.x, this.disc.topY + this.disc.radius * 0.008, n.position.z);
      mesh.renderOrder = 3; // over the board, under the pieces
      mesh.userData = { kind, id, piece: n };
      this.rings.add(mesh);
    }
  }
  pieces(): THREE.Object3D[] {
    const group = this.ctx.scene.getObjectByName('ultimatedarktowerboard:board');
    return group ? group.children.filter((n) => n.userData.selection) : [];
  }

  whenReady(fn: (s: Scene) => void) {
    if (this.ready) fn(this);
    else this.waiting.push(fn);
  }
  onFrame(fn: (dt: number) => void) {
    this.frames.add(fn);
    return () => void this.frames.delete(fn);
  }
  /** A side of the tower, at the height of one of its three drums, or of the doors skulls leave by. */
  side(az: number, level: 'top' | 'middle' | 'bottom' | 'door'): Shot {
    const up = { top: 0.36, middle: 0.27, bottom: 0.17, door: 0.03 }[level];
    const R = this.disc.radius;
    const out = level === 'door' ? 0.12 : 0;
    return {
      target: new THREE.Vector3(
        Math.sin(az) * out * R,
        this.disc.topY + up * R,
        Math.cos(az) * out * R,
      ),
      far: level === 'door' ? 0.72 : 0.6,
      az,
      el: level === 'door' ? 0.42 : 0.12,
    };
  }
  /** Straight down: the whole board as a map. */
  map(): Shot {
    const s = this.home(this.shot().az);
    s.target.set(0, this.disc.topY, 0);
    return { ...s, far: 3, el: 1.5 };
  }
  private get physics() {
    return (this.stage as unknown as { skullPhysics: SkullPhysicsHandle | null }).skullPhysics;
  }
  shakeSkulls() {
    this.physics?.shakeSkulls();
  }
  shakeTower() {
    this.view.shakeTower();
  }
  dispose() {
    this.dead = true;
    this.waiting = [];
    clearInterval(this.poll);
    this.tween?.kill();
    this.frames.clear();
  }

  // The view keeps its orbit controls to itself, so this reaches in for them.
  get controls() {
    return (
      this.view as unknown as {
        controls: {
          target: THREE.Vector3;
          enabled: boolean;
          maxPolarAngle: number;
          minDistance: number;
          maxDistance: number;
        };
      }
    ).controls;
  }

  at(location: string, kind = 'foe'): THREE.Vector3 | null {
    const spot =
      resolveSpot(board, location, kind) ??
      resolveSpot(board, location, 'building') ??
      resolveSpot(board, location, 'hero');
    return spot && this.disc ? anchorToWorld(spot.at, this.disc, 0) : null;
  }

  /** Whether the tower stands in the way of something this far along a ray. */
  /** Whether the tower stands between the camera and a point. A cylinder is near enough, and quick each frame. */
  behindTower(p: THREE.Vector3): boolean {
    const { x, z } = this.disc.center;
    const eye = this.ctx.camera.position;
    const [dx, dz] = [p.x - eye.x, p.z - eye.z];
    // Where the line of sight passes nearest the tower's middle: 0 at the camera, 1 at the point.
    const t = ((x - eye.x) * dx + (z - eye.z) * dz) / (dx * dx + dz * dz);
    if (t <= 0 || t >= 1) return false;
    const off = Math.hypot(eye.x + dx * t - x, eye.z + dz * t - z);
    const high = (eye.y + (p.y - eye.y) * t - this.disc.topY) / this.disc.radius;
    return off < this.disc.radius * 0.12 && high < 0.54;
  }
  towerBefore(ray: THREE.Raycaster, distance: number): boolean {
    const { model } = this.view as unknown as { model: THREE.Object3D | null };
    const hit = model && ray.intersectObject(model, true)[0];
    return !!hit && hit.distance < distance;
  }

  /** The space at a point on the screen, or null off the board or on the tower. */
  nearest(x: number, y: number): string | null {
    const box = this.ctx.renderer.domElement.getBoundingClientRect();
    const ray = new THREE.Raycaster();
    ray.setFromCamera(
      new THREE.Vector2(((x - box.x) / box.width) * 2 - 1, 1 - ((y - box.y) / box.height) * 2),
      this.ctx.camera,
    );
    const hit = ray.ray.intersectPlane(
      new THREE.Plane(new THREE.Vector3(0, 1, 0), -this.disc.topY),
      new THREE.Vector3(),
    );
    if (!hit || Math.hypot(hit.x, hit.z) > this.disc.radius * 1.04) return null;
    if (this.towerBefore(ray, hit.distanceTo(ray.ray.origin))) return null;
    // Back from the scene to the board's picture, along the picture's own two sides.
    const from = (px: number, py: number) => anchorToWorld({ x: px, y: py }, this.disc, 0);
    const middle = from(0.5, 0.5);
    const along = (side: THREE.Vector3) =>
      0.5 + hit.clone().sub(middle).dot(side.sub(middle)) / side.lengthSq() / 2;
    const space = this.spaces?.at(along(from(1, 0.5)), along(from(0.5, 1)));
    if (space) return space;
    let best: string | null = null;
    let least = Infinity;
    for (const name of Object.keys(RTDT_BOARD_DEFINITION.spots))
      for (const kind of ['foe', 'hero', 'building']) {
        const p = resolveSpot(board, name, kind);
        const d = p ? anchorToWorld(p.at, this.disc, 0).distanceTo(hit) : Infinity;
        if (d < least) [least, best] = [d, name];
      }
    return best;
  }

  /** Where a point in the scene is on the page. */
  project(p: THREE.Vector3): { x: number; y: number; behind: boolean } {
    const box = this.ctx.renderer.domElement.getBoundingClientRect();
    const v = p.clone().project(this.ctx.camera);
    return {
      x: box.x + ((v.x + 1) / 2) * box.width,
      y: box.y + ((1 - v.y) / 2) * box.height,
      behind: v.z > 1,
    };
  }

  setInset(inset: Partial<Scene['inset']>) {
    Object.assign(this.inset, inset);
    if (this.ready) this.applyInset();
  }
  applyInset() {
    const { clientWidth: w, clientHeight: h } = this.ctx.renderer.domElement;
    const { left, right, top, bottom } = this.inset;
    this.ctx.camera.setViewOffset(w, h, (right - left) / 2, (bottom - top) / 2, w, h);
  }

  shot(): Shot {
    const { camera } = this.ctx;
    const target = this.controls.target.clone();
    const d = camera.position.clone().sub(target);
    return {
      target,
      far: d.length() / this.disc.radius,
      az: Math.atan2(d.x, d.z),
      el: Math.asin(d.y / d.length()),
    };
  }
  cut(shot: Shot) {
    const r = shot.far * this.disc.radius;
    this.controls.target.copy(shot.target);
    this.ctx.camera.position.set(
      shot.target.x + Math.sin(shot.az) * Math.cos(shot.el) * r,
      shot.target.y + Math.sin(shot.el) * r,
      shot.target.z + Math.cos(shot.az) * Math.cos(shot.el) * r,
    );
    this.ctx.camera.lookAt(shot.target);
  }
  /** Where the camera is on its way to, if it's flying. */
  heading: Shot | null = null;
  halt() {
    this.tween?.kill();
  }
  fly(to: Shot, seconds = 1.4, ease = 'power3.inOut'): Promise<void> {
    this.tween?.kill();
    if (calm()) {
      this.cut(to);
      return Promise.resolve();
    }
    const from = this.shot();
    // The short way round.
    const turn = THREE.MathUtils.euclideanModulo(to.az - from.az + Math.PI, Math.PI * 2) - Math.PI;
    const p = { t: 0 };
    this.heading = to;
    return new Promise((end) => {
      const done = () => {
        this.heading = null;
        end();
      };
      this.tween = gsap.to(p, {
        t: 1,
        duration: seconds,
        ease,
        onUpdate: () =>
          this.cut({
            target: from.target.clone().lerp(to.target, p.t),
            far: THREE.MathUtils.lerp(from.far, to.far, p.t),
            az: from.az + turn * p.t,
            el: THREE.MathUtils.lerp(from.el, to.el, p.t),
          }),
        onComplete: () => done(),
        onInterrupt: () => done(),
      });
    });
  }

  /** The whole table. */
  home(az = this.ready ? this.shot().az : 0): Shot {
    return {
      target: new THREE.Vector3(0, this.disc.topY + this.disc.radius * 0.02, 0),
      far: 2.5,
      az,
      el: 0.74,
    };
  }
  /** A space, seen from outside the board with the tower behind it. */
  /** `inward`: how far out the camera looks. Less puts the space lower on the screen, with room above it. */
  close(location: string, far = 1.25, kind = 'hero', inwards = 0.86): Shot | null {
    const p = this.at(location, kind);
    if (!p) return null;
    const inward = p.clone().multiplyScalar(inwards);
    inward.y = this.disc.topY + this.disc.radius * 0.03;
    return { target: inward, far, az: Math.atan2(p.x, p.z), el: 0.66 };
  }
}
export const KINGDOM_AZ: Record<string, number> = {
  north: 0,
  east: -Math.PI / 2,
  south: Math.PI,
  west: Math.PI / 2,
};
