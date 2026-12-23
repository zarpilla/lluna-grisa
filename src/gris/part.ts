/**
 * (1526, 1535) En passar d'una part a la següent amb el botó del cartell del final, la pàgina es torna a carregar i cal un clic (so i ratolí).
 * En lloc de la portada del joc, un cartell negre amb el títol de la part que ve: el botó ho apunta aquí i joc.ts ho llegeix en carregar.
 */
import { T } from './veus';

const CLAU = 'lluna-grisa-part';
export type Part = keyof typeof T.ui.parts;

/** L'apunta el botó «Continua» abans de canviar de pàgina. */
export function partSeguent(p: Part): void { try { sessionStorage.setItem(CLAU, p); } catch { /* res */ } }

/** Si s'hi arriba des d'una altra part, la portada passa a ser el títol d'aquesta. Ho crida joc.ts, abans de carregar la part. */
export function posaTitolPart(): void {
  let p: string | null = null; try { p = sessionStorage.getItem(CLAU); sessionStorage.removeItem(CLAU); } catch { /* res */ }
  if (!p || !(p in T.ui.parts)) return;
  document.documentElement.dataset.part = p;      // (1551) les parts ho miren: sense «Partida nova», i de la presa a la vall, sense clic
  const [titol, sub] = T.ui.parts[p as Part], portada = document.getElementById('portada'); if (!portada) return;
  portada.classList.add('part'); portada.querySelector('.titol')!.innerHTML = `<h1>${titol}</h1><p>${sub}</p>`;
}
