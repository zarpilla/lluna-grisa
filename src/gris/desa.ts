/**
 * L'autosave: el joc es desa sol cada parell de segons, i un F5 torna allà on era. Només es desa quan no passa res (cap conversa, escena,
 * escala ni bicicleta): si es recarrega a mitges d'una cosa, es torna just abans i es pot tornar a fer. El joc no té atzucacs, i amb això n'hi ha prou.
 * La vall i la presa es desen a part: entrar a la presa des de la vall la comença de zero, i acabar-la n'esborra la partida.
 * `zona` diu on és el jugador, per tornar-hi en obrir el joc (joc.ts).
 * Amb ?inici= o ?bot no es llegeix ni es desa (són proves); ?nou l'esborra i comença de zero, i a la pantalla de començar, la tecla N també.
 * Les partides guardades amb nom (partides.ts) són còpies de tot això, i no s'esborren mai soles.
 */
import { statsFeta } from './estadistiques';

const CLAU = 'lluna-grisa-vall', CLAU_PRESA = 'lluna-grisa-presa', CLAU_CISTERNA = 'lluna-grisa-cisterna', CLAU_TERMINAL = 'lluna-grisa-terminal', CLAU_ZONA = 'lluna-grisa-zona', CLAU_HANGAR = 'lluna-grisa-hangar', CLAU_VOL = 'lluna-grisa-vol', VERSIO = 1;
const CLAU_FORA = { nimbus: 'lluna-grisa-nimbus', cabal: 'lluna-grisa-cabal', barri: 'lluna-grisa-barri' };
/** En carregar una partida guardada (partides.ts) la pàgina es torna a carregar: fins llavors, ningú no hi escriu a sobre (l'autosave de sortir, per exemple). */
let congelat = false;
function escriu(k: string, v: string): void { if (!congelat) localStorage.setItem(k, v); }
export const CLAU_MUSICA = 'lluna-grisa-musica';
/** Si la dona dels nivells li va donar la targeta (part 4, el barri): la part 5 ho fa servir al final de l'hangar, i l'epíleg. Dura fins que es comença de zero. */
const CLAU_OMBRA = 'lluna-grisa-ombra';
export function marcaOmbra(): void { try { escriu(CLAU_OMBRA, '1'); } catch { /* res */ } }
export function ombraVista(): boolean { try { return localStorage.getItem(CLAU_OMBRA) === '1'; } catch { return false; } }

/**
 * Les decisions (pla-llarg.md, «Gir: menys trencaclosques, més decisions»): passen d'una part a l'altra, i l'epíleg les recull. Duren fins que
 * es comença de zero. Com l'ombra, només es marquen sense ?inici (les proves no les toquen).
 *   coixa          la Llavor amb la vàlvula del ganxo (part 1)        aqua-aturada   l'Iri va aturar Aqua als comptadors (presa)
 *   horts / carrer cap on va anar l'aigua de l'aula (part 1)          vista          l'ombra de la caseta la va veure (part 1, acte 3)
 *   llibreta       l'Iri va salvar la llibreta de la cuina (part 3)
 *   bomba-rodet / bomba-filtre   què treu la Vet de la bomba de la Cantimplora (part 2): la Confraria paga hores de mànega, o beu aigua tèrbola
 *   motiu-arreglo / motiu-cap    el motiu que la Vet dona a Nimbus (part 2; si no, «prova de vol»): a Cabal (part 4) ha de dir el mateix
 *   pintor-si / pintor-no   si la Vet va tornar la salutació al que pinta la closca de Nimbus (part 2, per fora): ell respon per ella, i l'epíleg ho recorda
 *   cosa-cullera / cosa-sabata / cosa-pissarra   què s'emporta la Vet de la pila dels filtres (part 4, Cabal per fora): a l'epíleg, l'Iri el veu
 *   desvia         la Vet va voler baixar a buscar l'Iri des de la llançadora (final de la part 2): a la part 3 l'Iri la veu baixar, i l'epíleg ho recorda
 *   marques        l'Iri ha explicat a la Vet les marques de la paret de la presa (part 1): davant dels nivells de Lessa (part 4), la Vet se'n recorda
 *   esquerda / semafor   al congost (part 5), si van passar per l'esquerda, o per la ruta revisada i en vermell: la Guarda 2 en parla, i a qui s'ha esperat el busca més a poc a poc
 *   passada        la guarda que passa pel poble la va veure (part 1, passada.ts): a la part 3, el focus va més de pressa
 */
const CLAU_DECISIONS = 'lluna-grisa-decisions';
export type Decisio = 'coixa' | 'aqua-aturada' | 'radio-nivells' | 'radio-resposta' | 'horts' | 'carrer' | 'vista' | 'llibreta' | 'bomba-rodet' | 'bomba-filtre' | 'motiu-arreglo' | 'motiu-cap' | 'desvia' | 'pintor-si' | 'pintor-no' | 'cosa-cullera' | 'cosa-sabata' | 'cosa-pissarra' | 'marques' | 'esquerda' | 'semafor' | 'passada';
const decisions = (): Set<Decisio> => { try { return new Set(JSON.parse(localStorage.getItem(CLAU_DECISIONS) ?? '[]')); } catch { return new Set(); } };
export function decideix(d: Decisio, si = true): void {
  const s = decisions(); if (si) s.add(d); else s.delete(d);
  try { escriu(CLAU_DECISIONS, JSON.stringify([...s])); } catch { /* res */ }
}
export function decidit(d: Decisio): boolean { return decisions().has(d); }

/**
 * El temps de cada tros, de totes les parts: cada part desa els seus trams en acabar, i la taula surt al final del joc (volta.ts, després dels
 * crèdits), no entre una part i l'altra. Com les decisions, dura fins que es comença de zero, i les proves (?inici) no el toquen.
 */
const CLAU_TEMPS = 'lluna-grisa-temps';
export type PartTemps = 'vall' | 'presa' | 'cisterna' | 'negada' | 'terminal' | 'hangar' | 'vol' | 'epileg';
export function llegeixTemps(): Partial<Record<PartTemps, Record<string, number>>> { try { return JSON.parse(localStorage.getItem(CLAU_TEMPS) ?? '{}') ?? {}; } catch { return {}; } }
export function desaTemps(p: PartTemps, trams: Record<string, number>): void {
  const t = llegeixTemps(); if (!t[p]) statsFeta(p); t[p] = { ...trams }; try { escriu(CLAU_TEMPS, JSON.stringify(t)); } catch { /* res */ }
}

/** Els recordatoris ja dits (recordatori.ts): cada frase, un sol cop per partida. */
const CLAU_RECORDATS = 'lluna-grisa-recordats';
export function recordats(): Set<string> { try { return new Set(JSON.parse(localStorage.getItem(CLAU_RECORDATS) ?? '[]')); } catch { return new Set(); } }
export function marcaRecordat(id: string): void { const s = recordats(); s.add(id); try { escriu(CLAU_RECORDATS, JSON.stringify([...s])); } catch { /* res */ } }

/** El joc es deia Tèbia fins al 2026-12-21: les partides desades amb els noms vells passen als nous. */
try {
  for (const [vella, nova] of [['tebia-gris', CLAU], ['tebia-presa', CLAU_PRESA], ['tebia-zona', CLAU_ZONA], ['tebia-musica', CLAU_MUSICA]]) {
    const v = localStorage.getItem(vella); if (v !== null && localStorage.getItem(nova) === null) localStorage.setItem(nova, v); localStorage.removeItem(vella);
  }
} catch { /* sense localStorage: res a migrar */ }

type V3 = [number, number, number];
export interface Partida {
  v: number;
  fase: string; sobre: string[]; vist: string[]; radio: boolean;
  pas: boolean; aixeta: boolean; pressio: number;
  trams: Record<string, number>; t: number; tTram: number; converses: number; provaSegona: boolean; ambCasc: boolean; fuita: boolean;
  iri: { pos: V3; rumb: number }; bici: { pos: V3; rumb: number };
  /** «La Puntual» (barca.ts): als cavallets, a l'aigua o en sec, i on. Les partides d'abans no en tenen: als cavallets. */
  barca?: { estat: 'cavallets' | 'aigua' | 'sec'; pos: V3; rumb: number };
  /** La moto de la Kessel (1844), si hi és: on s'ha quedat. */
  moto?: { pos: V3; rumb: number };
  escola: { aigua: number; alCarrer: number; alsHorts: number; roda: boolean; comporta: { carrer: boolean; horts: boolean }; oberta: boolean; goma: boolean };
  antena: { entra: boolean; purga: boolean; pressio: number; corrent: boolean; voltes: number };
  desguas: { omple: boolean; igual: number; obert: boolean; baixat: number };
  /** Acte 4: fins on ha pujat la riuada. */
  riuada?: number;
  /** La part 3, la vall negada (negada.ts). */
  p3?: import('./negada').FotoP3;
}

export function llegeix(): Partida | null {
  try { const p = JSON.parse(localStorage.getItem(CLAU) ?? 'null') as Partida | null; return p && p.v === VERSIO ? p : null; } catch { return null; }
}
export function desa(p: Partida): void { try { escriu(CLAU, JSON.stringify(p)); } catch { /* sense lloc: es juga igual */ } }
/** Totes les claus que són la partida (la música i les opcions, no). Una clau nova de la partida s'ha d'apuntar aquí: si no, no es guarda ni s'esborra. */
const CLAUS_PARTIDA = [CLAU, CLAU_PRESA, CLAU_CISTERNA, CLAU_TERMINAL, CLAU_ZONA, CLAU_OMBRA, CLAU_DECISIONS, CLAU_HANGAR, CLAU_VOL, ...Object.values(CLAU_FORA), CLAU_TEMPS, CLAU_RECORDATS];
export function esborra(): void { try { for (const k of CLAUS_PARTIDA) localStorage.removeItem(k); } catch { /* res */ } }
/** La partida sencera, tal com és ara desada (partides.ts); null si no n'hi ha cap de començada. */
export type Copia = Record<string, string>;
export function copia(): Copia | null {
  try {
    const c: Copia = {}; for (const k of CLAUS_PARTIDA) { const v = localStorage.getItem(k); if (v !== null) c[k] = v; }
    return c[CLAU] !== undefined || (c[CLAU_ZONA] ?? 'vall') !== 'vall' ? c : null;
  } catch { return null; }
}
/** Posa una còpia (o res, per començar de zero) en lloc de la partida. Des d'aquí ja no s'hi desa res: cal tornar a carregar la pàgina. */
export function restaura(c: Copia | null): void {
  congelat = true; const abans = copia(); esborra(); if (!c) return;
  try { for (const k of CLAUS_PARTIDA) if (c[k] !== undefined) localStorage.setItem(k, c[k]); }
  catch (e) { esborra(); for (const [k, v] of Object.entries(abans ?? {})) localStorage.setItem(k, v); congelat = false; throw e; }
}
export const VERSIO_PARTIDA = VERSIO;

// ---- La presa ----
/** L'estat de presa/main.ts (`e`), els comentaris ja dits i on és l'Iri. */
export interface PartidaPresa { v: number; e: Record<string, unknown>; fet: string[]; iri: { pos: V3; rumb: number } }
export function llegeixPresa(): PartidaPresa | null {
  try { const p = JSON.parse(localStorage.getItem(CLAU_PRESA) ?? 'null') as PartidaPresa | null; return p && p.v === VERSIO ? p : null; } catch { return null; }
}
export function desaPresa(p: PartidaPresa): void { try { escriu(CLAU_PRESA, JSON.stringify(p)); } catch { /* res */ } }
export function esborraPresa(): void { try { localStorage.removeItem(CLAU_PRESA); } catch { /* res */ } }

// ---- La cisterna (la part 2, la de la Vet): com la presa ----
export function llegeixCisterna(): PartidaPresa | null {
  try { const p = JSON.parse(localStorage.getItem(CLAU_CISTERNA) ?? 'null') as PartidaPresa | null; return p && p.v === VERSIO ? p : null; } catch { return null; }
}
export function desaCisterna(p: PartidaPresa): void { try { escriu(CLAU_CISTERNA, JSON.stringify(p)); } catch { /* res */ } }
export function esborraCisterna(): void { try { localStorage.removeItem(CLAU_CISTERNA); } catch { /* res */ } }

// ---- La terminal (la part 4, la de la Vet): com la cisterna ----
export function llegeixTerminal(): PartidaPresa | null {
  try { const p = JSON.parse(localStorage.getItem(CLAU_TERMINAL) ?? 'null') as PartidaPresa | null; return p && p.v === VERSIO ? p : null; } catch { return null; }
}
export function desaTerminal(p: PartidaPresa): void { try { escriu(CLAU_TERMINAL, JSON.stringify(p)); } catch { /* res */ } }
export function esborraTerminal(): void { try { localStorage.removeItem(CLAU_TERMINAL); } catch { /* res */ } }

// ---- Per fora: Nimbus (la part 2, el vol amb el vestit) i Cabal (la part 4, el camp de dipòsits), entre sala i sala ----
/** Una sortida, fins que se'n torna. La cisterna o la terminal, abans d'obrir la porta, hi deixen la fase i es desen elles mateixes ja al lloc on tornaran a entrar. */
export type Fora = 'nimbus' | 'cabal' | 'barri';
export interface PartidaFora { v: number; e: Record<string, unknown>; fet: string[]; tancats?: Record<string, boolean>; on?: { pos: V3; rumb: number } }
export function llegeixFora(z: Fora): PartidaFora | null {
  try { const p = JSON.parse(localStorage.getItem(CLAU_FORA[z]) ?? 'null') as PartidaFora | null; return p && p.v === VERSIO ? p : null; } catch { return null; }
}
export function desaFora(z: Fora, p: PartidaFora): void { try { escriu(CLAU_FORA[z], JSON.stringify(p)); } catch { /* res */ } }

// ---- L'hangar (la part 5, actes 1–3 i el paper): com la terminal, però amb les dues ----
export interface PartidaHangar { v: number; e: Record<string, unknown>; fet: string[]; vet: { pos: V3; rumb: number }; iri: { pos: V3; rumb: number } }
export function llegeixHangar(): PartidaHangar | null {
  try { const p = JSON.parse(localStorage.getItem(CLAU_HANGAR) ?? 'null') as PartidaHangar | null; return p && p.v === VERSIO ? p : null; } catch { return null; }
}
export function desaHangar(p: PartidaHangar): void { try { escriu(CLAU_HANGAR, JSON.stringify(p)); } catch { /* res */ } }
export function esborraHangar(): void { try { localStorage.removeItem(CLAU_HANGAR); } catch { /* res */ } }

// ---- El vol (volta.ts): només el tros d'on es torna a començar ('' des del congost, 'porta' amb la barca penjada, 'amaga' amb la Guarda 2 que les busca, 'raig' amb la barca deixada) ----
export function llegeixVol(): string { try { return localStorage.getItem(CLAU_VOL) ?? ''; } catch { return ''; } }
export function desaVol(tros: string): void { try { escriu(CLAU_VOL, tros); } catch { /* res */ } }

// ---- On és ----
/** 'nimbus', 'cabal' i 'barri': la cisterna i la terminal, però per fora (nimbus/main.ts, cabal/main.ts, barri/main.ts). 'vol' i 'epileg': la part 5 després de l'hangar (el vol es juga a la vall, main.ts amb volta.ts; l'epíleg, epileg/main.ts). */
export type ZonaJoc = 'vall' | 'presa' | 'cisterna' | 'nimbus' | 'terminal' | 'cabal' | 'barri' | 'hangar' | 'vol' | 'epileg';
const ZONES: ZonaJoc[] = ['presa', 'cisterna', 'nimbus', 'terminal', 'cabal', 'barri', 'hangar', 'vol', 'epileg'];
export function zonaDesada(): ZonaJoc { try { const z = localStorage.getItem(CLAU_ZONA) as ZonaJoc; return ZONES.includes(z) ? z : 'vall'; } catch { return 'vall'; } }
export function posaZona(z: ZonaJoc): void { try { escriu(CLAU_ZONA, z); } catch { /* res */ } }
