/**
 * Les partides guardades amb nom (1651): còpies senceres de l'autosave (desa.ts, copia/restaura), per tornar enrere o començar de nou sense perdre
 * res. La llista s'obre des del menú de pausa (on també es pot guardar) i des de la portada. Es guarda l'últim punt que ha desat l'autosave: enmig
 * d'una conversa o d'una escena, el d'abans.
 *
 * En carregar-ne una o començar de nou, la partida que hi havia es guarda sola («Abans de carregar»): se'n queden les últimes COPIES, a part de les
 * MAXIM del jugador. Canviar el nom d'una d'aquestes la fa del jugador, i ja no caduca. Amb els paràmetres de prova no hi ha partida ni llista.
 */
import { copia, restaura, type Copia } from './desa';
import { T } from './veus';
import { vesA as vesAdreca } from './part';

const CLAU = 'lluna-grisa-partides', MAXIM = 20, COPIES = 3, LLARG = 60;
interface Guardada { id: string; nom: string; lloc: string; quan: number; sola?: boolean; dades: Copia }

const Q = new URLSearchParams(location.search);
export const esPotGuardar = !['inici', 'bot', 'auto', 'vestit', 'cabalfora', 'barri', 'vol'].some((k) => Q.has(k));

function llista(): Guardada[] { try { const l = JSON.parse(localStorage.getItem(CLAU) ?? '[]'); return Array.isArray(l) ? l : []; } catch { return []; } }
/** Cert si hi ha cabut. */
function escriuLlista(l: Guardada[]): boolean { try { localStorage.setItem(CLAU, JSON.stringify(l)); return true; } catch { return false; } }

/** On és la partida, amb els títols que el joc ja ensenya (els de les parts i els dels actes de la vall). */
function llocDe(c: Copia): string {
  const P = T.ui.parts, A = T.ui.actes, zona = c['lluna-grisa-zona'] ?? 'vall';
  if (zona !== 'vall') return (P[(zona === 'nimbus' ? 'nimbusFora' : zona) as keyof typeof P] ?? P.vall)[0];
  let fase = ''; try { fase = JSON.parse(c['lluna-grisa-vall'] ?? '{}').fase ?? ''; } catch { /* la vall */ }
  if (fase.startsWith('negada')) return P.negada[0];
  if (fase.startsWith('acte4') || fase === 'salt') return A.fugida[0];
  if (fase === 'acte3' || fase === 'porta') return A.desguas[0];
  if (['acte2', 'antena', 'connecta', 'goma', 'fiActe2'].includes(fase)) return A.antena[0];
  return A.nau[0];
}
const nova = (nom: string, c: Copia, sola = false): Guardada => ({ id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`, nom, lloc: llocDe(c), quan: Date.now(), ...(sola ? { sola } : {}), dades: c });

/** Guarda la partida d'ara abans de deixar-la, si no ho és ja. Fals si no hi cap. */
function guardaSola(motiu: string): boolean {
  const c = copia(); if (!c) return true;
  const l = llista(), igual = JSON.stringify(c); if (l.some((g) => JSON.stringify(g.dades) === igual)) return true;
  let soles = 0; return escriuLlista([nova(`${motiu} · ${llocDe(c)}`, c, true), ...l].filter((g) => !g.sola || ++soles <= COPIES));
}
/** Canvia la partida per una altra (o per cap) i torna a carregar el joc. */
function vesA(c: Copia | null, motiu: string): void {
  try { if (!guardaSola(motiu)) throw new Error(); restaura(c); } catch { obrePartides(false); avisa(T.partides.error); return; }
  try { for (const k of ['lluna-grisa-part', 'lluna-grisa-negada', 'lluna-grisa-de-la-vall', 'lluna-grisa-proleg']) sessionStorage.removeItem(k); } catch { /* res */ }
  const q = new URLSearchParams(); for (const k of ['gris', 'sensemusica', 'veus']) if (Q.has(k)) q.set(k, Q.get(k)!);
  vesAdreca(location.pathname + (q.size ? `?${q}` : ''));
}
export function comencaDeNou(): void { vesA(null, T.partides.abansNova); }

// ---- La llista ----
let caixa: HTMLElement | null = null, jugant = false, tornaA: HTMLElement | null = null;
const avisa = (t: string) => { caixa!.querySelector('.avis')!.textContent = t; };
function boto(text: string, fes: () => void, classe = ''): HTMLButtonElement { const b = document.createElement('button'); b.type = 'button'; b.textContent = text; b.className = classe; b.addEventListener('click', fes); return b; }
/** El primer clic pregunta; el segon ho fa. */
function botoSegur(text: string, fes: () => void): HTMLButtonElement {
  const b = boto(text, () => { if (b.classList.contains('segur')) { fes(); return; } b.classList.add('segur'); b.textContent = T.partides.segur; });
  b.addEventListener('blur', () => { b.classList.remove('segur'); b.textContent = text; }); return b;
}
function formulari(nom: string, text: string, fes: (nom: string) => void): HTMLFormElement {
  const f = document.createElement('form'), i = document.createElement('input'), b = document.createElement('button');
  i.type = 'text'; i.maxLength = LLARG; i.value = nom; i.setAttribute('aria-label', T.partides.nom); i.autocomplete = 'off'; b.textContent = text; b.className = 'fort'; f.append(i, b);
  f.addEventListener('submit', (e) => { e.preventDefault(); fes(i.value.trim() || nom); }); return f;
}
const quan = (t: number) => new Date(t).toLocaleString(T.llengua, { day: 'numeric', month: 'long', hour: 'numeric', minute: '2-digit' });

/** Començar de nou deixa la partida d'ara: es pregunta abans. El «No» queda on hi havia el botó, que un doble clic no ho faci sense voler. */
function pintaPeu(pregunta = false): void {
  const P = T.partides, peu = caixa!.querySelector<HTMLElement>('.peu')!; peu.classList.toggle('pregunta', pregunta);
  if (!pregunta) { peu.replaceChildren(boto(P.tanca, tanca, 'fort tanca'), boto(P.nova, () => pintaPeu(true), 'nova')); return; }
  const p = document.createElement('p'), no = boto(P.noNova, deixaPregunta, 'fort'); p.id = 'segurNova'; p.textContent = P.segurNova; no.setAttribute('aria-describedby', p.id);
  peu.replaceChildren(p, boto(P.siNova, comencaDeNou, 'segur'), no); no.focus();
}
function deixaPregunta(): void { pintaPeu(); caixa!.querySelector<HTMLElement>('.nova')!.focus(); }

function pinta(): void {
  const P = T.partides, l = llista(), ul = caixa!.querySelector('ul')!, guarda = caixa!.querySelector<HTMLElement>('.guarda')!; ul.replaceChildren(); guarda.replaceChildren();
  if (jugant) {
    const c = copia(), lloc = c ? llocDe(c) : T.ui.actes.nau[0]; let nom = lloc; for (let n = 2; l.some((g) => g.nom === nom); n++) nom = `${lloc} ${n}`;
    guarda.append(formulari(nom, P.guarda, (n) => {
      const ara = copia(), t = llista(); if (!ara) { avisa(P.res); return; }
      if (t.filter((g) => !g.sola).length >= MAXIM) { avisa(P.ple.replace('{n}', String(MAXIM))); return; }
      const fet = escriuLlista([nova(n, ara), ...t]); pinta(); avisa(fet ? P.guardada.replace('{nom}', n) : P.error);
    }));
  }
  if (!l.length) { const li = document.createElement('li'); li.textContent = P.buit; ul.append(li); }
  for (const g of l) {
    const li = document.createElement('li'), que = document.createElement('div'), sub = document.createElement('small'), fes = document.createElement('div');
    que.className = 'que'; que.append(g.nom); sub.textContent = `${g.lloc} · ${quan(g.quan)}`; que.append(sub); fes.className = 'fes';
    fes.append(boto(P.carrega, () => vesA(g.dades, P.abansCarregar), 'fort'));
    if (jugant && !g.sola) fes.append(botoSegur(P.sobreescriu, () => {
      const ara = copia(); if (!ara) { avisa(P.res); return; }
      const fet = escriuLlista([{ ...nova(g.nom, ara), id: g.id }, ...llista().filter((x) => x.id !== g.id)]); pinta(); avisa(fet ? P.guardada.replace('{nom}', g.nom) : P.error);
    }));
    fes.append(boto(P.canvia, () => {
      const f = formulari(g.nom, P.desa, (n) => {
        const t = llista(); if (g.sola && t.filter((x) => !x.sola).length >= MAXIM) { avisa(P.ple.replace('{n}', String(MAXIM))); return; }
        const fet = escriuLlista(t.map((x) => { if (x.id !== g.id) return x; const { sola: _, ...r } = x; return { ...r, nom: n }; })); pinta(); avisa(fet ? '' : P.error);
      });
      li.replaceChildren(f); f.querySelector('input')!.select();
    }), botoSegur(P.esborra, () => { escriuLlista(llista().filter((x) => x.id !== g.id)); pinta(); avisa(''); caixa!.querySelector<HTMLElement>('.tanca')!.focus(); }));
    li.append(que, fes); ul.append(li);
  }
}

/** `enJoc`: des de la pausa, on també es pot guardar. */
export function obrePartides(enJoc: boolean): void {
  if (!caixa) return; if (!caixa.classList.contains('hi')) { jugant = enJoc; tornaA = document.activeElement as HTMLElement | null; }
  pinta(); pintaPeu(); avisa(''); caixa.classList.add('hi'); const nom = caixa.querySelector<HTMLInputElement>('.guarda input');
  if (nom) { nom.focus(); nom.select(); } else caixa.querySelector<HTMLElement>('.tanca')!.focus();
}
function tanca(): void { caixa!.classList.remove('hi'); tornaA?.focus(); }

/** Abans d'engegar la pausa (joc.ts): amb la llista oberta, cap tecla ni cap clic no arriba al joc ni al menú. */
export function engegaPartides(): void {
  if (!esPotGuardar) return; const P = T.partides;
  caixa = document.createElement('div'); caixa.id = 'partides'; caixa.setAttribute('role', 'dialog'); caixa.setAttribute('aria-modal', 'true'); caixa.setAttribute('aria-label', P.titol);
  caixa.innerHTML = `<div><h2>${P.titol}</h2><div class="guarda"></div><p class="avis" role="status"></p><ul></ul><p class="nota">${P.copia}</p><div class="peu"></div></div>`;
  pintaPeu(); document.body.append(caixa);
  for (const n of ['pointerdown', 'mousedown', 'click']) caixa.addEventListener(n, (e) => e.stopPropagation());
  window.addEventListener('keydown', (e: KeyboardEvent) => { if (!caixa!.classList.contains('hi')) return; e.stopImmediatePropagation(); if (e.code === 'Escape' && !e.repeat) { e.preventDefault(); if (caixa!.querySelector('.peu.pregunta')) deixaPregunta(); else tanca(); } }, true);

  // a la portada; passant d'una part a l'altra no n'hi ha (part.ts)
  const portada = document.getElementById('portada'); if (!portada || document.documentElement.dataset.part || !llista().length && !copia()) return;
  const b = boto(P.titol, () => obrePartides(false)); b.id = 'obrePartides'; b.addEventListener('pointerdown', (e) => e.stopPropagation()); portada.append(b);
}
