/**
 * La música del joc (eines/musica.py la fa, a public/so/musica). Cada ambient té dues capes del mateix bucle de 58 s:
 * `fons`, que sona sempre fluix, i `tema`, que entra de tant en tant (una passada o dues, i després una estona de silenci) i
 * se'n torna. En canviar d'ambient es fonen l'un a l'altre. A sobre de qualsevol, o de cap, hi pot haver la tensió: una nota greu i un pols.
 * Tot comparteix el mateix compàs (`orig`): el que entra, entra on ha d'anar el bucle. La tria la fa cada part (on és i què passa).
 */
import { sortida } from './opcions';
import { apuntaSo, despres, enPausa } from './temps';
import { fitxer } from '../fitxers';
export type Ambient = 'vall' | 'poble' | 'dins' | 'presa' | 'kessel' | 'seguir' | 'fora' | 'vol';

const FONS = 0.32, TEMA = 0.42, FON = 4;              // volums i segons per fondre
/** Si una peça no baixa, quant s'espera per tornar-ho a provar (ms). */
const REPROVA = 8000;
interface Sona { fons: GainNode; tema: GainNode; pols: GainNode; fonts: AudioBufferSourceNode[] }

export class Musica {
  private c: AudioContext | null = null; private sortida!: GainNode;
  private bufs = new Map<string, Promise<AudioBuffer | null>>();
  /** El que sona, i de quin ambient és; `volgut` és el que ha demanat la part: fins que no ha baixat, continua el d'abans. */
  private sona: Sona | null = null; private ara: Ambient | null = null; private volgut: Ambient | null = null; private orig = 0;
  /** Quan torna a entrar el tema (segons de rellotge de l'àudio), i fins quan sona. */
  private proper = 0; private finsA = 0; private ambTema = true; private forca_ = 0;
  /** Els segons de silenci entre un tema i el següent: com a mínim, i quants més a l'atzar. */
  descans = [40, 40];
  volum = 1;
  /** (1837) Les dues capes de tensió. Només es carreguen quan calen. */
  private tensa: { nota: GainNode; pols: GainNode; fonts: AudioBufferSourceNode[] } | null = null; private nivells = [0, 0, 1];

  repren(): void { if (this.c?.state === 'suspended' && !enPausa()) void this.c.resume(); }
  /** Es pot cridar tantes vegades com calgui: sense cap clic encara, el navegador el deixa aturat, i la primera tecla el desperta. */
  engega(): void {
    if (this.c) return this.repren();
    this.c = new AudioContext(); apuntaSo(this.c); this.sortida = this.c.createGain(); this.sortida.gain.value = this.volum; this.sortida.connect(sortida(this.c, 'musica'));
  }

  private carrega(nom: string): Promise<AudioBuffer | null> {
    let b = this.bufs.get(nom);
    if (!b) {
      b = fetch(fitxer(`so/musica/${nom}.ogg`)).then((r) => { if (!r.ok) throw new Error(String(r.status)); return r.arrayBuffer(); }).then((a) => this.c!.decodeAudioData(a))
        .catch(() => { despres(() => this.bufs.delete(nom), REPROVA); return null; });      // (1917) si no ha baixat, d'aquí a una estona es torna a demanar
      this.bufs.set(nom, b);
    }
    return b;
  }
  /** Una capa que fa voltes, començada pel tros de bucle que toca ara. */
  private capa(b: AudioBuffer, g: GainNode): AudioBufferSourceNode {
    const c = this.c!, q = c.currentTime + 0.05, f = c.createBufferSource(); this.orig ||= q; f.buffer = b; f.loop = true; f.connect(g); f.start(q, (q - this.orig) % b.duration); return f;
  }
  private nus(): GainNode { const g = this.c!.createGain(); g.gain.value = 0; g.connect(this.sortida); return g; }

  /** Posa un ambient (o cap): el que sonava se'n va a poc a poc quan el nou ja ha baixat. El tema no entra de seguida; amb `tema` fals, no entra mai. */
  posa(a: Ambient | null, tema = true): void {
    const c = this.c; if (!c) return; const t = c.currentTime;
    if (tema !== this.ambTema) { this.ambTema = tema; if (tema) this.proper = t + 6; else this.treuTema(); }
    if (a === this.volgut) return;
    this.volgut = a; this.proper = t + 12 + Math.random() * 13;
    if (a) this.prova(a); else this.canvia(null, null);
  }
  private prova(a: Ambient): void {
    if (a === this.ara) return;      // (ja hi torna abans que l'altre hagi baixat)
    const noms = [`${a}-fons`, `${a}-tema`]; if (a === 'vol') noms.push('vol-pols');
    void Promise.all(noms.map((n) => this.carrega(n))).then((bs) => {
      if (this.volgut !== a || this.ara === a) return;
      if (bs.some((b) => !b)) { despres(() => { if (this.volgut === a) this.prova(a); }, REPROVA + 500); return; }
      this.canvia(a, bs as AudioBuffer[]);
    });
  }
  private canvia(a: Ambient | null, bs: AudioBuffer[] | null): void {
    const c = this.c!, t = c.currentTime, vell = this.sona; this.ara = a; this.sona = null; this.finsA = 0;
    if (vell) { for (const g of [vell.fons, vell.tema, vell.pols]) g.gain.setTargetAtTime(0, t, FON / 3); despres(() => { for (const f of vell.fonts) f.stop(); for (const g of [vell.fons, vell.tema, vell.pols]) g.disconnect(); }, FON * 2000); }
    if (!bs) return;
    const s: Sona = this.sona = { fons: this.nus(), tema: this.nus(), pols: this.nus(), fonts: [] }; s.fonts = bs.map((b, i) => this.capa(b, [s.fons, s.tema, s.pols][i]));
    if (a === 'vol') this.forca(this.forca_, FON / 3); else s.fons.gain.setTargetAtTime(FONS * this.nivells[2], t, FON / 3);
  }
  private treuTema(): void { if (this.finsA && this.sona && this.c) this.sona.tema.gain.setTargetAtTime(0, this.c.currentTime, 3); if (this.finsA && this.c) this.proper = this.c.currentTime + this.descans[0]; this.finsA = 0; }

  /** (1915) La música del pròleg («vol») creix amb el que passa, i no de tant en tant: `k`, de 0 (només la nota i les cordes) a 1 (tot). */
  forca(k: number, segons = 2): void {
    this.forca_ = k; if (this.ara !== 'vol' || !this.sona || !this.c) return; const t = this.c.currentTime, r = (a: number, b: number) => Math.min(1, Math.max(0, (k - a) / (b - a)));
    this.sona.fons.gain.setTargetAtTime(0.3 + 0.3 * k, t, segons); this.sona.pols.gain.setTargetAtTime(0.55 * r(0.15, 0.85), t, segons); this.sona.tema.gain.setTargetAtTime(0.8 * r(0.5, 1), t, segons);
  }

  /** (1837, 1915) Puja o baixa la tensió, damunt del que soni: la nota greu, el pols, quant queda de la música de sota i en quants segons s'hi arriba. */
  tensio(nota: number, pols: number, fons = 1, segons = 1.6): void {
    const c = this.c; if (!c || nota === this.nivells[0] && pols === this.nivells[1] && fons === this.nivells[2]) return;
    const t = c.currentTime, acaba = !nota && !pols, v = acaba ? 3.5 : segons; this.nivells = [nota, pols, fons];
    if (this.sona && this.ara !== 'vol') this.sona.fons.gain.setTargetAtTime(FONS * fons, t, v);
    if (pols > 0.25) this.treuTema();      // (amb el cor a sobre, el tema no hi pinta res)
    if (acaba) {
      const tt = this.tensa; if (!tt) return; this.tensa = null; for (const g of [tt.nota, tt.pols]) g.gain.setTargetAtTime(0, t, g === tt.pols ? v * 0.5 : v);
      despres(() => { for (const f of tt.fonts) f.stop(); tt.nota.disconnect(); tt.pols.disconnect(); }, 22000); return;
    }
    if (!this.tensa) {
      const tt = this.tensa = { nota: this.nus(), pols: this.nus(), fonts: [] as AudioBufferSourceNode[] };
      void Promise.all([this.carrega('tensio-nota'), this.carrega('tensio-pols')]).then((bs) => {
        if (this.tensa !== tt) return;
        if (bs.some((b) => !b)) { this.tensa = null; this.nivells = [0, 0, 1]; return; }      // (la part la torna a demanar tota l'estona)
        tt.fonts = bs.map((b, i) => this.capa(b!, i ? tt.pols : tt.nota));
      });
    }
    this.tensa.nota.gain.setTargetAtTime(nota, t, v); this.tensa.pols.gain.setTargetAtTime(pols, t, pols < 0.01 ? v * 0.5 : v);
  }

  /** (1915) Els passos del supervisor que ve (`t`, els segons que fa; menys de zero, ningú): puja amb ells i se'n va quan se'n va. */
  supervisor(t: number): void { const k = Math.min(1, t / 7); if (t < 0) this.tensio(0, 0); else this.tensio(0.18 + 0.24 * k, 0.1 + 0.3 * k, 1 - 0.5 * k, 0.6); }

  /** (1644) Que el tema de l'ambient d'ara entri d'aquí a `s` segons, sense esperar l'estona de sempre. */
  aviat(s: number): void { if (this.c && !this.finsA) this.proper = this.c.currentTime + s; }

  /** Cada fotograma. `quiet`: si ara no és bon moment per al tema (una conversa, una escena). */
  actualitza(quiet: boolean): void {
    if (!this.c || !this.sona || this.ara !== this.volgut || this.ara === 'vol') return;
    const s = this.sona, t = this.c.currentTime;
    if (this.finsA && t > this.finsA) { this.treuTema(); this.proper = t + this.descans[0] + Math.random() * this.descans[1]; }
    else if (!this.finsA && t > this.proper && !quiet && this.ambTema && this.nivells[1] <= 0.25) { s.tema.gain.setTargetAtTime(TEMA, t, 2.5); this.finsA = t + 58 + Math.random() * 58; }
  }

  posaVolum(v: number): void { this.volum = v; if (this.c) this.sortida.gain.setTargetAtTime(v, this.c.currentTime, 0.3); }
}
