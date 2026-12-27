/**
 * (1715) Els baixos de la granota de la Vet, ben posats dins de les botes: el que quedava per fora de la canya va a 7 mm de la cara de dins, i es mou amb
 * els mateixos ossos que la bota, perquè tampoc no en surti caminant. L'ordre dels vèrtexs no canvia (public/vet/ulleres.json en depèn).
 *
 *     node models/vet/botes.mjs        sobre public/models/vet.glb, després de v6.py; serveix comprimit i sense comprimir
 */
import { fileURLToPath } from 'node:url';
import { NodeIO, VertexLayout } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer';
await Promise.all([MeshoptEncoder.ready, MeshoptDecoder.ready]);
const F = fileURLToPath(new URL('../../public/models/vet.glb', import.meta.url)), io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder }).setVertexLayout(VertexLayout.SEPARATE), doc = await io.read(F), MARGE = 0.007;
const p = doc.getRoot().listNodes().find((n) => n.getName() === 'roba').getMesh().listPrimitives()[0], P = p.getAttribute('POSITION'), J = p.getAttribute('JOINTS_0'), W = p.getAttribute('WEIGHTS_0'), I = p.getIndices().getArray(), n = P.getCount();
const v = Array.from({ length: n }, (_, i) => P.getElement(i, [])), par = Int32Array.from({ length: n }, (_, i) => i), arrel = (i) => { while (par[i] !== i) i = par[i] = par[par[i]]; return i; }, vist = new Map();
v.forEach((q, i) => { const k = q.map((x) => x.toFixed(5)).join(); if (vist.has(k)) par[arrel(i)] = arrel(vist.get(k)); else vist.set(k, i); });
for (let t = 0; t < I.length; t += 3) { par[arrel(I[t])] = arrel(I[t + 1]); par[arrel(I[t])] = arrel(I[t + 2]); }
const illes = new Map(); for (let i = 0; i < n; i++) { const a = arrel(i); if (!illes.has(a)) illes.set(a, []); illes.get(a).push(i); }
const L = [...illes.values()], alt = (l, f) => f(...l.map((i) => v[i][1])), granota = L.reduce((a, b) => (b.length > a.length ? b : a)), botes = L.filter((l) => alt(l, Math.min) < 0.03 && alt(l, Math.max) > 0.3);
if (botes.length !== 2) throw new Error(`esperava dues botes: ${botes.length}`);
let moguts = 0, max = 0;
for (const b of botes) {
  const es = new Set(b), tri = []; for (let t = 0; t < I.length; t += 3) if (es.has(I[t])) tri.push([v[I[t]], v[I[t + 1]], v[I[t + 2]]]);
  const s = Math.sign(b.reduce((a, i) => a + v[i][0], 0)), dalt = alt(b, Math.max), cama = granota.filter((i) => v[i][0] * s > 0 && v[i][1] < dalt + 0.01);
  const canya = b.filter((i) => v[i][1] > dalt - 0.08), mig = (k) => canya.reduce((a, i) => a + v[i][k], 0) / canya.length, cx = mig(0), cz = mig(2);
  /** Des de l'eix de la canya cap enfora: a quina distància hi ha la cara de dins. */
  const dins = (y, dx, dz) => { let r = Infinity; for (const [A, B, C] of tri) {
    const e1 = B.map((x, k) => x - A[k]), e2 = C.map((x, k) => x - A[k]), h = [-dz * e2[1], dz * e2[0] - dx * e2[2], dx * e2[1]], a = e1[0] * h[0] + e1[1] * h[1] + e1[2] * h[2]; if (Math.abs(a) < 1e-12) continue;
    const q = [cx - A[0], y - A[1], cz - A[2]], u = (q[0] * h[0] + q[1] * h[1] + q[2] * h[2]) / a; if (u < 0 || u > 1) continue;
    const c = [q[1] * e1[2] - q[2] * e1[1], q[2] * e1[0] - q[0] * e1[2], q[0] * e1[1] - q[1] * e1[0]], w = (dx * c[0] + dz * c[2]) / a; if (w < 0 || u + w > 1) continue;
    const t = (e2[0] * c[0] + e2[1] * c[1] + e2[2] * c[2]) / a; if (t > 0.01 && t < r) r = t; } return r; };
  for (const i of cama) {
    const [x, y, z] = v[i], r = Math.hypot(x - cx, z - cz), dx = (x - cx) / r, dz = (z - cz) / r, d = Math.min(dins(y, dx, dz), dins(y - 0.012, dx, dz)); if (d === Infinity) continue;
    const nou = Math.min(r, d - MARGE); if (r - nou > 1e-5) { moguts++; max = Math.max(max, r - nou); P.setElement(i, [cx + dx * nou, y, cz + dz * nou].map((x) => Math.round(x * 16384) / 16384)); }
    const m = b.reduce((a, k) => (Math.hypot(v[k][0] - x, v[k][1] - y, v[k][2] - z) < Math.hypot(v[a][0] - x, v[a][1] - y, v[a][2] - z) ? k : a)); J.setElement(i, J.getElement(m, [])); W.setElement(i, W.getElement(m, []));
  }
  console.log('bota', s, 'dalt', dalt.toFixed(3), 'vèrtexs de dins', cama.length);
}
await io.write(F, doc); console.log(`moguts ${moguts}, com a molt ${(max * 1000).toFixed(0)} mm`);
