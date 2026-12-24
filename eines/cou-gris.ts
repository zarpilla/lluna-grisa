/**
 * Cou la vall de la Lluna Gris: la forma és a src/gris/vall.ts i les posicions a src/gris/mides.ts, les mateixes que fa servir el joc.
 *   npm run gris   → public/mon-gris   (i aigua.bin: on hi ha embassament, on hi ha rierol i el fons, per a l'aigua i els colors del terreny)
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { NAU, SOLC, POBLE, EMBASSAMENT as L, MOLL, PRESA } from '../src/gris/mides.ts';
import { ESLLAVISSADES, alRierol, alcada, dePresa, tocaCongost } from '../src/gris/vall.ts';
import { alCami } from '../src/gris/cami.ts';
import { cou } from './cou-mon.ts';

const MIDA = 1536, n = 512, pas = MIDA / n;
// ---- L'embassament: tot el que l'aigua ompliria fins a 14,5 m (la cota 81,5: el coronament, a 23,2 m, és la cota 90), de la presa cap amunt ----
const h = new Float32Array(n * n), a = (i: number) => (i + 0.5) * pas - MIDA / 2;
for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) h[j * n + i] = alcada(a(i), a(j));
const ple = new Uint8Array(n * n), cua: number[] = [], cel = (x: number, z: number) => Math.floor((z + MIDA / 2) / pas) * n + Math.floor((x + MIDA / 2) / pas);
const murs = (k: number) => { const p = dePresa(a(k % n), a(Math.floor(k / n))); return Math.abs(p.llarg) < 110 && p.llac < 4 && p.llac > -8; };
cua.push(cel(195, -165)); ple[cua[0]] = 1; let vora = false;
while (cua.length) { const k = cua.pop()!, x = k % n, y = Math.floor(k / n); if (!x || !y || x === n - 1 || y === n - 1) { vora = true; continue; } for (const q of [k - 1, k + 1, k - n, k + n]) if (!ple[q] && h[q] < 14.5 && !murs(q)) { ple[q] = 1; cua.push(q); } }
if (vora) throw new Error("L'embassament s'escapa fins a la vora del món");
console.log('embassament', (ple.reduce((s, v) => s + v, 0) * pas * pas / 1e4).toFixed(1), 'ha');
// (dues caselles més enllà de la riba, perquè l'aigua acabi on la talla el terreny i no on s'acaba la graella)
let gros = ple; for (let k = 0; k < 2; k++) { const g = gros.slice(); for (let q = n; q < n * n - n; q++) if (gros[q - 1] || gros[q + 1] || gros[q - n] || gros[q + n]) g[q] = 1; gros = g; }
const surt = new Uint16Array(n * n * 3);
for (let q = 0; q < n * n; q++) { surt[q * 3] = gros[q] * 1000; surt[q * 3 + 1] = Math.max(0, Math.min(1, 1 - alRierol(a(q % n), a(Math.floor(q / n))) / 5)) * 1000; surt[q * 3 + 2] = Math.max(0, Math.min(40, h[q] + 20)) * 1000; }

const pendent = (x: number, z: number) => Math.hypot(alcada(x + 2, z) - alcada(x - 2, z), alcada(x, z + 2) - alcada(x, z - 2)) / 4;
// ---- Les pedres de les esllavissades ----
let s = 5; const rnd = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296), pedres: number[][] = [];
for (const E of ESLLAVISSADES) for (let k = 0; k < 150; k++) {
  const al = (rnd() + rnd() + rnd() - 1.5) * 30, la = (rnd() - 0.5) * 84, x = E.x + E.ux * al - E.uz * la, z = E.z + E.uz * al + E.ux * la, m = 0.6 + rnd() ** 3 * 5.5; if (pendent(x, z) > 1.3 || alcada(x, z) > E.y + 17) continue;
  pedres.push([+x.toFixed(2), +(alcada(x, z) - m * (0.2 + pendent(x, z) * 0.6)).toFixed(2), +z.toFixed(2), +m.toFixed(2), +(rnd() * 6.283).toFixed(3), Math.floor(rnd() * 6)]);
}
/** El pla final mira la porta de la presa des de la nau amb un objectiu molt llarg: que no hi hagi cap roca al mig. */
const visual = (x: number, z: number) => { const ux = PRESA.x - NAU.x, uz = PRESA.z - NAU.z, l = Math.hypot(ux, uz), s = ((x - NAU.x) * ux + (z - NAU.z) * uz) / l; return s > 30 && s < l && Math.abs((x - NAU.x) * uz - (z - NAU.z) * ux) / l < 9 + s * 0.07; };
const a_prop = (x: number, z: number, p: { x: number; z: number }, r: number) => Math.hypot(x - p.x, z - p.z) < r;
/** El congost, fins a Cabal: els trossos que el voregen, i prou (1637). */
const mes: [number, number][] = []; for (let j = -10; j < 0; j++) for (let i = 0; i < MIDA / 128; i++) if (tocaCongost(-MIDA / 2 + (i + 0.5) * 128, -MIDA / 2 + (j + 0.5) * 128, 64)) mes.push([i, j]);
cou({ dir: 'mon-gris', mes, alcada, mida: MIDA, lluny: { mida: 4096, n: 257 }, llac: L, roques: 420, pedres, aigua: { n, mida: MIDA },
  // (a dalt dels penya-segats, no: de lluny el terreny hi perd detall i semblaria que suren)
  evita: (x, z) => a_prop(x, z, POBLE, 85) || a_prop(x, z, NAU, 18) || a_prop(x, z, PRESA, 70) || a_prop(x, z, MOLL, 20) || alRierol(x, z) < 5 || ple[cel(x, z)] > 0 || visual(x, z) || alcada(x, z) > 55 || pendent(x, z) > 0.6 });
writeFileSync(new URL('../public/mon-gris/aigua.bin', import.meta.url), surt);
/** El solc de la nau, amb el paracaigudes al final: s'allarga més enllà del que ja evita la nau. */
const alSolc = (x: number, z: number, r: number) => { const s = Math.sin(SOLC.gir), c = Math.cos(SOLC.gir), dx = x - NAU.x, dz = z - NAU.z, lat = Math.abs(dx * c - dz * s), llarg = dx * s + dz * c; return lat < SOLC.ample + r && llarg > SOLC.de - r && llarg < SOLC.a + r; };
// (les roques que trepitjarien el camí o el solc es treuen després, perquè les altres es quedin on eren)
const R = new URL('../public/mon-gris/roques.json', import.meta.url), roques = JSON.parse(readFileSync(R, 'utf8')) as number[][], queden = roques.filter((r) => alCami(r[0], r[2]) > r[3] * 1.1 + 2.5 && !alSolc(r[0], r[2], r[3] * 1.4));
writeFileSync(R, JSON.stringify(queden)); console.log('roques tretes del camí i del solc:', roques.length - queden.length);
