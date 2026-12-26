/**
 * Comprimeix els models ja cuits de public/ allà mateix (o en treu peces). Com a Vesper (vol/build/comprimeix-glb.ts): les posicions queden al quart de
 * mil·límetre; les normals i les UV passen a enters, i tot es comprimeix amb EXT_meshopt_compression, que el joc obre amb el carregador de src/gris/glb.ts.
 * Els personatges (amb esquelet) no canvien l'ordre dels vèrtexs, que hi ha qui el fa servir (public/vet/ulleres.json).
 *
 *     node eines/comprimeix.mjs --tots                        tots els que encara no ho estan. Ho fa sol `npm run build`: després de coure un model, n'hi ha prou
 *     node eines/comprimeix.mjs torre models/iri-real          només aquests (public/torre/torre.glb, public/models/iri-real.glb)
 *     node eines/comprimeix.mjs --desfes sales/sales           torna a deixar-lo sense comprimir: cal abans d'obrir-lo amb Blender o amb els scripts que el
 *                                                              llegeixen (models/repara_uv.py, vet/ulleres.py, vestit.py, sales.py --atles, cuina.py --dibuix)
 *     node eines/comprimeix.mjs nimbus --treu bloc,pintor      només treu aquestes peces, sense comprimir (l'atles no es toca)
 */
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { Logger, NodeIO, VertexLayout } from '@gltf-transform/core';
import { ALL_EXTENSIONS, EXTMeshoptCompression, KHRMeshQuantization } from '@gltf-transform/extensions';
import { dequantize, prune, quantize, reorder, weld } from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer';

const PUBLIC = fileURLToPath(new URL('../public/', import.meta.url)), args = process.argv.slice(2);
await Promise.all([MeshoptEncoder.ready, MeshoptDecoder.ready]);
// (cada atribut a part, i no entrellaçats: la física del joc llegeix `position.array` tal com ve)
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder }).setVertexLayout(VertexLayout.SEPARATE);
const fitxer = (n) => { const f = [`${n}.glb`, `${n}/${n}.glb`].map((x) => PUBLIC + x).find(existsSync); if (!f) throw new Error(`No hi ha cap public/${n}.glb ni public/${n}/${n}.glb`); return f; };
const usa = (b) => JSON.parse(b.subarray(20, 20 + b.readUInt32LE(12)).toString()).extensionsUsed ?? [], comprimit = (f) => usa(readFileSync(f)).includes('EXT_meshopt_compression');
const q = (n) => (n / 1e6).toFixed(1) + ' MB';

async function tracta(f, com, llista) {
  const abans = readFileSync(f), doc = await io.readBinary(new Uint8Array(abans)); doc.setLogger(new Logger(Logger.Verbosity.WARN)); const root = doc.getRoot(), prims = root.listMeshes().flatMap((m) => m.listPrimitives());
  if (com === 'treu') {
    for (const nom of llista.split(',')) { const n = root.listNodes().find((x) => x.getName() === nom); if (!n) throw new Error(`No hi ha cap peça «${nom}»`); n.dispose(); }
    await doc.transform(prune({ keepAttributes: true }));
  } else if (com === 'desfes') {
    await doc.transform(dequantize()); for (const e of root.listExtensionsUsed()) if (['EXT_meshopt_compression', 'KHR_mesh_quantization'].includes(e.extensionName)) e.dispose();
  } else {
    const pell = root.listSkins().length > 0, pas = pell ? 16384 : 4096, vistos = new Set();
    for (const p of prims) { const P = p.getAttribute('POSITION'); if (vistos.has(P)) continue; vistos.add(P); const a = P.getArray(); if (a instanceof Float32Array) for (let i = 0; i < a.length; i++) a[i] = Math.round(a[i] * pas) / pas; }
    if (!pell) await doc.transform(weld(), reorder({ encoder: MeshoptEncoder }));
    await doc.transform(quantize({ pattern: /^(NORMAL|TEXCOORD_\d+|WEIGHTS_\d+)$/, quantizeNormal: pell ? 12 : 10, quantizeTexcoord: 14, quantizeWeight: 12, cleanup: false }));
    doc.createExtension(KHRMeshQuantization).setRequired(true);
    doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.QUANTIZE });
  }
  const surt = await io.writeBinary(doc); writeFileSync(f, surt); console.log(`${f.slice(PUBLIC.length)}: ${q(abans.length)} → ${q(surt.length)}`); return [abans.length, surt.length];
}

if (args[0] === '--tots') {
  const L = readdirSync(PUBLIC, { recursive: true }).filter((f) => f.endsWith('.glb')).map((f) => PUBLIC + f).filter((f) => !comprimit(f)); let a = 0, b = 0;
  for (const f of L) { const [x, y] = await tracta(f, 'comprimeix'); a += x; b += y; }
  console.log(L.length ? `models: ${L.length} de comprimits ara, ${q(a)} → ${q(b)}` : 'models: tots comprimits');
} else if (args[1] === '--treu') await tracta(fitxer(args[0]), 'treu', args[2]);
else { const des = args[0] === '--desfes'; for (const n of des ? args.slice(1) : args) { const f = fitxer(n); if (comprimit(f) === !des) console.log(`${n}: ja ho està`); else await tracta(f, des ? 'desfes' : 'comprimeix'); } }
