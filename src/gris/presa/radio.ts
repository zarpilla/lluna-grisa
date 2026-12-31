/**
 * (1842) La ràdio de la caseta de la guàrdia. Està sintonitzada a la de la Kessel, que demana novetats i es contesta sola; movent el dial, entre el soroll,
 * hi ha algú que diu on és l'aigua, amb coordenades: la dona de Lessa, des de Cabal (barri/main.ts). El model: models/caseta.py (`sintonia` i `agulla`, a part).
 */
import * as THREE from 'three/webgpu';
import { vesteix } from '../portes';

/** 0 apagada; 1 a l'emissora de la Kessel; 2 a l'altra. */
export type Emissora = 0 | 1 | 2;
/** L'origen de caseta.py, i on són el botó i l'agulla (al mig del dial). */
const ORIGEN = new THREE.Vector3(-20, 23.2, 0), BOTO = new THREE.Vector3(0.02, 0.875, 0.448), AGULLA = new THREE.Vector3(-0.09, 0.975, 0.4545);
/** Quant es mou l'agulla (metres) i gira el botó (radians) de l'una a l'altra. */
const LLUNY = -0.066, VOLTES = 4.2, TEMPS = 1.6;

export class Radio {
  readonly on = ORIGEN.clone().add(BOTO); private boto = new THREE.Group(); private agulla = new THREE.Group(); private llum: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>; private punt: THREE.PointLight; private k: number; private encesa = 0;
  constructor(scene: THREE.Object3D, public emissora: Emissora) {
    this.boto.position.copy(this.on); this.agulla.position.copy(ORIGEN).add(AGULLA); scene.add(this.boto, this.agulla); this.k = emissora === 2 ? 1 : 0;
    vesteix('dins', [{ nom: 'sintonia', pare: this.boto, pos: BOTO.clone().negate(), grisos: [] }, { nom: 'agulla', pare: this.agulla, pos: AGULLA.clone().negate(), grisos: [] }], 'caseta');
    // el dial encès: una claror càlida a sobre, i una mica a la taula
    this.llum = new THREE.Mesh(new THREE.PlaneGeometry(0.208, 0.056), new THREE.MeshBasicMaterial({ color: 0xffb95a, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false })); this.llum.position.set(-20.075, 23.2 + 0.975, 0.4552); scene.add(this.llum);
    this.punt = new THREE.PointLight(0xffc06a, 0, 1.6, 1.8); this.punt.position.set(-20.07, 24.17, 0.62); scene.add(this.punt);
  }
  /** L'agulla encara corre pel dial. */
  get busca(): boolean { return this.emissora === 2 ? this.k < 1 : this.emissora === 1 && this.k > 0; }
  /** Quant soroll fa: més quan busca, i menys damunt d'una emissora. */
  soroll(parla: boolean): number { return !this.emissora ? 0 : this.busca ? 3 : this.emissora === 1 ? (parla ? 0.5 : 0.8) : parla ? 1.3 : 2; }
  actualitza(dt: number, t: number): void {
    if (this.emissora) { const v = this.emissora === 2 ? 1 : 0; this.k = THREE.MathUtils.clamp(this.k + Math.sign(v - this.k) * dt / TEMPS, 0, 1); if (Math.abs(this.k - v) < 1e-3) this.k = v; }
    const s = this.k * this.k * (3 - 2 * this.k); this.agulla.position.x = ORIGEN.x + AGULLA.x + s * LLUNY; this.boto.rotation.z = s * VOLTES;
    this.encesa += ((this.emissora ? 1 : 0) - this.encesa) * (1 - Math.exp(-dt * 5)); const viu = this.encesa * (0.94 + 0.06 * Math.sin(t * 13) * Math.sin(t * 3.1)); this.llum.material.opacity = 0.5 * viu; this.llum.visible = this.encesa > 0.01; this.punt.intensity = 0.35 * viu;
  }
}
