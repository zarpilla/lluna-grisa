/**
 * (1979) El camí de la llançadora 6 per sobre de la vall negada: el mateix vist des de dins, al final de la part 2 (vol6.ts), i des de la teulada de l'escola, a la part 3
 * (negada.ts).
 */
import * as THREE from 'three/webgpu';
import { alCongost } from '../vall';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
/** El camí del pilot automàtic: ve del sud per damunt de la carena, passa pel costat del poble, gira cap a la presa i se'n va pel congost, cap a Cabal. */
const CAMI = new THREE.CatmullRomCurve3([V(-250, 330, 690), V(-190, 252, 470), V(-128, 168, 310), V(-62, 104, 170), V(-6, 72, 40), V(48, 62, -80), V(140, 66, -178), V(248, 78, -262),
  ...[10.4, 12, 13.5, 15].map((i) => { const p = alCongost(i); return V(p.x, 74, p.z); })], false, 'centripetal');
const LLARG = CAMI.getLength();
/** Ja a dins del congost: aquí s'acaba el vol (metres de camí). */
export const FI = 1130;
/** On és i cap on va, a `s` metres del començament. */
export const alCami = (s: number, pos: THREE.Vector3, cap: THREE.Vector3): void => { const u = THREE.MathUtils.clamp(s / LLARG, 0, 1); CAMI.getPointAt(u, pos); CAMI.getTangentAt(u, cap); if (s > LLARG) pos.addScaledVector(cap, s - LLARG); };
