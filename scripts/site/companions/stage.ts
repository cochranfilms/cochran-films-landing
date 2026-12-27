import { at, cross, inverse, mul, size, sub, times, unit, type Mat, type Vec } from './math';
import { RINGS, SIDES, type Drawing } from './rig';

/**
 * Draws the characters. There is one of these for the whole page, however many places they stand in:
 * it draws each one in turn and copies the picture to its spot. The light is the light the approved
 * pictures were made with, so the living ones look the same.
 */

type Part = { center: Vec; size: number; vao: WebGLVertexArrayObject; ranges: [string | Paint, number, number][] };
export type Shot = { span: number; cz: number; cx: number; elev: number; wide: number; box: readonly [number, number, number, number] };

/** color, how rough, how much it glows, how shiny, and what is special about it. */
export type Paint = { color: Vec; rough: number; glow: number; shine: number; kind: number; mark?: [number, number, number, number, number] };
const lin = (hex: string): Vec => [1, 3, 5].map((i) => { const c = parseInt(hex.slice(i, i + 2), 16) / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; }) as Vec;
const KIND = { plain: 0, mark: 1, screen: 2, lens: 3, heel: 4, ridged: 5 };
const paint = (hex: string, rough: number, glow = 0, shine = 0.5, kind = 0, mark?: Paint['mark']): Paint => ({ color: lin(hex), rough, glow, shine, kind, mark });
/** A color for something made in code. With a `mark`, the CC monogram sits flat on it. */
export const painted = (hex: string, rough: number, glow = 0, shine = 0.5, mark?: Paint['mark']): Paint => paint(hex, rough, glow, shine, mark ? KIND.mark : KIND.plain, mark);
/** Something made in code, not read from a file. `light` is how open a point is to the sky, from 0 to 1. */
export type Mesh = { points: number[]; normals: number[]; light: number[]; along: number[]; index: number[]; ranges: [Paint, number, number][] };
const PAINTS: Record<string, Paint> = {
  torso: paint('#1f1e21', 0.5, 0, 0.42, KIND.mark, [0, 0, 1.95, 1.72, 1]),
  panel: paint('#1b1a1d', 0.52, 0, 0.4, KIND.mark, [1, -0.62, 2.92, 1.62, -1]),
  screen: paint('#141416', 0.6, 0, 0.12, KIND.screen),
  glass: paint('#0a0a0c', 0.3, 0, 0.3, KIND.lens),
  heel: paint('#f2efec', 0.6, 0, 0.3, KIND.heel),
  white: paint('#f2efec', 0.6, 0, 0.3), black: paint('#1f1e21', 0.5, 0, 0.42), cam: paint('#1f1e21', 0.5, 0, 0.42),
  blue: paint('#0025cc', 0.46, 0.1, 0.35), groove: paint('#111113', 0.8), hub: paint('#1a191b', 0.6), paper: paint('#fbfaf9', 0.6), grey: paint('#c9cbd6', 0.6),
  spark: paint('#fbf8f6', 0.4, 0.5), eye: paint('#0025cc', 0.5, 0.48, 0.04),
  sky0: paint('#a9b8ff', 0.7), hill0: paint('#0025cc', 0.7), sky1: paint('#d7dcff', 0.7), hill1: paint('#5b6fd8', 0.7), sky2: paint('#8b97e8', 0.7), hill2: paint('#101a5c', 0.7),
  sleeve: paint('#1f1e21', 0.5, 0, 0.42, KIND.ridged),
};

/** place, color times strength, and how wide the lamp is. */
const lamp = (place: Vec, wide: number, watts: number, color: Vec) => ({ place, wide, light: times(color, watts / Math.PI ** 2) });
const KEY = lamp([-13, -20, 24], 13, 3900, [1, 0.985, 0.97]);
const FILL = lamp([17, -16, 10], 12, 820, [0.95, 0.96, 1]);
const LIGHTS = {
  light: { sky: [0.31, 0.306, 0.303], lamps: [KEY, FILL, lamp([3, 16, 20], 10, 3000, [1, 1, 1]), lamp([-16, 9, 12], 7, 2600, [1, 1, 1]), lamp([16, 8, 11], 7, 2600, [1, 1, 1])] },
  dark: { sky: [0.2448, 0.272, 0.34], lamps: [KEY, FILL, lamp([-13, 13, 16], 8, 11000, [0.58, 0.71, 1]), lamp([15, 13, 13], 8, 11000, [0.55, 0.69, 1]), lamp([0, 0, 40], 1, 0, [0, 0, 0])] },
} as const;

const VERTEX = `#version 300 es
layout(location=0) in vec3 aP; layout(location=1) in vec4 aN; layout(location=2) in float aL;
uniform mat4 uM, uV, uS; uniform mat3 uR; uniform vec4 uQ; uniform float uTube;
out vec3 vW, vN, vO; out float vA, vL; out vec4 vS;
void main(){
  vec3 o = uTube > .5 ? aP : uQ.xyz + aP * uQ.w; vec4 w = uM * vec4(o, 1.);
  vO = o; vW = w.xyz; vN = uR * aN.xyz; vA = uTube > .5 ? 1. : aN.w; vL = aL; vS = uS * w; gl_Position = uV * w;
}`;
const FRAGMENT = `#version 300 es
precision highp float; precision highp sampler2DShadow;
in vec3 vW, vN, vO; in float vA, vL; in vec4 vS; out vec4 o;
uniform vec3 uColor, uEye, uSky; uniform vec4 uMat; uniform vec4 uMark; uniform float uMarkSide; uniform sampler2D uTex; uniform sampler2DShadow uShade;
uniform mat3 uR; uniform float uFine; uniform vec4 uLamp[5]; uniform vec3 uLit[5]; uniform vec4 uEyes[4]; uniform vec4 uLens; uniform float uLid;
float bend(vec2 p, vec2 A, vec2 B, vec2 C){
  // How far a point is from a bent line. Sixteen short pieces are enough at this size.
  float d = 9.; vec2 a = A;
  for(int i=1;i<=16;i++){ float t=float(i)/16.; float u=1.-t,m=.7*t*u; vec2 b=(A*u*u+B*m+C*t*t)/(u*u+m+t*t); vec2 e=b-a,q=p-a; d=min(d,length(q-e*clamp(dot(q,e)/max(dot(e,e),1e-6),0.,1.))); a=b; }
  return d;
}
float shade(vec3 n){
  vec3 p = vS.xyz / vS.w; float bias = .0016 + .003 * (1. - max(dot(n, normalize(uLamp[0].xyz - vW)), 0.)), s = 0.;
  float a = 6.283 * fract(52.98 * fract(dot(gl_FragCoord.xy, vec2(.0671, .00584))));
  for(int i=0;i<8;i++){ float r = sqrt((float(i)+.5)/8.)*.024, t = a + float(i)*2.4; s += texture(uShade, vec3(p.xy + r*vec2(cos(t),sin(t)), p.z - bias)); }
  return s / 8.;
}
float h3(vec3 p){ p = fract(p*vec3(.1031,.1030,.0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y)*p.z); }
float nz(vec3 p){ vec3 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z); }
// A fine grain, like the real thing has. It fades out by itself when the character is small, so it never sparkles.
vec3 grain(vec3 n, float size, float deep){
  float px = length(fwidth(vO))*size, on = 1. - smoothstep(.25, .8, px);
  float h = on > 0. ? nz(vO*size)*deep*on : 0.; vec3 a = dFdx(vW), b = dFdy(vW), ra = cross(b, n), rb = cross(n, a); float det = dot(a, ra);
  vec3 g = sign(det)*(dFdx(h)*ra + dFdy(h)*rb); return normalize(abs(det)*n - g);
}
void main(){
  vec3 n = normalize(vN), v = normalize(uEye - vW), c = uColor; float edge = dot(n, v); if(edge < 0.) n = normalize(n - v*edge);
  float rough = uMat.x, glow = uMat.y, shine = uMat.z, ao = vA; int kind = int(uMat.w + .5); vec3 lit = uColor, extra = vec3(0.); vec3 n0 = n, lv = normalize(transpose(uR)*v);
  float pale = step(.7, uColor.r), dark = step(uColor.r, .05)*step(uColor.b, .05), touch = uFine > .5 ? nz(vO*1.3) : .5;
  if(uFine > .5 && kind != 2 && kind != 3) n = grain(n, dark > .5 ? 17. : 26., dark > .5 ? .0034 : .0022);
  rough += (touch - .5)*.16; c *= 1. + (touch - .5)*mix(.14, .02, pale);
  if(kind == 1){ // the CC mark, part of the surface. It has no square around it: outside the letters the picture is black.
    vec2 uv = uMark.x < .5 ? vec2(vO.x, vO.z) : vec2(vO.y, vO.z); float side = uMark.x < .5 ? vO.y : vO.x;
    uv = vec2(.5 + uMarkSide*(uv.x - uMark.y)/(uMark.w*MARKW), .5 - (uv.y - uMark.z)/uMark.w);
    // Its size on screen is worked out for every dot, never inside a check. Graphics cards may guess it wrong there, and drew a frame around the mark.
    vec2 dx = dFdx(uv), dy = dFdy(uv); float t = textureGrad(uTex, uv, dx, dy).r, big = 1./(256.*max(max(length(dx), length(dy)), 1e-6));
    t = clamp((t - .5)*max(big, 1.) + .5, 0., 1.); // up close the edge stays sharp
    if(side < 0.) c = mix(c, vec3(.921,.896,.880), t);
  } else if(kind == 2){ // Byte's eyes
    float a = bend(vO.xz, uEyes[0].xy, uEyes[0].zw, uEyes[1].xy) - uEyes[1].z, b = bend(vO.xz, uEyes[2].xy, uEyes[2].zw, uEyes[3].xy) - uEyes[3].z;
    float d = min(a, b), w = fwidth(d) + .01, k = 1. - smoothstep(-w, w, d); // outside the check, for the same reason as the mark
    if(vO.y < -1.9){
      lit = vec3(0., .028, .86); c = mix(vec3(.0016), vec3(0.), k); glow = k + .10*exp(-max(d,0.)*4.5)*(1.-k); shine = .04;
      // Glass in front of the eyes. The window slides across it when the head turns.
      vec2 q = vO.xz + vec2(lv.x*1.5 - .30, lv.z*.6); float sw = (2.35 - q.y)/3.05, u = (q.x + 2.95 + .75*sw)/2.4;
      float pane = smoothstep(0., .09, u)*(1. - smoothstep(.91, 1., u))*(1. - smoothstep(.5, 1., sw)), bars = min(1. - .7*exp(-pow((u - .5)/.03, 2.)), 1. - .7*exp(-pow((sw - .46)/.026, 2.)));
      extra = vec3(.92,.96,1.)*(.105*pane*max(bars, 0.)*(1.15 - .75*sw) + .008 + .006*smoothstep(0., -2., q.y) + .30*pow(1. - clamp(dot(n0,v),0.,1.), 5.));
    }
  } else if(kind == 3){ // The Operator's eye: pupil, spark, and lids that close like a shutter
    vec2 p = vO.xz; float w = fwidth(p.x) + fwidth(p.y) + .004;
    // Real glass: dark rings go inside, the pupil sits behind the front, and the room shines on top.
    vec2 slide = lv.xz/max(-lv.y, .35), in2 = p - slide*.55, pu = p - slide*.22; float rr = length(in2), rings = 0.;
    for(int i=0;i<4;i++){ float R = 1.62 - .21*float(i); rings += exp(-pow((rr - R)/.045, 2.))*(.35 + .65*clamp(dot(in2/max(rr,.01), vec2(.45,-.89)), 0., 1.)); }
    c = mix(vec3(.010,.014,.030), vec3(.003,.004,.008), smoothstep(.5, 1.7, rr)) + vec3(.020,.026,.044)*rings;
    vec2 ip = pu - uLens.xy; float ir = length(ip), k = 1. - smoothstep(-w, w, ir - uLens.z), R1 = min(1.5, uLens.z*1.5), iris = (1. - smoothstep(-w, w, ir - R1))*(1. - k);
    float blade = fract(atan(ip.y, ip.x)*1.4324 + ir*.55); c = mix(c, vec3(.024,.031,.080)*(.72 + .75*blade), iris); c = mix(c, vec3(.0003), k); rough = mix(.35, .25, k);
    vec2 wi = p - vec2(-1.0,.60) - lv.xz*.18; wi = mat2(.913,.407,-.407,.913)*wi; wi.x += .22*wi.y*wi.y; vec2 we = abs(wi)/vec2(.24,.40); float win = (1. - smoothstep(.72, 1., we.x))*(1. - smoothstep(.72, 1., we.y))*(1. - .75*exp(-wi.y*wi.y/.0011))*(.6 + .5*wi.y);
    vec2 wo = p - vec2(.93,-.93) - lv.xz*.10; wo = mat2(.75,.66,-.66,.75)*wo; vec2 wq = abs(wo)/vec2(.20,.075); win += .28*(1. - smoothstep(.6, 1., wq.x))*(1. - smoothstep(.6, 1., wq.y));
    extra = vec3(.62,.76,1.)*(.24*win + .20*pow(1. - clamp(dot(n,v),0.,1.), 3.) + .005*(1.-k));
    vec2 g = p - (vec2(.62) + uLens.xy*.5); g = mat2(.951,.309,-.309,.951)*g; float s = 1. - smoothstep(-w*2., w*2., length(g/vec2(.33,.42)) - 1.);
    c = mix(c, vec3(.965,.939,.921), s); lit = vec3(.965,.939,.921); glow = .5*s;
    float top = 1.75 - uLens.w*2.05 - .10*p.x*p.x*uLens.w, low = -1.8 + uLens.w*1.45 + uLid*1.0 + .16*(1.-p.x*p.x/3.)*(uLid+uLens.w), e = min(top - p.y, p.y - low), z = 1. - smoothstep(-w, w, e);
    if(uLens.w + uLid > .001){ c = mix(c, vec3(.0194,.0176,.0203), z); glow *= 1. - z; extra *= 1. - z; rough = mix(rough, .5, z); ao *= mix(1., clamp(.35 + e*1.6, .35, 1.), (1.-z)); }
  } else if(kind == 4){ { float seam = vO.y - vO.z*.75 + .28, wd = fwidth(vO.x) + fwidth(vO.y) + fwidth(vO.z), heel = smoothstep(-wd, wd, seam)*(1. - smoothstep(1.62 - wd, 1.62 + wd, vO.z));
    c = mix(c, vec3(0., .0185, .604), heel); vec3 q = normalize(transpose(uR)*n0); vec2 th = (abs(q.x) > .6 ? vO.yz : abs(q.z) > .55 ? vO.xy : vO.xz)*11.;
    float near = 1. - smoothstep(.25, .6, wd*11.); if(near > 0.){ vec2 f = abs(sin(th*3.1416)); float over = mod(floor(th.x) + floor(th.y), 2.), hh = mix(f.y*(.55 + .45*f.x), f.x*(.55 + .45*f.y), over); c *= 1. - near*.34*(1. - smoothstep(.1, .75, hh)); }
    float t1 = 1. - smoothstep(.022, .022 + wd, abs(seam - .085)), a1 = 1. - smoothstep(.62, .72, abs(fract(vO.z*5.4)*2. - 1.)), t2 = 1. - smoothstep(.010, .010 + wd*.8, abs(vO.z - .84)), a2 = 1. - smoothstep(.55, .75, abs(fract(atan(vO.x, vO.y + .5)*8.)*2. - 1.));
    float crisp = 1. - smoothstep(.05, .13, wd); c = mix(c, vec3(.80,.78,.76), t1*a1*crisp*step(vO.z, 1.6)); c *= 1. - .34*t2*(1. - heel)*mix(.3, a2, crisp); rough = .85; shine *= .5; }
  } else if(kind == 5){ float g = exp(-pow((mod(vL, .92) - .46)/.05, 2.)); ao *= 1. - .6*g; }
  float sh = dot(n, uLamp[0].xyz - vW) > -2. ? shade(n) : 0., nv = clamp(dot(n, v), 0., 1.); vec3 d = uSky*mix(ao, ao*ao*.4 + ao*.6, .5), sp = vec3(0.); float f0 = .08*shine;
  for(int i=0;i<5;i++){
    vec3 l = uLamp[i].xyz - vW; float r2 = dot(l,l), dist = sqrt(r2); l /= dist;
    float wrap = uLamp[i].w*.5/dist, nl = clamp((dot(n,l) + wrap*.35)/(1. + wrap*.35), 0., 1.), face = clamp(dot(normalize(uLamp[i].xyz - vec3(0.,0.,6.)), l), 0., 1.);
    if(nl <= 0.) continue;
    vec3 e = uLit[i]*face/r2 * (i == 0 ? sh*mix(.75,1.,ao) : mix(1., ao, .85)*smoothstep(-.05, .3, edge));
    d += e*mix(vec3(nl), pow(vec3(nl), vec3(.86,.95,1.)), pale); e *= smoothstep(0., .35, nv); vec3 h = normalize(l + v); float a = min(1., rough*rough + wrap*.55), a0 = rough*rough, nh = clamp(dot(n,h),0.,1.), vh = clamp(dot(v,h),0.,1.);
    float D = a0*a0/pow(nh*nh*(a*a - 1.) + 1., 2.) * (a*a)/(a0*a0) * pow(a0/a, 2.), k = (rough+1.)*(rough+1.)/8., G = .25/((nl*(1.-k)+k)*(nv*(1.-k)+k));
    sp += e*clamp(dot(n,l),0.,1.)*D*G*(f0 + (1.-f0)*pow(1.-vh, 5.));
  }
  { // The soft boxes of a photo studio, seen in a matte surface: big, blurred and only where they would be.
    dark *= 1. - smoothstep(.03, .3, c.r); vec3 rf = reflect(-v, normalize(mix(n0, n, .35))), kd = normalize(uLamp[0].xyz - vec3(0.,0.,6.)); d *= mix(vec3(1.), vec3(.62), dark);
    if(kind != 2 && kind != 3) extra += dark*ao*(vec3(1.,.97,.93)*.050*smoothstep(.15, 1., dot(rf, kd))*mix(.4, 1., sh) + vec3(.8,.88,1.)*.045*pow(1.-nv, 2.)*smoothstep(.2, .9, rf.y));
    d *= mix(vec3(1.), mix(vec3(.80,.83,.90), vec3(1.05,1.04,1.02), smoothstep(-.35, .6, dot(n, kd))), pale); }
  float fr = f0 + (max(1.-rough, f0) - f0)*pow(1.-nv, 5.); vec3 x = c*d + sp + uSky*fr*ao*.9 + uSky*ao*dark*.035*pow(1.-nv, 2.5) + lit*glow + extra + dark*step(uSky.r + .04, uSky.b)*ao*vec3(.20,.34,1.)*(.115*pow(1.-nv, 2.6) + .0015); // what the eye sees
  x = mix(12.92*x, 1.055*pow(max(x, vec3(0.)), vec3(1./2.4)) - .055, step(.0031308, x)); o = vec4(clamp(x, 0., 1.), 1.);
}`;
const FLOOR_VERTEX = `#version 300 es
uniform mat4 uV, uS; uniform vec4 uBox; out vec2 vP; out vec4 vS; void main(){ vec2 q = vec2(gl_VertexID & 1, gl_VertexID >> 1); vP = mix(uBox.xy, uBox.zw, q); vec4 w = vec4(vP, 0., 1.); vS = uS*w; gl_Position = uV*w; }`;
const FLOOR_FRAGMENT = `#version 300 es
precision highp float; precision highp sampler2DShadow; in vec2 vP; in vec4 vS; out vec4 o; uniform vec4 uFeet[4]; uniform sampler2DShadow uShade; uniform float uDeep; uniform vec2 uSpan;
void main(){ float a = 0.; for(int i=0;i<4;i++){ vec4 f = uFeet[i]; if(f.w <= 0.) continue; vec2 d = vP - f.xy; float up = f.z; a += (1.-a)*.72*exp(-dot(d,d)*vec2(.62).x/(1.+up*1.5))/(1.+up*2.2); a += (1.-a)*.14*exp(-dot(d,d)*.16); }
  vec2 e = abs(vP - vec2(0.,1.))/uSpan; float in_ = 1. - smoothstep(.5, 1., max(e.x,e.y)); if(in_ <= 0. && a < .004) discard;
  vec3 p = vS.xyz/vS.w; float s = 0., t0 = 6.283*fract(52.98*fract(dot(gl_FragCoord.xy, vec2(.0671,.00584)))); if(in_ > 0.) for(int i=0;i<6;i++){ float r = sqrt((float(i)+.5)/6.)*.05, t = t0 + float(i)*2.4; s += texture(uShade, vec3(p.xy + r*vec2(cos(t),sin(t)), p.z - .002)); }
  a += (1.-a)*.20*(1. - s/6.)*in_; o = vec4(0., 0., .01, clamp(a*uDeep, 0., 1.)); }`;
const SHADOW_FRAGMENT = `#version 300 es
precision mediump float; void main(){}`;

const SHADOW = 512;
/** Under this height in dots nobody can see the grain or the weave, so they are not worked out. */
const SEEN = 480;
const LENS = 85 / 36;

/** Thrown when this browser or this device can't draw them well. The moving pictures are used instead. */
export class CannotDraw extends Error {}

/** How the camera sees a spot, with the room around it. Its own part, so a check can ask if a hat still fits. */
export function cameraFor(shot: Shot, spare: { x: number; y: number; up: number }) {
  const away = shot.span * LENS * Math.max(1, shot.wide);
  const tilt = (shot.elev * Math.PI) / 180;
  const eye: Vec = [shot.cx, -away * Math.cos(tilt), shot.cz + away * Math.sin(tilt)];
  const tall = 0.5 / LENS / Math.max(1, shot.wide);
  const [x0, y0, x1, y1] = shot.box;
  const [mx, my, mu] = [(x1 - x0) * spare.x, (y1 - y0) * spare.y, (y1 - y0) * spare.up];
  const X = (x: number) => (x * 2 - 1) * tall * shot.wide;
  const Y = (y: number) => (1 - y * 2) * tall;
  return { eye, sees: mul(frustum(X(x0 - mx), X(x1 + mx), Y(y1 + my), Y(y0 - mu), away - 14, away + 14), lookAt(eye, [shot.cx, 0, shot.cz])) };
}

export class Stage {
  readonly canvas: HTMLCanvasElement;
  private gl: WebGL2RenderingContext;
  private program: WebGLProgram;
  private shadowProgram: WebGLProgram;
  private at = new Map<string, WebGLUniformLocation | null>();
  private parts = new Map<string, Part>();
  private shadow: WebGLFramebuffer;
  private shadowMap: WebGLTexture;
  private tube: { vao: WebGLVertexArrayObject; buffer: WebGLBuffer; data: Float32Array; count: number };
  lost = false;
  /** The finest details. The first thing to go when a device can't keep up. */
  fine = true;
  private floor!: WebGLProgram;
  private floorAt = new Map<string, WebGLUniformLocation | null>();

  /** `anyway` is for checks on machines without a graphics card. */
  constructor(anyway = false) {
    this.canvas = document.createElement('canvas');
    this.canvas.width = this.canvas.height = 16;
    const gl = this.canvas.getContext('webgl2', { alpha: true, antialias: true, premultipliedAlpha: true, powerPreference: 'low-power', failIfMajorPerformanceCaveat: !anyway });
    if (!gl) throw new CannotDraw('No WebGL 2');
    this.gl = gl;
    this.canvas.addEventListener('webglcontextlost', () => { this.lost = true; });
    const make = (fragment: string, markWide: string) => {
      const program = gl.createProgram()!;
      for (const [type, text] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, fragment.replace('MARKW', markWide)]] as const) {
        const shader = gl.createShader(type)!;
        gl.shaderSource(shader, text);
        gl.compileShader(shader);
        gl.attachShader(program, shader);
        gl.deleteShader(shader);
      }
      gl.linkProgram(program);
      return program;
    };
    this.program = make(FRAGMENT, MARK_WIDE);
    this.shadowProgram = make(SHADOW_FRAGMENT, MARK_WIDE);
    { const p = gl.createProgram()!; for (const [type, text] of [[gl.VERTEX_SHADER, FLOOR_VERTEX], [gl.FRAGMENT_SHADER, FLOOR_FRAGMENT]] as const) { const x = gl.createShader(type)!; gl.shaderSource(x, text); gl.compileShader(x); gl.attachShader(p, x); } gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error('floor ' + gl.getProgramInfoLog(p)); this.floor = p; }

    this.shadowMap = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, this.shadowMap);
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT16, SHADOW, SHADOW);
    for (const [k, value] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE]]) gl.texParameteri(gl.TEXTURE_2D, k, value);
    this.shadow = gl.createFramebuffer()!;
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.shadow);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, this.shadowMap, 0);
    gl.drawBuffers([gl.NONE]);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);

    // One buffer for every arm and leg, filled again for each one.
    const vao = gl.createVertexArray()!;
    gl.bindVertexArray(vao);
    const data = new Float32Array(RINGS * SIDES * 7);
    const buffer = gl.createBuffer()!;
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, data.byteLength, gl.DYNAMIC_DRAW);
    [3, 3, 1].forEach((n, i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, 28, [0, 12, 24][i]); });
    const index: number[] = [];
    for (let r = 0; r < RINGS - 1; r++) for (let s = 0; s < SIDES; s++) {
      const [a, b, c, d] = [r * SIDES + s, r * SIDES + ((s + 1) % SIDES), (r + 1) * SIDES + ((s + 1) % SIDES), (r + 1) * SIDES + s];
      index.push(a, b, c, a, c, d);
    }
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(index), gl.STATIC_DRAW);
    this.tube = { vao, buffer, data, count: index.length };
    gl.bindVertexArray(null);
  }

  /** The graphics card gets its instructions ready off to the side, so the page never freezes for it. */
  async ready() {
    const { gl } = this;
    const quiet = gl.getExtension('KHR_parallel_shader_compile');
    const both = [this.program, this.shadowProgram];
    for (let i = 0; quiet && i < 600 && !both.every((p) => gl.getProgramParameter(p, quiet.COMPLETION_STATUS_KHR)); i++) await new Promise((next) => setTimeout(next, 16));
    for (const program of both) if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new CannotDraw(gl.getProgramInfoLog(program) || 'It does not start');
  }

  has(part: string) { return this.parts.has(part); }

  /** The mark. The smallest copy of it stops at 16 dots: the ones after that have no black edge left, and would color what is around it. */
  setMark(image: TexImageSource) {
    const gl = this.gl;
    const texture = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, gl.RED, gl.UNSIGNED_BYTE, image);
    gl.generateMipmap(gl.TEXTURE_2D);
    for (const [k, value] of [[gl.TEXTURE_MAX_LEVEL, 4], [gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, value);
  }

  /** Takes in a file of models: a small list of what is inside, then the points. */
  addParts(file: ArrayBuffer) {
    const gl = this.gl;
    const headBytes = new DataView(file).getUint32(0, true);
    const head = JSON.parse(new TextDecoder().decode(new Uint8Array(file, 4, headBytes))) as { mats: string[]; parts: Record<string, { o: Vec; s: number; n: number; p: number; q: number; i: number; r: [number, number, number][] }> };
    const start = 4 + headBytes;
    for (const [name, part] of Object.entries(head.parts)) {
      const vao = gl.createVertexArray()!;
      gl.bindVertexArray(vao);
      const fill = (target: number, bytes: number, length: number) => { gl.bindBuffer(target, gl.createBuffer()); gl.bufferData(target, new Uint8Array(file, start + bytes, length), gl.STATIC_DRAW); };
      fill(gl.ARRAY_BUFFER, part.p, part.n * 8);
      gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(0, 3, gl.UNSIGNED_SHORT, true, 8, 0);
      fill(gl.ARRAY_BUFFER, part.q, part.n * 4);
      gl.enableVertexAttribArray(1);
      gl.vertexAttribPointer(1, 4, gl.BYTE, true, 4, 0);
      fill(gl.ELEMENT_ARRAY_BUFFER, part.i, 2 * part.r.reduce((sum, r) => Math.max(sum, r[1] + r[2]), 0));
      this.parts.set(name, { center: part.o, size: part.s, vao, ranges: part.r.map(([m, from, count]) => [head.mats[m], from, count]) });
    }
    gl.bindVertexArray(null);
  }

  /** Takes in one thing made in code. Its points are where they are, so nothing has to be packed. */
  addMesh(name: string, { points, normals, light, along, index, ranges }: Mesh) {
    const gl = this.gl;
    const vao = gl.createVertexArray()!;
    gl.bindVertexArray(vao);
    const data = new Float32Array(light.length * 8);
    light.forEach((open, i) => { for (let k = 0; k < 3; k++) { data[i * 8 + k] = points[i * 3 + k]; data[i * 8 + 3 + k] = normals[i * 3 + k]; } data[i * 8 + 6] = open; data[i * 8 + 7] = along[i]; });
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
    [3, 4, 1].forEach((n, i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, 32, [0, 12, 28][i]); });
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(index), gl.STATIC_DRAW);
    gl.bindVertexArray(null);
    this.parts.set(name, { center: [0, 0, 0], size: 1, vao, ranges });
  }

  private u(name: string, program = this.program) {
    const key = `${program === this.program ? '' : 's:'}${name}`;
    if (!this.at.has(key)) this.at.set(key, this.gl.getUniformLocation(program, name));
    return this.at.get(key)!;
  }

  private fillTube(tube: Drawing['tubes'][number]) {
    const { data, buffer } = this.tube;
    const P = tube.points;
    let side: Vec | null = null;
    let k = 0;
    for (let i = 0; i < RINGS; i++) {
      const along = unit(sub(P[Math.min(i + 1, RINGS - 1)], P[Math.max(i - 1, 0)]));
      const guess: Vec = side ?? (Math.abs(along[2]) < 0.9 ? [0, 0, 1] : [0, 1, 0]);
      const d = guess[0] * along[0] + guess[1] * along[1] + guess[2] * along[2];
      side = unit(sub(guess, times(along, d)));
      const up = cross(along, side);
      for (let j = 0; j < SIDES; j++) {
        const [c, s] = [Math.cos((j / SIDES) * Math.PI * 2), Math.sin((j / SIDES) * Math.PI * 2)];
        const n: Vec = [side[0] * c + up[0] * s, side[1] * c + up[1] * s, side[2] * c + up[2] * s];
        data[k++] = P[i][0] + n[0] * tube.radius[i]; data[k++] = P[i][1] + n[1] * tube.radius[i]; data[k++] = P[i][2] + n[2] * tube.radius[i];
        data[k++] = n[0]; data[k++] = n[1]; data[k++] = n[2]; data[k++] = tube.length[i];
      }
    }
    this.gl.bindBuffer(this.gl.ARRAY_BUFFER, buffer);
    this.gl.bufferSubData(this.gl.ARRAY_BUFFER, 0, data);
  }

  private pass(drawings: Drawing[], program: WebGLProgram) {
    const gl = this.gl;
    const full = program === this.program;
    const dip = (p: Paint, tint?: Vec) => {
      gl.uniform3fv(this.u('uColor'), tint ?? p.color);
      gl.uniform4f(this.u('uMat'), p.rough, tint ? 0 : p.glow, p.shine, p.kind);
      if (p.mark) { gl.uniform4f(this.u('uMark'), p.mark[0], p.mark[1], p.mark[2], p.mark[3]); gl.uniform1f(this.u('uMarkSide'), p.mark[4]); }
    };
    for (const drawing of drawings) {
      if (full) {
        const e = drawing.eyes;
        gl.uniform4fv(this.u('uEyes'), [...e.slice(0, 7), 0, ...e.slice(7, 14), 0]);
        gl.uniform4f(this.u('uLens'), drawing.lens[0], drawing.lens[1], drawing.lens[2], drawing.lens[3]);
        gl.uniform1f(this.u('uLid'), drawing.lens[4]);
      }
      gl.uniform1f(this.u('uTube', program), 0);
      for (const item of drawing.items) {
        const part = this.parts.get(item.part);
        if (!part) continue;
        gl.uniformMatrix4fv(this.u('uM', program), false, item.m);
        gl.uniform4f(this.u('uQ', program), ...part.center, part.size);
        if (full) { const i = inverse(item.m); gl.uniformMatrix3fv(this.u('uR'), false, [i[0], i[4], i[8], i[1], i[5], i[9], i[2], i[6], i[10]]); }
        gl.bindVertexArray(part.vao);
        for (const [name, from, count] of part.ranges) {
          if (full) dip(typeof name === 'string' ? PAINTS[item.paint ?? name] ?? PAINTS.black : name, item.tint);
          gl.drawElements(gl.TRIANGLES, count, gl.UNSIGNED_SHORT, from * 2);
        }
      }
      gl.uniform1f(this.u('uTube', program), 1);
      gl.uniformMatrix4fv(this.u('uM', program), false, IDENTITY);
      if (full) gl.uniformMatrix3fv(this.u('uR'), false, [1, 0, 0, 0, 1, 0, 0, 0, 1]);
      gl.bindVertexArray(this.tube.vao);
      for (const tube of drawing.tubes) {
        if (full) dip(tube.ridged ? PAINTS.sleeve : PAINTS.black);
        this.fillTube(tube);
        gl.drawElements(gl.TRIANGLES, this.tube.count, gl.UNSIGNED_SHORT, 0);
      }
    }
  }

  /** Draws one spot. `spare` is extra room beside, below (`y`) and above (`up`), as a share of the picture, so a jump is never cut off. */
  render(drawings: Drawing[], shot: Shot, theme: 'light' | 'dark', width: number, height: number, spare: { x: number; y: number; up: number }) {
    const gl = this.gl;
    // Grows when a bigger spot needs it and never shrinks, so nothing is made again on every picture.
    if (this.canvas.width < width || this.canvas.height < height) {
      this.canvas.width = Math.max(this.canvas.width, width);
      this.canvas.height = Math.max(this.canvas.height, height);
    }
    const lights = LIGHTS[theme];
    const reach = shot.wide > 1 ? 15 : 10.5;
    const middle: Vec = [shot.wide > 1 ? 0 : 0.6, 0, 6.2];
    const sun = lookAt(KEY.place, middle);
    const far = size(sub(KEY.place, middle));
    const fromSun = mul(frustum(-reach / far, reach / far, -reach / far, reach / far, far - 18, far + 18), sun);

    gl.enable(gl.DEPTH_TEST);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.shadow);
    gl.viewport(0, 0, SHADOW, SHADOW);
    gl.clear(gl.DEPTH_BUFFER_BIT);
    gl.useProgram(this.shadowProgram);
    gl.uniformMatrix4fv(this.u('uV', this.shadowProgram), false, fromSun);
    this.pass(drawings, this.shadowProgram);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);

    const { eye, sees } = cameraFor(shot, spare);

    gl.viewport(0, this.canvas.height - height, width, height); // The top left corner, where the page copies it from.
    gl.enable(gl.SCISSOR_TEST);
    gl.scissor(0, this.canvas.height - height, width, height);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.useProgram(this.program);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, this.shadowMap);
    gl.activeTexture(gl.TEXTURE0);
    gl.uniform1i(this.u('uTex'), 0);
    gl.uniform1f(this.u('uFine'), this.fine && height >= SEEN ? 1 : 0);
    gl.uniform1i(this.u('uShade'), 1);
    gl.uniformMatrix4fv(this.u('uV'), false, sees);
    gl.uniformMatrix4fv(this.u('uS'), false, mul(HALF, fromSun));
    gl.uniform3fv(this.u('uEye'), eye);
    gl.uniform3fv(this.u('uSky'), lights.sky);
    gl.uniform4fv(this.u('uLamp'), lights.lamps.flatMap((l) => [...l.place, l.wide]));
    gl.uniform3fv(this.u('uLit'), lights.lamps.flatMap((l) => l.light));
    this.pass(drawings, this.program);
    { const feet: number[] = []; for (const d of drawings) for (const i of d.items) if (i.part === 'byte-boot' || i.part === 'op-shoe') { const f = i.part === 'byte-boot' ? .42 : .6; feet.push(i.m[12] - i.m[4]*f, i.m[13] - i.m[5]*f, i.m[14], 1); }
      while (feet.length < 16) feet.push(0); const P = this.floor, L = (n: string) => { if (!this.floorAt.has(n)) this.floorAt.set(n, gl.getUniformLocation(P, n)); return this.floorAt.get(n)!; }, half = shot.wide > 1 ? 9.5 : 6; gl.useProgram(P); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false);
      gl.uniformMatrix4fv(L('uV'), false, sees); gl.uniformMatrix4fv(L('uS'), false, mul(HALF, fromSun)); gl.uniform4f(L('uBox'), -half, -4, half, 6); gl.uniform2f(L('uSpan'), half, 5); gl.uniform4fv(L('uFeet'), feet.slice(0, 16)); gl.uniform1i(L('uShade'), 1); gl.uniform1f(L('uDeep'), theme === 'light' ? .62 : .9);
      gl.bindVertexArray(null); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); gl.depthMask(true); gl.disable(gl.BLEND); }
    gl.disable(gl.SCISSOR_TEST);
    gl.bindVertexArray(null);
  }

  destroy() { this.gl.getExtension('WEBGL_lose_context')?.loseContext(); }
}

const MARK_WIDE = '1.0526';
const IDENTITY = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
const HALF = new Float32Array([0.5, 0, 0, 0, 0, 0.5, 0, 0, 0, 0, 0.5, 0, 0.5, 0.5, 0.5, 1]);

/** What a camera at `eye` sees when it looks at `to`. The slopes are how far it sees to each side. */
function frustum(left: number, right: number, low: number, high: number, near: number, far: number): Mat {
  return new Float32Array([2 / (right - left), 0, 0, 0, 0, 2 / (high - low), 0, 0, (right + left) / (right - left), (high + low) / (high - low), -(far + near) / (far - near), -1, 0, 0, (-2 * far * near) / (far - near), 0]);
}
function lookAt(eye: Vec, to: Vec): Mat {
  const z = unit(sub(eye, to));
  const x = unit(cross([0, 0, 1], z));
  const y = cross(z, x);
  const m = new Float32Array([x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, 0, 0, 0, 1]);
  const t = at(m, times(eye, -1));
  m[12] = t[0]; m[13] = t[1]; m[14] = t[2];
  return m;
}

