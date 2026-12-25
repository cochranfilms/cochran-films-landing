/**
 * The screening room. A small private theater built around the film on the page. The film is a YouTube player: it keeps its
 * controls and its sound, and this only hears whether it is playing and how far along it is (cf:film, from js/cf.js). The
 * light in the room comes from real frames of that film, kept in one tiny strip.
 * The camera sits in the back row, and its lens is set so the room's screen lands exactly on the video's edges.
 */
import { AdditiveBlending, BufferAttribute, BufferGeometry, CanvasTexture, InstancedMesh, LinearFilter, LinearMipmapLinearFilter, Matrix4, Mesh, PerspectiveCamera, PlaneGeometry, Points, Scene, ShaderMaterial, SRGBColorSpace, Vector3 } from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

/* One unit is half the height of the screen. */
const FAR = 6.5;
const HALF = 16 / 9;
/** The strip of frames: how many, how big, and how far into the film each one starts. */
const FW = 64;
const FH = 36;
const STARTS = [0, 0.1, 0.375, 0.625];
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));

const GLSL = `precision highp float; uniform sampler2D show; uniform float house; uniform float beam; uniform float glow; uniform float time; uniform vec3 lamp;
  vec3 seen(vec2 at, float lod){ return textureLod(show, clamp(at / vec2(${(HALF * 2).toFixed(5)}, 2.) + .5, .03, .97), lod).rgb; }
  uniform float words; // how high the words start: light stays low enough behind them to read
  vec3 held(vec3 c, float y, float most, float calm){ float cap = mix(most, calm, smoothstep(words - .34, words + .30, y)); float l = max(max(c.r, c.g), max(c.b, 1e-4)); return c * (cap * (1. - exp(-l / cap)) / l); }
  float grain(vec2 p){ return fract(52.9829189 * fract(dot(p, vec2(.06711056, .00583715)))); }`;

/** The walls, the ceiling, the floor, and every bit of light on them. */
const ROOM = `${GLSL} varying vec2 vQ; uniform vec3 box; // side, ceiling, floor
  const vec3 WARM = vec3(1., .56, .19);
  void main(){
    vec2 q = vQ; float ks = box.x / max(abs(q.x), 1e-3); float kc = q.y > 0. ? box.y / q.y : 9.; float kf = q.y < 0. ? box.z / -q.y : 9.; float k = min(1., min(ks, min(kc, kf)));
    vec3 p = vec3(q * k, ${FAR.toFixed(1)} * (1. - k)); vec3 n; vec3 skin; vec3 c = vec3(0.); float soft = fwidth(p.z);
    if (k == 1.) n = vec3(0., 0., 1.); else if (k == ks) n = vec3(-sign(q.x), 0., 0.); else if (k == kc) n = vec3(0., -1., 0.); else n = vec3(0., 1., 0.);
    float corner = exp(-(box.x - abs(p.x)) * 9.) * step(k, .999) + exp(-(box.y - p.y) * 9.);
    if (n.x != 0.) {
      // Padded panels, with a dark gap between them
      float w = .62; float x = mod(p.z + .1, w) / w; float gap = smoothstep(.0, .03 + soft, x) * smoothstep(1., .97 - soft, x); float puff = (x - .5) * 2.;
      skin = vec3(.135, .083, .05) * mix(.25, 1., gap); n = normalize(vec3(n.x, 0., puff * puff * puff * .5));
      float pools = 0.; for (int i = 0; i < 3; i++) { float dz = p.z - (.55 + float(i) * 1.86); float dy = p.y - .28; float wide = .035 + .34 * abs(dy); pools += exp(-dz * dz / (wide * wide)) * exp(-abs(dy) * 1.55) * smoothstep(.0, .07, abs(dy)); c += WARM * house * 1.5 * smoothstep(.07, .055, abs(dy)) * smoothstep(.032, .024, abs(dz)); }
      c += skin * WARM * house * (pools * 2.9 + .13 + .7 * exp(-(box.y - p.y) * 4.));
    } else if (n.y < 0.) { skin = vec3(.06, .043, .03); c += skin * WARM * house * (2.6 * exp(-(box.x - abs(p.x)) * 3.4) + .16); }
    else if (n.y > 0.) { skin = vec3(.05, .024, .016); c += skin * WARM * house * .5; }
    else { skin = vec3(.075, .048, .032); float d = length(max(abs(p.xy) - vec2(${HALF.toFixed(4)}, 1.), 0.)); c += skin * WARM * house * (.5 + 1.3 * exp(-(box.y - p.y) * 4.)); c *= .35 + .65 * smoothstep(0., .3, d);
      vec2 e = clamp(p.xy, -vec2(${HALF.toFixed(4)}, 1.), vec2(${HALF.toFixed(4)}, 1.)); c += seen(e * .94, 1.) * (.55 * exp(-d * 9.) + .16 * exp(-d * 2.4)) * glow; }
    // What the film throws back into the room
    if (k < 1.) { vec3 s = vec3(clamp(p.x, -1.2, 1.2) * .8, clamp(p.y, -.7, .7), 0.); vec3 l = s - p; float d2 = dot(l, l); l /= sqrt(d2); float facing = max(dot(n, l), 0.) * max(-l.z, 0.); c += skin * seen(vec2(clamp(p.x, -1.2, 1.2), s.y), 2.2) * facing / (d2 + .35) * 15. * glow; c += skin * seen(vec2(0.), 4.) * .5 * glow; }
    c *= 1. - .45 * clamp(corner, 0., 1.) * (1. - house * .6);
    gl_FragColor = vec4(held(c * 1.2, vQ.y, .30, .055), 1.);
    #include <colorspace_fragment>
    gl_FragColor.rgb += (grain(gl_FragCoord.xy) - .5) / 160.;
  }`;

/** The light on its way to the screen: the picture itself, spread out through the air. */
const BEAM = `${GLSL} varying vec2 vQ;
  float haze(vec3 p){ p += vec3(time * .05, -time * .016, time * .03); return .5 + .5 * sin(p.x * 2.1 + sin(p.z * 1.7 + p.y * 2.6) * 1.3) * sin(p.y * 2.7 - p.z * 1.3 + sin(p.x * 1.9)); }
  void main(){ vec3 c = vec3(0.); float j = grain(gl_FragCoord.xy); const float N = 16.;
    for (float i = 0.; i < N; i++) { float z = (i + j) / N * lamp.z * .96; vec2 p = vQ * (1. - z / ${FAR.toFixed(1)}); float t = 1. - z / lamp.z; vec2 at = (p - lamp.xy) / t + lamp.xy; vec2 e = abs(at) / vec2(${HALF.toFixed(4)}, 1.); float edge = .07 + .12 * (1. - t); float in1 = smoothstep(1. + edge, 1. - edge, max(e.x, e.y)); if (in1 <= 0.) continue;
      c += seen(at, .6) * in1 * (.35 + .9 * haze(vec3(p, z))) / (.24 + t * t * 1.5); }
    c *= beam * .115 / N * 6.; c = mix(vec3(dot(c, vec3(.3, .5, .2))), c, 1.25) * vec3(1.04, 1., .94);
    gl_FragColor = vec4(held(max(c, 0.), vQ.y, .13, .042), 1.);
    #include <colorspace_fragment>
    gl_FragColor.rgb += (j - .5) / 200.; gl_FragColor.a = 0.;
  }`;

const DUST_V = `${GLSL} attribute vec4 seed; uniform float px; varying vec4 vC;
  void main(){ float s = seed.w; vec3 p = position; vec3 a = vec3(time * (.012 + s * .02), -time * (.008 + s * .014), time * .01 * (s - .5)); p = vec3((fract(p.xy + a.xy * .5 + vec2(sin(time * .23 + s * 40.), cos(time * .19 + s * 61.)) * .012) * 2. - 1.) * vec2(${HALF.toFixed(3)}, 1.), fract(p.z + a.z));
    float z = p.z * lamp.z * .8; float t = 1. - z / lamp.z; vec2 w = (p.xy - lamp.xy) * t + lamp.xy; vec4 v = viewMatrix * vec4(w, z, 1.); gl_Position = projectionMatrix * v;
    float edge = smoothstep(1., .9, abs(p.x) / ${HALF.toFixed(3)}) * smoothstep(1., .9, abs(p.y)); float blink = .45 + .55 * sin(time * (.5 + s * 1.3) + s * 90.); vC = vec4(seen(p.xy, 1.) * 1.5 + .04, edge * blink * blink * beam); float near = z / ${FAR.toFixed(1)}; gl_PointSize = px * (1. + s * 1.3 + near * near * 5.); vC.a /= 1. + near * near * 9.; }`;
const DUST_F = 'precision highp float; varying vec4 vC; void main(){ float d = length(gl_PointCoord - .5) * 2.; float a = smoothstep(1., .1, d) * vC.a; gl_FragColor = vec4(vC.rgb * a, 1.);\n#include <colorspace_fragment>\ngl_FragColor.a = 0.; }';

/** Seat backs, from behind: near black, with the film catching their top edges. */
const SEAT_V = 'varying vec3 vN; varying vec3 vW; varying vec3 vO; void main(){ vec4 w = instanceMatrix * vec4(position, 1.); vO = position; vW = w.xyz; vN = normalize(mat3(instanceMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * w; }';
const SEAT_F = `${GLSL} varying vec3 vN; varying vec3 vW; varying vec3 vO;
  void main(){ vec3 n = normalize(vN); vec3 v = normalize(vec3(0., 0., ${FAR.toFixed(1)}) - vW); float up = max(n.y, 0.); float rim = pow(1. - max(dot(n, v), 0.), 2.4);
    vec3 skin = vec3(.013, .0085, .0062); float low = smoothstep(-.42, .3, vO.y); vec3 film = seen(vec2(clamp(vW.x, -1.5, 1.5), -.45), 2.); vec3 l = normalize(vec3(-vW.x * .3, .1, 0.) - vec3(0., vW.y, vW.z)); float toward = max(dot(n, l), 0.);
    float seam = smoothstep(.0, .008, abs(abs(vO.x) - .165)) * .35 + .65;
    vec3 c = skin * seam * house * vec3(1., .62, .30) * (.35 + 2.4 * up + 1.1 * abs(n.x) + .9 * low);
    c += film * (rim * (.35 + up) * .50 + toward * .26 + up * .10) * glow / (1. + vW.z * .16); c += vec3(1., .56, .19) * house * rim * up * .16; c += skin * film * .8 * low * glow; c *= mix(.25, 1., low);
    gl_FragColor = vec4(.5 * (1. - exp(-c * 2.6)), 1.);
    #include <colorspace_fragment>
    gl_FragColor.rgb += (grain(gl_FragCoord.xy) - .5) / 160.;
  }`;

export default async function room({ el, canvas, phone, wake }) {
  const film = el.querySelector('.cx-film');
  /* What is on the screen, 16 dots by 9 */
  const eye = document.createElement('canvas');
  eye.width = 16;
  eye.height = 9;
  const pen = eye.getContext('2d');
  pen.fillStyle = '#000';
  pen.fillRect(0, 0, 16, 9);
  const show = new CanvasTexture(eye);
  show.colorSpace = SRGBColorSpace;
  show.minFilter = LinearMipmapLinearFilter;
  show.magFilter = LinearFilter;
  show.generateMipmaps = true;
  const strip = new Image();
  strip.src = '/assets/video/reel-light.webp';
  await strip.decode().catch(() => {});
  /* Each cut is a new part of a new frame, and the camera inside it drifts a little, the way the film itself does. */
  const cut = { n: 0, x: 0, y: 0, w: FW, vx: 0, till: 0 };
  let along = 0; // how far into the film, 0 to 1
  const look = (how) => {
    const w = cut.w;
    const h = (w * 9) / 16;
    try { pen.globalAlpha = how; pen.drawImage(strip, cut.n * FW + clamp(cut.x, 0, FW - w), clamp(cut.y, 0, FH - h), w, h, 0, 0, 16, 9); show.needsUpdate = true; } catch { /* the room keeps its last colors */ }
  };
  const next2 = (t) => {
    cut.n = STARTS.filter((s) => along >= s).length - 1;
    cut.w = 30 + Math.random() * 30;
    cut.x = Math.random() * (FW - cut.w);
    cut.y = Math.random() * (FH - (cut.w * 9) / 16);
    cut.vx = (Math.random() - 0.5) * 5;
    cut.till = t + 1.4 + Math.random() * 2.6;
  };
  look(1);

  const scene = new Scene();
  const camera = new PerspectiveCamera(40, 1, 0.1, 30);
  camera.position.set(0, 0, FAR);
  const u = { show: { value: show }, house: { value: 1 }, beam: { value: 0 }, glow: { value: 0.3 }, time: { value: 0 }, lamp: { value: new Vector3(0.55, 1.75, 5.1) }, box: { value: new Vector3(2.04, 1.3, 1.42) }, px: { value: 2 }, words: { value: 1.2 } };
  const mat = (vertexShader, fragmentShader, more) => new ShaderMaterial({ uniforms: u, vertexShader, fragmentShader, toneMapped: false, ...more });
  const flat = 'varying vec2 vQ; void main(){ vQ = (modelMatrix * vec4(position, 1.)).xy; gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(position, 1.); }';
  const walls = new Mesh(new PlaneGeometry(1, 1), mat(flat, ROOM, { depthWrite: false, depthTest: false }));
  const light = new Mesh(walls.geometry, mat(flat, BEAM, { depthWrite: false, depthTest: false, transparent: true, blending: AdditiveBlending, premultipliedAlpha: true }));
  walls.renderOrder = 0;
  light.renderOrder = 3;

  const back = new RoundedBoxGeometry(0.47, 0.8, 0.13, phone ? 4 : 6, 0.062);
  { // Shoulders: narrower at the top, and a little curve to hold you
    const p = back.attributes.position;
    for (let i = 0; i < p.count; i += 1) { const y = p.getY(i); const x = p.getX(i); const t = clamp((y + 0.05) / 0.45); p.setX(i, x * (1 - 0.15 * t * t)); p.setY(i, y - x * x * 0.55 * t); p.setZ(i, p.getZ(i) + x * x * 0.5 - 0.05 * t * t); }
    back.computeVertexNormals();
  }
  const SEATS = 27;
  const seats = new InstancedMesh(back, mat(SEAT_V, SEAT_F), SEATS);
  seats.frustumCulled = false;
  seats.renderOrder = 1;

  const count = phone ? 70 : 150;
  const at = new Float32Array(count * 3);
  const seed = new Float32Array(count * 4);
  let r = 7;
  const next = () => { r = (r * 16807) % 2147483647; return r / 2147483647; };
  for (let i = 0; i < count; i += 1) { at.set([next(), next(), next()], i * 3); seed.set([0, 0, 0, next()], i * 4); }
  const motes = new BufferGeometry();
  motes.setAttribute('position', new BufferAttribute(at, 3));
  motes.setAttribute('seed', new BufferAttribute(seed, 4));
  const dust = new Points(motes, mat(DUST_V, DUST_F, { depthTest: false, depthWrite: false, transparent: true, blending: AdditiveBlending, premultipliedAlpha: true }));
  dust.frustumCulled = false;
  dust.renderOrder = 4;
  scene.add(walls, seats, light, dust);

  /* The film says what the room does. */
  let house = 1;
  let houseV = 0;
  let struck = 0; // how long the projector has been on
  let lastLook = 0;
  let ended = false;
  let on = false;
  const heard = (e) => {
    const { state, at: now, of } = e.detail;
    if (of > 0) along = clamp(now / of);
    if (state === 'playing') { ended = false; if (!on) struck = 0; on = true; } else if (state === 'ended') { on = false; ended = true; } else if (state === 'paused') on = false;
    wake();
  };
  el.addEventListener('cf:film', heard);
  el.prepend(canvas);
  let begun = false;

  return {
    scene, camera, cap: 1.5, textures: [show], watch: el,
    size(w, h, dpr) {
      const c = canvas.getBoundingClientRect();
      const s = film.getBoundingClientRect();
      const unit = s.height / 2;
      const left = -(s.left - c.left + s.width / 2) / unit;
      const top = (s.top - c.top + s.height / 2) / unit;
      const right = left + w / unit;
      const bottom = top - h / unit;
      const n = 0.1 / FAR;
      camera.projectionMatrix.makePerspective(left * n, right * n, top * n, bottom * n, 0.1, 30);
      camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
      walls.position.set((left + right) / 2, (top + bottom) / 2, 0);
      walls.scale.set(right - left, top - bottom, 1);
      light.position.copy(walls.position);
      light.scale.copy(walls.scale);
      const words = el.querySelector('.cx-top');
      u.words.value = top - (words.lastElementChild.getBoundingClientRect().bottom - c.top) / unit;
      // The ceiling meets the back wall above the words, so all of them sit together on the wall over the screen.
      const over = top - (words.getBoundingClientRect().top - c.top) / unit;
      u.box.value.y = Math.max(1.3, over + Math.max(0.1, (top - over) * 0.42));
      u.px.value = Math.max(1.4, dpr * 1.5);
      // Three rows, each one a step up from the one in front, filling the space under the screen
      const room = -bottom - 1;
      const m = new Matrix4();
      let i = 0;
      [[1.3, 0.2], [2.35, 0.36], [3.25, 0.64]].forEach(([z, share], row) => {
        const k = 1 - z / FAR;
        const topAt = -(1 + Math.max(0.12, room * share)) * k;
        const gap = 0.53;
        for (let j = 0; j < 9; j += 1) { m.makeTranslation((j - 4 + (row % 2 ? 0.5 : 0)) * gap, topAt - 0.4, z); seats.setMatrixAt(i, m); i += 1; }
      });
      seats.instanceMatrix.needsUpdate = true;
    },
    tick(dt, now) {
      if (on) begun = true;
      // Lights down over about a second and a half, the way a real dimmer does it
      const goal = on ? 0.03 : ended || !begun ? 1 : 0.5;
      const was = house;
      houseV += ((goal - house) * 9 - houseV * 5.4) * dt;
      house = clamp(house + houseV * dt, 0, 1.06);
      struck += dt;
      if (on && now - lastLook > 0.066) { if (now > cut.till) next2(now); cut.x += cut.vx * Math.min(0.2, now - lastLook); lastLook = now; look(0.6); }
      // The lamp catches: two soft tries, then it holds
      const s = struck;
      const strike = on ? (s < 0.12 ? 0 : s < 0.3 ? 0.5 * (1 - (s - 0.12) / 0.18) : s < 0.5 ? 0.12 : clamp(0.12 + (s - 0.5) / 0.9)) * (0.985 + 0.015 * Math.sin(now * 47)) : begun && !ended ? 0.34 : 0;
      const b = u.beam.value + (strike - u.beam.value) * (1 - Math.exp(-dt * (on ? 26 : 5)));
      const g = u.glow.value + ((on ? 0.25 + 0.75 * strike : begun && !ended ? 0.6 : 0.3) - u.glow.value) * (1 - Math.exp(-dt * (on ? 16 : 4)));
      const moved = Math.abs(house - was) > 0.0002 || Math.abs(b - u.beam.value) > 0.0004 || Math.abs(g - u.glow.value) > 0.0004;
      u.house.value = house;
      u.beam.value = b;
      u.glow.value = g;
      u.time.value += dt;
      light.visible = dust.visible = b > 0.002;
      return on || moved;
    },
    /** The heaviest it gets: the beam on, with everything it lights. */
    peak() { u.beam.value = 1; light.visible = true; dust.visible = true; },
    off() { el.removeEventListener('cf:film', heard); },
    uniforms: u,
  };
}
