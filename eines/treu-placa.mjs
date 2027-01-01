/**
 * Treu d'un model ja cuit una placa (la planxa on hi havia un rètol) sense tornar-lo a coure: en treu els triangles i torna a omplir, a la llum i al color, el
 * tros de paret que tapava, com fa ombres-retols.mjs amb les lletres (1955). El script de Blender del model s'ha de canviar igualment.
 *
 *     node eines/treu-placa.mjs plaques.json [--prova]      [{ model, node, atles, m, caixa: [x0, y0, z0, x1, y1, z1], mou?, omple? }]
 *
 * `m` és com a llocs.json (les direccions x, y i enfora, i l'origen) i `caixa`, el que s'ha de treure, en aquelles coordenades. Amb `mou` (metres cap a x), en lloc
 * de treure-ho, ho mou. Amb `omple`, el que tapava es refà sencer amb el color del voltant: hi ha llocs amb taques de color a sota (d'arreglar les lletres).
 * Amb `taca`, no en treu res: només refà el tros de paret de `caixa` amb el color de just a sobre (per a restes d'una placa que ja no hi és).
 * `--prova` només diu què trauria.
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { NodeIO, VertexLayout } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { compactPrimitive, prune, reorder } from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer';
import sharp from 'sharp';
import { esborra, paret } from './ombres-retols.mjs';

const ARREL = fileURLToPath(new URL('../', import.meta.url)), PROVA = process.argv.includes('--prova'), feina = JSON.parse(readFileSync(process.argv[2], 'utf8'));
await Promise.all([MeshoptEncoder.ready, MeshoptDecoder.ready]);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder }).setVertexLayout(VertexLayout.SEPARATE);
/** Refà el tros de paret de sota de la placa (`ext`) amb el que té al voltant, a la mateixa fondària. */
function refes(punts, [[x0, x1], [y0, y1]], im, dalt = false) {
  const dins = (p, m) => p.x > x0 - m && p.x < x1 + m && p.y > y0 - m && p.y < y1 + m, V = 0.003, a = punts.filter((p) => dins(p, V)); if (!a.length) return 0;
  const g0 = a.reduce((s, p) => Math.min(s, p.g), Infinity) + 0.012, A = a.filter((p) => p.g < g0), fora = punts.filter((p) => !dins(p, V) && p.g < g0 && (!dalt || p.y > y1)); if (fora.length < 20) return 0;
  const pas = Math.max(1, Math.floor(fora.length / 1500)), B = fora.filter((_, i) => i % pas === 0), nous = A.map((p) => { const s = new Array(im.n).fill(0); let t = 0; for (const b of B) { const w = 1 / ((p.x - b.x) ** 2 + (p.y - b.y) ** 2) ** 1.5; t += w; for (let c = 0; c < im.n; c++) s[c] += w * im.data[b.on * im.n + c]; } return s.map((v) => Math.round(v / t)); });
  A.forEach((p, i) => nous[i].forEach((v, c) => { im.data[p.on * im.n + c] = v; })); return A.length;
}

for (const model of new Set(feina.map((f) => f.model))) {
  const cami = `${ARREL}public/${model}.glb`, doc = await io.read(cami), dir = `${ARREL}public/${model.split('/')[0]}/`, nodes = new Map(doc.getRoot().listNodes().filter((n) => n.getMesh()).map((n) => [n.getName(), n])), ims = new Map(), meus = feina.filter((f) => f.model === model);
  if (doc.getRoot().listTextures().length) throw new Error(`${model}: porta les textures a dins, i això no ho sap fer`);
  for (const d of meus) {
    const node = nodes.get(d.node), prim = node.getMesh().listPrimitives()[0], P = prim.getAttribute('POSITION'), U = prim.getAttribute('TEXCOORD_0'), I = prim.getIndices(), ix = I.getArray(), W = node.getWorldMatrix(), [ax, ay, az, bx, by, bz, cx, cy, cz, ox, oy, oz] = d.m, t = [0, 0, 0], X = [], UV = [];
    const inv = [[ax, ay, az], [bx, by, bz], [cx, cy, cz]].map((v) => { const q = v[0] ** 2 + v[1] ** 2 + v[2] ** 2; return v.map((x) => x / q); }), [x0, y0, z0, x1, y1, z1] = d.caixa;
    for (let i = 0; i < P.getCount(); i++) { P.getElement(i, t); const [a, b, c] = t; X.push(W[0] * a + W[4] * b + W[8] * c + W[12], W[1] * a + W[5] * b + W[9] * c + W[13], W[2] * a + W[6] * b + W[10] * c + W[14]); U.getElement(i, t); UV.push(t[0], t[1]); }
    const L = (i) => { const p = [X[i * 3] - ox, X[i * 3 + 1] - oy, X[i * 3 + 2] - oz]; return inv.map((v) => v[0] * p[0] + v[1] * p[1] + v[2] * p[2]); }, dins = (i) => { const p = L(i); return p[0] > x0 && p[0] < x1 && p[1] > y0 && p[1] < y1 && p[2] > z0 && p[2] < z1; };
    const queden = [], fora = []; for (let k = 0; k < ix.length; k += 3) (dins(ix[k]) && dins(ix[k + 1]) && dins(ix[k + 2]) ? fora : queden).push(ix[k], ix[k + 1], ix[k + 2]);
    // de punta a punta, el que s'ha tret (per veure que és la placa, i res més)
    if (d.taca) { fora.length = 0; queden.length = 0; queden.push(...ix); }
    const pt = d.taca ? [[x0, y0, z0], [x1, y1, z1]] : [...new Set(fora)].map(L), ext = [0, 1, 2].map((q) => [Math.min(...pt.map((p) => p[q])), Math.max(...pt.map((p) => p[q]))]); console.log(`${model} ${d.node} ${d.nom ?? ''}: ${fora.length / 3} triangles · ${ext.map((e) => e.map((v) => v.toFixed(4)).join('..')).join(' · ')}`);
    if (!fora.length && !d.taca) throw new Error('no hi ha res, en aquesta caixa'); if (PROVA) continue;
    const [e0, e1] = ext, w = e0[1] - e0[0], h = e1[1] - e1[0], mida = Math.min(w, h), E = 1e-4;
    // la placa, com si fos una lletra: tot el rectangle
    const q = { ...d, mida, espai: 1, caixa: [e0[0], e1[0], ext[2][0], e0[1], e1[1], ext[2][1]] }, c = (x, y) => [(x) / (E * mida), (y) / (E * mida)], lletres = { '': [0], '?': [0, [], []], '#': [0, [...c(e0[0], e1[0]), ...c(e0[1], e1[0]), ...c(e0[1], e1[1]), ...c(e0[0], e1[1])], [0, 1, 2, 0, 2, 3]] };
    for (const s of ['', '_l', '_o']) { const f = `${dir}${d.atles ?? d.node}${s}.webp`; if (!existsSync(f)) continue;
      if (!ims.has(f)) { const { data, info } = await sharp(readFileSync(f)).raw().toBuffer({ resolveWithObject: true }); ims.set(f, { data, w: info.width, h: info.height, n: info.channels, tocats: 0 }); }
      const im = ims.get(f), punts = paret(q, [{ P: X, U: UV, I: queden }], im.w, im.h); if (d.omple || d.taca) im.tocats += refes(punts, ext, im, d.taca);
      if (d.taca) { console.log(`   ${f.split('/').at(-1)}: ${im.tocats} punts`); continue; }
      const r = esborra(q, ['#'], lletres, punts, im, [], !s); im.tocats += r.tocats; console.log(`   ${f.split('/').at(-1)}: ${r.tocats} punts`); }
    if (d.taca) continue;
    if (d.mou) { const M = [W[0], W[1], W[2]], esc = M[0] ** 2 + M[1] ** 2 + M[2] ** 2, W3 = [0, 1, 2].map((e) => [W[e * 4], W[e * 4 + 1], W[e * 4 + 2]]), v = [ax, ay, az].map((a) => a * d.mou), loc = W3.map((e) => (e[0] * v[0] + e[1] * v[1] + e[2] * v[2]) / esc);
      for (const i of new Set(fora)) { P.getElement(i, t); P.setElement(i, t.map((a, k) => a + loc[k])); } }
    else { prim.setIndices(I.clone().setArray(new ix.constructor(queden))); compactPrimitive(prim); }
  }
  if (PROVA) continue;
  await doc.transform(prune({ keepAttributes: true, keepLeaves: true })); if (doc.getRoot().listExtensionsUsed().some((e) => e.extensionName === 'EXT_meshopt_compression')) await doc.transform(reorder({ encoder: MeshoptEncoder }));
  writeFileSync(cami, await io.writeBinary(doc));
  for (const [f, im] of ims) if (im.tocats) writeFileSync(f, await sharp(im.data, { raw: { width: im.w, height: im.h, channels: im.n } }).webp({ quality: f.endsWith('_l.webp') ? 94 : 89 }).toBuffer());
}
