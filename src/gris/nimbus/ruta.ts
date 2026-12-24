/**
 * La ronda de Nimbus: de tant en tant, la 1 o la 2 passen fent la ruta i escombren la roda amb el llum. Només on és, cap on enfoca i si la veu, sense
 * models ni pantalla, perquè es pugui provar amb Node (proves/vestit.mjs). El guió: _esbossos/lluna-grisa/guio-exteriors.md, «El perill de Nimbus».
 * Ve de lluny, del sud, fa la volta per ponent i pel nord, per sobre de la mànega, i se'n va per llevant.
 */
import * as THREE from 'three';
import RAPIER from '@dimforge/rapier3d-compat';
import { RADI, aRoda } from './formes';

export const RUTA = { cada: 105, primera: 50, dura: 62, de: 200, volta: 250, radi: RADI + 28, alt: 16, angle: 0.24, abast: 70, veu: 0.7 };
export class Ruta {
  readonly pos = new THREE.Vector3(0, -900, 0); readonly dir = new THREE.Vector3(1, 0, 0); readonly mira = new THREE.Vector3();
  /** Quina passa (1 o 2), quant falta perquè en vingui una, on és de la volta (0–1; −1, cap) i si s'ha aturat a preguntar. */
  quina = 2; falta = RUTA.primera; u = -1; quieta = false; /** Ja ha contestat bé: en aquesta sortida no li pregunten res més. */ creuen = false; private t = 0; private vista = 0;

  private on(u: number, a: THREE.Vector3): THREE.Vector3 { const k = Math.abs(2 * u - 1) ** 7; return a.copy(aRoda(RUTA.de + RUTA.volta * u, RUTA.radi + k * 420, RUTA.alt + k * 60)); }
  /** Cert, el moment que la troba. */
  pas(dt: number, vet: THREE.Vector3, mon: RAPIER.World): boolean {
    this.t += dt; if (this.u < 0) { if ((this.falta -= dt) > 0) return false; this.u = 0; this.quina = 3 - this.quina; this.vista = 0; }
    if (!this.quieta) { this.u += dt / RUTA.dura; if (this.u >= 1) { this.u = -1; this.falta = RUTA.cada - RUTA.dura; this.pos.y = -900; return false; } const p = this.on(this.u, new THREE.Vector3()); if (this.pos.y > -800) this.dir.subVectors(p, this.pos).normalize(); this.pos.copy(p);
      this.mira.copy(aRoda(RUTA.de + RUTA.volta * this.u + 16 * Math.sin(this.t * 0.55), RADI + 4, 9 * Math.sin(this.t * 0.8))); } else this.mira.lerp(vet, 1 - Math.exp(-dt * 3));
    if (this.quieta || this.creuen) return false; this.vista = this.veu(vet, mon) ? this.vista + dt : 0; return this.vista > RUTA.veu;
  }
  /** Si la Vet és dins del llum i no hi ha res al mig. */
  veu(vet: THREE.Vector3, mon: RAPIER.World): boolean {
    const v = vet.clone().sub(this.pos), d = v.length(); if (d > RUTA.abast || v.angleTo(this.mira.clone().sub(this.pos)) > RUTA.angle) return false;
    return !mon.castRay(new RAPIER.Ray(this.pos, v.divideScalar(d)), d - 0.9, true, RAPIER.QueryFilterFlags.EXCLUDE_KINEMATIC);
  }
}
