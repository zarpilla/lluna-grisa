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
  [306, -303, 0, 14, 40], [345, -372, -3, 9, 45], [420, -430, -6, 8, 50], [455, -540, -10, 8, 55], [560, -650, -15, 8, 60], [600, -800, -20, 8, 60]];
const N = 14, TALL = 6 * N, ONA = simplex(47);
const suau = (r: P[]): P[] => {
  const o: P[] = [], g = (i: number) => r[Math.max(0, Math.min(r.length - 1, i))];
  for (let i = 0; i < r.length - 1; i++) for (let k = 0; k < N; k++) { const t = k / N, [a, b, c, d] = [g(i - 1), g(i), g(i + 1), g(i + 2)];
    o.push([0, 1, 2, 3, 4].map((j) => (j > 1 ? mix(b[j], c[j], t) : 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t ** 3))) as P); }
  o.push(r[r.length - 1]); return o;
};
const R = suau(RIU);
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

function alRiu(x: number, z: number) {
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

const n1 = simplex(41), n2 = simplex(42), n3 = simplex(43), n4 = simplex(44), CAP = Math.atan2(R[R.length - 1][0] - PRESA.x, -(R[R.length - 1][1] - PRESA.z));
type Q = ReturnType<typeof alRiu>;
function base(x: number, z: number, q: Q): number {
  let h = 17 + fbm(n1, x / 190, z / 190, 4) * 6 + fbm(n2, x / 34, z / 34, 2) * 0.7;
  h += smooth(60, 330, z) * 45;                                                     // la falda del sud, on ha caigut la nau
  const d = Math.hypot(x, z) * (1 + fbm(n3, x / 260, z / 260, 2) * 0.1);
  // els penya-segats. Darrere la presa s'obren: turons baixos, i el congost al mig
  let da = Math.abs(Math.atan2(x - PRESA.x, -(z - PRESA.z)) - CAP); da = Math.min(da, 2 * Math.PI - da);
  const obre = (1 - smooth(0.35, 1.25, da)) * smooth(-60, 120, (x - PRESA.x) * Math.sin(CAP) - (z - PRESA.z) * Math.cos(CAP));
  const avall = smooth(TALL - N, TALL + N, q.i), riba = mix(smooth(25, 120, q.e), smooth(2, 105, q.e), avall);
  h += smooth(425, 520, d) * (120 + ridged(n4, x / 300, z / 300, 4) * 110) * mix(1, 0.34, obre) * riba;
  const p = dePresa(x, z);                                                          // les dues espatlles on s'aguanta la presa
  return h + smooth(84, 150, Math.abs(p.llarg)) * (1 - smooth(20, 95, Math.abs(p.llac + 12))) * 26;
}
const H_NAU = base(NAU.x, NAU.z, alRiu(NAU.x, NAU.z));
function natural(x: number, z: number): number {
  const q = alRiu(x, z), so = fbm(n3, x / 70, z / 70, 3);
  let h = base(x, z, q);
  h = Math.min(h, mix(q.y + fbm(n2, x / 60, z / 60, 2) * 0.25 + fbm(n1, x / 9, z / 9, 2) * 0.12, h, smooth(0, q.m, q.e * (1 + so * 0.35) + so * 5)));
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
