/**
 * L'autosave: el joc es desa sol cada parell de segons, i un F5 torna allà on era. Només es desa quan no passa res (cap conversa, escena,
 * escala ni bicicleta): si es recarrega a mitges d'una cosa, es torna just abans i es pot tornar a fer. El joc no té atzucacs, i amb això n'hi ha prou.
 * De moment només la vall (gris.html): dins de la presa (presa.html, caixes grises), un F5 torna a l'entrada.
 * Amb ?inici= o ?bot no es llegeix ni es desa (són proves); ?nou l'esborra i comença de zero, i a la pantalla de començar, la tecla N també.
 */
const CLAU = 'tebia-gris', VERSIO = 1;

type V3 = [number, number, number];
export interface Partida {
  v: number;
  fase: string; sobre: string[]; vist: string[]; radio: boolean;
  pas: boolean; aixeta: boolean; pressio: number;
  trams: Record<string, number>; t: number; tTram: number; converses: number; provaSegona: boolean; ambCasc: boolean; fuita: boolean;
  iri: { pos: V3; rumb: number }; bici: { pos: V3; rumb: number };
  escola: { aigua: number; alCarrer: number; alsHorts: number; roda: boolean; comporta: { carrer: boolean; horts: boolean }; oberta: boolean; goma: boolean };
  antena: { entra: boolean; purga: boolean; pressio: number; corrent: boolean; voltes: number };
  desguas: { omple: boolean; igual: number; obert: boolean; baixat: number };
}

export function llegeix(): Partida | null {
  try { const p = JSON.parse(localStorage.getItem(CLAU) ?? 'null') as Partida | null; return p && p.v === VERSIO ? p : null; } catch { return null; }
}
export function desa(p: Partida): void { try { localStorage.setItem(CLAU, JSON.stringify(p)); } catch { /* sense lloc: es juga igual */ } }
export function esborra(): void { try { localStorage.removeItem(CLAU); } catch { /* res */ } }
export const VERSIO_PARTIDA = VERSIO;
