/**
 * Comprimeix un model ja cuit (public/<carpeta>/<carpeta>.glb) allà mateix, i en treu peces si cal. Com a Vesper (vol/build/comprimeix-glb.ts): les posicions
 * queden al quart de mil·límetre; les normals i les UV passen a enters, i tot es comprimeix amb EXT_meshopt_compression, que el joc obre amb el
 * MeshoptDecoder de three (src/gris/peces.ts). Val per a les carpetes que es carreguen amb carregaPeces.
 *
 *     node eines/comprimeix.mjs torre                         (després de models/torre.py i de models/repara_uv.py)
 *     node eines/comprimeix.mjs nimbus --treu bloc,pintor     només treu aquestes peces, sense comprimir (l'atles no es toca)
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { Logger, NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS, EXTMeshoptCompression, KHRMeshQuantization } from '@gltf-transform/extensions';
import { prune, quantize, reorder, weld } from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer';

const [carpeta, opcio, llista] = process.argv.slice(2), F = new URL(`../public/${carpeta}/${carpeta}.glb`, import.meta.url);
await Promise.all([MeshoptEncoder.ready, MeshoptDecoder.ready]);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });
const abans = readFileSync(F), doc = await io.readBinary(new Uint8Array(abans)); doc.setLogger(new Logger(Logger.Verbosity.WARN)); const root = doc.getRoot();
if (opcio === '--treu') {
  for (const nom of llista.split(',')) { const n = root.listNodes().find((x) => x.getName() === nom); if (!n) throw new Error(`No hi ha cap peça «${nom}»`); n.dispose(); }
  await doc.transform(prune({ keepAttributes: true }));
} else {
  for (const m of root.listMeshes()) for (const p of m.listPrimitives()) { const a = p.getAttribute('POSITION').getArray(); for (let i = 0; i < a.length; i++) a[i] = Math.round(a[i] * 4096) / 4096; }
  await doc.transform(weld(), reorder({ encoder: MeshoptEncoder }), quantize({ pattern: /^(NORMAL|TEXCOORD_\d+)$/, quantizeNormal: 10, quantizeTexcoord: 14 }));
  doc.createExtension(KHRMeshQuantization).setRequired(true);
  doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.QUANTIZE });
}
const surt = await io.writeBinary(doc); writeFileSync(F, surt); const q = (n) => (n / 1e6).toFixed(1) + ' MB';
console.log(`${carpeta}: ${q(abans.length)} → ${q(surt.length)} · ${root.listMeshes().map((m) => m.getName()).join(' ')}`);
