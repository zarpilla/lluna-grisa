/**
 * Cou el món de proves: el terreny de 3×3 km partit en trossos de 128 m, un relleu de lluny de 6×6 km i les roques.
 * Ara és soroll (prova 1, el streaming). Al joc, el terreny vindrà dibuixat (Blender o un editor propi) i aquest script
 * en farà el mateix: trossos, LOD i dades per a la física.
 *
 *   npm run mon        → public/mon/{mon.json, lluny.bin, roques.json, t/I_J.bin}
 *
 * Cada tros és un Uint16 de (129+2)² alçades, amb una vora d'una mostra per poder calcular les normals sense costures.
 * alçada = BASE + valor * ESCALA (de -100 m a 555 m, al centímetre).
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { simplex, fbm, ridged, smooth, mix } from '../src/soroll.ts';

const MIDA = 3072, TROS = 128, M = TROS + 1, V = M + 2, BASE = -100, ESCALA = 0.01;
const LLUNY = { mida: 6144, n: 257 };
export const LLAC = { x: 260, z: -330, rx: 380, rz: 250, fons: 2 };

const n1 = simplex(11), n2 = simplex(12), n3 = simplex(13), n4 = simplex(14), n5 = simplex(15), n6 = simplex(16);

/** L'alçada del terreny en metres a (x, z), amb l'origen al mig del mapa. */
export function alcada(x: number, z: number): number {
  let h = 18 + fbm(n1, x / 700, z / 700, 5) * 40 + fbm(n2, x / 170, z / 170, 3) * 5 + fbm(n6, x / 40, z / 40, 2) * 0.8;
  // turons i carenes
  const r = ridged(n3, x / 950 + 3.1, z / 950 - 1.7, 5);
  h += smooth(0.45, 0.95, r) * 110;
  // les meses: dos graons amb parets de roca (per enfilar-se)
  const t = fbm(n4, x / 420, z / 420, 3);
  h += smooth(0.30, 0.34, t) * 18 + smooth(0.48, 0.515, t) * 14;
  // les vores: muntanyes que tanquen el mapa
  const d = Math.max(Math.abs(x), Math.abs(z));
  h += smooth(1250, 2700, d) * (240 + ridged(n5, x / 600, z / 600, 4) * 220);
  // el llac salat: un fons pla (la salina) amb ribes suaus
  const e = ((x - LLAC.x) / LLAC.rx) ** 2 + ((z - LLAC.z) / LLAC.rz) ** 2;
  const llac = 1 - smooth(0.55, 1.35, e);
  h = mix(h, LLAC.fons + fbm(n6, x / 60, z / 60, 2) * 0.15, llac);
  return Math.min(554, Math.max(-99, h));
}

const q = (h: number) => Math.round((h - BASE) / ESCALA);

export interface Recepta {
  dir: string; alcada: (x: number, z: number) => number; mida: number; lluny: { mida: number; n: number };
  llac: { x: number; z: number; rx: number; rz: number; fons: number }; roques: number; evita?: (x: number, z: number) => boolean;
  /** Roques posades a mà, i la mida d'aigua.bin si el món en té (cou-gris.ts): llavors el llac no és una el·lipse. */
  pedres?: number[][]; aigua?: { n: number; mida: number };
  /** Trossos de més, fora del quadrat, al nord (j negativa): el congost de la Gris (1637). */
  mes?: [i: number, j: number][];
}

/** Cou un món (trossos, relleu de lluny i roques) a public/<dir>. El fa servir també eines/cou-gris.ts. */
export function cou({ dir, alcada, mida: MIDA, lluny: LLUNY, llac: LLAC, roques: MAX, evita, pedres, aigua, mes = [] }: Recepta) {
  const SURT = join(dirname(fileURLToPath(import.meta.url)), '../public', dir), N = MIDA / TROS;
  mkdirSync(join(SURT, 't'), { recursive: true });
  let bytes = 0;
  const nomesRoques = process.argv.includes('roques');      // npm run mon -- roques: només les roques
  const tots: [number, number][] = [...mes]; for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) tots.push([i, j]);
  if (!nomesRoques) for (const [i, j] of tots) {
    const x0 = -MIDA / 2 + i * TROS, z0 = -MIDA / 2 + j * TROS, a = new Uint16Array(V * V);
    for (let v = 0; v < V; v++) for (let u = 0; u < V; u++) a[v * V + u] = q(alcada(x0 + u - 1, z0 + v - 1));
    writeFileSync(join(SURT, 't', `${i}_${j}.bin`), a); bytes += a.byteLength;
  }
  const l = new Uint16Array(LLUNY.n * LLUNY.n), pas = LLUNY.mida / (LLUNY.n - 1);
  if (!nomesRoques) for (let v = 0; v < LLUNY.n; v++) for (let u = 0; u < LLUNY.n; u++) l[v * LLUNY.n + u] = q(alcada(-LLUNY.mida / 2 + u * pas, -LLUNY.mida / 2 + v * pas));
  if (!nomesRoques) writeFileSync(join(SURT, 'lluny.bin'), l);

  // Roques: grosses on hi ha pendent (per enfilar-s'hi), petites escampades; mai dins del llac
  const roques: number[][] = [...(pedres ?? [])]; let s = 7;
  const rnd = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
  for (let k = 0; k < 40000 && roques.length < MAX; k++) {
    const x = (rnd() - 0.5) * (MIDA - 40), z = (rnd() - 0.5) * (MIDA - 40), h = alcada(x, z);
    const pend = Math.hypot(alcada(x + 2, z) - alcada(x - 2, z), alcada(x, z + 2) - alcada(x, z - 2)) / 4;
    const e = ((x - LLAC.x) / LLAC.rx) ** 2 + ((z - LLAC.z) / LLAC.rz) ** 2;
    if ((!aigua && e < 1.5) || evita?.(x, z)) continue;
    const gran = rnd() < 0.12 + pend * 0.6, mida = gran ? 3 + rnd() * 9 : 0.4 + rnd() * 1.6;
    if (!gran && rnd() < 0.5) continue;
    // (enfonsada fins al punt més baix de sota seu, perquè no suri en un pendent)
    let baix = h;
    for (let a = 0; a < 8; a++) baix = Math.min(baix, alcada(x + Math.cos(a * 0.785) * mida * 0.7, z + Math.sin(a * 0.785) * mida * 0.7));
    roques.push([+x.toFixed(2), +(baix - mida * 0.15).toFixed(2), +z.toFixed(2), +mida.toFixed(2), +(rnd() * 6.283).toFixed(3), Math.floor(rnd() * 6)]);
  }
  writeFileSync(join(SURT, 'roques.json'), JSON.stringify(roques));
  writeFileSync(join(SURT, 'mon.json'), JSON.stringify({ mida: MIDA, tros: TROS, n: N, mostres: M, vora: 1, base: BASE, escala: ESCALA, lluny: LLUNY, llac: LLAC, aigua, mes: mes.length ? mes.map((t) => t.join('_')) : undefined }, null, 1));
  console.log(`${tots.length} trossos (${(bytes / 1e6).toFixed(1)} MB), lluny ${LLUNY.n}², ${roques.length} roques`);
}
if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) cou({ dir: 'mon', alcada, mida: MIDA, lluny: LLUNY, llac: LLAC, roques: 2400 });
