import { GIR_PRESA } from '../src/gris/vall'; import { PRESA } from '../src/gris/mides';
/** Un punt de la presa (al llarg, cap al llac) al món. */
export const aPresaP = (x: number, z: number) => { const c = Math.cos(GIR_PRESA), s = Math.sin(GIR_PRESA); return { x: PRESA.x + x * c + z * s, z: PRESA.z - x * s + z * c }; };
