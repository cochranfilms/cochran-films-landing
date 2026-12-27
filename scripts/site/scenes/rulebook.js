/**
 * Flare's rule book. It lies open on the table, and the pages turn as you read down the page: who he is, how he moves, his
 * colors, and him at work on the website, in the emails and on film. Each picture runs across both pages.
 */
import { BackSide, CylinderGeometry, DirectionalLight, FrontSide, Group, HemisphereLight, Mesh, MeshPhysicalMaterial, MeshStandardMaterial, PerspectiveCamera, PlaneGeometry, Scene, ShadowMaterial, SRGBColorSpace, Vector3 } from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { FONT, grit, logo, paint, type } from './kit.js';
import { clamp, dice, mix, smooth } from './mark.js';

const W = 3; const H = 4; // one page
const GAP = 0.02;

/** One side of a page. angle: 0 lying on the right, 1 lying on the left. curl: how much it bends on the way. */
function paper(side, map) {
  const u = { angle: { value: 0 }, curl: { value: 0 }, lift: { value: 0 }, dim: { value: 0 } };
  // The pictures keep their own colors: nothing here goes through the film look the other scenes have
  const m = new MeshStandardMaterial({ map, roughness: 0.7, side, envMapIntensity: 0.1, toneMapped: false });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
      uniform float angle, curl, lift; varying float vS;
      void bend(in vec3 p, out vec3 q, out vec3 n){ float x = p.x; float k = curl; float a0 = angle - k * ${(W * 0.5).toFixed(2)}; float a = a0 + k * x; float X, Z;
        if (abs(k) < .001) { X = cos(angle) * x; Z = sin(angle) * x; } else { X = (sin(a) - sin(a0)) / k; Z = -(cos(a) - cos(a0)) / k; }
        // Where it goes into the spine, it rises and then lies down
        float hump = .13 * exp(-x * 2.6) * (1. - exp(-x * 14.)) * 2.2; Z += hump * abs(cos(angle)); q = vec3(X, p.y, Z + lift); n = vec3(-sin(a), 0., cos(a)); }`)
      .replace('#include <beginnormal_vertex>', 'vec3 bent, turned; bend(position, bent, turned); vec3 objectNormal = turned; vS = position.x;')
      .replace('#include <begin_vertex>', 'vec3 transformed = bent;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vS; uniform float dim;')
      .replace('#include <map_fragment>', '#include <map_fragment>\n diffuseColor.rgb *= (1. - .42 * exp(-vS * 5.5)) * (1. - dim);');
  };
  m.customProgramCacheKey = () => 'page';
  return { m, u };
}

export default async function rulebook({ el, canvas, picture, phone, env, breath, wake }) {
  const next = dice(9);
  const set = el.querySelector('.ch-book__set');
  const pages = [...el.querySelectorAll('.ch-page')];
  const scene = new Scene(); scene.environment = env; scene.environmentIntensity = 0.3;
  const camera = new PerspectiveCamera(24, 1, 1, 60);
  await type();

  const book = new Group(); book.rotation.x = -Math.PI / 2; const table = new Group(); table.add(book); scene.add(table);
  const cloth = grit(next, 0.9, [12, 16]);
  const cover = new MeshPhysicalMaterial({ color: '#ffb200', roughness: 0.62, bumpMap: cloth, bumpScale: 0.7, envMapIntensity: 0.4, toneMapped: false });
  const board = new RoundedBoxGeometry(W + 0.24, H + 0.34, 0.1, 3, 0.045);
  const right = new Mesh(board, cover); right.position.set((W + 0.24) / 2 + 0.1, 0, -0.05); right.castShadow = right.receiveShadow = true;
  const hinge = new Group(); hinge.position.set(-0.1, 0, -0.05);
  const left = new Mesh(board, cover); left.position.set(-(W + 0.24) / 2, 0, 0); left.castShadow = left.receiveShadow = true;
  const title = paint(768, 1024, (g) => { g.fillStyle = '#12100b'; g.textAlign = 'center'; g.font = `800 168px ${FONT}`; if ('letterSpacing' in g) g.letterSpacing = '-8px'; g.fillText('Flare.', 384, 420); g.font = `800 58px ${FONT}`; if ('letterSpacing' in g) g.letterSpacing = '-2px'; g.fillText('The rule book.', 384, 512); logo(g, 304, 860, 160, '#12100b'); });
  const face = new Mesh(new PlaneGeometry(W, W * 4 / 3), new MeshStandardMaterial({ map: title, transparent: true, roughness: 0.6, envMapIntensity: 0.2 })); face.rotation.y = Math.PI; face.position.set(-(W + 0.24) / 2, 0, -0.056); hinge.add(left, face);
  const spine = new Mesh(new RoundedBoxGeometry(0.42, H + 0.34, 0.09, 3, 0.04), cover); spine.position.set(0, 0, -0.06); spine.castShadow = true;
  book.add(right, hinge, spine);
  /* The rest of the pages, under the ones that turn */
  const edge = paint(64, 256, (g) => { g.fillStyle = '#f6f0e2'; g.fillRect(0, 0, 64, 256); for (let i = 0; i < 90; i += 1) { g.fillStyle = `rgba(120,96,60,${0.05 + next() * 0.14})`; g.fillRect(0, next() * 256, 64, 1); } });
  const block = (x) => { const m = new Mesh(new RoundedBoxGeometry(W, H, 1, 2, 0.02), new MeshStandardMaterial({ color: '#fbf6ea', map: edge, roughness: 0.9 })); m.position.x = x * (W / 2 + GAP); m.receiveShadow = true; m.castShadow = true; book.add(m); return m; };
  const under = [block(1), block(-1)];
  await breath();

  const shape = new PlaneGeometry(W, H, phone ? 22 : 34, 1); shape.translate(W / 2, 0, 0);
  const blank = paint(16, 16, (g) => { g.fillStyle = '#fbf6ea'; g.fillRect(0, 0, 16, 16); });
  const half = (n) => { const s = shape.clone(); const uv = s.attributes.uv; for (let i = 0; i < uv.count; i += 1) { const x = uv.getX(i); uv.setX(i, n ? 0.5 - x * 0.5 : 0.5 + x * 0.5); } return s; };
  const R = half(0); const L = half(1);
  const N = pages.length;
  /* Leaf 0 is stuck to the cover and carries the left half of the first picture. Leaf i has the right half of picture i-1 on its front and the left half of picture i on its back. The last right page never turns. */
  const leaves = [];
  for (let i = 0; i <= N; i += 1) {
    const g = new Group(); const front = paper(FrontSide, blank); const back = paper(BackSide, blank);
    const f = new Mesh(R, front.m); const b = new Mesh(L, back.m); f.receiveShadow = b.receiveShadow = true; f.frustumCulled = b.frustumCulled = false;
    if (i > 0) g.add(f); if (i < N) g.add(b);
    book.add(g); leaves.push({ g, front, back, at: i === 0 ? 1 : 0, v: 0 });
  }
  const put = (i, t) => { leaves[i].back.m.map = t; if (leaves[i + 1]) leaves[i + 1].front.m.map = t; t.needsUpdate = true; };
  const maps = [];
  let gone = false;
  /* The first two before it opens, the others a moment later */
  const load = async (i) => { const src = pages[i].querySelector('img').getAttribute('src'); try { const t = await picture(src, { width: phone ? 1100 : 0 }); if (gone) return; t.colorSpace = SRGBColorSpace; t.anisotropy = 8; maps[i] = t; put(i, t); wake(); } catch { /* a blank page */ } };
  await Promise.race([Promise.all([load(0), load(1)]), new Promise((go) => setTimeout(go, 4000))]);
  (async () => { for (let i = 2; i < N; i += 1) await load(i); })();
  await breath();

  /* On the table: the pencil that drew him, and a ribbon to keep the place */
  const pencil = new Group(); const wood = new Mesh(new CylinderGeometry(0.075, 0.075, 2.7, 6), new MeshStandardMaterial({ color: '#1d1a15', roughness: 0.4, flatShading: true })); const cone = new Mesh(new CylinderGeometry(0.075, 0.014, 0.28, 16), new MeshStandardMaterial({ color: '#e8c79a', roughness: 0.8 })); cone.position.y = -1.49; const end = new Mesh(new CylinderGeometry(0.078, 0.078, 0.18, 16), new MeshStandardMaterial({ color: '#ffb200', roughness: 0.5 })); end.position.y = 1.36;
  pencil.add(wood, cone, end); pencil.traverse((o) => { o.castShadow = true; }); pencil.rotation.set(0, 0.13, Math.PI / 2); pencil.position.set(1.5, -0.02, 2.72); table.add(pencil);
  const ground = new Mesh(new PlaneGeometry(40, 40), new ShadowMaterial({ opacity: 0.17, color: '#3a2606' })); ground.rotation.x = -Math.PI / 2; ground.position.y = -0.1; ground.receiveShadow = true; scene.add(ground);

  const key = new DirectionalLight('#fff6e8', 1.9); key.position.set(-6, 11, 3.4); key.castShadow = true; key.shadow.mapSize.set(phone ? 1024 : 2048, phone ? 1024 : 2048); key.shadow.bias = -0.0006; key.shadow.normalBias = 0.02; key.shadow.radius = 4; Object.assign(key.shadow.camera, { left: -5, right: 5, top: 4.4, bottom: -4.4, near: 3, far: 24 });
  scene.add(key, new HemisphereLight('#ffffff', '#f3e6cc', 1.35));
  /* What throws the shadow of a turning page: a flat board, standing where the page stands */
  const wing = new Mesh(new PlaneGeometry(W, H), new MeshStandardMaterial({ colorWrite: false, depthWrite: false })); wing.geometry.translate(W / 2, 0, 0); wing.material.shadowSide = 2; wing.castShadow = true; const post = new Group(); post.add(wing); book.add(post);

  set.prepend(canvas);
  let now0 = -1; let open = 0; let openV = 0; let goal = 0; let began = false; let seenAt = 0;
  const look = new Vector3(); const mouse = [0, 0]; const soft = [0, 0];
  const over = (e) => { mouse[0] = clamp((e.clientX / innerWidth - 0.5) * 2, -1, 1); mouse[1] = clamp((e.clientY / innerHeight - 0.5) * 2, -1, 1); };
  if (matchMedia('(pointer: fine)').matches) el.addEventListener('pointermove', over, { passive: true });
  const STACK = 0.34; // how thick all the pages are together

  return {
    scene, camera, cap: phone ? 2 : 1.6, exposure: 0.98, watch: canvas, textures: [title, edge],
    size(w, h) {
      const a = w / h; const t = Math.tan((24 * Math.PI) / 360); const need = Math.max((phone ? 6.9 : 7.2) / 2 / t / a, (innerWidth > 900 ? 5.5 : 7.4) / 2 / t); // beside the words there is air above the book; over them there isn't
      camera.aspect = a; this.d = need; camera.updateProjectionMatrix();
    },
    tick(dt, now) {
      // Which part is being read: the last one whose top has passed the reading line
      const box = set.getBoundingClientRect(); const r0 = pages[0].getBoundingClientRect(); const lineY = innerWidth > 900 ? innerHeight * 0.62 : box.bottom + (innerHeight - box.bottom) * 0.45;
      let at = 0; pages.forEach((p, i) => { if (p.getBoundingClientRect().top < lineY) at = i; });
      if (!began && r0.top < innerHeight * (innerWidth > 900 ? 1.12 : 1.02) && box.top < innerHeight * 0.4) { began = true; seenAt = now; }
      if (at !== now0) { now0 = at; pages.forEach((p, i) => p.classList.toggle('is-now', i === at)); }
      goal = began ? 1 : 0;
      const h = Math.min(dt, 0.034);
      openV += ((goal - open) * 26 - openV * 9.6) * h; open += openV * h;
      const o = clamp(open);
      let turning = 0;
      const done = leaves.reduce((n, l, i) => n + (i ? smooth(0, 1, l.at) : 0), 0) / N;
      const tr = STACK * mix(1, 0.2, done); const tl = STACK * mix(0.14, 0.86, done);
      leaves.forEach((l, i) => {
        const to = i === 0 ? 1 : i <= at && o > 0.7 ? 1 : 0;
        // Several at once go one after the other, like a thumb running down the edge
        const lag = to ? leaves.slice(0, i).some((q) => q.at < 0.32) : leaves.slice(i + 1).some((q) => q.at > 0.68);
        if (!lag || i === 0) l.at = to > l.at ? Math.min(1, l.at + h * 1.5) : Math.max(0, l.at - h * 1.5);
        const e = smooth(0, 1, l.at); const flip = i === 0 ? o : e; const a = flip * Math.PI; const s = Math.sin(a);
        const dir = to ? -1 : 1; const zR = tr + 0.004 * (N + 1 - i); const zL = tl + 0.004 * (i + 1);
        for (const q of [l.front, l.back]) { q.u.angle.value = a; q.u.curl.value = i === 0 ? 0 : dir * s * 0.46; q.u.lift.value = mix(zR, zL, flip) + 0.012; q.u.dim.value = 0; }
        if (!i) l.g.position.x = s * 0.12; // inside the cover, not through it
        if (s > 0.02 && i > 0 && s > turning) { turning = s; post.rotation.y = -a; post.position.z = 0.1; }
        l.e = e;
      });
      // A page in the air keeps some light off the ones under it
      const lifted = leaves.findIndex((l, i) => i > 0 && l.at > 0.01 && l.at < 0.99);
      if (lifted > 0) { const a = leaves[lifted].e; const under1 = leaves[lifted + 1]; const under2 = leaves[lifted - 1]; if (under1) under1.front.u.dim.value = 0.26 * smooth(0.55, 0, a); if (under2) under2.back.u.dim.value = 0.26 * smooth(0.45, 1, a) * (1 - smooth(0.93, 1, a)); }
      wing.visible = turning > 0.06;
      /* The cover, and the two stacks trading thickness */
      hinge.rotation.y = (1 - o) * Math.PI; hinge.position.z = -0.05 + (1 - o) * (STACK + 0.12);
      under[0].scale.z = tr; under[0].position.z = tr / 2 - 0.006; under[1].scale.z = tl; under[1].position.z = tl / 2 - 0.006; under[1].visible = o > 0.96; leaves[0].g.visible = o > 0.5;
      face.visible = o < 0.6;
      /* Closed it is in the middle of the picture, and open the spine is */
      soft[0] += (mouse[0] - soft[0]) * (1 - Math.exp(-dt * 4)); soft[1] += (mouse[1] - soft[1]) * (1 - Math.exp(-dt * 4));
      table.position.x = mix(-(W + 0.2) / 2, 0, o); table.rotation.y = mix(-0.16, 0.05, o) + soft[0] * 0.05 + Math.sin(now * 0.4) * 0.012;
      const tilt = mix(1.0, 1.2, o) + soft[1] * 0.03; const d = this.d * mix(0.86, 1, o);
      camera.position.set(0, Math.sin(tilt) * d, Math.cos(tilt) * d); camera.lookAt(look.set(0, 0, phone ? 0.1 : 0.12));
      return true;
    },
    off() { gone = true; el.removeEventListener('pointermove', over); pages.forEach((p) => p.classList.remove('is-now')); },
    leaves, since: () => seenAt,
  };
}
