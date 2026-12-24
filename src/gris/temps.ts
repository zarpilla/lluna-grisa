/**
 * El temps del joc, que s'atura amb la pausa (pausa.ts). El que compta segons d'escena (les converses, les esperes del guió, les pistes) fa servir
 * `tempsJoc`, `despres` i `cancella` en lloc de performance.now, setTimeout i clearTimeout: amb el menú obert ningú no acaba de parlar ni passa res.
 * El bucle de cada part també s'atura (motor.ts, creaRenderer), i el so, suspenent els AudioContext que s'apunten aquí.
 */
interface Pendent { fn: () => void; falta: number; des: number; real: number }

let aturat = false, quan = 0, perdut = 0, repinta = 0, repres = false, id = 0;
const pendents = new Map<number, Pendent>(), sons = new Set<AudioContext>();

export const enPausa = (): boolean => aturat;
/** Mil·lisegons de joc, com performance.now però sense les pauses. */
export const tempsJoc = (): number => (aturat ? quan : performance.now()) - perdut;

const engega = (k: number, p: Pendent) => { p.des = performance.now(); p.real = window.setTimeout(() => { pendents.delete(k); p.fn(); }, p.falta); };
/** setTimeout de joc. */
export function despres(fn: (v?: any) => void, ms = 0): number {
  const k = ++id, p: Pendent = { fn, falta: ms, des: 0, real: 0 }; pendents.set(k, p); if (!aturat) engega(k, p); return k;
}
export function cancella(k: number | undefined): void { const p = k === undefined ? undefined : pendents.get(k); if (!p) return; clearTimeout(p.real); pendents.delete(k!); }

/** Els AudioContext del joc: callen mentre dura la pausa. */
export function apuntaSo(c: AudioContext): void { sons.add(c); }

export function atura(): void {
  if (aturat) return; aturat = true; quan = performance.now();
  for (const p of pendents.values()) { clearTimeout(p.real); p.falta = Math.max(0, p.falta - (quan - p.des)); }
  for (const c of sons) void c.suspend();
}
export function repren(): void {
  if (!aturat) return; aturat = false; repres = true; perdut += performance.now() - quan;
  for (const [k, p] of pendents) engega(k, p);
  for (const c of sons) void c.resume();
}

/** Si el bucle de la part ha de fer aquest fotograma. En canviar la mida de la finestra el canvas es buida: es repinta encara que hi hagi pausa. */
export function toca(): boolean { return !aturat || repinta > 0 && repinta-- > 0; }
addEventListener('resize', () => { if (aturat) repinta = 2; });
/** Cert un sol cop, al primer fotograma després d'una pausa: el que ha durat no és cap estrebada. */
export function acabaDeReprendre(): boolean { const r = repres; repres = false; return r; }
