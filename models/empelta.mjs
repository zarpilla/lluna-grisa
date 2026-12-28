/**
 * Empelta clips nous a un personatge ja fet, sense refer-lo (que després d'exportar-lo se li han cosit coses: vet/botes.mjs, vet/camal.mjs…).
 * Els clips surten de `NOMES=dreta6,dreta7 bash run.sh a6.py` (iri_real/) o `v6.py` (vet/), que els deixa a models/cache/clips-<qui>.glb i .json.
 *
 *     node models/empelta.mjs iri-real        els posa a public/models/iri-real.glb i .json (si ja hi eren, els canvia); serveix comprimit i sense comprimir
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { NodeIO, VertexLayout } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer';
await Promise.all([MeshoptEncoder.ready, MeshoptDecoder.ready]);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder }).setVertexLayout(VertexLayout.SEPARATE);
const cami = (p) => fileURLToPath(new URL(p, import.meta.url));
for (const qui of process.argv.slice(2)) {
  const F = cami(`../public/models/${qui}.glb`), J = F.replace('.glb', '.json'), [doc, nou] = await Promise.all([io.read(F), io.read(cami(`cache/clips-${qui}.glb`))]);
  const R = doc.getRoot(), nodes = new Map(R.listNodes().map((n) => [n.getName(), n])), buffer = R.listBuffers()[0], anims = (d) => new Map(d.getRoot().listAnimations().map((a) => [a.getName(), a]));
  // la dreta hi és a tots dos: si no és la mateixa, l'esquelet ha canviat i els clips no hi anirien bé
  const canals = (a) => new Map(a.listChannels().map((c) => [`${c.getTargetNode().getName()}|${c.getTargetPath()}`, c.getSampler()])), vell = canals(anims(doc).get('dreta')); let pitjor = 0;
  for (const [k, s] of canals(anims(nou).get('dreta'))) { const a = vell.get(k)?.getOutput(), b = s.getOutput(); if (!k.endsWith('rotation') || !a) continue; const p = a.getElement(0, []), q = b.getElement(0, []); pitjor = Math.max(pitjor, 2 * Math.acos(Math.min(1, Math.abs(p.reduce((t, x, i) => t + x * q[i], 0)))) * 180 / Math.PI); }
  if (pitjor > 0.5) throw new Error(`${qui}: la dreta dels clips no és la del model (${pitjor.toFixed(2)}°)`);
  const info = JSON.parse(readFileSync(J, 'utf8')), infoNou = JSON.parse(readFileSync(cami(`cache/clips-${qui}.json`), 'utf8')), copia = (a, k) => { const n = a.getElementSize(), v = a.getArray(), t = []; for (let i = 0; i < a.getCount(); i++) if (i % k === 0 || i === a.getCount() - 1) t.push(...v.subarray(i * n, i * n + n)); return new v.constructor(t); },
    posa = (a, k) => doc.createAccessor().setType(a.getType()).setArray(copia(a, k)).setNormalized(a.getNormalized()).setBuffer(buffer);
  for (const [nom, a] of anims(nou)) {
    if (nom === 'dreta') continue;
    const antic = anims(doc).get(nom); if (antic) { const acc = antic.listSamplers().flatMap((s) => [s.getInput(), s.getOutput()]); antic.listSamplers().forEach((s) => s.dispose()); antic.listChannels().forEach((c) => c.dispose()); antic.dispose(); for (const x of new Set(acc)) if (x.listParents().every((p) => p === R)) x.dispose(); }
    const A = doc.createAnimation(nom), temps = new Map(), k = infoNou[nom].durada > 20 ? 2 : 1;      // els llargs són lents: amb la meitat de fotogrames n'hi ha prou
    for (const c of a.listChannels()) {
      const n = nodes.get(c.getTargetNode().getName()); if (!n) throw new Error(`${qui}: no hi ha l'os «${c.getTargetNode().getName()}»`);
      const s = c.getSampler(), i = s.getInput(); if (!temps.has(i)) temps.set(i, posa(i, k));
      const S = doc.createAnimationSampler().setInput(temps.get(i)).setOutput(posa(s.getOutput(), k)).setInterpolation(s.getInterpolation());
      A.addSampler(S).addChannel(doc.createAnimationChannel().setTargetNode(n).setTargetPath(c.getTargetPath()).setSampler(S));
    }
    info[nom] = infoNou[nom];
  }
  const abans = readFileSync(F).length, surt = await io.writeBinary(doc); writeFileSync(F, surt); writeFileSync(J, JSON.stringify(info, null, 1));
  console.log(`${qui}: ${(abans / 1e6).toFixed(2)} → ${(surt.length / 1e6).toFixed(2)} MB (dreta: ${pitjor.toFixed(3)}°), ${R.listAnimations().map((a) => a.getName()).join(' ')}`);
}
