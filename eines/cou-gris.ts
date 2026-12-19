/**
 * Cou la vall de la Lluna Gris (la prova de 10 minuts): 1 km tancat per penya-segats, amb la nau a la falda del sud, el poble
 * al mig i l'embassament al nord-est. Les posicions són a src/gris/mides.ts, les mateixes que fa servir el joc.
 *   npm run gris   → public/mon-gris
 */
import { simplex, fbm, ridged, smooth, mix } from '../src/soroll.ts';
import { NAU, POBLE, EMBASSAMENT as L, PRESA, TERRA_POBLE } from '../src/gris/mides.ts';
import { cou } from './cou-mon.ts';

const n1 = simplex(41), n2 = simplex(42), n3 = simplex(43), n4 = simplex(44);

function base(x: number, z: number): number {
  let h = 17 + fbm(n1, x / 190, z / 190, 4) * 6 + fbm(n2, x / 34, z / 34, 2) * 0.7;
  h += smooth(60, 330, z) * 45;                                                     // la falda del sud, on ha caigut la nau
  const d = Math.hypot(x, z) * (1 + fbm(n3, x / 260, z / 260, 2) * 0.1);
  h += smooth(425, 520, d) * (120 + ridged(n4, x / 300, z / 300, 4) * 110);         // els penya-segats
  return h;
}
function alcada(x: number, z: number): number {
  let h = base(x, z);
  const e = ((x - L.x) / L.rx) ** 2 + ((z - L.z) / L.rz) ** 2;
  h = mix(h, L.fons + fbm(n2, x / 60, z / 60, 2) * 0.15, 1 - smooth(0.6, 1.4, e));
  h = mix(h, TERRA_POBLE, 1 - smooth(62, 100, Math.hypot(x - POBLE.x, z - POBLE.z)));
  h = mix(h, base(NAU.x, NAU.z), 1 - smooth(7, 22, Math.hypot(x - NAU.x, z - NAU.z)));
  return Math.min(554, h);
}
const a_prop = (x: number, z: number, p: { x: number; z: number }, r: number) => Math.hypot(x - p.x, z - p.z) < r;
cou({ dir: 'mon-gris', alcada, mida: 1536, lluny: { mida: 4096, n: 257 }, llac: L, roques: 420,
  evita: (x, z) => a_prop(x, z, POBLE, 85) || a_prop(x, z, NAU, 18) || a_prop(x, z, PRESA, 70) });
