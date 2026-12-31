/**
 * The world around the board: a storm that worsens with the months and the danger, light from the tower's
 * glyphs falling on the kingdom they face, fires where a building is about to fall, and a ring of turns around the rim.
 * Everything here reads the game and changes nothing in it.
 */
import * as THREE from 'three';
import gsap from 'gsap';
import { calm, type Scene } from './scene';
import { SPACES } from './spaces';

const NOISE = /* glsl */ `
float hash(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float vnoise(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x), mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x), f.y); }
float fbm(vec2 p){ float a=.5, s=0.; for(int i=0;i<4;i++){ s+=a*vnoise(p); p=mat2(1.6,1.2,-1.2,1.6)*p; a*=.5; } return s; }
`;
const HOT = 16;
const WAVES = 4;
export const EMBER = new THREE.Color('#ff5a2c');
export const VERD = new THREE.Color('#83e6cb');

export interface Mood {
  /** 0 at the start of a quiet game, 1 in month six with everything on fire. */
  dread: number;
  /** Glyphs facing north, east, south, west. */
  glyphs: [number, number, number, number];
  /** Buildings one skull from falling, and fallen ones. */
  near: string[];
  gone: string[];
  month: number;
  turn: number;
  turns: number;
}

/**
 * One pixel that isn't a number spreads through the glow and blacks out the whole picture. Its bits are tested, because
 * drivers may assume there are none and drop isnan() or clamp().
 */
const FINITE =
  'if(any(equal(floatBitsToUint(gl_FragColor)&uvec4(0x7f800000u),uvec4(0x7f800000u)))) gl_FragColor=vec4(0.,0.,0.,1.);';
const BOUND = `#include <opaque_fragment>\n${FINITE}`;

export class World {
  /** Shared by the board, the sky and the embers. */
  readonly u = {
    uTime: { value: 0 },
    uDread: { value: 0.3 },
    uGlyph: { value: new THREE.Vector4() },
    uFlash: { value: 0 },
    uR: { value: 1 },
    uHot: { value: Array.from({ length: HOT }, () => new THREE.Vector3(0, 0, 0)) },
    /** Which space each point is on (see spaces.ts), and how lit each one is: for the picked piece, for the one in hand. */
    uSpaces: { value: new THREE.Texture() },
    uLit: { value: SPACES.map(() => new THREE.Vector2()) },
    uWave: { value: Array.from({ length: WAVES }, () => new THREE.Vector4(9, 9, 1, 0)) },
    uHush: { value: 0 },
    uPixel: { value: Math.min(devicePixelRatio, 2) },
  };
  private group = new THREE.Group();
  private ticks!: THREE.InstancedMesh;
  private now!: THREE.Mesh;
  private hearth!: THREE.PointLight;
  private fires!: THREE.Points;
  private wave = 0;
  private nextFlash = 9;
  /** Someone who asked for less motion, or pressed Still. */
  still = calm();
  private storm: THREE.Object3D[] = [];
  /** For a slower computer: no sky or embers, and a coarser picture. */
  setLight(on: boolean) {
    for (const o of this.storm) o.visible = !on;
    this.scene.setSharpness(on ? 1 : 1.5);
  }
  private off: () => void;

  constructor(readonly scene: Scene) {
    const { disc } = scene;
    this.u.uR.value = disc.radius;
    this.group.name = 'table:world';
    scene.ctx.scene.add(this.group);
    this.sky();
    this.embers();
    this.storm = [...this.group.children];
    this.board();
    this.ring();
    this.lights();
    this.stone();
    if (scene.spaces) this.u.uSpaces.value = scene.spaces.texture;
    this.off = scene.onFrame((dt) => this.tick(dt));
  }
  dispose() {
    this.off();
    this.group.removeFromParent();
  }

  // ── The storm ────────────────────────────────────────────────────────────
  private sky() {
    const sky = new THREE.Mesh(
      new THREE.SphereGeometry(460, 48, 32),
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        depthWrite: false,
        depthTest: false,
        uniforms: this.u,
        vertexShader: `varying vec3 vDir; void main(){ vDir=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
        fragmentShader: `uniform float uTime,uDread,uFlash,uHush; varying vec3 vDir; ${NOISE}
          void main(){
            vec3 d=normalize(vDir);
            float up=d.y, a=abs(up)+.22;
            vec2 q=d.xz/a;
            float l=length(q)+.001;
            // A slow maelstrom: the nearer the tower, the further round.
            float turn=2.1/(l+.5)+uTime*.016;
            q=mat2(cos(turn),-sin(turn),sin(turn),cos(turn))*q;
            float w=fbm(q*.9+uTime*.012);
            float c=fbm(q*1.5+w*2.2-uTime*.016);
            float e=smoothstep(.38,.86,c);
            vec3 deep=vec3(.0035,.0022,.0060), plum=vec3(.026,.012,.036), ash=vec3(.110,.062,.105), blood=vec3(.42,.060,.014);
            vec3 col=mix(deep,plum,smoothstep(.2,.62,c));
            col=mix(col,ash,e*e*.55);
            // Fire under the storm, more of it as things go wrong.
            float glow=exp(-abs(up+.16)*4.2);
            col+=blood*glow*(.07+.50*uDread)*(.32+1.15*smoothstep(.35,.8,c));
            col+=blood*.36*uDread*smoothstep(.56,.80,w)*smoothstep(0.,-.55,up);
            // Lightning inside the cloud, a slow swell of light and never a strobe.
            col+=vec3(.42,.38,.66)*uFlash*e*smoothstep(.45,.75,fbm(q*.7+7.));
            col*=mix(1.,.42,uHush);
            gl_FragColor=vec4(col,1.); ${FINITE}
          }`,
      }),
    );
    sky.renderOrder = -20;
    sky.frustumCulled = false;
    this.group.add(sky);
  }

  // ── Light on the board ───────────────────────────────────────────────────
  private board() {
    const mesh = this.scene.ctx.scene
      .getObjectByName('ultimatedarktowerboard:board')
      ?.children.find((c) => c instanceof THREE.Mesh) as THREE.Mesh;
    const material = mesh.material as THREE.MeshBasicMaterial;
    material.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, this.u);
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vWorldP;')
        .replace(
          '#include <begin_vertex>',
          '#include <begin_vertex>\nvWorldP=(modelMatrix*vec4(position,1.)).xyz;',
        );
      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>
          uniform float uTime,uDread,uFlash,uR,uHush; uniform vec4 uGlyph; uniform sampler2D uSpaces; uniform vec2 uLit[${SPACES.length}]; uniform vec3 uHot[${HOT}]; uniform vec4 uWave[${WAVES}];
          varying vec3 vWorldP; ${NOISE}`,
        )
        .replace('#include <opaque_fragment>', BOUND)
        .replace(
          '#include <map_fragment>',
          `#include <map_fragment>
          {
            vec2 p=vWorldP.xz/uR; float r=length(p); vec2 d=p/max(r,.001);
            vec3 raw=diffuseColor.rgb, c=raw;
            float grey=dot(c,vec3(.3,.59,.11));
            c=mix(vec3(grey),c,mix(1.08,.84,uDread));
            // Night, with cloud shadow crossing it.
            float cloud=smoothstep(.30,.72,fbm(p*1.6+vec2(uTime*.021,-uTime*.013)));
            c*=mix(vec3(.50,.46,.66),vec3(1.06,.98,.94),cloud)*mix(1.04,.80,uDread);
            // The tower's glyphs light the kingdom they face: what's lit there costs a spirit.
            vec4 side=smoothstep(vec4(.70),vec4(.93),vec4(d.y,-d.x,-d.y,d.x))*uGlyph;
            float beam=(side.x+side.y+side.z+side.w)*smoothstep(.17,.27,r)*smoothstep(1.0,.30,r);
            beam*=.78+.22*sin(uTime*1.3)+.25*(vnoise(vec2(atan(d.y,d.x+1e-5)*16.,uTime*.35))-.5);
            c+=raw*vec3(1.9,1.02,.36)*beam+vec3(.16,.070,.012)*beam;
            // Fire by the buildings about to fall.
            for(int i=0;i<${HOT};i++){ float dd=distance(p,uHot[i].xy); if(uHot[i].z<.01||dd>.34) continue;
              float f=uHot[i].z*exp(-dd*dd*85.)*(.74+.26*vnoise(vec2(uTime*3.1+float(i)*9.,float(i))));
              c+=(raw*2.3+.10)*vec3(1.,.30,.10)*f; }
            // The whole space of the picked piece, or the one under the piece in hand.
            { vec2 at=clamp(vMapUv,0.,.9999); int id=int(texelFetch(uSpaces,ivec2(at*vec2(textureSize(uSpaces,0))),0).r*255.+.5);
              vec2 lit=id>0?uLit[id-1]:vec2(0.);
              if(lit.x+lit.y>.01){
                float in8=texture2D(uSpaces,vMapUv).g*31.875; // pixels in from the edge
                float shape=smoothstep(.2,1.6,in8), line=shape*smoothstep(4.2,2.,in8), rim=shape*exp(-in8*.16);
                c+=(vec3(1.,.74,.34)*(line*.58+rim*.19)+raw*.15*shape)*lit.x;
                c+=(vec3(1.,.93,.78)*(line*.62+rim*.19+.02*shape)+raw*.17*shape)*lit.y; } }
            // Something heavy landed.
            for(int i=0;i<${WAVES};i++){ vec4 w=uWave[i]; if(w.z>=1.) continue; float dd=distance(p,w.xy), at=w.z*(.35+abs(w.w));
              float s=smoothstep(.055,.0,abs(dd-at))*(1.-w.z)*(1.-w.z);
              c+=(w.w<0.?vec3(1.3,.42,.16):vec3(.62,.95,.86))*s*(raw*2.+.22); }
            c+=raw*vec3(.55,.5,.9)*uFlash*.55;
            // The dark comes in from the edge.
            float creep=smoothstep(mix(1.12,.80,uDread),1.16,r+.14*(fbm(p*3.4+uTime*.03)-.5));
            c=mix(c,vec3(.045,.020,.050),creep*.86);
            c*=mix(1.,.34,uHush*smoothstep(.10,.5,r));
            diffuseColor.rgb=c;
          }`,
        );
    };
    material.needsUpdate = true;
  }

  // ── Embers, and fires ────────────────────────────────────────────────────
  private static points(n: number, fill: (i: number, p: Float32Array, s: Float32Array) => void) {
    const p = new Float32Array(n * 3);
    const s = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) {
      s.set([Math.random(), Math.random(), Math.random(), Math.random()], i * 4);
      fill(i, p, s);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(p, 3));
    g.setAttribute('seed', new THREE.BufferAttribute(s, 4));
    return g;
  }
  private embers() {
    const R = this.scene.disc.radius;
    const top = this.scene.disc.topY;
    const drift = new THREE.Points(
      World.points(700, (i, p) => {
        const a = Math.random() * 6.283;
        const r = R * (0.25 + 1.5 * Math.sqrt(Math.random()));
        p.set([Math.cos(a) * r, top - R * 0.3, Math.sin(a) * r], i * 3);
      }),
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        uniforms: this.u,
        vertexShader: `uniform float uTime,uDread,uR,uPixel; attribute vec4 seed; varying float vA; varying float vH;
          void main(){ float life=fract(seed.x+uTime*(.014+.030*seed.y)); vec3 p=position;
            float a=uTime*(.03+.05*seed.z)+life*2.; p.xz=mat2(cos(a),-sin(a),sin(a),cos(a))*p.xz;
            p.x+=sin(uTime*.6+seed.w*40.)*uR*.04; p.y+=life*uR*1.7;
            vH=seed.w; vA=smoothstep(0.,.12,life)*smoothstep(1.,.55,life)*step(seed.z,.22+.78*uDread)*(.55+.45*sin(uTime*(2.+3.*seed.y)+seed.w*20.));
            vec4 m=modelViewMatrix*vec4(p,1.); gl_Position=projectionMatrix*m; gl_PointSize=uPixel*(.6+1.7*seed.y*seed.y)*230./-m.z; }`,
        fragmentShader: `varying float vA,vH; void main(){ float d=length(gl_PointCoord-.5); float a=smoothstep(.5,.0,d); a*=a; gl_FragColor=vec4(mix(vec3(1.,.36,.10),vec3(1.,.72,.34),vH)*a*vA*1.25,1.); }`,
      }),
    );
    drift.frustumCulled = false;
    drift.renderOrder = 30;
    this.group.add(drift);

    // Up to eight sites of ninety sparks: fire on the brink, smoke on the ruins.
    this.fires = new THREE.Points(
      World.points(8 * 90, () => {}),
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.CustomBlending,
        blendSrc: THREE.OneFactor,
        blendDst: THREE.OneMinusSrcAlphaFactor,
        uniforms: this.u,
        vertexShader: `uniform float uTime,uR,uPixel; attribute vec4 seed; attribute float kind; varying float vL,vK,vS;
          void main(){ vK=kind; vS=seed.w; float sp=kind>1.5?.16:.46; float life=fract(seed.x+uTime*sp*(.6+.7*seed.y)); vL=life; vec3 p=position;
            float a=seed.z*6.283+life*1.6, r=uR*(kind>1.5?.020+.050*life:.030*(1.-life*.7))*sqrt(seed.y+.1);
            p.x+=cos(a)*r+(kind>1.5?life*uR*.05:0.); p.z+=sin(a)*r; p.y+=life*uR*(kind>1.5?.30:.13);
            vec4 m=modelViewMatrix*vec4(p,1.); gl_Position=kind<.5?vec4(9.,9.,9.,1.):projectionMatrix*m;
            gl_PointSize=uPixel*(kind>1.5?1.5+5.*life:3.3*(1.-life)+.5)*(.7+.6*seed.w)*230./-m.z*uR/54.; }`,
        fragmentShader: `varying float vL,vK,vS; void main(){ float d=length(gl_PointCoord-.5); float a=smoothstep(.5,.05,d);
            if(vK>1.5){ float s=a*smoothstep(0.,.15,vL)*(1.-vL)*.30; gl_FragColor=vec4(vec3(.085,.066,.090)*s+vec3(.5,.12,.03)*a*max(0.,.14-vL)*2.,s); }
            else { float s=a*a*(1.-vL)*smoothstep(0.,.08,vL); gl_FragColor=vec4(mix(vec3(1.2,.62,.18),vec3(.95,.16,.04),vL+vS*.2)*s*.62,s*.10); } }`,
      }),
    );
    this.fires.geometry.setAttribute(
      'kind',
      new THREE.BufferAttribute(new Float32Array(8 * 90), 1),
    );
    this.fires.frustumCulled = false;
    this.fires.renderOrder = 29;
    this.group.add(this.fires);
  }

  // ── The ring of turns ────────────────────────────────────────────────────
  private ring() {
    const geometry = new THREE.BoxGeometry(1, 1, 1);
    const material = new THREE.MeshBasicMaterial({ toneMapped: false });
    this.ticks = new THREE.InstancedMesh(geometry, material, 6 * 9);
    this.ticks.frustumCulled = false;
    this.group.add(this.ticks);
    const R = this.scene.disc.radius;
    this.now = new THREE.Mesh(
      new THREE.PlaneGeometry(R * 0.09, R * 0.3),
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        uniforms: this.u,
        vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
        fragmentShader: `uniform float uTime; varying vec2 vUv; ${NOISE} void main(){ float n=fbm(vec2(vUv.x*6.,vUv.y*3.-uTime*1.4)); float x=(vUv.x-.5)*2.; float w=.16+.5*(1.-vUv.y)*(1.-vUv.y); float a=exp(-x*x/(w*w))*pow(max(0.,1.-vUv.y),1.5)*(.35+1.2*n)*smoothstep(1.,.8,abs(x)); if(vUv.y>.985) discard; gl_FragColor=vec4(mix(vec3(1.,.24,.06),vec3(1.,.74,.40),a)*a*1.5,1.); }`,
      }),
    );
    this.now.renderOrder = 28;
    this.group.add(this.now);
  }
  private layRing({ month, turn, turns }: Mood) {
    const R = this.scene.disc.radius;
    const y = this.scene.disc.topY;
    const m = new THREE.Matrix4();
    const at = new THREE.Vector3();
    const q = new THREE.Quaternion();
    const colors = {
      gone: new THREE.Color('#2c1f2f'),
      now: new THREE.Color(2.6, 0.85, 0.28),
      month: new THREE.Color('#c79aa9'),
      later: new THREE.Color('#5d4a63'),
    };
    for (let i = 0; i < 54; i++) {
      const mo = Math.floor(i / 9);
      const t = i % 9;
      // Clockwise from the north, a gap between months.
      const a = -(((mo + ((t + 0.5) / Math.max(turns, 1)) * 0.9) / 6) * Math.PI * 2);
      const shown = t < turns;
      const is =
        mo + 1 < month || (mo + 1 === month && t + 1 < turn)
          ? 'gone'
          : mo + 1 === month && t + 1 === turn
            ? 'now'
            : mo + 1 === month
              ? 'month'
              : 'later';
      at.set(Math.sin(a) * R * 1.03, y - R * 0.006, Math.cos(a) * R * 1.03);
      q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), a);
      const wide = ((R * 1.03 * Math.PI * 2 * 0.9) / 6 / Math.max(turns, 1)) * 0.86;
      m.compose(
        at,
        q,
        new THREE.Vector3(
          shown ? wide : 0,
          shown ? R * 0.012 : 0,
          R * (is === 'now' ? 0.022 : is === 'month' ? 0.014 : 0.008),
        ),
      );
      this.ticks.setMatrixAt(i, m);
      this.ticks.setColorAt(i, colors[is]);
      if (is === 'now') this.now.position.set(at.x, y + R * 0.15, at.z);
    }
    this.ticks.instanceMatrix.needsUpdate = true;
    this.ticks.instanceColor!.needsUpdate = true;
  }

  /** The tower as basalt with a fire inside it. Ember veins climb it as the danger grows. */
  private stone() {
    this.scene.ctx.scene.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return;
      if (o.name.startsWith('Return_to_Dark_Tower') || o.name.startsWith('seal_')) {
        const m = o.material as THREE.MeshPhysicalMaterial;
        if (m.userData.stone) return;
        m.userData.stone = true;
        m.roughness = 0.72;
        m.clearcoat = 0;
        m.specularIntensity = 0.5;
        const seal = o.name.startsWith('seal_');
        m.onBeforeCompile = (shader) => {
          Object.assign(shader.uniforms, this.u);
          shader.vertexShader = shader.vertexShader
            .replace('#include <common>', '#include <common>\nvarying vec3 vAt; varying vec3 vOut;')
            .replace(
              '#include <begin_vertex>',
              '#include <begin_vertex>\nvAt=(modelMatrix*vec4(position,1.)).xyz; vOut=mat3(modelMatrix)*normal;',
            );
          shader.fragmentShader = shader.fragmentShader
            .replace(
              '#include <common>',
              `#include <common>\nvarying vec3 vAt; varying vec3 vOut; uniform float uTime,uDread,uFlash,uHush; ${NOISE}`,
            )
            .replace('#include <opaque_fragment>', BOUND)
            .replace(
              '#include <color_fragment>',
              `#include <color_fragment>
              vec3 out3=normalize(vOut+1e-6); float rad=length(vAt.xz); float high=clamp((vAt.y+15.)/29.,0.,1.);
              vec2 wall=vec2(atan(vAt.x,vAt.z+1e-5)*5.,vAt.y);
              vec2 face=abs(out3.y)>.7?vAt.xz:wall;
              float grain=fbm(face*vec2(1.5,.7)), grit=vnoise(face*9.);
              vec3 rock=mix(vec3(.030,.026,.036),vec3(.135,.112,.120),grain*.75+grit*.25);
              diffuseColor.rgb=${seal ? 'mix(rock,vec3(.30,.19,.10),.55)*(.6+.8*grain)' : 'rock'};`,
            )
            .replace(
              '#include <emissivemap_fragment>',
              `#include <emissivemap_fragment>
              float facing=dot(out3.xz,vAt.xz/max(rad,.01));
              float breath=.82+.18*sin(uTime*1.1+vAt.y*.35)+.25*(fbm(vec2(wall.x*.6,vAt.y*.35-uTime*.5))-.5);
              // Whatever looks at the middle, or lies deep within, is lit by the fire.
              float lit=smoothstep(.15,-.75,facing)*smoothstep(6.8,2.8,rad)+.9*smoothstep(3.7,2.9,rad);
              vec3 hot=mix(vec3(.95,.11,.018),vec3(1.,.50,.14),smoothstep(5.,2.4,rad));
              totalEmissiveRadiance+=hot*min(lit,1.15)*breath*(.75+.55*uDread+1.6*uHush)*(1.-.35*high);
              float ridge=abs(fbm(wall*vec2(.42,.30)+3.)-.5+.05*(vnoise(wall*2.6)-.5));
              float vein=smoothstep(.020,.0,ridge)+.22*smoothstep(.085,.0,ridge);
              float climb=smoothstep(uDread*1.05+.10,uDread*1.05-.22,high+.18*(vnoise(wall*.6)-.5));
              float pulse=.55+.45*sin(vAt.y*.55-uTime*1.7);
              totalEmissiveRadiance+=${seal ? '.12' : '1.'}*vec3(1.,.17,.03)*vein*climb*pulse*step(4.6,rad)*(1.+2.*uHush);
              float rim=pow(clamp(1.-abs(dot(normalize(vNormal),normalize(vViewPosition))),0.,1.),3.);
              totalEmissiveRadiance+=rim*(vec3(.10,.09,.19)*(.8-.35*uDread)+vec3(.55,.50,.9)*uFlash)*step(0.,facing);`,
            );
        };
        m.customProgramCacheKey = () => (seal ? 'table-seal' : 'table-stone');
        m.needsUpdate = true;
      } else if (o.geometry.type === 'CylinderGeometry' && o.parent === this.scene.ctx.scene)
        for (const m of [o.material].flat() as THREE.MeshStandardMaterial[]) {
          m.emissiveIntensity = 0.02;
          m.color.set('#1c100e');
        }
    });
  }

  private lights() {
    const R = this.scene.disc.radius;
    // Fire inside the tower's crown; ember from one side of the world, cold from the other.
    this.hearth = new THREE.PointLight('#ff6a30', 650, R * 1.4, 1.6);
    this.hearth.position.set(0, 15, 0);
    const ember = new THREE.DirectionalLight('#ff7a48', 0.7);
    ember.position.set(R, R * 0.15, -R * 0.7);
    const cold = new THREE.DirectionalLight('#a9b6ff', 0.38);
    cold.position.set(-R, R * 0.8, R * 0.6);
    this.group.add(this.hearth, ember, cold);
  }

  setMood(mood: Mood) {
    gsap.to(this.u.uDread, { value: mood.dread, duration: 2.5, overwrite: true });
    const [x, y, z, w] = mood.glyphs.map((n) => Math.min(1.25, n * 0.72));
    gsap.to(this.u.uGlyph.value, { x, y, z, w, duration: 1.6, overwrite: true });
    const R = this.scene.disc.radius;
    const place = (name: string) => this.scene.at(name, 'building');
    this.u.uHot.value.forEach((v, i) => {
      const p = mood.near[i] ? place(mood.near[i]) : null;
      if (p) v.set(p.x / R, p.z / R, 1);
      else v.z = 0;
    });
    const at = this.fires.geometry.getAttribute('position') as THREE.BufferAttribute;
    const kind = this.fires.geometry.getAttribute('kind') as THREE.BufferAttribute;
    const sites = [
      ...mood.near.map((n) => [n, 1] as const),
      ...mood.gone.map((n) => [n, 2] as const),
    ].slice(0, 8);
    for (let i = 0; i < 8 * 90; i++) {
      const site = sites[Math.floor(i / 90)];
      const p = site && place(site[0]);
      kind.setX(i, p ? site[1] : 0);
      if (p) at.setXYZ(i, p.x, p.y, p.z);
    }
    at.needsUpdate = kind.needsUpdate = true;
    this.layRing(mood);
  }

  /** Lights a whole space: the picked piece's, or the one under the piece in hand. */
  light(as: 'picked' | 'held', space: string | null) {
    this.u.uLit.value.forEach((v, i) => {
      const to = SPACES[i] === space ? 1 : 0;
      if (as === 'held') v.y = to;
      else gsap.to(v, { x: to, duration: to ? 0.35 : 0.2, overwrite: true });
    });
  }
  /** A ring of light running out from a point: ember for harm, green for your own doing. */
  shock(p: { x: number; z: number }, size = 0.35, harm = false) {
    if (this.still) return;
    const w = this.u.uWave.value[this.wave++ % WAVES];
    const R = this.scene.disc.radius;
    w.set(p.x / R, p.z / R, 0, harm ? -size : size);
    gsap.to(w, { z: 1, duration: 0.9 + size, ease: 'power2.out', overwrite: true });
  }
  hush(on: boolean) {
    gsap.to(this.u.uHush, { value: on ? 1 : 0, duration: on ? 0.7 : 1.1, overwrite: true });
    gsap.to(this.hearth, { intensity: on ? 5200 : 650, duration: on ? 0.7 : 1.4, overwrite: true });
  }
  flash(strength = 1) {
    if (this.still) return;
    gsap
      .timeline()
      .to(this.u.uFlash, { value: strength, duration: 0.16, ease: 'power2.out' })
      .to(this.u.uFlash, { value: 0, duration: 1.5, ease: 'power2.out' });
  }

  private tick(dt: number) {
    // The flame always faces you, upright.
    this.now.rotation.y = this.scene.shot().az;
    if (this.still) return;
    this.u.uTime.value += Math.min(dt, 0.1);
    this.nextFlash -= dt;
    if (this.nextFlash < 0) {
      this.nextFlash = 9 + Math.random() * 14 * (1.4 - this.u.uDread.value);
      this.flash(0.35 + 0.5 * this.u.uDread.value);
    }
  }
}
