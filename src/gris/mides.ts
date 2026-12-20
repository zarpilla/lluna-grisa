/** On és cada cosa a la vall (metres; x a l'est, z al sud). Ho comparteixen el joc i el forn del món (eines/cou-gris.ts). */
export const NAU = { x: -40, z: 230 };
export const POBLE = { x: 20, z: -40 };
export const TERRA_POBLE = 15;
/** L'embassament: la caixa on hi pot haver aigua (la riba surt del terreny: vall.ts). */
export const EMBASSAMENT = { x: -50, z: -215, rx: 400, rz: 170, fons: 2 };
/** L'embarcador: on comença la passera, a la riba, i cap on va (al nord). */
export const MOLL = { x: 30, z: -157 };
export const PRESA = { x: 268, z: -242 };
/** La casa de la bomba: el centre, i la cara de davant (sud) mira a la plaça. 10 × 7 m, un pis de 3 m i terrat. */
export const CASA = { x: 20, z: -62, y: TERRA_POBLE + 0.1 };
