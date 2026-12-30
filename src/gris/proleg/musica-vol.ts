/**
 * La música del pròleg (la fa eines/musica.py, vol_*): tres capes del mateix bucle, que creixen amb el que passa, i el piano del paracaigudes. No és la de
 * la vall, que és per passejar-hi i s'ha d'estrenar quan s'hi arriba.
 */
import { sortida } from '../opcions';
import { apuntaSo } from '../temps';
import { fitxer } from '../../fitxers';

const CAPES = ['fons', 'pols', 'tema'] as const, dades = new Map(['fons', 'pols', 'tema', 'cau'].map((n) => [n, fetch(fitxer(`so/musica/vol-${n}.ogg`)).then((r) => r.arrayBuffer()).catch(() => null)]));

export class MusicaVol {
  private c: AudioContext | null = null; private surt!: GainNode; private g: GainNode[] = []; private bufs = new Map<string, Promise<AudioBuffer | null>>(); private fonts: AudioBufferSourceNode[] = []; private viu = false;

  engega(): void {
    if (this.c) { void this.c.resume(); return; }      // (el primer cop encara no hi ha hagut cap clic, i no sona)
    const c = this.c = new AudioContext(); apuntaSo(c); this.surt = sortida(c, 'musica');
    for (const [n, p] of dades) this.bufs.set(n, p.then((a) => (a ? c.decodeAudioData(a) : null)).catch(() => null));
  }
  /** Comença el bucle, amb totes les capes callades. */
  async comenca(): Promise<void> {
    const c = this.c; if (!c || this.viu) return; this.viu = true; this.g = CAPES.map(() => { const g = c.createGain(); g.gain.value = 0; g.connect(this.surt); return g; });
    const bs = await Promise.all(CAPES.map((n) => this.bufs.get(n)!)); if (!this.viu) return; const t = c.currentTime + 0.05;
    bs.forEach((b, i) => { if (b) { const f = c.createBufferSource(); f.buffer = b; f.loop = true; f.connect(this.g[i]); f.start(t); this.fonts.push(f); } });
  }
  /** Quant se sent de cada capa (0–1), i en quants segons hi arriba. */
  nivells(fons: number, pols: number, tema: number, s = 0.8): void { if (!this.c || !this.viu) return; const t = this.c.currentTime; [fons * 0.62, pols * 0.60, tema * 0.85].forEach((v, i) => this.g[i].gain.setTargetAtTime(v, t, s)); }
  /** Es talla en sec. */
  talla(s = 0.02): void { if (!this.c || !this.viu) return; this.viu = false; const t = this.c.currentTime; for (const g of this.g) { g.gain.cancelScheduledValues(t); g.gain.setTargetAtTime(0, t, s); } for (const f of this.fonts) f.stop(t + s * 8 + 0.1); this.fonts = []; }
  /** El piano, un sol cop. */
  async piano(): Promise<void> {
    const c = this.c, b = await this.bufs.get('cau'); if (!c || !b || this.viu) return; this.viu = true; const g = c.createGain(), f = c.createBufferSource(); g.gain.value = 0.95; g.connect(this.surt); f.buffer = b; f.connect(g); f.start(); this.g = [g]; this.fonts = [f];
  }
}
