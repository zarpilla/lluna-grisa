/**
 * Treu dels models cuits les lletres dels rètols que es tradueixen, i n'apunta el lloc, el color i la llum: el joc les torna a fer en la llengua que
 * toca (src/gris/retols.ts). També treu de la llum cuita i del color l'ombra que hi deixaven (ombres-retols.mjs). On va cada rètol ho apunta el script de Blender a models/retols/<script>.json (models/textos.py); d'aquí en surt
 * src/gris/retols/llocs.json. El color i la llum són els de les lletres catalanes, que es couen amb la resta: de cada tros de rètol, un punt de l'atles.
 *
 *     node eines/retols.mjs                 tots els que encara porten les lletres. Ho fa sol `npm run build`: després de coure un model, n'hi ha prou
 *     node eines/retols.mjs --ombres [f]    torna a treure l'ombra de les lletres de la llum de tots els models, no només dels acabats de coure (ombres-retols.mjs);
 *                                           `f`: { clau: [textos] } dels que es van coure amb un altre text
 *     node eines/retols.mjs --comprova      diu si queda cap model per fer o cap rètol que ja no hi és (no canvia res)
 */
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { Logger, NodeIO, VertexLayout } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { compactPrimitive, prune, reorder } from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer';
import { esborra, paret, vei } from './ombres-retols.mjs';

const ARREL = fileURLToPath(new URL('../', import.meta.url)), LLOCS = ARREL + 'src/gris/retols/llocs.json', COMPROVA = process.argv.includes('--comprova'), OMBRES = process.argv.indexOf('--ombres');
const ANTICS = OMBRES > 0 && process.argv[OMBRES + 1] ? JSON.parse(readFileSync(process.argv[OMBRES + 1], 'utf8')) : {}, TEXTOS = JSON.parse(readFileSync(ARREL + 'src/gris/text/ca.json', 'utf8')).models, LLETRES = JSON.parse(readFileSync(ARREL + 'src/gris/retols/lletra.json', 'utf8'));
/** A quin model van els rètols de cada script, si no és <script>/<script>.glb. */
const MODELS = { sales: ['sales/sales'], terminal: ['terminal/sales'], cisterna: ['cisterna/sales', 'cisterna/peces'], guarda: ['models/guarda'] };
await Promise.all([MeshoptEncoder.ready, MeshoptDecoder.ready]);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder }).setVertexLayout(VertexLayout.SEPARATE);
const r = (x, n = 6) => +x.toFixed(n), clau = (d) => `${d.node}·${d.clau}·${d.linia ?? ''}·${d.m.map((x) => x + 0).join()}`;

const colors = new Map(), vells = existsSync(LLOCS) ? JSON.parse(readFileSync(LLOCS, 'utf8')) : {}, surt = {}; let mal = 0;

for (const f of readdirSync(ARREL + 'models/retols').sort()) {
  const script = f.replace('.json', ''), rets = JSON.parse(readFileSync(ARREL + 'models/retols/' + f, 'utf8')); let queden = [...rets];
  for (const model of MODELS[script] ?? [`${script}/${script}`]) {
    const cami = `${ARREL}public/${model}.glb`, doc = await io.read(cami); doc.setLogger(new Logger(Logger.Verbosity.WARN));
    const nodes = new Map(doc.getRoot().listNodes().filter((n) => n.getMesh()).map((n) => [n.getName(), n])), meus = queden.filter((d) => nodes.has(d.node)); let fets = 0; queden = queden.filter((d) => !nodes.has(d.node));
    const nous = []; if (meus.length) surt[model] = [];
    for (const d of meus) {
      const abans = (vells[model] ?? []).find((v) => clau(v) === clau(d)), prim = nodes.get(d.node).getMesh().listPrimitives()[0], uv = treu(nodes.get(d.node), prim, d, COMPROVA ? null : await atles(doc, model, d));
      if (uv && COMPROVA) { console.error(`${model}: «${d.clau}» encara és al model`); mal++; }
      if (!uv && !abans) { console.error(`${model}: «${d.clau}» (${d.node}) no s'ha trobat al model ni a llocs.json`); mal++; continue; }
      if (uv) fets++;
      surt[model].push({ clau: d.clau, ...(d.linia != null ? { linia: d.linia } : {}), node: d.node, mida: d.mida, ...(d.espai ? { espai: d.espai } : {}), ample: r(d.caixa[3] - d.caixa[0], 4), z: r(d.caixa[5], 5), m: d.m, ...(d.relleu ? { relleu: d.relleu } : {}), uv: abans?.uv });
      if (uv) nous.push({ d, surt: surt[model].at(-1), ...uv });
    }
    if (nous.length) tria(nous);
    if (fets && !COMPROVA && !mal) { for (const n of nodes.values()) for (const p of n.getMesh().listPrimitives()) if (p.toca) compactPrimitive(p);
      await doc.transform(prune({ keepAttributes: true, keepLeaves: true }));
      if (doc.getRoot().listExtensionsUsed().some((e) => e.extensionName === 'EXT_meshopt_compression')) await doc.transform(reorder({ encoder: MeshoptEncoder }));      // (si ja anava comprimit, que hi torni bé)
      writeFileSync(cami, await io.writeBinary(doc)); }
    if (fets) console.log(`${model}: ${fets} rètols trets`);
    if (!COMPROVA && !mal && (fets || OMBRES > 0)) await treuOmbres(cami, model, nodes, meus, OMBRES > 0 ? meus : nous.map((e) => e.d), doc);
  }
  for (const d of queden) { console.error(`${script}: no hi ha cap malla «${d.node}» per a «${d.clau}»`); mal++; }
}
if (mal) { console.error(`rètols: ${mal} coses per mirar`); process.exit(1); }
const text = '{\n' + Object.entries(surt).map(([k, L]) => `  ${JSON.stringify(k)}: [\n${L.map((d) => '    ' + JSON.stringify(d)).join(',\n')}\n  ]`).join(',\n') + '\n}\n';
if (!COMPROVA) writeFileSync(LLOCS, text);
else if (text !== readFileSync(LLOCS, 'utf8')) { console.error('src/gris/retols/llocs.json no és al dia: node eines/retols.mjs'); process.exit(1); }
console.log(`rètols: ${Object.values(surt).flat().length} a ${Object.keys(surt).length} models`);

/** Treu l'ombra de les lletres dels rètols `rets` de les textures de llum (o del color, si van dins del model i s'hi va coure tot). */
async function treuOmbres(cami, model, nodes, tots, rets, doc) {
  const { default: sharp } = await import('sharp'), ims = new Map(), geos = new Map(), dins = doc.getRoot().listTextures(), dir = `${ARREL}public/${model.split('/')[0]}/`; let n = 0;
  const textos = (d) => [d.linia == null ? TEXTOS[d.clau] ?? d.clau : TEXTOS[d.clau].split('\n')[d.linia], ...(ANTICS[d.clau] ?? [])];
  const geo = (nom) => { if (!geos.has(nom)) { const node = nodes.get(nom), W = node.getWorldMatrix(), prim = node.getMesh().listPrimitives()[0], A = prim.getAttribute('POSITION'), B = prim.getAttribute('TEXCOORD_0'), P = [], U = [], t = [0, 0, 0];
    for (let i = 0; i < A.getCount(); i++) { A.getElement(i, t); const [a, b, c] = t; P.push(W[0] * a + W[4] * b + W[8] * c + W[12], W[1] * a + W[5] * b + W[9] * c + W[13], W[2] * a + W[6] * b + W[10] * c + W[14]); B.getElement(i, t); U.push(t[0], t[1]); } geos.set(nom, { P, U, I: prim.getIndices().getArray() }); } return geos.get(nom); };
  for (const d of rets) for (const on of dins.length ? dins.filter((t) => t.getName() === 'color') : ['', '_l', '_o'].map((s) => `${dir}${d.atles ?? d.node}${s}.webp`).filter((f) => existsSync(f))) {
    if (!ims.has(on)) { const { data, info } = await sharp(typeof on === 'string' ? readFileSync(on) : Buffer.from(on.getImage())).raw().toBuffer({ resolveWithObject: true }); ims.set(on, { data, w: info.width, h: info.height, n: info.channels, tocats: 0 }); }
    const im = ims.get(on), veins = tots.filter((o) => o !== d && o.node === d.node).flatMap((o) => vei(d, o, textos(o), LLETRES)), { tocats } = esborra(d, textos(d), LLETRES, paret(d, [geo(d.node)], im.w, im.h), im, veins, dins.length > 0 || !/_[lo]\.webp$/.test(on), dins.length > 0); im.tocats += tocats; if (tocats) n++;
  }
  for (const [on, im] of ims) if (im.tocats) { const b = await sharp(im.data, { raw: { width: im.w, height: im.h, channels: im.n } })[typeof on !== 'string' && on.getMimeType() === 'image/png' ? 'png' : typeof on !== 'string' && on.getMimeType() === 'image/jpeg' ? 'jpeg' : 'webp']({ quality: typeof on === 'string' && on.endsWith('_l.webp') ? 94 : 89 }).toBuffer(); if (typeof on === 'string') writeFileSync(on, b); else on.setImage(new Uint8Array(b)); }
  if (dins.length && n) writeFileSync(cami, await io.writeBinary(doc));
  if (n) console.log(`${model}: ombra treta de ${n} rètols`);
}

/** Els colors de l'atles d'un rètol: (u, v) → [r, g, b]. */
async function atles(doc, model, d) {
  const dins = doc.getRoot().listTextures()[0]?.getImage(), f = `${ARREL}public/${model.split('/')[0]}/${d.atles ?? d.node}.webp`, k = dins ? model : f;
  if (!colors.has(k)) { const { default: sharp } = await import('sharp'); colors.set(k, await sharp(dins ? Buffer.from(dins) : f).removeAlpha().raw().toBuffer({ resolveWithObject: true })); }
  const { data, info: { width: w, height: h } } = colors.get(k); return (u, v) => { const i = (Math.min(h - 1, Math.floor(v * h)) * w + Math.min(w - 1, Math.floor(u * w))) * 3; return [data[i], data[i + 1], data[i + 2]]; };
}

/** Treu del `prim` els triangles del rètol `d` i torna els punts de l'atles d'on ha de sortir el color, o null si no hi són. */
function treu(node, prim, d, color) {
  const [ax, ay, az, bx, by, bz, cx, cy, cz, ox, oy, oz] = d.m, P = prim.getAttribute('POSITION'), U = prim.getAttribute('TEXCOORD_0'), I = prim.getIndices(), ix = I.getArray();
  if (node.getMesh().listPrimitives().length > 1) throw new Error(`${d.node}: més d'una malla`);
  // al revés de la matriu (les tres direccions són perpendiculars): d'un punt del model al pla de les lletres
  const inv = ([[ax, ay, az], [bx, by, bz], [cx, cy, cz]]).map((v) => { const q = v[0] ** 2 + v[1] ** 2 + v[2] ** 2; return v.map((x) => x / q); }), W = node.getWorldMatrix();
  const local = (i, t) => { P.getElement(i, t); const [a, b, c] = t, x = W[0] * a + W[4] * b + W[8] * c + W[12] - ox, y = W[1] * a + W[5] * b + W[9] * c + W[13] - oy, z = W[2] * a + W[6] * b + W[10] * c + W[14] - oz; return inv.map((v) => v[0] * x + v[1] * y + v[2] * z); };
  // (enganxat a una superfície corba, la caixa també agafaria la planxa de sota: es busquen els punts, un per un)
  const prop = d.punts && ((p) => { for (let k = 0; k < d.punts.length; k += 3) if (Math.abs(p[0] - d.punts[k]) < 6e-4 && Math.abs(p[1] - d.punts[k + 1]) < 6e-4 && Math.abs(p[2] - d.punts[k + 2]) < 6e-4) return true; return false; });
  const E = 0.0004, [x0, y0, z0, x1, y1, z1] = d.caixa, S = new Map(), L = new Array(P.getCount()), t = [0, 0, 0];
  const dins = (i) => { const p = (L[i] ??= local(i, t)); if (prop) { if (!S.has(i)) S.set(i, prop(p)); return S.get(i); } return p[0] > x0 - E && p[0] < x1 + E && p[1] > y0 - E && p[1] < y1 + E && p[2] > z0 - E && p[2] < z1 + E; };
  const seus = []; for (let k = 0; k < ix.length; k += 3) if (dins(ix[k]) && dins(ix[k + 1]) && dins(ix[k + 2])) seus.push(k);
  if (seus.every((k) => ix[k] === ix[k + 1] || ix[k + 1] === ix[k + 2] || ix[k] === ix[k + 2])) return null;      // (cap, o només el triangle buit d'un rètol sol)
  if (COMPROVA && seus.length !== d.tris) console.log(`  ${d.node} «${d.clau}»: ${seus.length} triangles de ${d.tris}`);
  // (sales.py treu les cares que no es veuen, i comprimir en pot fondre alguna: mai més de les que tocava, ni gaires menys)
  if (seus.length > d.tris || seus.length < d.tris * 0.35) { console.error(`${d.node} «${d.clau}»: ${seus.length} triangles, i n'hi hauria d'haver ${d.tris}`); mal++; return null; }
  // de cada tros (l'amplada d'una lletra), el triangle de davant que és més gros a l'atles: el centre, i com hi van x i y, encongit perquè la lletra no en surti
  const n = Math.max(1, Math.round((x1 - x0) / (d.mida * 0.62))), trossos = new Array(n).fill(null), cares = [];
  for (const k of seus) {
    const [A, B, C] = [0, 1, 2].map((q) => ({ p: L[ix[k + q]], u: U.getElement(ix[k + q], []) })), ex = [B.p[0] - A.p[0], B.p[1] - A.p[1]], ey = [C.p[0] - A.p[0], C.p[1] - A.p[1]], det = ex[0] * ey[1] - ex[1] * ey[0];
    if (det < 1e-10 || !d.relleu && Math.min(A.p[2], B.p[2], C.p[2]) < z1 - E) continue;      // (només les de davant)
    const du = [B.u[0] - A.u[0], B.u[1] - A.u[1]], dv = [C.u[0] - A.u[0], C.u[1] - A.u[1]], costat = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
    const area = Math.abs(du[0] * dv[1] - du[1] * dv[0]) / 2, l = [costat(B.u, C.u), costat(C.u, A.u), costat(A.u, B.u)], per = l[0] + l[1] + l[2], radi = 2 * area / per; if (!(radi > 0)) continue;
    const cen = (q) => (l[0] * A.u[q] + l[1] * B.u[q] + l[2] * C.u[q]) / per, x = (A.p[0] + B.p[0] + C.p[0]) / 3, on = Math.min(n - 1, Math.max(0, Math.floor((x - x0) / (x1 - x0) * n)));
    const J = [0, 1].flatMap((q) => [(du[q] * ey[1] - dv[q] * ex[1]) / det, (dv[q] * ex[0] - du[q] * ey[0]) / det]), gros = Math.hypot(...J) * d.mida * 0.5, s = Math.min(1, 0.5 * radi / gros);
    cares.push({ on, radi, area, c: color?.(cen(0), cen(1)) ?? [0, 0, 0], d: [r(x, 4), r(cen(0)), r(cen(1)), ...J.map((v) => r(v * s, 7))] });
  }
  if (!cares.length) { console.error(`${d.node} «${d.clau}»: cap triangle de davant`); mal++; return null; }
  const fora = new Set(seus), nou = []; for (let k = 0; k < ix.length; k += 3) if (!fora.has(k)) nou.push(ix[k], ix[k + 1], ix[k + 2]);
  if (!nou.length) nou.push(ix[0], ix[0], ix[0]);                          // (un rètol sol: la malla es queda, buida, per posar-hi les lletres)
  prim.setIndices(I.clone().setArray(new ix.constructor(nou))); prim.toca = true; return { n, cares };
}

/** De cada rètol, un bon punt per lletra. Les lletres petites tenien un tros d'atles tan petit que hi ha entrat el color del costat («AIGUA SOB ADA»):
 *  només valen els punts del color de la majoria; i si d'un rètol no n'hi ha prou, els dels altres amb la mateixa pintura. */
function tria(nous) {
  const mig = (cares) => [0, 1, 2].map((q) => { const o = [...cares].sort((a, b) => a.c[q] - b.c[q]), tot = o.reduce((s, x) => s + x.area, 0); let s = 0; return o.find((x) => (s += x.area) >= tot / 2).c[q]; });
  const grup = (e) => e.d.mat ? nous.filter((x) => x.d.mat === e.d.mat && (x.d.atles ?? x.d.node) === (e.d.atles ?? e.d.node)) : [e];
  for (const e of nous) {
    const tots = grup(e).flatMap((x) => x.cares), prop = (m) => (x) => x.c.every((v, q) => Math.abs(v - m[q]) < 30), de = mig(tots), seu = mig(e.cares), bo = prop(prop(de)({ c: seu }) ? seu : de), trossos = new Array(e.n).fill(null);
    for (const x of e.cares) if (bo(x) && !(trossos[x.on]?.radi >= x.radi)) trossos[x.on] = x;
    if (!trossos.some(Boolean)) trossos[0] = tots.filter(bo).sort((a, b) => b.radi - a.radi)[0];
    e.surt.uv = trossos.filter(Boolean).map((q) => q.d);
  }
}
