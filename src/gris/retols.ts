/**
 * Els rètols dels models, escrits en carregar-los: els textos surten de text/ca.json (`models`), i per traduir-los no cal tornar a coure res.
 * eines/retols.mjs treu les lletres dels models i apunta a retols/llocs.json on van i de quin punt de l'atles surten el color i la llum (cuits amb les
 * lletres catalanes). Aquí s'afegeixen a la mateixa malla: el material, les ombres i les còpies de la peça no noten cap diferència.
 */
import * as THREE from 'three/webgpu';
import T from './text/ca.json';

/** `m`: les direccions x, y i enfora de les lletres i l'origen (el centre del rètol). `uv`: [x, u, v, du/dx, du/dy, dv/dx, dv/dy] de cada tros. */
export interface Retol { clau: string; linia?: number; node: string; mida: number; espai?: number; ample: number; z: number; m: number[]; relleu?: { x: number[]; y: number[]; n: number[]; h: number[] }; uv: number[][] }
/** Per a cada caràcter: quant avança, els punts (x, y) i els triangles, en deumil·lèsimes de la mida (models/lletra.py). A la clau buida, on queda la línia de base. */
type Lletres = Record<string, [number, number[], number[]]>;
interface Dades { llocs: Record<string, Retol[]>; lletres: Lletres }
const E = 1e-4;
/** Un text més llarg que el català (més d'un 8 %) s'encongeix: els cartells no creixen. */
const MARGE = 1.08;

let dades: Promise<Dades> | undefined;
const carrega = () => dades ??= Promise.all([import('./retols/llocs.json'), import('./retols/lletra.json')]).then(([a, b]) => ({ llocs: a.default as unknown as Record<string, Retol[]>, lletres: b.default as unknown as Lletres }));

const textDe = (r: Retol) => { const t = (T.models as Record<string, string>)[r.clau] ?? r.clau; return r.linia == null ? t : t.split('\n')[r.linia] ?? ''; };

/** Escriu els rètols de `model` (el camí dins de public, sense .glb) a les seves malles. */
export async function posaRetols(model: string, escena: THREE.Object3D): Promise<void> {
  const { llocs, lletres } = await carrega(), L = llocs[model]; if (!L) return;
  for (const nom of new Set(L.map((r) => r.node))) {
    const o = escena.getObjectByName(nom); if (!(o instanceof THREE.Mesh)) { console.warn(`Lluna Grisa: rètols, sense la malla ${nom} (${model})`); continue; }
    o.updateWorldMatrix(true, false); afegeix(o.geometry, L.filter((r) => r.node === nom).map((r) => escriu(textDe(r), r, lletres)), o.matrixWorld.clone().invert());
  }
}

/** Un text sol, pla i de cara a +z, centrat; `mida` com a Blender (m). Per a les peces que el joc repeteix amb un text diferent (els números dels molls de Cabal). */
export async function lletres(text: string, mida: number): Promise<THREE.BufferGeometry> {
  const L = (await carrega()).lletres, p: number[] = [], i: number[] = []; let x = 0;
  for (const c of text) { const [av, punts, tris] = L[c], base = p.length / 3; for (let k = 0; k < punts.length; k += 2) p.push(x + punts[k] * E * mida, (punts[k + 1] + L[''][0]) * E * mida, 0); for (const t of tris) i.push(base + t); x += av * E * mida; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(i); g.translate(-x / 2, 0, 0); g.computeVertexNormals(); return g;
}

interface Tros { p: number[]; n: number[]; uv: number[]; i: number[] }

function escriu(text: string, r: Retol, lletres: Lletres): Tros {
  const out: Tros = { p: [], n: [], uv: [], i: [] }, { m } = r, esp = (r.espai ?? 1) * E * r.mida;
  const cs = [...text].map((c) => { const l = lletres[c]; if (!l) console.warn(`Lluna Grisa: rètols, falta el caràcter «${c}» (models/lletra.py)`); return l ?? lletres['?']; });
  // l'amplada: de la primera lletra al final de l'última, com Blender
  let ample = 0; for (const c of cs) ample += c[0] * esp;
  const s = Math.min(1, r.ample * MARGE / Math.max(ample, 1e-6)); let x = -ample / 2;
  const h = r.relleu && ((X: number, Y: number) => { const q = r.relleu!, [nx, ny] = q.n, a = THREE.MathUtils.clamp((X - q.x[0]) / (q.x[1] - q.x[0]), 0, 1) * (nx - 1), b = THREE.MathUtils.clamp((Y - q.y[0]) / (q.y[1] - q.y[0]), 0, 1) * (ny - 1), i = Math.min(nx - 2, Math.floor(a)), j = Math.min(ny - 2, Math.floor(b)), u = a - i, v = b - j, H = (k: number, l: number) => q.h[l * nx + k]; return (H(i, j) * (1 - u) + H(i + 1, j) * u) * (1 - v) + (H(i, j + 1) * (1 - u) + H(i + 1, j + 1) * u) * v; });
  for (const [av, punts, tris] of cs) {
    const base = out.p.length / 3, mig = (x + av * esp / 2) * s; let q = r.uv[0]; for (const k of r.uv) if (Math.abs(k[0] - mig) < Math.abs(q[0] - mig)) q = k;
    for (let k = 0; k < punts.length; k += 2) {
      const X = (x + punts[k] * E * r.mida) * s, Y = (punts[k + 1] + lletres[''][0]) * E * r.mida * s, z = h ? h(X, Y) : r.z, dx = X - mig;
      out.p.push(m[0] * X + m[3] * Y + m[6] * z + m[9], m[1] * X + m[4] * Y + m[7] * z + m[10], m[2] * X + m[5] * Y + m[8] * z + m[11]);
      const px = h ? (h(X + 0.01, Y) - h(X - 0.01, Y)) / 0.02 : 0, py = h ? (h(X, Y + 0.01) - h(X, Y - 0.01)) / 0.02 : 0, n = [0, 1, 2].map((e) => m[6 + e] - m[e] * px - m[3 + e] * py), l = Math.hypot(...n); out.n.push(n[0] / l, n[1] / l, n[2] / l);
      out.uv.push(q[1] + q[3] * dx + q[4] * Y, q[2] + q[5] * dx + q[6] * Y);
    }
    for (const k of tris) out.i.push(base + k);
    x += av * esp;
  }
  return out;
}
/** El mateix atribut, amb lloc per a `mes` vèrtexs (els nous, a 1). */
function creix(a: THREE.BufferAttribute | THREE.InterleavedBufferAttribute, mes: number): THREE.BufferAttribute | THREE.InterleavedBufferAttribute {
  const inter = a instanceof THREE.InterleavedBufferAttribute, vell = (inter ? a.data.array : a.array) as Float32Array, pas = inter ? a.data.stride : a.itemSize;
  const nou = new (vell.constructor as Float32ArrayConstructor)((a.count + mes) * pas); nou.set(vell.subarray(0, a.count * pas));
  const b = inter ? new THREE.InterleavedBufferAttribute(new THREE.InterleavedBuffer(nou, pas), a.itemSize, a.offset, a.normalized) : new THREE.BufferAttribute(nou, a.itemSize, a.normalized);
  for (let i = a.count; i < a.count + mes; i++) for (let k = 0; k < a.itemSize; k++) b.setComponent(i, k, 1);
  return b;
}

function afegeix(g: THREE.BufferGeometry, L: Tros[], inv: THREE.Matrix4): void {
  const n = L.reduce((s, t) => s + t.p.length / 3, 0), n0 = g.attributes.position.count, ix = g.index!, v = new THREE.Vector3(), gir = new THREE.Matrix3().getNormalMatrix(inv); if (!n) return;
  for (const nom of Object.keys(g.attributes)) g.setAttribute(nom, creix(g.attributes[nom] as THREE.BufferAttribute, n));
  const { position: P, normal: N, uv: U } = g.attributes, tots = new (n0 + n > 65535 ? Uint32Array : Uint16Array)(ix.count + L.reduce((s, t) => s + t.i.length, 0)); tots.set(ix.array); let a = n0, k = ix.count;
  for (const t of L) {
    for (const i of t.i) tots[k++] = a + i;
    for (let i = 0; i < t.p.length / 3; i++, a++) {
      v.fromArray(t.p, i * 3).applyMatrix4(inv); P.setXYZ(a, v.x, v.y, v.z);
      if (N) { v.fromArray(t.n, i * 3).applyMatrix3(gir).normalize(); N.setXYZ(a, v.x, v.y, v.z); }
      U.setXY(a, t.uv[i * 2], t.uv[i * 2 + 1]);
    }
  }
  g.setIndex(new THREE.BufferAttribute(tots, 1)); g.computeBoundingBox(); g.computeBoundingSphere();
}
