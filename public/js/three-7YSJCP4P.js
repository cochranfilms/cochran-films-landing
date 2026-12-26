import{d as f}from"./three-RQG53BWX.js";import{C as i,L as s,O as u,R as v,v as a}from"./three-SQMFHO4G.js";function x(t,{phone:c=!1,seed:d=0,film:e}={}){let o={uX:{value:new a(-1,1)},uY:{value:new a(0,3)},uDeep:{value:.12},uSwing:{value:0},uFolds:{value:t},uSeed:{value:d},uLit:{value:1},uLow:{value:0},uPool:{value:new i(0,1.5,9)}},l=`uniform vec2 uX, uY; uniform float uDeep, uSwing, uFolds, uSeed;
float phase(float s){ return s * uFolds * 6.28318 + 1.5 * sin(s * 13.1 + uSeed) + .9 * sin(s * 37.7 + uSeed * 2.3); }
float dphase(float s){ return uFolds * 6.28318 + 19.65 * cos(s * 13.1 + uSeed) + 33.93 * cos(s * 37.7 + uSeed * 2.3); }
float wave(float p){ return sin(p) + .32 * sin(p * 2. + 1.1); }
float dwave(float p){ return cos(p) + .64 * cos(p * 2. + 1.1); }`,r=new u({uniforms:e?{...o,...e}:o,defines:e?{FILM:""}:{},toneMapped:!1,side:2,vertexShader:`${l} varying vec2 vS; varying vec3 vP;
void main(){ float s = position.x + .5; float t = position.y + .5; float p = phase(s); float a = uDeep * mix(1., .55, pow(t, 5.)); vec3 q = vec3(mix(uX.x, uX.y, s) + cos(p) * a * .45 + uSwing * (1. - t) * (1. - t), mix(uY.x, uY.y, t) + (t < .5 ? sin(p) * a * .12 : 0.), a * wave(p)); vS = vec2(s, t); vP = q; gl_Position = projectionMatrix * modelViewMatrix * vec4(q, 1.); }`,fragmentShader:`${l} uniform float uLit, uLow; uniform vec3 uPool;
#ifdef FILM
uniform sampler2D uFilm; uniform vec4 uBox; uniform float uOn;
#endif
 varying vec2 vS; varying vec3 vP; ${f}
float n1(vec2 p){ vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hash(i), hash(i + vec2(1., 0.)), f.x), mix(hash(i + vec2(0., 1.)), hash(i + vec2(1., 1.)), f.x), f.y); }
void main(){
  float s = vS.x; float p = phase(s); float a = uDeep * mix(1., .55, pow(vS.y, 5.)); float dp = dphase(s); float dx = (uX.y - uX.x) - sin(p) * dp * a * .45; float dz = a * dwave(p) * dp;
  vec3 n = normalize(vec3(-dz * sign(uX.y - uX.x), 0., max(abs(dx), abs(uX.y - uX.x) * .22)));
  float crease = n1(vec2(s * uFolds * 9., vP.y * 1.1 + uSeed)) - .5; n = normalize(n + vec3(crease * .32, (n1(vec2(s * uFolds * 3., vP.y * 2.6)) - .5) * .22, 0.));
  float deep = smoothstep(-1.25, .75, wave(p)); // down in a fold there is less light
  vec3 key = normalize(vec3(-.55, .42, .74)); vec3 fill = normalize(vec3(.7, -.1, .6)); vec3 v = vec3(0., 0., 1.);
  float d = max(0., dot(n, key)) * .92 + max(0., dot(n, fill)) * .2 + .07; float sheen = pow(max(0., dot(n, normalize(key + v))), 26.) * .5 + pow(max(0., dot(n, normalize(fill + v))), 40.) * .12;
  float pool = exp(-dot(vP.xy - uPool.xy, vP.xy - uPool.xy) / (uPool.z * uPool.z)); float low = uLow * smoothstep(uY.x + 1.8, uY.x, vP.y) * (.35 + .65 * max(0., n.z));
  
  #ifdef FILM
  vec3 gold = mix(vec3(.62, .24, .025), vec3(.78, .38, .055), d);
  #else
  vec3 gold = mix(vec3(.6, .28, .055), vec3(.72, .42, .14), d); // the drapes in the photo of the ball
  #endif
  vec3 c = gold * d * mix(.2, 1., deep) + vec3(1., .8, .48) * sheen * deep; c = c * uLit * (.1 + .9 * pool) + gold * low * deep * .8;
  #ifdef FILM
  // The film's own light, from the side the screen is on
  vec3 glow = lin(textureLod(uFilm, vec2(.5), 12.).rgb) * uOn; vec2 to = uBox.xy - vP.xy; float far = length(max(abs(to) - uBox.zw, vec2(0.))); vec3 side = normalize(vec3(sign(to.x), .15 * sign(to.y), -.35)); float face = max(0., dot(n, side)) * .8 + .2 * max(0., n.z); c += vec3(.74, .33, .05) * glow * face * deep * 5.5 / (.35 + far * far * 1.6);
  #endif
  c *= .55 + .45 * smoothstep(0., .03, vS.y); gl_FragColor = vec4(out1(c), 1.);
}`}),n=new s(new v(1,1,t*(c?8:14),8),r);return n.frustumCulled=!1,Object.assign(n,{u:o})}export{x as a};
