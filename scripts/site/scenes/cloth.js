/** A sheet of cloth. It drops over something and settles, stirs when what is under it moves, and comes off in one pull. */
import { BufferAttribute, BufferGeometry, DynamicDrawUsage } from 'three';

export class Cloth {
  /** n: threads each way. size: how wide, in units. passes: how stiff. */
  constructor(n, size, passes) {
    this.n = n; this.passes = passes; this.size = size;
    const N = n * n;
    this.p = new Float32Array(N * 3);
    this.q = new Float32Array(N * 3); // where each point was one step ago
    this.held = new Uint8Array(N);
    const pair = []; const rest = []; const d = size / (n - 1);
    const tie = (i, j, a, b, l) => { if (a >= 0 && b >= 0 && a < n && b < n) { pair.push(j * n + i, b * n + a); rest.push(l * d); } };
    for (let j = 0; j < n; j += 1) for (let i = 0; i < n; i += 1) { tie(i, j, i + 1, j, 1); tie(i, j, i, j + 1, 1); }
    for (let j = 0; j < n; j += 1) for (let i = 0; i < n; i += 1) { tie(i, j, i + 1, j + 1, Math.SQRT2); tie(i, j, i - 1, j + 1, Math.SQRT2); tie(i, j, i + 2, j, 2); tie(i, j, i, j + 2, 2); }
    this.pair = new Uint16Array(pair); this.rest = new Float32Array(rest);
    const g = new BufferGeometry(); this.geo = g;
    g.setAttribute('position', new BufferAttribute(this.p, 3).setUsage(DynamicDrawUsage));
    this.nor = new Float32Array(N * 3);
    g.setAttribute('normal', new BufferAttribute(this.nor, 3).setUsage(DynamicDrawUsage));
    const uv = new Float32Array(N * 2); const idx = [];
    for (let j = 0; j < n; j += 1) for (let i = 0; i < n; i += 1) { const k = j * n + i; uv[k * 2] = i / (n - 1); uv[k * 2 + 1] = j / (n - 1); if (i < n - 1 && j < n - 1) idx.push(k, k + n, k + 1, k + 1, k + n, k + n + 1); }
    g.setAttribute('uv', new BufferAttribute(uv, 2));
    g.setIndex(idx);
    /** What it lies on: a rounded shape this wide and this high, leaning a little if it likes. */
    this.over = { a: 1.5, h: 3.6, x: 0, z: 0, on: true };
    this.pull = null;
    this.left = 0;
  }

  /** Flat in the air, ready to drop, turned a little and not quite level. */
  lay(y, turn = 0.5) {
    const { n, size, p, q } = this; const c = Math.cos(turn); const s = Math.sin(turn);
    for (let j = 0; j < n; j += 1) for (let i = 0; i < n; i += 1) { const k = (j * n + i) * 3; const x = (i / (n - 1) - 0.5) * size; const z = (j / (n - 1) - 0.5) * size; p[k] = x * c - z * s; p[k + 2] = x * s + z * c; p[k + 1] = y + Math.sin(x * 2.1 + z) * 0.14 + Math.cos(z * 2.6 - x) * 0.12; }
    q.set(p); this.held.fill(0); this.pull = null; this.over.on = true;
  }

  /** Takes hold of the middle. to(t): how far the hand has moved after t seconds. */
  grab(to) {
    const { n, p, held } = this; held.fill(0); this.hold = [];
    const m = (n - 1) / 2; const r = n * 0.085;
    for (let j = 0; j < n; j += 1) for (let i = 0; i < n; i += 1) if (Math.hypot(i - m, j - m) < r) { const k = j * n + i; held[k] = 1; this.hold.push([k, p[k * 3], p[k * 3 + 1], p[k * 3 + 2]]); }
    this.pull = { t: 0, to };
  }

  step(h) {
    const { p, q, held, pair, rest, over, n } = this; const N = n * n;
    const drop = -26 * h * h; const drag = this.pull ? 0.992 : 0.984;
    for (let i = 0; i < N; i += 1) {
      if (held[i]) continue;
      const k = i * 3;
      for (let a = 0; a < 3; a += 1) { const v = (p[k + a] - q[k + a]) * drag; q[k + a] = p[k + a]; p[k + a] += v; }
      p[k + 1] += drop;
    }
    if (this.pull) { this.pull.t += h; const [x, y, z] = this.pull.to(this.pull.t); for (const [k, a, b, c] of this.hold) { p[k * 3] = a + x; p[k * 3 + 1] = b + y; p[k * 3 + 2] = c + z; } }
    for (let it = 0; it < this.passes; it += 1) {
      for (let i = 0, e = 0; e < rest.length; i += 2, e += 1) {
        const a = pair[i] * 3; const b = pair[i + 1] * 3;
        const x = p[b] - p[a]; const y = p[b + 1] - p[a + 1]; const z = p[b + 2] - p[a + 2];
        const l = Math.sqrt(x * x + y * y + z * z) || 1e-6;
        const A = held[pair[i]]; const B = held[pair[i + 1]]; if (A && B) continue;
        const f = ((l - rest[e]) / l) * (A || B ? 1 : 0.5);
        if (!A) { p[a] += x * f; p[a + 1] += y * f; p[a + 2] += z * f; }
        if (!B) { p[b] -= x * f; p[b + 1] -= y * f; p[b + 2] -= z * f; }
      }
      if (it % 2 && it < this.passes - 1) continue;
      for (let i = 0; i < N; i += 1) {
        const k = i * 3; if (held[i]) continue;
        if (over.on && p[k + 1] > 0) {
          const y = p[k + 1] / over.h; const x = (p[k] - over.x * y) / over.a; const z = (p[k + 2] - over.z * y) / over.a;
          const r = x * x + z * z; const f = r * Math.sqrt(r) + y * y * y;
          if (f < 1) { const u = 1 / Math.max(0.2, Math.cbrt(f)); p[k] += x * over.a * (u - 1); p[k + 1] *= u; p[k + 2] += z * over.a * (u - 1); const g = 0.4; q[k] += (p[k] - q[k]) * g; q[k + 1] += (p[k + 1] - q[k + 1]) * g; q[k + 2] += (p[k + 2] - q[k + 2]) * g; }
        }
        if (p[k + 1] < 0.03) { p[k + 1] = 0.03; q[k] += (p[k] - q[k]) * 0.7; q[k + 2] += (p[k + 2] - q[k + 2]) * 0.7; }
      }
    }
  }

  /** Moves on by dt, in even steps, and gives the light something to work with. */
  move(dt) {
    this.left = Math.min(0.05, this.left + dt); const h = 1 / 60;
    let any = false;
    while (this.left >= h * 0.98) { this.step(h); this.left -= h; any = true; }
    if (any) this.show();
  }

  show() {
    const { p, nor, n } = this;
    for (let j = 0; j < n; j += 1) for (let i = 0; i < n; i += 1) {
      const l = (j * n + Math.max(0, i - 1)) * 3; const r = (j * n + Math.min(n - 1, i + 1)) * 3; const u = (Math.max(0, j - 1) * n + i) * 3; const d = (Math.min(n - 1, j + 1) * n + i) * 3;
      const ax = p[r] - p[l]; const ay = p[r + 1] - p[l + 1]; const az = p[r + 2] - p[l + 2]; const bx = p[d] - p[u]; const by = p[d + 1] - p[u + 1]; const bz = p[d + 2] - p[u + 2];
      const x = by * az - bz * ay; const y = bz * ax - bx * az; const z = bx * ay - by * ax; const s = 1 / (Math.sqrt(x * x + y * y + z * z) || 1); const k = (j * n + i) * 3;
      nor[k] = x * s; nor[k + 1] = y * s; nor[k + 2] = z * s;
    }
    this.geo.attributes.position.needsUpdate = true; this.geo.attributes.normal.needsUpdate = true;
  }
}
