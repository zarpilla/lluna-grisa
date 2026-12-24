/** Les sirenes de l'hangar, d'oïda: cadascuna amb el seu to, de la banda on és, i apagada si hi ha un dipòsit al mig. */
import { sortida } from '../opcions';
import { apuntaSo } from '../temps';

export class Oida {
  private c: AudioContext | null = null; private surt!: GainNode;
  engega(): void { if (this.c) { void this.c.resume(); return; } this.c = new AudioContext(); apuntaSo(this.c); this.surt = sortida(this.c, 'so'); }
  /** `pan`: −1 esquerra, 1 dreta; `enrere`: 0 al davant, 1 al darrere; `forca`: 0–1; `tapada`: hi ha alguna cosa al mig. */
  toca(f: number, pan: number, enrere: number, forca: number, tapada: boolean, durada = 0.75): void {
    const c = this.c; if (!c || forca < 0.005) return; const t = c.currentTime, o = c.createOscillator(), o2 = c.createOscillator(), b = c.createBiquadFilter(), g = c.createGain(), p = c.createStereoPanner();
    o.type = 'sawtooth'; o2.type = 'triangle'; for (const [x, k] of [[o, 1], [o2, 1.005]] as const) { x.frequency.setValueAtTime(f * 0.92 * k, t); x.frequency.linearRampToValueAtTime(f * k, t + 0.12); x.frequency.setValueAtTime(f * k, t + durada * 0.7); x.frequency.linearRampToValueAtTime(f * 0.8 * k, t + durada); }
    b.type = 'lowpass'; b.frequency.value = (tapada ? 420 : 2600) * (1 - 0.45 * enrere); p.pan.value = Math.max(-1, Math.min(1, pan)); const v = 0.22 * forca * (tapada ? 0.4 : 1);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + 0.07); g.gain.setValueAtTime(v, t + durada * 0.75); g.gain.exponentialRampToValueAtTime(0.0001, t + durada); o.connect(b); o2.connect(b); b.connect(g).connect(p).connect(this.surt); o.start(t); o2.start(t); o.stop(t + durada + 0.05); o2.stop(t + durada + 0.05);
  }
  /** Un cop de clau en un dipòsit: el buit ressona com una campana; el ple, un so sord. */
  pica(buit: boolean): void {
    const c = this.c; if (!c) return; const t = c.currentTime; for (const [f, v, d] of buit ? [[118, 0.3, 4], [187, 0.2, 3.2], [311, 0.13, 2.2], [523, 0.08, 1.2]] : [[82, 0.3, 0.3], [140, 0.12, 0.16]]) { const o = c.createOscillator(), g = c.createGain(); o.frequency.value = f; g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.0001, t + d); o.connect(g).connect(this.surt); o.start(); o.stop(t + d); }
  }
}
