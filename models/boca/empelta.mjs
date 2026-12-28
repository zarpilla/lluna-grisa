/**
 * Posa a la cara de l'Iri les formes de la boca, les celles i el somriure (formes.py, objectius CC0 de MakeHuman): public/models/iri-real.glb. Si ja hi eren, les canvia.
 *     node models/boca/descomprimeix.mjs && blender -b -P models/boca/formes.py     (les calcula: ~/.cache/tebia-tmp/boca/formes.json)
 *     node models/boca/empelta.mjs      (el model continua comprimit)
 * Dents no n'hi ha: de prop no quedaven bé (2026-12-28). L'interior de la boca, que ja és a la malla, l'enfosqueix el material de la pell (iri-real.ts).
 */
import { readFileSync, writeFileSync } from 'node:fs'; import { homedir } from 'node:os'; import { fileURLToPath } from 'node:url';
import { NodeIO, VertexLayout } from '@gltf-transform/core'; import { ALL_EXTENSIONS } from '@gltf-transform/extensions'; import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer';
await Promise.all([MeshoptEncoder.ready, MeshoptDecoder.ready]);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder }).setVertexLayout(VertexLayout.SEPARATE), G = fileURLToPath(new URL('../../public/models/iri-real.glb', import.meta.url));
const F = JSON.parse(readFileSync(`${homedir()}/.cache/tebia-tmp/boca/formes.json`, 'utf8')), doc = await io.read(G);
const R = doc.getRoot();
const cap = R.listNodes().find((n) => n.getName() === 'cap').getMesh(), pr = cap.listPrimitives()[0], buf = R.listBuffers()[0], P = pr.getAttribute('POSITION').getArray(), ix = pr.getIndices().getArray(), n = P.length / 3;
for (const t of pr.listTargets()) { for (const a of t.listAttributes()) a.dispose(); t.dispose(); }
if (!(P instanceof Float32Array)) throw new Error('les posicions del cap no són decimals');
let pitjor = 0; for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) pitjor = Math.max(pitjor, Math.abs(P[i * 3 + k] - F.cap[i]?.[k])); if (F.cap.length !== n || !(pitjor < 1e-3)) throw new Error(`els vèrtexs no són els mateixos (${F.cap.length}/${n}, ${pitjor})`);
/** Les normals que canvien, en bytes: de prop no es nota i ocupen la quarta part. */
const bytes = (a) => doc.createAccessor().setType('VEC3').setNormalized(true).setArray(Int8Array.from(a, (x) => Math.max(-127, Math.min(127, Math.round(x * 127))))).setBuffer(buf);
const NOMS = Object.keys(F).filter((k) => k.startsWith('f_')).map((k) => k.slice(2)), rod = (a, q) => a.map((x) => Math.round(x * q) / q), acc = (a) => doc.createAccessor().setType('VEC3').setArray(a).setBuffer(buf);
/** Les normals d'una posició de la malla, soldada pels vèrtexs de MakeHuman (si no, es veurien les costures de la textura). */
const normals = (pos) => { const s = new Float64Array(20000 * 3); for (let t = 0; t < ix.length; t += 3) { const [a, b, c] = [ix[t] * 3, ix[t + 1] * 3, ix[t + 2] * 3], u = [0, 1, 2].map((k) => pos[b + k] - pos[a + k]), v = [0, 1, 2].map((k) => pos[c + k] - pos[a + k]), m = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; for (const i of [ix[t], ix[t + 1], ix[t + 2]]) for (let k = 0; k < 3; k++) s[F.I[i] * 3 + k] += m[k]; }
  const o = new Float32Array(n * 3); for (let i = 0; i < n; i++) { const j = F.I[i] * 3, l = Math.hypot(s[j], s[j + 1], s[j + 2]) || 1; for (let k = 0; k < 3; k++) o[i * 3 + k] = s[j + k] / l; } return o; };
const base = normals(P);
for (const nom of NOMS) { const d = new Float32Array(F['f_' + nom].flat()), nn = normals(P.map((x, i) => x + d[i])).map((x, i) => x - base[i]); pr.addTarget(doc.createPrimitiveTarget(nom).setAttribute('POSITION', acc(rod(d, 16384))).setAttribute('NORMAL', bytes(nn))); }
cap.setExtras({ targetNames: NOMS }).setWeights(NOMS.map(() => 0));
writeFileSync(G, await io.writeBinary(doc)); console.log(NOMS.join(' '), '·', pitjor.toFixed(5));
