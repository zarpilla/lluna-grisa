/**
 * L'últim pla de l'epíleg abans de la vall: la Cantimplora per fora, sencera, amb la Grisa a sota i el raig al fons. Surt de les finestres del pont, on les dues
 * s'han quedat mirant, i se'n va enrere. És una escena a part: la de dins no en paga ni els llums ni les ombres.
 */
import * as THREE from 'three/webgpu';
import { uniform } from 'three/tsl';
import { feCantimplora } from '../cantimplora';
import { feGrisa, foratA } from '../grisa';

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z), { lerp, smootherstep } = THREE.MathUtils;
/** Quant dura (s). */
export const DURA = 10;
/** On és el centre de la Grisa: una mica més a prop que des de Nimbus, que ompli el quadre. */
const Y = -3220;

export class Fora {
  readonly scene = new THREE.Scene(); readonly camera = new THREE.PerspectiveCamera(40, innerWidth / innerHeight, 0.5, 9000); private nau = new THREE.Group(); private t = 0; private mira = V(0, 0, 0);
  async carrega(): Promise<void> {
    const { scene } = this, sol = new THREE.DirectionalLight(0xfff1da, 4.6), c = sol.shadow.camera, { grup } = await feCantimplora(); scene.background = new THREE.Color('#05070a');
    sol.position.set(-60, 47, 64); sol.castShadow = true; sol.shadow.mapSize.set(2048, 2048); sol.shadow.bias = -0.0005; sol.shadow.normalBias = 0.05; Object.assign(c, { left: -26, right: 26, top: 26, bottom: -26, near: 40, far: 170 }); c.updateProjectionMatrix();
    scene.add(sol, sol.target, new THREE.HemisphereLight(0x8fa0b4, 0x8d8a84, 0.9)); this.nau.add(grup); this.nau.rotation.y = 1.74; scene.add(this.nau);      // (la proa cap a l'esquerra del quadre, i una mica cap a la càmera)
    const { gris, raig } = feGrisa(uniform(1), foratA(-250, -790, Y), Y); scene.add(gris, raig);
    const p: number[] = []; for (let i = 0; i < 1600; i++) { const v = V(Math.random() * 2 - 1, Math.random() * 1.3 - 0.3, Math.random() * 2 - 1).normalize().multiplyScalar(6000); p.push(v.x, v.y, v.z); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); const e = new THREE.Points(g, new THREE.PointsNodeMaterial({ color: 0xcfd8e4 })); e.frustumCulled = false; scene.add(e); this.posa(0);
  }
  /** A quin segon del pla. */
  posa(t: number): void {
    this.t = t; const k = smootherstep(t, -1.5, DURA + 2.5), n = this.nau, C = this.camera; n.position.set(-0.45 * t, 0, 0.08 * t); n.rotation.z = 0.02 * Math.sin(t * 0.35);
    C.position.set(lerp(-29, -15, k), lerp(2.5, 24, k ** 1.2), lerp(15, 62, k)); C.lookAt(this.mira.set(lerp(-16, -9, k), lerp(0.6, 3, k), lerp(1, 0, k)));
  }
  pas(dt: number): void { this.posa(this.t + dt); }
  mida(): void { this.camera.aspect = innerWidth / innerHeight; this.camera.updateProjectionMatrix(); }
}
