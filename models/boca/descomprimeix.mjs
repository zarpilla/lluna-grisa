// node models/boca/descomprimeix.mjs <de.glb> <a.glb>   una còpia sense comprimir ni quantitzar, que el Blender la pugui llegir
import { NodeIO } from '@gltf-transform/core'; import { ALL_EXTENSIONS } from '@gltf-transform/extensions'; import { dequantize } from '@gltf-transform/functions'; import { MeshoptDecoder } from 'meshoptimizer';
await MeshoptDecoder.ready; const [de, a] = process.argv.slice(2), io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder });
const d = await io.read(de); await d.transform(dequantize()); for (const e of d.getRoot().listExtensionsUsed()) e.dispose(); for (const x of d.getRoot().listAnimations()) if (x.getName() !== 'dreta') x.dispose(); await io.write(a, d);
const p = d.getRoot().listNodes().find((n) => n.getName() === 'cap').getMesh().listPrimitives()[0]; console.log('cap', p.getAttribute('POSITION').getCount(), p.getAttribute('POSITION').getMin([]), p.getAttribute('POSITION').getMax([]));
