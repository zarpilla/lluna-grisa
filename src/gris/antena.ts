/**
 * L'antena de dalt de la presa (models/antena.py). És la regla de la cuina a l'inrevés: allà calia tallar l'aigua i buidar; aquí, tancar la purga,
 * obrir l'entrada i esperar que hi hagi pressió. Amb corrent, la manovella gira el plat fins que se sent la Vet.
 */
import * as THREE from 'three/webgpu';
import { GIR_PRESA } from './vall';

const D = 23.2, Z0 = -3.7, EIX = { y: new THREE.Vector3(0, 1, 0), z: new THREE.Vector3(Math.sin(GIR_PRESA), 0, Math.cos(GIR_PRESA)), x: new THREE.Vector3(Math.cos(GIR_PRESA), 0, -Math.sin(GIR_PRESA)) };
/** Cada peça que es mou: al voltant de quin punt (mides de presa.py) i de quin eix. */
const PIVOTS = {
  roda: [36.6, D + 1.15, Z0 + 0.42, 'z'], purga: [37.7, D + 0.78, Z0 + 0.17, 'z'], agulla: [40.6, D + 1.46, Z0 + 0.22, 'z'],
  palanca: [40.6, D + 0.78, Z0 + 0.235, 'x'], cap: [42.4, D + 6.3, Z0, 'y'], maneta: [42.4, D + 1.16, Z0 + 0.6, 'z'],
} as const;
export type Moguda = keyof typeof PIVOTS;
/** On es toca cada cosa (mides de presa.py). */
export const TOCA = { roda: [36.6, D + 1.15, Z0 + 0.42], purga: [37.7, D + 0.8, Z0 + 0.2], palanca: [40.6, D + 0.95, Z0 + 0.3], maneta: [42.4, D + 1.1, Z0 + 0.65] } as const;
/** Vuitens de volta que falten, al començament, perquè el plat miri cap on passa la Cantimplora. */
const FALTEN = 5;

export class Antena {
  readonly grup = new THREE.Group();
  private malles = {} as Record<Moguda, THREE.Object3D>; private angles: Record<Moguda, number> = { roda: 0, purga: 0, agulla: 0, palanca: 0, cap: 0, maneta: 0 };
  private pilot!: THREE.Mesh; private balisa!: THREE.Mesh; private t = 0;
  /** El raig de la purga, darrere la presa (el fa main.ts). */
  raig: THREE.Object3D | null = null;
  entra = false; purga = true; pressio = 0; corrent = false; voltes = 0;

  /** `peces`: les malles tal com surten del model, ja al seu lloc. */
  munta(fixa: THREE.Mesh, peces: Record<Moguda, THREE.Mesh>): void {
    this.grup.add(fixa);
    for (const k of Object.keys(PIVOTS) as Moguda[]) {
      const [x, y, z] = PIVOTS[k], p = new THREE.Vector3(x, y, z).applyAxisAngle(EIX.y, GIR_PRESA), o = new THREE.Group(), m = peces[k];
      m.position.sub(p); o.position.copy(p); o.add(m); this.grup.add(o); this.malles[k] = o;
    }
    const llum = (x: number, y: number, z: number, r: number) => { const m = new THREE.Mesh(new THREE.SphereGeometry(r, 14, 10), new THREE.MeshBasicNodeMaterial({ color: '#3a1512' })); m.position.set(x, y, z).applyAxisAngle(EIX.y, GIR_PRESA); this.grup.add(m); return m; };
    this.pilot = llum(40.6, D + 1.24, Z0 + 0.2, 0.032); this.balisa = llum(42.62, D + 5.48, Z0, 0.07);
    this.posa();
  }
  private posa() { for (const k of Object.keys(PIVOTS) as Moguda[]) this.malles[k].quaternion.setFromAxisAngle(EIX[PIVOTS[k][3]], this.angles[k]); }

  /** Quants vuitens de volta falten perquè se senti (0: ja). */
  get falten(): number { return (((FALTEN - this.voltes) % 8) + 8) % 8; }
  get plena(): boolean { return this.pressio > 0.97; }
  get raja(): boolean { return this.entra && this.purga; }

  actualitza(dt: number): void {
    this.t += dt;
    this.pressio = THREE.MathUtils.clamp(this.pressio + (this.entra && !this.purga ? dt / 5 : this.purga ? -dt / 1.2 : 0), 0, 1);
    const cap = (k: Moguda, a: number, v: number) => { const d = a - this.angles[k]; this.angles[k] += Math.sign(d) * Math.min(Math.abs(d), v * dt); };
    cap('roda', this.entra ? Math.PI * 2.4 : 0, 6); cap('purga', this.purga ? 0 : Math.PI / 2, 5); cap('palanca', this.corrent ? -0.83 : 0, 6);
    this.angles.agulla = -this.pressio * Math.PI * 1.5 + (this.entra && !this.purga ? Math.sin(this.t * 23) * 0.03 : 0);
    cap('cap', this.voltes * Math.PI / 4, 1.1); cap('maneta', -this.voltes * Math.PI * 2, 8.8); this.posa();
    if (this.raig) this.raig.visible = this.raja;
    const c = (m: THREE.Mesh, s: string, k: number) => (m.material as THREE.MeshBasicNodeMaterial).color.set(s).multiplyScalar(k);
    c(this.pilot, this.corrent ? '#8dff9a' : this.plena ? '#ffb347' : '#3a1512', this.corrent || this.plena ? 1.8 : 1); c(this.balisa, '#ff4a36', this.corrent && this.t % 1.6 < 0.8 ? 2.5 : 0.25);
  }
}
