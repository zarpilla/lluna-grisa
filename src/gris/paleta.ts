/** L'aire i la llum de la vall de la Grisa: per a la vall (main.ts) i per a la vall vista des de la llançadora (cisterna/vall6.ts). */
import * as THREE from 'three/webgpu';
import type { Paleta } from '../atmosfera';
import { NAU, POBLE, SOLC } from './mides';

const C = (s: string) => new THREE.Color(s);
export const GRIS: Paleta = {
  humit: { zenit: C('#56687f'), horitzo: C('#bcc6cd'), sol: 2.9, cel: 1.2, boira: [30, 1150], vent: 1, nuvols: 0.6, aigua: 14, solColor: C('#ffecd0') },
  sec: { zenit: C('#04060b'), horitzo: C('#7f8a94'), sol: 4.2, cel: 0.2, boira: [600, 6000], vent: 0.04, nuvols: 0, aigua: 0, solColor: C('#ffffff') },
  ferrum: false, tint: { gris: 0.72, color: [0.95, 1, 1.07] }, senseHerba: [POBLE.x, POBLE.z, 36, 62],
  solc: { x: NAU.x, z: NAU.z, gir: SOLC.gir, de: SOLC.de + 3.5, a: SOLC.a - 2.5, ample: [1.7, 3.8] },
};
