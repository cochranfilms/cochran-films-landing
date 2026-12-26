/**
 * The titles of the visitor's film. The words stand up out of a dark plaster wall, and the only light on them is the film lamp,
 * moving the way they moved it in shot 1. At the end the last frame of their film is a print, up on the same wall.
 */
import { CanvasTexture, Color, Group, Mesh, MeshStandardMaterial, PerspectiveCamera, PlaneGeometry, PointLight, Scene, ShaderMaterial, Vector2, Vector3, Vector4 } from 'three';
import { clamp, mix, smooth } from '../mark.js';
import { fixture, LOOKS } from './lights.js';
import { LIGHT } from './relief.js';

const W = 720; const H = 1280; const TALL = H / W; // the wall is two units wide
const GOLD = '#ffb200'; const WHITE = '#fff4e2';

/** Words on the wall. Each line is as big as its width allows. @param {{ text: string, size: number, color?: string, font?: string, weight?: number }[]} lines */
function write(ctx, lines, middle, gap = 0.12) {
  ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H); ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
  const set = lines.map((l) => { const font = l.font || 'Poppins'; const face = (s) => `${l.weight || 800} ${s}px ${font}, system-ui, sans-serif`; ctx.font = face(100); const wide = ctx.measureText(l.text).width; const size = Math.min(l.size, (W * 0.84 * 100) / Math.max(1, wide)); return { ...l, size, face: face(size) }; });
  const tall = set.reduce((s, l, i) => s + l.size * 0.74 + (i ? Math.max(l.size, set[i - 1].size) * gap + 16 : 0), 0);
  let y = H * middle - tall / 2;
  set.forEach((l, i) => { if (i) y += Math.max(l.size, set[i - 1].size) * gap + 16; y += l.size * 0.74; ctx.font = l.face; ctx.fillStyle = l.color || WHITE; ctx.fillText(l.text, W / 2, y); });
}
/** A name in one line, or two if that lets it be bigger. */
export function credit(name) {
  const clean = name.replace(/\s+/g, ' ').trim(); const words = clean.split(' ');
  if (words.length < 2 || clean.length < 9) return [clean];
  let cut = 1; let least = 1e9; for (let i = 1; i < words.length; i += 1) { const d = Math.max(words.slice(0, i).join(' ').length, words.slice(i).join(' ').length); if (d < least) { least = d; cut = i; } }
  return [words.slice(0, cut).join(' '), words.slice(cut).join(' ')];
}

export default async function card({ phone }) {
  await Promise.race([Promise.all([document.fonts?.load(`800 100px Poppins`), document.fonts?.load(`600 60px Inter`)]).catch(() => {}), new Promise((go) => { setTimeout(go, 1500); })]);
  const scene = new Scene(); scene.background = new Color(0.0012, 0.001, 0.0008); const camera = new PerspectiveCamera(24, W / H, 0.05, 30);
  const pages = ['title', 'end'].map(() => { const c = document.createElement('canvas'); c.width = W; c.height = H; const t = new CanvasTexture(c); t.colorSpace = ''; t.anisotropy = 4; return { ctx: /** @type {CanvasRenderingContext2D} */ (c.getContext('2d')), t }; });
  const u = { uWords: { value: pages[0].t }, uLamp: { value: new Vector3(0, 0.7, 0.5) }, uTint: { value: new Vector3(...LOOKS.warm) }, uPower: { value: 1 }, uUp: { value: 1 }, uAim: { value: new Vector2(0, -0.2) }, uPrint: { value: null }, uBox: { value: new Vector4(0, 0, 0, 0) }, uTilt: { value: new Vector2(1, 0) }, uFill: { value: 0 } };
  const wall = new Mesh(new PlaneGeometry(6, 8), new ShaderMaterial({ uniforms: u, toneMapped: false, defines: { STEPS: phone ? 18 : 30 },
    vertexShader: 'varying vec2 vP; void main(){ vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `uniform sampler2D uWords, uPrint; uniform vec3 uLamp, uTint; uniform float uPower, uUp, uFill; uniform vec4 uBox; uniform vec2 uTilt, uAim; varying vec2 vP; ${LIGHT}
const vec2 HALF = vec2(1., ${TALL.toFixed(5)}); const float RISE = .05;
float n1(vec2 p){ vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hash(i), hash(i + vec2(1., 0.)), f.x), mix(hash(i + vec2(0., 1.)), hash(i + vec2(1., 1.)), f.x), f.y); }
float skim(vec2 p){ return n1(p * 7.) * .5 + n1(p * 19. + 3.) * .3 + n1(p * 61.) * .2; }
vec3 ink(vec2 p, float l){ vec2 k = p / HALF * .5 + .5; vec2 e = step(vec2(0.), k) * step(k, vec2(1.)); return textureLod(uWords, k, l).rgb * e.x * e.y; }
float high(vec2 p, float l){ vec3 c = ink(p, l); return max(c.r, max(c.g, c.b)) * uUp; }
/** Outside of the print is more than 0. */
float sheet(vec2 p, float grow){ vec2 d = abs(mat2(uTilt.x, -uTilt.y, uTilt.y, uTilt.x) * (p - uBox.xy)) - uBox.zw - grow; return max(d.x, d.y); }
void main(){
  float e = .0045; float h = high(vP, 1.); vec2 g = vec2(high(vP + vec2(e, 0.), 1.4) - high(vP - vec2(e, 0.), 1.4), high(vP + vec2(0., e), 1.4) - high(vP - vec2(0., e), 1.4)) / (2. * e) * RISE;
  float bump = .006; vec2 w = vec2(skim(vP + vec2(bump, 0.)) - skim(vP - vec2(bump, 0.)), skim(vP + vec2(0., bump)) - skim(vP - vec2(0., bump))) * .55;
  float top = smoothstep(.35, .75, h); vec3 n = normalize(vec3(-g * .9 - w * mix(1., .12, top), 1.));
  float z = h * RISE; vec3 to = uLamp - vec3(vP, z); float d2 = dot(to, to); vec3 l = to / sqrt(d2);
  // What stands between here and the lamp. The further off it is, the softer its edge
  float shut = 0.; vec2 dir = to.xy / to.z; float reach = min(length(to.xy), .62); float jig = hash(gl_FragCoord.xy * .37);
  if (reach > .001) for (int i = 0; i < STEPS; i++) { float s = (float(i) + jig) / float(STEPS); s = s * s * reach; float ray = z + s / length(dir) ; float over = high(vP + normalize(to.xy) * s, 1. + s * 5.) * RISE - ray; shut = max(shut, smoothstep(0., .004 + s * .035, over)); }
  float lit = 1. - shut;
  vec3 c = ink(vP, 0.); float m = max(c.r, max(c.g, c.b)); vec3 paint = lin(c / max(m, .02)); vec3 wall = vec3(.105, .098, .09) * (.8 + .4 * skim(vP * 1.7)); vec3 base = mix(wall, paint * .86, top);
  vec3 down = normalize(vec3(uAim, 0.) - uLamp); float cone = dot(-l, down); float pool = uPower * (.5 / (.3 + d2) * smoothstep(.45, 1., cone) * 2.6 + .012);
  float gloss = pow(max(0., dot(n, normalize(l + vec3(0., 0., 1.)))), 40.) * .1 * (.3 + top);
  vec3 o = (base * max(0., dot(n, l)) + gloss) * pool * lit;
  if (uBox.z > .001) {
    float edge = sheet(vP, 0.); vec2 q = mat2(uTilt.x, -uTilt.y, uTilt.y, uTilt.x) * (vP - uBox.xy); float px = fwidth(vP.x);
    vec2 away = -to.xy / to.z * .05; float gap = sheet(vP - away, 0.); o *= mix(1., smoothstep(-.015, .05, gap), 1. - uFill); // the shadow it throws
    vec2 k = q / uBox.zw; float rim = .055 * (1. - uFill); vec2 kk = q / (uBox.zw - rim); float at = (uBox.z - rim) / (uBox.w - rim) / (HALF.x / HALF.y); // the whole frame is as wide as the paper; its top and bottom give a little
    vec3 pic = lin(texture2D(uPrint, vec2(kk.x, kk.y / max(1., at)) * .5 + .5).rgb); float inside = smoothstep(px, -px, max(abs(q.x) - uBox.z + rim, abs(q.y) - uBox.w + rim));
    vec3 paper = vec3(.86, .84, .79); vec3 lightp = mix(pool * uTint * .62 + .03, vec3(1.), uFill); vec3 p = mix(paper * lightp, pic * mix(max(lightp * 1.15, vec3(.0)), vec3(1.), uFill), inside);
    o = mix(o * uTint, p, smoothstep(px, -px, edge)); gl_FragColor = vec4(out1(o), 1.); return;
  }
  gl_FragColor = vec4(out1(o * uTint), 1.);
}` })); scene.add(wall);
  /* The lamp itself, hanging in front of the wall */
  const { head, stand } = fixture(); const iron = new MeshStandardMaterial({ vertexColors: true, roughness: 0.46, metalness: 0.35, side: 2 }); const lamp = new Group(); const aimed = new Mesh(head, iron); lamp.add(aimed, new Mesh(stand, iron)); lamp.scale.setScalar(1.75); scene.add(lamp);
  const bounce = new PointLight(0xffffff, 0.5, 3, 2); scene.add(bounce); const AT = new Vector3();

  let told = '';
  return {
    scene, camera, textures: () => pages.map((p) => p.t),
    /** What it says. The name is only ever drawn, right here, on this device. */
    write(name) {
      const who = name.trim() || 'you'; if (who === told) return; told = who;
      write(pages[0].ctx, [{ text: 'A', size: 62, weight: 700 }, { text: 'Cochran', size: 190, color: GOLD }, { text: 'Films', size: 190, color: GOLD }, { text: 'picture', size: 74, weight: 700 }], 0.555);
      write(pages[1].ctx, [{ text: 'Directed by', size: 50, weight: 700 }, ...credit(who).map((text) => ({ text, size: 118, color: GOLD }))], 0.79, 0.16);
      pages.forEach((p) => { p.t.needsUpdate = true; });
    },
    /** @param {{ end?: boolean, k: number, lamp: number[], look: string, power: number, print?: any, pull?: number, up?: number }} o */
    pose({ end = false, k, lamp: [x, y], look, power, print = null, pull = 1, up = 1 }) {
      u.uWords.value = pages[end ? 1 : 0].t; u.uUp.value = up; u.uPower.value = power; const t = LOOKS[look] || LOOKS.warm; u.uTint.value.set(t[0], t[1], t[2]);
      const z = end ? 1.25 : 0.95; const lx = mix(-0.8, 0.8, clamp(x)); const ly = end ? 0.35 : mix(1.12, 0.86, clamp(y * 2 + 0.3));
      u.uLamp.value.set(lx, ly, z); u.uAim.value.set(lx * 0.3, end ? -0.1 : -0.3);
      // Seen past the lamp: it hangs a little nearer than where its light lands, and never in front of a word
      lamp.position.set(lx * 0.8, (ly + 0.12) * 0.93, z + 0.06); aimed.lookAt(AT.set(lx * 1.35, ly * 2.1, 2.4)); lamp.visible = !end; bounce.position.set(lx * 0.6, ly - 0.45, 0.5); bounce.color.setRGB(t[0], t[1], t[2]); bounce.intensity = power * 0.5;
      u.uPrint.value = print; const s = smooth(0, 1, pull); u.uFill.value = print ? 1 - smooth(0, 0.35, pull) : 0;
      if (print) { u.uBox.value.set(0, mix(0, 0.52, s), mix(1, 0.62, s), mix(TALL, 0.93, s)); const a = -0.045 * s; u.uTilt.value.set(Math.cos(a), Math.sin(a)); } else u.uBox.value.set(0, 0, 0, 0);
      const far = TALL / Math.tan((camera.fov * Math.PI) / 360); camera.position.set(0, 0, far * (end ? 1 : mix(1.035, 0.985, k))); camera.lookAt(0, 0, 0); camera.updateMatrixWorld();
    },
    off() { pages.forEach((p) => p.t.dispose()); wall.geometry.dispose(); wall.material.dispose(); head.dispose(); stand.dispose(); iron.dispose(); },
  };
}
