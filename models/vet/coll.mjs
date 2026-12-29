/**
 * (1854) Canvia el coll i les espatlles de la granota de la Vet, trencats, pels sencers de coll.json (coll.py). Els vèrtexs que ja hi havia no es toquen
 * (public/vet/ulleres.json en depèn, i s'hi posa al dia el total): només se'n treuen els triangles, i els nous van al final. També aprima la pell
 * que hi queda a sota, que quan inclina el cap el travessava.
 *
 *     node models/vet/coll.mjs       sobre public/models/vet.glb, un sol cop, després de camal.mjs
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { NodeIO, VertexLayout } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer';
await Promise.all([MeshoptEncoder.ready, MeshoptDecoder.ready]);
const cami = (r) => fileURLToPath(new URL(r, import.meta.url)), F = cami('../../public/models/vet.glb'), io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder }).setVertexLayout(VertexLayout.SEPARATE), doc = await io.read(F);
const node = (nom) => doc.getRoot().listNodes().find((n) => n.getName() === nom), peca = JSON.parse(readFileSync(cami('coll.json'), 'utf8')), p = node('roba').getMesh().listPrimitives()[0], A = (s) => p.getAttribute(s), n = A('POSITION').getCount(), d2 = (a, b) => (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2;
/** Deixa només els triangles que passen: `si(centre)`. */
const filtra = (q, si) => { const P = q.getAttribute('POSITION'), I = q.getIndices().getArray(), r = []; for (let t = 0; t < I.length; t += 3) { const v = [0, 1, 2].map((k) => P.getElement(I[t + k], [])), c = [0, 1, 2].map((j) => (v[0][j] + v[1][j] + v[2][j]) / 3); if (si(c)) r.push(I[t], I[t + 1], I[t + 2]); } return [r, I.length / 3 - r.length / 3]; };
const [queden, trets] = filtra(p, (c) => c[1] < 1.29 || !peca.vell.some((x) => d2(x, c) < 1e-8)); if (trets !== peca.vell.length) throw new Error(`en trobo ${trets} de ${peca.vell.length}: ja està canviat?`);
// la tela, un tros llis de l'atles (de 2048)
const PEG = [704, 1300, 150, 86], min = [0, 1, 2].map((j) => Math.min(...peca.p.map((q) => q[j]))), max = [0, 1, 2].map((j) => Math.max(...peca.p.map((q) => q[j]))), noms = node('roba').getSkin().listJoints().map((j) => j.getName());
const nous = peca.p.map((q, i) => { const top = Object.entries(peca.w[i]).map(([k, w]) => { const j = noms.indexOf(k); if (j < 0) throw new Error('no hi ha l\'os ' + k); return [j, w]; }).sort((a, b) => b[1] - a[1]).slice(0, 4); if (!top.length) throw new Error('sense pes ' + i); while (top.length < 4) top.push([0, 0]); const suma = top.reduce((a, x) => a + x[1], 0);
  return { POSITION: q, NORMAL: peca.n[i], TEXCOORD_0: [(PEG[0] + PEG[2] * (q[0] - min[0]) / (max[0] - min[0])) / 2048, (PEG[1] + PEG[3] * (q[2] - min[2]) / (max[2] - min[2])) / 2048], JOINTS_0: top.map((x) => x[0]), WEIGHTS_0: top.map((x) => x[1] / suma) }; });
for (const s of p.listSemantics()) { const a = A(s), vell = a.getArray(), m = a.getElementSize(), arr = new vell.constructor((n + nous.length) * m); arr.set(vell); a.setArray(arr); nous.forEach((q, i) => { if (!q[s]) throw new Error('falta ' + s); a.setElement(n + i, q[s]); }); }
p.getIndices().setArray(new (n + nous.length > 65535 ? Uint32Array : Uint16Array)([...queden, ...peca.t.map((i) => i + n)]));
// la pell: per sota de la vora de dalt del coll (o de l'escot, al davant), s'aprima fins a 12 o 17 mm cap al mig del coll, que quan inclina el cap no travessi la tela
const ESCOT = 1.37, [k0, m] = peca.coll, cap = node('cap').getMesh().listPrimitives()[0].getAttribute('POSITION'), P = Array.from({ length: cap.getCount() }, (_, i) => cap.getElement(i, [])), mx = 0.01, mz = 0.088;      // el mig del coll
const rumb = (q) => Math.atan2(q[0] - mx, q[2] - mz), dalt = (a) => { let y = ESCOT; for (let i = k0; i < k0 + m; i++) { const d = Math.abs(rumb(peca.p[i]) - a); if (Math.min(d, 2 * Math.PI - d) < 0.12) y = Math.max(y, peca.p[i][1]); } return y; }; let aprimats = 0;
P.forEach((q, i) => { if (q[1] > 1.46) return; const k = Math.max(0, Math.min(1, (dalt(rumb(q)) - q[1]) / 0.016)), r = Math.hypot(q[0] - mx, q[2] - mz), fons = Math.abs(rumb(q)) < 0.9 ? 0.012 : 0.017, f = 1 - Math.min(0.6, fons * k * k * (3 - 2 * k) / r); if (k > 0) { aprimats++; cap.setElement(i, [mx + (q[0] - mx) * f, q[1], mz + (q[2] - mz) * f]); } });
if (!process.argv.includes('--prova')) { await io.write(F, doc); const u = cami('../../public/vet/ulleres.json'), j = JSON.parse(readFileSync(u, 'utf8')); j.total = n + nous.length; writeFileSync(u, JSON.stringify(j)); }
console.log('trets', trets, 'triangles; nous', nous.length, 'vèrtexs i', peca.t.length / 3, 'triangles; punts de pell aprimats', aprimats);
