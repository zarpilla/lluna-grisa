/**
 * (1886) Una roda que ve soldada al seu model (la vàlvula de la boia, la comporta de Cabal): aquí se'n separa, sense tornar-lo a coure, i es gira amb les dues
 * mans a la llanta. Cada estrebada és un tros de volta; entremig, la deixa anar i la torna a agafar.
 */
import * as THREE from 'three/webgpu';
import type { Bruna } from '../bruna';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
/** Segons de cada estrebada, i quant de volta fa com a molt (rad). */
const CICLE = 0.95, TROS = 1.55;

/** Treu de `malla` els triangles que són dins de `dins` (coordenades de la malla) i els torna a part, amb el mateix material. */
export function separa(malla: THREE.Mesh, dins: (p: THREE.Vector3) => boolean): THREE.Mesh {
  const g = malla.geometry, p = g.attributes.position, ix = g.index!, d = Array.from({ length: p.count }, (_, i) => dins(V().fromBufferAttribute(p, i))), seus: number[] = [], resta: number[] = [];
  for (let i = 0; i < ix.count; i += 3) { const t = [ix.getX(i), ix.getX(i + 1), ix.getX(i + 2)]; (t.every((k) => d[k]) ? seus : resta).push(...t); }
  const nova = (l: number[]) => { const n = new THREE.BufferGeometry(); for (const [k, a] of Object.entries(g.attributes)) n.setAttribute(k, a); n.setIndex(l); return n; };
  malla.geometry = nova(resta); const r = new THREE.Mesh(nova(seus), malla.material); r.castShadow = malla.castShadow; r.receiveShadow = malla.receiveShadow; return r;
}

export class Volant {
  private pivot = new THREE.Group(); private k = 0;
  private g: { qui: Bruna; t: number; de: number; a: number; n: number; sola: boolean; fet: () => void } | null = null;

  /** `centre` i `eix`, a les coordenades de `malla`. `rosca`: quant avança per l'eix (m per radian). */
  constructor(private malla: THREE.Mesh, private o: { centre: THREE.Vector3; eix: THREE.Vector3; radi: number; dins: (p: THREE.Vector3) => boolean; rosca?: number }) {
    const roda = separa(malla, o.dins); roda.position.copy(o.centre).negate(); this.pivot.add(roda); malla.add(this.pivot); this.posa(0);
  }
  /** De cop (una partida desada). */
  posa(k: number): void { this.k = k; this.pivot.quaternion.setFromAxisAngle(this.o.eix, k); this.pivot.position.copy(this.o.centre).addScaledVector(this.o.eix, k * (this.o.rosca ?? 0)); }
  /** Algú la porta fins a `a` (rad). S'acaba quan hi és; si se'n va a mig fer, la roda acaba la volta sola. */
  gira(qui: Bruna, a: number): Promise<void> {
    return new Promise((fet) => { this.g = { qui, t: 0, de: this.k, a, n: Math.max(1, Math.ceil(Math.abs(a - this.k) / TROS)), sola: false, fet }; });
  }
  actualitza(dt: number): void {
    const s = this.g; if (!s) return; s.t += dt; const { qui } = s, tros = (s.a - s.de) / s.n, i = Math.min(s.n - 1, Math.floor(s.t / CICLE)), u = s.t / CICLE - i, q = THREE.MathUtils.smoothstep(u, 0.26, 0.78);
    this.posa(s.de + tros * (i + q)); this.malla.updateWorldMatrix(true, false);
    const c = this.malla.localToWorld(this.pivot.position.clone()), n = this.o.eix.clone().transformDirection(this.malla.matrixWorld), cap = V(qui.pos.x - c.x, 0, qui.pos.z - c.z), lluny = cap.length(), ajaguda = Math.abs(n.y) > 0.7;
    if (!s.sola && (qui.estat !== 'terra' || lluny > this.o.radi + 1.1)) { s.sola = true; qui.agafat = null; qui.agafaBaix = false; }
    if (!s.sola) {
      // la llanta, per on l'agafa: ajaguda, per la banda d'ella; dreta, per dalt
      const amunt = ajaguda ? cap.clone().normalize() : V(0, 1, 0), costat = n.clone().cross(amunt), g = tros * (q - 0.5);
      qui.agafaBaix = c.y - qui.pos.y < 0.7; qui.agafat = u < 0.8 ? c.clone().addScaledVector(amunt, this.o.radi * Math.cos(g)).addScaledVector(costat, this.o.radi * Math.sin(g)) : null;
      const prou = ajaguda ? this.o.radi + 0.42 : 0.5; if (lluny > prou + 0.04) qui.arrossega(c.clone().addScaledVector(cap.normalize(), prou), dt); qui.giraCapA(c, 6);
    }
    if (s.t >= s.n * CICLE) { if (!s.sola) { qui.agafat = null; qui.agafaBaix = false; } this.posa(s.a); this.g = null; s.fet(); }
  }
}
