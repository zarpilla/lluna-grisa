/**
 * (2045, 2065, 2066) Quan la càmera canvia de banda, la tecla que portava endavant passa a portar enrere. Mentre es manté premuda ja continuava cap al
 * mateix lloc; ara també si es deixa anar un moment i es torna a prémer la mateixa. Passat segon i mig, o amb una altra tecla, mana la càmera nova.
 */
import type { Entrada } from '../bruna';
import { tempsJoc } from './temps';

const MARGE = 1500;
export class Continua {
  private tall = -1e9; private era = ''; private solta = true;
  /** La càmera acaba de canviar de lloc. */
  talla(): void { this.tall = tempsJoc(); }
  /** A cada fotograma: si el rumb de les tecles s'ha de tornar a agafar de la càmera. */
  renova(n: Entrada): boolean {
    const c = `${n.x},${n.z}`, res = !n.x && !n.z, t = tempsJoc(), viu = t - this.tall < MARGE, r = res ? !viu : this.solta && c !== this.era;
    if (!res) { this.era = c; if (viu) this.tall = t; } this.solta = res; return r;
  }
}
