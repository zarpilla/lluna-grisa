/**
 * El menú de pausa: Esc o P. Atura el joc (temps.ts), deixa triar el volum, la sensibilitat del ratolí i la pantalla completa (opcions.ts) i ensenya
 * els controls d'on és ara la jugadora. joc.ts l'engega abans de carregar la part, perquè senti les tecles primer: amb el menú obert, cap no arriba al joc.
 *
 * L'Esc fa coses diferents segons com es juga:
 *   amb el ratolí capturat (la vall)   el navegador l'allibera i la tecla no arriba: el menú s'obre en perdre'l
 *   a pantalla completa                on es pot (Chrome), es demana la tecla (keyboard.lock) i es continua a pantalla completa; si no, en surt i s'obre
 *   amb una pista a la vista           tanca la pista, com sempre
 */
import { T } from './veus';
import { commutaMusica, opcions, posa, segueix } from './opcions';
import { atura, enPausa, repren } from './temps';
import { esPotGuardar, obrePartides } from './partides';

type Controls = keyof typeof T.pausa.controls;
let controls: () => Controls = () => 'sales', alliberat = false, sortint = false, menu: HTMLElement;
const Q = new URLSearchParams(location.search), id = (i: string) => document.getElementById(i);

/** Quins controls s'han d'ensenyar (ho diu la vall: a peu, en bici, amb la barca, la nit negada o el vol). */
export function posaControls(f: () => Controls): void { controls = f; }
/** Un botó més al menú, per saltar-se l'escena d'ara (el pròleg): tanca el menú, sense tornar a demanar el ratolí, i ho fa. */
export function posaSalta(text: string, fes: () => void): void {
  if (!menu) return; const b = document.createElement('button'); b.type = 'button'; b.className = 'secundari salta'; b.textContent = text; menu.querySelector('button')!.after(b);
  b.addEventListener('click', () => { if (!enPausa()) return; menu.classList.remove('hi'); b.blur(); repren(); fes(); });
}
/** El joc deixa anar el ratolí perquè s'ha acabat la part: no és cap pausa. */
export function alliberaRatoli(): void { alliberat = true; document.exitPointerLock?.(); }

/** (1692) Una sala de càmera lliure vol el ratolí: si el navegador encara no el dona (cal un gest), el rètol demana un clic. */
export function demanaRatoli(): void { if (id('clicaRatoli')) void capturaRatoli(); }
export function deixaRatoli(): void { id('clicaRatoli')?.classList.remove('hi'); }

/** Amb la càmera fixa, el ratolí només gira una mica la vista (mirada.ts): si el navegador no el dona, no cal cap rètol. */
const es3D = () => controls() !== 'sales' && controls() !== 'terminal';
const potser = () => !enPausa() && !alliberat && !sortint && !id('portada') && !id('avis-grafica') && !id('fi')?.classList.contains('hi');
const ambPista = () => !!id('pista')?.classList.contains('hi');

function obre(): void {
  if (!potser()) return;
  atura(); dispatchEvent(new Event('blur'));      // (les tecles que es premien, deixades anar)
  id('clicaRatoli')!.classList.remove('hi'); if (document.pointerLockElement) document.exitPointerLock();
  const P = T.pausa; menu.querySelector('.controls')!.innerHTML = `<caption>${P.titolControls}</caption>` + P.controls[controls()].map(([k, d]) => `<tr><th>${k.split(' ').map((x) => `<kbd>${x}</kbd>`).join('')}</th><td>${d}</td></tr>`).join('');
  menu.classList.add('hi'); menu.querySelector<HTMLButtonElement>('button')!.focus();
}
function tanca(): void {
  if (!enPausa()) return; menu.classList.remove('hi'); (document.activeElement as HTMLElement | null)?.blur(); repren();
  void capturaRatoli(es3D());
}
/** El navegador no el dona si fa poc que s'ha deixat anar amb l'Esc, o si no hi ha hagut cap clic: llavors es demana un clic al joc. */
async function capturaRatoli(avisa = true): Promise<void> {
  const canvas = document.querySelector('canvas'); if (!canvas) return;
  try { await canvas.requestPointerLock(); } catch { /* ho diu el rètol */ }
  if (avisa && !document.pointerLockElement && !enPausa()) id('clicaRatoli')!.classList.add('hi');
}

async function pantalla(si: boolean): Promise<void> {
  try {
    if (si && !document.fullscreenElement) { await document.documentElement.requestFullscreen(); await (navigator as any).keyboard?.lock?.(['Escape']); }
    else if (!si && document.fullscreenElement) await document.exitFullscreen();
  } catch { /* el navegador no vol: la casella torna on era */ }
  menu.querySelector<HTMLInputElement>('[name=sencera]')!.checked = !!document.fullscreenElement;
}

export function engegaPausa(): void {
  if (Q.has('bot') || Q.has('auto')) return;
  const P = T.pausa, tira = (nom: 'so' | 'musica' | 'ratoli', min: number, max: number) => `<label class="${nom}"><span>${P[nom]}</span><input type="range" name="${nom}" min="${min}" max="${max}" step="5"><output></output></label>`;
  menu = document.createElement('div'); menu.id = 'pausa'; menu.setAttribute('role', 'dialog'); menu.setAttribute('aria-modal', 'true'); menu.setAttribute('aria-label', P.titol);
  menu.innerHTML = `<div><h2>${P.titol}</h2><button type="button">${P.continua}</button>${esPotGuardar ? `<button type="button" class="secundari partides">${T.partides.guarda} · ${T.partides.carrega}</button>` : ''}<div class="cos"><div class="opcions">${tira('so', 0, 100)}${tira('musica', 0, 100)}${tira('ratoli', 20, 300)}
    <label class="sencera"><input type="checkbox" name="sencera"><span>${P.sencera}</span></label><p>${P.desat}</p></div><table class="controls"></table></div></div>`;
  const clica = document.createElement('div'); clica.id = 'clicaRatoli'; clica.className = 'hud'; clica.textContent = P.clica; const musica = document.createElement('div'); musica.id = 'avisMusica'; musica.setAttribute('role', 'status'); let musicaT = 0; document.body.append(menu, clica, musica);

  menu.querySelector('button')!.addEventListener('click', tanca); menu.querySelector('.partides')?.addEventListener('click', () => obrePartides(true));
  for (const i of menu.querySelectorAll<HTMLInputElement>('input[type=range]')) {
    const nom = i.name as 'so' | 'musica' | 'ratoli'; i.addEventListener('input', () => posa({ [nom]: Number(i.value) / 100 }));
    segueix(() => { const v = Math.round(opcions[nom] * 100); if (Number(i.value) !== v) i.value = String(v); (i.nextElementSibling as HTMLOutputElement).value = `${v} %`; });
  }
  const casella = menu.querySelector<HTMLInputElement>('[name=sencera]')!; if (!document.fullscreenEnabled) casella.parentElement!.hidden = true;
  casella.addEventListener('change', () => { posa({ sencera: casella.checked }); void pantalla(casella.checked); });

  window.addEventListener('keydown', (e: KeyboardEvent) => {
    const surt = e.code === 'Escape' || e.code === 'KeyP';
    if (enPausa()) { e.stopImmediatePropagation(); if (surt && !e.repeat) { e.preventDefault(); tanca(); } return; }
    if (e.repeat || !potser()) return;
    if (e.code === 'KeyM') { commutaMusica(); clearTimeout(musicaT); musicaT = window.setTimeout(() => musica.classList.remove('hi'), 1800); musica.textContent = opcions.musica ? P.musicaPosada : P.musicaTreta; musica.classList.add('hi'); }
    if (surt && !(e.code === 'Escape' && ambPista())) { e.preventDefault(); e.stopImmediatePropagation(); obre(); }
  }, true);
  document.addEventListener('pointerlockchange', () => { if (document.pointerLockElement) clica.classList.remove('hi'); else if (!ambPista()) obre(); else if (!es3D() || controls() === 'hangar') dispatchEvent(new KeyboardEvent('keydown', { code: 'Escape' })); });      // (capturat, l'Esc no arriba al joc: la pista es tanca des d'aquí; la vall ja ho fa ella)
  // la pantalla completa es perd a cada part (la pàgina es torna a carregar): si es va triar, torna amb el primer clic o la primera tecla
  addEventListener('beforeunload', () => { sortint = true; }); addEventListener('pagehide', () => { sortint = true; });
  document.addEventListener('fullscreenchange', () => { const si = !!document.fullscreenElement; casella.checked = si; if (!si && !sortint) { posa({ sencera: false }); if (!ambPista()) obre(); } });
  if (opcions.sencera) { const torna = (e: Event) => { if ((e as KeyboardEvent).code === 'Escape') return; for (const n of ['mousedown', 'keydown']) removeEventListener(n, torna, true); if (opcions.sencera) void pantalla(true); }; for (const n of ['mousedown', 'keydown']) addEventListener(n, torna, true); }
}
