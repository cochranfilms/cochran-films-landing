/**
 * What the Byte and The Operator scene is built from: the blue studio, their two little stages, the six things one job
 * needs, and the phone. It all comes from Creator Collective, where it runs on their own page (src/lib/marketing3d and
 * src/components/byte-and-operator-marketing/three in the coursecreatoracademy repo). When the app changes, take the
 * pictures in /assets/companions/job from there again and check ROWS.
 */
import {
  BackSide, BoxGeometry, BufferGeometry, Color, CylinderGeometry, DirectionalLight, DoubleSide, ExtrudeGeometry, Float32BufferAttribute, Group, HemisphereLight, LatheGeometry, Mesh,
  MeshBasicMaterial, MeshStandardMaterial, PlaneGeometry, PMREMGenerator, Scene, ShaderMaterial, ShadowMaterial, Shape, ShapeGeometry, SphereGeometry, SRGBColorSpace, TorusGeometry, Vector2, Vector4,
} from 'three';
import { paint } from './kit.js';

export const BLUE = '#1b00ff';
export const INK = '#10131f';
const SOFT = '#5d6377';
const LINE = '#e4e5ee';
export const TYPE = 'Inter, system-ui, sans-serif';

/* ——— Shapes ——— */
function rounded(width, height, radius) {
  const x = width / 2; const y = height / 2; const r = Math.min(radius, x, y);
  const s = new Shape();
  s.moveTo(-x + r, -y); s.lineTo(x - r, -y); s.absarc(x - r, -y + r, r, -Math.PI / 2, 0, false);
  s.lineTo(x, y - r); s.absarc(x - r, y - r, r, 0, Math.PI / 2, false);
  s.lineTo(-x + r, y); s.absarc(-x + r, y - r, r, Math.PI / 2, Math.PI, false);
  s.lineTo(-x, -y + r); s.absarc(-x + r, -y + r, r, Math.PI, Math.PI * 1.5, false);
  return s;
}
/**
 * A slab with round corners and a soft edge. Its middle is at zero.
 * @param {number} width @param {number} height @param {number} deep @param {number} radius @param {number} [soft] @param {Shape} [shape]
 */
export function slab(width, height, deep, radius, soft = 0.012, shape) {
  const geo = new ExtrudeGeometry(shape ?? rounded(width - soft * 2, height - soft * 2, radius), { depth: Math.max(0.001, deep - soft * 2), bevelEnabled: true, bevelSize: soft, bevelThickness: soft, bevelSegments: 3, curveSegments: 10 });
  return geo.translate(0, 0, -Math.max(0.001, deep - soft * 2) / 2);
}
/** A flat face with round corners that shows a whole picture. */
export function face(width, height, radius) {
  const geo = new ShapeGeometry(rounded(width, height, radius), 10);
  const at = geo.attributes.position; const uv = geo.attributes.uv;
  for (let i = 0; i < at.count; i += 1) uv.setXY(i, at.getX(i) / width + 0.5, at.getY(i) / height + 0.5);
  return geo;
}
export const mesh = (geo, material, cast = true, get = true) => { const m = new Mesh(geo, material); m.castShadow = cast; m.receiveShadow = get; return m; };
export const stock = () => ({
  white: new MeshStandardMaterial({ color: '#f6f7fc', roughness: 0.52, emissive: '#f6f7fc', emissiveIntensity: 0.1 }),
  dark: new MeshStandardMaterial({ color: '#171a26', roughness: 0.38, metalness: 0.1 }),
  edge: new MeshStandardMaterial({ color: '#2b3044', roughness: 0.3, metalness: 0.35 }),
  metal: new MeshStandardMaterial({ color: '#d5d9e6', roughness: 0.22, metalness: 0.95 }),
  blue: new MeshStandardMaterial({ color: BLUE, roughness: 0.34, emissive: BLUE, emissiveIntensity: 0.22 }),
});
export const printed = (map, roughness = 0.6) => new MeshStandardMaterial({ map, roughness });
/** Something drawn by hand, twice as sharp as it is big. */
const art = (w, h, draw) => paint(w * 2, h * 2, (pen) => { pen.scale(2, 2); draw(pen, w, h); });
const say = (pen, words, x, y, size, weight = 500, color = INK, align = 'left') => { pen.font = `${weight} ${size}px ${TYPE}`; pen.fillStyle = color; pen.textAlign = align; pen.textBaseline = 'alphabetic'; pen.fillText(words, x, y); };
const bar = (pen, x, y, w, h, color = LINE, r = h / 2) => { pen.fillStyle = color; pen.beginPath(); pen.roundRect(x, y, w, h, r); pen.fill(); };
const plain = (pen, w, h, color = '#ffffff') => { pen.fillStyle = color; pen.fillRect(0, 0, w, h); };

/** Creator Collective's mark, in one color. */
export async function mark(color) {
  const image = new Image();
  image.src = '/assets/companions/mark-1.png';
  await image.decode();
  const canvas = document.createElement('canvas');
  canvas.width = image.naturalWidth; canvas.height = image.naturalHeight;
  const pen = canvas.getContext('2d');
  pen.drawImage(image, 0, 0);
  // The file is white on black, so how bright a dot is says how much of the mark is there
  const { r, g, b } = new Color(color).getRGB({ r: 0, g: 0, b: 0 }, SRGBColorSpace);
  const dots = pen.getImageData(0, 0, canvas.width, canvas.height); const d = dots.data;
  for (let i = 0; i < d.length; i += 4) { d[i + 3] = Math.round((d[i] * d[i + 3]) / 255); d[i] = r * 255; d[i + 1] = g * 255; d[i + 2] = b * 255; }
  pen.putImageData(dots, 0, 0);
  return canvas;
}
/** The mark on the back of the phone. */
export const badge = (sign) => paint(256, 256, (pen) => { plain(pen, 256, 256, '#171a26'); pen.drawImage(sign, 28, 28, 200, 200); });

/** A low round stage with a line of light around it. Its top is at zero. */
export function podium(radius, body, glow) {
  const all = new Group();
  const r = radius;
  const side = [[0, 0], [r - 0.06, 0], [r - 0.025, -0.01], [r, -0.045], [r, -0.1]].map(([x, y]) => new Vector2(x, y));
  all.add(mesh(new LatheGeometry(side.reverse(), 56), body), mesh(new CylinderGeometry(r - 0.02, r - 0.02, 0.035, 56, 1, true).translate(0, -0.117, 0), glow, false, false), mesh(new LatheGeometry([new Vector2(r + 0.03, -0.24), new Vector2(r + 0.03, -0.16), new Vector2(r, -0.135), new Vector2(0, -0.135)], 56), body));
  return all;
}
/** The soft dark spot under someone's feet. */
export const footShade = () => paint(128, 128, (pen, w, h) => {
  const g = pen.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
  g.addColorStop(0, 'rgba(0,0,0,.75)'); g.addColorStop(0.45, 'rgba(0,0,0,.4)'); g.addColorStop(1, 'rgba(0,0,0,0)');
  pen.fillStyle = g; pen.fillRect(0, 0, w, h);
});
/** A white check on a blue coin: it is made. */
export function checkCoin(s) {
  const all = new Group();
  const front = mesh(face(0.32, 0.32, 0.16), printed(art(96, 96, (pen, w, h) => { plain(pen, w, h, BLUE); pen.strokeStyle = '#fff'; pen.lineWidth = 11; pen.lineCap = 'round'; pen.lineJoin = 'round'; pen.beginPath(); pen.moveTo(28, 50); pen.lineTo(43, 64); pen.lineTo(69, 34); pen.stroke(); }), 0.4), false, false);
  front.position.z = 0.032;
  all.add(mesh(new CylinderGeometry(0.2, 0.2, 0.06, 36).rotateX(Math.PI / 2), s.white), front);
  return all;
}

/* ——— The studio: a floor that curves up into a wall, and one soft lamp with real shadows ——— */
function bend(wide, front, back, round, tall) {
  const line = [[front, 0], [back + round, 0]];
  for (let i = 1; i <= 14; i += 1) { const a = (i / 14) * (Math.PI / 2); line.push([back + round - Math.sin(a) * round, round - Math.cos(a) * round]); }
  line.push([back, tall]);
  const at = []; const order = [];
  line.forEach(([z, y], i) => { at.push(-wide, y, z, wide, y, z); if (i) { const n = i * 2; order.push(n - 2, n - 1, n, n - 1, n + 1, n); } });
  const geo = new BufferGeometry();
  geo.setAttribute('position', new Float32BufferAttribute(at, 3));
  geo.setIndex(order);
  geo.computeVertexNormals();
  return geo;
}
/** Two draws: the color, and the shadows that fall on it. `night` is what it looks like before the lights come on. */
export function backdrop({ night, deep, mid, pool, at, reach, shade, dark, back = -5.5 }) {
  const geo = bend(34, 16, back, 3.6, 26);
  const paper = new ShaderMaterial({
    toneMapped: false,
    uniforms: { night: { value: new Color(night) }, deep: { value: new Color(deep) }, mid: { value: new Color(mid) }, pool: { value: new Color(pool) }, lampAt: { value: new Vector2(...at) }, reach: { value: reach }, power: { value: 1 }, flash: { value: 0 } },
    vertexShader: 'varying vec3 vAt; void main() { vAt = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform vec3 night, deep, mid, pool; uniform vec2 lampAt; uniform float reach, power, flash; varying vec3 vAt;
      void main() {
        float wall = length((vAt.xy - lampAt) * vec2(0.62, 1.0)) / reach;
        float ground = length((vAt.xz - vec2(lampAt.x, 0.6)) * vec2(0.55, 1.0)) / (reach * 0.8);
        float up = smoothstep(0.0, 3.0, vAt.y);
        float d = mix(ground, wall, up);
        vec3 c = mix(mid, deep, smoothstep(0.35, 1.9, d));
        c = mix(c, pool, exp(-d * d * 2.6) * 0.62);
        /* The light opens from the middle. */
        c = mix(night, c, smoothstep(d * 0.62 - 0.28, d * 0.62 + 0.1, power * 1.7 - 0.1));
        c = mix(c, vec3(0.62, 0.55, 1.0), flash * exp(-d * d * 1.6) * 0.55);
        gl_FragColor = vec4(c, 1.0);
        #include <colorspace_fragment>
        /* A hair of grain, so a soft fade never shows steps. */
        gl_FragColor.rgb += (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) / 160.0;
      }`,
  });
  const shadow = new Mesh(geo, new ShadowMaterial({ color: new Color(shade), opacity: dark, toneMapped: false }));
  shadow.receiveShadow = true;
  shadow.renderOrder = 1;
  shadow.position.set(0, 0.004, 0.004);
  return { sheet: new Mesh(geo, paper), shadow, paper };
}
const LAMPS = [
  { power: 8, color: '#f3f4ff', at: [-2, 7, 2], size: [8, 0.2, 5] },
  { power: 5, color: '#7a86ff', at: [-7, 2, 1], size: [0.2, 6, 4] },
  { power: 4.5, color: '#fff1df', at: [7, 2.5, 2], size: [0.2, 5, 3] },
  { power: 1.6, color: '#ffffff', at: [0, 3, 9], size: [7, 2.4, 0.2] },
];
export function light(scene, renderer, phone) {
  const key = new DirectionalLight('#fff7ec', 2.7);
  const reach = 6.5;
  key.position.set(-4.2, 9, 7.5);
  key.target.position.set(0, 1.4, 0);
  key.castShadow = true;
  key.shadow.mapSize.setScalar(phone ? 1024 : matchMedia('(pointer: coarse)').matches ? 1536 : 2048);
  Object.assign(key.shadow.camera, { left: -reach, right: reach, top: reach, bottom: -reach * 0.7, near: 2, far: 24 });
  key.shadow.radius = phone ? 4 : 7;
  key.shadow.bias = -0.0022;
  key.shadow.normalBias = 0.05;
  const fill = new HemisphereLight('#dfe3ff', '#1a1172', 0.7);
  scene.add(key, key.target, fill);
  /* What the shiny things reflect */
  const room = new Scene();
  const cube = new BoxGeometry(1, 1, 1); const ball = new SphereGeometry(20, 24, 16);
  const made = [new MeshBasicMaterial({ color: new Color('#10123a'), side: BackSide, toneMapped: false })];
  room.add(new Mesh(ball, made[0]));
  for (const { power, color, at, size } of LAMPS) {
    const m = new MeshBasicMaterial({ color: new Color(color).multiplyScalar(power), toneMapped: false });
    made.push(m);
    const lamp = new Mesh(cube, m);
    lamp.position.set(at[0], at[1], at[2]); lamp.scale.set(size[0], size[1], size[2]);
    room.add(lamp);
  }
  const maker = new PMREMGenerator(renderer);
  const soft = maker.fromScene(room, 0.03);
  maker.dispose(); cube.dispose(); ball.dispose(); made.forEach((m) => m.dispose());
  scene.environment = soft.texture;
  scene.environmentIntensity = 0.95;
  return { key, fill, off: () => { soft.dispose(); key.dispose(); } };
}

/* ——— The six things of one job. Byte's papers are white, The Operator's things are dark. ——— */
const THINGS = {
  /** Save them to your contacts. */
  contact(s) {
    const all = new Group();
    const front = mesh(face(1.5, 0.94, 0.12), printed(art(300, 188, (pen, w, h) => {
      plain(pen, w, h);
      pen.fillStyle = BLUE; pen.beginPath(); pen.arc(64, h / 2, 38, 0, 7); pen.fill();
      say(pen, 'SL', 64, h / 2 + 11, 31, 700, '#ffffff', 'center');
      say(pen, 'Sara Lee', 122, 86, 32, 800);
      say(pen, 'Wedding client', 123, 113, 16.5, 500, SOFT);
      bar(pen, 123, 130, 118, 9);
    })), false);
    front.position.z = 0.032;
    all.add(mesh(slab(1.56, 1, 0.06, 0.14), s.white), front);
    return all;
  },
  /** Make a bill. A sheet of paper that is never quite flat. */
  bill(s, { ink }) {
    const map = art(300, 388, (pen, w, h) => {
      plain(pen, w, h);
      pen.drawImage(ink, 24, 24, 42, 42);
      say(pen, 'Bill', w - 26, 54, 28, 800, INK, 'right');
      bar(pen, 26, 88, w - 52, 1.5);
      say(pen, 'For Sara Lee', 26, 122, 18, 700);
      say(pen, 'Wedding, June 12', 26, 146, 16, 500, SOFT);
      bar(pen, 26, 178, 150, 9); bar(pen, w - 82, 178, 56, 9);
      bar(pen, 26, 202, 112, 9); bar(pen, w - 70, 202, 44, 9);
      bar(pen, 26, 236, w - 52, 1.5);
      say(pen, 'Total', 26, 284, 17, 600, SOFT);
      say(pen, '$4,000', w - 25, 290, 43, 800, INK, 'right');
      bar(pen, 26, 324, 96, 36, '#ebe9ff', 18);
      say(pen, 'Draft', 74, 348, 16.5, 700, BLUE, 'center');
    });
    const geo = new PlaneGeometry(1.16, 1.5, 14, 18);
    const at = geo.attributes.position;
    for (let i = 0; i < at.count; i += 1) { const x = at.getX(i); const y = at.getY(i); at.setZ(i, -0.13 * x * x + 0.05 * Math.sin(y * 1.7 + 0.5) + Math.max(0, x + y - 0.95) * 0.32); }
    geo.computeVertexNormals();
    return mesh(geo, new MeshStandardMaterial({ map, roughness: 0.78, side: DoubleSide, emissive: '#ffffff', emissiveMap: map, emissiveIntensity: 0.14 }), true, false); // so thin that its own shadow would fall on it
  },
  /** Set up the client emails. */
  emails(s) {
    const all = new Group();
    const w = 1.5; const h = 1.02;
    const flap = new Shape([new Vector2(-w / 2 + 0.05, 0), new Vector2(w / 2 - 0.05, 0), new Vector2(0.09, -0.6), new Vector2(0, -0.64), new Vector2(-0.09, -0.6)]);
    const top = mesh(slab(1, 1, 0.045, 0, 0.014, flap), new MeshStandardMaterial({ color: '#e3e4f6', roughness: 0.55 }));
    top.position.set(0, h / 2 - 0.03, 0.055);
    top.rotation.x = 0.03;
    const seal = mesh(new CylinderGeometry(0.125, 0.125, 0.05, 32).rotateX(Math.PI / 2), s.blue);
    seal.position.set(0, -0.06, 0.1);
    all.add(mesh(slab(w, h, 0.09, 0.08, 0.02), s.white), top, seal);
    return all;
  },
  /** Hold the time on your calendar. */
  calendar(s) {
    const all = new Group();
    const front = mesh(face(1.26, 1.26, 0.07), printed(art(300, 300, (pen, w, h) => {
      plain(pen, w, h);
      pen.fillStyle = BLUE; pen.fillRect(0, 0, w, 76);
      say(pen, 'June', w / 2, 51, 35, 800, '#ffffff', 'center');
      // June 2027 starts on a Tuesday, so the 12th is a Saturday.
      for (let day = 1; day <= 30; day += 1) {
        const cell = day + 1; const x = 33 + (cell % 7) * 39; const y = 112 + Math.floor(cell / 7) * 39;
        if (day === 12) { pen.fillStyle = BLUE; pen.beginPath(); pen.arc(x, y - 6, 19, 0, 7); pen.fill(); }
        say(pen, String(day), x, y, 17, day === 12 ? 800 : 500, day === 12 ? '#ffffff' : '#4a5064', 'center');
      }
    })), false);
    front.position.z = 0.092;
    all.add(mesh(slab(1.4, 1.4, 0.17, 0.13, 0.03), s.dark), front);
    const ring = new TorusGeometry(0.085, 0.022, 10, 28).rotateY(Math.PI / 2);
    for (const x of [-0.36, 0.36]) { const r = mesh(ring, s.metal); r.position.set(x, 0.7, 0.02); all.add(r); }
    return all;
  },
  /** Make the folders. */
  folders(s) {
    const all = new Group();
    const w = 1.56; const h = 1.08; const x = w / 2; const y = h / 2;
    const back = new Shape([new Vector2(-x, -y), new Vector2(x, -y), new Vector2(x, y - 0.1), new Vector2(-0.12, y - 0.1), new Vector2(-0.24, y + 0.08), new Vector2(-x + 0.04, y + 0.08), new Vector2(-x, y + 0.02)]);
    all.add(mesh(slab(1, 1, 0.06, 0, 0.022, back), s.edge));
    for (const [lean, up, z] of [[-0.03, 0.12, 0.05], [0.025, 0.07, 0.08]]) { const page = mesh(slab(w - 0.2, h - 0.12, 0.016, 0.03, 0.004), s.white); page.position.set(0.02, up, z); page.rotation.z = lean; all.add(page); }
    const door = new Group();
    const front = mesh(face(w - 0.06, h - 0.16, 0.07), printed(art(300, 184, (pen, W, H) => { plain(pen, W, H, '#171a26'); bar(pen, 24, H - 82, 172, 54, '#ffffff', 12); say(pen, 'Sara Lee', 42, H - 47, 26, 700); }), 0.42), false);
    front.position.z = 0.036;
    door.add(mesh(slab(w, h - 0.1, 0.06, 0.09, 0.02), s.dark), front);
    door.position.set(0, -0.06, 0.15);
    door.rotation.x = 0.1;
    all.add(door);
    return all;
  },
  /** Start the gallery: three prints, the best one in front. */
  gallery(s, { photos }) {
    const all = new Group();
    const base = slab(1.5, 1.06, 0.026, 0.035, 0.006);
    const print = face(1.38, 0.94, 0.012);
    [[0.3, 0.2, -0.1, -0.2], [-0.26, 0.13, -0.05, 0.13], [0, -0.07, 0.02, -0.03]].forEach(([x, y, z, turn], i) => {
      const one = new Group();
      const front = mesh(print, printed(photos[i], 0.36), false);
      front.position.z = 0.015;
      one.add(mesh(base, s.white), front);
      one.position.set(x, y, z);
      one.rotation.z = turn;
      all.add(one);
    });
    return all;
  },
};
/** The first three are Byte's, the last three are The Operator's. */
export const IDS = ['contact', 'bill', 'emails', 'calendar', 'folders', 'gallery'];
export const PHOTOS = ['glow', 'dance', 'couple'].map((n) => `/assets/companions/job/${n}.webp`);
export const makeThing = (id, s, bring) => THINGS[id](s, bring);

/* ——— The phone. Its screen is real pictures of the app: the plan before the yes and after it, and the answers people ask for. ——— */
/** The whole picture, the bar on top and the box at the bottom, in CSS pixels on a phone 390 wide. */
export const SHEET = { width: 390, height: 1932, head: 111, foot: 66 };
/** Each row of the plan: from the top of the picture, and how tall. */
export const ROWS = { contact: [840, 87], bill: [934, 66], emails: [1008, 87], calendar: [1129, 88], folders: [1225, 66], gallery: [1299, 87] };
/** Rows below those six. They come with the last one. */
const REST = [1393, 318];
export const YES = { x: 195, y: 1804, width: 358, height: 44 };
export const SCROLL = { rows: 698, yes: 1082, made: 1080 };
export const WIDE = 1.96;
export const TALL = 4.04;
const GLASS_W = WIDE - 0.13;
const GLASS_H = TALL - 0.13;
export const VIEW = (SHEET.width * GLASS_H) / GLASS_W;
const linear = (rgb) => rgb.map((v) => (((v / 255 + 0.055) / 1.055) ** 2.4).toFixed(4)).join(', ');
/** Where a spot on the picture is on the phone, from its middle. */
export const spot = (x, y, scroll) => [(x / SHEET.width - 0.5) * GLASS_W, (0.5 - (y - scroll) / VIEW) * GLASS_H];

export function makePhone(s, plan, made, back) {
  const f = (n) => n.toFixed(1);
  const screen = new ShaderMaterial({
    toneMapped: false,
    uniforms: {
      plan: { value: plan }, made: { value: made }, answer: { value: made },
      /** 0 = the plan, 1 = what was made. It comes in from the top. asked: 1 = an answer to one of the visitor's questions. */
      flip: { value: 0 }, asked: { value: 0 }, scroll: { value: 0 }, scrolled: { value: 0 }, press: { value: 0 },
      rows: { value: [...Object.values(ROWS), REST].map(([y, h]) => new Vector4(16, y, 358, h)) },
      shown: { value: [0, 0, 0, 0, 0, 0, 0] },
    },
    vertexShader: 'varying vec2 vUv; varying vec3 vN; varying vec3 vP; void main() { vUv = uv; vec4 at = modelViewMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * normal); vP = at.xyz; gl_Position = projectionMatrix * at; }',
    fragmentShader: `uniform sampler2D plan, made, answer; uniform float flip, asked, scroll, scrolled, press; uniform vec4 rows[7]; uniform float shown[7]; varying vec2 vUv; varying vec3 vN; varying vec3 vP;
      const float W = ${f(SHEET.width)}; const float H = ${f(SHEET.height)}; const float V = ${VIEW.toFixed(3)}; const float HEAD = ${f(SHEET.head)}; const float FOOT = ${f(SHEET.foot)}; const float TOP = ${(VIEW - 780).toFixed(3)};
      const vec3 PANEL = vec3(${linear([246, 244, 240])});
      float inside(vec2 p, vec4 r, float round) { vec2 q = abs(p - r.xy - r.zw * 0.5) - r.zw * 0.5 + round; return 1.0 - smoothstep(-0.8, 0.8, length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - round); }
      vec2 paper(vec2 p, float by) { return vec2(p.x, p.y < HEAD ? p.y : p.y > V - FOOT ? H - (V - p.y) : p.y + by); }
      void main() {
        vec2 p = vec2(vUv.x * W, (1.0 - vUv.y) * V);
        vec2 ux = dFdx(vUv); vec2 uy = dFdy(vUv);
        vec3 c;
        if (asked > 0.5) {
          /* An answer: the clock's strip of a real phone on top, and the picture under it. */
          vec3 a = textureGrad(answer, vec2(vUv.x, 1.0 - (p.y - TOP) / 780.0), ux * vec2(1.0, V / 780.0), uy * vec2(1.0, V / 780.0)).rgb;
          c = mix(PANEL, a, step(TOP, p.y));
          c = mix(c, vec3(0.004), inside(p, vec4(W * 0.5 - 52.0, 15.0, 104.0, 28.0), 14.0));
        } else {
          vec2 dx = ux * vec2(1.0, V / H); vec2 dy = uy * vec2(1.0, V / H);
          vec2 a = paper(p, scroll); vec2 b = paper(p, scrolled);
          vec3 one = textureGrad(plan, vec2(a.x / W, 1.0 - a.y / H), dx, dy).rgb;
          if (p.y > HEAD && p.y < V - FOOT) {
            for (int i = 0; i < 7; i++) {
              float in_ = inside(a, rows[i] + vec4(-1.5, -1.5, 3.0, 3.0), 15.0);
              one = mix(one, PANEL, in_ * (1.0 - smoothstep(0.0, 0.5, shown[i])));
              /* It lights up for a moment when its thing lands. */
              float lit = smoothstep(0.0, 0.4, shown[i]) * (1.0 - smoothstep(0.4, 1.0, shown[i]));
              one = mix(one, vec3(0.42, 0.36, 1.0), in_ * lit * 0.5);
            }
            float yes = inside(a, vec4(${f(YES.x - YES.width / 2)}, ${f(YES.y - YES.height / 2)}, ${f(YES.width)}, ${f(YES.height)}), 22.0);
            one = mix(one, vec3(1.0), yes * press * 0.34);
          }
          vec3 two = textureGrad(made, vec2(b.x / W, 1.0 - b.y / H), dx, dy).rgb;
          c = mix(one, two, smoothstep(0.0, 0.12, flip * 1.12 - (1.0 - vUv.y)));
        }
        vec3 n = normalize(vN); vec3 r = reflect(normalize(vP), n);
        c += vec3(0.9, 0.93, 1.0) * smoothstep(0.22, 0.0, abs(r.x * 0.9 + r.y * 0.5 - 0.42)) * 0.05;
        gl_FragColor = vec4(c, 1.0);
        #include <colorspace_fragment>
      }`,
  });
  const all = new Group();
  const glass = mesh(face(GLASS_W, GLASS_H, 0.2), screen, false, false);
  glass.position.z = 0.103;
  const shell = mesh(slab(WIDE, TALL, 0.2, 0.26, 0.035), s.dark);
  const rim = mesh(slab(WIDE + 0.03, TALL + 0.03, 0.11, 0.275, 0.03), s.metal);
  const key = mesh(slab(0.05, 0.5, 0.06, 0.02), s.metal);
  key.position.set(WIDE / 2 + 0.02, 0.7, 0);
  /* The back, seen for a moment while it spins */
  const sign = mesh(face(0.62, 0.62, 0.1), printed(back, 0.38), false);
  sign.position.set(0, 0.5, -0.104); sign.rotation.y = Math.PI;
  const eyes = [0.42, 0].map((y) => { const eye = mesh(new CylinderGeometry(0.15, 0.15, 0.06, 28).rotateX(Math.PI / 2), s.edge); eye.position.set(0.62, 1.4 + y, -0.12); return eye; });
  all.add(rim, shell, glass, key, sign, ...eyes);
  return { all, screen };
}
