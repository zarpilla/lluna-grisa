/**
 * El detall que s'adapta a la gràfica (1724): el grau d'ara, que tria Resolucio (gris/quadre.ts) mesurant els fotogrames, i el que en depèn i es pot canviar
 * sense tornar a compilar res: cada quant es refan les ombres, quants brins d'herba hi ha i a quina distància s'afina el terreny.
 * El grau es recorda al navegador: cada part (la pàgina es torna a carregar) i cada partida comencen on s'havien quedat, i no anant malament.
 */
const CLAU = 'lluna-grisa-detall', hiEs = typeof localStorage !== 'undefined';
const demanat = typeof location === 'undefined' ? null : new URLSearchParams(location.search).get('detall');
/** ?detall=0..5 el deixa fix, per provar. */
export const FIX = demanat === null ? null : Math.max(0, Math.min(5, Number(demanat) || 0));
export const DESAT = FIX ?? (() => { try { return Math.max(0, Math.min(5, Number(hiEs && localStorage.getItem(CLAU)) || 0)); } catch { return 0; } })();
export function recorda(grau: number): void { if (FIX === null) try { localStorage.setItem(CLAU, String(grau)); } catch { /* res */ } }

/** `ombres` i `herba`: 0 sencer, 1 menys, 2 el mínim. */
export const detall = { ombres: 0, herba: 0, terreny: 0 };
/** El soroll dels materials del terreny es compila en carregar: si aquest ordinador ja anava just, surt d'una textura (soroll-pantalla.ts). */
export const SOROLL_LLEUGER = DESAT >= 3;
/** I els atles grossos es carreguen a la meitat (gris/textures.ts). */
export const TEXTURES_LLEUGERES = DESAT >= 3;
