/**
 * La Cantimplora per fora (models/cantimplora.py → public/cantimplora), a mida de cànon: amarrada a Nimbus, al pròleg i a l'epíleg. Les finestres
 * del pont tenen la llum de dins encesa, però no s'hi veu res: són de vidre fosc, que reflecteix la Grisa. L'origen és a l'eix del buc; x a estribord, y amunt, z cap a popa (la proa, a z = −18; les toveres, fins a 22).
 */
import * as THREE from 'three/webgpu';
import { attribute, cameraPosition, cross, float, mix, modelWorldMatrixInverse, normalGeometry, normalWorld, positionGeometry, positionWorld, reflect, smoothstep, uniform, vec2, vec3, vec4 } from 'three/tsl';
import { carregaPeces } from './peces';

/** Els colors dels llums, per ordre (LLUMS, a models/cantimplora.py: l'UV hi porta quin és cadascun). Els que passen d'1 fan resplendor. */
const LLUMS: [number, number, number][] = [[1.5, 1.05, 0.55], [1.9, 1.95, 2.1], [2.2, 0.16, 0.09], [0.2, 1.8, 0.5], [1.7, 1.4, 1.0], [0.25, 0.85, 0.62]];
/** Els ulls de bou, que vénen amb els llums però són de vidre. */
const ULL = 6;

export interface Cantimplora { grup: THREE.Group; /** La llum de dins i la dels ulls de bou (1, com de dia). */ encesa: THREE.UniformNode<'float', number> }

/** `costat`: les textures, reduïdes a aquesta mida (si només es veu de lluny). */
export async function feCantimplora(costat?: number): Promise<Cantimplora> {
  const a = await carregaPeces('cantimplora', 'cantimplora', ['cantimplora', 'canti_llums', 'canti_vidre'], { costat, metall: 0.2 }), grup = new THREE.Group(), encesa = uniform(1);
  const l = a.canti_llums, g = l.geometry = l.geometry.clone(), t = g.attributes.uv, cs = new Float32Array(t.count * 3); for (let i = 0; i < t.count; i++) { const k = Math.floor(t.getX(i) * 8); if (k !== ULL) cs.set(LLUMS[k], i * 3); }
  g.setAttribute('color', new THREE.BufferAttribute(cs, 3)); l.material = new THREE.MeshBasicNodeMaterial({ vertexColors: true }); l.castShadow = l.receiveShadow = false; const ulls = new THREE.Mesh(ullsDe(g));
  // els vidres: foscos, amb la Grisa reflectida a baix (més, de costat) i la claror càlida del sostre, difosa, que es perd cap avall
  const v = new THREE.MeshBasicNodeMaterial(), mirada = positionWorld.sub(cameraPosition).normalize(), f = float(1).sub(mirada.dot(normalWorld).abs()), cap = reflect(mirada, normalWorld).y;
  const mirall: any = mix(vec3(0.42, 0.42, 0.41), vec3(0.012, 0.016, 0.022), smoothstep(-0.52, -0.30, cap)).mul(f.pow(2.5).mul(0.9).add(0.12)), claror = vec3(1.0, 0.60, 0.27).mul(smoothstep(0.5, 2.15, positionGeometry.y).pow(2.6).mul(0.27).add(0.004));
  v.colorNode = vec3(0.006, 0.016, 0.014).add(mirall).add(claror.mul(encesa as any));      // (sense la llum del sol: a la malla del vidre, en ventall, hi marcava triangles)
  a.canti_vidre.material = v; a.canti_vidre.castShadow = a.canti_vidre.receiveShadow = false;
  // els ulls de bou: el vidre és enfonsat dins del marc (la vora fosca es mou segons d'on es mira), amb la claror de dalt i una engruna de reflex
  const u = new THREE.MeshStandardNodeMaterial({ color: 0x10201d, roughness: 0.12, metalness: 0 }), q: any = attribute('ull', 'vec2'), n = normalGeometry, x = cross(vec3(0, 1, 0), n).normalize(), y = cross(n, x), ve = modelWorldMatrixInverse.mul(vec4(cameraPosition, 1)).xyz.sub(positionGeometry).normalize();
  const fons = q.sub(vec2(ve.dot(x), ve.dot(y)).div(ve.dot(n).max(0.25)).mul(0.28).clamp(-0.6, 0.6)), dins = smoothstep(0.98, 0.70, fons.length()), lluna = smoothstep(0.80, 0.72, q.length()).mul(smoothstep(0.58, 0.68, q.length())).mul(smoothstep(0.80, 0.97, q.normalize().dot(vec2(-0.6, 0.8))));
  u.emissiveNode = vec3(1.0, 0.56, 0.23).mul(mix(float(0.05), float(0.62), smoothstep(-0.75, 0.8, fons.y))).mul(dins.mul(0.94).add(0.06)).mul(encesa as any).add(mirall).add(vec3(0.62, 0.72, 0.78).mul(lluna).mul(0.5)); ulls.material = u;
  grup.add(a.cantimplora, l, ulls, a.canti_vidre); return { grup, encesa };
}

/** Treu els ulls de bou de la malla dels llums i els torna a part, amb el lloc de cada punt dins del seu disc (`ull`: x i y, de −1 a 1, amb la y amunt). */
function ullsDe(g: THREE.BufferGeometry): THREE.BufferGeometry {
  const P = g.attributes.position, U = g.attributes.uv, I = g.index!, es = (i: number) => Math.floor(U.getX(i) * 8) === ULL, llums: number[] = [], ulls: number[] = [], pare = Array.from({ length: P.count }, (_, i) => i), cap = (i: number): number => (pare[i] === i ? i : (pare[i] = cap(pare[i])));
  for (let k = 0; k < I.count; k += 3) { const t = [I.getX(k), I.getX(k + 1), I.getX(k + 2)]; if (es(t[0])) { ulls.push(...t); pare[cap(t[1])] = cap(t[0]); pare[cap(t[2])] = cap(t[0]); } else llums.push(...t); }
  const discos = new Map<number, number[]>(), q = new Float32Array(P.count * 2), v = new THREE.Vector3(), N = new THREE.Vector3(); for (const i of new Set(ulls)) { const c = cap(i); (discos.get(c) ?? discos.set(c, []).get(c)!).push(i); }
  for (const l of discos.values()) {
    const c = new THREE.Vector3(), n = new THREE.Vector3(); for (const i of l) { c.add(v.fromBufferAttribute(P, i)); n.add(N.fromBufferAttribute(g.attributes.normal, i)); } c.divideScalar(l.length); n.normalize();
    const x = new THREE.Vector3(0, 1, 0).cross(n).normalize(), y = n.clone().cross(x), r = Math.max(...l.map((i) => v.fromBufferAttribute(P, i).distanceTo(c))); for (const i of l) { v.fromBufferAttribute(P, i).sub(c); q[i * 2] = v.dot(x) / r; q[i * 2 + 1] = v.dot(y) / r; }
  }
  const u = g.clone(); u.setIndex(ulls); u.setAttribute('ull', new THREE.BufferAttribute(q, 2)); g.setIndex(llums); return u;
}
