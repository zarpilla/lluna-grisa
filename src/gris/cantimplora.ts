/**
 * La Cantimplora per fora (models/cantimplora.py → public/cantimplora), a mida de cànon: amarrada a Nimbus, al pròleg i a l'epíleg. Per les finestres es
 * veu el pont, amb la llum de dins encesa. L'origen és a l'eix del buc; x a estribord, y amunt, z cap a popa (la proa, a z = −18; les toveres, fins a 22).
 */
import * as THREE from 'three/webgpu';
import { float, mix, normalView, positionGeometry, positionViewDirection, texture, uniform, uv, vec3 } from 'three/tsl';
import { carregaPeces } from './peces';

/** Els colors dels llums, per ordre (LLUMS, a models/cantimplora.py: l'UV hi porta quin és cadascun). Els que passen d'1 fan resplendor. */
const LLUMS: [number, number, number][] = [[1.5, 1.05, 0.55], [1.9, 1.95, 2.1], [2.2, 0.16, 0.09], [0.2, 1.8, 0.5], [1.7, 1.4, 1.0], [0.25, 0.85, 0.62], [0.95, 0.56, 0.24]];

export interface Cantimplora { grup: THREE.Group; /** La llum de dins i la dels ulls de bou (1, com de dia). */ encesa: THREE.UniformNode<'float', number> }

/** `costat`: les textures, reduïdes a aquesta mida (si només es veu de lluny). */
export async function feCantimplora(costat?: number): Promise<Cantimplora> {
  const [a, b] = await Promise.all([carregaPeces('cantimplora', 'cantimplora', ['cantimplora', 'canti_llums', 'canti_vidre'], { costat, metall: 0.2 }), carregaPeces('cantimplora', 'dins', ['canti_dins'])]), grup = new THREE.Group(), encesa = uniform(1);
  // el pont: cap llum de debò, que en faria pagar un a tota l'escena; la claror surt del sostre i es perd cap al terra i cap al fons
  const dins = b.canti_dins, md = dins.material as THREE.MeshStandardNodeMaterial, m = new THREE.MeshBasicNodeMaterial(), prop = float(1).div(positionGeometry.sub(vec3(0, 1.75, -14.2)).length().pow(1.5).mul(0.30).add(0.55));
  const c = texture(md.map!, uv()).rgb;
  m.colorNode = mix(c, vec3(c.dot(vec3(0.3, 0.59, 0.11))), 0.55).mul(texture(md.aoMap!, uv()).r).mul(vec3(5.2, 3.2, 1.6)).mul(prop).mul(encesa as any); dins.material = m; dins.castShadow = dins.receiveShadow = false;
  const l = a.canti_llums, g = l.geometry = l.geometry.clone(), t = g.attributes.uv, cs = new Float32Array(t.count * 3); for (let i = 0; i < t.count; i++) cs.set(LLUMS[Math.min(LLUMS.length - 1, Math.floor(t.getX(i) * 8))], i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(cs, 3)); l.material = new THREE.MeshBasicNodeMaterial({ vertexColors: true }); l.castShadow = l.receiveShadow = false;
  // els vidres: de cara gairebé no es veuen, i de costat fan de mirall
  const v = new THREE.MeshStandardNodeMaterial({ color: 0x1c2a2a, roughness: 0.08, metalness: 0, transparent: true, depthWrite: false }); v.opacityNode = float(1).sub(normalView.dot(positionViewDirection).abs()).pow(2).mul(0.6).add(0.12); a.canti_vidre.material = v; a.canti_vidre.castShadow = a.canti_vidre.receiveShadow = false;
  grup.add(a.cantimplora, dins, l, a.canti_vidre); return { grup, encesa };
}
