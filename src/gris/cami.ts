/**
 * El camí: del poble a la presa, seguint la riba, amb un trencall cap a l'embarcador. No depèn de three: el fan servir el forn (vall.ts hi
 * aplana el terreny) i el joc (el color, l'herba i la velocitat).
 */
import { mix } from '../soroll';
import { MOLL } from './mides';

/** La vora on l'herba torna a ser alta, i la caixa on hi ha camí (x0, z0, x1, z1). */
export const CAIXA = [30, -172, 372, 6] as const;

type Punt = [x: number, z: number];
const TRONC: Punt[] = [[48, -27], [66, -27], [88, -38], [114, -48], [142, -36], [170, -21], [204, -19], [236, -31], [262, -56], [292, -70], [328, -73], [351, -84], [351, -104], [343, -127], [341, -150], [349, -168], [350, -178]];
const RAMAL: Punt[] = [[64, -27], [70, -42], [67, -60], [58, -80], [46, -102], [37, -126], [MOLL.x, MOLL.z + 5]];
const suau = (p: Punt[]): Punt[] => {
  const o: Punt[] = [], g = (i: number) => p[Math.max(0, Math.min(p.length - 1, i))];
  for (let i = 0; i < p.length - 1; i++) { const [a, b, c, d] = [g(i - 1), g(i), g(i + 1), g(i + 2)], n = Math.ceil(Math.hypot(c[0] - b[0], c[1] - b[1]) / 2.5);
    for (let k = 0; k < n; k++) { const t = k / n; o.push([0, 1].map((j) => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t ** 3)) as Punt); } }
  o.push(p[p.length - 1]); return o;
};
/** Els dos trams, amb un punt cada 2,5 m. */
export const CAMINS = [suau(TRONC), suau(RAMAL)];
/** Fins on té sentit mirar-hi (m). */
export const LLUNY = 12;
/** Un punt respecte d'un tram: distància amb signe (positiva a la dreta), i a quin punt del tram és (amb decimals). */
export function alTram(k: number, x: number, z: number): { d: number; i: number } {
  const F = CAMINS[k]; let m = LLUNY * LLUNY, q = { d: LLUNY, i: 0 };
  for (let i = 0; i < F.length - 1; i++) {
    const a = F[i], b = F[i + 1]; if (Math.abs(x - a[0]) > LLUNY + 3 || Math.abs(z - a[1]) > LLUNY + 3) continue;
    const ux = b[0] - a[0], uz = b[1] - a[1], px = x - a[0], pz = z - a[1], t = Math.max(0, Math.min(1, (px * ux + pz * uz) / (ux * ux + uz * uz))), dx = px - ux * t, dz = pz - uz * t, dd = dx * dx + dz * dz;
    if (dd < m) { m = dd; q = { d: Math.sqrt(dd) * (ux * pz - uz * px < 0 ? -1 : 1), i: i + t }; }
  }
  return q;
}
/** A quants metres és el camí més proper. */
export const alCami = (x: number, z: number) => Math.min(Math.abs(alTram(0, x, z).d), Math.abs(alTram(1, x, z).d));
/** L'alçada del camí: la del terreny, sense els sotracs. Retorna com de camí és (0–1) i l'alçada. */
export function rasant(terra: (x: number, z: number) => number): (x: number, z: number) => { k: number; y: number } | null {
  const H = CAMINS.map((F) => { let h = F.map((p) => terra(p[0], p[1])); for (let v = 0; v < 24; v++) h = h.map((y, i) => (i === 0 || i === h.length - 1 ? y : (h[i - 1] + y * 2 + h[i + 1]) / 4)); return h; });
  return (x, z) => {
    let k = 0, y = 0;
    for (const t of [0, 1]) { const q = alTram(t, x, z), d = Math.abs(q.d); if (d >= 9) continue; const i = Math.min(H[t].length - 2, Math.floor(q.i)), w = d < 1.8 ? 1 : 1 - ((s) => s * s * (3 - 2 * s))((d - 1.8) / 7.2); if (w > k) { k = w; y = mix(H[t][i], H[t][i + 1], q.i - i); } }
    return k ? { k, y } : null;
  };
}
