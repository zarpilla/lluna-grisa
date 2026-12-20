/** So provisional, sintetitzat: vent (puja i baixa amb l'aire), passes, gota, ràdio, bomba i clics. Sense música. */
export class So {
  private c: AudioContext | null = null;
  private ventG!: GainNode; private ventF!: BiquadFilterNode; private bombaG!: GainNode; private radioG!: GainNode; private aiguaG!: GainNode; private motorG!: GainNode; private rodaG!: GainNode; private clicT = 0;
  private tot!: BiquadFilterNode; private totG!: GainNode;
  private soroll!: AudioBuffer; private passa = 0;

  engega(): void {
    if (this.c) return;
    const c = this.c = new AudioContext(), sortida = c.createGain(); sortida.gain.value = 0.5; this.tot = c.createBiquadFilter(); this.tot.type = 'lowpass'; this.tot.frequency.value = 20000; sortida.connect(this.tot).connect(c.destination); this.totG = sortida;
    this.soroll = c.createBuffer(1, c.sampleRate * 3, c.sampleRate);
    const d = this.soroll.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const capa = (tipus: BiquadFilterType, f: number, q: number): [GainNode, BiquadFilterNode] => {
      const s = c.createBufferSource(); s.buffer = this.soroll; s.loop = true;
      const b = c.createBiquadFilter(); b.type = tipus; b.frequency.value = f; b.Q.value = q;
      const g = c.createGain(); g.gain.value = 0; s.connect(b).connect(g).connect(sortida); s.start(); return [g, b];
    };
    [this.ventG, this.ventF] = capa('lowpass', 320, 0.8); [this.radioG] = capa('bandpass', 2100, 1.5); [this.aiguaG] = capa('bandpass', 3200, 0.7); [this.rodaG] = capa('bandpass', 620, 0.6);
    const to = (f: number) => { const o = c.createOscillator(), g = c.createGain(); o.type = 'triangle'; o.frequency.value = f; g.gain.value = 0; o.connect(g).connect(sortida); o.start(); return g; };
    this.bombaG = to(58); this.motorG = to(92);
  }
  private a(g: GainNode, v: number, t = 0.15): void { if (this.c) g.gain.setTargetAtTime(v, this.c.currentTime, t); }

  /** Cada fotograma: el que sona de fons. */
  ambient(dt: number, o: { vent: number; dins: boolean; bomba: number; radio: number; aigua: number; motor: number; passes: number }): void {
    if (!this.c) return;
    const t = this.c.currentTime, ratxa = 0.6 + 0.4 * Math.sin(t * 0.5) * Math.sin(t * 0.23);
    this.a(this.ventG, o.vent * ratxa * (o.dins ? 0.08 : 0.5)); this.ventF.frequency.value = 180 + ratxa * 320;
    this.a(this.bombaG, o.bomba * (Math.sin(t * 7) > 0.2 ? 0.16 : 0.01), 0.04); this.a(this.radioG, o.radio * 0.05); this.a(this.aiguaG, o.aigua * 0.12); this.a(this.motorG, o.motor * 0.1, 0.5);
    if (o.passes > 0.3) { this.passa += dt * (0.9 + o.passes * 0.42); if (this.passa > 1) { this.passa = 0; this.cop(o.dins ? 420 : 900, 0.07, 0.1); } }
  }
  /** La bicicleta: les rodes a terra; pedalant, la cadena, i deixant-se anar, el tic-tic del pinyó. */
  bici(dt: number, v: number, pedala: boolean): void {
    if (!this.c) return; this.a(this.rodaG, Math.min(1, v / 9) * 0.11); if (v < 0.8) return;
    this.clicT += dt * (pedala ? v * 0.38 : v * 2.6); if (this.clicT > 1) { this.clicT %= 1; if (pedala) this.cop(1500, 0.06, 0.05); else this.cop(4200, 0.012, 0.10); }
  }
  timbre(): void { for (const t of [0, 130]) setTimeout(() => { this.to(2350, 2340, 0.7, 0.13); this.to(3720, 3700, 0.4, 0.06); }, t); }
  /** Quant d'aire hi ha per sentir-hi (1 tot, 0 gens): sense aire només arriba el que vibra pels peus. */
  aire(k: number): void { this.k = k; if (!this.c) return; const t = this.c.currentTime; this.tot.frequency.setTargetAtTime(180 * Math.pow(110, k), t, 0.1); this.totG.gain.setTargetAtTime(0.12 + 0.38 * k, t, 0.1); }
  private k = 1;
  /** Una finestra que peta i l'aire que se'n va. */
  finestra(): void {
    const c = this.c; if (!c) return; for (let i = 0; i < 9; i++) setTimeout(() => this.cop(2600 + Math.random() * 4200, 0.12 + Math.random() * 0.25, 0.5 - i * 0.04), i * 28 + Math.random() * 30);
    const s = c.createBufferSource(); s.buffer = this.soroll; s.loop = true; const b = c.createBiquadFilter(); b.type = 'bandpass'; b.Q.value = 0.9; b.frequency.setValueAtTime(1500, c.currentTime); b.frequency.exponentialRampToValueAtTime(160, c.currentTime + 7);
    const g = c.createGain(); g.gain.setValueAtTime(0.001, c.currentTime); g.gain.linearRampToValueAtTime(1.1, c.currentTime + 0.25); g.gain.exponentialRampToValueAtTime(0.001, c.currentTime + 7.5); s.connect(b).connect(g).connect(c.destination); s.start(); s.stop(c.currentTime + 7.6);
  }
  /** Un cop de soroll curt (passa, clic, porta). */
  cop(f = 900, durada = 0.08, vol = 0.3): void {
    const c = this.c; if (!c) return;
    const s = c.createBufferSource(); s.buffer = this.soroll; const b = c.createBiquadFilter(); b.type = 'bandpass'; b.frequency.value = f; b.Q.value = 1.2;
    const g = c.createGain(); g.gain.setValueAtTime(vol * (0.15 + 0.85 * this.k), c.currentTime); g.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + durada);
    s.connect(b).connect(g).connect(c.destination); s.start(c.currentTime, Math.random() * 2, durada + 0.02);
  }
  to(f0: number, f1: number, durada: number, vol: number): void {
    const c = this.c; if (!c) return;
    const o = c.createOscillator(), g = c.createGain(); o.frequency.setValueAtTime(f0, c.currentTime); o.frequency.exponentialRampToValueAtTime(f1, c.currentTime + durada);
    g.gain.setValueAtTime(vol * (0.15 + 0.85 * this.k), c.currentTime); g.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + durada); o.connect(g).connect(c.destination); o.start(); o.stop(c.currentTime + durada);
  }
  gota(prop: number): void { this.to(900, 1700, 0.09, 0.14 * prop); }
}
