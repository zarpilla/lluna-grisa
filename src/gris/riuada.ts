/**
 * L'acte 4 (guio.md, «Fugir»): tanquen el desguàs, la descàrrega cau més que mai i l'aigua torna a pujar. Ara passa les marques de la presa, les
 * de «PREVIST» incloses, i entra al poble. El llac té el seu pla (aigua.ts); el que surt del llac, el pla de la riuada, només al costat del llac de
 * la presa (a l'altra banda, el rierol és més avall i no s'hi ha de veure aigua).
 */
import { smoothstep, sub, positionWorld } from 'three/tsl';
import { PRESA } from './mides';
import { GIR_PRESA, dePresa } from './vall';

export const RIUADA = {
  /** D'on surt: el llac a mitges (desguas.ts, MITGES). */
  de: 5.8,
  /** Fins on puja mentre l'Iri va cap a la nau: passa el «PREVIST» de 16,9 i la plaça (15) queda a dos metres. */
  fi: 17,
  /** I fins on puja de cop quan la descàrrega cau més que mai (el final de l'acte): les cases, fins a sota la teulada (18,5); la de l'escola (19,3), encara a l'aire. */
  cop: 17.9,
  /** Quants segons triga a pujar de `de` fins a `fi` (al mateix ritme que quan sortia del llac buit, d'1,2 a 17 en 230 s). */
  segons: 163,
  /** Fins on puja mentre l'Iri no ha passat el poble: el camí de la riba i la plaça (15–16,3) queden amb l'aigua als genolls, que encara s'hi passa a peu i en bici (1549). */
  cami: 15.35,
  /** Passat el poble, on comença la pujada cap a la nau: a partir d'aquesta alçada, l'aigua ja pot continuar fins a `fi`. */
  passat: 17.6,
  /** Si l'Iri és a l'aigua, l'aigua no li passa dels genolls: puja quan se'n va. */
  peus: 0.45,
};

/** Si un punt és al costat del llac de la presa (on hi pot arribar la riuada). */
export const costatLlac = (x: number, z: number): boolean => dePresa(x, z).llac > 3;

/** La màscara del pla de la riuada: el costat del llac, fora del llac (el llac ja té el seu pla). */
export const mascaraRiuada = (d: any): any => {
  const c = Math.cos(GIR_PRESA), s = Math.sin(GIR_PRESA), llac = positionWorld.x.sub(PRESA.x).mul(s).add(positionWorld.z.sub(PRESA.z).mul(c));
  return smoothstep(2, 6, llac).mul(sub(1, smoothstep(0.05, 0.5, d.r)));
};
