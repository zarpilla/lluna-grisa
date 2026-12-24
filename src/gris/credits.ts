/**
 * Els crèdits (`ui.credits`: «# » és un títol de secció, «» un espai): pugen a poc a poc fins que l'última línia («Gràcies per jugar») queda al mig, i
 * la resta s'esvaeix (1540). Des del 2026-12-23 (1572) passen per sobre del pla final de la vall (volta.ts, &tros=epileg), no a la cabina de l'epíleg.
 */
import { T } from './veus';
import { tempsJoc } from './temps';

export class Credits {
  /** Amb E o espai premuts, més de pressa. */
  rapid = false;
  /** L'última línia ja és al mig i la resta s'ha esvaït. */
  acabat = false;
  private el: HTMLElement | null = null; private y = 0; private fi = 0; private t = 0;

  comenca(): void {
    const c = document.createElement('div'); c.id = 'credits';
    c.innerHTML = `<div class="rodet">${T.ui.credits.map((l) => (l === '' ? '<div class="espai"></div>' : l.startsWith('# ') ? `<h3>${l.slice(2)}</h3>` : `<p>${l}</p>`)).join('')}</div>`;
    document.body.appendChild(c); const r = c.querySelector('.rodet') as HTMLElement, ultima = r.lastElementChild as HTMLElement;
    r.style.transform = `translateY(${innerHeight}px)`; this.el = r; this.y = innerHeight; this.fi = innerHeight / 2 - (ultima.offsetTop + ultima.offsetHeight / 2);
    requestAnimationFrame(() => c.classList.add('hi'));
  }
  get comencat(): boolean { return !!this.el; }

  /** Cada fotograma: amb temps de rellotge, no depèn dels fotogrames (uns 55 s a qualsevol mida de pantalla). */
  pas(): void {
    const r = this.el; if (!r || this.acabat) return;
    const ara = tempsJoc(), dt = this.t ? Math.min((ara - this.t) / 1000, 0.5) : 0; this.t = ara;
    this.y = Math.max(this.fi, this.y - dt * innerHeight * (this.rapid ? 0.3 : 0.045)); r.style.transform = `translateY(${this.y.toFixed(1)}px)`;
    if (this.y > this.fi) return;
    this.acabat = true; const ultima = r.lastElementChild;
    for (const f of Array.from(r.children)) if (f !== ultima) { (f as HTMLElement).style.transition = 'opacity 2.5s'; (f as HTMLElement).style.opacity = '0'; }
  }
  /** Se'n va tot, a poc a poc. */
  treu(): void { const c = document.getElementById('credits'); if (c) c.classList.remove('hi'); }
}
