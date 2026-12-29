/**
 * (1850) Les cintes de la mascareta de Cabal: dues tires planes que envolten el cap de qui la porta, tibades sobre el que hi hagi (cabell, monyos, gorra). La de dalt
 * puja per sobre de l'orella; la de baix va al clatell. El model (models/cabal.py) només porta dos bastonets de goma per banda, que aquí es treuen.
 */
import * as THREE from 'three/webgpu';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), GOMA = new THREE.MeshStandardNodeMaterial({ color: '#23211f', roughness: 0.9 });
/** On surten de la mascareta (m, al model), quant s'enfilen cap enrere (graus) i l'ample. */
const CINTES = [{ y: 0.024, puja: 27, ample: 0.012 }, { y: -0.03, puja: 3, ample: 0.01 }], SURT = { x: 0.048, z: 0.052 }, GRUIX = 0.003, TROSSOS = 56;

let nua: THREE.BufferGeometry | null = null;
/** La mascareta sense els bastonets: els trossos solts de la malla que arriben darrere de la cara. */
function senseGomes(g: THREE.BufferGeometry): THREE.BufferGeometry {
  if (nua) return nua; const p = g.getAttribute('position'), i = g.getIndex()!, out: number[] = [], id = new Map<string, number>(), pare: number[] = [], fons: number[] = [], qui: number[] = [], cap = (a: number): number => { while (pare[a] !== a) a = pare[a] = pare[pare[a]]; return a; };
  for (let v = 0; v < p.count; v++) { const k = [p.getX(v), p.getY(v), p.getZ(v)].map((x) => Math.round(x * 5000)).join(); let n = id.get(k); if (n === undefined) { id.set(k, n = pare.length); pare.push(n); fons.push(p.getZ(v)); } qui.push(n); }
  const uneix = (a: number, b: number) => { a = cap(a); b = cap(b); if (a !== b) { pare[b] = a; fons[a] = Math.min(fons[a], fons[b]); } };
  for (let k = 0; k < i.count; k += 3) { uneix(qui[i.getX(k)], qui[i.getX(k + 1)]); uneix(qui[i.getX(k)], qui[i.getX(k + 2)]); }
  for (let k = 0; k < i.count; k += 3) if (fons[cap(qui[i.getX(k)])] > -0.05) out.push(i.getX(k), i.getX(k + 1), i.getX(k + 2));
  nua = g.clone(); nua.setIndex(out); return nua;
}
/** L'embolcall convex de punts plans, en sentit antihorari. */
function embolcall(P: THREE.Vector2[]): THREE.Vector2[] {
  P = [...P].sort((a, b) => a.x - b.x || a.y - b.y); const creu = (o: THREE.Vector2, a: THREE.Vector2, b: THREE.Vector2) => (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);
  const mitja = (Q: THREE.Vector2[]) => { const h: THREE.Vector2[] = []; for (const q of Q) { while (h.length > 1 && creu(h[h.length - 2], h[h.length - 1], q) <= 0) h.pop(); h.push(q); } h.pop(); return h; };
  return [...mitja(P), ...mitja([...P].reverse())];
}
/** Els punts del cap (al món): els vèrtexs que mou sobretot l'os del cap. */
function puntsCap(arrel: THREE.Object3D): THREE.Vector3[] {
  const r: THREE.Vector3[] = [];
  arrel.traverseVisible((o) => {
    const m = o as THREE.SkinnedMesh; if (!m.isSkinnedMesh) return; const os = new Set(m.skeleton.bones.flatMap((b, i) => (/head/i.test(b.name) ? [i] : []))), si = m.geometry.getAttribute('skinIndex'), sw = m.geometry.getAttribute('skinWeight');
    for (let i = 0; i < si.count; i++) { let w = 0; for (let k = 0; k < 4; k++) if (os.has(si.getComponent(i, k))) w += sw.getComponent(i, k); if (w > 0.6) r.push(m.getVertexPosition(i, V()).applyMatrix4(m.matrixWorld)); }
  });
  return r;
}
/** Posa les cintes a una mascareta que ja és al cap (`careta`, filla de l'os) de qui penja d'`arrel`. */
export function cintes(careta: THREE.Mesh, arrel: THREE.Object3D): void {
  careta.geometry = senseGomes(careta.geometry); arrel.updateMatrixWorld(true); careta.updateWorldMatrix(true, false); const M = careta.matrixWorld, inv = M.clone().invert(), eix = (x: number, y: number, z: number) => V(x, y, z).transformDirection(M), dreta = eix(1, 0, 0), dalt = eix(0, 1, 0), enrere = eix(0, 0, -1), cap = puntsCap(arrel);
  for (const { y, puja, ample } of CINTES) {
    const a = THREE.MathUtils.degToRad(puja), b = enrere.clone().multiplyScalar(Math.cos(a)).addScaledVector(dalt, Math.sin(a)), n = V().crossVectors(b, dreta).normalize(), E = V(SURT.x, y, SURT.z).applyMatrix4(M), D = V(-SURT.x, y, SURT.z).applyMatrix4(M), O = E.clone().add(D).multiplyScalar(0.5), mig = E.distanceTo(D) / 2;
    const P = [new THREE.Vector2(mig, 0), new THREE.Vector2(-mig, 0)]; for (const v of cap) { const q = v.clone().sub(O), s = q.dot(b); if (s > 0.03 && Math.abs(q.dot(n)) < ample) P.push(new THREE.Vector2(q.dot(dreta), s)); }
    const H = embolcall(P), k0 = H.indexOf(P[0]), volta = [...H.slice(k0), ...H.slice(0, k0)], corba: THREE.Vector2[] = [], L = [0]; for (let i = 1; i < volta.length; i++) L.push(L[i - 1] + volta[i].distanceTo(volta[i - 1]));
    for (let i = 0, k = 1; i <= TROSSOS; i++) { const l = L[L.length - 1] * i / TROSSOS; while (k < L.length - 1 && L[k] < l) k++; corba.push(volta[k - 1].clone().lerp(volta[k], (l - L[k - 1]) / (L[k] - L[k - 1] || 1))); }
    const pos: number[] = [], idx: number[] = []; corba.forEach((q, i) => {
      const t = corba[Math.min(i + 1, TROSSOS)].clone().sub(corba[Math.max(i - 1, 0)]).normalize(), fora = new THREE.Vector2(t.y, -t.x), punt = (d: number, h: number) => { const u = q.clone().addScaledVector(fora, d); return O.clone().addScaledVector(dreta, u.x).addScaledVector(b, u.y).addScaledVector(n, h).applyMatrix4(inv); };
      for (const [d, h] of [[0.001, -ample / 2], [GRUIX, -ample / 2], [GRUIX, ample / 2], [0.001, ample / 2]]) pos.push(...punt(d, h).toArray()); if (i) for (let k = 0; k < 4; k++) { const A = (i - 1) * 4, B = i * 4, m = (k + 1) % 4; idx.push(A + k, B + k, B + m, A + k, B + m, A + m); }
    });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); const pla = g.toNonIndexed(); pla.computeVertexNormals(); const c = new THREE.Mesh(pla, GOMA); c.name = 'cinta'; c.castShadow = true; careta.add(c);
  }
}
