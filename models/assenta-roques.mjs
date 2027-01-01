/**
 * Els blocs de l'escullera de la presa (presa.py, talussos()), assentats al talús: n'hi havia que no el tocaven, i amb el llac baix se'n veia la base a
 * l'aire (1999). Es fa sobre el model ja cuit, sense tornar a passar per Blender: cada bloc baixa fins que tot el seu contorn de baix és dins del talús
 * (o del terreny). S'ha de tornar a passar si es torna a exportar la presa.
 *   node models/assenta-roques.mjs [--prova]
 */
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer';

const F = 'public/presa/presa.glb'; await MeshoptDecoder.ready; await MeshoptEncoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder });
const doc = await io.read(F), prim = doc.getRoot().listNodes().find((n) => n.getName() === 'talus').getMesh().listPrimitives()[0], pos = prim.getAttribute('POSITION'), ix = prim.getIndices().getArray(), n = pos.getCount(), P = Array.from({ length: n }, (_, i) => pos.getElement(i, []));
// trossos: vèrtexs units per triangles o al mateix lloc (les costures dels UV)
const pare = Int32Array.from({ length: n }, (_, i) => i), arrel = (i) => { while (pare[i] !== i) i = pare[i] = pare[pare[i]]; return i; }, uneix = (a, b) => { a = arrel(a); b = arrel(b); if (a !== b) pare[a] = b; };
const lloc = new Map(); P.forEach((p, i) => { const k = p.map((v) => Math.round(v * 500)).join(); lloc.has(k) ? uneix(i, lloc.get(k)) : lloc.set(k, i); });
for (let i = 0; i < ix.length; i += 3) { uneix(ix[i], ix[i + 1]); uneix(ix[i], ix[i + 2]); }
const grups = new Map(); for (let i = 0; i < n; i++) { const r = arrel(i); (grups.get(r) ?? grups.set(r, []).get(r)).push(i); }
const blocs = [], terra = new Set(); for (const g of grups.values()) { const b = [0, 1, 2].map((c) => [Math.min(...g.map((i) => P[i][c])), Math.max(...g.map((i) => P[i][c]))]), mida = Math.max(...b.map(([a, z]) => z - a)); if (mida < 6) blocs.push({ g, b }); else for (const i of g) terra.add(i); }
console.log(`${grups.size} trossos, ${blocs.length} blocs, ${terra.size} vèrtexs de talús`);
// l'alçada del talús a (x, z): els triangles, en una graella de 2 m
const cel = new Map(); for (let i = 0; i < ix.length; i += 3) { if (!terra.has(ix[i])) continue; const t = [P[ix[i]], P[ix[i + 1]], P[ix[i + 2]]], x = t.map((p) => p[0]), z = t.map((p) => p[2]);
  for (let a = Math.floor(Math.min(...x) / 2); a <= Math.floor(Math.max(...x) / 2); a++) for (let b = Math.floor(Math.min(...z) / 2); b <= Math.floor(Math.max(...z) / 2); b++) { const k = a + ',' + b; (cel.get(k) ?? cel.set(k, []).get(k)).push(t); } }
const alt = (x, z) => { let y = -Infinity; for (const [a, b, c] of cel.get(Math.floor(x / 2) + ',' + Math.floor(z / 2)) ?? []) { const d = (b[2] - c[2]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[2] - c[2]); if (Math.abs(d) < 1e-9) continue; const u = ((b[2] - c[2]) * (x - c[0]) + (c[0] - b[0]) * (z - c[2])) / d, v = ((c[2] - a[2]) * (x - c[0]) + (a[0] - c[0]) * (z - c[2])) / d; if (u >= -1e-4 && v >= -1e-4 && u + v <= 1.0001) y = Math.max(y, u * a[1] + v * b[1] + (1 - u - v) * c[1]); } return y; };
let moguts = 0, max = 0, sense = 0; const falten = [];
for (const { g, b } of blocs) {
  const [cx, cz] = [(b[0][0] + b[0][1]) / 2, (b[2][0] + b[2][1]) / 2], y0 = b[1][0], h = b[1][1] - y0;
  // el contorn de baix: els vèrtexs del terç inferior. Cada un ha de quedar 5 cm per sota del talús; el que més en falta, mana (però en deixa veure com a mínim un terç)
  const f = g.filter((i) => P[i][1] < y0 + h * 0.34).map((i) => P[i][1] - alt(P[i][0], P[i][2])).filter(Number.isFinite); if (!f.length) { sense++; falten.push([cx.toFixed(1), y0.toFixed(1), cz.toFixed(1)]); continue; }
  const baixa = Math.min(Math.max(0, Math.max(...f) + 0.05), h * 0.62); if (baixa < 0.02) continue; moguts++; max = Math.max(max, baixa); for (const i of g) P[i][1] -= baixa;
}
console.log(`${moguts} blocs baixats (fins a ${max.toFixed(2)} m), ${sense} fora del talús`, falten.slice(0, 8).join(' | '));
if (!process.argv.includes('--prova')) { P.forEach((p, i) => pos.setElement(i, p)); await io.write(F, doc); }
