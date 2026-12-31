/**
 * (1526, 1535) En passar d'una part a la següent, la pàgina es torna a carregar i cal un clic (so i ratolí).
 * En lloc de la portada del joc, un cartell negre amb el lloc i qui hi juga («La Cantimplora · Vet»), sense números: qui passa de part ho apunta
 * aquí i joc.ts ho llegeix en carregar. Des del 2026-12-24 el pas és sol (passaA): sense cartell de «Fi de la … part» ni taula de temps entre
 * parts; els temps es desen (desa.ts, desaTemps) i la taula sencera surt al final del joc (taulaTemps, a volta.ts).
 */
import { T } from './veus';
import { alliberaRatoli } from './pausa';
import { llegeixTemps, type PartTemps } from './desa';

const CLAU = 'lluna-grisa-part';
export type Part = keyof typeof T.ui.parts;

/** L'apunta qui canvia de part abans de canviar de pàgina. */
export function partSeguent(p: Part): void { try { sessionStorage.setItem(CLAU, p); } catch { /* res */ } }

/** Els textos fixos d'index.html (la llengua, el títol, la portada i la ràdio), també de text/ca.json. */
export function posaTextos(): void {
  const [titol, sub] = T.ui.parts.inici; document.documentElement.lang = T.llengua; document.title = titol;
  const p = document.querySelector('#portada .titol'), r = document.getElementById('radio'); if (p) p.innerHTML = `<h1>${titol}</h1><p>${sub}</p>`; if (r) r.textContent = T.noms.vet;
}

/** Si s'hi arriba des d'una altra part, la portada passa a ser el títol d'aquesta. Ho crida joc.ts, abans de carregar la part. */
export function posaTitolPart(): void {
  let p: string | null = null; try { p = sessionStorage.getItem(CLAU); sessionStorage.removeItem(CLAU); } catch { /* res */ }
  // (index.html ja l'havia posada en negre: si no, es veia un instant la imatge de la portada, abans que arribés aquest codi)
  document.documentElement.classList.remove('deunapart');
  if (!p || !(p in T.ui.parts)) return;
  document.documentElement.dataset.part = p;      // (1551) les parts ho miren: sense «Partida nova», i de la presa a la vall, sense clic
  const [titol, sub] = T.ui.parts[p as Part], portada = document.getElementById('portada'); if (!portada) return;
  portada.classList.add('part'); portada.querySelector('.titol')!.innerHTML = `<h1>${titol}</h1><p>${sub}</p>`;
}

/** Les parts que entren soles, sense clic (la presa, l'epíleg): el títol es queda a la vista com a mínim fins als `ms` de la pàgina. */
export async function esperaTitol(ms = 3200): Promise<void> {
  const p = document.documentElement.dataset.part; if (!p || !(p in T.ui.parts) || !T.ui.parts[p as Part][0]) return;
  const falta = ms - performance.now(); if (falta > 0) await new Promise((r) => setTimeout(r, falta));
}

/**
 * Tot canvi de part passa per aquí. Amb `replace`, i no `assign` (1725): si no, el navegador es guarda la pàgina que es deixa, sencera, per si es torna
 * enrere, i en tornar a la vall n'hi havia dues alhora (gairebé 1 GB de més). «Enrere» surt del joc, en lloc de tornar a carregar la mateixa part.
 */
export function vesA(url: string): void { location.replace(url); }

/** El pas a la part següent, sense clic ni cartell: el títol d'aquella part (si en té) surt a la portada de la pàgina nova. */
export function passaA(p: Part, url: string): void { partSeguent(p); alliberaRatoli(); vesA(url); }

/**
 * Les parts per fora (Cabal i Nimbus) es porten amb el ratolí. Si s'hi ve d'una sala, entren soles i, fins que no s'hi clica, el rètol del menú de pausa
 * demana el clic; si s'obre el joc allà, a la portada, com sempre. `engega`: el so, que també vol un gest.
 */
export async function entraFora(canvas: HTMLCanvasElement, engega: () => void): Promise<void> {
  const estat = document.getElementById('estat')!, captura = () => void canvas.requestPointerLock()?.catch?.(() => {}); engega();
  if (document.documentElement.dataset.part) { estat.textContent = ''; addEventListener('pointerdown', engega, { once: true }); addEventListener('keydown', engega, { once: true }); await esperaTitol(); document.getElementById('clicaRatoli')?.classList.add('hi'); return; }
  estat.textContent = T.ui.clica; await new Promise<void>((r) => addEventListener('pointerdown', () => { engega(); captura(); r(); }, { once: true }));
}
/** Els paràmetres de les proves que es conserven en passar de pàgina (amb ?inici no hi ha partida que ho recordi). */
export const segueixProva = (q: string): string => { const Q = new URLSearchParams(location.search), n = new URLSearchParams(q); for (const k of ['gris', 'sensemusica', 'veus', 'bot']) if (Q.has(k)) n.set(k, Q.get(k)!); return `${location.pathname}?${n}`; };

/** La taula del final: tots els trams de totes les parts que s'han jugat, per parts (la presa, dins de la vall, abans de fugir). */
export function taulaTemps(): string {
  const t = llegeixTemps(), mmss = (s: number) => { const h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60, ss = String(Math.floor(s % 60)).padStart(2, '0'); return h ? `${h}:${String(m).padStart(2, '0')}:${ss}` : `${m}:${ss}`; }, TT = T.ui.temps;
  const noms: Record<Exclude<PartTemps, 'presa'>, Record<string, string>> = { vall: T.ui.trams, cisterna: T.ui.tramsCisterna, negada: T.ui.tramsNegada, terminal: T.ui.tramsTerminal, hangar: T.ui.tramsHangar, vol: { vol: TT.vol }, epileg: { epileg: TT.epileg } };      // (1621) també l'epíleg
  let total = 0; const blocs: string[] = [];
  for (const p of Object.keys(noms) as (keyof typeof noms)[]) {
    const trams = t[p] ?? {}; let files = Object.keys(noms[p]).filter((k) => trams[k] !== undefined).map((k) => [noms[p][k], trams[k]] as [string, number]);
    if (p === 'vall' && t.presa?.presa !== undefined) { const i = files.findIndex(([n]) => n === T.ui.trams.acte4); files.splice(i < 0 ? files.length : i, 0, [TT.presa, t.presa.presa]); }
    if (!files.length) continue;
    const sub = files.reduce((a, [, s]) => a + s, 0); total += sub; files = files.filter(([, s]) => s >= 0);
    blocs.push(`<table><tr><th>${TT.parts[p]}</th><th>${mmss(sub)}</th></tr>${files.map(([n, s]) => `<tr><td>${n}</td><td>${mmss(s)}</td></tr>`).join('')}</table>`);
  }
  if (!blocs.length) return '';
  return `<p>${TT.titol}</p><div class="temps">${blocs.join('')}</div><table class="total"><tr><th>${T.ui.total}</th><th>${mmss(total)}</th></tr></table>`;
}
