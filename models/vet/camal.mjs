/**
 * (1716) Al camal dret de la granota de la Vet hi falta una falca de tela, per fora, del genoll a la bota: se'n veien les dents de la vora. Aquí s'hi cus una
 * peça que passa un dit per sota de les dues vores. Els vèrtexs que ja hi havia no es toquen (public/vet/ulleres.json en depèn, i s'hi posa al dia el total): els nous van al final.
 *
 *     node models/vet/camal.mjs       sobre public/models/vet.glb, un sol cop, després de botes.mjs; serveix comprimit i sense comprimir
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { NodeIO, VertexLayout } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer';
await Promise.all([MeshoptEncoder.ready, MeshoptDecoder.ready]);
const F = fileURLToPath(new URL('../../public/models/vet.glb', import.meta.url)), io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder }).setVertexLayout(VertexLayout.SEPARATE), doc = await io.read(F);
const p = doc.getRoot().listNodes().find((n) => n.getName() === 'roba').getMesh().listPrimitives()[0], A = (s) => p.getAttribute(s), P = A('POSITION'), I = p.getIndices().getArray(), n = P.getCount();
const v = Array.from({ length: n }, (_, i) => P.getElement(i, [])), k = (i) => v[i].map((x) => x.toFixed(4)).join();
// la vora del forat: les arestes d'un sol triangle, a fora del camal dret, entre el genoll i la canya
const ed = new Map(); for (let t = 0; t < I.length; t += 3) for (const [a, b] of [[0, 1], [1, 2], [2, 0]]) { const c = [k(I[t + a]), k(I[t + b])].sort().join('|'); const e = ed.get(c); if (e) e.n++; else ed.set(c, { n: 1, i: [I[t + a], I[t + b]] }); }
const vora = [...new Map([...ed.values()].filter((e) => e.n === 1).flatMap((e) => e.i).filter((i) => v[i][0] < -0.18 && v[i][0] > -0.2 && v[i][1] > 0.36 && v[i][1] < 0.5295).map((i) => [k(i), i])).values()];
if (vora.length < 30) throw new Error(`no hi trobo el forat (${vora.length}): ja està cosit?`);
const mig = (y) => 0.098 - (0.5295 - y) * 0.62, davant = vora.filter((i) => v[i][2] > Math.max(mig(v[i][1]), 0.0)), darrere = vora.filter((i) => !davant.includes(i));
/** El valor suavitzat d'una vora a l'alçada y. */
const llis = (l, y, f) => { let s = 0, w = 0; for (const i of l) { const q = Math.exp(-(((v[i][1] - y) / 0.012) ** 2)) + 1e-9; s += q * f(i); w += q; } return s / w; };
/** On és la tela, mirant des de fora. */
const tris = []; for (let t = 0; t < I.length; t += 3) { const q = [v[I[t]], v[I[t + 1]], v[I[t + 2]]]; if (q.every((x) => x[0] < -0.1 && x[1] > 0.3 && x[1] < 0.6)) tris.push([q, [I[t], I[t + 1], I[t + 2]]]); }
const toca = (y, z, maxim = -0.15) => { let r = null; for (const [[a, b, c], i] of tris) { const d = (b[1] - a[1]) * (c[2] - a[2]) - (c[1] - a[1]) * (b[2] - a[2]); if (Math.abs(d) < 1e-12) continue; const u = ((y - a[1]) * (c[2] - a[2]) - (c[1] - a[1]) * (z - a[2])) / d, w = ((b[1] - a[1]) * (z - a[2]) - (y - a[1]) * (b[2] - a[2])) / d; if (u < 0 || w < 0 || u + w > 1) continue; const x = a[0] + u * (b[0] - a[0]) + w * (c[0] - a[0]); if (x < maxim && (!r || x < r.x)) r = { x, i, u, w }; } return r; };
const FILES = 26, COLS = 12, Y0 = 0.54, Y1 = 0.345, SOTA = 0.0015, DIT = 0.026, PANXA = 0.1, files = [];
/** L'arc de cada fila: de la vora de davant a la de darrere (mirant més les puntes que surten que les dents que entren), i un dit més per banda. */
const fora = (l, y) => { let s = 0, w = 0; for (const i of l) { const q = Math.exp(-(((v[i][1] - y) / 0.016) ** 2) - (v[i][0] + 0.19) * 200) + 1e-9; s += q * v[i][0]; w += q; } return s / w; };
for (let f = 0; f <= FILES; f++) {
  const y = Y0 + (Y1 - Y0) * f / FILES, yy = Math.min(y, 0.526), zF = llis(davant, yy, (i) => v[i][2]), zB = Math.min(llis(darrere, yy, (i) => v[i][2]), zF - 0.004);
  files.push({ y, zF, zB, a_: zF + DIT, b_: zB - DIT, xF: fora(davant, yy), xB: fora(darrere, yy) });
}
const G = files.map((q) => Array.from({ length: COLS + 1 }, (_, c) => { const z = q.a_ + (q.b_ - q.a_) * c / COLS, w = q.zF - q.zB, s = (q.zF - z) / w; return [q.xF + (q.xB - q.xF) * Math.max(0, Math.min(1, s)) - PANXA * w * 4 * s * (1 - s) + SOTA, q.y, z]; }));
// on ja hi ha tela, just a sota (seguint-la, i no pas l'arc: a les dents de la vora s'hi veien puntets foscos)
for (const q of G.flat()) { const t = toca(Math.max(q[1], 0.36), q[2]); if (t && Math.abs(t.x - q[0]) < 0.016) q[0] = t.x + SOTA; }
const nous = []; const prop = (l, q) => l.reduce((a, i) => (Math.abs(v[i][1] - q[1]) < Math.abs(v[a][1] - q[1]) ? i : a));
// la textura: la tela de davant, emmirallada a la vora (així no s'hi veu cap tall)
const U = A('TEXCOORD_0'), uv = (y, z) => { const t = toca(y, z); if (!t) return null; const [a, b, c] = t.i.map((i) => U.getElement(i, [])); return [0, 1].map((j) => a[j] + t.u * (b[j] - a[j]) + t.w * (c[j] - a[j])); };
const mira = files.map((q) => { const y = Math.max(q.y, 0.366), r = uv(y, q.a_ + 0.002), s = uv(y, q.a_ + 0.03); return r && s && Math.hypot(r[0] - s[0], r[1] - s[1]) < 0.06 ? [r, [(s[0] - r[0]) / 0.028, (s[1] - r[1]) / 0.028]] : null; }), med = (l) => l.sort((a, b) => a - b)[l.length >> 1], du = [0, 1].map((j) => med(mira.filter(Boolean).map((q) => q[1][j])));
const triaUV = new Map(); for (let i = 0; i < n; i++) if (U.getElement(i, [])[0] > 0.53 && U.getElement(i, [])[0] < 0.58 && davant.some((d) => k(d) === k(i))) triaUV.set(k(i), i);
const base = [...triaUV.values()], recta = (j) => { const m = base.length, ys = base.map((i) => v[i][1]), us = base.map((i) => U.getElement(i, [])[j]), my = ys.reduce((a, b) => a + b) / m, mu = us.reduce((a, b) => a + b) / m, b = ys.reduce((a, y, i) => a + (y - my) * (us[i] - mu), 0) / ys.reduce((a, y) => a + (y - my) ** 2, 0); return (y) => mu + b * (y - my); }, u0 = recta(0), v0 = recta(1);
console.log('davant', davant.length, 'darrere', darrere.length, 'uv per metre', du, 'base uv', base.length);
G.forEach((fila, f) => fila.forEach((q, c) => {
  const s = c / COLS, dy = G[Math.min(f + 1, FILES)][c].map((x, j) => x - G[Math.max(f - 1, 0)][c][j]), dz = fila[Math.min(c + 1, COLS)].map((x, j) => x - fila[Math.max(c - 1, 0)][j]);
  let N = [dy[1] * dz[2] - dy[2] * dz[1], dy[2] * dz[0] - dy[0] * dz[2], dy[0] * dz[1] - dy[1] * dz[0]]; const l = Math.hypot(...N) * (N[0] > 0 ? -1 : 1); N = N.map((x) => x / l);
  const pes = new Map(), mes = (i, w) => { const J = A('JOINTS_0').getElement(i, []), W = A('WEIGHTS_0').getElement(i, []); J.forEach((j, t) => pes.set(j, (pes.get(j) ?? 0) + W[t] * w)); }; mes(prop(davant, q), 1 - s); mes(prop(darrere, q), s);
  const top = [...pes].sort((a, b) => b[1] - a[1]).slice(0, 4); while (top.length < 4) top.push([0, 0]); const suma = top.reduce((a, x) => a + x[1], 0), d = Math.abs(q[2] - (files[f].a_ - DIT));
  nous.push({ POSITION: q.map((x) => Math.round(x * 16384) / 16384), NORMAL: N, TEXCOORD_0: [u0(q[1]) + du[0] * d, v0(q[1]) + du[1] * d], JOINTS_0: top.map((x) => x[0]), WEIGHTS_0: top.map((x) => x[1] / suma) });
}));
for (const s of p.listSemantics()) { const a = A(s), vell = a.getArray(), m = a.getElementSize(), arr = new vell.constructor((n + nous.length) * m); arr.set(vell); a.setArray(arr); nous.forEach((q, i) => { if (!q[s]) throw new Error('falta ' + s); a.setElement(n + i, q[s]); }); }
const tri = [], id = (f, c) => n + f * (COLS + 1) + c; for (let f = 0; f < FILES; f++) for (let c = 0; c < COLS; c++) tri.push(id(f, c), id(f + 1, c), id(f, c + 1), id(f, c + 1), id(f + 1, c), id(f + 1, c + 1));
// cap enfora: la normal del primer triangle, com la de la peça
{ const [a, b, c] = tri.slice(0, 3).map((i) => nous[i - n].POSITION), nx = (b[1] - a[1]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[1] - a[1]); if (nx > 0) for (let t = 0; t < tri.length; t += 3) [tri[t], tri[t + 1]] = [tri[t + 1], tri[t]]; }
const ni = new (n + nous.length > 65535 ? Uint32Array : Uint16Array)(I.length + tri.length); ni.set(I); ni.set(tri, I.length); p.getIndices().setArray(ni);
for (const f of [0, 4, 8, 14, 20, 26]) console.log(G[f][0][1].toFixed(3), G[f].filter((_, c) => c % 3 === 0).map((q) => q[0].toFixed(3) + '@' + q[2].toFixed(3)).join('  '));
if (!process.argv.includes('--prova')) { await io.write(F, doc); const u = fileURLToPath(new URL('../../public/vet/ulleres.json', import.meta.url)), j = JSON.parse(readFileSync(u, 'utf8')); j.total = n + nous.length; writeFileSync(u, JSON.stringify(j)); console.log('cosit:', nous.length, 'vèrtexs'); }
