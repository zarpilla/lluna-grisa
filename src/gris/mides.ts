/** On és cada cosa a la vall (metres; x a l'est, z al sud). Ho comparteixen el joc i el forn del món (eines/cou-gris.ts). */
export const NAU = { x: -40, z: 230 };
/** El solc: cap on apunta (com a nau.py) i fins on arriba. */
export const SOLC = { gir: 0.35, de: -7, a: 33, ample: 6.5 };
export const POBLE = { x: 20, z: -40 };
export const TERRA_POBLE = 15;
/** L'embassament: la caixa on hi pot haver aigua (la riba surt del terreny: vall.ts). */
export const EMBASSAMENT = { x: -50, z: -215, rx: 400, rz: 170, fons: 2 };
/** L'embarcador: on comença la passera, a la riba, i cap on va (al nord). */
export const MOLL = { x: 30, z: -157 };
export const PRESA = { x: 268, z: -242 };
/** La pila de material de dalt de la presa (models/material.py), en coordenades de la presa: el centre, i quant fa al llarg, cap al llac i d'alt. */
export const PILA = { x: 10, z: -3.3, w: 1.9, d: 2.6, h: 2.1 };
/** La casa de la bomba: el centre, i la cara de davant (sud) mira a la plaça. 10 × 7 m, un pis de 3 m i terrat. */
export const CASA = { x: 20, z: -62, y: TERRA_POBLE + 0.1 };
/** Els racons, fora de la història (racons.ts), i fins on s'hi ha trepitjat l'herba. */
export const RACONS = { pou: { x: 5, z: 118, r: 2.6 }, barca: { x: 308, z: -84, r: 3 }, retol: { x: 130, z: -45.4, r: 2.4 }, trampoli: { x: 268, z: -2, r: 2.2 } };
/** La maleta deixada a l'herba, de la nau al poble (1694, maleta.ts). */
export const MALETA = { x: -3, z: 46, r: 1.5, gir: 0.5 };
/** El cartell del punt de recollida, a l'entrada del poble (models/poble.py). */
export const RECOLLIDA = { x: 3.5, z: 6.6 };
/** On l'herba és trepitjada, fora del camí. */
export const CLARIANES = [...Object.values(RACONS), MALETA];
/** El mesurador de la Kessel, a la riba del riu, darrere la presa (1770), i on es crida a la paret de ponent (1769). */
export const MESURADOR = { x: 352.5, z: -369.2, gir: 0.9 }, ECO = { x: -400, z: 0 };
