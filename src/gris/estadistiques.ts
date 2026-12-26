/**
 * Estadístiques anònimes per al panell de Mala Herba Soft (1652): quantes partides es comencen o es continuen, a quines parts i a quins trams de cada
 * part s'arriba (per veure on s'encalla la gent), quantes s'acaben i quanta estona es juga. El panell només suma comptadors per dia; no hi ha cap
 * identificador. La mateixa regla que Cota 90 i l'Orbital (resclosa/src/estadistiques.ts), Vesper i les aventures.
 *
 * No s'envia res des d'un robot, ni des de localhost, ni amb els paràmetres de prova. Si el navegador demana no ser seguit (Global Privacy Control o
 * Do Not Track), només s'avisa que es comença o es continua una partida. Ho diu l'avís legal (malaherbasoft/app/pages/avis-legal.vue): si canvia una
 * cosa, ha de canviar l'altra.
 *
 * Al panell, les parts són missions i els trams, les seves fases: 0 és començar la part; n, haver acabat el tram n (per ordre). Els noms són a
 * panell/src/games.ts, en el mateix ordre: si canvien els trams d'aquí, també allà.
 */
import type { PartTemps } from './desa';

/** Adreça completa: el joc pot ser a malaherbasoft.cat o a itch.io. */
const ENDPOINT = 'https://malaherbasoft.cat/api/e', JOC = 'lluna-grisa';
/** Sense cap tecla, clic ni moviment durant aquesta estona, el temps deixa de comptar. */
const INACTIU_MS = 2 * 60_000;
/** Els trams de cada part, per ordre, sense l'últim: acabar-lo és acabar la part. Els de la presa són les sales on s'arriba. */
const TRAMS: Partial<Record<PartTemps, string[]>> = {
  vall: ['nau', 'cami', 'casa', 'tornada', 'final', 'antena', 'escola', 'tapar', 'desguas'],
  presa: ['bombes', 'gabia', 'comptadors', 'menjador', 'oficines', 'caseta'],
  cisterna: ['cantimplora', 'manega', 'nimbus'],
  negada: ['nit', 'barca', 'guarda'],
  terminal: ['taller', 'escolta', 'revisio'],
  hangar: ['buidar', 'cursa'],
};
const PARTS: string[] = ['vall', 'presa', 'cisterna', 'negada', 'terminal', 'hangar', 'vol', 'epileg'];
const PROVES = ['inici', 'bot', 'auto', 'nou', 'vestit', 'cabalfora', 'barri', 'vol', 'presa', 'cisterna', 'terminal', 'hangar', 'tros', 'dbg', 'proleg'];

// (els tests dels textos i les eines carreguen parts del joc amb node: sense navegador, res)
const navegador = (typeof navigator === 'undefined' ? {} : navigator) as Navigator & { globalPrivacyControl?: boolean };
const lloc = typeof location === 'undefined' ? { hostname: 'localhost', search: '' } : location;
const desactivat = !!(import.meta as any).env?.DEV || /^(localhost|127\.0\.0\.1|\[::1\])$/.test(lloc.hostname) || navegador.webdriver === true
  || /bot\b|crawl|spider|slurp|headless|lighthouse/i.test(navegador.userAgent ?? '') || PROVES.some((p) => new URLSearchParams(lloc.search).has(p));
const nomesPartida = navegador.globalPrivacyControl === true || navegador.doNotTrack === '1';
const origen = /(^|\.)itch\.(zone|io)$/.test(lloc.hostname) ? 'itch' : /(^|\.)malaherbasoft\.cat$/.test(lloc.hostname) ? 'web' : 'altres';

function envia(ev: 'nova' | 'continua' | 'missio' | 'fase' | 'final' | 'temps', v: string | number = ''): void {
  if (desactivat || (nomesPartida && ev !== 'nova' && ev !== 'continua')) return;
  const cos = JSON.stringify({ joc: JOC, ev, v: String(v), o: origen });
  // sendBeacon arriba encara que es canviï de pàgina (cada part la torna a carregar) o es tanqui la pestanya
  if (navegador.sendBeacon?.(ENDPOINT, new Blob([cos], { type: 'text/plain' }))) return;
  fetch(ENDPOINT, { method: 'POST', body: cos, keepalive: true, mode: 'no-cors' }).catch(() => {});
}

// --- Temps de joc: amb la pestanya visible i alguna acció recent; s'envia en amagar-la, canviar de part o tancar-la ---
let acumulat = 0, desDe: number | null = null, darrera = 0;
function talla(ara = Date.now()): void {
  if (desDe === null) return;
  acumulat += Math.max(0, Math.min(ara, darrera + INACTIU_MS) - desDe);
  desDe = ara - darrera < INACTIU_MS ? ara : null;
}
function buidaTemps(): void {
  talla(); if (document.visibilityState !== 'visible') desDe = null;
  const segons = Math.round(acumulat / 1000); acumulat = 0; if (segons >= 5) envia('temps', segons);
}
function accio(): void { const ara = Date.now(); talla(ara); darrera = ara; if (desDe === null && document.visibilityState === 'visible') desDe = ara; }

/**
 * Ho crida joc.ts en carregar la pàgina. Compta quan la portada ja fa uns segons que ha marxat: si la gràfica falla als primers fotogrames, la pàgina
 * es torna a carregar sola (motor.ts) i si no comptaria dos cops. `part`: ve d'una altra part, i és la mateixa sessió.
 */
export function engegaEstadistiques(nova: boolean, part: string | undefined): void {
  const portada = document.getElementById('portada'); if (desactivat || !portada) return;
  const engega = () => {
    if (!part) envia(nova ? 'nova' : 'continua');
    if (nomesPartida) return;
    if (part ? PARTS.includes(part) : nova) envia('fase', `${part ?? 'vall'}:0`);
    accio(); for (const n of ['pointerdown', 'pointermove', 'keydown']) addEventListener(n, accio, { passive: true, capture: true });
    document.addEventListener('visibilitychange', () => (document.visibilityState === 'hidden' ? buidaTemps() : accio())); addEventListener('pagehide', buidaTemps);
  };
  const mira = new MutationObserver(() => { if (!portada.isConnected) { mira.disconnect(); setTimeout(engega, 5000); } }); mira.observe(document.body, { childList: true });
}
/** S'ha acabat un tram (o, a la presa, s'ha arribat a una sala). Qui ho crida s'encarrega que sigui un cop per partida. */
export function statsTram(part: PartTemps, tram: string): void { const n = TRAMS[part]?.indexOf(tram) ?? -1; if (n >= 0) envia('fase', `${part}:${n + 1}`); }
/** S'ha acabat una part (desa.ts, desaTemps); amb l'epíleg, el joc. */
export function statsFeta(part: PartTemps): void { envia('missio', part); if (part === 'epileg') envia('final', 'cantimplora'); }
