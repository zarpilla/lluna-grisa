/**
 * L'escala de mà de la casa de la bomba: de ferro pintat, al costat de les caixes. És l'única manera de pujar al terrat (l'Iri ni
 * salta ni s'enfila per les parets). Els graons són cada `PAS` metres, i bruna.ts hi posa les mans i els peus.
 */
import * as THREE from 'three/webgpu';
import { mix, mx_noise_float, positionWorld, smoothstep, vec3 } from 'three/tsl';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { PAS, type Escala } from '../bruna';
import { CASA } from './mides';

const U = 5.36, V = 2.72, AMPLE = 0.42, TERRAT = 3.25;      // on són els graons, respecte de la casa (la paret és a 5)

/** Per on s'hi puja: els peus al primer graó, i on queda dreta a dalt. */
export const ESCALA: Escala = { peu: new THREE.Vector3(CASA.x + U + 0.36, CASA.y - 0.08, CASA.z + V), dalt: new THREE.Vector3(CASA.x + 4.15, CASA.y + TERRAT + 0.04, CASA.z + V), rumb: -Math.PI / 2, graons: 11, barana: CASA.y + TERRAT + 0.95 };

export function feEscala(pare: THREE.Object3D): THREE.Mesh {
  const g: THREE.BufferGeometry[] = [], y0 = ESCALA.peu.y - CASA.y, A = AMPLE / 2, dalt = TERRAT + 0.95, P = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
  const tub = (pts: THREE.Vector3[], r: number, n = 1) => { g.push(new THREE.TubeGeometry(pts.length === 2 ? new THREE.LineCurve3(pts[0], pts[1]) : new THREE.CatmullRomCurve3(pts, false, 'catmullrom', 0.15), n, r, 8)); };
  for (const s of [-1, 1]) {
    const z = V + s * A;
    // el muntant puja, fa el colze per damunt del terrat i s'hi clava
    tub([P(U, y0 - 0.25, z), P(U, 1, z), P(U, 2.2, z), P(U, dalt - 0.12, z), P(U - 0.1, dalt, z), P(U - 0.62, dalt, z), P(U - 0.72, dalt - 0.12, z), P(U - 0.72, TERRAT, z)], 0.021, 90);
    for (const y of [0.55, 1.7, 2.75]) { tub([P(U, y, z), P(5, y, z)], 0.013); const p = new THREE.BoxGeometry(0.014, 0.11, 0.07); p.translate(5.02, y, z); g.push(p); }
    const b = new THREE.CylinderGeometry(0.05, 0.05, 0.014, 14); b.translate(U - 0.72, TERRAT + 0.01, z); g.push(b);
  }
  for (let i = 1; i <= ESCALA.graons; i++) tub([P(U, y0 + i * PAS, V - A), P(U, y0 + i * PAS, V + A)], 0.0135);
  const m = new THREE.MeshStandardNodeMaterial({ metalness: 0 }), p = positionWorld;
  const taca = mx_noise_float(p.mul(vec3(16, 5, 16))).mul(0.55).add(mx_noise_float(p.mul(60)).mul(0.35)), r = smoothstep(0.0, 0.16, taca);
  m.colorNode = mix(vec3(0.085, 0.16, 0.185), mix(vec3(0.13, 0.055, 0.025), vec3(0.22, 0.105, 0.045), mx_noise_float(p.mul(90)).mul(0.5).add(0.5)), r); m.roughnessNode = mix(0.55, 0.92, r) as any;
  const o = new THREE.Mesh(mergeGeometries(g.map((x) => x.toNonIndexed()))!, m); o.position.set(CASA.x, CASA.y, CASA.z); o.castShadow = o.receiveShadow = true; pare.add(o); return o;
}
