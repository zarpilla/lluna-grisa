/**
 * L'antena de dalt de la presa (models/antena.py). És la regla de la cuina a l'inrevés: allà calia tallar l'aigua i buidar; aquí, tancar la purga,
 * obrir l'entrada i esperar que hi hagi pressió. Amb corrent, la manovella gira el plat fins que se sent la Vet.
 */
import * as THREE from 'three/webgpu';
import { GIR_PRESA } from './vall';
import type { Bruna } from '../bruna';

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
/** La roda oberta i la palanca a dalt (rad). */
const RODA = Math.PI * 2.4, AMUNT = -0.83;
/** El mig del mànec de la manovella, des de l'eix (antena.py), i on es posa qui la gira. */
const MANEC = new THREE.Vector3(0, -0.28, 0.105).applyAxisAngle(EIX.y, GIR_PRESA), DAVANT = new THREE.Vector3(42.4, D, Z0 + 1.2).applyAxisAngle(EIX.y, GIR_PRESA);

export class Antena {
  readonly grup = new THREE.Group();
  private malles = {} as Record<Moguda, THREE.Object3D>; private angles: Record<Moguda, number> = { roda: 0, purga: 0, agulla: 0, palanca: 0, cap: 0, maneta: 0 };
  private pilot!: THREE.Mesh; private balisa!: THREE.Mesh; private t = 0;
  /** El raig de la purga, darrere la presa (el fa main.ts). */
  raig: THREE.Object3D | null = null;
  /** Qui gira la manovella: s'hi posa davant, l'agafa amb les dues mans i l'acompanya tota la volta (Bruna.agafat). */
  private ma: { qui: Bruna; t: number; agafa: number; fi: number } | null = null;
  entra = false; purga = true; pressio = 0; corrent = false; voltes = 0;
  /** (1882) Les voltes ja acabades: el senyal i el que se'n diu van amb la manovella, i no amb la tecla. */
  private fetes = 0; private fet: (() => void) | null = null;
  /** (1886) La palanca mentre l'empenyen: fins on (1, a dalt), i què passa quan hi arriba. */
  private empenta: { fins: number; fet: () => void } | null = null;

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
  get falten(): number { return (((FALTEN - this.fetes) % 8) + 8) % 8; }
  get plena(): boolean { return this.pressio > 0.97; }
  get raja(): boolean { return this.entra && this.purga; }

  /** Una volta més de la manovella (un vuitè del plat), feta per `qui`. S'acaba amb la volta. */
  gira(qui: Bruna): Promise<void> { this.voltes++; if (!this.ma) this.ma = { qui, t: 0, agafa: 0, fi: 0 }; else this.ma.fi = 0; return new Promise((fet) => { this.fet = fet; }); }
  get girant(): boolean { return this.fetes !== this.voltes; }
  /** Empeny la palanca del corrent: fins a dalt o, sense pressió (`cedeix`), una mica, i torna. S'acaba quan hi arriba. */
  empeny(cedeix: boolean): Promise<void> { return new Promise((fet) => { this.empenta = { fins: cedeix ? 0.28 : 1, fet }; }); }
  /** On s'ha de posar per girar la manovella. */
  get davant(): THREE.Vector3 { return this.grup.localToWorld(DAVANT.clone()); }
  get empenyent(): boolean { return !!this.empenta; }
  /** Una peça, per posar-hi les mans (guio.ts, posaMans). */
  peca(k: Moguda): THREE.Object3D { return this.malles[k]; }
  /** Una partida desada: tot ja al seu lloc, sense tornar a girar. */
  assenta(): void { this.fetes = this.voltes; Object.assign(this.angles, { roda: this.entra ? RODA : 0, purga: this.purga ? 0 : Math.PI / 2, palanca: this.corrent ? AMUNT : 0, maneta: -this.voltes * Math.PI * 2 }); }
  /** Si la manovella pot girar: sola (una partida desada), o quan ja té les mans al mànec. */
  private pasMa(dt: number): boolean {
    const s = this.ma; if (!s) return true; const q = s.qui, lloc = this.grup.localToWorld(DAVANT.clone()), eix = this.malles.maneta.getWorldPosition(new THREE.Vector3()), lluny = Math.hypot(lloc.x - q.pos.x, lloc.z - q.pos.z), acaba = this.angles.maneta === -this.voltes * Math.PI * 2;
    s.t += dt; if (acaba) s.fi += dt;
    // si se'n va, la deixa anar i la volta s'acaba sola
    if (s.fi > 0.35 || q.estat !== 'terra' || s.agafa > 0 && lluny > 0.45 || s.t > 2.5 && !s.agafa) { q.agafat = null; this.ma = null; return true; }
    q.arrossega(lloc, dt); q.giraCap(Math.atan2(eix.x - lloc.x, eix.z - lloc.z), 9); if (lluny < 0.12 || s.agafa) s.agafa += dt;
    if (s.agafa) q.agafat = this.malles.maneta.localToWorld(MANEC.clone());
    return s.agafa > 0.28;
  }

  actualitza(dt: number): void {
    this.t += dt;
    this.pressio = THREE.MathUtils.clamp(this.pressio + (this.entra && !this.purga ? dt / 5 : this.purga ? -dt / 1.2 : 0), 0, 1);
    const cap = (k: Moguda, a: number, v: number) => { const d = a - this.angles[k]; this.angles[k] += Math.sign(d) * Math.min(Math.abs(d), v * dt); };
    cap('roda', this.entra ? RODA : 0, 6); cap('purga', this.purga ? 0 : Math.PI / 2, 3);
    { const e = this.empenta, a = e ? AMUNT * e.fins : this.corrent ? AMUNT : 0; cap('palanca', a, 1.6); if (e && Math.abs(this.angles.palanca - a) < 1e-6) { this.empenta = null; e.fet(); } }
    this.angles.agulla = -this.pressio * Math.PI * 1.5 + (this.entra && !this.purga ? Math.sin(this.t * 23) * 0.03 : 0);
    // (el plat va amb la manovella: un vuitè per volta)
    if (this.pasMa(dt)) cap('maneta', -this.voltes * Math.PI * 2, this.ma ? 5.2 : 8.8); if (this.girant && Math.abs(this.angles.maneta + this.voltes * Math.PI * 2) < 1e-6) { this.fetes = this.voltes; this.fet?.(); this.fet = null; } this.angles.cap = -this.angles.maneta / 8; this.posa();
    if (this.raig) this.raig.visible = this.raja;
    const c = (m: THREE.Mesh, s: string, k: number) => (m.material as THREE.MeshBasicNodeMaterial).color.set(s).multiplyScalar(k);
    c(this.pilot, this.corrent ? '#8dff9a' : this.plena ? '#ffb347' : '#3a1512', this.corrent || this.plena ? 1.8 : 1); c(this.balisa, '#ff4a36', this.corrent && this.t % 1.6 < 0.8 ? 2.5 : 0.25);
  }
}
