/** El veí que es creua amb la dona dels nivells (models/vei.py): un home gran, amb granota, botes de goma i un fanalet com el d'ella. Es mou com la ronda (ronda.ts). */
import * as THREE from 'three/webgpu';
import { carregaGlb } from '../glb';
import { textures } from '../textures';
import type { ModelRonda } from '../ronda';
import { fitxer } from '../../fitxers';

/** `fanalet`, el de la dona; `mat`, el seu material. */
export async function carregaVei(fanalet: THREE.Object3D, mat: THREE.Material): Promise<ModelRonda> {
  const noms = ['cos', 'cos_n', 'cap', 'cap_n', 'cabell'], [g, info, ...t] = await Promise.all([carregaGlb.loadAsync('models/vei.glb'), fetch(fitxer('models/vei.json')).then((r) => r.json()), ...noms.map((n) => textures.carrega(`vei/${n}.webp`, !n.endsWith('_n')))]);
  for (const x of t) { x.anisotropy = 8; x.wrapS = x.wrapT = THREE.RepeatWrapping; } const [cos, cosN, cap, capN, cabell] = t, f = fanalet.clone(); f.name = 'fanalet'; g.scene.add(f);
  return { escena: g.scene, clips: g.animations, info, mats: { cos: new THREE.MeshStandardNodeMaterial({ map: cos, normalMap: cosN, roughness: 0.9 }), cap: new THREE.MeshStandardNodeMaterial({ map: cap, normalMap: capN, roughness: 0.62 }), cabell: new THREE.MeshStandardNodeMaterial({ map: cabell, alphaTest: 0.4, side: THREE.DoubleSide, roughness: 0.75 }), fanalet: mat } };
}
