/**
 * La boca que diu un text (2026-12-28). Cada lletra demana una forma; el joc les encadena, una fonent-se amb la següent.
 *   sense veu   els temps surten del text mateix (`partitura(text)`): tantes lletres per segon, i les pauses de la puntuació
 *   amb veu     els temps són els de la gravació: `partitura(text, alineacio)`, amb el `alignment` que torna ElevenLabs a «with-timestamps» (quan comença i acaba
 *               cada lletra). La resta és igual: el dia que hi hagi veus només canvia d'on surten els temps, i `t` passa a ser el de l'àudio.
 */
import type * as THREE from 'three/webgpu';
import { tempsJoc } from './temps';

/** La línia que es diu ara (veus.ts): qui, què, des de quan (tempsJoc) i quants segons dura a la pantalla. */
export interface Dita { id: string; qui: string; text: string; t: number; dura: number; /** amb veu, els temps de la gravació */ ali?: Alineacio }
export const dient: { ara: Dita | null } = { ara: null };

export type Forma = 'oberta' | 'rodona' | 'estirada' | 'tancada' | 'dents';
export interface Nota { t: number; fi: number; f: Partial<Record<Forma, number>> }
export interface Alineacio { characters: string[]; character_start_times_seconds: number[]; character_end_times_seconds: number[] }

const A: Nota['f'] = { oberta: 0.62 }, E: Nota['f'] = { oberta: 0.24, estirada: 0.5 }, I: Nota['f'] = { estirada: 0.75 }, O: Nota['f'] = { oberta: 0.16, rodona: 0.75 }, U: Nota['f'] = { rodona: 0.95 };
const M: Nota['f'] = { tancada: 0.9 }, F: Nota['f'] = { dents: 1 }, C: Nota['f'] = { oberta: 0.10, dents: 0.25 };
const LLETRA: Record<string, Nota['f']> = { a: A, à: A, e: E, è: E, é: E, i: I, í: I, ï: I, y: I, o: O, ò: O, ó: O, u: U, ú: U, ü: U, w: U, m: M, b: M, p: M, f: F, v: F };
/** Quant dura cada cosa, sense veu (s): una vocal, una consonant i les pauses. */
const VOCAL = 0.105, CONSONANT = 0.055, ESPAI = 0.03, COMA = 0.22, PUNT = 0.42;

export function partitura(text: string, ali?: Alineacio): Nota[] {
  const ls = ali ? ali.characters : [...text], n: Nota[] = []; let t = 0.05;
  ls.forEach((l0, i) => {
    const l = l0.toLowerCase(), seg = (ls[i + 1] ?? '').toLowerCase(), ant = (ls[i - 1] ?? '').toLowerCase(), lletra = /\p{L}/u.test(l);
    const dura = lletra ? (l in LLETRA && !'mbpfv'.includes(l) ? VOCAL : CONSONANT) : /[.!?…:]/.test(l) ? PUNT : /[,;]/.test(l) ? COMA : l === ' ' ? ESPAI : 0;
    const de = ali ? ali.character_start_times_seconds[i] : t, fi = ali ? ali.character_end_times_seconds[i] : t + dura; t = fi;
    if (l === ' ' || !lletra && !dura) return;                                      // entre paraules la boca no es tanca
    if (l === 'h' || l === 'u' && /[qg]/.test(ant) && /[eèéií]/.test(seg)) return;  // mudes
    n.push({ t: de, fi, f: lletra ? LLETRA[l] ?? C : {} });
  });
  return n;
}
export const durada = (n: Nota[]): number => n.at(-1)?.fi ?? 0;

/** El pes de cada forma al segon `t`. Els llavis van una mica al davant del so i triguen a arribar: a les paraules ràpides no fan cada lletra sencera. */
const ABANS = 0.05, SUAU = 0.065;
export function boca(n: Nota[], t: number, o: Record<Forma, number>): void {
  let s = 0; for (const k in o) o[k as Forma] = 0;
  for (const x of n) {
    const c = (x.t + x.fi) / 2 - ABANS, mig = Math.max(0, (x.fi - x.t) / 2 - 0.02), d = Math.max(0, Math.abs(t - c) - mig) / SUAU; if (d > 3) continue;
    const w = Math.exp(-d * d) * (x.f.tancada ? 1.8 : 1); s += w; for (const k in x.f) o[k as Forma] += w * x.f[k as Forma]!;      // (m, b i p: s'han de tancar de debò)
  }
  if (s > 0.02) { const k = Math.min(1, s * 1.5) / s; for (const f in o) o[f as Forma] *= k; }
}

/** L'expressió amb què diu una línia (de cara). La resta, cap. */
type Gest = 'somriu' | 'celles_amunt' | 'celles_avall' | 'pena';
const GEST: Record<string, Partial<Record<Gest, number>>> = {
  'i-olor': { celles_amunt: 0.5 }, 'te-r1': { celles_amunt: 0.4, pena: 0.3 }, 'te-r3': { pena: 0.5 }, 'te-r5': { somriu: 0.3 }, 'te-r12': { somriu: 0.35 }, 'ha-tt1': { somriu: 0.3 }, 'ha-tr1': { pena: 0.6 }, 'ep-m3': { somriu: 0.35 },
};
/** Quant s'obre la boca: 1, tot el que donen les formes (massa, de prop). */
const QUANT = 0.5;

/** La cara d'un personatge que té formes (models/boca/): mou els llavis quan la línia que es diu és seva. */
export class Boca {
  private f: Record<Forma, number> = { oberta: 0, rodona: 0, estirada: 0, tancada: 0, dents: 0 }; private g: Record<Gest, number> = { somriu: 0, celles_amunt: 0, celles_avall: 0, pena: 0 };
  private dita: Dita | null = null; private n: Nota[] = []; private k = 1;
  private constructor(private cares: THREE.Mesh[], private qui: string) {}
  static de(arrel: THREE.Object3D, qui: string): Boca | null { const c: THREE.Mesh[] = []; arrel.traverse((o) => { if ((o as THREE.Mesh).morphTargetDictionary?.oberta !== undefined) c.push(o as THREE.Mesh); }); return c.length ? new Boca(c, qui) : null; }

  pas(dt: number): void {
    const d = dient.ara?.qui === this.qui ? dient.ara : null;
    if (d && d !== this.dita) { this.n = partitura(d.text.replace(/<[^>]*>/g, ''), d.ali); this.k = d.ali ? 1 : Math.max(1, durada(this.n) / Math.max(0.5, d.dura - 0.4)); }      // (les línies llargues, una mica més de pressa: que acabi abans que el rètol)
    this.dita = d; const o = this.f; if (d) boca(this.n, ((tempsJoc() - d.t) / 1000) * this.k, o); else for (const x in o) o[x as Forma] *= Math.exp(-dt * 14);
    const vol = d ? GEST[d.id] : undefined, s = 1 - Math.exp(-dt * 7); for (const x in this.g) this.g[x as Gest] += ((vol?.[x as Gest] ?? 0) - this.g[x as Gest]) * s;
    for (const m of this.cares) for (const [x, j] of Object.entries(m.morphTargetDictionary!)) { const v = x in o ? o[x as Forma] * QUANT : this.g[x as Gest] ?? 0; m.morphTargetInfluences![j] = v < 1e-3 ? 0 : v; }
  }
}
