/**
 * Where Flare stands in a scene. He is drawn by his own renderer on his own clear canvas, so a scene never holds him: it
 * leaves a taped T on its floor and gets out of the way. This sets the scene's camera to the same eye as his, so the
 * floor under him is the floor he is standing on.
 * One unit is one of his units: he is about five tall. His mark is the middle of his feet.
 */
import { DoubleSide, Group, Mesh, MeshStandardMaterial, PlaneGeometry, ShaderMaterial, Vector3 } from 'three';

/* His own camera, from cue/index.js: FRAMES.full, or FRAMES.roomy with more air over his head, and a 19 degree lens. */
const FULL = { x: -0.04, y: 2.5, d: 19.2 };
const ROOMY = { x: 0, y: 2.5, d: 21.3 };
const TAN = Math.tan((9.5 * Math.PI) / 180);
export const TILT = 0.055;

export class Mark {
  /** el: the section. canvas: the scene's own. The camera is moved for you. */
  constructor({ el, canvas, camera, near = 1, far = 90 }) {
    this.host = /** @type {any} */ (el.querySelector('.cx-cue'));
    this.eye = this.host.dataset.cueFrame === 'roomy' ? ROOMY : FULL;
    this.canvas = canvas;
    this.camera = camera;
    this.near = near;
    this.far = far;
    /** Where the mark is in the scene. Move it and the camera goes along, and he stays put on the page. */
    this.at = new Vector3();
    this.unit = 100;
    this.view = { left: -5, right: 5, top: 8, bottom: -1 };
  }

  /** Call it from the scene's size(). */
  size() {
    const { canvas, host, camera, near, far } = this;
    const c = canvas.getBoundingClientRect();
    const r = host.getBoundingClientRect();
    this.unit = r.height / (2 * this.eye.d * TAN);
    const x = r.left + r.width / 2;
    const y = r.top + r.height / 2;
    const k = (near * TAN * 2) / r.height;
    camera.projectionMatrix.makePerspective((c.left - x) * k, (c.right - x) * k, (y - c.top) * k, (y - c.bottom) * k, near, far);
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
    // What the picture shows, in his units, at the depth he stands
    this.view = { left: (c.left - x) / this.unit + this.eye.x, right: (c.right - x) / this.unit + this.eye.x, top: (y - c.top) / this.unit + this.eye.y, bottom: (y - c.bottom) / this.unit + this.eye.y };
    this.place();
  }

  place() {
    const { camera, at } = this;
    camera.position.set(at.x + this.eye.x, at.y + this.eye.y + this.eye.d * TILT, at.z + this.eye.d);
    camera.lookAt(at.x + this.eye.x, at.y + this.eye.y, at.z);
    camera.updateMatrixWorld();
  }

  /** Where a spot in the scene is on the page, from the top left of the scene. */
  spot(v) {
    const { width, height } = this.canvas.getBoundingClientRect();
    const p = v.clone().project(this.camera);
    return [(p.x * 0.5 + 0.5) * width, (0.5 - p.y * 0.5) * height];
  }

  get stage() { return this.host.cueStage && this.host.cueStage.live ? this.host.cueStage : null; }

  /**
   * His own camera steps back for a big pose. In here the floor would slide under him, so it is taken back out, and he
   * keeps his size and his spot. Returns how high he is off the floor.
   */
  hold() {
    const s = this.host.cueStage;
    if (!s) return 0;
    if (s.shadow) s.shadow = 0;
    const { z, cx, up } = s.state;
    const u = this.unit;
    s.canvas.style.transform = `translate(${(cx * u).toFixed(2)}px, ${(-0.45 * Math.max(0, up) * u).toFixed(2)}px) scale(${z.toFixed(4)})`;
    return up + (s.entered ? 0 : s.air || 0);
  }

  /** Hands him back the way he was. */
  off() {
    const s = this.host.cueStage;
    if (!s) return;
    s.shadow = 1;
    s.canvas.style.transform = '';
  }
}

/** Two strips of gaffer tape in a T, torn by hand. His toes go on the bar, and the stem comes toward you so you can see it. */
export function tape(color = '#f2ead8', rough = 0.9) {
  const g = new Group();
  const strip = (w, l, x, z, turn, order) => {
    const geo = new PlaneGeometry(w, l, 10, 1);
    const p = geo.attributes.position;
    // Torn, not cut: the short ends are a little uneven.
    for (let i = 0; i < p.count; i += 1) p.setY(i, p.getY(i) + (((i * 7) % 5) - 2) * 0.018 * Math.sign(p.getY(i)));
    const m = new Mesh(geo, new MeshStandardMaterial({ color, roughness: rough, polygonOffset: true, polygonOffsetFactor: -2 - order, polygonOffsetUnits: -2 }));
    m.rotation.set(-Math.PI / 2, 0, turn);
    m.position.set(x, 0.012 + order * 0.006, z);
    m.receiveShadow = true;
    g.add(m);
  };
  strip(0.44, 2.5, 0.12, 2.1, -0.05, 0);
  strip(0.62, 3.5, 0.08, 1.08, Math.PI / 2 + 0.02, 1);
  return g;
}

/**
 * The soft shadow under him: dark and tight where each shoe meets the floor, wide and faint around him, and a long one
 * thrown to the back right, because his key light is front left. It lets go of the floor when he jumps.
 */
export function contact({ power = 1, tint = '0., 0., 0.', long = 1 } = {}) {
  const m = new Mesh(new PlaneGeometry(13, 13), new ShaderMaterial({
    transparent: true, depthWrite: false, side: DoubleSide, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -6,
    uniforms: { up: { value: 0 }, power: { value: power }, reach: { value: long } },
    vertexShader: 'varying vec2 vF; void main(){ vF = vec2(position.x, -position.y); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `varying vec2 vF; uniform float up; uniform float power; uniform float reach;
      float blob(vec2 c, vec2 r){ vec2 q = (vF - c) / r; return exp(-dot(q, q)); }
      void main(){ float h = max(up, 0.); float g = 1. / (1. + h * .9);
        float shoes = max(blob(vec2(-.36, .28), vec2(.50, .62) * (1. + h * .3)), blob(vec2(.56, .10), vec2(.52, .62) * (1. + h * .3))) * g * g;
        float around = blob(vec2(.1, -.05), vec2(2.1, 1.5) * (1. + h * .18)) * g;
        vec2 dir = normalize(vec2(.62, -1.)); vec2 q = vF - vec2(.1, -.1); float s = dot(q, dir); float a = abs(dot(q, vec2(-dir.y, dir.x)));
        float wide = mix(.7, 2.2, smoothstep(.4, 3.4, s)); float thrown = smoothstep(-.5, .9, s) * smoothstep(6.3, 2.6, s) * (1. - smoothstep(wide * .55, wide * 1.15, a));
        float d = 1. - (1. - shoes * .62) * (1. - around * .34) * (1. - thrown * .26 * reach * g);
        gl_FragColor = vec4(${tint}, d * power); }`,
  }));
  m.rotation.x = -Math.PI / 2;
  m.position.y = 0.02;
  m.renderOrder = 2;
  return m;
}

export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const mix = (a, b, t) => a + (b - a) * t;
/** The same numbers every time, so a scene looks the same on every visit. */
export const dice = (seed = 7) => { let r = seed; return () => { r = (r * 16807) % 2147483647; return r / 2147483647; }; };
