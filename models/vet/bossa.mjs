/**
 * (2026-12-31) Treu la bossa d'eines i la seva tapa del costat dret del cinturó de la Vet: la mà i l'avantbraç hi topaven caminant. Només se'n treuen els
 * triangles: els vèrtexs es queden al seu lloc, que public/vet/ulleres.json en depèn.
 *
 *     node models/vet/bossa.mjs       sobre public/models/vet.glb, un sol cop, després de coll.mjs; amb --prova, només diu què hi troba
 */
import { fileURLToPath } from 'node:url';
import { NodeIO, VertexLayout } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer';
await Promise.all([MeshoptEncoder.ready, MeshoptDecoder.ready]);
const F = fileURLToPath(new URL('../../public/models/vet.glb', import.meta.url)), io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder }).setVertexLayout(VertexLayout.SEPARATE), doc = await io.read(F);
const p = doc.getRoot().listNodes().find((n) => n.getName() === 'roba').getMesh().listPrimitives()[0], P = p.getAttribute('POSITION'), I = p.getIndices().getArray(), n = P.getCount(), v = Array.from({ length: n }, (_, i) => P.getElement(i, []));
// les peces soltes: els triangles units pels vèrtexs que són al mateix lloc
const pare = Array.from({ length: n }, (_, i) => i), arrel = (i) => { while (pare[i] !== i) i = pare[i] = pare[pare[i]]; return i; }, on = new Map();
v.forEach((q, i) => { const k = q.map((x) => x.toFixed(4)).join(); if (on.has(k)) pare[arrel(i)] = arrel(on.get(k)); else on.set(k, i); });
for (let t = 0; t < I.length; t += 3) { pare[arrel(I[t])] = arrel(I[t + 1]); pare[arrel(I[t + 1])] = arrel(I[t + 2]); }
const peces = new Map();
for (let t = 0; t < I.length; t += 3) { const r = arrel(I[t]), o = peces.get(r) ?? { r, t: 0, min: [9, 9, 9], max: [-9, -9, -9] }; peces.set(r, o); o.t++; for (let k = 0; k < 3; k++) v[I[t + k]].forEach((x, j) => { o.min[j] = Math.min(o.min[j], x); o.max[j] = Math.max(o.max[j], x); }); }
const mida = (o) => o.max.map((x, j) => x - o.min[j]), cintura = [...peces.values()].filter((o) => o.min[1] > 0.8 && o.max[1] < 1.2 && o.t > 4);
if (process.argv.includes('--prova')) for (const o of cintura) console.log(o.t, 'triangles', o.min.map((x) => x.toFixed(3)).join(' '), '→', o.max.map((x) => x.toFixed(3)).join(' '));
// a la dreta de la Vet (-X), de la mida d'una capsa: ni el cinturó (que fa la volta) ni els trossos de tela
const fora = cintura.filter((o) => { const [x, y, z] = mida(o); return o.max[0] < -0.1 && x > 0.03 && x < 0.08 && y > 0.02 && y < 0.13 && z > 0.07 && z < 0.11; });
if (fora.length !== 2) throw new Error(`n'hi trobo ${fora.length} en lloc de 2 (la bossa i la tapa): ja està treta?`);
const treu = new Set(fora.map((o) => o.r)), queden = []; for (let t = 0; t < I.length; t += 3) if (!treu.has(arrel(I[t]))) queden.push(I[t], I[t + 1], I[t + 2]);
p.getIndices().setArray(new I.constructor(queden)); console.log('trets', (I.length - queden.length) / 3, 'triangles');
if (!process.argv.includes('--prova')) await io.write(F, doc);
