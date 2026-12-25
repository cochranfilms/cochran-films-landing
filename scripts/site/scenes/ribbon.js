/**
 * The film ribbon. All of the work on one strip of 35mm film, lit from behind. The strip stands still in space and the
 * film runs along it, so scrolling pulls it through and a sideways flick sends it on its way.
 */
import { BufferAttribute, BufferGeometry, CanvasTexture, CatmullRomCurve3, DoubleSide, Mesh, PerspectiveCamera, Raycaster, Scene, ShaderMaterial, SRGBColorSpace, Vector2, Vector3 } from 'three';

/* Real proportions: 35 across, a 24 tall picture, eight holes a side to every picture. The strip is 2 units tall. */
const TALL = 0.686;
const WIDE = TALL * 1.6;
const PITCH = WIDE * 2 + 0.115;
/** @type {[RegExp, string][]} */
const SECTION = [[/tpain/, 'iheart'], [/shawnta/, 'shawnta'], [/house|drone|kitchen/, 'realestate'], [/ball/, 'civic'], [/./, 'production']];
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));

const VERTEX = `attribute vec2 film; attribute vec3 side; varying vec2 vF; varying vec3 vN; varying vec3 vV; varying float vK;
  uniform float lift; uniform float mid; uniform vec3 P; uniform vec3 T; uniform vec3 U; uniform vec3 Z; uniform float grow; uniform vec3 push;
  void main(){ vF = film; vec3 q = position; vec3 n = normal; float d = film.x - mid; float k = lift * smoothstep(${(PITCH * 0.98).toFixed(3)}, ${(WIDE * 0.92).toFixed(3)}, abs(d));
    vec3 flatq = P + T * d + U * film.y; q = mix(q, flatq, k * .9) + Z * k * .62; n = normalize(mix(n, Z, k)); q = mix(q, flatq + Z * .62 + (q - flatq - Z * .62) + (T * d + U * film.y) * .13, k); q += side * (grow - 1.) * film.y + push; vK = k;
    vec4 p = modelViewMatrix * vec4(q, 1.); vV = -p.xyz; vN = normalMatrix * n; gl_Position = projectionMatrix * p; }`;

const FILM = `precision highp float; varying vec2 vF; varying vec3 vN; varying vec3 vV; varying float vK;
  uniform sampler2D atlas; uniform sampler2D ink; uniform float run; uniform float hover; uniform float focus;
  float box(vec2 p, vec2 b, float r){ vec2 q = abs(p) - b + r; return length(max(q, 0.)) + min(max(q.x, q.y), 0.) - r; }
  void main(){
    float s = vF.x + run; float at = floor(s / ${PITCH.toFixed(5)}); float n = mod(at, 14.); float x = s - (at + .5) * ${PITCH.toFixed(5)}; float y = vF.y; float aa = fwidth(vF.y) * .9;
    float step8 = ${(PITCH / 8).toFixed(5)}; float hx = mod(s, step8) - step8 * .5; float hole = min(box(vec2(hx, y - .806), vec2(.081, .056), .018), box(vec2(hx, y + .806), vec2(.081, .056), .018));
    float solid = smoothstep(-aa, aa, hole) * smoothstep(1. + aa, 1. - aa, abs(y)); if (solid < .01) discard;
    vec3 v = normalize(vV); vec3 nn = normalize(vN); bool back = !gl_FrontFacing; if (dot(nn, v) < 0.) nn = -nn; float face = abs(dot(nn, v));
    float mid = exp(-vF.x * vF.x * .035); float lamp = mix(.5, 1., mid);
    // The base: orange where the light comes through it, darker along the edge
    float grain = fract(sin(dot(floor(vec2(s, y) * 190.), vec2(12.9898, 78.233))) * 43758.5453);
    vec3 c = mix(vec3(.052, .013, .003), vec3(.21, .058, .007), lamp * .9) * (.6 + .4 * face) * (.93 + .14 * grain);
    c += vec3(1., .42, .06) * (.62 * exp(-max(hole, 0.) * 34.) + .10 * exp(-max(hole, 0.) * 7.)) * lamp;
    c += vec3(1., .5, .1) * .35 * exp(-(1. - abs(y)) * 60.) * lamp;
    vec2 cell = vec2(mod(n, 4.), floor(n / 4.)); vec2 u = vec2(x / ${(WIDE * 2).toFixed(5)} + .5, y / ${(TALL * 2).toFixed(5)} + .5);
    // Edge printing, burned in at the lab
    vec2 e = vec2((x + ${(PITCH / 2).toFixed(5)}) / ${PITCH.toFixed(5)}, y > 0. ? (y - .885) / .1 : (y + .985) / .1); float word = 0.;
    if (e.y > 0. && e.y < 1.) word = texture2D(ink, vec2(e.x, (n + (y > 0. ? .5 : 0.) + e.y * .5) / 14.)).r;
    c = mix(c, vec3(1., .74, .30) * (.55 + .6 * lamp), word * .95);
    float in1 = smoothstep(aa, -aa, box(vec2(x, y), vec2(${WIDE.toFixed(4)}, ${TALL.toFixed(4)}), .03));
    if (in1 > 0.) { vec2 w = clamp(u, .004, .996); vec3 pic = texture2D(atlas, (cell + vec2(w.x, w.y)) * vec2(.25, .25)).rgb;
      float on = clamp(vK * 1.1 + step(abs(at - hover), .1) * .5, 0., 1.); float power = mix(.16 + .5 * lamp, 1., on); vec3 seen = pic * power + pic * pic * (1. - on) * .3 * lamp;
      if (back) seen = mix(vec3(dot(pic, vec3(.3, .6, .1))), pic, .5) * vec3(.50, .27, .11) * (.55 + .45 * lamp);
      c = mix(c, seen, in1); }
    if (back) c *= mix(vec3(.55, .5, .5), vec3(1.), in1);
    // Gloss: one long soft light above
    vec3 r = reflect(-v, nn); float shine = smoothstep(.62, .86, r.y + r.x * .18) * smoothstep(1.02, .84, r.y + r.x * .18); c += vec3(1., .95, .86) * shine * (back ? .10 : .07) * (1. - vK * .8);
    float ring = smoothstep(aa * 1.5, 0., abs(box(vec2(x, y), vec2(${(WIDE + 0.03).toFixed(4)}, ${(TALL + 0.03).toFixed(4)}), .05)) - .014) * step(abs(at - focus), .1); c = mix(c, vec3(1., .445, 0.), ring);
    gl_FragColor = vec4(c, 1.);
    #include <colorspace_fragment>
    gl_FragColor = vec4(gl_FragColor.rgb * solid, solid);
  }`;

/** Soft light spilling round the film, and the soft shadow it drops on the wall behind. */
const HALO = `precision highp float; varying vec2 vF; uniform vec3 tint; uniform float power; uniform float stop;
  void main(){ float y = abs(vF.y); float a = exp(-y * y * 3.6) * smoothstep(1., .55, y); float m = mix(.45, 1., exp(-vF.x * vF.x * .035)); a *= power * m * smoothstep(stop, stop - 1.5, vF.x); gl_FragColor = vec4(tint * a, a * (tint.r > .1 ? .0 : 1.)); }`;

function edgePrint() {
  const W = 1024; const H = 32;
  const c = document.createElement('canvas');
  c.width = W; c.height = H * 28;
  const g = c.getContext('2d');
  g.fillStyle = '#000';
  g.fillRect(0, 0, W, c.height);
  g.fillStyle = '#fff';
  g.textBaseline = 'middle';
  for (let n = 0; n < 14; n += 1) {
    const top = c.height - (n * 2 + 2) * H + H / 2;
    const low = c.height - (n * 2 + 1) * H + H / 2;
    g.font = '800 25px Inter, Arial, sans-serif';
    g.fillText('COCHRAN FILMS', 90, top + 1);
    g.fillText(String(n + 1), 700, top + 1);
    g.fillText(`${n + 1}`, 90, low + 1);
    g.fillText(`${n + 1}A`, 600, low + 1);
    for (const x of [140, 660]) { g.beginPath(); g.moveTo(x, low - 9); g.lineTo(x + 15, low); g.lineTo(x, low + 9); g.fill(); }
    g.font = '600 19px Inter, Arial, sans-serif';
    g.fillText('ATLANTA', 820, top + 1);
  }
  const t = new CanvasTexture(c);
  t.anisotropy = 8;
  return t;
}

export default async function ribbon({ el, canvas, picture, phone, renderer }) {
  const pics = [...el.querySelectorAll('.cx-wall__tilt img')];
  const N = pics.length;
  /* All the pictures on one sheet */
  const cw = phone ? 512 : 720;
  const ch = Math.round(cw / 1.6);
  const sheet = document.createElement('canvas');
  sheet.width = cw * 4;
  sheet.height = ch * 4;
  const pen = sheet.getContext('2d');
  const bits = await Promise.all(pics.map(async (img) => createImageBitmap(await (await fetch(img.getAttribute('src'))).blob())));
  bits.forEach((b, i) => { pen.drawImage(b, (i % 4) * cw, sheet.height - (Math.floor(i / 4) + 1) * ch, cw, ch); b.close(); });
  const atlas = new CanvasTexture(sheet);
  atlas.colorSpace = SRGBColorSpace;
  atlas.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  await document.fonts.load('800 25px Inter').catch(() => {});
  const ink = edgePrint();

  const scene = new Scene();
  const camera = new PerspectiveCamera(30, 2, 0.1, 60);

  /* The path: in from far on the left, close past the camera, away through a twist, and round again. */
  const curve = new CatmullRomCurve3((phone
    ? [[-9, 4.2, -13], [-5.6, 3.2, -8], [-3.6, 1.55, -2.6], [-0.4, 0, 1.2], [2.1, -0.75, -0.9], [2.5, -1.6, -4.4], [0.2, -2.5, -6.6], [-3.2, -3.6, -5.4], [-7, -5, -3]]
    : [[-17, 4.4, -16], [-11.8, 3, -9.5], [-7.2, 1.5, -3.6], [-3.3, 0.35, 1.5], [0.2, -0.05, 2.1], [3.7, -0.1, 0.3], [5.7, 0.25, -2.7], [8.1, 0, -4.1], [10.4, -1.1, -2.4], [12.6, -2.9, 1.6], [15, -5, 5]]).map((p) => new Vector3(...p)), false, 'centripetal');
  curve.arcLengthDivisions = 900;
  const long = curve.getLength();
  const SEG = phone ? 260 : 380;
  const ACROSS = 6;
  // Where along the path the camera is closest: that is the middle of the show.
  let zero = 0; let best = 1e9;
  for (let i = 0; i <= 400; i += 1) { const p = curve.getPointAt(i / 400); const d = Math.abs(p.x) + Math.max(0, 1 - p.z) * 0.2; if (d < best) { best = d; zero = i / 400; } }
  const TWIST = phone ? 3.4 : 4.4;
  const spot = (s) => {
    const t = clamp(zero + s / long);
    const p = curve.getPointAt(t);
    const T = curve.getTangentAt(t).normalize();
    const flat = new Vector3(0, 1, 0).addScaledVector(T, -T.y).normalize();
    // One half turn, to show the back
    const k = clamp((s - TWIST) / 3.8);
    const a = k * k * (3 - 2 * k) * Math.PI + Math.sin(s * 0.34) * 0.1;
    const U = flat.applyAxisAngle(T, a);
    return { p, T, U, Z: new Vector3().crossVectors(T, U).normalize() };
  };
  const from = -zero * long;
  const count = (SEG + 1) * (ACROSS + 1);
  const at = { position: new Float32Array(count * 3), normal: new Float32Array(count * 3), side: new Float32Array(count * 3), film: new Float32Array(count * 2) };
  const index = [];
  for (let i = 0; i <= SEG; i += 1) {
    const s = from + (i / SEG) * long;
    const { p, U, Z } = spot(s);
    for (let j = 0; j <= ACROSS; j += 1) {
      const y = (j / ACROSS) * 2 - 1;
      const o = i * (ACROSS + 1) + j;
      // Film cups a little across its width
      const cup = (1 - y * y) * 0.05;
      [p.x + U.x * y + Z.x * cup, p.y + U.y * y + Z.y * cup, p.z + U.z * y + Z.z * cup].forEach((v, k) => { at.position[o * 3 + k] = v; });
      [Z.x - U.x * y * -0.1, Z.y - U.y * y * -0.1, Z.z - U.z * y * -0.1].forEach((v, k) => { at.normal[o * 3 + k] = v; });
      [U.x, U.y, U.z].forEach((v, k) => { at.side[o * 3 + k] = v; });
      at.film[o * 2] = s; at.film[o * 2 + 1] = y;
      if (i < SEG && j < ACROSS) { const a = o; const b = o + ACROSS + 1; index.push(a, b, a + 1, b, b + 1, a + 1); }
    }
  }
  const geo = new BufferGeometry();
  geo.setAttribute('position', new BufferAttribute(at.position, 3));
  geo.setAttribute('normal', new BufferAttribute(at.normal, 3));
  geo.setAttribute('side', new BufferAttribute(at.side, 3));
  geo.setAttribute('film', new BufferAttribute(at.film, 2));
  geo.setIndex(index);

  const shared = { lift: { value: 1 }, mid: { value: 0 }, P: { value: new Vector3() }, T: { value: new Vector3() }, U: { value: new Vector3() }, Z: { value: new Vector3() } };
  const skin = (fragmentShader, extra) => new ShaderMaterial({ vertexShader: VERTEX, fragmentShader, side: DoubleSide, transparent: true, premultipliedAlpha: true, toneMapped: false, uniforms: { ...shared, ...extra } });
  const film = new Mesh(geo, skin(FILM, { atlas: { value: atlas }, ink: { value: ink }, run: { value: 0 }, hover: { value: -99 }, focus: { value: -99 }, grow: { value: 1 }, push: { value: new Vector3() } }));
  const shade = new Mesh(geo, skin(HALO, { tint: { value: new Vector3(0, 0, 0) }, power: { value: 0.62 }, grow: { value: 1.75 }, stop: { value: TWIST - 0.7 }, push: { value: new Vector3(0.35, -0.6, -0.9) } }));
  const glow = new Mesh(geo, skin(HALO, { tint: { value: new Vector3(1, 0.56, 0.16) }, power: { value: 0.34 }, grow: { value: 1.9 }, stop: { value: TWIST - 0.5 }, push: { value: new Vector3(0, 0, -0.25) } }));
  [shade, glow].forEach((m, i) => { m.material.depthWrite = false; m.renderOrder = i; m.frustumCulled = false; scene.add(m); });
  film.renderOrder = 3;
  film.frustumCulled = false;
  scene.add(film);

  /* The same pictures as links, for the keyboard and for screen readers */
  const links = document.createElement('nav');
  links.className = 'cx-reel';
  links.setAttribute('aria-label', 'Our work, picture by picture');
  pics.forEach((img) => {
    const a = document.createElement('a');
    a.href = `/portfolio#portfolio-${SECTION.find(([re]) => re.test(img.src.split('/').pop()))[1]}`;
    a.textContent = img.alt;
    links.append(a);
  });
  const doors = [...links.querySelectorAll('a')];
  el.append(canvas, links);

  /* Moving it */
  const wrap = (x, m) => ((x % m) + m) % m;
  const ALL = PITCH * N;
  let pull = 0; // where the hand has put it
  let speed = 0;
  let held = null;
  let run = 0;
  let quiet = 0;
  let lastTop = null;
  let hover = null;
  let asked = null;
  const ray = new Raycaster();
  const under = (e) => {
    const r = canvas.getBoundingClientRect();
    ray.setFromCamera(new Vector2(((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2), camera);
    const hit = ray.intersectObject(film)[0];
    if (!hit) return null;
    const ids = [hit.face.a, hit.face.b, hit.face.c];
    const near = ids.map((i) => [hit.point.distanceTo(new Vector3().fromArray(at.position, i * 3)) + 1e-4, at.film[i * 2]]);
    const w = near.reduce((n, [d]) => n + 1 / d, 0);
    const s = near.reduce((n, [d, x]) => n + x / d, 0) / w;
    return Math.floor((s + run) / PITCH);
  };
  const unit = () => { const r = canvas.getBoundingClientRect(); return (2 * (camera.position.z - 1.8) * Math.tan((camera.fov * Math.PI) / 360)) / r.height; };
  const down = (e) => {
    if (e.button > 0) return;
    held = { id: e.pointerId, x: e.clientX, y: e.clientY, last: e.clientX, t: performance.now(), far: 0, go: false };
    asked = null;
  };
  const move = (e) => {
    if (!held || held.id !== e.pointerId) { if (e.pointerType === 'mouse') { hover = under(e); canvas.style.cursor = hover === null ? 'grab' : 'pointer'; } return; }
    const dx = e.clientX - held.last;
    held.far = Math.max(held.far, Math.abs(e.clientX - held.x) + Math.abs(e.clientY - held.y));
    if (!held.go && Math.abs(e.clientX - held.x) > 6) { held.go = true; canvas.setPointerCapture?.(e.pointerId); canvas.style.cursor = 'grabbing'; }
    if (!held.go) return;
    const now = performance.now();
    const step = -dx * unit();
    pull += step;
    speed = speed * 0.5 + (step / Math.max(0.008, (now - held.t) / 1000)) * 0.5;
    held.last = e.clientX;
    held.t = now;
    quiet = 0;
  };
  const up = (e) => {
    if (!held || held.id !== e.pointerId) return;
    const tap = !held.go && held.far < 7 && e.type === 'pointerup';
    if (held.go && performance.now() - held.t > 90) speed = 0;
    speed = clamp(speed, -26, 26);
    held = null;
    canvas.style.cursor = 'grab';
    if (tap) { const n = under(e); if (n !== null) doors[wrap(n, N)].click(); }
  };
  const away = () => { hover = null; };
  canvas.addEventListener('pointerdown', down);
  canvas.addEventListener('pointermove', move);
  canvas.addEventListener('pointerup', up);
  canvas.addEventListener('pointercancel', up);
  canvas.addEventListener('pointerleave', away);
  links.addEventListener('focusin', (e) => {
    const n = doors.indexOf(/** @type {HTMLAnchorElement} */ (e.target));
    // The nearest copy of that picture
    const base = Math.floor(run / PITCH);
    asked = base + wrap(n - base + 7, N) - 7;
    quiet = 0;
  });
  links.addEventListener('focusout', () => { asked = null; });
  const keys = (e) => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    const n = doors.indexOf(/** @type {HTMLAnchorElement} */ (document.activeElement));
    if (n < 0) return;
    e.preventDefault();
    doors[wrap(n + (e.key === 'ArrowRight' ? 1 : -1), N)].focus({ preventScroll: true });
  };
  links.addEventListener('keydown', keys);
  const sit = (o, s) => { const q = spot(s); o.P.value.copy(q.p); o.T.value.copy(q.T); o.U.value.copy(q.U); o.Z.value.copy(q.Z); };
  let shownRun = NaN;
  let lift = 0;
  let shownHover = null;
  let shownAsked = null;
  let shownLift = -1;

  return {
    scene, camera, cap: 1.5, textures: [atlas, ink],
    size(w, h) {
      camera.aspect = w / h;
      camera.position.set(0, 0, phone ? 11.4 : 10.4 + Math.max(0, 1.9 - w / h) * 3);
      camera.lookAt(phone ? 0.1 : 0, 0, 0);
      camera.updateProjectionMatrix();
      shownRun = NaN;
    },
    tick(dt) {
      const top = canvas.getBoundingClientRect().top;
      const scrolled = lastTop === null ? 0 : lastTop - top;
      lastTop = top;
      // Scrolling pulls the film through. The hand and the scroll add up.
      if (Math.abs(scrolled) < 400) pull += scrolled * 0.0062;
      quiet = held || Math.abs(scrolled) > 0.2 ? 0 : quiet + dt;
      if (!held) {
        pull += speed * dt;
        speed *= Math.exp(-dt * 1.9);
        // At rest a picture settles in the middle, with a little weight behind it.
        const goal = asked !== null ? (asked + 0.5) * PITCH : (Math.round(pull / PITCH - 0.5) + 0.5) * PITCH;
        if (asked !== null || (quiet > 0.16 && Math.abs(speed) < 2.4)) { const n = Math.max(1, Math.round(dt / 0.008)); for (let i = 0; i < n; i += 1) { const h = dt / n; speed += ((goal - pull) * 34 - speed * 7.4) * h; pull += speed * h; } }
      }
      if (Math.abs(speed) < 0.0008 && quiet > 1.2) speed = 0;
      run += (pull - run) * (1 - Math.exp(-dt * 22));
      if (Math.abs(pull - run) < 0.0002) run = pull;
      const mid = Math.floor(run / PITCH);
      const s = (mid + 0.5) * PITCH - run;
      lift += ((1 - clamp((Math.abs(s) / PITCH) * 1.7) ** 2) - lift) * (1 - Math.exp(-dt * 14));
      if (Math.abs(run - shownRun) < 0.0002 && hover === shownHover && asked === shownAsked && Math.abs(lift - shownLift) < 0.001) return false;
      const u = film.material.uniforms;
      u.run.value = run;
      u.hover.value = hover === null ? -999 : hover;
      u.focus.value = asked === null ? -999 : asked;
      shared.mid.value = s;
      shared.lift.value = lift;
      sit(shared, s);
      shownRun = run; shownHover = hover; shownAsked = asked; shownLift = lift;
      return true;
    },
    off() { links.remove(); },
  };
}
