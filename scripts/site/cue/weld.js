/**
 * Joins the pieces that never move apart into one, so a frame of Flare takes a handful of drawing steps, not hundreds.
 *
 * Every part that moves on its own is a joint. The still pieces under a joint become one shape per kind of surface, and
 * each keeps its own color as a color on the shape. It looks the same and it is several times quicker to draw.
 */
import { BufferAttribute, BufferGeometry, Color, Matrix3, Matrix4, Mesh, Vector3 } from 'three';
import { join as joinReal } from './real.js';

const v = new Vector3();
const n3 = new Matrix3();
const white = new Color(1, 1, 1);

function join(parts) {
  let count = 0;
  let faces = 0;
  for (const { geo } of parts) { count += geo.attributes.position.count; faces += geo.index ? geo.index.count : geo.attributes.position.count; }
  const pos = new Float32Array(count * 3);
  const nor = new Float32Array(count * 3);
  const col = new Float32Array(count * 3);
  const uv = new Float32Array(count * 2);
  const idx = new (count > 65535 ? Uint32Array : Uint16Array)(faces);
  let at = 0;
  let k = 0;
  for (const { geo, matrix, color } of parts) {
    const P = geo.attributes.position;
    const Q = geo.attributes.normal;
    const U = geo.attributes.uv;
    n3.getNormalMatrix(matrix);
    // A mirrored piece has its faces the wrong way round.
    const flip = matrix.determinant() < 0;
    for (let i = 0; i < P.count; i += 1) {
      const o = (at + i) * 3;
      v.fromBufferAttribute(P, i).applyMatrix4(matrix).toArray(pos, o);
      v.fromBufferAttribute(Q, i).applyMatrix3(n3).normalize().toArray(nor, o);
      col[o] = color.r; col[o + 1] = color.g; col[o + 2] = color.b;
      if (U) { uv[(at + i) * 2] = U.getX(i); uv[(at + i) * 2 + 1] = U.getY(i); }
    }
    const total = geo.index ? geo.index.count : P.count;
    for (let i = 0; i < total; i += 3) {
      const read = (j) => at + (geo.index ? geo.index.getX(j) : j);
      idx[k] = read(i); idx[k + 1] = read(i + (flip ? 2 : 1)); idx[k + 2] = read(i + (flip ? 1 : 2));
      k += 3;
    }
    at += P.count;
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(pos, 3));
  g.setAttribute('normal', new BufferAttribute(nor, 3));
  g.setAttribute('color', new BufferAttribute(col, 3));
  g.setAttribute('uv', new BufferAttribute(uv, 2));
  g.setIndex(new BufferAttribute(idx, 1));
  return g;
}

/**
 * joints: a Set of everything that moves by itself or shows and hides by itself. family(material): the shared material to
 * draw it with, and the color to give it, or null to leave the material alone.
 */
export function weld(root, joints, family) {
  const buckets = new Map();
  const gone = [];
  const walk = (node, matrix) => {
    for (const kid of [...node.children]) {
      if (joints.has(kid) || kid.isInstancedMesh) { weld(kid, joints, family); continue; }
      kid.updateMatrix();
      const m = new Matrix4().multiplyMatrices(matrix, kid.matrix);
      if (kid.isMesh) {
        const f = family(kid.material) || { material: kid.material, color: white };
        const key = `${f.material.uuid}${kid.castShadow}`;
        if (!buckets.has(key)) buckets.set(key, { material: f.material, cast: kid.castShadow, receive: kid.receiveShadow, parts: [] });
        buckets.get(key).parts.push({ geo: kid.geometry, matrix: m, color: f.color, stuff: f.stuff });
        gone.push(kid);
      }
      if (kid.children.length) walk(kid, m);
    }
  };
  walk(root, new Matrix4());
  gone.forEach((m) => m.removeFromParent());
  for (const { material, cast, receive, parts } of buckets.values()) {
    const m = new Mesh(parts[0].stuff ? joinReal(parts) : join(parts), material);
    m.castShadow = cast;
    m.receiveShadow = receive;
    root.add(m);
  }
}
