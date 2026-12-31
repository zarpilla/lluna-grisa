/**
 * Els racons de la vall, fora de la història (models/racons.py): el pou, «La Puntual», el cartell amb el banc i el trampolí de la bassa seca. Cap no
 * cal per avançar. El pou, la barca i el cartell diuen una altra cosa quan el llac ja ha baixat. La barca es pot avarar (barca.ts): aquí hi ha els cavallets.
 */
import * as THREE from 'three/webgpu';
import RAPIER from '@dimforge/rapier3d-compat';
import type { Escala } from '../bruna';
import type { Maleta } from './maleta';
import type { Mesurador } from './mesurador';
import { ECO, RACONS } from './mides';

export type Raco = keyof typeof RACONS;
/** A quina x és cada racó a racons.py, i cap on mira la barca. */
const LLOC: Record<Raco, number> = { pou: 0, barca: 20, retol: 40, trampoli: 60 }, GIR_BARCA = 0.75;
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z), EIX = V(0, 1, 0);
/** L'alçada del trampolí. */
const T = 3.03;

export class Racons {
  readonly grup = new THREE.Group();
  private y = { pou: 0, barca: 0, retol: 0, trampoli: 0 };
  /** Un punt d'un racó (metres des del seu origen; a la barca, girat amb ella) al món. */
  a(r: Raco, x: number, y: number, z: number): THREE.Vector3 { const p = V(x, y, z); if (r === 'barca') p.applyAxisAngle(EIX, GIR_BARCA); return p.add(V(RACONS[r].x, this.y[r], RACONS[r].z)); }
  readonly girBarca = GIR_BARCA;
  /** On és la barca damunt dels cavallets (el punt de sota la quilla, com a barca.ts), i el que hi topa mentre hi és. */
  get llocBarca(): THREE.Vector3 { return this.a('barca', 0, 0, 0); }
  /** (1770) El mesurador de cabal, darrere la presa. */
  mesurador!: Mesurador;
  /** (1694) La maleta de l'herba. */
  maleta!: Maleta;
  /** On es crida, al peu de la paret de ponent (1769). */
  readonly eco = V(ECO.x, 0, ECO.z);
  private xocBarca: RAPIER.Collider[] = [];
  /** La barca se'n va a l'aigua (barca.ts): als cavallets només hi queden els cavallets. */
  treuBarca(fora = true): void { for (const c of this.xocBarca) c.setEnabled(!fora); }

  munta(malles: Record<Raco, THREE.Mesh>, alcada: (x: number, z: number) => number, mon: RAPIER.World): void {
    for (const r of Object.keys(RACONS) as Raco[]) {
      const { x, z } = RACONS[r]; this.y[r] = alcada(x, r === 'trampoli' ? z - 1.1 : z); malles[r].position.set(x - LLOC[r], this.y[r], z); this.grup.add(malles[r]);
    }
    this.eco.y = alcada(ECO.x, ECO.z) + 1.3;
    const caixa = (r: Raco, x: number, y: number, z: number, w: number, h: number, d: number) => { const p = this.a(r, x, y + h / 2, z), c = RAPIER.ColliderDesc.cuboid(w / 2, h / 2, d / 2).setTranslation(p.x, p.y, p.z).setFriction(0.8); if (r === 'barca') c.setRotation(new THREE.Quaternion().setFromAxisAngle(EIX, GIR_BARCA)); return mon.createCollider(c); };
    const p = this.a('pou', 0, 0.7, 0); mon.createCollider(RAPIER.ColliderDesc.cylinder(1.1, 0.98).setTranslation(p.x, p.y, p.z).setFriction(0.8)); for (const s of [-1, 1]) caixa('pou', s * 0.98, 0, 0, 0.16, 2.4, 0.16);
    caixa('barca', 0, -0.4, 0, 1.5, 0.84, 2.9); this.xocBarca = [caixa('barca', 0, 0.44, 0, 1.5, 0.76, 4.1), caixa('barca', 0, 0, 2.05, 0.12, 2, 0.12)];      // els cavallets; el casc i el pal de la campana
    caixa('retol', 0, -0.5, -4.6, 2.75, 2.9, 0.22); caixa('retol', 0, -0.4, 0.02, 1.95, 1.3, 0.5);
    // el trampolí: la plataforma, la barana de tres costats, les potes amb l'escala i el tauló
    caixa('trampoli', 0, T - 0.1, 0, 1.46, 0.1, 1.46); for (const s of [-1, 1]) { caixa('trampoli', s * 0.68, T, 0, 0.06, 1, 1.34); caixa('trampoli', s * 0.66, -1, 0.66, 0.08, 4, 0.08); caixa('trampoli', s * 0.66, -1, -0.62, 0.08, 4, 0.08); }
    caixa('trampoli', 0, T, -0.7, 1.4, 1, 0.06); caixa('trampoli', 0, -0.5, -0.74, 0.46, 3.4, 0.04); caixa('trampoli', 0, T - 0.05, 2.1, 0.5, 0.09, 3); caixa('trampoli', 2.4, -3.2, 8.2, 0.13, 6, 0.13);     // el pal que deia fins on arribava l'aigua
  }

  get escala(): Escala { return { peu: this.a('trampoli', 0, 0, -1.12), dalt: this.a('trampoli', 0, T + 0.04, 0.2), rumb: 0, graons: 10, barana: this.y.trampoli + T + 0.95 }; }
  /** Si és dalt del trampolí (o al tauló). */
  dalt(p: THREE.Vector3): boolean { const q = this.a('trampoli', 0, T, 1.2); return p.y > q.y - 0.4 && Math.abs(p.x - q.x) < 1 && Math.abs(p.z - q.z) < 3; }
}
