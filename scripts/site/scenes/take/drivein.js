/**
 * Shot 5. The drive in.
 *
 * It opens on our own drone photo, which turns out to be a place: the lawns, the houses and the trees all stand up in it. The
 * drone comes down as the light goes, and six movie screens come up in the yards, each one showing a site we built and lighting
 * the ground, the trees and the parked cars in front of it. Pointing or dragging flies the drone. Any screen can be tapped.
 */
import { BoxGeometry, ConeGeometry, Euler, InstancedBufferAttribute, InstancedMesh, Matrix4, Mesh, Object3D, PerspectiveCamera, PlaneGeometry, Quaternion, Scene, SphereGeometry, Vector3, Vector4 } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { clamp, mix, smooth } from '../mark.js';
import { air, beam, car, cars, cloth, dome, frame, haze, homes, lawn, leafy, leaves, street, woods } from './air.js';
import { dolly, fov, shift, strike, tag } from './gear.js';
import { DRONE } from './poses.js';
import { GROUND, SCREEN } from './town.js';

const TOWN = (n) => `/assets/take/town/${n}.webp`;
const PAINT = [[0.55, 0.54, 0.52], [0.02, 0.02, 0.022], [0.24, 0.245, 0.25], [0.1, 0.102, 0.108], [0.2, 0.022, 0.02], [0.03, 0.05, 0.1]];
const HIGH = SCREEN.low + SCREEN.h / 2;
const FAR = 110; // where the drone stops in front of a screen

export default async function drivein({ el, stage, hand, picture, phone, breath, wake, vf, renderer, film }) {
  const scene = new Scene();
  const camera = new PerspectiveCamera(37, 1, 1, 6000);
  const u = air();
  // The same yard, set up for a wide screen or for a phone held upright
  const upright = stage.clientHeight > stage.clientWidth * 1.1; const kind = upright ? 'tall' : 'wide';
  const { TREES, CARS, SCREENS, VIEW } = await (upright ? import('./town-tall.js') : import('./town-wide.js'));
  const cards = [...el.querySelectorAll('.cx-card')].map((c) => ({ name: c.querySelector('h3')?.textContent || '', link: /** @type {HTMLAnchorElement} */ (c.querySelector('a.cx-more')) }));

  /* ——— Pictures. The photo and the six sites are the same files the page itself shows. ——— */
  const raw = (t) => { if (t) { t.colorSpace = ''; t.anisotropy = phone ? 4 : 8; } return t; }; // raw numbers, not colors: the shaders do their own light
  const sites = SCREENS.map(() => null); let gone = false;
  const coming = SCREENS.map((s, i) => picture(`/assets/sites/${s.name}.webp`, { width: phone ? 1024 : 0 }).then((t) => { if (gone) { t.dispose(); return; } sites[i] = raw(t); screens?.[i]?.hang(t); }).catch(() => {}));
  /** @type {any[]} */ let screens;
  const [photo, clear, fill, a, b] = await Promise.all([
    picture(TOWN(phone ? 'photo-m' : 'photo')), ...['clear', 'fill', `${kind}-a`, `${kind}-b`].map((n) => picture(TOWN(n), { mips: false })),
  ]);
  [photo, clear, fill, a, b].forEach(raw);
  // All six pictures are up before the shot is. On a very slow line it starts without waiting forever, and a screen stays dark until its picture is in
  await Promise.race([Promise.all(coming), new Promise((go) => { setTimeout(go, 4000); })]);
  u.uPhoto.value = photo;
  await breath();

  /* ——— Where the drone hung when it took the photo ——— */
  const home = new Vector3(DRONE.at[0], DRONE.at[1], DRONE.at[2]); const facing = new Quaternion().setFromEuler(new Euler(DRONE.turn[1], DRONE.turn[0], DRONE.turn[2], 'YXZ'));
  const k = 1 / DRONE.f; const lensAt = new Matrix4().makePerspective(-600 * k, 600 * k, DRONE.cy * k, -(675 - DRONE.cy) * k, 1, 4000);
  u.uAim.value.multiplyMatrices(lensAt, new Matrix4().compose(home, facing, new Vector3(1, 1, 1)).invert()); u.uDrone.value.copy(home);

  /* ——— The set ——— */
  const add = (geo, mat, order = 0) => { const m = new Mesh(geo, mat); m.frustumCulled = false; m.renderOrder = order; scene.add(m); return m; };
  add(new PlaneGeometry(9000, 9000, 1, 1).rotateX(-Math.PI / 2), lawn(u, { clear, fill, a, b }, new Vector4(...GROUND)), 3);
  add(street(), homes(u), 1);
  await breath();
  const leaf = leafy(phone ? 128 : 256); const green = leaves(u, leaf); woods(TREES, phone).forEach((g) => add(g, green, 2));
  await breath();
  const lot = new InstancedMesh(car(), cars(u), CARS.length); const o = new Object3D();
  CARS.forEach(([x, z, t], i) => { o.position.set(x, 0, z); o.rotation.set(0, t, 0); o.scale.setScalar(1); o.updateMatrix(); lot.setMatrixAt(i, o.matrix); });
  lot.geometry.setAttribute('tone', new InstancedBufferAttribute(new Float32Array(CARS.flatMap((c) => PAINT[c[3]])), 3)); lot.frustumCulled = false; scene.add(lot);
  const { w: SW, h: SH, low } = SCREEN;
  const post = (w, h, d, x, y, z, rx = 0) => new BoxGeometry(w, h, d).rotateX(rx).translate(x, y, z);
  const back = mergeGeometries([post(SW + 3, SH + 3, 1.6, 0, HIGH, -1), ...[-32, -11, 11, 32].flatMap((x) => [post(1.5, low, 1.5, x, low / 2, -1.6), post(1, low * 1.06, 1, x, low / 2, -5.4, 0.36)])]);
  const rack = new InstancedMesh(back, frame(u), 6); rack.frustumCulled = false; scene.add(rack);
  const flat = new PlaneGeometry(SW, SH).translate(0, HIGH, 0); const wide = new PlaneGeometry(SW * 2.1, SH * 2.1).translate(0, HIGH, -4);
  screens = SCREENS.map((s, i) => {
    const n = new Vector3(Math.sin(s.turn), 0, Math.cos(s.turn)); const mid = new Vector3(s.at[0], HIGH, s.at[1]);
    // Its light: the color its picture adds up to, on the warm side, and never so dim that nobody would come
    const top = Math.max(...s.light); const lum = s.light[0] * 0.21 + s.light[1] * 0.72 + s.light[2] * 0.07; const force = 1.5 + 2.1 * Math.sqrt(lum);
    const tint = new Vector3(...s.light).divideScalar(top).lerp(new Vector3(1, 0.86, 0.66), 0.55).multiplyScalar(force);
    const face = add(flat, cloth(u, sites[i])); const halo = add(wide, haze(u, tint.clone().multiplyScalar(0.034)), 20);
    u.uAt.value[i].copy(mid); u.uFace.value[i].copy(n);
    const has = face.material.uniforms; return { ...s, n, mid, tint, face, halo, on: 0, up: NaN, lit: sites[i] ? 1 : 0, hang(t) { has.uMap.value = t; has.uHas.value = 1; this.lit = 0.001; wake(); }, trade(t) { const old = has.uMap.value; has.uMap.value = t; old?.dispose(); wake(); } };
  });
  add(new SphereGeometry(4000, 24, 16), dome(u), -10);
  const cone = new ConeGeometry(46, 1500, 40, 1, true).translate(0, -750, 0).rotateX(-Math.PI / 2); // its tip is the lamp, and it points down +z
  const torch = add(cone, beam(u), 21); torch.position.set(-255, 6, -20);
  const name = tag(stage);

  /* ——— Standing a screen up: it lies on its back in the grass, and swings up on its feet ——— */
  const M = new Matrix4(); const Q = new Quaternion(); const E = new Euler(0, 0, 0, 'YXZ'); const ONE = new Vector3(1, 1, 1); const V1 = new Vector3(); const V2 = new Vector3(); const V3 = new Vector3(); const UP = new Vector3(0, 1, 0);
  const rises = (t) => { const c = 1.35; const v = clamp(t) - 1; return 1 + (c + 1) * v * v * v + c * v * v; }; // a touch past straight, then back
  function stand(b) {
    screens.forEach((s, i) => {
      const t = rises((b - 0.34 - i * 0.055) / 0.5); if (t === s.up) return; s.up = t;
      Q.setFromEuler(E.set(-(1 - t) * 1.56, s.turn, 0)); M.compose(V1.set(s.at[0], 0, s.at[1]), Q, ONE); rack.setMatrixAt(i, M); rack.instanceMatrix.needsUpdate = true;
      [s.face, s.halo].forEach((m) => { m.position.copy(V1); m.quaternion.copy(Q); });
    });
  }

  /* ——— Tapping a screen ——— */
  const ui = { list: el.querySelector('.cx-rooms'), bar: /** @type {HTMLElement} */ (el.querySelector('.cx-inside')), name: el.querySelector('.cx-inside__name'), go: /** @type {HTMLAnchorElement} */ (el.querySelector('.cx-inside__go')), other: /** @type {HTMLElement} */ (el.querySelector('.cx-inside__other')), back: /** @type {HTMLElement} */ (el.querySelector('.cx-inside__back')) };
  let now = -1; let r = 1; let seat = 0; let opener = null; let halt = null; let over = -1; let lookAt = -1; let byKey = false; let px = 0; let py = 0; let P = null;
  const say = () => {
    el.classList.toggle('is-in', now >= 0);
    if (ui.bar) ui.bar.hidden = now < 0;
    const c = cards[now]; if (!c) return;
    if (ui.name) ui.name.textContent = c.name;
    if (ui.go && c.link) { ui.go.href = c.link.href; ui.go.textContent = c.link.textContent.trim(); }
  };
  function open(i, who = null) {
    if (i === now) return;
    if (P && P.b > 2.6) { scrollTo({ top: scrollY + el.getBoundingClientRect().top + (el.querySelector('.cx-beat').getBoundingClientRect().height - H) * 0.9, behavior: 'smooth' }); seat = NaN; } else seat = P ? P.x : 0;
    copy(from, cam); from.of = now; now = i; r = 0; hand.home?.(); opener = who || opener; say(); wake(); sharpen(i);
    if (opener && ui.go) ui.go.focus({ preventScroll: true });
  }
  /** The screen being visited gets a picture with as many dots as this display can show. The others keep the one they have. */
  const fine = new Set();
  function sharpen(i) {
    if (phone || film || fine.has(i) || Math.min(innerWidth, innerHeight * 1.6) * devicePixelRatio < 1700) return;
    fine.add(i); picture(`/assets/sites/${SCREENS[i].name}-2160.webp`).then((t) => { if (gone) { t.dispose(); return; } raw(t); renderer.initTexture(t); coming[i].then(() => { sites[i] = t; screens[i].trade(t); }); }).catch(() => fine.delete(i));
  }
  function shut() {
    if (now < 0) return;
    copy(from, cam); from.of = now; now = -1; r = 0; say(); vf.frame(null); wake();
    if (opener) { opener.focus({ preventScroll: true }); opener = null; }
  }
  const pressed = (e) => {
    const t = e.target.closest('[data-site], .cx-inside__other, .cx-inside__back'); if (!t) return;
    if (t.dataset.site) open(Number(t.dataset.site), t); else if (t === ui.back) shut(); else if (now >= 0) open((now + 1) % 6);
  };
  const keyed = (e) => { if (e.key === 'Escape' && now >= 0) { e.preventDefault(); shut(); } };
  const near = (e) => { const t = e.target.closest?.('[data-site]'); lookAt = t && e.type !== 'pointerout' && e.type !== 'focusout' ? Number(t.dataset.site) : -1; byKey = e.type === 'focusin'; px = hand.nx; py = hand.ny; wake(); };
  if (!film) { el.addEventListener('click', pressed); addEventListener('keydown', keyed); } ['pointerover', 'pointerout', 'focusin', 'focusout'].forEach((t) => ui.list?.addEventListener(t, near));
  /** Which screen the spot at x, y is on. A little generous, for thumbs. */
  function pick(x, y) {
    if (now >= 0 || !P || P.b < 0.8 || P.b > 2.4) return -1;
    V1.set(x, y, 0.5).unproject(camera).sub(camera.position).normalize(); let best = -1; let when = 1e9; const more = phone ? 14 : 3;
    screens.forEach((s, i) => { const d = V1.dot(s.n); if (d > -0.02) return; const t = V2.copy(s.mid).sub(camera.position).dot(s.n) / d; V2.copy(camera.position).addScaledVector(V1, t).sub(s.mid); if (t > 0 && t < when && Math.abs(V2.x * s.n.z - V2.z * s.n.x) < SW / 2 + more && Math.abs(V2.y) < SH / 2 + more) { when = t; best = i; } });
    return best;
  }

  /* ——— The camera: a spot, what it looks at, a lens in px, and where the middle of the picture is ——— */
  const eye = () => ({ at: new Vector3(), q: new Quaternion(), f: 1000, x: 0, y: 0, of: -1 });
  const base = eye(); const cam = eye(); const from = eye(); const goal = eye();
  const copy = (p, q) => { p.at.copy(q.at); p.q.copy(q.q); p.f = q.f; p.x = q.x; p.y = q.y; };
  let W = 1; let H = 1; let track; let shown = NaN; let night = -1;
  function ride(p) {
    const mm = track.at(p.x, V1, V2); const free = smooth(0.75, 1.25, p.b) * (1 - smooth(3.1, 3.7, p.b));
    const turn = (-Math.atan(hand.x * 2.6) * 0.62 - hand.lx * 0.07) * free; const rise = (Math.atan(hand.y * 2) * 46 - hand.ly * 9) * free;
    base.at.copy(V1).sub(V2).applyAxisAngle(UP, turn).add(V2); base.at.y = Math.max(46, base.at.y + rise);
    M.lookAt(base.at, V2, UP); base.q.setFromRotationMatrix(M); base.f = (mm / 12) * (H / 2);
    const on = smooth(0.5, 1.3, p.b) * (1 - smooth(2, 2.6, p.b)); base.x = upright ? 0 : 0.105 * on; base.y = (upright ? 0.02 : 0) * on;
    const start = 1 - smooth(0, 0.55, p.b); // from the drone's own spot, to the pixel
    if (start > 0) { const s = Math.max(W / 1200, H / 675); base.at.lerp(home, start); base.q.slerp(facing, start); base.f = Math.exp(mix(Math.log(base.f), Math.log(DRONE.f * s), start)); base.y = mix(base.y, ((337.5 - DRONE.cy) * s) / H, start); }
  }
  /** Where a screen goes in the frame: all of it, as big as fits. */
  function fit() {
    const bar = stage.getBoundingClientRect().top > 1 ? 0 : parseFloat(getComputedStyle(el).getPropertyValue('--cx-head')) || 68; const m = W < 700 ? [bar + 54, 14, 190, 14] : [bar + 50, 40, 104, 40];
    const w = Math.min(W - m[1] - m[3], ((H - m[0] - m[2]) * SW) / SH); const h = (w * SH) / SW; return { x: (W - w) / 2, y: m[0] + (H - m[0] - m[2] - h) * (W < 700 ? 0.42 : 0.5), w, h };
  }
  function settle(s) {
    const g = fit(); goal.at.copy(s.mid).addScaledVector(s.n, FAR); M.lookAt(goal.at, s.mid, UP); goal.q.setFromRotationMatrix(M); goal.f = (g.w * FAR) / SW; goal.x = (g.x + g.w / 2) / W - 0.5; goal.y = 0.5 - (g.y + g.h / 2) / H; return g;
  }
  const C1 = new Vector3(); const C2 = new Vector3(); const LOOK = new Vector3(); const Q2 = new Quaternion();
  function glide(dt) {
    const s = now >= 0 ? screens[now] : null; const g = s ? settle(s) : null; const end = s ? goal : base;
    r = halt === null ? Math.min(1, r + dt / (s && from.of >= 0 ? 2.9 : 2.5)) : halt;
    const e = r * r * r * (r * (r * 6 - 15) + 10);
    // Up and over the trees, and down in front of the cars
    C1.copy(from.at); if (from.of >= 0) C1.addScaledVector(screens[from.of].n, 40).setY(105);
    C2.copy(end.at); if (s) C2.addScaledVector(s.n, 95).setY(92);
    const a1 = (1 - e) ** 3; const b1 = 3 * (1 - e) ** 2 * e; const c1 = 3 * (1 - e) * e * e; const d1 = e ** 3;
    cam.at.copy(from.at).multiplyScalar(a1).addScaledVector(C1, b1).addScaledVector(C2, c1).addScaledVector(end.at, d1);
    if (s) { M.lookAt(cam.at, LOOK.copy(s.mid), UP); Q.setFromRotationMatrix(M); Q2.copy(from.q).slerp(Q, smooth(0, 0.62, e)); cam.q.copy(Q2).slerp(goal.q, smooth(0.9, 1, e)); } else cam.q.copy(from.q).slerp(end.q, e);
    cam.f = Math.exp(mix(Math.log(from.f), Math.log(end.f), e)); cam.x = mix(from.x, end.x, e); cam.y = mix(from.y, end.y, e);
    if (g && r > 0.7) vf.frame([g.y - 8, W - g.x - g.w - 8, H - g.y - g.h - 8, g.x - 8]);
  }

  function light(p, dt) {
    screens.forEach((s) => { if (s.lit > 0 && s.lit < 1) s.lit = Math.min(1, s.lit + dt * 1.6); });
    const t = Math.max(smooth(0.55, 1.72, p.b), now >= 0 ? smooth(0, 0.7, r) : from.of >= 0 && r < 1 ? 1 - smooth(0.2, 1, r) : 0);
    u.uReal.value = 1 - smooth(0.03, 0.36, p.b); u.uDusk.value = t;
    // Full sun, then gold, then what is left in the sky
    const w = smooth(0, 0.45, t); const d = smooth(0.35, 1, t); u.uDay.value.set(mix(mix(1, 0.78, w), 0.052, d), mix(mix(1, 0.52, w), 0.056, d), mix(mix(1, 0.31, w), 0.08, d));
    const near1 = now >= 0 ? 1 - smooth(0.45, 0.9, r) : from.of >= 0 && r < 1 ? smooth(0.1, 0.55, r) : 1; // up close, the air between is clear
    screens.forEach((s, i) => {
      const on = Math.max(smooth(0.26 + i * 0.05, 0.6 + i * 0.05, t), i === now ? smooth(0.15, 0.6, r) : 0) * s.lit; s.on = on;
      s.face.material.uniforms.uOn.value = on; s.halo.material.uniforms.uOn.value = on * smooth(0.5, 1, t) * (i === over ? 1.7 : 1) * near1; s.halo.visible = on * near1 > 0.01;
      u.uGlow.value[i].copy(s.tint).multiplyScalar(on * smooth(0.3, 0.95, t));
    });
    night = t;
  }
  /** The searchlight: far off to the left behind the houses, until it comes around. */
  function search(p) {
    const on = smooth(2.75, 3.1, p.b); torch.visible = on > 0.002; if (!torch.visible) return;
    const e = p.exit; torch.material.uniforms.uOn.value = on * mix(0.22, 1, smooth(0.35, 0.8, e));
    V1.copy(torch.position); V2.copy(camera.position).sub(V1).normalize(); V3.set(-0.35, 0.62, -0.7).normalize();
    V3.lerp(V2, smooth(0.05, 0.72, e)).normalize(); Q.setFromUnitVectors(C1.set(0, 0, 1), V3); torch.quaternion.copy(Q);
  }

  return {
    scene, camera,
    get mm() { return (cam.f * 24) / H; },
    textures: () => [photo, clear, fill, a, b, leaf, ...sites].filter(Boolean),
    size(w, h, beat) {
      W = w; H = h; camera.aspect = w / h; const first = (DRONE.f * Math.max(w / 1200, h / 675) * 24) / h;
      // Where the drone stops was worked out for one shape of screen. A narrower one stands further back along the same line
      const back = Math.max(1, (upright ? 390 / 844 : 1.7) / (w / h)); const [x, y, z] = VIEW.cam; const fx = -Math.sin(VIEW.yaw); const fz = -Math.cos(VIEW.yaw); const rx = -fz; const rz = fx;
      /** A mark near the stop: back along the line, up, to the side, and how far down the line it looks. */
      const mark = (b, away, up, side, deep, high, mm) => { const d = away + (back - 1) * 420; return [b, [x - fx * d + rx * side, y + up + (back - 1) * 90, z - fz * d + rz * side], [x + fx * deep + rx * side * 0.6, high, z + fz * deep + rz * side * 0.6], mm]; };
      const low = upright ? [y - 300 * 0.511, 258] : [y - 300 * 0.2755, 288]; const at = (b, away, up, side, mm) => mark(b, away, up, side, low[1], low[0] + up * 0.55, mm);
      track = upright
        ? dolly([[0, DRONE.at, [-34, 0, 5], first], [0.95, [150, 300, 268], [-70, 20, 10], 25], at(1.4, 26, 34, 14, VIEW.mm), at(1.75, 6, 3, 0, VIEW.mm), at(2, 0, 0, 0, VIEW.mm), at(3, -60, -50, -40, 25), at(4, -84, -66, -52, 27)], beat)
        : dolly([[0, DRONE.at, [-34, 0, 5], first], [0.9, [196, 296, 246], [-10, 6, -20], 28], at(1.35, 100, 92, 8, 31), at(1.75, 88, 26, 6, VIEW.mm), at(2, 76, 20, 0, VIEW.mm), at(3, -50, -34, -46, 34), at(4, -76, -48, -60, 35)], beat);
      shown = NaN;
    },
    pose(p, dt, moved) {
      const busy = r < 1 || halt !== null || (now >= 0 && Number.isNaN(seat)) || screens.some((s) => s.lit > 0 && s.lit < 1);
      P = p;
      if (p.x === shown && !moved && !busy && lookAt === this.la) return false;
      this.la = lookAt; shown = p.x;
      ride(p);
      if (now >= 0 && Number.isNaN(seat) && p.b < 2.2 && Math.abs(p.x - this.px) < 0.001) seat = p.x; // the page has come back up and stopped
      this.px = p.x;
      if (now >= 0 && Math.abs(p.x - seat) > 0.16) shut();
      if (now >= 0 || r < 1) glide(dt); else copy(cam, base);
      camera.position.copy(cam.at); camera.quaternion.copy(cam.q);
      if (now >= 0 && r >= 1 && !phone) { V1.set(hand.lx * 5, -hand.ly * 2.4, 0).applyQuaternion(cam.q); camera.position.add(V1); camera.lookAt(screens[now].mid); }
      camera.fov = fov((cam.f * 24) / H); shift(camera, cam.x, cam.y); camera.updateMatrixWorld();
      if (byKey && lookAt >= 0 && Math.hypot(hand.nx - px, hand.ny - py) > 0.02) lookAt = -1;
      over = now >= 0 || r < 1 ? -1 : lookAt >= 0 ? lookAt : pick(hand.nx, hand.ny);
      stand(Math.max(p.b, now >= 0 ? 1.6 * smooth(0, 0.4, r) : 0)); light(p, dt); search(p);
      const s = over >= 0 && !phone ? screens[over] : null; name.say(s ? cards[over]?.name || '' : '', s && V1.copy(s.mid).setY(low + SH), camera, W, H, 24); el.parentElement.classList.toggle('is-over', over >= 0 && lookAt < 0);
      return true;
    },
    la: -1, px: NaN,
    tap(x, y) { const i = pick(x, y); if (i >= 0) open(i); },
    front: true, cutIn: () => 0, note: () => [now],
    /** For the tests. */
    spots: screens.map((s) => s.mid), open, shut, hold(v) { halt = v; wake(); }, get room() { return now >= 0 && r >= 1 ? SCREENS[now].name : ''; }, get night() { return night; },
    off() {
      gone = true; el.removeEventListener('click', pressed); removeEventListener('keydown', keyed); ['pointerover', 'pointerout', 'focusin', 'focusout'].forEach((t) => ui.list?.removeEventListener(t, near));
      now = -1; say(); vf.frame(null); name.off(); el.parentElement.classList.remove('is-over');
      strike(scene, [photo, clear, fill, a, b, leaf, ...sites].filter(Boolean));
    },
  };
}
