/**
 * First light. One warm beam finds a dark cinema lens. Scrolling swings the light across the glass and it flares the way
 * a real lens does: nine sided ghosts on one line through the center, because there are nine blades, and eighteen points
 * on the star, because an odd number of blades makes two for each. At the end the light lands in the middle, every ghost
 * slides into it, nine blades of light fan open, and Flare is asleep in that exact spot. Then he wakes up.
 */
import { AmbientLight, CustomBlending, DirectionalLight, DoubleSide, Group, LatheGeometry, Mesh, MeshStandardMaterial, OneFactor, OneMinusSrcColorFactor, PerspectiveCamera, PlaneGeometry, PointLight, Scene, ShaderMaterial, Vector2 } from 'three';
import { clamp, contact, Mark, mix, smooth, tape } from './mark.js';

/* The middle of his mane, in his units. The glass, the ghosts and the blades are all centered on it. */
const C = [-0.1, 3.06];
const GRAIN = 'float grain(vec2 p){ return fract(52.9829189 * fract(dot(p, vec2(.06711056, .00583715)))); }';
/* Light on light: it adds up like the real thing and never burns out to a flat white patch. */
const screen = { transparent: true, depthWrite: false, depthTest: false, toneMapped: false, blending: CustomBlending, blendSrc: OneFactor, blendDst: OneMinusSrcColorFactor, blendSrcAlpha: OneFactor, blendDstAlpha: OneFactor };

/** The dark room, the beam, and the dust in it. */
const AIR = `precision highp float; varying vec2 vP; uniform vec2 lamp; uniform vec2 from; uniform float beam; uniform float wash; uniform float time; ${GRAIN}
  float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float noise(vec2 p){ vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hash(i), hash(i + vec2(1., 0.)), f.x), mix(hash(i + vec2(0., 1.)), hash(i + 1.), f.x), f.y); }
  void main(){ vec3 c = vec3(.0017, .0013, .0009);
    vec2 mid = vec2(${C[0]}, ${C[1]}); vec2 way = mid - from; float len = length(way); way /= len; vec2 q = vP - from; float s = dot(q, way); float a = abs(dot(q, vec2(-way.y, way.x)));
    float wide = .05 + s * .215; float edge = 1. - smoothstep(wide * .72, wide * 1.06, a); float t = s / len;
    float haze = .62 + .55 * noise(vP * vec2(1.1, 1.5) + vec2(time * .09, -time * .05)) * noise(vP * 2.7 - vec2(time * .06, time * .04)) * 2.;
    float in1 = edge * smoothstep(.0, .9, s) * (1. - smoothstep(len * .96, len * 1.12, s));
    c += vec3(1., .66, .27) * in1 * haze * beam * (.34 / (1. + s * s * .12) + .030) * (.82 + .18 * cos(a / wide * 3.));
    // Dust: a few layers of specks, only where the light is
    for (int k = 0; k < 3; k++) { float z = 2.6 + float(k) * 1.7; vec2 g = vP * z + vec2(time * (.10 + .05 * float(k)), -time * .07 + float(k) * 7.); vec2 id = floor(g); vec2 f = fract(g) - .5; float h = hash(id + float(k) * 31.); vec2 o = vec2(hash(id + 3.1), hash(id + 7.7)) - .5; float d = length(f - o * .7); float on = step(.72, h);
      c += vec3(1., .78, .45) * on * smoothstep(.055, .0, d) * max(0., .4 + .6 * sin(time * (.6 + h) + h * 40.)) * in1 * beam * 1.1; }
    // What the lamp itself does to the air around it
    float r = length(vP - lamp); c += vec3(1., .55, .18) * wash * (.030 / (1. + r * r * .55) + .0045 / (1. + r * .5));
    gl_FragColor = vec4(c, 1.);
    #include <colorspace_fragment>
    gl_FragColor.rgb += (grain(gl_FragCoord.xy) - .5) / 90.; }`;

/** The front glass. Each surface inside throws back its own small picture of the lamp, colored by its coating. */
const GLASS = `precision highp float; varying vec2 vP; uniform vec2 lamp; uniform float power; uniform float open; uniform float dim;
  float nona(vec2 p, float r, float turn){ float s = 6.2831853 / 9.; float a = mod(atan(p.y, p.x) + turn, s) - s * .5; return length(p) * cos(a) - r * cos(s * .5); }
  void main(){ float r = length(vP); if (r > 1.92) discard; vec2 l = lamp; float far = length(l); vec3 c = vec3(0.);
    // Bent light: the closer to the rim, the more the glass shows of what is beside it
    float rim = smoothstep(1.1, 1.92, r); vec2 n = vP / 1.92; float side = dot(normalize(l + 1e-4), normalize(vP + 1e-4));
    c += mix(vec3(.30, .10, .62), vec3(1., .55, .16), smoothstep(-.5, .9, side)) * pow(rim, 2.2) * (.05 + .55 * pow(max(side, 0.), 3.));
    // Five surfaces, some curved out and some curved in, so some reflections follow the lamp and some run from it
    float near = 1. / (1. + far * far * .035);
    ${(/** @type {[number, number, string, number][]} */ ([[0.34, 0.2, '1., .80, .50', 1.5], [0.2, 0.34, '.58, .30, 1.', 0.75], [-0.16, 0.24, '1., .50, .16', 0.95], [-0.3, 0.42, '.42, .20, .95', 0.6], [0.09, 0.56, '.92, .32, .42', 0.28]])).map(([k, w, tint, p]) => `{ vec2 q = vP - l * ${k.toFixed(2)}; float d = length(q) / ${w.toFixed(2)}; c += vec3(${tint}) * ${p.toFixed(2)} * (exp(-d * d * 2.4) * .55 + .5 * smoothstep(1.02, .86, d) * smoothstep(.2, 1., d)) * near; }`).join('\n    ')}
    // Coatings: a slow roll from amber to violet across the front
    float roll = .5 + .5 * sin(dot(n, normalize(l + 1e-4)) * 3.2 + r * 1.7); c += mix(vec3(.30, .11, .60), vec3(.85, .42, .10), roll) * (.018 + .05 * near) * (1. - rim * .4);
    // The opening deep inside, nine sided, catching the light on the far edge of each blade
    float d = nona(vP - l * .03, .30 + .5 * open, .35); c += vec3(1., .62, .22) * exp(-abs(d) * 26.) * .34 * (.35 + .65 * max(0., dot(normalize(vP + 1e-4), -normalize(l + 1e-4)))) * near;
    c *= smoothstep(1.92, 1.86, r) * power * dim; gl_FragColor = vec4(1. - exp(-c * 1.35), 1.);
    #include <colorspace_fragment>
  }`;

/* Where each ghost sits on the line (0 is the center of the glass, 1 is as far past it as the lamp is before it), its
   size, its coating, how strong, and how hollow. */
/** @type {[number, number, string, number, number][]} */
const GHOSTS = [
  [-0.62, 0.13, '1., .74, .36', 0.55, 0], [-0.36, 0.3, '.56, .28, 1.', 0.26, 0.35], [-0.14, 0.09, '1., .86, .62', 0.7, 0],
  [0.2, 0.2, '1., .55, .16', 0.4, 0.2], [0.42, 0.5, '.50, .24, 1.', 0.24, 0.55], [0.6, 0.15, '1., .70, .30', 0.62, 0],
  [0.84, 0.74, '1., .48, .14', 0.17, 0.7], [1.08, 0.27, '.72, .34, 1.', 0.42, 0.25], [1.36, 1.05, '.60, .26, .95', 0.13, 0.85], [1.62, 0.4, '1., .60, .20', 0.3, 0.45],
];

/** Everything the light does on its way through, drawn over the picture. */
const FLARE = `precision highp float; varying vec2 vP; uniform vec2 lamp; uniform float power; uniform float line; uniform float join; uniform float fan; uniform float after; uniform float turn; uniform float time; ${GRAIN}
  const vec2 MID = vec2(${C[0]}, ${C[1]});
  float nona(vec2 p, float r, float t){ float s = 6.2831853 / 9.; float a = mod(atan(p.y, p.x) + t, s) - s * .5; return length(p) * cos(a) - r * cos(s * .5); }
  float ghost(vec2 p, float r, float hollow){ float d = nona(p, r, turn); float body = smoothstep(.012 + r * .05, -.012, d); float rim = exp(-abs(d + r * .04) * (9. / r)); return body * mix(1., .28 + .72 * smoothstep(-r, 0., d), hollow) + rim * .55 * step(d, r * .12); }
  void main(){ vec3 c = vec3(0.); vec2 away = MID - lamp; vec2 q = vP - lamp; float r = length(q); float a = atan(q.y, q.x);
    // The lamp: a small hot core and its glow
    c += vec3(1., .90, .72) * (.030 / (r * r + .006)) * power; c += vec3(1., .55, .17) * (.085 / (r * r + .16) + .009 / (r + .5)) * power;
    // Nine blades make eighteen points
    float k = pow(abs(cos(a * 9. + turn * 9.)), 90.); float k2 = pow(abs(cos(a * 9. + turn * 9.)), 14.); float uneven = .62 + .38 * sin(a * 5. + 1.7) * sin(a * 2. - .6);
    c += vec3(1., .84, .58) * k * uneven * exp(-r * 1.25) * smoothstep(.02, .16, r) * 1.25 * power; c += vec3(1., .60, .24) * k2 * exp(-r * 2.6) * .32 * power;
    // The streak a cinema lens pulls sideways
    float sy = abs(q.y); c += vec3(1., .56, .18) * exp(-sy * 24.) * exp(-abs(q.x) * .30) * .62 * power * (1. - join * .5); c += vec3(1., .84, .6) * exp(-sy * 95.) * exp(-abs(q.x) * .55) * .8 * power * (1. - join * .5);
    // The ghosts. Red bends least and blue bends most, so each one is three, a hair apart.
    ${GHOSTS.map(([at, size, tint, p, hollow]) => `{ vec2 o = MID + away * ${at.toFixed(2)}; vec3 g = vec3(ghost(vP - o, ${size.toFixed(2)} * .985, ${hollow.toFixed(2)}), ghost(vP - o, ${size.toFixed(2)}, ${hollow.toFixed(2)}), ghost(vP - o, ${size.toFixed(2)} * 1.02, ${hollow.toFixed(2)})); c += g * vec3(${tint}) * ${p.toFixed(2)} * line; }`).join('\n    ')}
    // A faint broken rainbow around the middle
    float h = length(vP - MID - away * .25); float ring = exp(-pow((h - 2.45) * 5., 2.)); c += ring * (.5 + .5 * cos(vec3(0., 2.1, 4.2) + (h - 2.45) * 9.)) * vec3(1., .7, .6) * .10 * line * smoothstep(-.4, 1., dot(normalize(vP - MID), normalize(away + 1e-4)));
    // Nine blades of light, folded in the middle, fan open into his mane
    if (fan > 0.) { vec2 m = vP - MID; float R = length(m); float lit = 0.;
      for (int i = 0; i < 9; i++) { float n = float(i); float o = clamp(fan * 1.55 - n * .058, 0., 1.); o = o * o * (3. - 2. * o); float reach = 2.03 * (.12 + .88 * o);
        // One edge curls from the ring out to the tip, the rounded end runs from this tip to the next blade
        float bend = (R / 2.03 - .5) * .95; float root = n * .6981317 + 1.0 - (1. - o) * 2.4 + bend; float at = atan(m.y, m.x); float da = mod(at - root + 3.14159265, 6.2831853) - 3.14159265;
        float inside = smoothstep(reach + .03, reach - .03, R) * smoothstep(.98 * o, 1.04 * o + .02, R);
        lit += exp(-abs(da) * R * 21.) * inside * 1.15 + exp(-abs(da) * R * 4.5) * inside * .16 * smoothstep(.02, -.02, da);
        float tip = clamp(da / .6981317, 0., 1.); float bulge = reach + .10 * o * sin(tip * 3.14159) ; float arc = smoothstep(-.05, .03, da) * smoothstep(.78, .69, da); lit += exp(-abs(R - bulge) * 24.) * arc * 1.05 + exp(-max(bulge - R, 0.) * 3.2) * arc * smoothstep(.015, -.015, R - bulge) * .20; }
      float ringd = abs(R - 1.02 * fan); lit += exp(-ringd * 16.) * .5 * smoothstep(.3, 1., fan);
      c += mix(vec3(1., .72, .32), vec3(1., .52, .12), smoothstep(.4, 2., R)) * lit * smoothstep(0., .2, fan) * after; c += vec3(1., .55, .18) * exp(-R * 1.1) * .35 * fan * after; }
    c = 1. - exp(-c); gl_FragColor = vec4(c, 1.);
    #include <colorspace_fragment>
    gl_FragColor.rgb = max(gl_FragColor.rgb + (grain(gl_FragCoord.xy + 7.) - .5) / 130., 0.); }`;

/** The stage floor, only as bright as the pool of light on it. */
const FLOOR = `precision highp float; varying vec3 vW; uniform float pool; uniform float time; ${GRAIN}
  float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float noise(vec2 p){ vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hash(i), hash(i + vec2(1., 0.)), f.x), mix(hash(i + vec2(0., 1.)), hash(i + 1.), f.x), f.y); }
  void main(){ vec2 p = vW.xz; float r = length((p - vec2(.05, .1)) / vec2(3.9, 4.6)); float lit = smoothstep(1.08, .80, r) * (.75 + .25 * smoothstep(1., 0., r)); float spill = exp(-r * r * .55) * .16;
    float board = smoothstep(.0, .05, abs(fract(p.x / 1.7 + .32) - .5) * 1.7 * .5 - .005); float wear = .72 + .38 * noise(p * vec2(1.4, .5)) + .14 * (noise(p * vec2(22., 2.)) - .5);
    vec3 c = vec3(.40, .245, .115) * (lit * .95 + spill) * wear * mix(.45, 1., board) * pool; gl_FragColor = vec4(1. - exp(-c * 1.5), 1.);
    #include <colorspace_fragment>
    gl_FragColor.rgb += (grain(gl_FragCoord.xy + 3.) - .5) / 110.; gl_FragColor.a = clamp(max(gl_FragColor.r, gl_FragColor.g) * 3.4, 0., 1.); }`;

const flat = 'varying vec2 vP; void main(){ vP = (modelMatrix * vec4(position, 1.)).xy; gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(position, 1.); }';
const local = 'varying vec2 vP; void main(){ vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }';

export default async function firstlight({ el, canvas, phone, env, wake, breath }) {
  const stick = el.querySelector('.fl-first__stick');
  const host = el.querySelector('.cx-cue');
  const beats = [...el.querySelectorAll('.fl-beat')];
  const drag = el.querySelector('.fl-drag');
  const hand = drag.querySelector('input');
  const scene = new Scene();
  const camera = new PerspectiveCamera(19, 1, 1, 60);
  const mark = new Mark({ el, canvas, camera, far: 60 });

  const lamp = { value: new Vector2(-6, 6) };
  const time = { value: 0 };
  const air = new Mesh(new PlaneGeometry(1, 1), new ShaderMaterial({ uniforms: { lamp, time, from: { value: new Vector2(-7, 7.4) }, beam: { value: 0 }, wash: { value: 0 } }, vertexShader: flat, fragmentShader: AIR, depthTest: false, depthWrite: false, toneMapped: false }));
  air.renderOrder = -10;
  scene.add(air);

  await breath();
  /* The lens. Turned metal, so every ring is one curve spun around: ribs to grip, a wide front lip, and the black steps
     inside that keep stray light out. */
  const lens = new Group();
  lens.position.set(C[0], C[1], -1.4);
  const spun = (pts, more) => { const m = new Mesh(new LatheGeometry(pts.map(([r, z]) => new Vector2(r, z)), phone ? 96 : 160), new MeshStandardMaterial({ color: 0x3a352e, metalness: 1, roughness: 0.3, envMap: env, envMapIntensity: 0.55, side: DoubleSide, transparent: true, ...more })); m.rotation.x = Math.PI / 2; m.userData.env = m.material.envMapIntensity; lens.add(m); return m; };
  const ribs = [];
  for (let i = 0; i < 15; i += 1) { const z = -2.6 + i * 0.13; ribs.push([2.5, z], [2.58, z + 0.02], [2.58, z + 0.075], [2.5, z + 0.095]); }
  const barrel = [
    spun([[2.38, -4.2], [2.38, -2.75], [2.5, -2.68], ...ribs, [2.44, -0.6], [2.44, -0.34], [2.52, -0.28], [2.72, -0.12], [2.78, 0.0], [2.78, 0.2], [2.74, 0.26], [2.6, 0.27], [2.55, 0.23], [2.5, 0.05]]),
    spun([[2.5, 0.05], [2.36, 0.02], [2.36, -0.12], [2.22, -0.14], [2.22, -0.28], [2.08, -0.3], [2.08, -0.42], [1.96, -0.44], [1.93, -0.5], [1.9, -0.62]], { roughness: 0.55, metalness: 0.7, color: 0x1c1916, envMapIntensity: 0.3 }),
    spun([[1.9, -0.62], [1.7, -1.5], [1.58, -1.52], [1.5, -2.2], [1.1, -2.24], [0.94, -2.9], [0.2, -2.92]], { roughness: 0.75, metalness: 0.3, color: 0x0d0b09, envMapIntensity: 0.08 }),
  ];
  await breath();
  // The gold line around the front, the same gold as everything we make
  const gold = spun([[2.6, 0.272], [2.655, 0.274], [2.66, 0.268]], { color: 0xffb200, metalness: 0.6, roughness: 0.3 });
  const glass = new Mesh(new PlaneGeometry(4, 4), new ShaderMaterial({ ...screen, depthTest: true, uniforms: { lamp: { value: new Vector2() }, power: { value: 1 }, open: { value: 0 }, dim: { value: 1 } }, vertexShader: local, fragmentShader: GLASS }));
  glass.position.z = -0.35;
  glass.renderOrder = 4;
  lens.add(glass);
  scene.add(lens);
  const sun = new PointLight(0xffc27a, 0, 0, 1.6);
  const edge = new DirectionalLight(0x9d86ff, 0.16);
  edge.position.set(7, 4, -0.5);
  scene.add(sun, edge, new AmbientLight(0xffd9a8, 0.02));

  const floor = new Mesh(new PlaneGeometry(40, 26), new ShaderMaterial({ transparent: true, depthWrite: false, toneMapped: false, uniforms: { pool: { value: 0 }, time }, vertexShader: 'varying vec3 vW; void main(){ vW = (modelMatrix * vec4(position, 1.)).xyz; gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.); }', fragmentShader: FLOOR }));
  floor.rotation.x = -Math.PI / 2;
  floor.position.z = -2;
  floor.renderOrder = 5;
  const spot = tape('#ffd9a0');
  spot.children.forEach((/** @type {any} */ m) => { m.material.transparent = true; m.renderOrder = 6; });
  const under = contact({ power: 0.95 });
  under.renderOrder = 7;
  scene.add(floor, spot, under);

  const uf = { lamp, time, power: { value: 0 }, line: { value: 0 }, join: { value: 0 }, fan: { value: 0 }, after: { value: 1 }, turn: { value: 0 } };
  const flare = new Mesh(air.geometry, new ShaderMaterial({ ...screen, uniforms: uf, vertexShader: flat, fragmentShader: FLARE }));
  flare.position.z = 0.4;
  flare.renderOrder = 10;
  scene.add(flare);

  stick.querySelector('.fl-first__stage').prepend(canvas);
  drag.hidden = false;

  await breath();
  /* The visitor's hand on the light: the slider, or the glass itself. It drifts back when they let go. */
  let pull = 0;
  let want = 0;
  let held = false;
  const slide = () => { want = Number(hand.value) / 100; wake(); };
  hand.addEventListener('input', slide);
  let grab = null;
  const down = (e) => { if (e.button || e.target.closest('.fl-first__words')) return; grab = { x: e.clientX, y: e.clientY, was: want, on: e.pointerType === 'mouse' }; };
  const move = (e) => {
    if (!grab) return;
    const dx = e.clientX - grab.x;
    // On a phone a drag down the page is a scroll. Only a clear sideways move takes the light.
    if (!grab.on) { if (Math.abs(dx) < 10) return; grab.on = true; grab.x = e.clientX; return; }
    held = true;
    want = clamp(grab.was + (dx / Math.max(320, canvas.clientWidth)) * 2.4, -1, 1);
    hand.value = String(Math.round(want * 100));
    wake();
  };
  const up = () => { grab = null; held = false; };
  stick.addEventListener('pointerdown', down);
  addEventListener('pointermove', move, { passive: true });
  addEventListener('pointerup', up);
  addEventListener('pointercancel', up);

  let far = 1;
  let at = -1;
  let speed = 0;
  let wide = false;
  let awake = null;
  const small = { value: 1 };

  function beat(p) {
    const n = p < 0.2 ? 0 : p < 0.43 ? 1 : p < 0.63 ? 2 : 3;
    beats.forEach((b, i) => b.classList.toggle('is-now', i === n));
  }

  function pose(p, now) {
    // The path of the lamp: in from high on the left, down across the glass, and home to the middle
    const v = mark.view;
    const reach = Math.min(1, (v.right - v.left) / 13);
    const home = smooth(0.58, 0.76, p);
    const x0 = Math.max(v.left + 0.5, -6.6);
    const top = Math.min(v.top - 0.7, 7.2);
    const s = clamp(smooth(0.02, 0.56, p) * 0.82 + pull * 0.42 * (1 - home), -0.1, 1.15);
    let x = mix(x0, 2.5 * reach + 0.3, s) + Math.sin(now * 0.31) * 0.06;
    let y = mix(top, C[1] + 1.15, Math.sin(clamp(s) * 1.45)) + 1.1 * Math.sin(clamp(s) * Math.PI) * reach + Math.sin(now * 0.43) * 0.05;
    x = mix(x, C[0], home);
    y = mix(y, C[1], home);
    lamp.value.set(x, y);
    const near = 1 - smooth(1.2, 6.2, Math.hypot(x - C[0], y - C[1]) / small.value);
    const on = smooth(-0.02, 0.05, p);
    const gone = smooth(0.78, 0.88, p);
    const fan = smooth(0.7, 0.86, p);
    air.material.uniforms.from.value.set(x, y);
    air.material.uniforms.beam.value = (0.35 + 0.65 * on) * (1 - 0.9 * smooth(0.2, 0.46, p)) * (1 - gone);
    air.material.uniforms.wash.value = (0.4 + 0.6 * near) * (1 - 0.6 * gone);
    uf.power.value = mix(0.22, 1, near) * (1 - 0.35 * home) * (1 - gone);
    uf.line.value = near * near * (1 - 0.25 * home) * (1 - smooth(0.74, 0.82, p));
    uf.join.value = home;
    uf.fan.value = fan;
    uf.after.value = 1 - 0.97 * smooth(0.86, 0.95, p);
    uf.turn.value = 0.35 + p * 0.5;
    // The lens swings to face us as the light comes round, then sinks back into the dark
    lens.rotation.y = -0.62 * (1 - smooth(0, 0.46, p)) + pull * 0.05;
    lens.rotation.x = 0.13 * (1 - smooth(0, 0.46, p));
    const there = 1 - smooth(0.68, 0.82, p);
    lens.visible = there > 0.002;
    barrel.concat(gold).forEach((m) => { m.material.opacity = there; });
    sun.position.set(x, y, 2.4);
    sun.intensity = (60 + 40 * near) * there;
    edge.intensity = 1.5 * there * (1 - 0.6 * near);
    barrel.concat(gold).forEach((m) => { m.material.envMapIntensity = m.userData.env * (0.5 + 0.5 * near); });
    const g = glass.material.uniforms;
    g.lamp.value.set(x - C[0], y - C[1]);
    g.dim.value = there * (0.35 + 0.65 * near);
    g.open.value = smooth(0.2, 0.6, p);
    floor.material.uniforms.pool.value = smooth(0.74, 0.92, p);
    spot.children.forEach((/** @type {any} */ m) => { m.material.opacity = smooth(0.76, 0.9, p); });
    const lampOn = smooth(0.74, 0.92, p);
    spot.children.forEach((/** @type {any} */ m) => { m.material.emissive.set(0xffb860); m.material.emissiveIntensity = 0.8 * lampOn; });
    const shown = smooth(0.8, 0.875, p);
    host.style.opacity = shown.toFixed(3);
    // Once he is standing there, the light is his.
    drag.classList.toggle('is-done', p > 0.8);
    under.material.uniforms.power.value = 0.95 * shown;
  }

  return {
    scene, camera, cap: phone ? 1.4 : 1.5, exposure: 1.1, watch: stick,
    size(w, h) {
      mark.size();
      const { left, right, top, bottom } = mark.view;
      wide = w > 900;
      small.value = wide ? 1 : 0.72;
      for (const m of [air, flare]) { m.position.set((left + right) / 2, (top + bottom) / 2, m === air ? 0 : 0.4); m.scale.set((right - left) * 1.1, (top - bottom) * 1.1, 1); }
      far = Math.max(1, el.getBoundingClientRect().height - h);
      at = -1;
    },
    tick(dt, now) {
      const goal = clamp(-el.getBoundingClientRect().top / far);
      if (at < 0) { at = goal; speed = 0; }
      const steps = Math.max(1, Math.round(dt / 0.008));
      for (let i = 0; i < steps && dt > 0; i += 1) { const h = dt / steps; speed += ((goal - at) * 150 - speed * 24) * h; speed = clamp(speed, -1.15, 1.15); at += speed * h; }
      pull += (want - pull) * (1 - Math.exp(-dt * 9));
      if (!held && !hand.matches(':active, :focus-visible') && Math.abs(want) > 0.004) { want *= Math.exp(-dt * 0.35); hand.value = String(Math.round(want * 100)); }
      time.value += dt;
      const p = clamp(at);
      beat(p);
      pose(p, now);
      under.material.uniforms.up.value = mark.hold();
      // Asleep until the blades have opened. Then he hears you.
      const s = mark.stage;
      if (s) {
        const up2 = p > (awake ? 0.84 : 0.9);
        if (up2 !== awake) { awake = up2; s.pose(up2 ? 'wave' : 'sleep'); if (up2) s.hop(0.7); }
      }
      return true;
    },
    off() {
      hand.removeEventListener('input', slide);
      stick.removeEventListener('pointerdown', down);
      removeEventListener('pointermove', move);
      removeEventListener('pointerup', up);
      removeEventListener('pointercancel', up);
      drag.hidden = true;
      beats.forEach((b) => b.classList.remove('is-now'));
      host.style.opacity = '';
      mark.off();
      if (host.cueStage) host.cueStage.pose('wave');
    },
  };
}
