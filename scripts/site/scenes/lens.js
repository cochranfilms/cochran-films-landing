/**
 * Through the lens. Scrolling carries you in through the front glass, past the engraved ring and the inner glass, out
 * through a nine blade iris, and into the photo. The last frame is the photo exactly where the page has it.
 */
import { AdditiveBlending, BufferAttribute, BufferGeometry, CanvasTexture, Color, DoubleSide, Group, LatheGeometry, LineBasicMaterial, LineSegments, Mesh, MeshStandardMaterial, MirroredRepeatWrapping, PerspectiveCamera, PlaneGeometry, PointLight, Scene, ShaderMaterial, SRGBColorSpace, Vector2 } from 'three';

const FOV = 34;
const TAN = Math.tan((FOV * Math.PI) / 360);
const IRIS = -3.75;
const END = -4.7;
const PHOTO = -17;
const clamp = (x) => Math.min(1, Math.max(0, x));
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };

/** A curve through the given points that never overshoots them. */
function path(P, Z) {
  const n = P.length;
  const d = P.slice(1).map((p, i) => (Z[i + 1] - Z[i]) / (p - P[i]));
  const m = P.map((_, i) => (i === 0 || i === n - 1 ? 0 : (d[i - 1] * d[i] <= 0 ? 0 : (2 * d[i - 1] * d[i]) / (d[i - 1] + d[i]))));
  return (x) => {
    let i = 0;
    while (i < n - 2 && x > P[i + 1]) i += 1;
    const h = P[i + 1] - P[i];
    const t = clamp((x - P[i]) / h);
    const a = t * t * t; const b = t * t;
    return (2 * a - 3 * b + 1) * Z[i] + (a - 2 * b + t) * h * m[i] + (3 * b - 2 * a) * Z[i + 1] + (a - b) * h * m[i + 1];
  };
}

/* The coated glass: soft lights sliding over amber and violet. Light only, so it is added on top of what is behind it. */
const glass = (warm, cool, power) => new ShaderMaterial({
  transparent: true, depthWrite: false, blending: AdditiveBlending, side: DoubleSide, toneMapped: false,
  uniforms: { warm: { value: new Color(warm) }, cool: { value: new Color(cool) }, power: { value: power }, sway: { value: new Vector2() } },
  vertexShader: 'varying vec3 vN; varying vec3 vP; varying vec2 vQ; void main(){ vQ = position.xy; vec4 p = modelViewMatrix * vec4(position,1.); vP = p.xyz; vN = normalMatrix * normal; gl_Position = projectionMatrix * p; }',
  fragmentShader: `varying vec3 vN; varying vec3 vP; varying vec2 vQ; uniform vec3 warm; uniform vec3 cool; uniform float power; uniform vec2 sway;
    float lamp(vec3 r, vec3 d, vec2 s, float soft){ vec3 z = normalize(d); vec3 x = normalize(cross(vec3(0.,1.,0.), z)); vec3 y = cross(z, x); float f = dot(r, z); vec2 q = abs(vec2(dot(r,x), dot(r,y)) / max(f, .001)); vec2 e = max(q - s + soft, 0.); return f > 0. ? smoothstep(soft * 1.7, 0., length(e)) * (.55 + .45 * smoothstep(-s.y, s.y, dot(r, y) / max(f, .001))) : 0.; }
    void main(){ vec3 n = normalize(vN); vec3 v = normalize(-vP); if (dot(n,v) < 0.) n = -n; vec3 r = reflect(-v, n); r.xy += sway;
      float edge = pow(1. - max(dot(n,v), 0.), 2.6);
      float a = lamp(r, vec3(-.52,.62,.72), vec2(.34,.20), .15) ; float b = lamp(r, vec3(.70,-.42,.72), vec2(.16,.34), .14); float c = lamp(r, vec3(.10,.95,.40), vec2(.62,.10), .10);
      float band = .5 + .5 * sin(length(vQ) * 5.2 + r.x * 3.4 - r.y * 2.2);
      vec3 coat = mix(warm, cool, smoothstep(.2, .85, band));
      vec3 light = coat * (a * .50 + b * .30 + c * .26) + mix(cool, warm, smoothstep(-.1, .5, r.y + .3)) * edge * .22 + warm * .004;
      light += vec3(1., .93, .82) * (pow(a, 3.) * .16);
      float near = smoothstep(.05, .55, -vP.z);
      gl_FragColor = vec4(light * power * near, 1.);
      #include <colorspace_fragment>
    }`,
});

/* The photo. Out of focus it is sampled in a disc, and bright spots count for more, the way they do on film. */
const photo = (map, taps) => new ShaderMaterial({
  toneMapped: false, defines: { TAPS: taps },
  uniforms: { map: { value: map }, blur: { value: 0.05 }, dim: { value: 1 }, ratio: { value: 1.776 }, texel: { value: 1126 } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = position.xy + .5; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
  fragmentShader: `varying vec2 vUv; uniform sampler2D map; uniform float blur; uniform float dim; uniform float ratio; uniform float texel;
    void main(){ vec3 c;
      if (blur < .0006) c = texture2D(map, vUv, -.8).rgb;
      else { float lod = max(0., log2(blur * texel * 2.1 / sqrt(float(TAPS)))); vec3 sum = vec3(0.); float all = 0.; float spin = fract(52.98 * fract(dot(gl_FragCoord.xy, vec2(.0671, .00584)))) * 1.2;
        for (int i = 0; i < TAPS; i++) { float k = sqrt((float(i) + .5) / float(TAPS)); float a = float(i) * 2.39996 + spin; vec3 s = textureLod(map, vUv + vec2(cos(a) / ratio, sin(a)) * k * blur, lod).rgb; float l = dot(s, vec3(.3,.6,.1)); float w = .35 + pow(l, 2.2) * 22. * smoothstep(0., .02, blur) + (1. - smoothstep(0., .02, blur)); sum += s * w; all += w; }
        c = sum / all; }
      vec2 o = max(vec2(0.), abs(vUv - .5) - .5); c *= exp(-dot(o, o) * 3.2);
      gl_FragColor = vec4(c * dim, 1.);
      #include <colorspace_fragment>
    }`,
});

/** The words cut into the front ring and filled with paint. */
function engraving(size) {
  const c = document.createElement('canvas');
  c.width = size; c.height = size;
  const g = c.getContext('2d');
  const R = size / 2;
  g.fillStyle = '#0d0c0a';
  g.fillRect(0, 0, size, size);
  g.translate(R, R);
  const write = (text, r, at, px, color, gap = 1) => {
    g.font = `700 ${px}px Inter, Arial, sans-serif`;
    g.fillStyle = color;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    const w = [...text].map((ch) => g.measureText(ch).width * gap);
    let a = at - w.reduce((x, y) => x + y, 0) / r / 2;
    [...text].forEach((ch, i) => { a += w[i] / r / 2; g.save(); g.rotate(a); g.translate(0, -r); g.fillText(ch, 0, 0); g.restore(); a += w[i] / r / 2; });
  };
  // Focus marks all the way round
  for (let i = 0; i < 180; i += 1) {
    g.save();
    g.rotate((i / 180) * Math.PI * 2);
    g.fillStyle = i % 15 === 0 ? '#FFB200' : 'rgba(255,248,232,.55)';
    g.fillRect(-size * 0.0009, -R * 0.985, size * (i % 15 === 0 ? 0.0026 : 0.0016), R * (i % 15 === 0 ? 0.05 : i % 5 === 0 ? 0.035 : 0.02));
    g.restore();
  }
  const r = R * 0.852;
  for (let k = 0; k < 3; k += 1) {
    write('COCHRAN FILMS', r, (k / 3) * Math.PI * 2 + Math.PI / 2, size * 0.034, '#fff6e2', 1.2);
    write('ATLANTA, GEORGIA', r, ((k + 0.5) / 3) * Math.PI * 2 + Math.PI / 2, size * 0.024, '#FFB200', 1.2);
  }
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

export default async function lens({ el, canvas, picture, env, phone, rest }) {
  const stick = el.querySelector('.cx-pin__stick');
  const section = el.querySelector('.cx-day');
  const img = section.querySelector('img');
  const map = await picture(img.getAttribute('src'));
  await document.fonts.load('700 40px Inter').catch(() => {});
  await rest();
  map.wrapS = MirroredRepeatWrapping;
  map.wrapT = MirroredRepeatWrapping;
  const RATIO = map.image.width / map.image.height;

  const scene = new Scene();
  scene.background = new Color(0x050403);
  scene.environment = env;
  const camera = new PerspectiveCamera(FOV, 1, 0.02, 40);

  /* The barrel, turned like a real one: a painted front ring, then threads that stop stray light. */
  const barrel = new Group();
  scene.add(barrel);
  const black = new MeshStandardMaterial({ color: 0x100e0c, roughness: 0.52, metalness: 0.7, side: DoubleSide, envMapIntensity: 0.42 });
  const brass = new MeshStandardMaterial({ color: 0xffb200, roughness: 0.24, metalness: 1, side: DoubleSide, envMapIntensity: 1.1 });
  const turn = (pts, mat, seg = phone ? 72 : 120) => { const m = new Mesh(new LatheGeometry(pts.map(([r, z]) => new Vector2(r, z)), seg), mat); m.rotation.x = Math.PI / 2; barrel.add(m); return m; };
  const threads = (r0, r1, z0, z1, n, deep) => { const p = []; for (let i = 0; i <= n; i += 1) { const t = i / n; const r = r0 + (r1 - r0) * t; const z = z0 + (z1 - z0) * t; p.push([r, z], [r - deep, z - ((z0 - z1) / n) * 0.42]); } return p; };
  turn([[2.3, 0.1], [1.7, 0.08], [1.64, 0.0], [1.62, -0.16]], black);
  turn(threads(1.2, 1.17, -0.62, -1.86, 26, 0.022), black);
  turn([[1.17, -1.86], [1.06, -1.9], [1.05, -1.98], [1.0, -2.0]], brass);
  turn(threads(1.0, 0.98, -2.0, -3.5, 30, 0.018), black);
  turn([[0.98, -3.5], [0.98, -3.56], [1.02, -3.6], [1.02, -3.9]], brass);
  turn(threads(1.0, 1.35, -3.9, -5.2, 18, 0.02), black);

  // The front ring slopes in toward the glass, with its writing.
  await rest();
  const words = engraving(phone ? 1024 : 2048);
  await rest();
  const cone = new LatheGeometry([new Vector2(1.62, -0.16), new Vector2(1.2, -0.6)], 160);
  const pos = cone.attributes.position;
  const uv = cone.attributes.uv;
  for (let i = 0; i < pos.count; i += 1) uv.setXY(i, 0.5 + pos.getX(i) / 1.62 / 2, 0.5 - pos.getZ(i) / 1.62 / 2);
  const ring = new Mesh(cone, new MeshStandardMaterial({ map: words, emissive: 0xffffff, emissiveMap: words, emissiveIntensity: 0.36, roughness: 0.42, metalness: 0.35, side: DoubleSide, envMapIntensity: 0.7 }));
  ring.rotation.x = Math.PI / 2;
  barrel.add(ring);

  /* Four pieces of glass, each a shallow slice of a ball. */
  const slice = (r, bulge, z, mat) => {
    const p = [];
    for (let i = 0; i <= 26; i += 1) { const k = (i / 26) * r; p.push(new Vector2(Math.max(0.0001, k), bulge * (1 - (k * k) / (r * r)))); }
    const m = new Mesh(new LatheGeometry(p, phone ? 56 : 90), mat);
    m.rotation.x = Math.PI / 2;
    m.position.z = z;
    m.renderOrder = 5;
    scene.add(m);
    return m;
  };
  const panes = [
    slice(1.64, 0.42, -0.02, glass('#ff9d1f', '#6a35c8', 1)),
    slice(1.18, -0.2, -1.05, glass('#ffb648', '#51309e', 0.62)),
    slice(0.99, 0.24, -2.45, glass('#ff8a1a', '#6d3cb8', 0.6)),
    slice(0.98, -0.16, -3.1, glass('#ffc56a', '#3f3a8c', 0.4)),
  ];

  /* The iris: the same nine blades as the one behind Flare. */
  const N = 9;
  const ARC = 7;
  const blade = new MeshStandardMaterial({ color: 0x6b5f4a, roughness: 0.36, metalness: 0.8, side: DoubleSide, envMapIntensity: 0.9, vertexColors: true });
  const geo = new BufferGeometry();
  const per = 3 + ARC;
  const xyz = new Float32Array(N * per * 3);
  const tint = new Float32Array(N * per * 3);
  const index = [];
  for (let i = 0; i < N; i += 1) for (let k = 1; k < per - 1; k += 1) index.push(i * per, i * per + k, i * per + k + 1);
  geo.setAttribute('position', new BufferAttribute(xyz, 3));
  geo.setAttribute('color', new BufferAttribute(tint, 3));
  geo.setIndex(index);
  const iris = new Mesh(geo, blade);
  iris.position.z = IRIS;
  iris.frustumCulled = false;
  scene.add(iris);
  // The thin gold line along each blade, as in the hero
  const seams = new BufferGeometry();
  const line = new Float32Array(N * 12);
  seams.setAttribute('position', new BufferAttribute(line, 3));
  const gold = new LineSegments(seams, new LineBasicMaterial({ color: 0xffb200, transparent: true, opacity: 0.75, toneMapped: false }));
  gold.frustumCulled = false;
  iris.add(gold);
  function setIris(t) {
    const R = 1.03;
    const r = R * (0.015 + 1.02 * t);
    const spin = (1 - t) * 1.7;
    const P = Array.from({ length: N + 1 }, (_, i) => { const a = spin + (i / N) * Math.PI * 2; return [Math.cos(a) * r, Math.sin(a) * r]; });
    const Q = [];
    for (let i = 0; i < N; i += 1) {
      const [x, y] = P[i];
      const [nx, ny] = P[i + 1];
      const l = Math.hypot(nx - x, ny - y) || 1;
      const ux = (nx - x) / l; const uy = (ny - y) / l;
      const b = nx * ux + ny * uy;
      const k = -b + Math.sqrt(Math.max(0, b * b - (nx * nx + ny * ny) + R * R));
      Q[i + 1] = [nx + ux * k, ny + uy * k];
    }
    Q[0] = Q[N];
    for (let i = 0; i < N; i += 1) {
      const a0 = Math.atan2(Q[i + 1][1], Q[i + 1][0]);
      let a1 = Math.atan2(Q[i][1], Q[i][0]);
      while (a1 > a0) a1 -= Math.PI * 2;
      const pts = [P[i], P[i + 1]];
      for (let k = 0; k <= ARC; k += 1) { const a = a0 + ((a1 - a0) * k) / ARC; pts.push([Math.cos(a) * R, Math.sin(a) * R]); }
      const mid = spin + ((i + 1.4) / N) * Math.PI * 2;
      const lit = 0.55 + 0.45 * Math.cos(mid + 2.2);
      pts.forEach(([x, y], k) => {
        const o = (i * per + k) * 3;
        xyz[o] = x; xyz[o + 1] = y; xyz[o + 2] = k === 0 ? 0.05 : 0.004 * i;
        const edge = k < 2 ? 1.9 : 0.75;
        tint[o] = lit * edge * (k < 2 ? 1.25 : 1); tint[o + 1] = lit * edge; tint[o + 2] = lit * edge * (k < 2 ? 0.7 : 1);
      });
    }
    for (let i = 0; i < N; i += 1) line.set([P[i][0], P[i][1], 0.056, P[i + 1][0], P[i + 1][1], 0.056, P[i + 1][0], P[i + 1][1], 0.056, Q[i + 1][0], Q[i + 1][1], 0.03], i * 12);
    seams.attributes.position.needsUpdate = true;
    geo.attributes.position.needsUpdate = true;
    geo.attributes.color.needsUpdate = true;
    geo.computeVertexNormals();
  }

  /* The room on the other side */
  const print = photo(map, phone ? 16 : 32);
  print.uniforms.ratio.value = RATIO;
  print.uniforms.texel.value = map.image.height;
  const wall = new Mesh(new PlaneGeometry(3, 3), print);
  wall.position.z = PHOTO;
  scene.add(wall);
  const glow = new PointLight(0xffb84d, 0, 6, 1.6);
  glow.position.z = IRIS - 0.5;
  scene.add(glow);

  section.insertBefore(canvas, img.nextSibling);
  let z0 = 3;
  let fly = path([0, 1], [z0, END]);
  let at = -1;
  let speed = 0;
  let far = 0;
  const lean = { x: 0, y: 0, tx: 0, ty: 0 };
  const move = (e) => { if (e.pointerType === 'mouse') { lean.tx = (e.clientX / innerWidth - 0.5) * 2; lean.ty = (e.clientY / innerHeight - 0.5) * 2; } };
  stick.addEventListener('pointermove', move, { passive: true });

  function pose(p) {
    const open = 0.1 + 0.95 * smooth(0.36, 0.76, p);
    camera.position.set(lean.x * 0.05 * (1 - smooth(0.55, 0.85, p)), -lean.y * 0.04 * (1 - smooth(0.55, 0.85, p)), fly(p));
    camera.rotation.z = 0.16 * (1 - smooth(0, 0.8, p));
    setIris(open);
    iris.rotation.z = 0.5 * (1 - smooth(0.2, 0.8, p));
    iris.visible = camera.position.z > IRIS + 0.02;
    print.uniforms.blur.value = 0.078 * (1 - smooth(0.5, 0.94, p));
    print.uniforms.dim.value = 0.75 + 0.25 * smooth(0.45, 0.8, p);
    glow.intensity = 0.8 + 6 * smooth(0.42, 0.72, p);
    ring.rotation.y = p * 1.5;
    // A piece of glass behind the camera has nothing left to show
    panes.forEach((m) => { m.visible = camera.position.z > m.position.z - 0.45; });
    panes.forEach((m, i) => m.material.uniforms.sway.value.set(lean.x * 0.12 + (p - 0.2) * (i % 2 ? 0.5 : -0.4), lean.y * 0.1 + p * 0.3));
    section.style.setProperty('--shade', smooth(0.74, 0.96, p).toFixed(3));
    section.style.setProperty('--rise', smooth(0.86, 1, p).toFixed(3));
    canvas.style.opacity = p > 0.9985 ? '0' : '1';
  }

  return {
    scene, camera, cap: 1.5, exposure: 1.05, watch: stick, textures: [map, words],
    size(w, h) {
      const a = w / h;
      camera.aspect = a;
      camera.updateProjectionMatrix();
      z0 = 0.3 + 1.6 / (TAN * Math.hypot(1, a));
      fly = path([0, 0.17, 0.4, 0.62, 0.84, 1], [z0, 0.78, -1.2, -2.7, -4.05, END]);
      // The same cover fit the page gives the picture, seen from where the ride ends
      const H = 2 * (END - PHOTO) * TAN;
      const W = H * a;
      const s = Math.max(W / RATIO, H);
      wall.scale.set(s * RATIO, s, 1);
      const box = el.getBoundingClientRect();
      far = Math.max(1, box.height - h);
      at = -1;
    },
    tick(dt) {
      const goal = clamp(-el.getBoundingClientRect().top / far);
      if (at < 0) { at = goal; speed = 0; }
      // The page scrolls as it always does. The camera has weight, so it follows a hair behind, and it
      // has a top speed: however hard someone flicks, they see the ride and not a jump.
      const steps = Math.max(1, Math.round(dt / 0.008));
      for (let i = 0; i < steps && dt > 0; i += 1) { const h = dt / steps; speed += ((goal - at) * 190 - speed * 26) * h; speed = Math.max(-1.15, Math.min(1.15, speed)); at += speed * h; }
      if (Math.abs(goal - at) < 0.0004 && Math.abs(speed) < 0.002) { at = goal; speed = 0; }
      const ease = 1 - Math.exp(-dt * 5);
      const lx = lean.x; const ly = lean.y;
      lean.x += (lean.tx - lean.x) * ease;
      lean.y += (lean.ty - lean.y) * ease;
      const still = this.shown === at && Math.abs(lx - lean.x) + Math.abs(ly - lean.y) < 0.0006;
      if (still) return false;
      pose(clamp(at));
      this.shown = at;
      return true;
    },
    /** The heaviest moment of the ride: every piece of glass in view and the photo at its softest. */
    peak() { camera.position.z = 0.6; pose(0.17); this.shown = NaN; },
    off() {
      stick.removeEventListener('pointermove', move);
      section.style.removeProperty('--shade');
      section.style.removeProperty('--rise');
    },
  };
}
