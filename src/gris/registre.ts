/**
 * (1986) La portella del registre de la Llavor, on es munta la vàlvula. Ve oberta i soldada al model (models/nau.py: la tapa abaixada i la corretja que l'aguanta): aquí se'n
 * separa, i es tanca quan la vàlvula ja hi és. Si no, la nau s'enlairava amb el registre obert.
 */
import * as THREE from 'three/webgpu';
import { separa } from './volant';
import { POSE } from './salt';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), FRONTISSA = V(-1.088, -0.212, 0);
export class Registre {
  private k = -1; private pivot = new THREE.Group(); private corretja: THREE.Mesh;
  constructor(nau: THREE.Mesh) {
    const inv = POSE.clone().invert(), a = (p: THREE.Vector3) => p.applyMatrix4(inv), pare = new THREE.Group(); pare.matrixAutoUpdate = false; pare.matrix.copy(POSE);
    const tapa = separa(nau, (p) => { a(p); return p.x < -1.085 && p.x > -1.62 && p.y < -0.18 && p.y > -0.245 && p.z > -0.96 && p.z < -0.16; });
    this.corretja = separa(nau, (p) => { a(p); return p.x < -1.09 && p.x > -1.6 && p.y > -0.2 && p.y < 0.12 && p.z > -0.215 && p.z < -0.17; }); nau.add(this.corretja, pare); pare.add(this.pivot);
    tapa.matrixAutoUpdate = false; tapa.matrix.makeTranslation(-FRONTISSA.x, -FRONTISSA.y, 0).multiply(inv); this.pivot.position.copy(FRONTISSA); this.pivot.add(tapa); this.posa(0);
  }
  /** 0, oberta; 1, tancada. */
  posa(k: number): void { if (k === this.k) return; this.k = k; this.pivot.rotation.z = -Math.PI / 2 * THREE.MathUtils.smoothstep(k, 0, 1); this.pivot.scale.x = 1 + 0.28 * k; this.corretja.visible = k < 0.05; }
  pas(dt: number, tancada: boolean): void { this.posa(this.nova ? +tancada : THREE.MathUtils.clamp(this.k + (tancada ? dt : -dt) / 0.7, 0, 1)); this.nova = false; }
  private nova = true;
}
