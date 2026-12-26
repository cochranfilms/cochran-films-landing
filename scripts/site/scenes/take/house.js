/**
 * Shot 4. The blueprint stands up.
 *
 * The two plans lie on a drafting table under one lamp. The ink lifts off the first and becomes walls, the second floor goes up
 * on its own sheet and is set down on top, and the roof and the stone front finish it. Then any room can be tapped: the house
 * opens, the camera goes in, and it lands on the exact spot our photographer stood, so the paper room becomes the photo.
 */
import { AmbientLight, BoxGeometry, CircleGeometry, Color, CylinderGeometry, Group, HemisphereLight, LatheGeometry, Mesh, MeshStandardMaterial, PerspectiveCamera, PlaneGeometry, Quaternion, Euler, Raycaster, Scene, ShaderMaterial, SpotLight, Vector2, Vector3, Vector4, Matrix4, Object3D } from 'three';
import { clamp, mix, smooth } from '../mark.js';
import { dolly, strike } from './gear.js';
import { house as build, KEYS, WHEN } from './model.js';
import { ROOMS } from './plan.js';
import { DRONE, PHOTOS, UP } from './poses.js';
import { shade, shared, skin } from './rise.js';
import { corners, PAGE, sheet, shingles, siding, stone, walnut } from './sheets.js';

const PAPER = -2;
/** A room's photo comes from the full-size camera file: 1600 wide for the way in and for small screens, 3000 wide once the camera lands, more than any screen shows. See scripts/site/take/listing.py. */
const ORIGINAL = (name, wide = 1600) => `/assets/real-estate/${name}-${wide}.jpg`;
const LAMP = [-78, 68, 60];

export default async function house({ el, stage, picture, phone, breath, wake, hand, vf, renderer, film }) {
  const scene = new Scene();
  scene.background = new Color(0x0b0a08);
  const camera = new PerspectiveCamera(37, 1, 0.2, 1400);
  const u = shared();
  const tall = stage.clientHeight > stage.clientWidth;

  /* ——— Surfaces ——— */
  const pages = [];
  for (const f of [1, 2]) { pages.push({ map: sheet(f, phone ? 1408 : 2560), ao: corners(f) }); await breath(); }
  const rock = stone(phone ? 768 : 1024); await breath();
  const slate = shingles(phone ? 384 : 512); await breath();
  const lap = siding(); const wood = walnut(phone ? 1024 : 2048);
  [pages[0].map, pages[1].map, wood, rock.map, slate].forEach((t) => { t.anisotropy = phone ? 4 : 8; });
  await breath();
  const deep = [{ value: 0 }, { value: 0 }];
  const lit = { value: new Float32Array(24) };
  const paper = (i, how) => skin(u, { map: pages[i].map, roughness: 0.96 }, how, { uAO: { value: pages[i].ao }, uPage: { value: new Vector4(...PAGE[i + 1]) }, uDeep: deep[i] });
  const card = skin(u, { roughness: 0.92 });
  const mats = {
    card, floor1: paper(0, ''), floor2: paper(1, ''),
    rock: skin(u, { map: rock.map, bumpMap: rock.bump, bumpScale: 5, roughness: 0.9 }, 'LAID'), side: skin(u, { map: lap, roughness: 0.7 }),
    glass: skin(u, { color: 0x15181c, roughness: 0.16, metalness: 0.2, emissive: 0xffffff }, '', { uLit: lit }),
    roof: skin(u, { map: slate, roughness: 0.95 }, 'DROP'), trim: skin(u, { roughness: 0.8 }, 'DROP'),
  };
  const dark = { '': shade(u), DROP: shade(u, 'DROP'), LAID: shade(u, 'LAID') };

  /* ——— The house ——— */
  const g = await build(breath);
  const one = new Group(); const two = new Group(); const top = new Group();
  scene.add(one, two); two.add(top); top.position.y = -UP;
  const add = (geo, mat, into, how = '', cast = true) => { const m = new Mesh(geo, mat); m.castShadow = cast; m.receiveShadow = true; m.frustumCulled = false; m.customDepthMaterial = dark[how]; into.add(m); return m; };
  add(g.wall1, mats.card, one); add(g.card1, mats.card, one); add(g.floor1, mats.floor1, one, '', false); add(g.siding1, mats.side, one); add(g.rock1, mats.rock, one, 'LAID'); add(g.glass1, mats.glass, one, '', false); add(g.lid, mats.card, one, '', false); add(g.eave, mats.roof, one, 'DROP'); add(g.drip, mats.trim, one, 'DROP');
  add(g.wall2, mats.card, two); add(g.card2, mats.card, two); add(g.floor2, mats.floor2, two); const slab = add(g.edge, mats.card, two); add(g.siding2, mats.side, two); add(g.rock2, mats.rock, two, 'LAID'); add(g.glass2, mats.glass, two, '', false); const vault = add(g.vault, mats.card, two, '', false);
  add(g.roof, mats.roof, top, 'DROP'); add(g.fascia, mats.trim, top, 'DROP');
  await breath();

  /* ——— The table, and what is on it ——— */
  const still = (look) => skin(u, look, 'STILL');
  const table = new Mesh(new BoxGeometry(230, 5, tall ? 190 : 150), still({ map: wood, roughness: 0.55 }));
  table.position.set(tall ? 0 : 34, PAPER - 2.64, tall ? -14 : 16); table.receiveShadow = true;
  const away = tall ? new Vector3(-2, 0, -63) : new Vector3(79, 0, 1.5);
  const lean = 0.022;
  const curl = (f) => { // paper that has been rolled up before: the corners never quite lie flat
    const [l, t, w, h] = PAGE[f]; const geo = new PlaneGeometry(w, h, 24, 18).rotateX(-Math.PI / 2).translate(l + w / 2, 0, t + h / 2); const p = geo.attributes.position;
    for (let i = 0; i < p.count; i += 1) { const x = Math.abs(p.getX(i) - l - w / 2) / (w / 2); const z = Math.abs(p.getZ(i) - t - h / 2) / (h / 2); p.setY(i, 2.6 * Math.max(0, x + z - 1.62) ** 1.6 / 0.38 ** 1.6 * 0.6); }
    geo.computeVertexNormals(); return geo;
  };
  const sheets = [1, 2].map((f) => { const m = new Mesh(curl(f), still({ map: pages[f - 1].map, roughness: 0.96 })); m.receiveShadow = true; m.castShadow = true; m.position.set(0, PAPER - 0.03, 0); return m; });
  sheets[1].position.copy(away).setY(PAPER - 0.03); sheets[1].rotation.y = lean;
  const lawn = new Mesh(new PlaneGeometry(3000, 3000).rotateX(-Math.PI / 2), skin(u, { color: 0x000000, roughness: 1 }, 'STILL', { land: true }));
  lawn.position.y = PAPER - 5.2;
  const pencil = new Group();
  const gold = still({ color: 0xd99a10, roughness: 0.38 });
  const part = (geo, mat, y) => { const m = new Mesh(geo, mat); m.position.y = y; m.castShadow = true; pencil.add(m); };
  part(new CylinderGeometry(0.85, 0.85, 26, 6), gold, 0); part(new CylinderGeometry(0.12, 0.85, 3.6, 12), still({ color: 0xd9b88a, roughness: 0.8 }), 14.8); part(new CylinderGeometry(0.03, 0.2, 1, 8), still({ color: 0x1d1b19, roughness: 0.5 }), 16.4);
  part(new CylinderGeometry(0.9, 0.9, 1.8, 18), still({ color: 0xb9b2a4, roughness: 0.3, metalness: 0.9 }), -13.8); part(new CylinderGeometry(0.82, 0.82, 1.6, 18), still({ color: 0xb06a5c, roughness: 0.9 }), -15.3);
  pencil.rotation.set(Math.PI / 2, 0, 1.18); pencil.position.set(tall ? 22 : 26, PAPER + 0.72, 56);
  scene.add(table, ...sheets, lawn, pencil);

  /* ——— One lamp ——— */
  const key = new SpotLight(0xffe6c4, 1, 0, 0.86, 0.75, 1);
  key.position.set(LAMP[0], LAMP[1], LAMP[2]); key.target.position.set(6, 0, 12);
  key.castShadow = true; key.shadow.mapSize.setScalar(phone ? 1536 : 2560); key.shadow.camera.near = 30; key.shadow.camera.far = 260; key.shadow.bias = -0.0007; key.shadow.normalBias = 0.12; key.shadow.radius = 3.2; key.shadow.autoUpdate = false;
  const fill = new HemisphereLight(0xfff0e0, 0xa08a70, 0.95);
  const air = new AmbientLight(0xffe9cf, 0.16);
  scene.add(key, key.target, fill, air);
  const lamp = new Group();
  const black = still({ color: 0x1a1816, roughness: 0.42, metalness: 0.5 }); const brass = still({ color: 0xb98a3a, roughness: 0.32, metalness: 0.9 });
  const head = new Group();
  const shell = new Mesh(new LatheGeometry([[0, 13], [2.2, 12.8], [3, 11.6], [3.4, 9], [6.6, 4.6], [9.6, 0], [9.2, 0], [6.2, 4.4], [3, 8.4]].map(([x, y]) => new Vector2(x, y)), 40), black); shell.material.side = 2;
  const bulb = new Mesh(new CircleGeometry(7.6, 32).rotateX(Math.PI / 2), still({ color: 0x000000, emissive: 0xffe2b4, emissiveIntensity: 3 })); bulb.position.y = 2.4;
  head.add(shell, bulb);
  const aim = new Object3D(); aim.position.copy(key.position).add(new Vector3(-1, 2, 1)); aim.lookAt(key.target.position); head.position.copy(aim.position); head.quaternion.copy(aim.quaternion).multiply(new Quaternion().setFromEuler(new Euler(-Math.PI / 2, 0, 0)));
  const rod = (a, b, r, mat) => { const A = new Vector3(...a); const B = new Vector3(...b); const m = new Mesh(new CylinderGeometry(r, r, A.distanceTo(B), 14), mat); m.position.copy(A).add(B).multiplyScalar(0.5); m.quaternion.setFromUnitVectors(new Vector3(0, 1, 0), B.sub(A).normalize()); lamp.add(m); };
  rod([-87, 77, 59], [-112, 98, 12], 1, black); rod([-112, 98, 12], [-100, PAPER, -26], 1, black);
  const knee = new Mesh(new CylinderGeometry(2.4, 2.4, 3.4, 20).rotateX(Math.PI / 2), brass); knee.position.set(-112, 98, 12); lamp.add(knee, head);
  scene.add(lamp);

  /* ——— A photo, laid over the frame once the model has turned into it ——— */
  const plate = new Mesh(new PlaneGeometry(2, 2), new ShaderMaterial({
    transparent: true, depthTest: false, depthWrite: false, toneMapped: false, uniforms: { map: { value: null }, on: { value: 0 }, box: { value: new Vector4() }, size: { value: new Vector2(1, 1) } },
    vertexShader: 'varying vec2 vP; void main(){ vP = position.xy * .5 + .5; gl_Position = vec4(position.xy, 0., 1.); }',
    fragmentShader: 'varying vec2 vP; uniform sampler2D map; uniform float on; uniform vec4 box; uniform vec2 size; void main(){ vec2 k = (vP * size - box.xy) / box.zw; vec2 e = step(vec2(0.), k) * step(k, vec2(1.)); gl_FragColor = vec4(texture2D(map, k).rgb, on * e.x * e.y);\n#include <colorspace_fragment>\n}',
  }));
  plate.renderOrder = 90; plate.frustumCulled = false; plate.visible = false; scene.add(plate);
  const aerial = await picture(`/assets/take/town/photo${phone ? '-m' : ''}.webp`);
  /** Photos of rooms, fetched when a room is opened. */
  const shelf = new Map();
  const fetchPhoto = (name) => { if (!shelf.has(name)) shelf.set(name, picture(ORIGINAL(name), { profile: true }).then((t) => { renderer.initTexture(t); return t; })); return shelf.get(name); };

  /* ——— Once the camera has landed, what is on the screen is the photo itself: the original file, at the screen's own sharpness,
     straight from the browser. Nothing 3D touches it until the camera leaves ——— */
  const real = document.createElement('img'); real.className = 'cx-true'; real.decoding = 'async'; real.alt = ''; if (!film) stage.append(real);
  let held = ''; let ready = false; let spot = '';
  function hold(name) { // fetched while the camera is on its way
    if (film || name === held) return;
    held = name; ready = false; real.classList.remove('is-on'); if (!name) { real.alt = ''; return; }
    const img = /** @type {HTMLImageElement | null} */ (el.querySelector(`.cx-view__picks img[src$="/${name}-480.webp"]`));
    real.src = ORIGINAL(name, Math.min(W, H * 1.5) * devicePixelRatio > 1700 ? 3000 : 1600); /* as much as this screen can show */ real.alt = img?.alt || '';
    real.decode().then(() => { if (held !== name) return; ready = true; if (now && now.photo === name && r >= 1) real.classList.add('is-on'); }).catch(() => {}); // it can't be shown: the 3D one stays up
  }
  function lay(b, landed) {
    const at = `${b.x}px ${b.y}px ${b.w}px ${b.h}px`;
    if (at !== spot) { spot = at; real.style.left = `${b.x}px`; real.style.top = `${b.y}px`; real.style.width = `${b.w}px`; real.style.height = `${b.h}px`; }
    real.classList.toggle('is-on', landed && ready);
  }

  /* ——— The camera: a spot, a way to face, a lens, and where the middle of the picture is ——— */
  const eye = () => ({ at: new Vector3(), q: new Quaternion(), f: 1000, x: 0, y: 0, mm: 35 });
  const base = eye(); const cam = eye(); const from = eye(); const goal = eye(); const drone = eye();
  drone.at.set(DRONE.at[0], DRONE.at[1], DRONE.at[2]); drone.q.setFromEuler(new Euler(DRONE.turn[0] * 0 + DRONE.turn[1], DRONE.turn[0], DRONE.turn[2], 'YXZ'));
  const copy = (a, b) => { a.at.copy(b.at); a.q.copy(b.q); a.f = b.f; a.x = b.x; a.y = b.y; a.mm = b.mm; };
  const look = new Object3D();
  let W = 1; let H = 1;
  function shoot(c) {
    const n = camera.near; const k = n / c.f;
    camera.position.copy(c.at); camera.quaternion.copy(c.q);
    camera.projectionMatrix.makePerspective(-c.x * k, (W - c.x) * k, c.y * k, -(H - c.y) * k, n, camera.far);
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
    camera.updateMatrixWorld();
  }
  /** Points the projector: the same lens and the same spot as the photo. */
  const aimAt = new Matrix4(); const viewAt = new Matrix4();
  function project(c, wide, high, cy) {
    const k = 0.1 / c.pf;
    aimAt.makePerspective(-wide * 0.5 * k, wide * 0.5 * k, cy * k, -(high - cy) * k, 0.1, 2000);
    viewAt.compose(c.at, c.q, new Vector3(1, 1, 1)).invert();
    u.uAim.value.multiplyMatrices(aimAt, viewAt);
  }

  /* ——— Rooms ——— */
  const shots = {};
  Object.entries(PHOTOS).forEach(([name, p]) => { (shots[p.room] = shots[p.room] || []).push(name); });
  const heart = (key) => { const s = ROOMS[key].shape; const xs = s.map((p) => p[0]); const zs = s.map((p) => p[1]); return [(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...zs) + Math.max(...zs)) / 2, Math.max(...xs) - Math.min(...xs), Math.max(...zs) - Math.min(...zs)]; };
  const boxes = KEYS.map((key) => { const s = ROOMS[key].shape; const y = ROOMS[key].floor === 2 ? UP : 0; return { key, a: [Math.min(...s.map((p) => p[0])) - 0.6, y - 1.6, Math.min(...s.map((p) => p[1])) - 0.6], b: [Math.max(...s.map((p) => p[0])) + 0.6, y + (key === 'primary' ? 11.4 : 8.6), Math.max(...s.map((p) => p[1])) + 0.6] }; }).filter((b) => !['patio', 'porch'].includes(b.key));
  const ui = { list: el.querySelector('.cx-rooms'), bar: /** @type {HTMLElement} */ (el.querySelector('.cx-inside')), name: el.querySelector('.cx-inside__name'), size: el.querySelector('.cx-inside__size'), other: /** @type {HTMLElement} */ (el.querySelector('.cx-inside__other')), back: /** @type {HTMLElement} */ (el.querySelector('.cx-inside__back')) };
  const tag = document.createElement('p'); tag.className = 'cx-tag'; tag.setAttribute('aria-hidden', 'true'); stage.append(tag);
  let now = null; // { key, photo, map }
  let r = 1; // how far along the camera is between `from` and wherever it is going
  let wait = null; // a room asked for before the house was finished
  let seat = 0; // where the page was when the room opened
  let sat = 0;
  let split = [0, 0]; // how far the second floor, and the roof, are out of the way
  let over = -1; // the room under the pointer
  let from0 = null; let opener = null; let S = 0; let P = null; let shown = NaN; let live = false; let halt = null;
  const VIA = new Vector3(); const AIM = new Vector3(); const A = new Vector3(); const B = new Vector3(); const Q1 = new Quaternion(); const Q2 = new Quaternion();
  const E1 = new Euler(0, 0, 0, 'YXZ'); const E2 = new Euler(0, 0, 0, 'YXZ');
  /** From one way of facing to another with the horizon level the whole time, like a camera on a crane. */
  function pan(out, a, b, k) {
    E1.setFromQuaternion(a); E2.setFromQuaternion(b);
    const turn = ((E2.y - E1.y + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
    out.setFromEuler(E1.set(mix(E1.x, E2.x, k), E1.y + turn * k, mix(E1.z, E2.z, k), 'YXZ'));
  }

  /** Where a photo goes on the screen: all of it, as large as fits, with room for its own frame. */
  function frame(high) {
    const bar = parseFloat(getComputedStyle(el).getPropertyValue('--cx-head')) || 68;
    const head = stage.getBoundingClientRect().top > 1 ? 0 : bar;
    const m = W < 700 ? [head + 54, 14, 176, 14] : [head + 50, 40, 104, 40];
    const w = Math.round(Math.min(W - m[1] - m[3], ((H - m[0] - m[2]) * 1200) / high)); const h = Math.round((w * high) / 1200); // whole pixels, so the photo stays sharp
    return { x: Math.round((W - w) / 2), y: Math.round(m[0] + (H - m[0] - m[2] - h) * (W < 700 ? 0.42 : 0.5)), w, h };
  }
  function settle(photo) { // the photo's own camera, fitted to the screen
    const p = PHOTOS[photo]; const b = frame(now.map ? (now.map.image.height / now.map.image.width) * 1200 : 800); const s = b.w / 1200;
    goal.at.set(p.at[0], p.at[1], p.at[2]); goal.q.setFromEuler(new Euler(p.turn[1], p.turn[0], p.turn[2], 'YXZ')); goal.f = p.f * s; goal.x = b.x + 600 * s; goal.y = b.y + p.cy * s; goal.mm = (36 * p.f) / 1200; goal.pf = p.f;
    return b;
  }
  function hover(key) { // no photo of it: look down into the paper room
    const [x, z, w, d] = heart(key); const y = ROOMS[key].floor === 2 ? UP : 0; const need = Math.max(w / Math.min(1.7, W / H), d) * 1.5 + 6;
    look.position.set(x - 0.2 * need, y + need * 1.02, z + need * 0.62); look.up.set(0, 1, 0);
    const m = new Matrix4().lookAt(look.position, new Vector3(x, y + 1, z), look.up); goal.at.copy(look.position); goal.q.setFromRotationMatrix(m); goal.f = H * 1.05; goal.x = W / 2; goal.y = H * 0.48; goal.mm = 25;
  }
  const say = () => {
    const room = now && ROOMS[now.key];
    el.classList.toggle('is-in', !!now);
    if (ui.bar) ui.bar.hidden = !now;
    if (!room) return;
    if (ui.name) ui.name.textContent = room.name;
    if (ui.size) ui.size.textContent = room.size.replace('x', 'by');
    if (ui.other) ui.other.hidden = (shots[now.key] || []).length < 2;
  };
  async function open(key, photo = (shots[key] || [])[0], who = null) {
    if (S < WHEN.done - 0.03 || (P && P.b > 2.6)) { // the house is not up yet: go to where it is, then in
      wait = { key, who };
      const want = scrollY + el.getBoundingClientRect().top + (el.querySelector('.cx-beat').getBoundingClientRect().height - H) * 0.9;
      scrollTo({ top: want, behavior: 'smooth' });
      return;
    }
    into(key, photo, photo ? await fetchPhoto(photo).catch(() => null) : null, who);
    if (opener && ui.back) ui.back.focus({ preventScroll: true });
  }
  function into(key, photo, map, who = null) {
    copy(from, cam); from0 = now; now = { key, photo: map ? photo : null, map, same: !!from0 && from0.key === key }; hold(now.photo || ''); r = 0; hand.home?.(); /* they come back out to the front of the house */ live = true; sat = 0; opener = who || opener; seat = P ? P.x : 0;
    say(); wake();
  }
  function shut() {
    if (!now) return;
    copy(from, cam); from0 = now; now = null; hold(''); r = 0; live = true; say(); vf.frame(null); wake();
    if (opener) { opener.focus({ preventScroll: true }); opener = null; }
  }
  const pressed = (e) => {
    const b = e.target.closest('[data-room], .cx-inside__other, .cx-inside__back');
    if (!b) return;
    if (b.dataset.room) open(b.dataset.room, undefined, b); else if (b === ui.back) shut(); else if (now) { const s = shots[now.key]; open(now.key, s[(s.indexOf(now.photo) + 1) % s.length]); }
  };
  const keyed = (e) => { if (e.key === 'Escape' && now) { e.preventDefault(); shut(); } };
  let lookAt = -1; // the room whose button is pointed at, or has the keyboard on it
  let byKey = false; let px = 0; let py = 0;
  const near = (e) => { const b = e.target.closest?.('[data-room]'); lookAt = b && e.type !== 'pointerout' && e.type !== 'focusout' ? KEYS.indexOf(b.dataset.room) : -1; byKey = e.type === 'focusin'; px = hand.nx; py = hand.ny; wake(); };
  if (!film) { el.addEventListener('click', pressed); addEventListener('keydown', keyed); }
  ['pointerover', 'pointerout', 'focusin', 'focusout'].forEach((k) => ui.list?.addEventListener(k, near));

  const ray = new Raycaster();
  /** Which room is behind the spot at x, y. The house can be shut: it is the first room the line goes through. */
  function pick(x, y) {
    if (S < WHEN.done - 0.03 || now || !P || P.b > 2.3) return -1;
    ray.setFromCamera(new Vector2(x, y), camera);
    const o = ray.ray.origin.toArray(); const d = ray.ray.direction.toArray(); let best = -1; let when = 1e9;
    boxes.forEach((b) => { let t0 = 0; let t1 = 1e9; for (let i = 0; i < 3; i += 1) { const a = (b.a[i] - o[i]) / d[i]; const c = (b.b[i] - o[i]) / d[i]; t0 = Math.max(t0, Math.min(a, c)); t1 = Math.min(t1, Math.max(a, c)); } if (t0 < t1 && t0 < when - 0.4) { when = t0; best = KEYS.indexOf(b.key); } });
    return best;
  }

  /* ——— The path ——— */
  let track; const LAP = (Math.PI * 2) / 3.2; // one whole turn of the house, in screens of drag
  let back = 1;
  const sideways = () => film ? [0, 0] : (W < 700 || tall ? [0, -0.13] : [0.12, -0.01]);
  const T1 = new Vector3(); const T2 = new Vector3(); const M4 = new Matrix4(); const UPWARD = new Vector3(0, 1, 0);
  function ride(p) { // the camera on its track, before anyone opens a room
    const mm = track.at(p.x, T1, T2);
    const wide = p.b < 1 ? mix(0.4, 1, p.enter) : 1;
    base.at.copy(T1).sub(T2).multiplyScalar(1 + (back - 1) * wide).applyAxisAngle(UPWARD, -hand.x * 3.2 * smooth(0.1, 0.3, p.shot) - hand.lx * 0.05).add(T2);
    M4.lookAt(base.at, T2, UPWARD); base.q.setFromRotationMatrix(M4);
    base.mm = mm; base.f = (mm / 12) * (H / 2);
    const [sx, sy] = sideways(); const on = smooth(0.02, 0.2, p.shot) * (1 - smooth(0, 0.3, p.exit));
    base.x = W * (0.5 + sx * on); base.y = H * (0.5 + sy * on);
    if (p.exit > 0) rise(p.exit);
  }
  /** Where the middle of the house lands on the screen, measured from the middle of the lens. */
  const seen = (at, q, f) => { T1.set(-3, 8, 16).sub(at).applyQuaternion(Q2.copy(q).invert()); return [(f * T1.x) / -T1.z, (f * T1.y) / T1.z]; };
  /** Out through the roof, and up until the model is the photo the drone took. */
  function rise(e) {
    const over0 = smooth(0, 0.3, e); const go = smooth(0.3, 1, e);
    A.set(-3, 47, 24); M4.lookAt(A, B.set(-3, 0, 17), UPWARD); Q1.setFromRotationMatrix(M4);
    const s = Math.max(W / 1200, H / 675);
    base.at.lerp(A, over0); base.q.slerp(Q1, over0);
    // Height grows evenly by eye, so it climbs slowly past the roof and fast at the top
    const y = Math.exp(mix(Math.log(base.at.y), Math.log(DRONE.at[1]), go)); const k = go > 0 ? (y - base.at.y) / (DRONE.at[1] - base.at.y) : 0;
    base.at.set(mix(base.at.x, DRONE.at[0], k), y, mix(base.at.z, DRONE.at[2], k));
    base.q.slerp(drone.q, smooth(0.42, 0.96, e));
    base.f = Math.exp(mix(Math.log(base.f), Math.log(DRONE.f * s), go)); base.mm = mix(base.mm, 24, go);
    base.x = mix(base.x, W / 2, go); base.y = mix(base.y, H / 2 + (DRONE.cy - 337.5) * s, go);
    // The house stays in the middle of the picture the whole way up
    const [sx, sy] = seen(base.at, base.q, base.f); const [ex, ey] = seen(A.set(DRONE.at[0], DRONE.at[1], DRONE.at[2]), drone.q, DRONE.f * s);
    const hold = smooth(0.32, 0.56, e); const top = smooth(0.5, 1, e);
    base.x += (mix(W / 2, W / 2 + ex, top) - (base.x + sx)) * hold; base.y += (mix(H * 0.52, H / 2 + (DRONE.cy - 337.5) * s + ey, top) - (base.y + sy)) * hold;
  }

  function pose(p, dt, moved) {
    P = p; S = p.shot;
    const busy = live || wait || split[0] % 1 || split[1] % 1;
    if (!hand.on && p.shot > 0.3 && Math.abs(hand.x) > LAP / 2) hand.x -= Math.round(hand.x / LAP) * LAP; // the short way around, back to the front
    // Pointing at a room warms its windows
    const can = !now && !live && S > WHEN.done - 0.03 && p.b < 2.3;
    if (byKey && lookAt >= 0 && Math.hypot(hand.nx - px, hand.ny - py) > 0.02) lookAt = -1; // the pointer is on the house now, so that is what counts
    if (moved || lookAt >= 0) over = can ? (lookAt >= 0 ? lookAt : pick(hand.nx, hand.ny)) : -1;
    let glow = false;
    for (let i = 0; i < KEYS.length; i += 1) { const want = i === over ? 2.6 : now && KEYS[i] === now.key ? 1 : 0.5 * smooth(WHEN.done - 0.02, WHEN.done + 0.09, S); const v = lit.value[i]; if (Math.abs(want - v) > 0.004) { lit.value[i] = v + (want - v) * (1 - Math.exp(-dt * 9)); glow = true; } }
    if (p.x === shown && !moved && !busy && !glow) return false;
    const turned = p.x !== shown;
    shown = p.x;
    ride(p);

    /* The house goes up */
    u.uS.value = S;
    deep[0].value = smooth(WHEN.one, WHEN.one + 0.16, S) * 0.75; deep[1].value = smooth(WHEN.two, WHEN.two + 0.14, S) * 0.75;
    const t = clamp((S - WHEN.lift[0]) / (WHEN.lift[1] - WHEN.lift[0]));
    const across = smooth(0.12, 0.8, t);
    two.position.copy(away).multiplyScalar(1 - across);
    const drop = t < 0.9 ? 1 - (smooth(0.5, 0.9, t)) : 0; const knock = t > 0.9 ? Math.sin(((t - 0.9) / 0.1) * Math.PI) * 0.22 : 0;
    two.position.y = t <= 0 ? PAPER + 0.01 : mix(PAPER, 25, smooth(0, 0.42, t)) * drop + (UP + knock) * (1 - drop);
    two.rotation.y = lean * (1 - across);
    key.shadow.focus = mix(0.9, 0.5, smooth(0.8, 1, t)); // once it is one house, all of the shadow's detail goes to it
    slab.visible = vault.visible = t > 0;
    lamp.position.x = -90 * smooth(0.25, 0.6, p.exit);

    /* Someone wants to see a room */
    if (wait && S >= WHEN.done && Math.abs(p.x - (P.last ?? p.x)) < 0.01 && !turned) { const w = wait; wait = null; open(w.key, undefined, w.who); }
    if (live && halt !== null) r = halt; else if (live && dt > 0) r = Math.min(1, r + dt / (now ? (now.same ? 1.9 : 2.7) : 1.7));
    const room = now || from0; const floor = room ? ROOMS[room.key].floor : 1;
    const want = now ? 1 : 0; const late = now ? 1 : smooth(0.12, 0.3, r);
    split = split.map((v, i) => { const w = want && floor === (i ? 2 : 1) ? 1 : 0; const step = (dt / 1.05) * (w ? 1 : late); return v < w ? Math.min(w, v + step) : Math.max(w, v - step); });
    const offTwo = smooth(0, 1, split[0]); const lift = smooth(0, 0.5, split[0]);
    two.position.x += (tall ? 0 : 74) * smooth(0.25, 1, split[0]); two.position.z += (tall ? -66 : -6) * smooth(0.25, 1, split[0]); two.position.y += 30 * lift;
    // On the way out of the shot, the roof comes off, the camera goes in under it, and up through it
    const hatch = smooth(0, 0.26, p.exit) * (1 - smooth(0.4, 0.62, p.exit)) /* down again the moment the lens is through it */;
    const offTop = smooth(0, 1, split[1]);
    top.position.set((tall ? 0 : 66) * smooth(0.3, 1, split[1]), -UP + 34 * smooth(0, 0.55, split[1]) + 44 * hatch, (tall ? -62 : -14) * smooth(0.3, 1, split[1]));

    /* The camera */
    copy(cam, base);
    let on = 0; let frameNow = null;
    if (now) frameNow = now.photo ? settle(now.photo) : (hover(now.key), null);
    if (live || now) {
      const end = now ? goal : base; const e = r * r * r * (r * (r * 6 - 15) + 10);
      if ((now && now.same) || !room || !room.photo) { cam.at.lerpVectors(from.at, end.at, e); pan(cam.q, from.q, end.q, e); } else {
        // Up over the walls, around to just behind where the photographer stood, and down into the room
        const s = PHOTOS[room.photo]; Q2.setFromEuler(E1.set(s.turn[1], s.turn[0], s.turn[2], 'YXZ')); T1.set(0, 0, -1).applyQuaternion(Q2); T1.y = 0; T1.normalize();
        VIA.set(s.at[0], s.at[1], s.at[2]); AIM.copy(VIA).addScaledVector(T1, 9); AIM.y -= 0.5; VIA.addScaledVector(T1, -4.5); VIA.y += 31;
        A.copy(from.at).lerp(VIA, e); B.copy(VIA).lerp(end.at, e); cam.at.lerpVectors(A, B, e);
        M4.lookAt(cam.at, AIM, UPWARD); Q1.setFromRotationMatrix(M4);
        const k = now ? e : 1 - e; const near = smooth(0.84, 1, k); const far = smooth(0, 0.62, k);
        pan(Q1, now ? from.q : end.q, Q1, far); pan(cam.q, Q1, now ? end.q : from.q, near);
      }
      cam.f = Math.exp(mix(Math.log(from.f), Math.log(end.f), e)); cam.x = mix(from.x, end.x, e); cam.y = mix(from.y, end.y, e); cam.mm = mix(from.mm, end.mm, e);
      if (r >= 1 && !now) { live = false; from0 = null; }
      if (r >= 1 && now) live = false;
    }
    if (now && now.photo) {
      const m = now.map; const hi = (m.image.height / m.image.width) * 1200;
      const show = r < 0.999 ? smooth(now.same ? 0.45 : 0.6, now.same ? 0.85 : 0.9, r) : 1;
      if (now.same && r < 0.35 && from0 && from0.map) { // the last photo lets go before the next one takes hold
        on = 1 - smooth(0, 0.32, r);
      } else { u.uPhoto.value = m; project(goal, 1200, hi, PHOTOS[now.photo].cy); on = show; }
      const bx = boxes.find((b) => b.key === now.key); u.uBoxA.value.set(bx.a[0], bx.a[1], bx.a[2]); u.uBoxB.value.set(bx.b[0], bx.b[1], bx.b[2]);
      u.uMid.value.x = goal.at.x; u.uMid.value.y = goal.at.z; u.uReach.value = 0.01 + 90 * smooth(0.82, 1, r); u.uDark.value = 0.93 * smooth(0.62, 0.98, r);
      cover(m, frameNow, smooth(0.965, 1, r)); lay(frameNow, r >= 1);
      if (r > 0.62) vf.frame([frameNow.y - 8, W - frameNow.x - frameNow.w - 8, H - frameNow.y - frameNow.h - 8, frameNow.x - 8]);
      sat = r >= 1 ? sat + dt : 0;
      if (Math.abs(p.x - seat) > 0.16) shut();
    } else if (p.exit > 0.3) {
      u.uPhoto.value = aerial; drone.pf = DRONE.f; project(drone, 1200, 675, DRONE.cy);
      u.uBoxA.value.set(1, 1, 1); u.uBoxB.value.set(0, 0, 0); u.uMid.value.x = 0; u.uMid.value.y = 16;
      const soft = (cam.f / cam.at.distanceTo(T1.set(0, 0, 16))) / ((DRONE.f * Math.max(W / 1200, H / 675)) / 430); // how far the photo is stretched right now
      on = 1; u.uReach.value = -0.01 - 230 * smooth(1.55, 3.1, soft); u.uDark.value = 0; lawn.visible = true;
      const s = Math.max(W / 1200, H / 675); cover(aerial, { x: W / 2 - 600 * s, y: H / 2 - 337.5 * s, w: 1200 * s, h: 675 * s }, smooth(0.93, 1, p.exit));
    } else {
      const was = !now && from0 && from0.photo && r < 0.5; // on the way out, the photo lets go of the walls
      on = was ? 1 - smooth(0, 0.34, r) : 0; u.uReach.value = was ? 90 * (1 - smooth(0, 0.3, r)) : 0.001; u.uDark.value = was ? 0.93 * (1 - smooth(0, 0.3, r)) : 0; cover(null, null, 0);
      if (now && Math.abs(p.x - seat) > 0.16) shut();
      if (now) vf.frame(null);
    }
    u.uOn.value = on;
    shoot(cam);
    label();
    const n = mix(1, 0.2, now ? smooth(0.3, 0.8, r) : 0); if (camera.near !== n) camera.near = n;
    if (turned || busy || live || split.some((v) => v % 1)) key.shadow.needsUpdate = true;
    return true;
  }
  function cover(map, b, a) {
    const m = plate.material.uniforms; plate.visible = a > 0.002; if (!plate.visible) return;
    m.map.value = map; m.on.value = a; m.size.value.set(W, H); m.box.value.set(b.x, H - b.y - b.h, b.w, b.h);
  }
  let told = '';
  function label() {
    const k = over >= 0 && lookAt < 0 && !phone ? KEYS[over] : '';
    if (k) { const [x, z] = heart(k); T1.set(x, (ROOMS[k].floor === 2 ? UP : 0) + 5, z).project(camera); tag.style.transform = `translate(${((T1.x * 0.5 + 0.5) * W).toFixed(1)}px, ${((0.5 - T1.y * 0.5) * H).toFixed(1)}px) translate(-50%, -50%)`; }
    if (k !== told) { told = k; tag.textContent = k ? ROOMS[k].name : tag.textContent; tag.classList.toggle('is-on', !!k); el.parentElement.classList.toggle('is-over', !!k); }
  }

  return {
    scene, camera, exposure: 1,
    get mm() { return cam.mm; },
    textures: () => [pages[0].map, pages[1].map, pages[0].ao, pages[1].ao, rock.map, rock.bump, slate, lap, wood, aerial],
    size(w, h, beat) {
      W = w; H = h;
      back = Math.max(1, 1.05 / (w / h));
      const high = Math.min(1.3, Math.max(1, w / h / 0.5)); // a tablet held upright: far enough up for both sheets
      const wide = w / h > 1;
      /** The finished house, from a step further back, so all of it is in the picture and none of it is behind the words. */
      const far = (x, y, z) => { const k = 1.1; return [-3 + (x + 3) * k, 9.5 + (y - 9.5) * k, 16 + (z - 16) * k]; };
      key.intensity = 560; fill.intensity = 0.88;
      track = dolly([
        [0, [-1.5, 15, 19.4], [-1.5, PAPER, 18.4], 35], [1, wide ? [14, 122, 58] : [-1.5, 116 * high, 2], wide ? [16, PAPER, 21] : [-2, PAPER, -9], 35],
        [1.12, [-22, 74, 96], [0, 0, 16], 35], [1.3, [-44, 42, 94], [0, 3, 16], 38], [1.43, [-30, 50, 124], [wide ? 22 : 0, 8, 6], 35], [1.57, [-42, 40, 106], [0, 9, 14], 38], [1.72, far(-22, 17, 116), [-3, 10, 16], 42], [1.86, far(-32, 20, 112), [-3, 9.5, 16], 42], [2, far(-28, 19, 111), [-3, 9.5, 16], 42], [3, [-50, 42, 88], [-3, 8, 15], 38], [4, [-50, 42, 88], [-3, 8, 15], 38],
      ], beat);
      shown = NaN;
    },
    pose, tap(x, y) { const i = pick(x, y); if (i >= 0) open(KEYS[i]); },
    front: true, cutIn: (k) => 1 - smooth(0, 0.5, k), note: () => [now ? KEYS.indexOf(now.key) : -1],
    /** The visitor's own film gets a room's photo ready first, so that going in is one step that takes no waiting. */
    shots: (key) => shots[key] || [], fetchPhoto, into,
    /** A jump to somewhere else has begun: the photo lets go along with the picture. */
    away() { hold(''); },
    /** Another set is up now: the next visit starts with the house, not in the room this one ended in. */
    left() { wait = null; if (!now && !live) return; now = null; from0 = null; opener = null; r = 1; live = false; split = [0, 0]; shown = NaN; hold(''); say(); vf.frame(null); },
    /** For the tests. */
    open, shut, hold(v) { halt = v; live = true; wake(); }, get room() { return now && r >= 1 ? now.photo || now.key : ''; }, real,
    off() {
      el.removeEventListener('click', pressed); removeEventListener('keydown', keyed); ['pointerover', 'pointerout', 'focusin', 'focusout'].forEach((k) => ui.list?.removeEventListener(k, near));
      now = null; say(); vf.frame(null); tag.remove(); real.remove(); el.parentElement.classList.remove('is-over');
      shelf.forEach((p) => p.then((t) => t.dispose()).catch(() => {}));
      strike(scene, [...Object.values(g), ...Object.values(mats), ...Object.values(dark), ...pages.flatMap((q) => [q.map, q.ao]), rock.map, rock.bump, slate, lap, wood, aerial]);
    },
  };
}
