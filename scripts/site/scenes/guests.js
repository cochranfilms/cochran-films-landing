/**
 * The audience. Small people in the same toy world as Flare: they come in through the door by the screen, he shows each one
 * to a seat, and they walk along the row and sit down. Once seated they are heads over the seat backs, which is how you
 * see people in a theater. They look at each other, bob when it is good and throw their arms up at the end.
 * Every person is one shape and one draw. Walking, waving and cheering all happen on the graphics chip.
 */
import { BufferAttribute, CapsuleGeometry, Color, InstancedMesh, LatheGeometry, Matrix4, Mesh, PlaneGeometry, SphereGeometry, Vector2, Vector3 } from 'three';
import { put, weld } from './kit.js';

const TAU = Math.PI * 2;
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const mix = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
/** How far one full cycle of steps carries someone who is one unit tall, and how fast they walk, in units a second. */
const CYCLE = 0.8;
const PACE = 0.98;
/** Where the head is, for someone one unit tall. */
const HEAD = 0.84;

/* ——— Who is here ——— */
/** hair: what it is, skin and hair: colors, top: jacket or dress, low: trousers, tall: how tall next to the others. */
const CAST = [
  { hair: 'afro', skin: '#8a5230', tone: '#1d120d', top: '#ffb200', low: '#2b2f3d', tall: 0.96 },
  { hair: 'locs', skin: '#6d3d23', tone: '#20130d', top: '#f2e6d0', low: '#4a2c20', tall: 1.03 },
  { hair: 'puffs', skin: '#9a6038', tone: '#1a100c', top: '#e8662a', low: '#f0dcc0', tall: 0.8, dress: true },
  { hair: 'fade', skin: '#5a3220', tone: '#140d0a', top: '#2f6f86', low: '#22252e', tall: 1.02, beard: true },
  { hair: 'bun', skin: '#c98e63', tone: '#3a2114', top: '#d9483b', low: '#2b2430', tall: 0.97, dress: true },
  { hair: 'cap', skin: '#b0744a', tone: '#ffb200', top: '#33363f', low: '#7a5a3a', tall: 0.98 },
  { hair: 'long', skin: '#e3ac84', tone: '#5a2c18', top: '#3f8f7a', low: '#2c3040', tall: 0.95 },
  { hair: 'wrap', skin: '#7a4529', tone: '#d8842a', top: '#8a3f6a', low: '#8a3f6a', tall: 0.97, dress: true },
  { hair: 'curls', skin: '#d39a70', tone: '#2a1710', top: '#c9b48c', low: '#3a4a63', tall: 0.84 },
  { hair: 'gray', skin: '#7d4a2d', tone: '#cfc8bd', top: '#5b2b30', low: '#2a2320', tall: 0.94, beard: true },
];

/** A shape that knows which part of the body it is on, and its color. face: 1 where the eyes and the smile go. */
function part(geo, limb, color, face = 0) {
  const n = geo.attributes.position.count;
  const limbs = new Float32Array(n).fill(limb);
  const c = new Color(color);
  const tint = new Float32Array(n * 4);
  for (let i = 0; i < n; i += 1) tint.set([c.r, c.g, c.b, face], i * 4);
  geo.deleteAttribute('uv');
  geo.setAttribute('limb', new BufferAttribute(limbs, 1));
  geo.setAttribute('tint', new BufferAttribute(tint, 4));
  return geo;
}
/** What is under a cap. */
const UNDER = '#1c120d';
const LEGS = [1, 2];
const ARMS = [3, 4];
const TOP = 5;

/** Hair is a shell around the head. r says how far out it is in each direction, and it dives under the skin over the face. */
function shell(r, fine, open = 1) {
  const g = new SphereGeometry(1, fine ? 22 : 16, fine ? 16 : 11);
  const p = g.attributes.position;
  const v = new Vector3();
  for (let i = 0; i < p.count; i += 1) {
    v.fromBufferAttribute(p, i).normalize();
    const face = smooth(0.12, 0.5, v.z) * smooth(0.6, 0.36, v.y) * open;
    v.multiplyScalar(mix(r(v), 0.15, face));
    p.setXYZ(i, v.x, v.y + HEAD, v.z);
  }
  g.computeVertexNormals();
  return g;
}
const nape = (v, out) => mix(out, 0.15, smooth(-0.3, -0.62, v.y));

function hair(who, fine) {
  const add = (geo) => part(geo, TOP, who.tone);
  const lump = (r, x, y, z, sy = 1) => add(put(new SphereGeometry(r, 12, 9).scale(1, sy, 1), x, y + HEAD, z));
  switch (who.hair) {
    case 'afro': return [add(shell((v) => nape(v, 0.268 + 0.012 * Math.sin(v.x * 17) * Math.sin(v.y * 19) * Math.sin(v.z * 15)), fine))];
    case 'locs': {
      const all = [add(shell((v) => nape(v, 0.208 + 0.007 * Math.sin(Math.atan2(v.x, v.z) * 16)), fine))];
      const n = 13;
      for (let i = 0; i < n; i += 1) { const a = mix(-2.05, 2.05, i / (n - 1)); all.push(add(put(new CapsuleGeometry(0.027, 0.19 + 0.03 * Math.cos(i * 2.4), 2, 6), Math.sin(a) * 0.185, HEAD - 0.1, -Math.cos(a) * 0.17, 0.12 * Math.cos(a), 0, Math.sin(a) * 0.12))); }
      return all;
    }
    case 'puffs': return [add(shell((v) => nape(v, 0.203), fine)), lump(0.108, -0.165, 0.155, -0.02), lump(0.108, 0.165, 0.155, -0.02)];
    case 'fade': return [add(shell((v) => mix(0.186, 0.208, smooth(0.05, 0.45, v.y)) - 0.05 * smooth(-0.05, -0.4, v.y), fine))];
    case 'bun': return [add(shell((v) => nape(v, 0.203), fine)), lump(0.095, 0, 0.215, -0.07)];
    case 'cap': return [add(shell((v) => (v.y > 0.12 ? 0.212 : 0.15), fine, 0)), add(put(new SphereGeometry(1, 14, 8).scale(0.15, 0.016, 0.13), 0, HEAD + 0.055, 0.2, 0.12)), part(shell((v) => (v.y < 0.16 ? nape(v, 0.198) : 0.15), fine), TOP, UNDER)];
    case 'long': return [add(shell((v) => 0.207 + 0.03 * smooth(0, -0.7, v.y), fine)), add(put(new SphereGeometry(1, 16, 12).scale(0.185, 0.2, 0.1), 0, HEAD - 0.14, -0.1))];
    case 'wrap': return [add(shell((v) => 0.212 + 0.05 * smooth(0.2, 0.8, v.y - v.z * 0.5), fine, 0.96)), lump(0.07, 0.05, 0.225, 0.05), lump(0.055, -0.04, 0.235, 0.05)];
    case 'curls': { const all = [add(shell((v) => nape(v, 0.212), fine))]; for (let i = 0; i < 16; i += 1) { const y = 1 - (i / 15) * 0.95; const a = i * 2.4; const q = Math.sqrt(1 - y * y); const z = Math.sin(a) * q; if (z > 0.55 && y < 0.5) continue; all.push(lump(0.062, Math.cos(a) * q * 0.19, y * 0.19, z * 0.19)); } return all; }
    default: return [add(shell((v) => nape(v, 0.2), fine))];
  }
}

function person(who, fine) {
  const list = [];
  const around = fine ? 18 : 12;
  const cuff = who.dress ? [[0, 0.2], [0.2, 0.2], [0.205, 0.225], [0.17, 0.4], [0.142, 0.52]] : [[0, 0.27], [0.12, 0.27], [0.155, 0.31], [0.163, 0.42], [0.15, 0.54]];
  list.push(part(new LatheGeometry([...cuff, [0.118, 0.63], [0.06, 0.672], [0, 0.675]].map(([x, y]) => new Vector2(x, y)), around).scale(1, 1, 0.86), 0, who.top));
  list.push(part(put(new CapsuleGeometry(0.06, 0.07, 2, 8), 0, 0.68, 0), 0, who.skin));
  [-1, 1].forEach((s, i) => {
    list.push(part(put(new CapsuleGeometry(0.058, 0.16, 3, 9), s * 0.08, 0.2, 0), LEGS[i], who.dress ? who.skin : who.low));
    list.push(part(put(new SphereGeometry(1, 12, 8).scale(0.066, 0.048, 0.1), s * 0.082, 0.046, 0.032), LEGS[i], '#f3ead9'));
    list.push(part(put(new CapsuleGeometry(0.044, 0.17, 3, 8), s * 0.184, 0.475, 0, 0, 0, s * 0.14), ARMS[i], who.top));
    list.push(part(put(new SphereGeometry(0.047, 10, 8), s * 0.203, 0.345, 0.005), ARMS[i], who.skin));
    list.push(part(put(new SphereGeometry(0.036, 8, 6), s * 0.188, HEAD - 0.012, -0.005), TOP, who.skin));
  });
  list.push(part(put(new SphereGeometry(0.19, fine ? 24 : 16, fine ? 18 : 12).scale(1, 1.03, 0.97), 0, HEAD, 0), TOP, who.skin, 1));
  list.push(part(put(new SphereGeometry(0.022, 8, 6), 0, HEAD - 0.018, 0.186), TOP, who.skin));
  if (who.beard) list.push(part(shell((v) => (v.y < -0.2 && v.z > -0.25 ? 0.204 : 0.15), fine, 0), TOP, who.tone));
  return weld(list.concat(hair(who, fine)));
}

const FOLK_V = (GLSL) => `${GLSL} attribute float limb; attribute vec4 tint; uniform vec4 gait; uniform vec3 nod; varying vec3 vN; varying vec3 vW; varying vec3 vO; varying vec4 vT;
  mat3 aboutX(float a){ float c = cos(a); float s = sin(a); return mat3(1., 0., 0., 0., c, s, 0., -s, c); }
  mat3 aboutZ(float a){ float c = cos(a); float s = sin(a); return mat3(c, s, 0., -s, c, 0., 0., 0., 1.); }
  mat3 aboutY(float a){ float c = cos(a); float s = sin(a); return mat3(c, 0., -s, 0., 1., 0., s, 0., c); }
  void main(){ vec3 p = position; vec3 n = normal; vO = position - vec3(0., ${HEAD.toFixed(2)}, 0.); vT = tint;
    float side = (limb == 1. || limb == 3.) ? -1. : 1.; float f = sin(gait.x + (side < 0. ? 0. : 3.14159)); float g = cos(gait.x + (side < 0. ? 0. : 3.14159));
    if (limb > 4.5) { vec3 at = vec3(0., .67, 0.); mat3 m = aboutY(nod.x) * aboutX(nod.y); p = m * (p - at) + at; n = m * n; }
    else if (limb > 2.5) { vec3 at = vec3(side * .165, .6, 0.); float up = max(gait.z, side > 0. ? gait.w : 0.); mat3 m = aboutZ(side * up * (2.5 + .22 * sin(time * 11. + side))) * aboutX(f * .62 * gait.y * (1. - up)); p = m * (p - at) + at; n = m * n; }
    else if (limb > .5) { vec3 at = vec3(side * .08, .3, 0.); mat3 m = aboutX(-f * .66 * gait.y); p = m * (p - at) + at; n = m * n; p.y += max(0., g) * .055 * gait.y; }
    vec4 w = modelMatrix * vec4(p, 1.); vW = w.xyz; vN = mat3(modelMatrix) * n; gl_Position = projectionMatrix * viewMatrix * w; }`;
const FOLK_F = (GLSL) => `${GLSL} uniform vec3 nod; uniform vec3 tone; uniform float door; varying vec3 vN; varying vec3 vW; varying vec3 vO; varying vec4 vT;
  void main(){ if (vW.x > room.x + .02) discard; vec3 n = normalize(vN); vec3 v = normalize(eye - vW); vec3 skin = vT.rgb;
    // The hairline is painted on, so it is a clean edge at any size
    if (vT.a > .5) { float line = mix(-.105, .118, smoothstep(-.10, .13, vO.z)); skin = mix(skin, tone, smoothstep(line - .008, line + .008, vO.y)); }
    if (vT.a > .5 && vO.z > 0.) {
      vec2 e = vec2(abs(vO.x) - .07, vO.y - .008); float blink = mix(1., .12, nod.z); float eyes = smoothstep(1.15, .85, length(e / vec2(.023, .034 * blink)));
      float brow = smoothstep(.010, .005, abs(vO.y - .068 + e.x * e.x * 9.)) * smoothstep(.036, .030, abs(e.x)); vec2 m = vO.xy - vec2(0., -.038); float smile = smoothstep(.009, .005, abs(length(m) - .056)) * smoothstep(-.012, -.026, m.y);
      skin = mix(skin, skin * vec3(1.35, .82, .72), .55 * smoothstep(.045, .0, length(vec2(abs(vO.x) - .115, vO.y + .052)))); skin = mix(skin, vec3(.012, .007, .005), max(eyes, max(brow * .8, smile * .85)));
      skin += vec3(.75) * smoothstep(.010, .005, length(vec2(abs(vO.x) - .063, vO.y - .020))) * (1. - nod.z);
    }
    // The room's own light from above, the light by the door, and whatever is on the screen
    vec3 key = normalize(vec3(.35, .9, .55)); float wrap = max(0., (dot(n, key) + .45) / 1.45); float rim = pow(1. - max(dot(n, v), 0.), 2.6);
    vec3 film = seen(vec2(clamp(vW.x, -1.5, 1.5), -.45), 2.); vec3 l = normalize(vec3(-vW.x * .3, .1, 0.) - vec3(0., vW.y, vW.z)); float toward = max(dot(n, l), 0.);
    vec3 c = skin * house * vec3(1., .80, .58) * (.30 + 1.75 * wrap); float by = exp(-max(0., room.x - vW.x) * 1.5) * door; c += skin * vec3(1., .72, .40) * by * (.35 + 2.2 * max(n.x, 0.));
    c += film * glow * (rim * (.25 + max(n.y, 0.)) * .8 + toward * .16) + skin * film * glow * (toward * 2.6 + .35); c += GOLD * bulbs * rim * (.10 + .25 * max(n.y, 0.));
    gl_FragColor = vec4(.82 * (1. - exp(-c * 1.75)), 1.);
    #include <colorspace_fragment>
  }`;
const SHADE_V = 'varying vec2 vP; void main(){ vP = position.xz * 2.; gl_Position = projectionMatrix * viewMatrix * instanceMatrix * vec4(position, 1.); }';
const SHADE_F = 'precision highp float; varying vec2 vP; void main(){ float d = dot(vP, vP); gl_FragColor = vec4(0., 0., 0., .62 * exp(-d * 3.2) * smoothstep(1., .6, d)); }';

/**
 * @param {{ layer: any, mat: any, u: any, phone: boolean, GLSL: string, FAR: number }} room
 */
export function audience({ layer, mat, u, phone, GLSL, FAR }) {
  const MOST = phone ? 5 : 9;
  const folk = [];
  const list = CAST.slice();
  const V = FOLK_V(GLSL);
  const F = FOLK_F(GLSL);
  for (let i = 0; i < MOST; i += 1) {
    const who = list[i];
    const own = { gait: { value: [0, 0, 0, 0] }, nod: { value: new Vector3() }, tone: { value: new Color(who.hair === 'cap' ? UNDER : who.tone) } };
    const body = layer(new Mesh(person(who, !phone), mat(V, F, { depthTest: true, depthWrite: true, transparent: true }, own)), 4);
    body.visible = false;
    folk.push({ who, body, gait: own.gait.value, nod: own.nod.value, x: 0, z: 0, y: 0, yaw: 0, s: 0, long: 1, way: [], on: false, sat: 0, step: 0, wave: 0, lookX: 0, lookY: 0, lookT: 0, blink: i, delay: 0, shown: false });
  }
  const shade = layer(new InstancedMesh(new PlaneGeometry(1, 1).rotateX(-Math.PI / 2), mat(SHADE_V, SHADE_F), MOST), 2);
  const M = new Matrix4();
  let size = 0.5;
  let clock = 0;
  let pull = 1;
  let door = 0;
  let used = 0;

  const set = {
    folk,
    /** Everyone who has not been shown to a seat yet, and everyone who has sat down. */
    done: () => folk.every((g) => !g.on || g.sat >= 1),
    get used() { return used; },
    /** Out the door again, for when the curtains close. */
    clear() { clock = 0; pull = 1; folk.forEach((g) => { g.s = 0; g.sat = 0; g.shown = false; g.step = 0; g.wave = 0; }); },
    seat() { folk.forEach((g) => { g.s = g.long; g.sat = 1; g.shown = true; }); clock = 99; },

    /**
     * Who sits where, and the way there.
     * rows: { z, top, xs } from the front row back. gap: where on the page the aisle is, next to Flare. floor: how low the floor is.
     */
    plan({ rows, gap, floor, by, view, wall }) {
      const on = rows.filter((r) => r.xs.length);
      const enter = clamp(by - 0.36, 0.5, 1.6);
      const front = Math.min(enter, ...on.map((r) => r.z - 0.38));
      // Nobody's head goes up into the picture
      const lid = (z) => (-1.035 * (FAR - z)) / FAR;
      size = clamp((floor + lid(front)) / 1.08, 0.38, 0.62);
      const pick = [];
      const few = on.reduce((n, r) => n + r.xs.length, 0) < MOST * 1.5;
      on.forEach((r, i) => r.xs.forEach((x, j) => { if (few || [1, 1, 0, 1, 0][(j + i * 2) % 5]) pick.push({ r, x, i }); }));
      while (pick.length > MOST) pick.splice(Math.floor(pick.length * 0.62) % pick.length, 1);
      // The far seat in a row first, so nobody has to climb over anybody, and the rows take turns.
      const lines = on.map((r) => pick.filter((p) => p.r === r).sort((a, b) => a.x - b.x));
      const line = [];
      while (lines.some((l) => l.length)) for (const i of [1, 2, 0]) if (lines[i] && lines[i].length) line.push(lines[i].shift());
      used = line.length;
      const k = (z) => 1 - z / FAR;
      let at = 0.1;
      folk.forEach((g, i) => {
        const to = line[i];
        g.on = !!to;
        if (!to) { g.body.visible = false; return; }
        const h = size * g.who.tall;
        g.h = h;
        const walk = to.r.z - 0.38;
        const top = (z, over) => Math.min(to.r.top + over * h, lid(z) - 0.005) - h * (g.who.hair === 'bun' || g.who.hair === 'puffs' || g.who.hair === 'wrap' ? 1.13 : 1.07);
        const turnX = gap * k(enter + 0.05);
        const from = Math.min(wall + 0.12, (view.right + 0.32) * k(enter));
        const inX = Math.max(to.x + 0.05, gap * k(walk));
        g.way = [[from, enter, -floor], [Math.max(turnX, inX), enter + 0.03, -floor], [inX, walk, Math.max(-floor, mix(-floor, top(walk, 0.5), 0.6))], [inX - 0.22, walk, Math.max(-floor, top(walk, 0.5))], [to.x, walk, Math.max(-floor, top(walk, 0.5))]];
        if (to.x > inX - 0.24) g.way.splice(3, 1);
        g.seat = { x: to.x, z: to.r.z - 0.13, y: top(to.r.z - 0.13, 0.36), top: to.r.top, k: k(to.r.z) };
        g.cuts = [0];
        for (let n = 1; n < g.way.length; n += 1) g.cuts.push(g.cuts[n - 1] + Math.hypot(g.way[n][0] - g.way[n - 1][0], g.way[n][1] - g.way[n - 1][1]));
        const was = g.long;
        g.long = g.cuts[g.cuts.length - 1];
        g.s = g.sat > 0 ? g.long : (g.s / was) * g.long;
        g.delay = at;
        at += i % 2 ? 1.05 : 0.62;
      });
    },

    /** Out in the open: whoever is next to Flare right now and has not been told where to sit. */
    next() {
      const g = folk.find((p) => p.on && !p.shown && p.s > p.cuts[1] * 0.42);
      if (g) g.shown = true;
      return g;
    },

    /**
     * open: whether people are coming in. hurry: the film has started. party: it is over, and it was good.
     */
    tick(dt, now, { open, hurry, party, ushX }) {
      if (open) clock += dt * (hurry ? 2 : 1);
      pull += ((hurry ? 2.1 : 1) - pull) * (1 - Math.exp(-dt * 3));
      const coming = open && folk.some((g) => g.on && g.s < g.cuts[1]);
      door += ((coming ? 1 : 0) - door) * (1 - Math.exp(-dt * (coming ? 7 : 2.4)));
      u.door.value = door;
      folk.forEach((g, i) => {
        const here = g.on && (g.sat > 0 || clock > g.delay);
        g.body.visible = here;
        let dark = 0;
        if (here) {
          const speed = PACE * size * 2 * (0.94 + 0.05 * (i % 3)) * pull;
          let walking = 0;
          if (g.s < g.long) {
            // Slows down for the last bit
            const v = speed * clamp((g.long - g.s) / 0.12, 0.35, 1);
            g.s = Math.min(g.long, g.s + v * dt);
            g.step += (v * dt * TAU) / (CYCLE * g.h);
            walking = 1;
          } else g.sat = Math.min(1, g.sat + dt * 2.4);
          let n = 1;
          while (n < g.cuts.length - 1 && g.s > g.cuts[n]) n += 1;
          const a = g.way[n - 1];
          const b = g.way[n];
          const t = clamp((g.s - g.cuts[n - 1]) / Math.max(1e-4, g.cuts[n] - g.cuts[n - 1]));
          const sit = g.sat * g.sat * (3 - 2 * g.sat);
          g.x = mix(mix(a[0], b[0], t), g.seat.x, sit);
          g.z = mix(mix(a[1], b[1], t), g.seat.z, sit);
          // Down into the seat, with a bit of a bounce
          g.y = mix(mix(a[2], b[2], t), g.seat.y, sit) + (g.sat > 0 && g.sat < 1 ? Math.sin(g.sat * Math.PI) * 0.03 : 0);
          const want = g.sat > 0 ? Math.PI : Math.atan2(b[0] - a[0], b[1] - a[1]);
          let d = want - g.yaw;
          d = Math.atan2(Math.sin(d), Math.cos(d));
          g.yaw += d * (1 - Math.exp(-dt * (g.sat > 0 ? 7 : 9)));
          if (g.s < 0.02) g.yaw = want;
          g.gait[0] = g.step % TAU;
          g.gait[1] += (walking - g.gait[1]) * (1 - Math.exp(-dt * 12));
          // A wave to the usher on the way past
          const near = g.sat === 0 && Math.abs(g.x - ushX) < 0.55 && n < 3;
          g.wave += ((near && i % 2 === 0 ? 1 : 0) - g.wave) * (1 - Math.exp(-dt * 8));
          g.gait[3] = g.wave;
          const joy = party ? 0.5 + 0.5 * Math.sin(now * 3.1 + i * 1.9) : 0;
          g.gait[2] += ((party ? 0.75 + 0.25 * joy : 0) - g.gait[2]) * (1 - Math.exp(-dt * 6));
          // Heads: at Flare while he is showing the way, at a neighbor now and then, mostly at the screen
          g.lookT -= dt;
          if (g.lookT < 0) { const chat = g.sat >= 1 && Math.random() < (hurry ? 0.12 : 0.42); g.lookX = chat ? (Math.random() < 0.5 ? -1 : 1) * (0.5 + Math.random() * 0.45) : (Math.random() - 0.5) * 0.24; g.lookY = (Math.random() - 0.6) * 0.16; g.lookT = chat ? 0.9 + Math.random() * 1.3 : 1.4 + Math.random() * 3; }
          let to = g.lookX;
          if (near) { const f = Math.atan2(ushX - g.x, 0.4) - g.yaw; to = clamp(Math.atan2(Math.sin(f), Math.cos(f)), -1, 1); }
          g.nod.x += (to - g.nod.x) * (1 - Math.exp(-dt * 7));
          g.nod.y += (g.lookY + (g.sat >= 1 ? Math.sin(now * 1.7 + i * 2.1) * 0.03 : 0) - g.nod.y) * (1 - Math.exp(-dt * 7));
          g.blink -= dt;
          if (g.blink < -0.13) g.blink = 1.8 + Math.random() * 3;
          g.nod.z = g.blink < 0 ? 1 : 0;
          const hop = party ? Math.abs(Math.sin(now * 4.4 + i * 1.3)) * 0.1 * g.h : 0;
          const bob = Math.abs(Math.cos(g.step)) * 0.03 * g.gait[1] * g.h;
          g.body.position.set(g.x, g.y + hop + bob, g.z);
          g.body.rotation.set(0, g.yaw, Math.sin(g.step) * 0.045 * g.gait[1] + (g.sat >= 1 ? Math.sin(now * 0.6 + i * 1.7) * 0.02 : 0));
          g.body.scale.setScalar(g.h);
          dark = n < 3 && g.sat === 0 ? g.h * 0.62 : 0;
        }
        M.makeScale(Math.max(dark, 1e-4), 1, Math.max(dark, 1e-4) * 0.8).setPosition(g.x, -u.room.value.z + 0.004, g.z);
        shade.setMatrixAt(i, M);
      });
      shade.instanceMatrix.needsUpdate = true;
    },
  };
  return set;
}
