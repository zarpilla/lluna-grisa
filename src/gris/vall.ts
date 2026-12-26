/**
 * La forma de la vall de la Lluna Gris (el plànol és a _esbossos/lluna-grisa/planol, proposta A): un riu que entra per l'oest, omple
 * l'embassament i surt per un congost, darrere la presa. No depèn de three: la fan servir el forn (eines/cou-gris.ts) i el joc.
 */
import { simplex, fbm, ridged, smooth, mix } from '../soroll';
import { NAU, POBLE, PRESA, TERRA_POBLE } from './mides';
import { rasant } from './cami';

/** Un punt del riu: x, z, alçada del fons, mitja amplada del fons i amplada dels marges. */
type P = [x: number, z: number, y: number, w: number, m: number];
const RIU: P[] = [[-640, -330, 30, 5, 40], [-430, -318, 14, 8, 45], [-290, -290, 7, 34, 55], [-120, -268, 4, 62, 55], [50, -252, 3, 66, 50], [195, -165, 2, 58, 50], [PRESA.x, PRESA.z, 1.5, 44, 34],
  [306, -303, 0, 14, 40], [345, -372, -3, 9, 45], [420, -430, -6, 8, 50], [455, -540, -10, 8, 55], [560, -650, -15, 8, 60], [600, -800, -20, 8, 46],
  // el congost sencer, fins a Cabal (1637): el pas estret, l'arc, la canonada i el pont vell (congost.ts), i l'eixample de la sortida
  [638, -925, -22, 9, 32], [596, -1055, -25, 8, 25], [502, -1140, -27, 6, 15], [424, -1240, -30, 9, 26], [452, -1385, -33, 12, 32], [574, -1470, -36, 10, 26], [612, -1600, -39, 9, 24], [512, -1705, -42, 12, 28], [404, -1790, -45, 18, 32], [384, -1905, -47, 28, 40], [384, -1990, -48, 30, 40]];
/** Fins on arribava el riu quan la vall s'acabava aquí: d'aquí en amunt, tot és congost. */
const VELL = 12;
const N = 14, TALL = 6 * N, ONA = simplex(47);
const suau = (r: P[]): P[] => {
  const o: P[] = [], g = (i: number) => r[Math.max(0, Math.min(r.length - 1, i))];
  for (let i = 0; i < r.length - 1; i++) for (let k = 0; k < N; k++) { const t = k / N, [a, b, c, d] = [g(i - 1), g(i), g(i + 1), g(i + 2)];
    o.push([0, 1, 2, 3, 4].map((j) => (j > 1 ? mix(b[j], c[j], t) : 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t ** 3))) as P); }
  o.push(r[r.length - 1]); return o;
};
const R = suau(RIU);
/** (1688) L'esquerda: la drecera estreta, recta avall des de la canonada (tram 18) fins passat el pas estret (tram 14), mentre el congost fa la volta per
 *  ponent. En el mateix ordre que el riu, de la presa cap a Cabal. Al mig, la gola: amb prou feines hi cap la guarda. */
const ESQ: P[] = [[598, -1050, -25, 6, 18], [614, -1118, -26, 5, 14], [600, -1180, -28, 2.7, 8], [608, -1224, -29, 2.7, 8], [601, -1264, -30, 2.7, 8], [620, -1304, -31, 5, 14], [596, -1370, -33, 5, 14], [600, -1420, -35, 5, 14], [580, -1466, -36, 7, 18]];
const E = suau(ESQ);
/** On comença i on s'acaba la gola, en trams de l'esquerda (es vola del nombre gros al petit). */
export const GOLA = { de: 4.3, a: 1.75 };
/** El fil d'aigua, que fa voltes pel mig de la llera: des del desguàs de la presa cap avall, i des de l'oest fins al fons del llac. */
export interface Fil { x: number; z: number; y: number; w: number }
const fil = (de: number, fins: number): Fil[] => {
  const o: Fil[] = [];
  for (let i = de; i < fins; i++) for (let k = 0; k < 4; k++) { const t = k / 4, a = R[i], b = R[i + 1], ux = b[0] - a[0], uz = b[1] - a[1], l = Math.hypot(ux, uz), s = (i + t) * 0.42, lat = ONA(s, 3) * Math.min(1, Math.abs(i + t - TALL) / 8) * Math.min(9, mix(a[3], b[3], t) * 0.75); o.push({ x: a[0] + ux * t - (uz / l) * lat, z: a[1] + uz * t + (ux / l) * lat, y: mix(a[2], b[2], t), w: 1.35 + ONA(s * 1.7, 9) * 0.45 }); }
  return o;
};
export const RIEROL = fil(TALL + 2, R.length - 1), ENTRADA = fil(0, N * 3);
/** Les esllavissades que tanquen el riu: fins aquí es pot anar. */
export const ESLLAVISSADES = [9 * N, Math.round(0.82 * N)].map((i) => { const a = R[i], b = R[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]); return { x: a[0], z: a[1], y: a[2], ux: (b[0] - a[0]) / l, uz: (b[1] - a[1]) / l }; });
export const GIR_PRESA = Math.atan2(NAU.x - PRESA.x, NAU.z - PRESA.z);
/** On és un punt respecte de la presa: al llarg, i cap al llac. */
export const dePresa = (x: number, z: number) => { const ux = x - PRESA.x, uz = z - PRESA.z, c = Math.cos(GIR_PRESA), s = Math.sin(GIR_PRESA); return { llarg: ux * c - uz * s, llac: ux * s + uz * c }; };

function alRiu(x: number, z: number, R_ = R) {
  const R = R_;
  let m = 1e9, q = { e: 1e9, y: 0, m: 0, i: 0 };
  for (let i = 0; i < R.length - 1; i++) { const a = R[i], b = R[i + 1], ux = b[0] - a[0], uz = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * ux + (z - a[1]) * uz) / (ux * ux + uz * uz))), d = Math.hypot(x - a[0] - ux * t, z - a[1] - uz * t), e = d - mix(a[3], b[3], t);
    if (e < m) { m = e; q = { e, y: mix(a[2], b[2], t), m: mix(a[4], b[4], t), i: i + t }; } }
  return q;
}
function alFil(F: Fil[], x: number, z: number) {
  let d = 1e9, y = 0, w = 2;
  for (let i = 0; i < F.length - 1; i++) { const a = F[i], b = F[i + 1], ux = b.x - a.x, uz = b.z - a.z, t = Math.max(0, Math.min(1, ((x - a.x) * ux + (z - a.z) * uz) / (ux * ux + uz * uz))), k = Math.hypot(x - a.x - ux * t, z - a.z - uz * t); if (k < d) { d = k; y = mix(a.y, b.y, t); w = mix(a.w, b.w, t); } }
  return { d, y, w };
}
/** Quant hi ha de fil d'aigua a (x, z): metres fins a la vora (negatiu, a dins). */
export const alRierol = (x: number, z: number) => { const q = alRiu(x, z); if (q.e > 14) return 99; const f = alFil(q.i > TALL ? RIEROL : ENTRADA, x, z); return f.d - f.w; };

const n1 = simplex(41), n2 = simplex(42), n3 = simplex(43), n4 = simplex(44), CAP = Math.atan2(600 - PRESA.x, -(-800 - PRESA.z));
type Q = ReturnType<typeof alRiu>;
function base(x: number, z: number, q: Q): number {
  let h = 17 + fbm(n1, x / 190, z / 190, 4) * 6 + fbm(n2, x / 34, z / 34, 2) * 0.7;
  h += smooth(60, 330, z) * 45;                                                     // la falda del sud, on ha caigut la nau
  const d = Math.hypot(x, z) * (1 + fbm(n3, x / 260, z / 260, 2) * 0.1);
  // els penya-segats. Darrere la presa s'obren: turons baixos, i el congost al mig
  let da = Math.abs(Math.atan2(x - PRESA.x, -(z - PRESA.z)) - CAP); da = Math.min(da, 2 * Math.PI - da);
  const obre = (1 - smooth(0.35, 1.25, da)) * smooth(-60, 120, (x - PRESA.x) * Math.sin(CAP) - (z - PRESA.z) * Math.cos(CAP));
  const avall = smooth(TALL - N, TALL + N, q.i), nord = smooth((VELL - 1) * N, (VELL + 1) * N, q.i), riba = mix(mix(smooth(25, 120, q.e), smooth(2, 105, q.e), avall), smooth(4, 60, q.e), nord);      // (al congost, parets més dretes)
  h += smooth(425, 520, d) * (120 + ridged(n4, x / 300, z / 300, 4) * 110) * mix(1, 0.34, obre) * riba;
  const p = dePresa(x, z);                                                          // les dues espatlles on s'aguanta la presa
  return h + smooth(84, 150, Math.abs(p.llarg)) * (1 - smooth(20, 95, Math.abs(p.llac + 12))) * 26;
}
const H_NAU = base(NAU.x, NAU.z, alRiu(NAU.x, NAU.z));
function natural(x: number, z: number): number {
  const q = alRiu(x, z), so = fbm(n3, x / 70, z / 70, 3);
  let h = base(x, z, q);
  h = Math.min(h, mix(q.y + fbm(n2, x / 60, z / 60, 2) * 0.25 + fbm(n1, x / 9, z / 9, 2) * 0.12, h, smooth(0, q.m, q.e * (1 + so * 0.35) + so * 5)));
  if (x > 470 && x < 740 && z > -1580 && z < -940) {      // (l'esquerda: parets dretes fins a uns 46 m, i d'allà amunt, un pendent)
    const b = alRiu(x, z, E); if (b.e < 90) { const f = Math.max(0, b.e - b.m), dalt = Math.min(h, b.y + 46 + so * 8 + f * 1.4 + (f / 40) ** 3 * 40), e = b.e * (1 + so * 0.25) + so * 1.2; h = Math.min(h, mix(b.y + fbm(n1, x / 9, z / 9, 2) * 0.25, dalt, smooth(0, b.m, e))); }
  }
  for (const L of ESLLAVISSADES) {
    const ux = x - L.x, uz = z - L.z, s = ux * L.ux + uz * L.uz, lat = -ux * L.uz + uz * L.ux; if (Math.abs(s) > 30 || Math.abs(lat) > 110) continue;
    const n = fbm(n2, x / 22, z / 22, 3); h += (11 + n * 3) * (1 - smooth(2, 15, Math.abs(s + n * 3))) * (1 - smooth(60, 110, Math.abs(lat)));
  }
  if (q.e < 14) { const f = alFil(q.i > TALL ? RIEROL : ENTRADA, x, z); if (f.d < f.w + 4) h = mix(h, Math.min(h, f.y - 0.75), 1 - smooth(f.w - 1.2, f.w + 2.4, f.d)); }
  h = mix(h, TERRA_POBLE, 1 - smooth(62, 100, Math.hypot(x - POBLE.x, z - POBLE.z)));
  h = mix(h, H_NAU, 1 - smooth(7, 22, Math.hypot(x - NAU.x, z - NAU.z)));
  return Math.min(554, h);
}
let cami: ReturnType<typeof rasant> | null = null;
/** El terreny acabat: amb el camí aplanat (no s'hi fa res a sota de la riba, perquè l'aigua no hi entri). */
export function alcada(x: number, z: number): number {
  const h = natural(x, z), c = (cami ??= rasant(natural))(x, z); return c ? mix(h, Math.max(c.y, 14.9), c.k) : h;
}

// ---- El congost, per volar-hi (vol.ts, congost.ts) ----
/** Un punt del fil del congost, comptat en trams del riu (8 és a la sortida de la vall; el darrer, a Cabal). */
const alTram = (R: P[], i: number) => { const k = Math.max(0, Math.min(R.length - 2, Math.floor(i * N))), t = Math.min(1, i * N - k), a = R[k], b = R[k + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]); return { x: mix(a[0], b[0], t), z: mix(a[1], b[1], t), y: mix(a[2], b[2], t), w: mix(a[3], b[3], t), m: mix(a[4], b[4], t), ux: (b[0] - a[0]) / l, uz: (b[1] - a[1]) / l }; };
export const alCongost = (i: number) => alTram(R, i);
/** El mateix, a l'esquerda (0, a la sortida; ESQ.length - 1, a la bifurcació). I per on hi és un punt: el tram, i quant hi ha fins al fons pla. */
export const alEsquerda = (i: number) => alTram(E, i);
export const trams = (x: number, z: number) => { const c = alRiu(x, z), q = alRiu(x, z, E); return { congost: c.i / N, eC: c.e, esquerda: q.i / N, eE: q.e }; };
export const CABAL = RIU.length - 1.62;
/** Quant hi ha fins a la vora del corredor on es pot volar (negatiu, a fora), cap on és enfora, fins a quina alçada, i el tros de paret que hi ha
 *  entre el punt i el fons pla (`paret`, amb la seva direcció). A la vall, null. */
export function corredor(x: number, z: number): { d: number; nx: number; nz: number; sostre: number; paret: number; px: number; pz: number } | null {
  if (z > -372 || x < 250) return null;
  const q = alRiu(x, z), i = q.i / N;
  // l'esquerda: si hi és més endins que no pas al congost
  const b = alRiu(x, z, E), mE = b.m * 0.8 - b.e;
  if (mE > (i < 8.3 ? -1e9 : q.m * 0.8 - q.e) && b.e < 90) { const p = alEsquerda(b.i / N), dx = x - p.x, dz = z - p.z, l = Math.max(Math.hypot(dx, dz), 1e-3); return { d: mE, nx: dx / l, nz: dz / l, sostre: p.y + 40, paret: Math.max(0, b.e), px: dx / l, pz: dz / l }; }
  if (i < 8.3 || q.e > 90) return null;
  const p = alCongost(i), lat = (x - p.x) * -p.uz + (z - p.z) * p.ux, s = Math.sign(lat) || 1, marge = p.m * 0.8 - q.e, final = (CABAL + 0.35 - i) * 110;
  // (d'una alçada de la vall a la del congost, a poc a poc)
  const sostre = p.y + mix(110, 52, smooth(9, 11.5, i));
  const P = { sostre, paret: Math.max(0, q.e), px: -p.uz * s, pz: p.ux * s };
  return final < marge ? { d: final, nx: p.ux, nz: p.uz, ...P } : { d: marge, nx: P.px, nz: P.pz, ...P };
}
/** Si un tros de terreny (el centre i mig costat) toca el congost: els que hi ha al nord de la vall i s'han de coure. */
export const tocaCongost = (x: number, z: number, r: number): boolean => { const q = alRiu(x, z); return q.i > 10 * N && q.e < r + 150 || alRiu(x, z, E).e < r + 100; };
