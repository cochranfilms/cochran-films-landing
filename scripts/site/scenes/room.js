/**
 * The screening room. A small movie palace built around the film on the page.
 * Before anyone presses play it is already a show: a follow spot plays on velvet curtains, they part, the bulbs around the
 * screen chase, and the screen runs a few real frames of the film while the projector throws their colors into the room.
 * People come in through the door by the screen, and Flare shows every one of them to a seat (guests.js).
 * The film itself is a YouTube player. It keeps its controls and its sound, and this only hears whether it is playing and
 * how far along it is (cf:film, from js/cf.js). The light in the room comes from real frames of that film.
 *
 * The page is a window into the room. The screen sits exactly on that window, so it never moves off the video, and
 * everything nearer or farther shifts as the visitor's eye does. That is where the depth comes from.
 */
import { AdditiveBlending, BufferAttribute, BufferGeometry, CanvasTexture, HalfFloatType, InstancedBufferAttribute, InstancedMesh, LinearFilter, LinearMipmapLinearFilter, Matrix4, Mesh, OrthographicCamera, PerspectiveCamera, PlaneGeometry, Points, Scene, ShaderMaterial, SRGBColorSpace, Vector2, Vector3, WebGLRenderTarget } from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { box, put, weld } from './kit.js';
import { audience } from './guests.js';

/* One unit is half the height of the screen. */
const FAR = 6.5;
const HALF = 16 / 9;
/** The strip of frames: how big each one is, and how far into the film it starts. */
const FW = 64;
const FH = 36;
const STARTS = [0, 0.1, 0.375, 0.625];
/** What the screen runs before anyone presses play: which frame of the strip, and its full picture. */
/** @type {[number, string][]} */
const TRAILER = [[3, ''], [1, '/assets/video/reel-interview.webp'], [2, '/assets/video/reel-kids.webp']];
const EACH = 3.4;
/* The curtains: how long they take, how far the hem trails behind the top, how far they hang in front of the screen. */
const PARTS = 1.7;
const TRAIL = 0.28;
const HANGS = 0.24;
const ROWS = 13;
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const mix = (a, b, t) => a + (b - a) * t;
const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);

const GLSL = `precision highp float; uniform sampler2D show; uniform float house; uniform float beam; uniform float glow; uniform float bulbs; uniform float time; uniform vec3 lamp; uniform vec3 eye; uniform vec3 room;
  uniform float words; // how high the words start: light stays low enough behind them to read
  const float TAU = 6.2831853; const vec3 WARM = vec3(1., .58, .21); const vec3 GOLD = vec3(1., .50, .07); const vec2 EDGE = vec2(${HALF.toFixed(5)}, 1.);
  vec3 seen(vec2 at, float lod){ return textureLod(show, clamp(at / (EDGE * 2.) + .5, .03, .97), lod).rgb; }
  vec3 held(vec3 c, float y, float most, float calm){ float cap = mix(most, calm, smoothstep(words - .30, words + .02, y)); float l = max(max(c.r, c.g), max(c.b, 1e-4)); return c * (cap * (1. - exp(-l / cap)) / l); }
  float grain(vec2 p){ return fract(52.9829189 * fract(dot(p, vec2(.06711056, .00583715)))); }
  float dice(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  vec2 onPage(vec3 p){ return eye.xy + (p.xy - eye.xy) * (${FAR.toFixed(1)} / (${FAR.toFixed(1)} - p.z)); }
  // Light from the whole screen, landing on something at p that faces n
  vec3 thrown(vec3 p, vec3 n){ vec3 s = vec3(clamp(p.x, -1.2, 1.2) * .8, clamp(p.y, -.7, .7), 0.); vec3 l = s - p; float d2 = dot(l, l); l /= sqrt(d2); return seen(s.xy, 2.2) * max(dot(n, l), 0.) * max(-l.z, 0.) / (d2 + .35); }`;

/** The walls, the ceiling and the floor. */
const SHELL_V = 'varying vec3 vW; varying vec3 vN; void main(){ vN = normal; vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }';
const SHELL_F = `${GLSL} varying vec3 vW; varying vec3 vN; uniform vec2 usher; uniform float door;
  void main(){ vec3 p = vW; vec3 n = vN; vec3 c = vec3(0.); vec3 skin; float y = onPage(p).y;
    if (n.z > .5) {
      vec2 a = abs(p.xy); if (a.x < EDGE.x - .06 && a.y < .94) { gl_FragColor = vec4(0., 0., 0., 1.); return; }
      float d = length(max(a - EDGE, 0.)); float line = mix(.5 + .5 * cos(p.x * TAU / .085), .5, smoothstep(.012, .034, fwidth(p.x)));
      skin = vec3(.034, .013, .010) * (.7 + .5 * line);
      c += skin * WARM * house * (.55 + 1.7 * exp(-(room.y - p.y) * 2.4));
      vec2 e = clamp(p.xy, -EDGE, EDGE); c += seen(e * .94, 1.) * (.62 * exp(-d * 6.) + .20 * exp(-d * 1.9)) * glow * (.8 + .4 * line);
      c += vec3(1., .40, .09) * bulbs * (.17 * exp(-abs(d - .08) * 8.) + .055 * exp(-d * 2.2));
    } else if (abs(n.x) > .5) {
      // Black fluted wood with bars of light set into it. The light runs along them, toward the screen.
      float w = .60; float s = p.z / w - .62; float id = floor(s + .5); float x = (s - id) * w;
      float run = pow(.5 + .5 * sin(time * 1.35 + id * 1.2), 3.); float on = house * (.42 + .75 * run) + .035;
      float top = room.y - .24; float low = -room.z + .44; float tall = smoothstep(top, top - .05, p.y) * smoothstep(low, low + .05, p.y);
      float flute = mix(.5 + .5 * cos(x * TAU / .075), .5, smoothstep(.012, .034, fwidth(p.z)));
      skin = vec3(.034, .023, .017) * (.35 + .9 * flute);
      float far = length(vec2(x, max(0., max(p.y - top, low - p.y))));
      c += skin * WARM * on * (9. * exp(-far * 13.) + 1.3 * exp(-far * 3.4));
      c = mix(c, vec3(1., .70, .33) * 1.25 * on, smoothstep(.028, .016, abs(x)) * tall);
      if (n.x < 0.) { // The door people come in through, with the lobby behind it
        vec2 q = vec2(p.z - .86, p.y + room.z - .46); float in1 = max(abs(q.x) - .34, abs(q.y) - .46); float trim = smoothstep(.05, .035, in1);
        vec3 lobby = mix(vec3(.30, .07, .008), vec3(1.7, .74, .13), smoothstep(-.5, .46, q.y)) * (.5 + .5 * exp(-dot(q - vec2(0., .3), q - vec2(0., .3)) * 9.)); vec3 shut = vec3(.10, .012, .016) * (.4 + house) * (.7 + .3 * smoothstep(.02, .03, abs(q.x)));
        c = mix(c, vec3(.55, .29, .06) * (.15 + .6 * house + .5 * door), trim); c = mix(c, mix(shut, lobby * .42, door), smoothstep(.004, -.004, in1)); c += vec3(1., .62, .28) * door * .20 * exp(-max(in1, 0.) * 5.);
      }
    } else if (n.y < -.5) {
      // A night sky, one pinhole at a time
      vec2 g = p.xz / .16; vec2 cell = floor(g); float r = dice(cell); vec2 o = vec2(dice(cell + 3.), dice(cell + 7.)) * .7 + .15; float d = length(fract(g) - o) * .16;
      float blink = pow(.5 + .5 * sin(time * (.5 + r * 1.7) + r * 40.), 2.); c += vec3(1., .84, .58) * smoothstep(.013, .004, d) * step(.4, r) * (.12 + blink) * (.45 + .55 * house);
      skin = vec3(.03, .022, .017); c += skin * WARM * house * .5;
    } else {
      skin = vec3(.055, .012, .012); float d = length((p.xz - usher) * vec2(1., .8));
      c += skin * WARM * (house * .5 + 9. * exp(-d * d * 7.) * (.3 + .7 * house));
      vec2 spill = p.xz - vec2(room.x, .86); c += skin * vec3(1., .66, .32) * door * 9. * exp(spill.x * 1.5) * exp(-spill.y * spill.y * 3.2 / (1. - spill.x * .8));
      float side = abs(abs(p.x - usher.x) - .33); float z = fract(p.z / .3) - .5; c += GOLD * exp(-side * 60.) * exp(-z * z * 60.) * (.7 + .3 * house);
    }
    if (n.z < .5) c += skin * (thrown(p, n) * 22. + seen(vec2(0.), 4.) * .4) * glow;
    gl_FragColor = vec4(held(c * 1.25, y, .85, .048), 1.);
    #include <colorspace_fragment>
    gl_FragColor.rgb += (grain(gl_FragCoord.xy) - .5) / 160.;
  }`;

/** The gold frame, and the bulbs that run around it. */
const FRAME_F = `${GLSL} varying vec3 vW; varying vec3 vN;
  void main(){ vec2 a = abs(vW.xy) - EDGE; float d = max(a.x, a.y); float lip = smoothstep(.012, .0, abs(d - .012)) + smoothstep(.012, .0, abs(d - .148));
    vec3 c = vec3(.20, .085, .012) * (.06 + .16 * house + .34 * bulbs) * (.5 + .5 * vN.z) + vec3(.8, .43, .09) * lip * (.10 + .22 * house + .30 * bulbs); c += seen(clamp(vW.xy, -EDGE, EDGE), 1.) * .10 * glow * smoothstep(.1, .0, d);
    gl_FragColor = vec4(c, 1.);
    #include <colorspace_fragment>
  }`;
const BULB_V = `${GLSL} attribute vec2 seat; uniform float chase; varying vec2 vP; varying float vB; void main(){ vP = position.xy * 2.; float k = pow(.5 + .5 * cos(TAU * (seat.x / 7. - chase)), 2.4); vB = bulbs * (.20 + 1.0 * k) + .05 * (1. - bulbs); gl_Position = projectionMatrix * viewMatrix * instanceMatrix * vec4(position, 1.); }`;
const BULB_F = `precision highp float; varying vec2 vP; varying float vB; void main(){ float d = length(vP); float core = smoothstep(.30, .20, d); float halo = exp(-d * d * 5.) * smoothstep(1., .7, d); vec3 c = vec3(1., .84, .56) * core * (.16 + 1.25 * vB) + vec3(1., .40, .045) * halo * vB * .62; gl_FragColor = vec4(c, 1.);\n#include <colorspace_fragment>\ngl_FragColor.a = core * .9; }`;

/** Velvet. The folds are drawn from the cloth's own measure, so they bunch up as it is pulled aside. */
const CLOTH_V = `${GLSL} uniform float edge[${ROWS}]; uniform float side; uniform float outer; varying vec2 vC; varying vec3 vW; varying float vWide;
  void main(){ float v = position.y; float i = min(v * ${(ROWS - 1).toFixed(1)}, ${(ROWS - 1.001).toFixed(3)}); int k = int(floor(i)); float e = mix(edge[k], edge[k + 1], fract(i)); vC = vec2(position.x, v); vWide = e + outer; vec3 p = vec3(mix(-outer, e, position.x) * side, mix(-room.z - .05, room.y + .02, v), ${HANGS.toFixed(2)}); vW = p; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.); }`;
const CLOTH_F = `${GLSL} uniform float side; uniform float outer; uniform vec3 follow; uniform float sway; varying vec2 vC; varying vec3 vW; varying float vWide;
  void main(){ float u = vC.x; float v = vC.y; float tight = clamp(1. - vWide / outer, 0., 1.);
    float ph = u * TAU * 10. + .55 * sin(v * 2.4 + u * 11.) + sway * (1. - v) * 1.6 + sin(time * .55 + u * 7.) * .16 * (1. - v * .7);
    float s = sin(ph) + .28 * sin(ph * 2.3 + 1.3); float slope = cos(ph) + .5 * cos(ph * 2.3 + 1.3); float deep = mix(.75, 1.9, tight);
    vec3 n = normalize(vec3(-slope * deep * side, 0., 1.)); float valley = mix(.30, 1., smoothstep(-1.15, .75, s)); float fuzz = pow(1. - n.z, 1.6);
    vec2 page = onPage(vW); vec3 skin = vec3(.30, .006, .016);
    float foot = exp(-(vW.y + room.z) * 1.05); float top = exp(-(room.y - vW.y) * 1.5);
    vec3 lit = vec3(1., .70, .42) * house * (1.05 * foot + .22 * top + .09) * (.25 + .75 * n.z);
    // The follow spot
    float r = length((page - follow.xy) * vec2(1., 1.05)); lit += vec3(1., .86, .66) * follow.z * (smoothstep(.62, .50, r) * .80 + .16 * exp(-r * 1.6)) * (.2 + .8 * n.z);
    // The screen and its bulbs, once there is a gap for them to shine through
    float d = length(max(abs(vW.xy) - EDGE, 0.)); vec3 in1 = normalize(vec3(-sign(vW.x) * 1.2, 0., .55)); float face = max(dot(n, in1), 0.); float gap = smoothstep(.02, .5, tight);
    lit += seen(vec2(sign(vW.x) * 1.5, clamp(vW.y, -.8, .8)), 1.6) * glow * gap * (face * 1.6 + fuzz * .3) / (.25 + d * d * 3.) * .55 + GOLD * bulbs * gap * (face * 1.1 + .1) * exp(-d * 3.4);
    vec3 c = skin * lit * valley + vec3(.55, .05, .06) * lit * fuzz * .22 * valley;
    // Gold braid down the edge
    float braid = smoothstep(.0, .012, u * vWide - (vWide - .045)); float twist = mix(.55 + .45 * sin((vW.y + u * vWide * 1.2) * 190.), .6, smoothstep(.004, .012, fwidth(vW.y))); c = mix(c, vec3(.75, .36, .05) * (lit * 1.2 + .02) * twist, braid);
    gl_FragColor = vec4(held(c * 1.7, page.y, .9, .15), 1.);
    #include <colorspace_fragment>
    gl_FragColor.rgb += (grain(gl_FragCoord.xy) - .5) / 160.;
  }`;

/** The light on its way to the screen: the picture itself, spread out through the air. Drawn small, because haze is soft. */
const FLAT_V = 'varying vec2 vU; void main(){ vU = uv; gl_Position = vec4(position.xy * 2., 0., 1.); }';
const BEAM_F = `${GLSL} varying vec2 vU; uniform vec4 view;
  float haze(vec3 p){ p += vec3(time * .06, -time * .02, time * .035); return .5 + .5 * sin(p.x * 2.1 + sin(p.z * 1.7 + p.y * 2.6) * 1.3) * sin(p.y * 2.7 - p.z * 1.3 + sin(p.x * 1.9)); }
  void main(){ vec2 q = mix(view.xy, view.zw, vU); vec3 c = vec3(0.); float j = grain(gl_FragCoord.xy); const float N = 18.;
    for (float i = 0.; i < N; i++) { float z = (i + j) / N * lamp.z * .96; vec2 p = eye.xy + (q - eye.xy) * (1. - z / ${FAR.toFixed(1)}); float t = 1. - z / lamp.z; vec2 at = (p - lamp.xy) / t + lamp.xy; vec2 e = abs(at) / EDGE; float soft = .07 + .12 * (1. - t); float in1 = smoothstep(1. + soft, 1. - soft, max(e.x, e.y)); if (in1 <= 0.) continue;
      c += seen(at, .6) * in1 * (.35 + .9 * haze(vec3(p, z))) / (.24 + t * t * 1.5); }
    c *= beam * .115 / N * 6.; c = mix(vec3(dot(c, vec3(.3, .5, .2))), c, 1.25) * vec3(1.04, 1., .94); gl_FragColor = vec4(held(max(c, 0.), q.y, .15, .034), 1.); }`;
const LAY_F = 'precision highp float; varying vec2 vU; uniform sampler2D air; void main(){ gl_FragColor = vec4(texture2D(air, vU).rgb, 1.);\n#include <colorspace_fragment>\ngl_FragColor.rgb += (fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))) - .5) / 200.; gl_FragColor.a = 0.; }';

const DUST_V = `${GLSL} attribute vec4 seed; uniform float px; varying vec4 vC;
  void main(){ float s = seed.w; vec3 p = position; vec3 a = vec3(time * (.012 + s * .02), -time * (.008 + s * .014), time * .01 * (s - .5)); p = vec3((fract(p.xy + a.xy * .5 + vec2(sin(time * .23 + s * 40.), cos(time * .19 + s * 61.)) * .012) * 2. - 1.) * EDGE, fract(p.z + a.z));
    float z = p.z * lamp.z * .8; float t = 1. - z / lamp.z; vec2 w = (p.xy - lamp.xy) * t + lamp.xy; vec4 v = viewMatrix * vec4(w, z, 1.); gl_Position = projectionMatrix * v;
    float edge = smoothstep(1., .9, abs(p.x) / EDGE.x) * smoothstep(1., .9, abs(p.y)); float blink = .45 + .55 * sin(time * (.5 + s * 1.3) + s * 90.); vC = vec4(seen(p.xy, 1.) * 1.5 + .06, edge * blink * blink * beam); float near = z / ${FAR.toFixed(1)}; gl_PointSize = px * (1. + s * 1.3 + near * near * 5.); vC.a /= 1. + near * near * 9.; }`;
const DUST_F = 'precision highp float; varying vec4 vC; void main(){ float d = length(gl_PointCoord - .5) * 2.; float a = smoothstep(1., .1, d) * vC.a; gl_FragColor = vec4(vC.rgb * a, 1.);\n#include <colorspace_fragment>\ngl_FragColor.a = 0.; }';

/** Seats, from behind: a velvet roll over a dark shell, gold piping between them, and the film catching the top edge. */
const SEAT_V = 'varying vec3 vN; varying vec3 vW; varying vec3 vO; void main(){ vec4 w = instanceMatrix * vec4(position, 1.); vO = position; vW = w.xyz; vN = normalize(mat3(instanceMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * w; }';
const SEAT_F = `${GLSL} varying vec3 vN; varying vec3 vW; varying vec3 vO;
  void main(){ vec3 n = normalize(vN); vec3 v = normalize(eye - vW); float up = max(n.y, 0.); float rim = pow(1. - max(dot(n, v), 0.), 2.2); float arm = step(.262, abs(vO.x));
    float hem = .13 + .10 * vO.x * vO.x; float roll = smoothstep(hem - .004, hem + .004, vO.y) * (1. - arm); float pipe = smoothstep(.014, .007, abs(vO.y - hem)) * (1. - arm);
    float tuft = smoothstep(.0, .012, abs(fract(vO.x / .094 + .5) - .5) * .094) * .4 + .6;
    vec3 skin = mix(vec3(.010, .0065, .0050), vec3(.130, .004, .009) * tuft, roll); skin = mix(skin, vec3(.022, .010, .006), arm); float near = 1. - .22 * vW.z;
    vec3 film = seen(vec2(clamp(vW.x, -1.5, 1.5), -.45), 2.); vec3 l = normalize(vec3(-vW.x * .3, .1, 0.) - vec3(0., vW.y, vW.z)); float toward = max(dot(n, l), 0.);
    vec3 c = skin * house * near * vec3(1., .70, .42) * (.22 + 3.0 * up * up + .5 * abs(n.x) + .35 * max(n.z, 0.));
    c += film * glow * (rim * (.25 + up) * .85 + toward * .34 + up * .13) / (1. + vW.z * .14) + skin * film * glow * (5. * up + 1.2); c += GOLD * bulbs * up * (.02 + rim * .22) * near;
    c += vec3(.62, .30, .05) * pipe * near * (.05 + .40 * house + .25 * bulbs) + vec3(.8, .42, .09) * smoothstep(.034, .028, abs(vO.x)) * smoothstep(.017, .012, abs(vO.y + .02)) * step(.5, n.z) * (.05 + .5 * house);
    c *= mix(.2, 1., smoothstep(-.42, .1, vO.y)); gl_FragColor = vec4(.6 * (1. - exp(-c * 2.4)), 1.);
    #include <colorspace_fragment>
    gl_FragColor.rgb += (grain(gl_FragCoord.xy) - .5) / 160.;
  }`;

export default async function room({ el, canvas, phone, wake }) {
  const film = el.querySelector('.cx-film');
  const button = film.querySelector('button');
  const host = /** @type {any} */ (el.querySelector('.cx-room__usher'));
  /* What is on the screen, 16 dots by 9 */
  const small = document.createElement('canvas');
  small.width = 16;
  small.height = 9;
  const pen = small.getContext('2d');
  pen.fillStyle = '#000';
  pen.fillRect(0, 0, 16, 9);
  const show = new CanvasTexture(small);
  show.colorSpace = SRGBColorSpace;
  show.minFilter = LinearMipmapLinearFilter;
  show.magFilter = LinearFilter;
  show.generateMipmaps = true;
  const strip = new Image();
  strip.src = '/assets/video/reel-light.webp';
  await strip.decode().catch(() => {});
  /* Each cut is a new part of a new frame, and the camera inside it drifts a little, the way the film itself does. */
  const cut = { n: TRAILER[0][0], x: 6, y: 3, w: 50, vx: 0, till: 0 };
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

  /* The trailer. Its pictures join the one that is already on the button. */
  const stills = button ? [button.querySelector('img')] : [];
  // The first picture is on the screen before the curtains move
  if (button) { stills[0].loading = 'eager'; await Promise.race([stills[0].decode().catch(() => {}), new Promise((go) => { setTimeout(go, 1500); })]); }
  if (button) {
    TRAILER.slice(1).forEach(([, src]) => { const i = new Image(); i.alt = ''; i.width = 1280; i.height = 720; i.decoding = 'async'; i.src = src; stills[stills.length - 1].after(i); stills.push(i); });
    stills[0].classList.add('is-on');
  }
  let reel = 0;
  let turnAt = 0;

  const scene = new Scene();
  const camera = new PerspectiveCamera(40, 1, 0.1, 30);
  const eye = new Vector3(0, 0, FAR);
  camera.position.copy(eye);
  const edge = new Float32Array(ROWS);
  const u = {
    show: { value: show }, house: { value: 1 }, beam: { value: 0 }, glow: { value: 0 }, bulbs: { value: 0 }, chase: { value: 0 }, time: { value: 0 }, lamp: { value: new Vector3(0.55, 1.75, 5.1) }, eye: { value: eye }, room: { value: new Vector3(2.2, 1.6, 1.42) },
    px: { value: 2 }, words: { value: 1.2 }, usher: { value: new Vector2(1.6, 1.8) }, edge: { value: edge }, outer: { value: 2.2 }, follow: { value: new Vector3() }, sway: { value: 0 }, view: { value: [0, 0, 0, 0] }, door: { value: 0 },
  };
  const mat = (vertexShader, fragmentShader, more = {}, own = {}) => new ShaderMaterial({ uniforms: { ...u, ...own }, vertexShader, fragmentShader, toneMapped: false, transparent: true, depthTest: false, depthWrite: false, ...more });
  const glowing = { blending: AdditiveBlending, premultipliedAlpha: true };
  const layer = (m, order) => { m.renderOrder = order; m.frustumCulled = false; scene.add(m); return m; };

  /* Six feet of air inside four walls. Built one unit big and stretched to the page in size(). */
  const shell = layer(new Mesh(new BufferGeometry(), mat(SHELL_V, SHELL_F)), 0);
  const F = 0.16;
  const rails = [box(HALF * 2 + F * 2, F, 0.1, 0, 1 + F / 2, 0.05), box(HALF * 2 + F * 2, F, 0.1, 0, -1 - F / 2, 0.05), box(F, 2, 0.1, HALF + F / 2, 0, 0.05), box(F, 2, 0.1, -HALF - F / 2, 0, 0.05)];
  layer(new Mesh(weld(rails), mat(SHELL_V, FRAME_F)), 1);
  /* Bulbs, all the way around, in sevens so the chase closes on itself */
  const bx = HALF + F / 2;
  const by = 1 + F / 2;
  const around = 4 * (bx + by);
  const COUNT = Math.round(around / (phone ? 0.15 : 0.125) / 7) * 7;
  const bulbGeo = new PlaneGeometry(1, 1);
  const seat = new Float32Array(COUNT * 2);
  const lamps = layer(new InstancedMesh(bulbGeo, mat(BULB_V, BULB_F, glowing), COUNT), 2);
  const M = new Matrix4();
  for (let i = 0; i < COUNT; i += 1) {
    let s = (i / COUNT) * around;
    const at = s < 2 * bx ? [-bx + s, by] : (s -= 2 * bx) < 2 * by ? [bx, by - s] : (s -= 2 * by) < 2 * bx ? [bx - s, -by] : [-bx, -by + (s - 2 * bx)];
    M.makeScale(0.2, 0.2, 1).setPosition(at[0], at[1], 0.12);
    lamps.setMatrixAt(i, M);
    seat[i * 2] = i;
  }
  bulbGeo.setAttribute('seat', new InstancedBufferAttribute(seat, 2));

  const clothGeo = put(new PlaneGeometry(1, 1, 28, 24), 0.5, 0.5);
  const cloth = [1, -1].map((side) => layer(new Mesh(clothGeo, mat(CLOTH_V, CLOTH_F, { side: 2 }, { side: { value: side } })), 3));

  const back = new RoundedBoxGeometry(0.47, 0.8, 0.13, phone ? 4 : 6, 0.062);
  { // Shoulders: narrower at the top, and a little curve to hold you
    const p = back.attributes.position;
    for (let i = 0; i < p.count; i += 1) { const y = p.getY(i); const x = p.getX(i); const t = clamp((y + 0.05) / 0.45); p.setX(i, x * (1 - 0.13 * t * t)); p.setY(i, y - x * x * 0.5 * t); p.setZ(i, p.getZ(i) + x * x * 0.5 - 0.05 * t * t); }
    back.computeVertexNormals();
  }
  const arms = [-1, 1].map((s) => put(new RoundedBoxGeometry(0.066, 0.1, 0.34, 2, 0.03), s * 0.297, 0.02, -0.12));
  const ACROSS = 15;
  const seats = layer(new InstancedMesh(weld([back, ...arms]), mat(SEAT_V, SEAT_F, { depthTest: true, depthWrite: true }), ACROSS * 3), 4);

  const crowd = audience({ layer, mat, u, phone, GLSL, FAR });
  /* Where he points while he shows people around. Nothing to see. */
  const mark = document.createElement('i');
  mark.className = 'cx-room__mark';
  el.append(mark);

  /* The beam is drawn a quarter of the size and laid over the room, which is what keeps all this air cheap. */
  const air = new WebGLRenderTarget(8, 8, { type: HalfFloatType, minFilter: LinearFilter, magFilter: LinearFilter, depthBuffer: false });
  const flat = new PlaneGeometry(1, 1);
  const beamOnly = new Scene();
  const beamMesh = new Mesh(flat, mat(FLAT_V, BEAM_F));
  beamMesh.frustumCulled = false;
  beamOnly.add(beamMesh);
  const still = new OrthographicCamera();
  const light = layer(new Mesh(flat, mat(FLAT_V, LAY_F, glowing, { air: { value: air.texture } })), 5);

  const count = phone ? 80 : 170;
  const at = new Float32Array(count * 3);
  const seed = new Float32Array(count * 4);
  let r = 7;
  const next = () => { r = (r * 16807) % 2147483647; return r / 2147483647; };
  for (let i = 0; i < count; i += 1) { at.set([next(), next(), next()], i * 3); seed.set([0, 0, 0, next()], i * 4); }
  const motes = new BufferGeometry();
  motes.setAttribute('position', new BufferAttribute(at, 3));
  motes.setAttribute('seed', new BufferAttribute(seed, 4));
  const dust = layer(new Points(motes, mat(DUST_V, DUST_F, glowing)), 6);

  /* ——— What the film says, and what the visitor does ——— */
  let house = 1;
  let houseV = 0;
  let struck = 0; // how long the projector has been on
  let lastLook = 0;
  let ended = false;
  let on = false;
  let begun = false;
  let over = false;
  const heard = (e) => {
    const { state, at: now, of } = e.detail;
    if (of > 0) along = clamp(now / of);
    const was = on;
    if (state === 'playing') { ended = false; if (!on) struck = 0; on = true; } else if (state === 'ended') { on = false; ended = true; } else if (state === 'paused') on = false;
    if (on !== was || ended) act();
    wake();
  };
  el.addEventListener('cf:film', heard);
  const rests = (e) => { over = e.type === 'pointerover' && !!(button && button.contains(e.target)); };
  film.addEventListener('pointerover', rests);
  film.addEventListener('pointerleave', rests);
  const mouse = new Vector2();
  const moves = (e) => { if (e.pointerType === 'mouse') mouse.set((e.clientX / innerWidth) * 2 - 1, (e.clientY / innerHeight) * 2 - 1); };
  addEventListener('pointermove', moves, { passive: true });
  // Someone on a keyboard gets the screen right away
  const reach = () => { if (T < 0 || T < PARTS) T = Math.max(T, PARTS * 0.6); parting = true; };
  if (button) button.addEventListener('focus', reach);

  /**
   * Flare is the usher. He opens the show, welcomes people at the door and points every one of them to a seat. When everyone
   * is in he points at the play button, and once the film runs he sits down and watches.
   */
  let part = '';
  let shown = 0; // how many he has shown to a seat
  let since = 0;
  const to = new Vector2();
  const spot = new Vector2();
  const point = () => { mark.style.transform = `translate(${spot.x.toFixed(1)}px, ${spot.y.toFixed(1)}px)`; };
  function act(dt = 0) {
    const s = host && host.cueStage;
    since += dt;
    if (!s) return;
    const want = on ? 'watch' : ended ? 'clap' : begun ? 'wait' : T <= 0.05 ? 'ready' : crowd.used && !crowd.done() ? 'usher' : 'show';
    if (want === 'usher' && part === want) {
      const g = crowd.next();
      if (g) {
        // Straight at the seat, just over the back of it
        to.set((g.seat.x / g.seat.k - view.left) * unit, (view.top - g.seat.top / g.seat.k) * unit);
        if (!shown) spot.copy(to);
        shown += 1;
        since = 0;
        if (s.name !== 'aim') s.aim(mark);
        if (shown % 3 === 1) s.hop(0.55);
      } else if (since > 1.7 && s.name === 'aim') { s.pose('present'); since = 0; }
      spot.lerp(to, 1 - Math.exp(-dt * 8));
      if (shown) point();
    }
    if (want === part) return;
    part = want;
    s.turn = 0;
    if (want === 'ready') s.pose('stand');
    else if (want === 'usher') { shown = 0; since = 0; s.home = 'stand'; s.pose('present'); s.hop(0.8); } else if (want === 'show') {
      const play = film.querySelector('.cx-play');
      s.pose('present');
      s.hop(0.8);
      setTimeout(() => { if (part === 'show' && s.name === 'present') { s.home = 'stand'; if (play) s.aim(play); } }, 1500);
    } else if (want === 'watch') { s.pose('sit'); s.turn = -0.5; } else if (want === 'wait') s.pose('think');
    else { s.pose('cheer'); s.hop(1); setTimeout(() => { if (part === 'clap') s.pose('proud'); }, 3200); }
  }

  el.prepend(canvas);

  /* ——— The curtains ——— */
  let T = -1; // seconds since they started to part. -1: not decided yet
  let parting = false;
  let opened = false;
  let openX = 2;
  let unit = 100;
  let clip = '';
  const setClip = (v) => { if (v !== clip) { clip = v; film.style.clipPath = v; } };
  const pageX = (x) => eye.x + ((x - eye.x) * FAR) / (FAR - HANGS);
  const pageY = (y) => eye.y + ((y - eye.y) * FAR) / (FAR - HANGS);
  function hang() {
    const { y: top, z: low } = u.room.value;
    const after = Math.max(0, T - PARTS);
    let least = 9;
    for (let i = 0; i < ROWS; i += 1) {
      const v = i / (ROWS - 1);
      const k = ease(clamp((T - TRAIL * (1 - v) * (1 - v)) / (PARTS - TRAIL)));
      const swing = 0.10 * (1 - v) * Math.sin(after * 5.2) * Math.exp(-after * 1.7) * (after > 0 ? 1 : 0);
      edge[i] = mix(0.035, -openX, k) - Math.max(-0.02, swing) + 0.004 * Math.sin(u.time.value * 0.9 + v * 3) * k;
      least = Math.min(least, -edge[i]);
    }
    u.sway.value = Math.sin(after * 5.2) * Math.exp(-after * 1.7) * (after > 0 ? 1 : 0) + Math.sin(clamp(T / PARTS) * Math.PI) * 0.8;
    // The page's own video is behind the cloth too: only what is between the two edges shows.
    if (least > HALF + 0.03) { if (T > PARTS) opened = true; setClip(''); return; }
    const left = [];
    const right = [];
    for (let i = 0; i < ROWS; i += 1) {
      const y = (1 - pageY(mix(-low - 0.05, top + 0.02, i / (ROWS - 1)))) * unit;
      left.push(`${((pageX(edge[i]) + HALF) * unit).toFixed(1)}px ${y.toFixed(1)}px`);
      right.unshift(`${(Math.max(pageX(edge[i]), pageX(-edge[i])) * unit + HALF * unit).toFixed(1)}px ${y.toFixed(1)}px`);
    }
    setClip(edge[ROWS - 1] >= 0 && T <= 0 ? 'inset(0 50%)' : `polygon(${left.concat(right).join(',')})`);
  }

  /** Where Flare's feet are on the floor, and the seats around him. */
  let placed = -1; // how wide he was when the seats were set out
  const free = { left: 0, right: 0 }; // how far he can move before the page would cut him off
  function place() {
    const low = u.room.value.z;
    let fx = 9;
    let feet = 0;
    placed = host ? host.offsetWidth : 0;
    if (placed) {
      host.style.transform = '';
      const c = canvas.getBoundingClientRect();
      const f = host.getBoundingClientRect();
      fx = view.left + (f.left - c.left + f.width / 2) / unit;
      feet = (f.width * 0.3) / unit;
      free.left = f.width * 0.3;
      free.right = Math.max(0, c.right - f.right - 4);
      const fy = Math.min(-low - 0.05, view.top - (f.bottom - c.top - f.height * 0.075) / unit);
      const k = low / -fy;
      u.usher.value.set(fx * k, FAR * (1 - k));
    }
    // Three rows, each one a step up from the one in front, filling the space under the screen. His aisle stays clear, and no seat stands between him and you.
    const under = -view.bottom - 1;
    const aisle = u.usher.value.x;
    const rows = [];
    let ends = -9;
    let i = 0;
    [[1.3, 0.22], [2.35, 0.42], [3.25, 0.70]].forEach(([z, share], row) => {
      const k = 1 - z / FAR;
      const topAt = -(1 + Math.max(0.2, under * share)) * k;
      const xs = [];
      for (let j = 0; j < ACROSS; j += 1) {
        const x = (j - (ACROSS - 1) / 2 + (row % 2 ? 0.5 : 0)) * 0.6;
        const s = placed && (Math.abs(x - aisle) < 0.62 || Math.abs(x / k - fx) < feet + 0.33 / k + (phone ? 0.06 : 0.24)) ? 0 : 1;
        if (s && x < aisle) { ends = Math.max(ends, (x + 0.33) / k); if (x / k > view.left + 0.22 / k) xs.push(x); }
        M.makeScale(s, s, s).setPosition(x, topAt - 0.4, z);
        seats.setMatrixAt(i, M);
        i += 1;
      }
      rows.push({ z, top: topAt, xs });
    });
    seats.instanceMatrix.needsUpdate = true;
    if (placed) crowd.plan({ rows, gap: (ends + fx - feet) / 2, floor: low, by: u.usher.value.y, view, wall: u.room.value.x });
  }

  const view = { left: -2, right: 2, top: 2, bottom: -2 };
  function aim() {
    const n = 0.1 / FAR;
    camera.position.copy(eye);
    camera.projectionMatrix.makePerspective((view.left - eye.x) * n, (view.right - eye.x) * n, (view.top - eye.y) * n, (view.bottom - eye.y) * n, 0.1, 30);
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
  }
  let dim = -1;

  return {
    scene, camera, cap: 1.5, textures: [show], watch: el, also: [[beamOnly, still]],
    size(w, h, dpr) {
      const c = canvas.getBoundingClientRect();
      const s = film.getBoundingClientRect();
      unit = s.height / 2;
      // He stands on the stage next to the screen where there is room, and in the aisle where there isn't.
      const side = c.right - s.right - unit * 0.17;
      el.classList.toggle('is-beside', side > 178);
      el.style.setProperty('--beside', `${Math.min(side - 8, unit * 1.02).toFixed(0)}px`);
      el.style.setProperty('--from', `${(s.right - c.left + unit * 0.17 + Math.max(0, Math.min(side - unit * 1.02, side * 0.2)) / 2).toFixed(0)}px`);
      el.style.setProperty('--stage', `${Math.max(10, c.bottom - s.bottom - unit * 0.9).toFixed(0)}px`);
      const top = (s.top - c.top + unit) / unit;
      const left = -(s.left - c.left + s.width / 2) / unit;
      Object.assign(view, { left, top, right: left + w / unit, bottom: top - h / unit });
      u.view.value = [view.left, view.bottom, view.right, view.top];
      const words = el.querySelector('.cx-top');
      u.words.value = top - (words.lastElementChild.getBoundingClientRect().bottom - c.top) / unit;
      // The ceiling meets the back wall above the words, so all of them sit together on the wall over the screen.
      const over2 = top - (words.getBoundingClientRect().top - c.top) / unit;
      const wide = clamp(-left * 0.86, 2.24, 3.1);
      const high = Math.max(1.3, over2 + Math.max(0.1, (top - over2) * 0.42));
      const low = 1.42;
      u.room.value.set(wide, high, low);
      u.outer.value = wide;
      openX = Math.min(wide - 0.24, HALF + 0.3);
      u.px.value = Math.max(1.4, dpr * 1.5);
      const deep = FAR - 0.4;
      shell.geometry.dispose();
      const wall = (a, b, x, y, z, rx, ry) => put(new PlaneGeometry(a, b), x, y, z, rx, ry);
      shell.geometry = weld([wall(wide * 2, high + low, 0, (high - low) / 2, 0, 0, 0), wall(deep, high + low, -wide, (high - low) / 2, deep / 2, 0, Math.PI / 2), wall(deep, high + low, wide, (high - low) / 2, deep / 2, 0, -Math.PI / 2), wall(wide * 2, deep, 0, high, deep / 2, Math.PI / 2, 0), wall(wide * 2, deep, 0, -low, deep / 2, -Math.PI / 2, 0)]);
      air.setSize(Math.max(8, Math.round((w * dpr) / 4)), Math.max(8, Math.round((h * dpr) / 4)));
      place();
      aim();
      // The film was let through before the curtains were ready, so it stays in view.
      if (T < 0 && el.classList.contains('is-late')) { T = PARTS; parting = true; opened = true; }
      hang();
    },
    /** The beam, off to the side, before the room is drawn. */
    before(renderer) {
      if (u.beam.value <= 0.002) return;
      renderer.setRenderTarget(air);
      renderer.render(beamOnly, still);
      renderer.setRenderTarget(null);
    },
    tick(dt, now) {
      if (on) begun = true;
      const box1 = film.getBoundingClientRect();
      const seenPart = (Math.min(innerHeight, box1.bottom) - Math.max(0, box1.top)) / box1.height;
      if (T < 0 && dt > 0) T = 0;
      if (!begun && !on && opened && seenPart < -0.02) { T = 0; parting = false; opened = false; part = ''; turnAt = 0; crowd.clear(); }
      if (!parting && seenPart > (phone ? 0.6 : 0.5)) parting = true;
      if (parting) T += dt;
      act(dt);
      if (host && host.offsetWidth !== placed) place();
      crowd.tick(dt, u.time.value, { open: parting, hurry: on || begun, party: ended, ushX: u.usher.value.x });

      /* The eye. A mouse moves it, and so does scrolling. With no mouse it drifts. */
      const middle = clamp((box1.top + box1.height / 2 - innerHeight / 2) / innerHeight, -1, 1);
      const ex = phone ? Math.sin(now * 0.42) * 0.2 : mouse.x * 0.5;
      const ey = Math.max(0, middle) * 0.5 + (phone ? 0 : (1 - mouse.y) * 0.05);
      const e = 1 - Math.exp(-dt * 3.6);
      eye.x += (ex - eye.x) * e;
      eye.y += (ey - eye.y) * (1 - Math.exp(-dt * 12));
      aim();
      hang();

      // Lights down over about a second and a half, the way a real dimmer does it
      const k = clamp(T / PARTS);
      const goal = on ? 0.03 : ended ? 1 : begun ? 0.5 : over ? 0.42 : crowd.done() ? 0.7 : mix(1, 0.92, k);
      houseV += ((goal - house) * 9 - houseV * 5.4) * dt;
      house = clamp(house + houseV * dt, 0, 1.06);
      struck += dt;
      if (on) { if (now - lastLook > 0.066) { if (now > cut.till) next2(now); cut.x += cut.vx * Math.min(0.2, now - lastLook); lastLook = now; look(0.6); } } else if (!begun && button) {
        // The trailer. The next picture waits until it has arrived.
        if (!turnAt && k > 0.5) turnAt = now + EACH;
        if (turnAt && now > turnAt) {
          const n = (reel + 1) % stills.length;
          if (stills[n].complete && stills[n].naturalWidth) { stills.forEach((i) => i.classList.toggle('is-was', i === stills[reel])); stills[reel].classList.remove('is-on'); stills[n].classList.add('is-on'); reel = n; Object.assign(cut, { n: TRAILER[n][0], x: 4 + Math.random() * 6, y: 2, w: 52 }); }
          turnAt = now + EACH;
        }
        if (now - lastLook > 0.066) { lastLook = now; cut.x += 0.05; look(0.22); }
      }
      // The lamp catches: two soft tries, then it holds
      const s = struck;
      const strike = on ? (s < 0.12 ? 0 : s < 0.3 ? 0.5 * (1 - (s - 0.12) / 0.18) : s < 0.5 ? 0.12 : clamp(0.12 + (s - 0.5) / 0.9)) * (0.985 + 0.015 * Math.sin(now * 47)) : ended ? 0 : begun ? 0.34 : clamp((k - 0.35) / 0.5) * (over ? 0.95 : 0.62);
      u.beam.value += (strike - u.beam.value) * (1 - Math.exp(-dt * (on ? 26 : 5)));
      u.glow.value += ((on ? 0.25 + 0.75 * strike : ended ? 0.35 : begun ? 0.6 : clamp((k - 0.05) / 0.5) * 0.85) - u.glow.value) * (1 - Math.exp(-dt * (on ? 16 : 5)));
      u.bulbs.value += ((on ? 0.05 : begun && !ended ? 0.45 : 0.25 + 0.75 * clamp(k * 3)) - u.bulbs.value) * (1 - Math.exp(-dt * 4));
      u.chase.value = (u.chase.value + dt * (over || ended ? 1.25 : 0.55)) % 1000;
      u.house.value = house;
      u.time.value += dt;
      const roam = 1 - clamp(T / 0.9);
      u.follow.value.set(Math.sin(u.time.value * 0.9) * 0.95 * roam, -0.12 + Math.sin(u.time.value * 1.37) * 0.34 * roam, (1 - clamp((T - 0.5) / 1.1)) * 0.9);
      light.visible = dust.visible = u.beam.value > 0.002;
      cloth.forEach((m) => { m.visible = view.right * 1.3 > openX || !opened; });
      // He stands in the same light as everything else, and moves with the floor he is standing on.
      if (host && host.cueStage) {
        const z = u.usher.value.y;
        host.style.transform = `translate3d(${clamp((-eye.x * z) / (FAR - z) * unit, -free.left, free.right).toFixed(1)}px, 0, 0)`;
        const b = Math.round((0.5 + 0.5 * house + 0.12 * u.glow.value * (1 - house)) * 40) / 40;
        if (b !== dim) { dim = b; host.style.filter = b > 0.98 ? '' : `brightness(${b})`; }
      }
      return true;
    },
    /** The heaviest it gets: everything lit, with the curtains half open. */
    peak() { u.beam.value = 1; light.visible = true; dust.visible = true; },
    off() {
      el.removeEventListener('cf:film', heard);
      film.removeEventListener('pointerover', rests);
      film.removeEventListener('pointerleave', rests);
      removeEventListener('pointermove', moves);
      if (button) button.removeEventListener('focus', reach);
      stills.slice(1).forEach((i) => i.remove());
      setClip('');
      el.classList.remove('is-beside');
      if (host) { host.style.transform = ''; host.style.filter = ''; }
      air.dispose();
      mark.remove();
    },
    uniforms: u,
    crowd,
    /** For looking at one moment. */
    go: (t) => { T = t; parting = true; opened = t > PARTS; },
    state: () => ({ T, opened, house, part, reel }),
  };
}
