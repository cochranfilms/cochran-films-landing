/**
 * Byte and The Operator, one real job. The lights come on and there they are. One sentence hangs in a blue studio, its words
 * turn into things, the papers go to Byte and the shoot goes to The Operator, it all lands in one plan on one phone, somebody
 * says yes, and everything is there. Then it is the visitor's turn: they ask, the phone spins, and the answer is on it.
 *
 * The story comes from Creator Collective (see jobkit.js). Byte and The Operator are not in here. They are the living ones on
 * the page (companions/), and this scene tells the page where their little stages are, so they stand on them while the camera
 * moves. They are always in front, so everything keeps to the middle and above.
 *
 * The page hears how far the story is with job:at, and says what was asked with job:ask (js/branding.js).
 */
import { AdditiveBlending, CatmullRomCurve3, Color, CylinderGeometry, DoubleSide, Euler, Group, InstancedMesh, Mesh, MeshBasicMaterial, NeutralToneMapping, Object3D, PerspectiveCamera, PlaneGeometry, Quaternion, Scene, ShaderMaterial, TorusGeometry, TubeGeometry, Vector3 } from 'three';
import { paint, type } from './kit.js';
import { clamp, dice, mix } from './mark.js';
import { BLUE, IDS, INK, PHOTOS, ROWS, SCROLL, SHEET, TALL, TYPE, WIDE, YES, backdrop, badge, checkCoin, face, footShade, light, makePhone, makeThing, mark, mesh, podium, printed, slab, spot, stock } from './jobkit.js';

const FOV = 26;
/** When the lights, the job and the visitor's turn start, as a share of the scroll. js/branding.js has the words that go with them. */
const HELLO = [0.05, 0.125];
const STORY = [0.1, 0.84];
const TURN = [0.865, 0.925];
/** When each part of the job starts, as a share of the job. */
const B = { words: 0.05, sorted: 0.36, phone: 0.48, yes: 0.79, made: 0.85 };
const span = (x, a, b) => clamp((x - a) / (b - a));
const ease = (t) => t * t * (3 - 2 * t);
/** Comes in quickly and settles. */
const settle = (t) => 1 - (1 - t) ** 3;
/** Comes in, goes a touch too far and rests. */
const land = (t) => { const u = t - 1; return 1 + 2.1 * u ** 3 + 1.1 * u ** 2; };
const follow = (at, to, pull, dt) => at + (to - at) * (1 - Math.exp(-pull * dt));

/** The words that turn into something, in the order they are said. `or` is where it is when the word is not found. */
const FROM = [
  { word: /wedding/, makes: ['folders'], or: [0.55, 0.25] },
  { word: /Sara Lee/, makes: ['contact'], or: [0.2, 0.42] },
  { word: /June 12/, makes: ['calendar'], or: [0.5, 0.42] },
  { word: /\$4,000/, makes: ['bill'], or: [0.8, 0.42] },
  { word: /everything/, makes: ['gallery', 'emails'], or: [0.6, 0.7] },
];
const ORDER = FROM.flatMap((one) => one.makes);
/** How much closer the camera comes for the plan. */
const PUSH = { wide: 0.085, tall: 0.03 };
const BUBBLE = { w: 4.5, h: 1.96, px: 900, py: 392 };

/** The sentence, in ink on white. Words that already turned into something are white on blue. */
function write(pen, words, lit) {
  const { px, py } = BUBBLE;
  pen.fillStyle = '#ffffff'; pen.fillRect(0, 0, px, py);
  let size = 62; let lines = [];
  for (; size > 26; size -= 3) {
    pen.font = `700 ${size}px ${TYPE}`;
    lines = [''];
    for (const word of words.split(/\s+/)) { const next = `${lines[lines.length - 1]} ${word}`.trim(); if (pen.measureText(next).width > px - 110) lines.push(word); else lines[lines.length - 1] = next; }
    if (lines.length * size * 1.36 < py - 60) break;
  }
  const step = size * 1.36;
  const top = (py - lines.length * step) / 2 + size * 1.02;
  pen.textAlign = 'left'; pen.textBaseline = 'alphabetic';
  const found = FROM.map((one, i) => {
    for (let n = 0; n < lines.length; n += 1) {
      const hit = one.word.exec(lines[n]);
      if (!hit) continue;
      const x = 55 + pen.measureText(lines[n].slice(0, hit.index)).width; const w = pen.measureText(hit[0]).width; const y = top + n * step;
      if (i < lit) { pen.fillStyle = BLUE; pen.beginPath(); pen.roundRect(x - 10, y - size * 0.92, w + 20, size * 1.24, 14); pen.fill(); }
      return { x: x + w / 2, y: y - size * 0.32, words: hit[0], left: x, base: y };
    }
    return { x: one.or[0] * px, y: one.or[1] * py, words: '', left: 0, base: 0 };
  });
  pen.fillStyle = INK;
  lines.forEach((text, n) => pen.fillText(text, 55, top + n * step));
  pen.fillStyle = '#ffffff';
  found.forEach((one, i) => { if (i < lit && one.words) pen.fillText(one.words, one.left, one.base); });
  return found;
}

const rest = (x, y, z, turnX, turnY, turnZ, size) => ({ at: new Vector3(x, y, z), turn: new Euler(turnX, turnY, turnZ), size });
/**
 * Where everything stands, for this shape of window. Wide: they stand left and right of the phone. Tall: in the two lower
 * corners. `words` is how far down the big words reach, as a share of the height: the phone starts below them.
 */
function layout(w, h, words) {
  const shape = w / h;
  if (shape > 1.05) {
    const high = Math.max(6.1, 9.5 / shape);
    const out = Math.min(3.5, (high * shape * (1 - PUSH.wide)) / 2 - 1.36);
    const low = 0.12;
    const phone = Math.min(0.99, (high / 2 - 0.72 + (high / 2 - words * high) * (1 - PUSH.wide) - 0.12 - low) / TALL);
    return {
      sky: high * (1 - words) - 0.72, tall: false, far: high, foot: 0.72, look: new Vector3(0, high / 2 - 0.72, 0), ring: 2.3,
      bubble: { at: new Vector3(0, 2.6, -1.1), size: Math.min(1.08, (out - 0.75) / 2.3) }, phone: { at: new Vector3(0, low + (phone * TALL) / 2, 0.1), size: phone },
      out, up: 0.24, stand: [2.12, 2.42],
      near: {
        contact: rest(-out - 0.5, 3.36, -0.9, 0.04, 0.34, 0.1, 0.84), bill: rest(-out + 0.92, 3.34, -0.5, 0.02, 0.26, -0.07, 0.82), emails: rest(Math.min(-1.62, -out + 1.78), 1.86, 0, 0.02, 0.24, 0.08, 0.8),
        calendar: rest(Math.max(1.6, out - 1.78), 1.92, 0, 0.02, -0.26, -0.07, 0.8), folders: rest(out - 1.1, 3.46, -0.5, 0.05, -0.2, 0.06, 0.8), gallery: rest(out + 0.56, 3.58, -0.9, 0.02, -0.34, -0.08, 0.78),
      },
      end: {
        contact: rest(-out - 0.56, 3.42, -0.9, 0.04, 0.3, 0.08, 0.84), bill: rest(-out + 1.04, 3.3, -0.4, 0.02, 0.24, -0.06, 0.84), emails: rest(Math.min(-1.66, -out + 1.62), 1.5, 0.1, 0.02, 0.24, 0.06, 0.78),
        calendar: rest(Math.max(1.62, out - 1.66), 1.6, 0.1, 0.02, -0.26, -0.06, 0.78), folders: rest(out - 1.1, 3.44, -0.4, 0.05, -0.2, 0.05, 0.8), gallery: rest(out + 0.56, 3.58, -0.9, 0.02, -0.3, -0.07, 0.78),
      },
    };
  }
  const high = Math.max(6.7, 4.35 / shape);
  const wide = high * shape;
  const out = wide / 2 - 1.06;
  const mid = high - 0.6 - high * Math.max(0.17, words) - 0.24; // under the words
  const up = 2.75 + (mid - 2.75) / 2;
  const s = 0.56;
  const x = wide / 2 - 0.5;
  const middle = Math.min(up, (mid + 2.3) / 2 - 0.04);
  const room = Math.max(0, wide - 4.5) * 1.15; // a tablet has space next to the phone
  return {
    sky: high * (1 - words) - 0.6, tall: true, far: high, foot: 0.6, look: new Vector3(0, high / 2 - 0.6, 0), ring: Math.min(2.2, wide / 2 - 0.12),
    bubble: { at: new Vector3(0, up + 0.1, 0), size: Math.min(1.3, (wide - 0.5) / BUBBLE.w) }, phone: { at: new Vector3(0, up - 0.15, 0), size: Math.min(0.92, (mid - 2.05) / TALL) },
    out, up: 0.22, stand: [1.78, 2.02],
    near: {
      contact: rest(-x + 0.05, mid - 0.42, -0.3, 0, 0.2, 0.1, s), bill: rest(-x + 0.55 + room * 0.6, middle + 0.06, 0, 0, 0.2, -0.06, s * 1.1), emails: rest(-x + 0.1, 2.75, -0.2, 0, 0.2, 0.08, s),
      calendar: rest(x - 0.05, 2.85, -0.2, 0, -0.2, -0.07, s), folders: rest(x - 0.5 - room * 0.6, middle + 0.06, 0, 0, -0.2, 0.06, s), gallery: rest(x - 0.32, mid - 0.45, -0.3, 0, -0.2, -0.08, s),
    },
    end: {
      contact: rest(-x + 0.08, mid - 0.4, 0, 0, 0.3, 0.08, s * 0.86), bill: rest(-x - 0.02 + room, middle, 0.1, 0, 0.3, -0.05, s * 0.86), emails: rest(-x + 0.06, 2.72, 0, 0, 0.3, 0.06, s * 0.86),
      calendar: rest(x - 0.04, 2.76, 0, 0, -0.3, -0.06, s * 0.86), folders: rest(x - 0.04 - room, middle, 0.1, 0, -0.3, 0.05, s * 0.86), gallery: rest(x - 0.16, mid - 0.45, 0, 0, -0.3, -0.06, s * 0.8),
    },
  };
}

/** A ring of light behind the phone, in six pieces. Each one comes on when its thing lands. */
const ringLight = () => new ShaderMaterial({
  transparent: true, depthWrite: false, toneMapped: false, blending: AdditiveBlending,
  uniforms: { lit: { value: [0, 0, 0, 0, 0, 0] }, on: { value: 0 }, beat: { value: 0 }, words: { value: 1 } },
  vertexShader: 'varying vec2 vAt; void main() { vAt = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: `uniform float lit[6]; uniform float on, beat, words; varying vec2 vAt;
    void main() {
      float r = length(vAt); float d = abs(r - 1.0);
      /* 0 at the top, 1 at the bottom. The left half is Byte's, the right half is The Operator's. */
      float a = acos(clamp(vAt.y / max(r, 0.001), -1.0, 1.0)) / 3.14159265;
      float gap = smoothstep(0.0, 0.012, abs(vAt.x)) * smoothstep(0.004, 0.012, abs(fract(a * 3.0 + 0.5) - 0.5) / 3.0);
      int i = int(min(2.0, floor(a * 3.0))) + (vAt.x > 0.0 ? 3 : 0);
      float l = 0.0; for (int n = 0; n < 6; n++) if (n == i) l = lit[n];
      float flash = max(0.0, l - 1.0);
      /* The glow has no gaps: it is the light of every piece, more of it the closer that piece is. */
      float at = (vAt.x > 0.0 ? a : 2.0 - a) * 3.0; float g = 0.0; float all = 0.0;
      for (int n = 0; n < 6; n++) { float c = n < 3 ? 5.5 - float(n) : float(n) - 2.5; float far = abs(at - c); far = min(far, 6.0 - far); float k = exp(-far * far * 1.6); g += lit[n] * k; all += k; }
      g /= all;
      float core = smoothstep(0.02, 0.012, d) * gap;
      float halo = exp(-d * 9.0) * 0.36 + exp(-d * 34.0) * 0.5;
      halo *= 1.0 - 0.75 * words * smoothstep(0.9, 1.12, vAt.y);
      vec3 c = vec3(0.36, 0.28, 1.0) * core * 0.45 + vec3(0.72, 0.66, 1.0) * (core * 1.1 * min(1.0, l) + halo * 0.5 * min(1.0, g)) + vec3(0.9, 0.88, 1.0) * halo * max(0.0, g - 1.0) * 0.8 + vec3(0.9, 0.88, 1.0) * core * flash * 0.5;
      float wave = smoothstep(0.09, 0.0, abs(r - 1.0 - beat * 0.4)) * (1.0 - beat) * step(0.001, beat) * (1.0 - smoothstep(0.55, 0.98, vAt.y)); /* not behind the words */
      c += vec3(0.75, 0.7, 1.0) * wave * 0.5;
      gl_FragColor = vec4(c * on, 1.0);
      #include <colorspace_fragment>
    }`,
});
/** The light that falls on each of them from above. */
const beamLight = () => new ShaderMaterial({
  transparent: true, depthWrite: false, toneMapped: false, blending: AdditiveBlending, side: DoubleSide,
  uniforms: { on: { value: 0 }, hello: { value: 0 } },
  vertexShader: 'varying float vUp; varying vec3 vN; varying vec3 vP; void main() { vUp = uv.y; vec4 at = modelViewMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * normal); vP = normalize(-at.xyz); gl_Position = projectionMatrix * at; }',
  fragmentShader: `uniform float on, hello; varying float vUp; varying vec3 vN; varying vec3 vP;
    void main() {
      float edge = pow(abs(dot(normalize(vN), normalize(vP))), 2.4);
      /* While they say hello the words are in front of it, so it fades on the way up. */
      float strong = mix(0.12 + 0.5 * vUp * vUp, 0.26 * (1.0 - 0.96 * smoothstep(0.12, 0.33, vUp)), hello);
      gl_FragColor = vec4(vec3(0.68, 0.66, 1.0) * edge * smoothstep(0.0, 0.16, vUp) * strong * 0.34 * on, 1.0);
      #include <colorspace_fragment>
    }`,
});
/** The light a thing leaves behind on its way. */
const trail = () => new ShaderMaterial({
  transparent: true, depthWrite: false, toneMapped: false, blending: AdditiveBlending,
  uniforms: { head: { value: 0 }, on: { value: 0 } },
  vertexShader: 'varying float vX; void main() { vX = uv.x; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: 'uniform float head, on; varying float vX; void main() { float a = smoothstep(head - 0.42, head, vX) * step(vX, head); gl_FragColor = vec4(vec3(0.62, 0.56, 1.0) * a * a * on, 1.0); }',
});

export default async function job({ el, canvas, picture, renderer, phone: small, breath, wake }) {
  const track = el.querySelector('.br-crew__track');
  const stage = el.querySelector('.br-crew__stage');
  const host = el.querySelector('.br-set');
  const panel = el.querySelector('.br-turn');
  const lines = el.querySelector('.br-lines');
  const [greeting, ...others] = [...lines.children];
  const stands = ['byte', 'operator'].map((who) => el.querySelector(`[data-stand="${who}"]`));
  const lives = stands.map((one) => one.querySelector('.br-live'));
  const tags = stands.map((one) => one.querySelector('figcaption'));
  const said = el.querySelector('[data-said]').textContent.replace(/[“”]/g, '').trim();
  const [plan, made, photos, inkSign, whiteSign] = await Promise.all([picture('/assets/companions/job/plan.webp'), picture('/assets/companions/job/made.webp'), Promise.all(PHOTOS.map((url) => picture(url))), mark(INK), mark('#ffffff'), type()]);

  const scene = new Scene();
  const camera = new PerspectiveCamera(FOV, 1.6, 0.5, 70);
  const lamps = light(scene, renderer, small);
  const wall = backdrop({ night: '#04021a', deep: '#07013f', mid: '#1b00ff', pool: '#5a48ff', at: [0, 2.4], reach: 5.4, shade: '#04003a', dark: 0.5 });
  scene.add(wall.sheet, wall.shadow);
  const s = stock();
  await breath();

  /* ——— Their two stages, and a light on each ——— */
  const line = new Color('#b3a9ff');
  const glow = new MeshBasicMaterial({ color: line, toneMapped: false });
  const pads = [podium(1.02, s.white, glow), podium(1.12, s.dark, glow)];
  const dim = new MeshBasicMaterial({ map: footShade(), transparent: true, depthWrite: false, toneMapped: false });
  const under = new PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  const beam = beamLight();
  const cone = new CylinderGeometry(0.5, 1.5, 9, 48, 1, true).translate(0, 4.5, 0);
  pads.forEach((pad, i) => {
    const shade = new Mesh(under, dim); shade.scale.set(i ? 1.75 : 1.5, 1, i ? 1 : 0.86); shade.position.y = 0.006;
    const ray = new Mesh(cone, beam); ray.rotation.z = i ? -0.16 : 0.16; ray.position.y = -0.1; ray.renderOrder = 2;
    pad.add(shade, ray); scene.add(pad);
  });

  /* ——— What was said ——— */
  const bubble = new Group();
  const sharp = small ? 1 : 1.6;
  const ink = paint(BUBBLE.px * sharp, BUBBLE.py * sharp, (g) => g.scale(sharp, sharp));
  const pen = ink.image.getContext('2d');
  let marks = write(pen, said, 0);
  const paper = mesh(face(BUBBLE.w - 0.1, BUBBLE.h - 0.1, 0.36), printed(ink, 0.6), false);
  paper.position.z = 0.112;
  // White like the paper on the page, whatever the room looks like
  Object.assign(paper.material, { emissiveMap: ink, emissiveIntensity: 0.34 }); paper.material.emissive.set('#ffffff');
  const shell = s.white.clone(); shell.emissive.set('#ffffff'); shell.emissiveIntensity = 0.2;
  const tail = mesh(slab(0.62, 0.62, 0.2, 0.08, 0.04), shell);
  tail.position.set(-BUBBLE.w / 2 + 0.78, -BUBBLE.h / 2 + 0.02, -0.02);
  tail.rotation.z = Math.PI / 4;
  bubble.add(mesh(slab(BUBBLE.w, BUBBLE.h, 0.22, 0.4, 0.05), shell), tail, paper);
  scene.add(bubble);
  await breath();

  /* ——— The six things, a check for each, and the light behind them ——— */
  const things = new Map();
  for (const id of IDS) {
    const body = new Group();
    body.add(makeThing(id, s, { photos, ink: inkSign }));
    const check = checkCoin(s);
    check.position.set(id === 'bill' ? 0.52 : 0.68, id === 'bill' ? -0.62 : -0.44, 0.24);
    body.add(check);
    const tailLight = new Mesh(undefined, trail());
    tailLight.renderOrder = 3; tailLight.visible = false; tailLight.frustumCulled = false;
    scene.add(body, tailLight);
    things.set(id, { body, check, tailLight, path: new CatmullRomCurve3([new Vector3(), new Vector3(), new Vector3(), new Vector3()], false, 'centripetal') });
    await breath();
  }

  /* ——— The phone, the light around it, and the finger that says yes ——— */
  const { all: handset, screen } = makePhone(s, plan, made, badge(whiteSign));
  const look = screen.uniforms;
  const tap = new Group();
  const pad = new MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0, toneMapped: false, depthWrite: false });
  const ringLook = new MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0, toneMapped: false, depthWrite: false });
  const dot = new Mesh(face(0.3, 0.3, 0.15), pad);
  const ripple = new Mesh(new TorusGeometry(0.17, 0.012, 8, 40), ringLook);
  tap.add(dot, ripple);
  handset.add(tap);
  const ring = new Mesh(new PlaneGeometry(3.6, 3.6), ringLight());
  ring.renderOrder = 1; const halo = ring.material.uniforms;
  scene.add(handset, ring);

  /* ——— A handful of paper in the air when it is all there ——— */
  const next = dice(11);
  const MANY = small ? 46 : 96;
  const bits = new InstancedMesh(new PlaneGeometry(0.085, 0.13), new MeshBasicMaterial({ side: DoubleSide, toneMapped: false }), MANY);
  bits.frustumCulled = false; bits.visible = false;
  const throwOf = Array.from({ length: MANY }, (_, i) => {
    bits.setColorAt(i, new Color(['#ffffff', '#b3a9ff', '#ffb200', '#ffffff', '#6d5bff'][i % 5]));
    const a = (i % 2 ? 1 : -1) * (0.55 + next() * 0.95); const v = 4 + next() * 5; // to the sides: the words are above the phone
    return { x: Math.sin(a) * v, y: Math.cos(a) * v * 0.92 + 1, z: (next() - 0.3) * 2.2, spin: next() * 9 - 4.5, roll: next() * 6, wide: 0.7 + next() * 0.7 };
  });
  scene.add(bits);

  host.append(canvas);

  /* What people can ask. The pictures come after everything else. */
  const answers = {};
  const fetchAnswer = (key) => { answers[key] ??= picture(`/assets/companions/screen-${key}.webp`, small ? { width: 585 } : {}); return answers[key]; };
  let want = null; // what the phone should show, or null for the story's own screen
  let turning = 1; let turned = 1; let next_ = null; let wave = 1;
  const spinTo = (texture) => { next_ = texture; turning = 0; turned = 0; wave = 0; wake(); };
  const asked = async (e) => { const t = await fetchAnswer(e.detail).catch(() => null); if (!t) return; want = t; if (talk > 0.35) spinTo(t); };
  el.addEventListener('job:ask', asked);

  let now = layout(1.6, 1, 0.17);
  let w = 1; let h = 1; let lit = 0;
  let p = 0; let speed = 0; let set = false; let told = -1; let on = 0; let began = false; let since; let clock = 0; let party = 9; let cheered = false; let talk = 0; let forced = -1; let showing = false; let bright = '';
  let homes = [null, null];
  /** How the camera frames the hello and the visitor's turn: how large, and where the floor in the middle is on the screen. */
  const frames = { hello: { k: 1, x: 0, y: 0, out: 1 }, turn: { k: 1, x: 0, y: 0, out: 1, phone: { at: new Vector3(), size: 1 }, ring: 1 } };
  const room = { head: 0, h: 1, side: true };
  const drift = { x: 0, y: 0 }; const aim = { x: 0, y: 0 };
  const q = new Quaternion(); const q2 = new Quaternion(); const v = new Vector3(); const row = new Vector3(); const e = new Euler(); const o = new Object3D(); const foot = new Vector3();
  const over = (ev) => { const r = stage.getBoundingClientRect(); aim.x = clamp(((ev.clientX - r.left) / r.width) * 2 - 1, -1, 1); aim.y = clamp(1 - ((ev.clientY - r.top) / r.height) * 2, -1, 1); };
  const away = () => { aim.x = 0; aim.y = 0; };
  stage.addEventListener('pointermove', over, { passive: true });
  stage.addEventListener('pointerleave', away);

  /** The words on the bubble, in the bubble's own space. */
  const word = (i) => v.set((marks[i].x / BUBBLE.px - 0.5) * BUBBLE.w, (0.5 - marks[i].y / BUBBLE.py) * BUBBLE.h, 0.1);
  function place() {
    bubble.position.copy(now.bubble.at);
    const k = now.tall ? 0.8 : 1;
    pads.forEach((one) => one.scale.set(k, 1, k));
    ring.scale.setScalar(now.ring);
    ORDER.forEach((id) => {
      const start = word(FROM.findIndex((one) => one.makes.includes(id))).clone().multiplyScalar(now.bubble.size).add(now.bubble.at);
      const to = now.near[id].at;
      const out = start.clone().setZ(start.z + 1.1 * (now.tall ? 0.5 : 1)).add(new Vector3((to.x - start.x) * 0.16, 0.45, 0));
      const above = start.clone().lerp(to, 0.62).add(new Vector3(0, 0.55, 0.7));
      const one = things.get(id);
      one.path.points = [start, out, above, to.clone()];
      one.path.updateArcLengths();
      one.tailLight.geometry.dispose();
      one.tailLight.geometry = new TubeGeometry(one.path, 40, now.tall ? 0.018 : 0.026, 6);
    });
  }
  /** How far the story is. It takes the time each part needs, so a quick thumb never skips one. */
  function read(dt) {
    const r = track.getBoundingClientRect();
    const goal = clamp(((room.head - r.top) / Math.max(1, r.height - room.h) - 0.004) / 0.966);
    if (!began && r.top < innerHeight * 0.5) began = true;
    if (!set || window.cxStill) { set = true; p = goal; if (goal > 0.08) on = 1; return; } // cxStill: a picture being taken
    const n = Math.max(1, Math.round(dt / 0.008));
    for (let i = 0; i < n && dt > 0; i += 1) { const t = dt / n; speed += ((goal - p) * 150 - speed * 24.5) * t; speed = clamp(speed, -0.3, 0.3); p = clamp(p + speed * t); }
    if (Math.abs(goal - p) < 0.0002 && Math.abs(speed) < 0.0004) { p = goal; speed = 0; }
  }

  /** Where the page put the two of them, before we move them. */
  function findHomes() {
    const all = stage.getBoundingClientRect();
    homes = stands.map((one, i) => {
      one.style.transform = ''; lives[i].style.transform = '';
      const b = lives[i].getBoundingClientRect();
      return [b.left + b.width / 2 - all.left, b.bottom - all.top, b.height];
    });
  }
  // The page puts them somewhere else until this is ready, so look again when it is.
  const ready = () => { findHomes(); tick(0, clock); if (el.dataset.asked) asked({ detail: el.dataset.asked }); };
  el.addEventListener('scene:live', ready);

  function tick(dt, time) {
    // By the clock, so a slow computer shows fewer pictures and not a later story
    const real = dt > 0 && time - clock < 0.4 ? time - clock : dt; clock = time;
    if (forced < 0) read(real); else p = forced;
    if (p !== told && forced < 0) { told = p; el.dispatchEvent(new CustomEvent('job:at', { detail: p })); }
    // On the clock, so the lights take two seconds on a slow computer too
    if (began && on < 1) { since ??= time; on = Math.min(1, Math.max(on, (time - since) / 2.1)); }
    drift.x = follow(drift.x, aim.x, 2.6, dt); drift.y = follow(drift.y, aim.y, 2.6, dt);
    const a = span(p, STORY[0], STORY[1]);
    const t = (from, to) => span(a, from, to);
    const hello = 1 - ease(span(p, HELLO[0], HELLO[1]));
    talk = ease(span(p, TURN[0], TURN[1]));

    /* The lights: first the line on their stages, then the light on them, then the whole room. */
    const up = ease(span(on, 0.18, 0.95));
    wall.paper.uniforms.power.value = up * (1 - 0.24 * hello); // darker for the hello: the light is on the two of them
    lamps.key.intensity = 0.35 + 2.35 * up; lamps.fill.intensity = 0.15 + 0.55 * up;
    const flick = 1 - 0.55 * Math.sin(Math.PI * span(on, 0.2, 0.36)); // old lamps dip once before they stay on
    glow.color.copy(line).multiplyScalar(0.12 + 0.88 * span(on, 0, 0.2));
    beam.uniforms.on.value = span(on, 0.12, 0.3) * flick * mix(0.42, 1, hello) * (1 - 0.5 * talk); beam.uniforms.hello.value = hello;
    const shine = on >= 1 ? '' : `brightness(${(0.1 + 0.9 * ease(span(on, 0.12, 0.62)) * flick).toFixed(2)})`;
    if (shine !== bright) { bright = shine; lives.forEach((one) => { one.style.filter = shine; }); }

    /* The camera: close for the hello, one slow move through the job, and to the side for the visitor's turn. */
    const half = Math.tan((FOV * Math.PI) / 360);
    const inn = (ease(t(B.phone, B.yes)) - 0.55 * ease(t(B.made, 1))) * (1 - talk);
    const far = (now.far / 2 / half) * (1 - PUSH[now.tall ? 'tall' : 'wide'] * inn);
    const side = ((now.tall ? 0.6 : 1) * mix(-0.5, 0.42, ease(a)) * (1 - hello) + drift.x * 0.38) * (1 - talk * 0.6);
    camera.position.set(side, now.look.y + 0.62 + drift.y * 0.16 + 0.1 * inn, far);
    camera.lookAt(now.look.x + side * 0.12, now.look.y, 0);
    const F = [w / 2, h * (1 - now.foot / now.far)];
    const K = mix(mix(1, frames.hello.k, hello), frames.turn.k, talk);
    const X = mix(mix(F[0], frames.hello.x, hello), frames.turn.x, talk);
    const Y = mix(mix(F[1], frames.hello.y, hello), frames.turn.y, talk);
    camera.setViewOffset(w * K, h * K, K * F[0] - X, K * F[1] - Y, w, h);

    /* The two of them, side by side first, and then each to a side. */
    const out = mix(mix(now.out, frames.hello.out, hello), frames.turn.out, talk);
    pads[0].position.set(-out, now.up, 0.5); pads[1].position.set(out, now.up, 0.5);

    /* The sentence, its words lighting up one by one, then out of the way. */
    const come = land(span(p, 0.088, 0.142));
    const gone = ease(t(B.sorted - 0.13, B.sorted - 0.02));
    bubble.visible = gone < 0.999 && come > 0.002;
    bubble.scale.setScalar(Math.max(0.001, now.bubble.size * (1 - gone) * come));
    bubble.position.set(now.bubble.at.x, now.bubble.at.y + Math.sin(time * 0.9) * 0.045 + gone * 0.5 - (1 - come) * 0.7, now.bubble.at.z - gone * 1.4);
    bubble.rotation.set(Math.sin(time * 0.6) * 0.018 - drift.y * 0.03, Math.sin(time * 0.47) * 0.04 + drift.x * 0.06, -0.012 - (1 - come) * 0.25);
    const count = FROM.filter((one) => a > B.words + (B.sorted - B.words) * 0.105 * ORDER.indexOf(one.makes[0])).length;
    if (count !== lit) { lit = count; marks = write(pen, said, lit); ink.needsUpdate = true; }

    /* The phone comes up from the floor, and later stands next to the visitor's questions. */
    const rise = land(t(B.phone, B.phone + 0.1));
    handset.visible = rise > 0.001;
    const swing = 1 - ease(t(B.phone, B.phone + 0.13));
    const spot3 = frames.turn.phone;
    handset.position.lerpVectors(now.phone.at, spot3.at, talk);
    handset.position.y += (rise - 1) * (now.tall ? 7.5 : 5.2) + Math.sin(time * 0.7) * 0.02;
    handset.scale.setScalar(mix(now.phone.size, spot3.size, talk));
    if (turning < 1) { turning = Math.min(1, turning + dt / 0.95); if (!turned && turning > 0.42) { turned = 1; look.asked.value = next_ ? 1 : 0; if (next_) look.answer.value = next_; } }
    const open = talk > 0.35;
    if (open !== showing) { showing = open; if (want) spinTo(open ? want : null); }
    const whirl = turning < 1 ? settle(turning) * Math.PI * 2 : 0;
    handset.rotation.set(-0.02 - swing * 0.35, swing * -1.1 + Math.sin(time * 0.4) * 0.03 + drift.x * 0.08 + whirl, 0);
    handset.position.y += turning < 1 ? Math.sin(Math.PI * turning) * 0.12 : 0;
    look.scroll.value = mix(SCROLL.rows, SCROLL.yes, ease(t(B.yes - 0.075, B.yes - 0.01)));
    const press = Math.sin(Math.PI * t(B.yes + 0.012, B.yes + 0.042));
    look.press.value = press;
    look.flip.value = ease(t(B.yes + 0.035, B.yes + 0.075));
    look.scrolled.value = mix(SCROLL.rows, SCROLL.made, ease(t(B.made + 0.03, 0.97)));

    /* The finger. */
    const [bx, by] = spot(YES.x + 60, YES.y, SCROLL.yes);
    const here = ease(t(B.yes - 0.012, B.yes + 0.014)) * (1 - ease(t(B.yes + 0.045, B.yes + 0.07)));
    tap.visible = here > 0.01;
    tap.position.set(bx, by - (1 - here) * 0.5, 0.125);
    dot.scale.setScalar(1 - press * 0.22);
    pad.opacity = here * 0.62;
    const ripples = t(B.yes + 0.025, B.yes + 0.07);
    ripple.scale.setScalar(1 + ripples * 2.6);
    ringLook.opacity = here * (1 - ripples) * 0.9;

    /* It is all there: the room flashes, and paper flies. */
    const yes = a > B.yes + 0.045;
    if (yes && !cheered) { cheered = true; if (set && forced < 0 && dt > 0 && talk < 0.01) { party = 0; wave = 0; } }
    if (a < B.yes) cheered = false;
    party += dt; wave = Math.min(1, wave + dt / 0.9);
    wall.paper.uniforms.flash.value = party < 1.1 ? 0.26 * Math.sin((Math.PI * party) / 1.1) : 0;
    bits.visible = party < 3.4;
    if (bits.visible) {
      throwOf.forEach((b, i) => {
        const T = party; const drag = (1 - Math.exp(-1.7 * T)) / 1.7;
        o.position.set(now.phone.at.x + b.x * drag * (now.tall ? 0.5 : 1), now.phone.at.y + 0.2 + b.y * drag - 0.62 * T * T, -0.2 + b.z * drag);
        o.rotation.set(T * b.spin, T * b.spin * 0.7 + b.roll, b.roll + T);
        o.scale.setScalar(b.wide * clamp((3.4 - T) / 0.7) * clamp((now.sky - o.position.y) / 0.5)); // never behind the words
        o.updateMatrix(); bits.setMatrixAt(i, o.matrix);
      });
      bits.instanceMatrix.needsUpdate = true;
    }

    /* The things: out of a word, over to their side, into the plan, and back out when they are made. */
    const lands = look.shown.value;
    ORDER.forEach((id, n) => {
      const { body, check, path, tailLight } = things.get(id);
      const i = IDS.indexOf(id);
      const near = now.near[id]; const end = now.end[id];
      const go0 = B.words + (B.sorted - B.words) * 0.105 * n;
      const leave = t(go0, go0 + (B.sorted - B.words) * 0.42);
      const go = t(B.phone + 0.075 + i * 0.019, B.phone + 0.15 + i * 0.019);
      const back = t(B.made + n * 0.008, B.made + 0.075 + n * 0.008);
      lands[i] = t(B.phone + 0.145 + i * 0.019, B.phone + 0.185 + i * 0.019);
      halo.lit.value[i] = lands[i] + Math.sin(Math.PI * lands[i]) * 0.9;
      const bob = Math.sin(time * 0.8 + i * 1.9);
      const calm = Math.sin(time * 0.55 + i * 2.7);
      if (back > 0) {
        const k = settle(back);
        const [sx, sy] = spot(SHEET.width / 2, ROWS[id][0] + ROWS[id][1] / 2, SCROLL.rows);
        handset.localToWorld(row.set(sx, sy, 0.1));
        body.position.lerpVectors(row, end.at, k);
        body.position.z += Math.sin(Math.PI * k) * 0.9;
        body.position.y += Math.sin(Math.PI * k) * 0.35 + bob * 0.035 * k;
        body.quaternion.setFromEuler(e.set(end.turn.x + calm * 0.02, end.turn.y + calm * 0.04 + (1 - k) * (i < 3 ? -2 : 2), end.turn.z + (1 - k) * 0.4));
        body.scale.setScalar(Math.max(0.001, end.size * land(Math.min(1, back * 1.15)) * (1 - ease(Math.min(1, talk * 1.5)))));
      } else {
        path.getPoint(ease(leave), body.position);
        const still = 1 - ease(leave);
        q.setFromEuler(e.set(near.turn.x + still * 0.5 + calm * 0.025, near.turn.y + (i < 3 ? 1 : -1) * still * 2.4 + calm * 0.05, near.turn.z + still * 0.5));
        let size = near.size * settle(Math.min(1, leave * 1.9));
        body.position.y += bob * 0.045 * (1 - still);
        if (go > 0) {
          const [sx, sy] = spot(54, ROWS[id][0] + ROWS[id][1] / 2, SCROLL.rows);
          handset.localToWorld(row.set(sx + 0.12, sy, 0.13));
          const k = ease(go);
          body.position.lerp(row, k);
          body.position.z += Math.sin(Math.PI * k) * 0.95;
          body.position.y += Math.sin(Math.PI * k) * 0.25;
          q.slerp(q2.copy(handset.quaternion), k);
          size = go >= 1 ? 0 : mix(size, 0.12, ease(Math.min(1, go * 1.05)));
        }
        body.quaternion.copy(q);
        body.scale.setScalar(Math.max(0.001, size));
      }
      body.visible = body.scale.x > 0.002;
      tailLight.visible = leave > 0.001 && leave < 0.999;
      tailLight.material.uniforms.head.value = ease(leave); tailLight.material.uniforms.on.value = Math.sin(Math.PI * leave);
      const ticked = land(t(B.made + 0.06 + n * 0.008, B.made + 0.1 + n * 0.008));
      check.visible = ticked > 0.001;
      check.scale.setScalar(Math.max(0.001, ticked));
    });
    lands[6] = lands[5];

    ring.visible = rise > 0.01;
    // Behind the phone and under the words. When the words are gone it opens up.
    const round = mix(now.ring, frames.turn.ring, talk) * (0.7 + 0.3 * rise);
    ring.position.set(handset.position.x, mix(now.phone.at.y + (now.phone.size * TALL) / 2 - now.ring - 0.12, spot3.at.y, talk), -1.15);
    ring.scale.setScalar(round);
    halo.on.value = clamp(rise) * 0.95; halo.beat.value = wave < 1 ? wave : 0; halo.words.value = 1 - talk;

    /* They stay on their stages while the camera moves. */
    camera.updateMatrixWorld();
    stands.forEach((one, i) => {
      const home = homes[i];
      if (!home) return;
      foot.copy(pads[i].position);
      const deep = camera.position.distanceTo(foot);
      v.copy(foot).project(camera);
      const x = (v.x * 0.5 + 0.5) * w; const y = (0.5 - v.y * 0.5) * h;
      const tall = ((now.stand[i] * h) / (2 * half * deep)) * K;
      // Whole percents: every new size makes them draw on a new canvas.
      one.style.transform = `translate3d(${(x - home[0]).toFixed(1)}px, ${(y - home[1]).toFixed(1)}px, 0)`;
      lives[i].style.transform = `scale(${Math.round((tall / home[2]) * 100) / 100})`;
      if (hello > 0.01) tags[i].style.transform = room.side ? `translate(${((i ? 1 : -1) * tall * 0.5).toFixed(1)}px, ${(-tall * 0.62).toFixed(1)}px)` : `translate(0, ${(tall * 0.27).toFixed(1)}px)`;
    });
    return true;
  }

  const act = {
    scene, camera, cap: small ? 1.6 : 1.75, exposure: 1, tone: NeutralToneMapping, watch: stage, textures: [plan, made],
    size(width, height) {
      w = width; h = height;
      room.h = stage.offsetHeight; room.head = parseFloat(getComputedStyle(stage).top) || 0;
      now = layout(w, h, (lines.offsetTop + Math.max(...others.map((one) => one.offsetHeight))) / h);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      const u = h / now.far; // px to one unit, at the phone
      const floor = h * (1 - now.foot / now.far);
      /* The hello: the two of them, close together and big. */
      const tallest = now.stand[1]; const top = lines.offsetTop + greeting.offsetHeight + 14;
      if (now.tall) {
        const close = 0.84; const y = h - Math.max(158, h * 0.225); const k = Math.min(1.5, (w * 0.98) / (2 * (close + 0.98) * u), (h * 0.4) / (tallest * u), (y - top) / (tallest * u));
        frames.hello = { k, x: w / 2, y, out: close };
        room.side = false;
      } else {
        const close = 1.42; const y = Math.min(h - 46, floor + 22); const k = Math.min((h * 0.56) / (tallest * u), (w - 530) / (2 * (close + 1.1) * u), (y - top) / ((tallest + now.up) * u));
        frames.hello = { k, x: w / 2, y, out: close };
        room.side = true;
      }
      stage.dataset.tags = room.side ? 'side' : 'under';
      /* The visitor's turn: the questions on one side, or below, and everybody else in what is left. */
      const box = [panel.offsetLeft, panel.offsetTop, panel.offsetWidth];
      if (now.tall) {
        const A = box[1] - 6; const k = clamp((A * 0.37) / (now.stand[0] * u), 0.45, 1.15);
        const size = Math.min((A * 0.78) / (u * k * TALL), (w * 0.62) / (u * k * WIDE));
        frames.turn = { k, x: w / 2, y: A - Math.min(40, A * 0.09), out: Math.min(1.9, w / 2 / (u * k) - 1.02), phone: { at: new Vector3(0, 0.2 + (size * TALL) / 2, -0.5), size }, ring: Math.min(size * TALL * 0.56, (w / (u * k)) * 0.47) };
      } else {
        const from = box[0] + box[2] + 34; const free = w - from - 26; const g = (now.phone.size * WIDE) / 2 + 1.16;
        const k = Math.min(1.06, free / (2 * (g + 1.32) * u));
        frames.turn = { k, x: from + free / 2, y: Math.min(h - 60, (h + 4.3 * u * k) / 2 + 6), out: g, phone: { at: now.phone.at.clone().setZ(-0.1), size: now.phone.size }, ring: 2.5 };
      }
      place();
      findHomes();
    },
    /** The busiest moment, for the speed test. */
    peak() { forced = 0.62; tick(0, 0); forced = -1; },
    tick,
    off() {
      lamps.off();
      el.removeEventListener('job:ask', asked); el.removeEventListener('scene:live', ready); stage.removeEventListener('pointermove', over); stage.removeEventListener('pointerleave', away);
      stands.forEach((one, i) => { one.style.transform = ''; lives[i].style.transform = ''; lives[i].style.filter = ''; tags[i].style.transform = ''; });
    },
  };
  // Nobody has asked anything yet, so these can wait for a quiet moment.
  setTimeout(() => ['owe', 'day', 'flow', 'plan'].forEach((key) => fetchAnswer(key).then((t) => { if (!t.cxReady) { t.cxReady = true; act.textures.push(t); } }, () => {})), 2500);
  return act;
}
