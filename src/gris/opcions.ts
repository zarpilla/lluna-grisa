/** El que es tria al menú de pausa (pausa.ts), desat al navegador i igual per a totes les parts. */
import { CLAU_MUSICA } from './desa';

export interface Opcions { so: number; musica: number; ratoli: number; sencera: boolean }
const CLAU = 'lluna-grisa-opcions', INICI: Opcions = { so: 1, musica: 1, ratoli: 1, sencera: false };

const llegeix = (): Opcions => {
  try {
    const o = { ...INICI, ...JSON.parse(localStorage.getItem(CLAU) ?? '{}') as Partial<Opcions> };
    if (localStorage.getItem(CLAU_MUSICA) === '0') o.musica = 0;      // (abans, la M només desava si hi havia música)
    localStorage.removeItem(CLAU_MUSICA); return o;
  } catch { return { ...INICI }; }
};
export const opcions = llegeix();

const escolten = new Set<() => void>();
/** Crida `fes` ara i cada cop que canviï una opció. */
export function segueix(fes: () => void): void { escolten.add(fes); fes(); }
export function posa(o: Partial<Opcions>): void {
  Object.assign(opcions, o); try { localStorage.setItem(CLAU, JSON.stringify(opcions)); } catch { /* res */ }
  for (const f of escolten) f();
}
let abans = 1;
/** La M: treu la música o la torna a posar com estava. */
export function commutaMusica(): void { if (opcions.musica) { abans = opcions.musica; posa({ musica: 0 }); } else posa({ musica: abans }); }

/** Mentre parla algú (locucio.ts), la música i els sons baixen una mica. */
let parlen = 0;
const baixen = new Set<() => void>(), BAIXA = { so: 0.75, musica: 0.6, veus: 1 };
export function parla(si: boolean): void { parlen = Math.max(0, parlen + (si ? 1 : -1)); for (const f of baixen) f(); }

/** El volum final d'un so: tot el que en surt passa per aquest nus. Les veus van amb el volum dels sons. */
export function sortida(c: AudioContext, quin: 'so' | 'musica' | 'veus'): GainNode {
  const g = c.createGain(), b = c.createGain(); g.connect(b).connect(c.destination);
  segueix(() => { g.gain.value = opcions[quin === 'veus' ? 'so' : quin]; }); if (quin !== 'veus') baixen.add(() => b.gain.setTargetAtTime(parlen ? BAIXA[quin] : 1, c.currentTime, parlen ? 0.12 : 0.5)); return g;
}
