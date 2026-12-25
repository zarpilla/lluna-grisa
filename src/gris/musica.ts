/**
 * La música de la vall (eines/musica.py la fa, a public/so/musica). Cada ambient té dues capes del mateix bucle de 58 s:
 * `fons`, que sona sempre molt fluix, i `tema`, que entra de tant en tant (no sempre: una passada i després un silenci llarg) i
 * se'n torna. En canviar d'ambient es fonen l'un a l'altre. La tria de l'ambient la fa main.ts (on és i què passa).
 */
import { sortida } from './opcions';
import { apuntaSo, despres } from './temps';
export type Ambient = 'vall' | 'poble' | 'dins' | 'presa' | 'kessel';

const FONS = 0.32, TEMA = 0.42, FON = 4;              // volums i segons per fondre

export class Musica {
  private c: AudioContext | null = null; private sortida!: GainNode;
  private bufs = new Map<string, Promise<AudioBuffer | null>>();
  private sona = new Map<Ambient, { fons: GainNode; tema: GainNode; fonts: AudioBufferSourceNode[]; inici: number }>();
  private ara: Ambient | null = null;
  /** Quan torna a entrar el tema (segons de rellotge de l'àudio), i fins quan sona. */
  private proper = 0; private finsA = 0;
  volum = 1;

  repren(): void { void this.c?.resume(); }
  engega(): void {
    if (this.c) return;
    this.c = new AudioContext(); apuntaSo(this.c); this.sortida = this.c.createGain(); this.sortida.gain.value = this.volum; this.sortida.connect(sortida(this.c, 'musica'));
  }

  private carrega(nom: string): Promise<AudioBuffer | null> {
    let b = this.bufs.get(nom);
    if (!b) {
      b = fetch(`so/musica/${nom}.ogg`).then((r) => r.arrayBuffer()).then((a) => this.c!.decodeAudioData(a)).catch(() => null);
      this.bufs.set(nom, b);
    }
    return b;
  }

  /** Posa un ambient: el que sonava se'n va a poc a poc. El tema no entra de seguida: primer s'ha d'estar una estona al lloc. */
  posa(a: Ambient): void {
    if (!this.c || a === this.ara) return;
    const t = this.c.currentTime, vell = this.ara && this.sona.get(this.ara);
    if (vell) { vell.fons.gain.setTargetAtTime(0, t, FON / 3); vell.tema.gain.setTargetAtTime(0, t, FON / 3); const fonts = vell.fonts; despres(() => fonts.forEach((f) => f.stop()), FON * 2000); this.sona.delete(this.ara!); }
    this.ara = a; this.proper = t + 25 + Math.random() * 20; this.finsA = 0;
    const c = this.c, fons = c.createGain(), tema = c.createGain(); fons.gain.value = 0; tema.gain.value = 0; fons.connect(this.sortida); tema.connect(this.sortida);
    const s = { fons, tema, fonts: [] as AudioBufferSourceNode[], inici: 0 }; this.sona.set(a, s);
    void Promise.all([this.carrega(`${a}-fons`), this.carrega(`${a}-tema`)]).then(([bf, bt]) => {
      if (this.sona.get(a) !== s || !bf || !bt) return;
      const ini = c.currentTime + 0.05;                // les dues capes, al mateix temps: el tema encaixa amb el fons
      for (const [b, g] of [[bf, fons], [bt, tema]] as const) { const f = c.createBufferSource(); f.buffer = b; f.loop = true; f.connect(g); f.start(ini); s.fonts.push(f); }
      s.inici = ini; fons.gain.setTargetAtTime(FONS, ini, FON / 3);
    });
  }

  /** (1644) Que el tema de l'ambient d'ara entri d'aquí a `s` segons, sense esperar l'estona de sempre: el pròleg. */
  aviat(s: number): void { if (this.c) this.proper = this.c.currentTime + s; }

  /** Cada fotograma. `quiet`: si ara no és bon moment per al tema (una conversa, una escena). */
  actualitza(quiet: boolean): void {
    if (!this.c || !this.ara) return;
    const s = this.sona.get(this.ara); if (!s || !s.inici) return;
    const t = this.c.currentTime;
    if (this.finsA && t > this.finsA) { s.tema.gain.setTargetAtTime(0, t, 3); this.finsA = 0; this.proper = t + 90 + Math.random() * 90; }
    else if (!this.finsA && t > this.proper && !quiet) { s.tema.gain.setTargetAtTime(TEMA, t, 2.5); this.finsA = t + 58 + Math.random() * 58; }
  }

  posaVolum(v: number): void { this.volum = v; if (this.c) this.sortida.gain.setTargetAtTime(v, this.c.currentTime, 0.3); }
}
