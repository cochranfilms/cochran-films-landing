/**
 * Through the lens, the light version. It is there before anything else is ready: the same trip through the same lens, drawn
 * from flat pictures of its rings (/assets/ride/) at their real depths, so it lines up with the 3D one (scripts/site/scenes/lens.js)
 * at every point of the scroll. When the 3D one is ready it takes over mid-ride. Where it can't run, this one stays.
 */
const TAN = Math.tan((34 * Math.PI) / 360);
const IRIS = -3.75;
const END = -4.7;
const PHOTO = -17;
const RATIO = 2000 / 1126;
const TURN = Math.PI * 2;
const clamp = (x) => Math.min(1, Math.max(0, x));
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
/** The camera's path. The same curve as in the 3D scene. */
function path(P, Z) {
  const n = P.length;
  const d = P.slice(1).map((p, i) => (Z[i + 1] - Z[i]) / (p - P[i]));
  const m = P.map((_, i) => (i === 0 || i === n - 1 || d[i - 1] * d[i] <= 0 ? 0 : (2 * d[i - 1] * d[i]) / (d[i - 1] + d[i])));
  return (x) => {
    let i = 0;
    while (i < n - 2 && x > P[i + 1]) i += 1;
    const h = P[i + 1] - P[i];
    const t = clamp((x - P[i]) / h);
    const a = t * t * t;
    const b = t * t;
    return (2 * a - 3 * b + 1) * Z[i] + (a - 2 * b + t) * h * m[i] + (3 * b - 2 * a) * Z[i + 1] + (a - b) * h * m[i + 1];
  };
}
/* Each ring: where the picture of it was taken from, how much it took in, and how deep in the lens it sits. */
const RINGS = { front: [2.87, 0.8303, -0.35], rim: [1.6, 0.342, -1.93] };
/* The two pieces of glass that catch the light: the same, then how round the glass is and how wide. */
const GLASS = { glass1: [2.87, 0.5744, -0.02, 0.625, 1.64], glass3: [0.4, 0.3509, -2.45, 0.98, 0.99] };
/* The photo, less and less out of focus. Each picture runs over the edges by 40 percent. */
const SOFT = [[0.078, 'blur-1'], [0.045, 'blur-2'], [0.022, 'blur-3'], [0.008, 'blur-4']];

/* The same photo, tiny and very soft, for the moments before the real ones are here. */
const TINY = 'data:image/webp;base64,UklGRkIBAABXRUJQVlA4IDYBAAAQCACdASowABsAPrVSoEunJSMhqrgMAOAWiUAVhmSW8iMPRWqV8FgQSIJ+ws8cYwK8z+w/wXtmTlZaKmNV/RakpcnFzN6wLHoAAP5eJM/Y4L59n4fI00S0AmESXoDofNlo7eDVst/aDHCJuwCNJI7lFXdZvjBQgH64fPQ75cV1taiYrkunxTxC/dFe1n9xtqcMXSIiv1I9p5SXw6LjE7a87/auehri/BKZ6xl17mIG+UX6bEIdVzzPOnPhmzQf28z4xRJvSbZ3wQg6SMx1OJRGe/rUwg8sTFYSoGPBlvHbsQ07hyFSQVEGcO0UMqZ7I6aQuarchuqSox5teia0N4wqOimhd90Rri69B06qRdGJWpAqFqaiaKWGa3Le35+FsRkcitT5ubJD6MU7ic7JPbBH8cHaQAAA';

/** @param {HTMLElement} el the section */
export function ride(el) {
  const section = /** @type {HTMLElement} */ (el.querySelector('.cx-day'));
  const img = section.querySelector('img');
  const canvas = document.createElement('canvas');
  canvas.className = 'cx-ride';
  canvas.setAttribute('aria-hidden', 'true');
  const g = canvas.getContext('2d');
  if (!g) return;
  /** @type {Record<string, HTMLImageElement>} */
  const art = {};
  const get = (name, src = `/assets/ride/${name}.webp`) => { const i = new Image(); i.decoding = 'async'; i.onload = () => { again = true; kick(); }; i.src = src; art[name] = i; };
  const has = (i) => i && i.complete && i.naturalWidth > 0;
  let w = 0;
  let h = 0;
  let far = 1;
  let fly = path([0, 1], [3, END]);
  let at = -1;
  let speed = 0;
  let shown = -1;
  let again = true;
  let near = false;
  let running = false;
  let last = 0;
  let off = false; // the 3D one has it
  let ease = 1; // softer on a computer that can't keep up
  let late = 0;

  function size() {
    if (off) return;
    w = canvas.clientWidth || innerWidth;
    h = canvas.clientHeight || innerHeight;
    const dpr = Math.min(devicePixelRatio || 1, 1.5, Math.sqrt(2.2e6 / (w * h))) * ease;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    const a = w / h;
    fly = path([0, 0.17, 0.4, 0.62, 0.84, 1], [0.3 + 1.6 / (TAN * Math.hypot(1, a)), 0.78, -1.2, -2.7, -4.05, END]);
    far = Math.max(1, el.getBoundingClientRect().height - h);
    again = true;
    kick();
  }

  /** The nine blades, open by t. The same shapes as everywhere else on the site. */
  function blades(t, turn, u) {
    const N = 9;
    const R = 1.03;
    const r = R * (0.015 + 1.02 * t);
    const spin = (1 - t) * 1.7;
    const P = Array.from({ length: N + 1 }, (_, i) => { const a = spin + (i / N) * TURN; return [Math.cos(a) * r, Math.sin(a) * r]; });
    const Q = [];
    for (let i = 0; i < N; i += 1) {
      const [x, y] = P[i];
      const [nx, ny] = P[i + 1];
      const l = Math.hypot(nx - x, ny - y) || 1;
      const ux = (nx - x) / l;
      const uy = (ny - y) / l;
      const b = nx * ux + ny * uy;
      const k = -b + Math.sqrt(Math.max(0, b * b - (nx * nx + ny * ny) + R * R));
      Q[i + 1] = [nx + ux * k, ny + uy * k];
    }
    Q[0] = Q[N];
    g.save();
    g.scale(u, -u);
    g.rotate(turn);
    for (let i = 0; i < N; i += 1) {
      const a0 = Math.atan2(Q[i + 1][1], Q[i + 1][0]);
      const a1 = Math.atan2(Q[i][1], Q[i][0]);
      g.beginPath();
      g.moveTo(P[i][0], P[i][1]);
      g.lineTo(P[i + 1][0], P[i + 1][1]);
      g.lineTo(Q[i + 1][0], Q[i + 1][1]);
      g.arc(0, 0, R, a0, a1, true);
      g.closePath();
      const mid = spin + ((i + 1.4) / N) * TURN;
      const x = (P[i][0] + P[i + 1][0]) / 2;
      const y = (P[i][1] + P[i + 1][1]) / 2;
      const shade = g.createLinearGradient(x, y, Math.cos(mid) * R, Math.sin(mid) * R);
      const tone = (k) => `rgb(${Math.round(12 + 56 * k)} ${Math.round(5 + 38 * k)} ${Math.round(1 + 19 * k)})`;
      shade.addColorStop(0, tone(0.46 + 0.32 * Math.cos(mid + turn + 0.9)));
      const far = tone(0.17 + 0.52 * Math.max(0, Math.cos(mid + turn - 0.35)));
      shade.addColorStop(0.52, far);
      shade.addColorStop(1, far);
      g.fillStyle = shade;
      g.fill();
      // Where the light catches the edge of a blade
      const shine = Math.cos(mid + turn + 0.35) - 0.45;
      if (shine > 0) {
        g.beginPath();
        g.moveTo(P[i + 1][0], P[i + 1][1]);
        g.lineTo(Q[i + 1][0], Q[i + 1][1]);
        g.lineWidth = 0.05;
        const gleam = g.createLinearGradient(P[i + 1][0], P[i + 1][1], Q[i + 1][0], Q[i + 1][1]);
        gleam.addColorStop(0, 'rgba(214, 150, 80, 0)');
        gleam.addColorStop(0.35, `rgba(214, 150, 80, ${(shine * 0.32).toFixed(3)})`);
        gleam.addColorStop(1, `rgba(214, 150, 80, ${(shine * 0.32).toFixed(3)})`);
        g.strokeStyle = gleam;
        g.stroke();
      }
      g.lineWidth = 1.2 / u;
      g.strokeStyle = 'rgba(232, 160, 26, 0.82)';
      g.beginPath();
      g.moveTo(P[i][0], P[i][1]);
      g.lineTo(P[i + 1][0], P[i + 1][1]);
      g.lineTo(Q[i + 1][0], Q[i + 1][1]);
      g.stroke();
    }
    g.restore();
  }

  function draw(p) {
    const c = fly(p);
    const K = h / 2 / TAN;
    const big = Math.hypot(w, h) / 2 + 4;
    const s = canvas.width / w;
    const u = (z) => K / (c - z);
    const ring = (name, turn = 0) => {
      const [from, half, z] = RINGS[name];
      if (c < z + 0.06 || !has(art[name])) return;
      const r = (half * K * (from - z)) / (c - z);
      if (r > big * 9) return;
      g.save();
      if (turn) g.rotate(turn);
      g.drawImage(art[name], -r, -r, r * 2, r * 2);
      g.restore();
    };
    /** What the glass reflects stays with the camera: it slides and grows slower than the glass itself. */
    const shine = (name) => {
      const [from, half, z, round, R] = GLASS[name];
      const d = c - z;
      if (d < 0.06 || !has(art[name])) return;
      const k = K / (1 + round * d);
      const r = half * (1 + round * (from - z)) * k;
      g.save();
      g.globalAlpha = smooth(0.05, 0.55, d);
      g.globalCompositeOperation = 'lighter';
      if (R * u(z) < big) { g.beginPath(); g.arc(0, 0, R * u(z), 0, TURN); g.clip(); }
      g.drawImage(art[name], (p - 0.2) * 0.4 * k - r, p * 0.3 * k - r, r * 2, r * 2);
      g.restore();
    };
    /** The inside of the barrel between two depths. Everything nearer is drawn over it. */
    const tube = (r0, z0, r1, z1, tones) => {
      if (c < z0 + 0.06) return;
      const inner = r0 * u(z0);
      if (inner > big) return;
      const outer = c > z1 + 0.05 ? Math.max(inner + 1, r1 * u(z1)) : big * 1.5;
      const shade = g.createRadialGradient(0, 0, inner, 0, 0, outer);
      tones.forEach((t, i) => shade.addColorStop(i / (tones.length - 1), t));
      g.beginPath();
      g.rect(-big, -big, big * 2, big * 2);
      g.arc(0, 0, inner, 0, TURN, true);
      g.fillStyle = shade;
      g.fill('evenodd');
      // Less light reaches the walls the further in you are
      const dark = 0.42 * smooth(0.06, 0.34, p);
      if (dark > 0.004) { g.fillStyle = `rgba(12, 4, 2, ${dark.toFixed(3)})`; g.fill('evenodd'); }
    };
    g.setTransform(s, 0, 0, s, (w / 2) * s, (h / 2) * s);
    g.imageSmoothingQuality = 'high';
    g.globalAlpha = 1;
    g.globalCompositeOperation = 'source-over';
    g.fillStyle = '#050403';
    g.fillRect(-big, -big, big * 2, big * 2);
    const roll = 0.16 * (1 - smooth(0, 0.8, p));
    g.rotate(roll);

    // The room on the other side, coming into focus
    const wide = Math.max((2 * (END - PHOTO) * TAN * (w / h)) / RATIO, 2 * (END - PHOTO) * TAN) * u(PHOTO);
    const blur = 0.078 * (1 - smooth(0.5, 0.94, p));
    const put = (i, over, a) => { g.globalAlpha = a; g.drawImage(i, (-wide * RATIO * over) / 2, (-wide * over) / 2, wide * RATIO * over, wide * over); };
    const steps = [...SOFT.map(([b, n]) => [b, art[n], 1.4]), [0, img, 1]].filter(([, i]) => has(i));
    if (!steps.length && has(art.tiny)) steps.push([1, art.tiny, 1.4]);
    let under = null;
    steps.forEach(([b, i, over], k) => {
      const next = steps[k + 1];
      if (next && blur <= next[0]) return;
      if (!under) { put(i, over, 1); under = i; if (!next || blur >= b) return; put(next[1], next[2], clamp((b - blur) / (b - next[0]))); }
    });
    g.globalAlpha = 1;
    const dim = 0.25 * (1 - smooth(0.45, 0.8, p));
    if (dim > 0.004) { g.fillStyle = `rgba(0, 0, 0, ${(dim * 0.55).toFixed(3)})`; g.fillRect(-big, -big, big * 2, big * 2); }

    tube(1.35, -5.2, 1, -3.9, ['#1c0f06', '#2e1a0b', '#160c05']);
    const open = 0.1 + 0.95 * smooth(0.36, 0.76, p);
    if (c > IRIS + 0.02 && open < 1.02) blades(open, 0.5 * (1 - smooth(0.2, 0.8, p)), u(IRIS));
    // The brass seat the blades turn in. From far away the barrel hides it.
    if (c > -3.4) {
      const inner = 1.02 * u(-3.75);
      const outer = Math.min(big * 1.5, 0.99 * u(-3.5));
      if (inner < big && outer > inner) {
        const shade = g.createLinearGradient(-inner * 0.5, -inner, inner * 0.4, inner);
        ['#ffd24a', '#ffa62a', '#a8480a', '#e0670c', '#b04a08'].forEach((t, i) => shade.addColorStop(i / 4, t));
        g.beginPath();
        g.arc(0, 0, outer, 0, TURN);
        g.arc(0, 0, inner, 0, TURN, true);
        g.fillStyle = shade;
        g.fill('evenodd');
      }
    }
    tube(0.962, -3.5, 1, -2, ['#20100a', '#553413', '#694017', '#603a16', '#52310c']);
    const straight = (name) => { g.rotate(-roll); shine(name); g.rotate(roll); };
    straight('glass3');
    if (has(art.rim)) ring('rim');
    else if (c > -1.8) {
      const inner = u(-2);
      const outer = Math.min(big * 1.5, 1.17 * u(-1.86));
      if (inner < big) {
        const shade = g.createLinearGradient(0, -inner, 0, inner);
        ['#4a1c05', '#d98a18', '#ffe07a'].forEach((t, i) => shade.addColorStop(i / 2, t));
        g.beginPath();
        g.arc(0, 0, outer, 0, TURN);
        g.arc(0, 0, inner, 0, TURN, true);
        g.fillStyle = shade;
        g.fill('evenodd');
      }
    }
    tube(1.155, -1.86, 1.2, -0.62, ['#2a1405', '#5a3815', '#563416', '#432812', '#33200f']);
    if (has(art.front)) ring('front', p * 1.5);
    else if (c > -0.5 && 1.2 * u(-0.6) < big) {
      g.beginPath();
      g.rect(-big, -big, big * 2, big * 2);
      g.arc(0, 0, 1.2 * u(-0.6), 0, TURN, true);
      g.fillStyle = '#120e0b';
      g.fill('evenodd');
    }
    // The bright line where the front ring meets the barrel
    if (c > -0.5) {
      const r = 1.2 * u(-0.6);
      if (r < big) {
        const shade = g.createLinearGradient(-r, -r, r, r);
        ['rgba(255, 240, 225, 0.75)', 'rgba(230, 200, 220, 0.3)', 'rgba(255, 240, 235, 0.7)'].forEach((t, i) => shade.addColorStop(i / 2, t));
        g.beginPath();
        g.arc(0, 0, r, 0, TURN);
        g.lineWidth = 1.4;
        g.strokeStyle = shade;
        g.stroke();
      }
    }
    straight('glass1');
    section.style.setProperty('--shade', smooth(0.74, 0.96, p).toFixed(3));
    section.style.setProperty('--rise', smooth(0.86, 1, p).toFixed(3));
    // The last frame is the photo exactly where the page has it
    canvas.style.visibility = p > 0.9985 && has(img) ? 'hidden' : '';
  }

  function loop(now) {
    const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000));
    // Only once the 3D one has bowed out: until then a slow frame is the 3D one being built.
    if (ease > 0.5 && el.classList.contains('is-flat')) { late = now - last > 38 ? late + 1 : Math.max(0, late - 0.5); if (late > 5) { late = 0; ease *= 0.8; last = now; requestAnimationFrame(loop); size(); return; } }
    last = now;
    if (off || !near) { running = false; return; }
    const goal = clamp(-el.getBoundingClientRect().top / far);
    if (at < 0) { at = goal; speed = 0; }
    const steps = Math.max(1, Math.round(dt / 0.008));
    for (let i = 0; i < steps && dt > 0; i += 1) { const t = dt / steps; speed += ((goal - at) * 190 - speed * 26) * t; at += speed * t; }
    if (Math.abs(goal - at) < 0.0004 && Math.abs(speed) < 0.002) { at = goal; speed = 0; }
    if (again || at !== shown) { again = false; shown = at; draw(clamp(at)); } else { running = false; return; }
    requestAnimationFrame(loop);
  }
  function kick() { if (!running && near && !off) { running = true; last = performance.now(); requestAnimationFrame(loop); } }

  get('tiny', TINY);
  [...Object.keys(RINGS), ...SOFT.map(([, name]) => name), ...Object.keys(GLASS)].forEach((name) => get(name));
  img.loading = 'eager';
  img.addEventListener('load', () => { again = true; kick(); });
  section.append(canvas);
  el.classList.add('is-ride');
  size();
  new ResizeObserver(size).observe(section);
  new IntersectionObserver((rows) => { near = rows[rows.length - 1].isIntersecting; if (near) { at = -1; again = true; } kick(); }, { rootMargin: '30% 0px' }).observe(el);
  addEventListener('scroll', kick, { passive: true });
  /* The 3D one is exactly underneath by now, so this one only has to fade. */
  el.addEventListener('scene:live', () => { off = true; canvas.classList.add('is-done'); setTimeout(() => { if (off) { canvas.width = 0; canvas.height = 0; } }, 700); });
  el.addEventListener('scene:flat', () => { off = false; canvas.classList.remove('is-done'); at = -1; size(); });
  matchMedia('(prefers-reduced-motion: reduce)').addEventListener('change', (e) => { if (!e.matches) return; off = true; canvas.remove(); el.classList.remove('is-ride'); section.style.removeProperty('--shade'); section.style.removeProperty('--rise'); });
  return { draw, size, at: () => at };
}
