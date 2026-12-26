/**
 * Shot 1. You're on lights.
 *
 * The photo of T-Pain is a room now: the wall and the sofa, him, and the microphone in front, each as far away as it was. The room
 * lights are off and the visitor has the lamp. The light falls off with distance, wraps around the cap and the foam, and throws a
 * soft shadow on whatever is behind. Only the light changes. Then the room lights come up and it is the photo again, untouched.
 */
import { AmbientLight, BoxGeometry, CircleGeometry, Color, CylinderGeometry, DoubleSide, Float32BufferAttribute, Group, Mesh, MeshStandardMaterial, OrthographicCamera, PerspectiveCamera, PlaneGeometry, PointLight, Scene, ShaderMaterial, TorusGeometry, Vector2, Vector3, WebGLRenderTarget } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { clamp, mix, smooth } from '../mark.js';
import { dolly, fader, shoot, strike } from './gear.js';
import { LIGHT, numbers, packed, sheet } from './relief.js';

const AT = (n) => `/assets/take/depth/podcast-hero/${n}.webp`;
const TALL = 0.4; const WIDE = (TALL * 1280) / 720; // the photo, one meter from the lens
const away = (n) => 1 / (0.388 + 0.612 * n); // the box on the microphone is a meter away, the wall is two and a half
const HIM = -1.55;
const FOAM = new Vector3((0.345 - 0.5) * WIDE, (0.5 - 0.71) * TALL, -1).multiplyScalar(1.36);
export const LOOKS = { warm: [1.12, 0.8, 0.5], day: [0.92, 0.98, 1.08], red: [1.3, 0.03, 0.022] };

/** The film lamp: a small fresnel with four doors, a yoke, and the pipe it hangs from. It looks down its own -z. */
export function fixture() {
  const paint = (g, c) => { const n = g.attributes.position.count; const a = new Float32Array(n * 3); for (let i = 0; i < n; i += 1) a.set(c, i * 3); g.setAttribute('color', new Float32BufferAttribute(a, 3)); return g.index ? g.toNonIndexed() : g; };
  const iron = [0.05, 0.048, 0.045]; const edge = [0.1, 0.095, 0.085]; const parts = []; const put = (g, c = iron) => parts.push(paint(g, c));
  put(new CylinderGeometry(0.05, 0.056, 0.095, 32).rotateX(Math.PI / 2).translate(0, 0, 0.055)); put(new CylinderGeometry(0.03, 0.05, 0.03, 32).rotateX(Math.PI / 2).translate(0, 0, 0.117)); put(new TorusGeometry(0.053, 0.0045, 10, 40).translate(0, 0, 0.004), edge);
  for (let i = 0; i < 5; i += 1) put(new TorusGeometry(0.0525 - i * 0.0008, 0.0016, 6, 32).translate(0, 0, 0.035 + i * 0.013), edge);
  for (let i = 0; i < 4; i += 1) { const wide = i % 2 ? 0.072 : 0.088; const door = new BoxGeometry(wide, 0.05, 0.0016).translate(0, 0.025, 0).rotateX(-0.72).translate(0, 0.052, -0.004).rotateZ((i * Math.PI) / 2); put(door, edge); }
  const head = mergeGeometries(parts.splice(0));
  put(new TorusGeometry(0.074, 0.0035, 8, 32, Math.PI).translate(0, 0, 0.055), edge); [-1, 1].forEach((s) => put(new CylinderGeometry(0.009, 0.009, 0.018, 16).rotateZ(Math.PI / 2).translate(s * 0.068, 0, 0.055), edge));
  put(new CylinderGeometry(0.0085, 0.0085, 0.034, 16).translate(0, 0.088, 0.055)); put(new BoxGeometry(0.03, 0.012, 0.018).translate(0.006, 0.098, 0.055), edge); put(new CylinderGeometry(0.0055, 0.0055, 1.4, 14).translate(0, 0.79, 0.055), edge);
  return { head, stand: mergeGeometries(parts) };
}

export default async function lights({ el, hand, picture, phone, breath, wake, renderer }) {
  const scene = new Scene(); scene.background = new Color(0.0014, 0.0012, 0.001); const camera = new PerspectiveCamera(26, 1, 0.02, 30);
  const photoAt = el.querySelector('.cx-film img')?.getAttribute('src') || '/assets/photos/podcast-hero.webp';
  const [photo, cut, far, fill, bump] = await Promise.all([picture(photoAt), ...['cut', 'far', 'fill', 'bump'].map((n) => picture(AT(n), { mips: false }))]);
  const all = [photo, cut, far, fill, bump]; all.forEach((t) => { t.colorSpace = ''; }); photo.anisotropy = 8;
  await breath();
  const w = 240; const h = 135; const [room, him, mic] = numbers(far, 3, w, h); const [cutHim, cutMic] = numbers(cut, 2, w, h); const block = packed([cutHim, him, cutMic, mic], w, h);
  await breath();

  /* ——— The light ——— */
  /** @type {Record<string, { value: any }>} */
  const u = {
    uPhoto: { value: photo }, uCut: { value: cut }, uFill: { value: fill }, uBump: { value: bump }, uBlock: { value: block }, uLamp: { value: new Vector3() }, uAimed: { value: new Vector3() }, uTint: { value: new Vector3(...LOOKS.warm) },
    uPower: { value: 1 }, uHouse: { value: 0 }, uAmb: { value: 0.05 }, uFeather: { value: new Vector2(0.06, 0.26) },
  };
  const layer = (i) => new ShaderMaterial({
    uniforms: u, transparent: i > 0, depthTest: false, depthWrite: false, toneMapped: false, defines: { LAYER: i },
    vertexShader: 'varying vec2 vUv; varying vec3 vP; void main(){ vUv = uv; vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `uniform sampler2D uPhoto, uCut, uFill, uBump, uBlock, uDark; uniform vec3 uLamp, uAimed, uTint; uniform float uPower, uHouse, uAmb; uniform vec2 uFeather; varying vec2 vUv; varying vec3 vP;
${LIGHT}
void main(){
  vec2 k = clamp(vUv, vec2(.001), vec2(.999)); vec3 raw = texture2D(uPhoto, k).rgb; vec3 c = raw; float a = 1.; vec3 soft = texture2D(uFill, clamp(vUv, vec2(.004), vec2(.996))).rgb; vec2 cu = vec2(k.x, k.y * .5);
  #if LAYER == 0
    vec4 near = textureLod(uBlock, k, 1.6); float in1 = max(near.r, near.b); vec2 o = max(vec2(0.), abs(vUv - .5) - .49); float out0 = smoothstep(0., .012, max(o.x, o.y));
    c = mix(mix(c, soft, smoothstep(.0, .16, in1)), raw, uHouse); c = mix(c, soft, out0); c = mix(c, soft, smoothstep(.79, .83, vUv.x) * smoothstep(.12, .1, vUv.y) * (1. - uHouse)); // the show's title is on the picture, not in the room
  #else
    a = texture2D(uCut, cu + vec2(0., LAYER == 1 ? .5 : 0.)).r; float ha = smoothstep(.34, .97, a); a = mix(ha, a, uHouse); if (a < .01) discard;
    #if LAYER == 1
    c = mix(clamp((c - (1. - ha) * soft) / max(ha, .35), vec3(0.), c * 1.05), raw, uHouse); // the edge of a cap carries some of the white wall behind it: take that out
    #endif
  #endif
  vec2 b = texture2D(uBump, vec2(k.x, k.y * .5 + .5)).rg; float nx = b.r * 2. - 1.; float ny = texture2D(uBump, vec2(k.x, k.y * .5)).r * 2. - 1.; vec3 n = vec3(nx, ny, sqrt(max(.02, 1. - nx * nx - ny * ny)));
  #if LAYER == 0
    n = normalize(mix(n, vec3(0., 0., 1.), .35));
  #endif
  vec3 L = uLamp - vP; float r = length(L); L /= r; float cone = smoothstep(.34, .8, dot(-L, normalize(uAimed - uLamp))); float fall = .34 / (.1 + r * r);
  float face = max(0., (dot(n, L) + .34) / 1.34); vec3 v = normalize(cameraPosition - vP); float sheen = pow(max(0., dot(n, normalize(L + v))), 22.) * .05;
  float dark = texture2D(uDark, k)[LAYER];
  #if LAYER > 0
    dark *= .82;
  #endif
  vec3 base = lin(c); vec3 light = uTint * (cone * fall * uPower * (1. - dark)); vec3 lit = base * (vec3(.85, .95, 1.15) * uAmb + light * face * 1.55) + light * sheen * smoothstep(.0, .25, dot(base, vec3(.33)) + .06);
  vec2 f = smoothstep(vec2(-.36, .0), vec2(.06, .2), vUv) * smoothstep(vec2(1.36, 1.14), vec2(.94, .93), vUv); float keep = f.x * f.y; const vec3 BLACK = vec3(.0014, .0012, .001);
  vec3 got = out1(lit * keep + BLACK); vec2 g = smoothstep(vec2(uFeather.x, 0.), vec2(uFeather.x + uFeather.y, .16), vUv) * smoothstep(vec2(0.), vec2(.1, .14), 1. - vUv); vec3 home = mix(vec3(.016, .015, .012), c, g.x * g.y);
  gl_FragColor = vec4(mix(got, home, uHouse), a);
}` });
  // The shadows are worked out once per move of the lamp, small and soft, for all three layers at the same time: room, him, microphone
  const small = [phone ? 288 : 480, phone ? 162 : 270]; const dark = new WebGLRenderTarget(small[0], small[1], { depthBuffer: false }); const rough = dark.clone(); u.uDark = { value: dark.texture };
  const caster = new Mesh(new PlaneGeometry(2, 2), new ShaderMaterial({ uniforms: { uBlock: u.uBlock, uFar: { value: far }, uLamp: u.uLamp }, depthTest: false, depthWrite: false, toneMapped: false, defines: { STEPS: phone ? 26 : 48 },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }',
    fragmentShader: `uniform sampler2D uBlock, uFar; uniform vec3 uLamp; varying vec2 vUv; const vec2 FRAME = vec2(${WIDE.toFixed(5)}, ${TALL.toFixed(5)});
float away(float n){ return 1. / (.388 + .612 * n); }
/** From here to the lamp, through whoever is in the way. The further they are from what their shadow lands on, the softer it is. */
float shadow(vec3 p, vec2 own, float his, float from){
  vec3 d = uLamp - p; float dark = 0.;
  for (int i = 0; i < STEPS; i++) {
    float t = (float(i) + from) / float(STEPS) * .94; vec3 q = p + d * t; float z = -q.z; vec2 k = q.xy / (z * FRAME) + .5; vec2 edge = smoothstep(vec2(-.02), vec2(.03), k) * smoothstep(vec2(1.02), vec2(.97), k); if (edge.x * edge.y <= 0.) continue;
    vec4 s = textureLod(uBlock, k, 1.4 + t * 4.2); float a = z - away(s.g); float b = z - away(s.a);
    dark = max(dark, edge.x * max(s.r * his * smoothstep(own.x, own.y, a) * (1. - smoothstep(.26, .42, a)), s.b * smoothstep(.02, .05, b) * (1. - smoothstep(.1, .18, b))));
  }
  return dark;
}
float two(vec2 a){ a = floor(a); return fract(a.x / 2. + a.y * a.y * .75); }
vec3 at(float n){ float z = away(n); return vec3((vUv - .5) * FRAME * z, -z); }
void main(){ vec4 b = texture2D(uBlock, vUv); float room = 0.; for (int i = 0; i < 25; i++) { vec2 q = clamp(vUv + (vec2(float(i % 5), float(i / 5)) - 2.) * vec2(.009, .016), vec2(.002, .006), vec2(.998, .994)); room += texture2D(uFar, vec2(q.x, (q.y + 2.) / 3.)).r / 25.; } // a wall, not the grain of its depth map
  // On the wall, every dot starts its walk to the lamp a little further along than its neighbor. Smoothed after, that leaves no steps.
  // His own shadow on himself stays soft: light, never a new line on a face
  gl_FragColor = vec4(shadow(at(room), vec2(.03, .085), 1., two(gl_FragCoord.xy * .5) * .25 + two(gl_FragCoord.xy)), shadow(at(b.g), vec2(.09, .34), .3, .8), shadow(at(b.a), vec2(.03, .085), 1., .8), 1.); }` })); caster.frustumCulled = false;
  const wipe = new Mesh(caster.geometry, new ShaderMaterial({ uniforms: { uRough: { value: rough.texture } }, depthTest: false, depthWrite: false, toneMapped: false, vertexShader: 'void main(){ gl_Position = vec4(position.xy, 0., 1.); }',
    fragmentShader: `uniform sampler2D uRough; void main(){ ivec2 c = ivec2(gl_FragCoord.xy); ivec2 end = textureSize(uRough, 0) - 1; float wall = 0.; for (int i = 0; i < 16; i++) wall += texelFetch(uRough, clamp(c + ivec2(i % 4, i / 4) - 1, ivec2(0), end), 0).r / 16.; gl_FragColor = vec4(wall, texelFetch(uRough, c, 0).gb, 1.); }` })); wipe.frustumCulled = false;
  const booth = new Scene(); booth.add(caster); const after = new Scene(); after.add(wipe); const flat = new OrthographicCamera(-1, 1, 1, -1, 0, 1); const cast = new Vector3(9, 9, 9);
  function shade() { if (cast.distanceToSquared(u.uLamp.value) < 1e-7) return; cast.copy(u.uLamp.value); const was = renderer.getRenderTarget(); renderer.setRenderTarget(rough); renderer.render(booth, flat); renderer.setRenderTarget(dark); renderer.render(after, flat); renderer.setRenderTarget(was); }
  const o = { w, h, wide: WIDE, tall: TALL };
  [[sheet(room, away, { ...o, over: 0.36, fine: 3 }), 0], [sheet(him, away, { ...o, cut: cutHim }), 1], [sheet(mic, away, { ...o, cut: cutMic }), 2]].forEach(([g, i]) => { const m = new Mesh(/** @type {any} */ (g), layer(Number(i))); m.renderOrder = Number(i); m.frustumCulled = false; scene.add(m); });
  await breath();

  /* ——— The lamp ——— */
  const { head, stand } = fixture(); const iron = new MeshStandardMaterial({ vertexColors: true, roughness: 0.48, metalness: 0.35, side: DoubleSide, transparent: true }); const lamp = new Group(); const aimed = new Group(); const pole = new Mesh(stand, iron); lamp.add(aimed, pole); const body = new Mesh(head, iron); aimed.add(body); [body, pole].forEach((m) => { m.renderOrder = 5; m.frustumCulled = false; });
  const lens = new Mesh(new CircleGeometry(0.049, 48).rotateY(Math.PI).translate(0, 0, 0.004), new ShaderMaterial({ uniforms: u, toneMapped: false, vertexShader: 'varying vec2 vP; void main(){ vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: 'uniform vec3 uTint; uniform float uPower; varying vec2 vP; void main(){ float r = length(vP) / .049; float ring = .86 + .14 * sin(r * 62.); vec3 c = mix(uTint * 1.5, vec3(1.35), exp(-r * r * 3.4)) * ring * mix(.1, 1., min(uPower, 1.)); gl_FragColor = vec4(pow(min(c, vec3(1.)), vec3(.4545)), 1.); }' })); lens.renderOrder = 6; aimed.add(lens);
  const halo = new Mesh(new PlaneGeometry(1.1, 1.1), new ShaderMaterial({ uniforms: { ...u, uFace: { value: 0 } }, toneMapped: false, transparent: true, depthTest: false, depthWrite: false, blending: 2, vertexShader: 'varying vec2 vP; void main(){ vP = uv * 2. - 1.; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `uniform vec3 uTint; uniform float uPower, uHouse, uFace; varying vec2 vP; ${LIGHT} void main(){ float r = length(vP); float a = (.5 * exp(-r * 13.) + .13 * exp(-r * 4.6)) * smoothstep(1., .55, r) * (.3 + .7 * uFace) * min(uPower, 1.) * (1. - uHouse); gl_FragColor = vec4(uTint * a + (hash(gl_FragCoord.xy) - .5) / 300., 1.); }` })); halo.renderOrder = 7; scene.add(lamp, halo);
  scene.add(new AmbientLight(0xbfc8d8, 0.5)); const rim = new PointLight(0xdfe6f2, 1.6, 0, 2); rim.position.set(-0.5, 0.7, 0.3); const spill = new PointLight(0xffffff, 0.12, 0, 2); scene.add(rim, spill); // enough to see its shape by, and its own light on the inside of the doors
  await breath();

  /* ——— The hands ——— */
  const range = /** @type {HTMLInputElement | null} */ (el.querySelector('[data-knob="lamp"]')); const looks = /** @type {HTMLElement[]} */ ([...el.querySelectorAll('[data-look]')]);
  let look = looks.find((b) => b.getAttribute('aria-pressed') === 'true')?.dataset.look || 'warm'; let W = 1; let upright = false; let track; let run; let shown = NaN; let side = 0; let rise = 0; let mine = NaN; let took = [0, 0]; let P = null; let byKey = false; let ease = 0;
  const tint = new Vector3(...LOOKS[look]); const S = new Vector3(); const EYE = new Vector3(); const T = new Vector3(0, -0.02, HIM); const zone = [0, 1];
  const choose = (e) => { const b = e.target.closest('[data-look]'); if (!b) return; look = b.dataset.look; looks.forEach((q) => q.setAttribute('aria-pressed', String(q === b))); ease = 1; wake(); };
  const typed = () => { if (range) { mine = zone[0] + (Number(range.value) / 100) * (zone[1] - zone[0]); byKey = true; wake(); } };
  el.addEventListener('click', choose); range?.addEventListener('input', typed);

  return {
    scene, camera, textures: () => [...all, block],
    size(w0, h0, beat) {
      W = w0; camera.aspect = w0 / h0; upright = w0 / h0 < 0.9;
      // How much of the screen's height the photo takes, and so which lens this is
      const part = upright ? Math.min(0.5, (0.9 * w0) / h0) : Math.min(0.8, (0.9 * (w0 / h0)) / (16 / 9)); const f = (12 * part) / (TALL / 2);
      zone[0] = upright ? 0.1 : 0.07; zone[1] = upright ? 0.9 : 0.95;
      track = dolly([[0, [0.34, 0.1, 1.5], [0.05, 0, HIM], f], [0.6, [0.2, 0.05, 0.72], [0.02, 0, HIM], f], [1, [0.085, 0.015, 0.3], [0, 0, HIM], f], [1.6, [-0.03, 0, 0.13], [0, 0, HIM], f], [2, [0, 0, 0], [0, 0, HIM], f], [2.3, [0, 0, 0], [0, 0, HIM], f], [3, [-0.03, -0.01, -0.16], [-0.05, -0.03, HIM], f], [3.55, [FOAM.x + 0.03, FOAM.y + 0.03, FOAM.z + 0.52], [FOAM.x, FOAM.y, FOAM.z], f], [4, [FOAM.x, FOAM.y, FOAM.z + 0.13], [FOAM.x, FOAM.y, FOAM.z - 0.1], f]], beat);
      run = fader([[0, 0.02], [0.7, 0.12], [1, 0.2], [1.62, 0.86], [2, 0.9], [4, 0.72]], beat); u.uFeather.value.set(upright ? -0.02 : 0.05, upright ? 0.02 : 0.27); lamp.scale.setScalar(upright ? 0.78 : 1); shown = NaN;
    },
    grab: () => (P && P.b > 0.55 && P.b < 2.5 ? 'lamp' : ''),
    pose(p, dt, moved) {
      P = p; const target = LOOKS[look]; const k = 1 - Math.exp(-dt * 7);
      if (p.x === shown && !moved && !byKey && ease <= 0.001) return false;
      shown = p.x; byKey = false; ease = Math.max(0, ease - dt * 1.2); tint.set(mix(tint.x, target[0], k), mix(tint.y, target[1], k), mix(tint.z, target[2], k)); u.uTint.value.copy(tint);
      const house = smooth(1.78, 1.98, p.b) * (1 - smooth(2.12, 2.4, p.b)); const hold = smooth(0.6, 1, p.b) * (1 - smooth(1.72, 1.95, p.b)) + smooth(2.3, 2.6, p.b) * (1 - smooth(2.9, 3.2, p.b)); const off = 1 - smooth(2.9, 3.5, p.b);
      shoot(camera, track, p.x, { dx: hand.lx * 0.05 * hold, dy: -hand.ly * 0.03 * hold, sx: (upright ? 0.03 : 0.125) * off, sy: (upright ? 0.17 : -0.045) * off });
      // Where the lamp is, in parts of the screen. It goes where it is taken, and stays there
      const gx = hand.got.lamp || 0; const gy = hand.got['lamp-y'] || 0;
      if (gx !== took[0] || gy !== took[1]) { mine = clamp((Number.isNaN(mine) ? side : mine) + gx - took[0], zone[0], zone[1]); rise = clamp(rise + gy - took[1], -0.12, 0.3); took = [gx, gy]; }
      side = Number.isNaN(mine) ? mix(zone[0], zone[1], run(p.x)) : mine; const mid = (upright ? 0.5 : 0.62); const q = clamp((side - mid) / (side < mid ? mid - zone[0] : zone[1] - mid), -1, 1); const round = Math.cos(q * Math.PI * 0.5);
      const y = (upright ? mix(0.27, 0.115, round) : mix(0.4, 0.06, round)) + rise * (1 - round * 0.75); const z = mix(1.62, 1.16, round);
      // It hangs in the room, not on the lens: found from where the photo was taken
      const tan = Math.tan((camera.fov * Math.PI) / 360); const sx = upright ? 0.03 : 0.125; const sy = upright ? 0.17 : -0.045;
      lamp.position.set((side * 2 - 1 - sx * 2) * tan * camera.aspect * z, (1 - y * 2 - sy * 2) * tan * z, -z); S.copy(T); S.x += q * 0.05; aimed.lookAt(S.multiplyScalar(-1).add(lamp.position).add(lamp.position)); aimed.updateMatrixWorld(true);
      u.uLamp.value.copy(lamp.position); u.uAimed.value.copy(T); shade(); u.uHouse.value = house; u.uPower.value = mix(1.1, 2.1, 1 - smooth(2.2, 2.6, p.b)) * smooth(0.1, 0.5, p.b); u.uAmb.value = 0.045;
      halo.position.copy(lamp.position); halo.quaternion.copy(camera.quaternion); S.set(0, 0, -1).applyQuaternion(aimed.quaternion); T.set(0, 0, 0); halo.material.uniforms.uFace.value = clamp(S.dot(EYE.copy(camera.position).sub(lamp.position).normalize()) * 0.9 + 0.45); T.set(0, -0.02, HIM);
      spill.position.copy(lamp.position).addScaledVector(S, 0.05); spill.color.setRGB(tint.x, tint.y, tint.z); iron.color.setScalar(1 - house); lens.visible = halo.visible = house < 0.98; lamp.visible = house < 0.98 && p.b < 3.4;
      if (range && document.activeElement !== range) range.value = String(Math.round(((side - zone[0]) / (zone[1] - zone[0])) * 100)); el.parentElement.classList.toggle('is-lamp', p.b > 0.55 && p.b < 2);
      return true;
    },
    cutAt: () => { S.copy(FOAM).project(camera); return [clamp(S.x, -1, 1), clamp(S.y, -1, 1)]; },
    note: () => [(side - zone[0]) / (zone[1] - zone[0]), rise, Object.keys(LOOKS).indexOf(look)],
    /** For the tests, and for the visitor's own cut. */
    get side() { return side; }, get look() { return look; }, u, lamp, get wide() { return W; },
    off() { el.removeEventListener('click', choose); range?.removeEventListener('input', typed); el.parentElement.classList.remove('is-lamp'); dark.dispose(); rough.dispose(); wipe.material.dispose(); caster.geometry.dispose(); caster.material.dispose(); strike(scene, [...all, block]); },
  };
}
