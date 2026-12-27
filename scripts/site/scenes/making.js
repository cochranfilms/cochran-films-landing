/**
 * How Flare was made. A pencil draws him on a big sheet of paper, the drawing turns to clay on a turntable, and the clay turns
 * into him. All three are the real Flare, moving the way he is moving right now: the drawing is made from his own picture, the
 * clay is his own shape with nothing on it, and at the end the page shows him as he is. Nothing about him is changed or copied.
 */
import { CanvasTexture, Color, ConeGeometry, CylinderGeometry, DirectionalLight, Group, HalfFloatType, HemisphereLight, InstancedMesh, Mesh, MeshStandardMaterial, PerspectiveCamera, PlaneGeometry, Scene, ShaderMaterial, SRGBColorSpace, Vector2, Vector4, WebGLRenderTarget } from 'three';
import { put } from './kit.js';
import { Mark, clamp, smooth } from './mark.js';

const TAU = Math.PI * 2;

const NOISE = `float h(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
  float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h(i), h(i + vec2(1., 0.)), f.x), mix(h(i + vec2(0., 1.)), h(i + 1.), f.x), f.y); }`;
const PAPER = `float grains(vec2 q){ return n(q * 1.1) * .55 + n(q * .47) * .45; }
  vec3 paper(vec2 q, float grain){ float fibre = n(q * .06) * .5 + n(q * .013) * .5; return vec3(.952, .921, .866) * (.965 + .05 * fibre + .025 * grain); }
  float stroke(float d, float w){ return smoothstep(w, w * .25, abs(d)); }
  // Light blue lines, to get the sizes right
  float plans(vec2 v){ float p = stroke(length(v - vec2(0., 3.22)) - 1.66, .017) + stroke(length(v - vec2(.05, 3.2)) - 1.71, .011) * .6; p += stroke(v.x, .013) * step(-.4, v.y) * step(v.y, 5.7);
    for (int i = 0; i < 6; i++) p += stroke(v.y - float(i) * 1.02 + .02, .011) * step(abs(v.x), 2.5) * .8;
    return clamp(p + stroke(abs(v.x) - 2.5, .011) * step(-.05, v.y) * step(v.y, 5.1) * .7, 0., 1.); }`;
/**
 * The paper and the pencil on it. It looks at his picture from twenty places for every dot, so it is drawn on a sheet of its
 * own, a quarter at a time, and redrawn about as often as an animator redraws a pencil test.
 */
const SKETCH = `precision highp float; varying vec2 vUv;
  uniform sampler2D drawn; uniform vec4 box; uniform vec2 px, feet; uniform float unit, boil;
  ${NOISE}
  vec4 him(vec2 q){ vec2 u = (q - box.xy) / box.zw; if (u.x < 0. || u.x > 1. || u.y < 0. || u.y > 1.) return vec4(0.); return texture2D(drawn, u); }
  float tone(vec2 q){ vec4 c = him(q); return mix(1., pow(dot(c.rgb, vec3(.3, .59, .11)), .4545), c.a); }
  ${PAPER}
  void main(){
    vec2 q = vUv * px; vec2 w = (q - feet) / unit; float s = unit / 100.; float grain = grains(q / s); vec3 c = paper(q / s, grain); float reach = 2.; vec3 lead = vec3(.16, .14, .13);
    // Nothing is drawn far away from him
    if (abs(w.x) < 4.6 && w.y > -1.2 && w.y < 7.4) {
      vec2 jog = (vec2(n(q * .035 / s + boil * 7.), n(q * .035 / s + 40. + boil * 9.)) - .5) * 3.6 * s;
      reach = length((w - vec2(0., 3.1)) * vec2(1., .92)) / 5.6 + (n(w * 2.1) - .5) * .2;
      c = mix(c, vec3(.36, .56, .78), plans(w + jog / unit) * (.34 + .3 * grain));
      vec2 p = q + jog; float mid = tone(p); float r = 1.25 * s; float a = 0., b = 0.;
      for (int i = 0; i < 8; i++) { float t = float(i) * .785398; vec2 d = vec2(cos(t), sin(t)); a += tone(p + d * r); b += tone(p + d * r * 2.5); }
      a /= 8.; b /= 8.; float line = smoothstep(.012, .085, (b - (a * .6 + mid * .4))) + smoothstep(.05, .22, abs(b - a)) * .5;
      float al = him(p).a; float round = 0.; for (int i = 0; i < 6; i++) { float t = float(i) * 1.0472; round += him(p + vec2(cos(t), sin(t)) * 1.9 * s).a; } round /= 6.; line = max(line, smoothstep(.06, .5, round * (1. - al) * 2.4 + abs(round - al)) );
      float shade = 1. - b; float t1 = q.x * .72 + q.y * .69 + n(q * .03 / s) * 9. * s; float t2 = q.x * .62 - q.y * .78 + n(q * .028 / s) * 8. * s;
      float hatch = smoothstep(.34, .62, shade) * smoothstep(.35, .75, sin(t1 * 1.05 / s) * .5 + .5) * .62 + smoothstep(.6, .85, shade) * smoothstep(.3, .75, sin(t2 * 1.1 / s) * .5 + .5) * .6;
      float mark = clamp(line * 1.02, 0., 1.) * (.62 + .5 * grain) + hatch * al * (.35 + .8 * grain) * .8;
      c = mix(c, lead, clamp(mark, 0., 1.)); c *= 1. - al * .05;
    }
    gl_FragColor = vec4(c, clamp(reach * .5, 0., 1.));
  }`;
/** What the visitor sees: the sketch, the clay or the gold, and the light where one turns into the next. */
const SHEET = `precision highp float; varying vec2 vUv;
  uniform sampler2D page, clay; uniform vec2 px, feet; uniform float unit, one, two, time, draw;
  ${NOISE}
  ${PAPER}
  void main(){
    vec2 q = vUv * px; vec2 w = (q - feet) / unit; float s = unit / 100.;
    float edge = sin(q.x * .013 / s + time * 1.6) * 5. * s + sin(q.x * .031 / s - time * 2.3) * 2.5 * s;
    float y1 = one * (px.y + 60. * s) - 30. * s + edge; float y2 = two * (px.y + 60. * s) - 30. * s + edge; vec3 c = vec3(.952, .921, .866);
    if (one < 1. && q.y > y1) {
      vec4 m = texture2D(page, vUv); c = m.rgb;
      // While the pencil is still going: only as far as it has got, and the blue lines run ahead of it
      if (draw < 1.15) { float grain = grains(q / s); vec3 under = paper(q / s, grain); float lay = smoothstep(draw * 1.9 + .02, draw * 1.9 - .1, abs(w.x) * .22 + abs(w.y - 2.5) * .16); under = mix(under, vec3(.36, .56, .78), plans(w) * lay * (.34 + .3 * grain)); c = mix(under, c, smoothstep(draw + .02, draw - .05, m.a * 2.)); }
    }
    // The clay on its turntable
    else if (two < 1. && one > 0. && q.y > y2 - 2.) {
      vec2 k = (w - vec2(0., 2.5)); vec3 room = mix(vec3(.86, .77, .65), vec3(.66, .56, .455), smoothstep(1.5, 9., length(k * vec2(.8, 1.)))); room *= .985 + .03 * h(floor(q * 1.1 / s));
      vec4 m = texture2D(clay, vUv); c = room * room * (1. - m.a) + m.rgb; c = c / (1. + c * .14); c = pow(clamp(c, 0., 1.), vec3(.4545));
    }
    // The real thing, on gold
    if (two > 0. && q.y <= y2) {
      vec2 k = w - vec2(.1, .1); float floorline = smoothstep(.55, .35, w.y); vec3 gold = mix(vec3(1., .765, .13), vec3(1., .655, 0.), smoothstep(0., 8., length((w - vec2(0., 3.)) * vec2(.8, 1.))));
      gold = mix(gold, gold * vec3(.97, .90, .8), floorline * .55); gold *= 1. - .34 * exp(-dot(k / vec2(1.9, .36), k / vec2(1.9, .36))); c = gold;
    }
    // Where one turns into the next, light
    float g1 = one > 0. && one < 1. ? exp(-abs(q.y - y1) / (9. * s)) + exp(-abs(q.y - y1) / (60. * s)) * .4 : 0.; float g2 = two > 0. && two < 1. ? exp(-abs(q.y - y2) / (9. * s)) + exp(-abs(q.y - y2) / (60. * s)) * .4 : 0.;
    c = mix(c, vec3(1., .96, .84), clamp(g1 + g2, 0., 1.)); gl_FragColor = vec4(c + (h(q + time) - .5) / 200., 1.);
  }`;

export default async function making({ el, canvas, phone, env, breath, renderer }) {

  const stick = el.querySelector('.ch-made__stick');
  const host = /** @type {any} */ (el.querySelector('.cx-cue'));
  const beats = [...el.querySelectorAll('.ch-beat')];
  // Somebody can scroll here before Flare has loaded. Wait for him; the pictures hold the place until then.
  const w = /** @type {any} */ (window);
  for (let i = 0; i < 100 && !w.CFCue; i += 1) await new Promise((go) => { setTimeout(go, 100); });
  const cue = w.CFCue;
  if (cue) await cue.ready();
  if (!cue || !cue.able()) throw new Error('He is a still picture here, so the page tells it in pictures.');
  await cue.ready();
  const rig = cue.make().rig;
  const camera = new PerspectiveCamera(19, 1, 1, 60);
  const mark = new Mark({ el, canvas, camera, far: 60 });

  /* His shape, in clay. Same pieces, same places, same moment. */
  const studio = new Scene(); studio.environment = env; studio.environmentIntensity = 0.32;
  const clay = new MeshStandardMaterial({ color: '#bf9a78', roughness: 0.82 });
  clay.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vOb;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvOb = position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vOb; float hh(vec3 p){ p = fract(p * .3183099 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
      float nn(vec3 x){ vec3 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f); return mix(mix(mix(hh(i), hh(i + vec3(1,0,0)), f.x), mix(hh(i + vec3(0,1,0)), hh(i + vec3(1,1,0)), f.x), f.y), mix(mix(hh(i + vec3(0,0,1)), hh(i + vec3(1,0,1)), f.x), mix(hh(i + vec3(0,1,1)), hh(i + vec3(1,1,1)), f.x), f.y), f.z); }`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      { float e = .03; vec3 o = vOb * 5.; float a = nn(o) + nn(o * 3.1) * .4; vec3 g = vec3(nn(o + vec3(e,0,0)) + nn((o + vec3(e,0,0)) * 3.1) * .4 - a, nn(o + vec3(0,e,0)) + nn((o + vec3(0,e,0)) * 3.1) * .4 - a, nn(o + vec3(0,0,e)) + nn((o + vec3(0,0,e)) * 3.1) * .4 - a) / e; normal = normalize(normal - g * .055); diffuseColor.rgb *= .93 + .1 * a; }`);
  };
  const eyes = new Set(rig.face.eyes.flatMap((e) => { const all = []; [e.look, e.pupil, e.glint, e.glint2].filter(Boolean).forEach((g) => g.traverse((m) => all.push(m))); return all; }));
  const twins = [];
  const body = new Group(); studio.add(body);
  const twin = () => rig.scene.traverse((m) => {
    if (!m.isMesh || m === rig.blob) return;
    const mat = eyes.has(m) ? m.material : clay;
    let k;
    if (m.isInstancedMesh) { if (m.count > 60) return; k = new InstancedMesh(m.geometry, mat, m.count); k.instanceMatrix = m.instanceMatrix; } else k = new Mesh(m.geometry, mat);
    k.matrixAutoUpdate = false; k.frustumCulled = false; k.castShadow = m.castShadow; k.receiveShadow = true; k.renderOrder = m.renderOrder;
    body.add(k); twins.push([k, m]);
  });
  twin(); body.visible = false; // until his pieces know where they go
  await breath();
  const plate = new Mesh(new CylinderGeometry(2.55, 2.62, 0.26, 96), new MeshStandardMaterial({ color: '#4a3c30', roughness: 0.5, metalness: 0.2 })); plate.position.y = -0.14; plate.receiveShadow = true;
  const ticks = new Group(); const tick = new MeshStandardMaterial({ color: '#ffb200', roughness: 0.6 });
  const lines = new InstancedMesh(put(new PlaneGeometry(0.035, 0.26), 0, 0, 0, -Math.PI / 2), tick, 36); const o = new Group();
  for (let i = 0; i < 36; i += 1) { const a = (i / 36) * TAU; o.position.set(Math.sin(a) * 2.34, 0, Math.cos(a) * 2.34); o.rotation.y = a; o.scale.z = i % 3 ? 0.6 : 1; o.updateMatrix(); lines.setMatrixAt(i, o.matrix); }
  ticks.add(lines); ticks.position.y = -0.004;
  const turntable = new Group(); turntable.add(plate, ticks); studio.add(turntable);
  const key = new DirectionalLight('#fff0dc', 3.6); key.castShadow = true; key.shadow.mapSize.set(phone ? 1024 : 2048, phone ? 1024 : 2048); key.shadow.bias = -0.0008; key.shadow.normalBias = 0.03; key.shadow.radius = 3; Object.assign(key.shadow.camera, { left: -3.6, right: 3.6, top: 4.6, bottom: -3.4, near: 2, far: 26 });
  const rim = new DirectionalLight('#ffc98a', 1.5); rim.position.set(6, 5, -7);
  studio.add(key, rim, new HemisphereLight('#ffeeda', '#6b5138', 0.75));

  const target = new WebGLRenderTarget(8, 8, { type: HalfFloatType, samples: 4 });
  const drawn = new CanvasTexture(document.createElement('canvas')); drawn.colorSpace = SRGBColorSpace; drawn.generateMipmaps = false;
  /* Two sheets of paper: the one on show, and the one being drawn on, a strip on every frame */
  const STRIPS = phone ? 5 : 4;
  const papers = [0, 1].map(() => { const t = new WebGLRenderTarget(8, 8, { depthBuffer: false }); t.scissorTest = true; return t; });
  const same = { px: { value: new Vector2(1, 1) }, feet: { value: new Vector2() }, unit: { value: 100 } };
  const u = { ...same, page: { value: papers[0].texture }, clay: { value: target.texture }, one: { value: 0 }, two: { value: 0 }, time: { value: 0 }, draw: { value: 0 } };
  const k = { ...same, drawn: { value: drawn }, box: { value: new Vector4(0, 0, 1, 1) }, boil: { value: 0 } };
  const full = (uniforms, fragmentShader) => { const o = new Mesh(new PlaneGeometry(2, 2), new ShaderMaterial({ uniforms, depthTest: false, depthWrite: false, toneMapped: false, vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }', fragmentShader })); o.frustumCulled = false; o.renderOrder = -10; return o; };
  const scene = new Scene();
  scene.add(full(u, SHEET));
  const easel = new Scene(); easel.add(full(k, SKETCH));

  /* The pencil */
  const pencil = new Group();
  const wood = new Mesh(new CylinderGeometry(0.13, 0.13, 3.0, 6), new MeshStandardMaterial({ color: '#ffb200', roughness: 0.35, flatShading: true })); wood.position.y = 2.0;
  const cone = new Mesh(new ConeGeometry(0.13, 0.42, 20), new MeshStandardMaterial({ color: '#e8c79a', roughness: 0.8 })); cone.rotation.x = Math.PI; cone.position.y = 0.29;
  const point = new Mesh(new ConeGeometry(0.042, 0.14, 12), new MeshStandardMaterial({ color: '#2a2624', roughness: 0.5 })); point.rotation.x = Math.PI; point.position.y = 0.15;
  const band = new Mesh(new CylinderGeometry(0.137, 0.137, 0.26, 20), new MeshStandardMaterial({ color: '#d9d4ca', metalness: 0.9, roughness: 0.3 })); band.position.y = 3.6;
  const rubber = new Mesh(new CylinderGeometry(0.13, 0.12, 0.26, 20), new MeshStandardMaterial({ color: '#f08a7a', roughness: 0.9 })); rubber.position.y = 3.84;
  pencil.add(wood, cone, point, band, rubber); scene.add(pencil); scene.environment = env; scene.environmentIntensity = 0.6;
  const sun = new DirectionalLight('#fff', 2.4); sun.position.set(-5, 8, 9); scene.add(sun, new HemisphereLight('#fff', '#cbb893', 1));

  /* The two pictures drawn off to the side are made ready the way they will be drawn, so neither holds anything up later */
  if (renderer.compileAsync) for (const [what, where] of [[studio, target], [easel, papers[0]]]) { renderer.setRenderTarget(where); const job = renderer.compileAsync(what, camera); renderer.setRenderTarget(null); await Promise.race([job, new Promise((go) => { setTimeout(go, 2500); })]); }
  stick.prepend(canvas);
  let wrapped = null; let undo = null;
  /** Right after he is drawn, his pieces are where this picture of him has them. */
  const follow = () => {
    const s = host.cueStage; if (!s || s === wrapped) return s;
    undo?.(); wrapped = s; const own = s.draw;
    // While only the clay shows, nobody can see the live one. He is still posed for the clay to copy, just not every frame.
    let turn = 0;
    s.draw = (state) => {
      turn += 1;
      if (u.two.value <= 0) { if (u.one.value >= 1 ? turn % 3 : u.one.value <= 0 && !want && s.live) return; }
      own.call(s, state); want = false;
      for (const [o, m] of twins) { o.matrix.copy(m.matrixWorld); o.matrixWorldNeedsUpdate = true; let v = true; for (let q = m; q && q !== rig.scene; q = q.parent) v = v && q.visible; o.visible = v; }
      fresh = true; posed = true;
    };
    undo = () => { delete s.draw; };
    return s;
  };
  let fresh = false; let begun = false; let posed = false;
  let want = true; // the sketch needs a new picture of him
  let strip = -1; // which part of the sheet is next, or -1 when it is finished
  let p = 0; let speed = 0; let set = false; let shown = -1; let began = false; let drew = 0; let frame = 0; let stamp = 0; let act = 0; let cycle = 0; let was = NaN;
  const lamp = [-0.5, 0.6]; const aim = [-0.5, 0.6, 0];
  const over = (e) => { const r = stick.getBoundingClientRect(); aim[0] = clamp(((e.clientX - r.left) / r.width - 0.69) * 3, -1, 1); aim[1] = clamp(0.9 - (e.clientY - r.top) / r.height, -0.2, 1); aim[2] = performance.now(); };
  el.addEventListener('pointermove', over, { passive: true });
  const bg = new Color(0, 0, 0); let blank = true; const room = { h: 1 };
  /** How far down the story the page is. He takes the time each part needs, so a quick thumb never skips one or makes it jump. */
  const read = (dt) => {
    const r = el.getBoundingClientRect(); const goal = clamp(-r.top / Math.max(1, r.height - room.h));
    if (!set) { set = true; p = goal; return r; }
    const n = Math.max(1, Math.round(dt / 0.008));
    for (let i = 0; i < n && dt > 0; i += 1) { const h = dt / n; speed += ((goal - p) * 130 - speed * 23) * h; speed = clamp(speed, -0.62, 0.62); p = clamp(p + speed * h); }
    return r;
  };
  /** Draws one strip of the sheet, or all of it. */
  const pencilIn = (all) => {
    const t = papers[1]; const n = all ? 1 : STRIPS; const at = all ? 0 : strip; const y = Math.floor((t.height * at) / n);
    t.scissor.set(0, y, t.width, Math.ceil((t.height * (at + 1)) / n) - y);
    renderer.setRenderTarget(t); renderer.render(easel, camera); renderer.setRenderTarget(null);
    strip = at + 1;
    if (strip >= n) { strip = -1; papers.reverse(); u.page.value = papers[0].texture; }
  };

  return {
    scene, camera, cap: phone ? 1.5 : 1.35, exposure: 1, watch: stick, textures: [],
    size(w, h, dpr) {
      mark.size(); const W = Math.max(1, Math.round(w * dpr)); const H = Math.max(1, Math.round(h * dpr)); target.setSize(W, H); papers.forEach((t) => { t.setSize(W, H); t.scissorTest = true; }); blank = true;
      u.px.value.set(w, h); const c = canvas.getBoundingClientRect(); const r = host.getBoundingClientRect(); k.box.value.set(r.left - c.left, c.bottom - r.bottom, r.width, r.height); u.unit.value = mark.unit; const [x, y] = mark.spot(mark.at); u.feet.value.set(x, h - y); this.h = h; room.h = h; this.top = r.top - c.top; this.tall = r.height;
    },
    before() {
      const auto = renderer.shadowMap.autoUpdate; renderer.shadowMap.autoUpdate = false;
      if (blank) { blank = false; pencilIn(true); } else if (strip >= 0 && u.one.value < 1) pencilIn(false);
      renderer.shadowMap.autoUpdate = auto;
      if (u.one.value <= 0 || u.two.value >= 1) return;
      const a = renderer.getClearAlpha(); renderer.setRenderTarget(target); renderer.setClearColor(bg, 0); renderer.setScissorTest(false); renderer.clear(); renderer.render(studio, camera); renderer.setRenderTarget(null); renderer.setClearColor(bg, a); renderer.setScissorTest(true);
    },
    peak() { u.one.value = 0.6; u.two.value = 0.2; },
    tick(dt, now) {
      const s = follow(); const r = read(dt);
      // Whatever keeps him from being drawn by himself, the paper and the clay are never left waiting for him
      if (s && !s.live && cue.able() && r.top < innerHeight * 1.2 && r.bottom > 0) { want = true; s.draw(s.step(Math.min(dt, 0.03))); }
      body.visible = posed; const dt0 = !begun; begun = true; // already here when it opened: the drawing they were looking at stays
      u.time.value = now;
      if (!began && r.top < innerHeight * 0.55) { began = true; if (dt0) drew = 1; }
      if (began) drew = Math.min(1, drew + dt / 1.9);
      const draw = Math.max(smooth(0, 1, drew), smooth(0.02, 0.14, p)); u.draw.value = draw * 1.2;
      u.one.value = smooth(0.19, 0.33, p); u.two.value = smooth(0.6, 0.75, p);
      const spin = -TAU * smooth(0.24, 0.6, p);
      body.rotation.y = spin; turntable.rotation.y = spin;
      if (!aim[2] || performance.now() - aim[2] > 6000) { lamp[0] += (Math.sin(now * 0.55) * 0.9 - lamp[0]) * dt * 1.5; lamp[1] += (0.62 + Math.sin(now * 0.4) * 0.2 - lamp[1]) * dt * 1.5; } else { lamp[0] += (aim[0] - lamp[0]) * (1 - Math.exp(-dt * 7)); lamp[1] += (aim[1] - lamp[1]) * (1 - Math.exp(-dt * 7)); }
      key.position.set(lamp[0] * 9, 3.4 + lamp[1] * 7, 8.6 - Math.abs(lamp[0]) * 2.4);
      // The drawing is redrawn a few times a second, the way animators draw on twos
      if (u.one.value < 1) {
        stamp += dt;
        // Another go at the sheet, once the last one is finished and he has a new picture
        if (strip < 0 && stamp > 0.07) { if (fresh || !s) { stamp = 0; fresh = false; strip = 0; frame += 1; if (s && s.live) { if (drawn.image !== s.canvas) { drawn.dispose(); drawn.image = s.canvas; } drawn.needsUpdate = true; } k.boil.value = (frame % 7) * 0.31; } else want = true; }
        else if (strip < 0 && stamp > 0.045) want = true;
      }
      if (s) s.shadow = u.two.value > 0 ? 1 : 0;
      /* The pencil runs along the edge of what is drawn so far */
      const busy = drew > 0.02 && drew < 1 && p < 0.14; pencil.visible = busy || (drew < 1 && p < 0.14);
      if (pencil.visible) { const R = draw * 1.2 * 5.6; const a = now * 7.5; const x = clamp(Math.sin(a) * R * 0.8, -2.3, 2.3); const y = clamp(3.1 + Math.cos(a * 0.73) * R * 0.7, 0.1, 5.4); pencil.position.set(x, y, 0.15); pencil.rotation.set(0.62, 0, -0.62 + Math.sin(a) * 0.08); const go = smooth(0.9, 1, drew); pencil.position.x += go * 9; pencil.position.y += go * 3; }
      /* What the page shows of the real one. Only his picture is cut, never his place on the page: a browser counts an element
         that is cut away completely as off screen, and then he would never be drawn at all. */
      const line = (1 - (u.two.value * (this.h + 60 * (mark.unit / 100)) - 30 * (mark.unit / 100)) / this.h) * this.h;
      const cut = Math.round(line - this.top); if (cut !== was) { was = cut; host.style.setProperty('--cut', u.two.value >= 1 ? 'none' : `inset(${Math.min(this.tall * 1.5, Math.max(-this.tall, cut))}px -40% -40% -40%)`); }
      const beat = p < 0.23 ? 0 : p < 0.61 ? 1 : p < 0.79 ? 2 : 3;
      if (beat !== shown) { shown = beat; beats.forEach((b, i) => b.classList.toggle('is-now', i === beat)); if (s) { if (beat === 3) { act = 0.05; cycle = 0; } else if (s.name !== 'stand') s.pose('stand'); } }
      if (beat === 3 && s && !document.hidden) { act -= dt; if (act < 0) { const move = ['wave', 'snap', 'thumbs', 'clap', 'present', 'cheer'][cycle % 6]; cycle += 1; act = 2.6; if (move === 'snap') { s.pose('stand'); s.snap(); } else if (move === 'clap') { s.pose('slate'); setTimeout(() => s.clap && s.clap(), 700); } else s.pose(move); } }
      return true;
    },
    off() { undo?.(); host.style.removeProperty('--cut'); el.removeEventListener('pointermove', over); target.dispose(); papers.forEach((t) => t.dispose()); const s = host.cueStage; if (s) s.shadow = 1; beats.forEach((b) => b.classList.remove('is-now')); },
    twins, u, rig,
  };
}
