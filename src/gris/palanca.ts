/**
 * (1727) Una palanca de paret, amb el model de la de la bomba de l'hangar (models/trastos.py): el suport, que no es mou, i la barra amb el mànec
 * travesser. Mira cap a +z del seu pare i gira des de l'eix. Qui l'acciona s'hi posa bé davant, agafa el mànec amb les dues mans i l'acompanya fins
 * al final del recorregut (Bruna.agafat): les mans i la barra van sempre juntes.
 */
import * as THREE from 'three/webgpu';
import type { Bruna } from '../bruna';
import { vesteix } from './portes';

/** De l'eix a la paret on va cargolat el suport. */
export const FONS_PALANCA = 0.162;
/** La barra, amunt (0) i avall (1). */
const AMUNT = -0.8, AVALL = 0.5, MANEC = new THREE.Vector3(0, 0, 0.49), LLUNY = 0.85;
const suau = (k: number) => k * k * (3 - 2 * k);

export class Palanca {
  readonly grup = new THREE.Group(); private barra = new THREE.Group(); private k = 0;
  private tiba: { qui: Bruna; t: number; de: number; a: number; fase: 0 | 1 | 2; dura: number; fet: () => void } | null = null;

  /** `p`, el punt de la paret a l'alçada de l'eix; `ry`, cap on mira. */
  constructor(pare: THREE.Object3D, p: THREE.Vector3, ry = 0) {
    this.grup.position.copy(p).add(new THREE.Vector3(Math.sin(ry), 0, Math.cos(ry)).multiplyScalar(FONS_PALANCA)); this.grup.rotation.y = ry; pare.add(this.grup);
    this.barra.rotation.x = AMUNT; this.grup.add(this.barra);
    vesteix('metall', [{ nom: 'palancaBase', pare: this.grup, grisos: [] }, { nom: 'palanca', pare: this.barra, grisos: [] }], 'trastos');
  }
  /** On s'ha de posar qui l'acciona: hi camina (Bruna.vesI) abans d'estirar-la. Si l'estira d'on sigui, de costat no hi arriba i estira l'aire. */
  lloc(): THREE.Vector3 { this.grup.updateWorldMatrix(true, false); return this.grup.localToWorld(new THREE.Vector3(0, 0, LLUNY)); }
  /** Algú l'agafa i la porta fins a `a` (0 amunt, 1 avall; entremig, una estrebada que no arriba). S'acaba quan hi arriba. */
  estira(qui: Bruna, a: number, dura = 0.75): Promise<void> {
    this.deixa(); return new Promise((fet) => { this.tiba = { qui, t: 0, de: this.k, a, fase: 0, dura, fet }; });
  }
  get agafada(): boolean { return !!this.tiba; }
  private deixa(): void { const s = this.tiba; if (!s) return; this.tiba = null; s.qui.agafat = null; s.fet(); }

  /** `vol`: on ha de ser quan ningú no l'agafa. */
  actualitza(dt: number, vol: number): void {
    const s = this.tiba;
    if (!s) { const d = vol - this.k; this.k += Math.sign(d) * Math.min(Math.abs(d), dt * 3); }
    else {
      s.t += dt; const lloc = this.lloc(), eix = this.grup.getWorldPosition(new THREE.Vector3());
      const lluny = Math.hypot(lloc.x - s.qui.pos.x, lloc.z - s.qui.pos.z);
      const r = Math.atan2(eix.x - lloc.x, eix.z - lloc.z) - s.qui.rumb, falta = Math.atan2(Math.sin(r), Math.cos(r));
      if (s.fase < 2) { s.qui.arrossega(lloc, dt); s.qui.rumb += Math.sign(falta) * Math.min(Math.abs(falta), dt * 8); }
      // les mans hi van quan ja hi és a prop i de cara, i no estira fins que l'han agafada
      if (s.fase === 0) { if (lluny < 0.15 && Math.abs(falta) < 0.2 || s.t > 1.2) { s.fase = 1; s.t = -0.3; } }
      else if (s.fase === 1) { this.k = THREE.MathUtils.lerp(s.de, s.a, suau(THREE.MathUtils.clamp(s.t / s.dura, 0, 1))); if (s.t >= s.dura) { s.fase = 2; s.t = 0; s.fet(); } }
      this.barra.rotation.x = THREE.MathUtils.lerp(AMUNT, AVALL, this.k); this.barra.updateWorldMatrix(true, false);
      s.qui.agafat = s.fase > 0 && lluny < 0.45 ? this.barra.localToWorld(MANEC.clone()) : null;
      if (s.fase === 2 && (s.t > 0.35 || lluny > 0.45)) this.deixa();
    }
    this.barra.rotation.x = THREE.MathUtils.lerp(AMUNT, AVALL, this.k);
  }
}
