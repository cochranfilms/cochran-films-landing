/**
 * The visitor's film: fifteen seconds, drawn again from the log of what they did. The same second always looks the same, so
 * what they watch on the screen is what gets saved.
 *
 * It uses the real sets, with nobody's hand on them but the log's. Every picture goes through allowed() first (share.js).
 */
import { CanvasTexture, LinearFilter, LinearMipmapLinearFilter, Mesh, OrthographicCamera, PlaneGeometry, Scene, ShaderMaterial, SRGBColorSpace, WebGLRenderTarget } from 'three';
import { clamp, mix, smooth } from '../mark.js';
import { best, pace, room, rows, seen } from './log.js';
import { KEYS } from './model.js';
import { allowed, PROMO } from './share.js';

export const LONG = 15;
const W = 360; const H = 640; // the frame, as big as a phone in points, so the sets build the version for a tall screen
/** When each part starts. The flash is the visitor's own: early or late, the way they pressed the shutter. */
const AT = { title: 0, block: 2.5, house: 5.3, drive: 9, end: 12 };
const HIT = 14.1; // he claps
export { HIT };

/** A card for a movie screen whose own picture has people in it. */
function leader() {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 583; const g = /** @type {CanvasRenderingContext2D} */ (c.getContext('2d'));
  g.translate(0, c.height); g.scale(1, -1); // the same way up as every other picture here
  const bg = g.createRadialGradient(512, 292, 40, 512, 292, 620); bg.addColorStop(0, '#ffc23a'); bg.addColorStop(1, '#f09a00'); g.fillStyle = bg; g.fillRect(0, 0, 1024, 583);
  g.fillStyle = '#0b0a08'; g.textAlign = 'center'; g.font = '800 172px Poppins, system-ui, sans-serif'; g.fillText('Cochran', 512, 278); g.fillText('Films', 512, 440);
  const t = new CanvasTexture(c); t.flipY = false; t.colorSpace = SRGBColorSpace; return t;
}

/** @param {any} tools */
export function theirs({ renderer, picture, env, phone, breath }) {
  /** Where a frame is drawn, just as it would be on the page's own canvas: same tones, same colors. */
  const sheet = (w, h, more) => { const t = new WebGLRenderTarget(w, h, more); /** @type {any} */ (t).isXRRenderTarget = true; t.texture.colorSpace = SRGBColorSpace; t.texture.internalFormat = 'RGBA8'; return t; };
  let raw = null; let out = null; let still = null; let size = [0, 0];
  const paper = { uFilm: { value: null }, uFlash: { value: 0 }, uFlip: { value: 0 }, uFade: { value: 1 } };
  const last = new Scene(); const eye = new OrthographicCamera(-1, 1, 1, -1, 0, 1); const quad = new Mesh(new PlaneGeometry(2, 2), new ShaderMaterial({ uniforms: paper, depthTest: false, depthWrite: false, toneMapped: false,
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }',
    fragmentShader: 'uniform sampler2D uFilm; uniform float uFlash, uFlip, uFade; varying vec2 vUv; void main(){ vec2 k = vec2(vUv.x, mix(vUv.y, 1. - vUv.y, uFlip)); vec3 c = texture2D(uFilm, k).rgb; c = mix(c, vec3(1., .985, .95), uFlash) * uFade; gl_FragColor = vec4(c, 1.); }' })); quad.frustumCulled = false; last.add(quad);

  /* ——— The sets ——— */
  const away = document.createElement('div'); const el = document.createElement('section'); away.append(el); // never on the page
  const stage = document.createElement('div'); Object.defineProperties(stage, { clientWidth: { value: W }, clientHeight: { value: H } });
  const hand = { x: 0, y: 0, lx: 0, ly: 0, nx: NaN, ny: NaN, on: false, got: {} }; const vf = { frame() {}, hold() {}, tick() {} };
  const safe = (url, how) => (allowed(url) ? picture(url, how) : Promise.resolve(leader()));
  const tools = { el, stage, hand, vf, picture: safe, env, renderer, phone, breath, rest: breath, wake() {}, beat: (b) => b };
  const sets = {}; let gone = false; let ready = false; let loading = null;
  const pack = (b) => ({ x: b, b, enter: clamp(b), shot: clamp(b - 1), more: clamp(b - 2), exit: clamp(b - 3), W, H, V: H, hand });
  async function raise(name, load, more = {}) {
    const { default: make } = await load(); if (gone) return; await breath();
    const set = await make({ ...tools, ...more, film: more.film || true }); if (gone) { set.off(); return; }
    set.size?.(W, H, (b) => b); if (name !== 'card') set.pose(pack(1.5), 0, true); let since = performance.now();
    for (const t of set.textures?.() || []) { if (performance.now() - since > 5) { await breath(); since = performance.now(); } if (gone) { set.off(); return; } renderer.initTexture(t); }
    if (renderer.compileAsync) await Promise.race([renderer.compileAsync(set.scene, set.camera), new Promise((go) => { setTimeout(go, 3000); })]);
    if (gone) { set.off(); return; }
    sets[name] = set;
  }

  /* ——— What they did, turned into a shot list ——— */
  /** @type {any} */ let list = null; let name = '';
  function plan() {
    const sway = (a, b, c) => (t) => [a + b * Math.sin(t * Math.PI * 1.15 + c)];
    const lamp = best(0, [0.6, 2.1], 2.6, (r) => [r[7], r[8]], 0.25); const looks = rows.filter((r) => r[0] === 0 && r[9] >= 0); const look = ['warm', 'day', 'red'][looks.length ? looks[looks.length - 1][9] : 0] || 'warm';
    const blade = best(1, [0.7, 2.6], 2.6, (r) => [r[7], r[8]], 0.18); let lo = 0; let hi = 1; if (blade) { const v = Array.from({ length: 30 }, (_, i) => blade(i / 29)[0]); lo = Math.min(...v); hi = Math.max(...v); }
    const key = room(3); const drone = best(4, [0.5, 2.5], 3, (r) => [r[2], r[3], r[4], r[5]], 0.2);
    list = {
      lamp: lamp ? (t) => lamp(t) : (t) => [sway(0.5, 0.4, -1.9)(t)[0], 0.05], look,
      // Their own hand on the blade, laid over the part of the film that may be shown
      blade: blade && hi - lo > 0.02 ? (t) => mix(PROMO[0], PROMO[1], (blade(t)[0] - lo) / (hi - lo)) : (t) => mix(PROMO[0], PROMO[1], 0.5 - 0.5 * Math.cos(t * Math.PI)),
      turn: blade ? (t) => clamp(blade(t)[1], -1.5, -0.35) : (t) => mix(-1.32, -0.62, smooth(0, 1, t)),
      room: key >= 0 ? KEYS[key] : '', walk: pace(3, 1, 2),
      drone: drone || ((t) => [0.13 * Math.sin(t * 2.6 - 1.1), 0.05 * Math.sin(t * 2), 0, 0]),
      flash: AT.end - 0.25 + 0.5 * clamp(Number.isFinite(seen.shutter) ? (seen.shutter - 0.6) / 0.9 : 0.5),
    };
    list.photo = list.room ? (sets.house?.shots(list.room) || [])[0] : '';
  }
  async function load() {
    if (loading) return loading;
    loading = (async () => {
      if (!sets.card) await raise('card', () => import('./card.js'));
      await raise('block', () => import('./block.js'), { film: { track: [[1, [1.1, 2.7, 7.6], [0, -0.1, 0], 37], [1.55, [0.35, 1.7, 5.9], [0.02, -0.06, 0], 37], [2, [-0.25, 0.95, 4.5], [0.02, 0.02, 0.1], 37]] } });
      await raise('house', () => import('./house.js')); await raise('drive', () => import('./drivein.js'));
      ready = !gone;
    })();
    return loading;
  }

  /* ——— One frame ——— */
  let now = NaN; let shown = null; let inside = false; let frozen = false; let flash = 0; let fade = 1;
  const show = (set) => { shown = set; };
  function step(t, dt) {
    flash = 0; fade = 1; const f = list.flash;
    if (t < AT.block) {
      const k = t / AT.block; const p = list.lamp(k); sets.card.pose({ k, lamp: p, look: list.look, power: 2.1 * smooth(0.02, 0.2, k), up: mix(0.35, 1, smooth(0.04, 0.34, k)) }); show(sets.card);
    } else if (t < AT.house) {
      const k = (t - AT.block) / (AT.house - AT.block); sets.block.put = [list.blade(clamp(k * 1.1)), list.turn(k)]; sets.block.pose(pack(1 + k), dt, true); show(sets.block);
    } else if (t < AT.drive) {
      const s = t - AT.house; const long = AT.drive - AT.house; const w = list.walk; const k = s / long;
      // It stands up in their rhythm. If they went into a room, so does the film
      const up = list.photo ? 1.4 : long; const b = mix(list.photo ? 1.44 : 1.3, list.photo ? 1.86 : 1.97, w(clamp(s / up)));
      hand.x = 0; hand.lx = 0; hand.ly = 0;
      if (list.photo && s >= up) { if (!inside) { inside = true; sets.house.into(list.room, list.photo, list.map); } sets.house.hold(clamp((s - up) / 1.7)); }
      sets.house.pose(pack(b), dt, true); show(sets.house); if (!list.photo) hand.x = 0.03 * k;
    } else if (t < f) {
      const k = (t - AT.drive) / (f - AT.drive); const [x, y, lx, ly] = list.drone(k); const e = smooth(0, 0.15, k);
      Object.assign(hand, { x: clamp(x, -0.4, 0.4) * e, y: clamp(y, -0.3, 0.3) * e, lx: lx * e, ly: ly * e }); sets.drive.pose(pack(mix(1.2, 1.9, k * (1.25 - 0.25 * k))), dt, true); show(sets.drive);
    } else {
      const s = t - f; if (!frozen) freeze();
      flash = Math.exp(-s * 6.5) * (1 - smooth(0.5, 0.8, s)); const k = clamp(s / (LONG - f)); const p = list.lamp(mix(0.15, 0.85, k));
      sets.card.pose({ end: true, k, lamp: [mix(p[0], 0.5, 0.45), 0.05], look: list.look === 'red' ? 'warm' : list.look, power: 2.6 * smooth(0.12, 0.75, s) * (1 - 0.94 * smooth(HIT + 0.42, LONG - 0.12, t)), print: still.texture, pull: clamp((s - 0.16) / 0.95), up: smooth(0.45, 1.15, s) }); show(sets.card);
    }
  }
  /** Draws a set as it stands. */
  function draw(set, into) { const was = renderer.toneMappingExposure; renderer.toneMappingExposure = set.exposure || 1; renderer.setRenderTarget(into); renderer.render(set.scene, set.camera); renderer.toneMappingExposure = was; renderer.setRenderTarget(null); }
  /** The picture their shutter took: the last of the drive in, held. */
  function freeze() { frozen = true; const k = 1; const [x, y, lx, ly] = list.drone(k); Object.assign(hand, { x: clamp(x, -0.4, 0.4), y: clamp(y, -0.3, 0.3), lx, ly }); sets.drive.pose(pack(1.9), 0, true); draw(sets.drive, raw); paper.uFilm.value = raw.texture; paper.uFlash.value = 0; paper.uFade.value = 1; paper.uFlip.value = 0; renderer.setRenderTarget(still); renderer.render(last, eye); renderer.setRenderTarget(null); }
  function rewind() {
    now = NaN; frozen = false; inside = false; Object.assign(hand, { x: 0, y: 0, lx: 0, ly: 0 });
    if (sets.house) { sets.house.hold(null); sets.house.shut(); for (let i = 0; i < 4; i += 1) sets.house.pose(pack(1.4), 1, true); }
  }

  return {
    get ready() { return ready; }, get time() { return now; }, get picture() { return out?.texture; }, load, sets, get list() { return list; },
    /** Only the titles, which is all it takes to have something up on the screen. */
    async poster() { if (!sets.card) await raise('card', () => import('./card.js')); if (!gone) { plan(); sets.card.write(name); } },
    called(who) { name = who; sets.card?.write(who); },
    /** Puts a new film together from everything they have done up to now. */
    async cut() { await load(); if (gone) return; plan(); sets.card.write(name); if (list.photo) { list.map = await sets.house.fetchPhoto(list.photo).catch(() => null); if (!list.map) list.photo = ''; } rewind(); },
    size(w, h) {
      if (size[0] === w && size[1] === h) return; size = [w, h]; [raw, out, still].forEach((t) => t?.dispose());
      raw = sheet(w, h, { samples: 4 }); out = sheet(w, h, { depthBuffer: false, generateMipmaps: true, minFilter: LinearMipmapLinearFilter }); still = sheet(w, h, { depthBuffer: false, minFilter: LinearFilter }); frozen = false;
    },
    /** The film at a time. It has to be walked through in order; going back starts it over. */
    at(t) { if (!(t >= now)) rewind(); const dt = Number.isNaN(now) ? 0 : t - now; now = t; step(Math.min(t, LONG - 0.001), dt); },
    /** Its sharp frames come from files. A film being saved waits for them. */
    settled: () => (now >= AT.block && now < AT.house ? sets.block.settled() : null),
    /** @param {boolean} [flip] upside down, which is how a file wants it */
    draw(flip = false) { if (!shown || !raw) return; draw(shown, raw); paper.uFilm.value = raw.texture; paper.uFlash.value = flash; paper.uFade.value = fade; paper.uFlip.value = flip ? 1 : 0; renderer.setRenderTarget(out); renderer.render(last, eye); renderer.setRenderTarget(null); },
    get target() { return out; },
    off() { gone = true; ready = false; Object.keys(sets).forEach((k) => { sets[k].off(); delete sets[k]; }); [raw, out, still].forEach((t) => t?.dispose()); quad.geometry.dispose(); quad.material.dispose(); },
  };
}
