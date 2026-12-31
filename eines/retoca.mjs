/**
 * Retocs petits als models ja cuits, sense tornar-los a coure (els originals de Blender porten el mateix canvi per al proper forn). Es passa un sol cop; tornar-hi no fa res.
 *
 *     node eines/retoca.mjs
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { NodeIO, VertexLayout } from '@gltf-transform/core';
import { ALL_EXTENSIONS, EXTMeshoptCompression } from '@gltf-transform/extensions';
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer';

const PUBLIC = fileURLToPath(new URL('../public/', import.meta.url)); await Promise.all([MeshoptEncoder.ready, MeshoptDecoder.ready]);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder }).setVertexLayout(VertexLayout.SEPARATE);
/** `fes` rep cada vèrtex de la capsa (x0, x1, y0, y1, z0, z1) i en torna el lloc nou; sense `fes`, els triangles que hi són sencers se'n van. */
const RETOCS = {
  'terminal/sales': [
    ['taller', [12.19, 12.61, 1.19, 1.56, 0.01, 0.13]],                                   // (1952) la capsa negra que feia d'interfon: ara és interfon.ts
    ['serveis', [39.8, 40.2, 3.185, 3.205, -0.02, 6.22], ([x, , z]) => [x, 3.62, z]],      // (1973) la paret dels comptadors, fins al seu sostre
  ],
  'cisterna/sales': [['nimbus', [106.39, 106.81, 1.19, 1.51, 4.24, 4.36]]],               // (1952)
  'cisterna/peces': [['magatzem', [118.82, 119.115, 1.3, 1.74, 0.17, 0.67], ([x, y, z]) => [118.83 + (x - 118.83) * 0.19 / 0.28, y, z]]],      // (1954) la caixa que travessava el muntant
};
for (const [nom, L] of Object.entries(RETOCS)) {
  const f = `${PUBLIC}${nom}.glb`, doc = await io.readBinary(new Uint8Array(readFileSync(f))); let canvis = 0;
  for (const [node, b, fes] of L) {
    const n = doc.getRoot().listNodes().find((x) => x.getName() === node), W = n.getWorldMatrix(); if (Math.abs(W[0] - 1) + Math.abs(W[5] - 1) + Math.abs(W[10] - 1) > 1e-6) throw new Error(`${nom}: ${node} és girat o estirat`);
    const T = [W[12], W[13], W[14]], dins = (p) => [0, 1, 2].every((k) => p[k] >= b[2 * k] && p[k] <= b[2 * k + 1]);
    for (const p of n.getMesh().listPrimitives()) {
      const P = p.getAttribute('POSITION'), at = (i) => P.getElement(i, []).map((v, k) => v + T[k]), I = p.getIndices(), a = I.getArray();
      if (!fes) { const nou = []; for (let i = 0; i < a.length; i += 3) { if ([0, 1, 2].every((k) => dins(at(a[i + k])))) canvis++; else nou.push(a[i], a[i + 1], a[i + 2]); } I.setArray(new a.constructor(nou)); continue; }
      const abans = Array.from({ length: P.getCount() }, (_, i) => at(i));
      if (node === 'magatzem' && !abans.some((q) => q[0] > 119.1 && dins(q))) continue;      // (ja fet)
      for (let i = 0; i < abans.length; i++) if (dins(abans[i])) { if (node === 'serveis' && !(abans[i][0] > 39.845 && abans[i][0] < 40.155 && Math.abs(abans[i][0] - 40) > 0.02)) continue; P.setElement(i, fes(abans[i]).map((v, k) => v - T[k])); canvis++; }
    }
  }
  if (!canvis) { console.log(nom, 'ja hi era'); continue; }
  for (const e of doc.getRoot().listExtensionsUsed()) if (e.extensionName === 'EXT_meshopt_compression') e.setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.QUANTIZE });
  writeFileSync(f, await io.writeBinary(doc)); console.log(nom, canvis, 'canvis');
}
