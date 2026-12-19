/** So provisional, sintetitzat: vent (puja i baixa amb l'aire), passes, gota, ràdio, bomba i clics. Sense música. */
export class So {
  private c: AudioContext | null = null;
  private ventG!: GainNode; private ventF!: BiquadFilterNode; private bombaG!: GainNode; private radioG!: GainNode; private aiguaG!: GainNode; private motorG!: GainNode;
  private soroll!: AudioBuffer; private passa = 0;

  engega(): void {
    if (this.c) return;
    const c = this.c = new AudioContext(), sortida = c.createGain(); sortida.gain.value = 0.5; sortida.connect(c.destination);
    this.soroll = c.createBuffer(1, c.sampleRate * 3, c.sampleRate);
    const d = this.soroll.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const capa = (tipus: BiquadFilterType, f: number, q: number): [GainNode, BiquadFilterNode] => {
      const s = c.createBufferSource(); s.buffer = this.soroll; s.loop = true;
      const b = c.createBiquadFilter(); b.type = tipus; b.frequency.value = f; b.Q.value = q;
      const g = c.createGain(); g.gain.value = 0; s.connect(b).connect(g).connect(sortida); s.start(); return [g, b];
    };
    [this.ventG, this.ventF] = capa('lowpass', 320, 0.8); [this.radioG] = capa('bandpass', 2100, 1.5); [this.aiguaG] = capa('bandpass', 3200, 0.7);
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
  /** Un cop de soroll curt (passa, clic, porta). */
  cop(f = 900, durada = 0.08, vol = 0.3): void {
    const c = this.c; if (!c) return;
    const s = c.createBufferSource(); s.buffer = this.soroll; const b = c.createBiquadFilter(); b.type = 'bandpass'; b.frequency.value = f; b.Q.value = 1.2;
    const g = c.createGain(); g.gain.setValueAtTime(vol, c.currentTime); g.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + durada);
    s.connect(b).connect(g).connect(c.destination); s.start(c.currentTime, Math.random() * 2, durada + 0.02);
  }
  to(f0: number, f1: number, durada: number, vol: number): void {
    const c = this.c; if (!c) return;
    const o = c.createOscillator(), g = c.createGain(); o.frequency.setValueAtTime(f0, c.currentTime); o.frequency.exponentialRampToValueAtTime(f1, c.currentTime + durada);
    g.gain.setValueAtTime(vol, c.currentTime); g.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + durada); o.connect(g).connect(c.destination); o.start(); o.stop(c.currentTime + durada);
  }
  gota(prop: number): void { this.to(900, 1700, 0.09, 0.14 * prop); }
}
