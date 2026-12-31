import type { Familia } from './sons-accions';
import { avaria, xoc } from './so-avaria';
import { sortida as sortidaSo } from './opcions';
import { apuntaSo, despres, enPausa } from './temps';

/** On trepitja (1920). */
export type Terra = 'cami' | 'herba' | 'pedra' | 'fusta' | 'metall' | 'aigua';
/** (1919) L'aire d'una sala buida: el soroll que hi passa (filtre, amplada, volum) i el brunzit dels llums o les màquines (Hz, volum). `vestit`: el ventilador i l'alè, per dins del casc. */
const SALES = { cap: [400, 0.7, 0, 100, 0], petita: [430, 1.1, 0.020, 120, 0.0022], passadis: [720, 1.9, 0.022, 100, 0.0030], gran: [210, 0.45, 0.034, 75, 0.0032], formigo: [290, 0.8, 0.032, 50, 0.0040], vestit: [1150, 2.6, 0.013, 190, 0.0013] } as const;
export type Sala = keyof typeof SALES;

/** So provisional, sintetitzat: vent (puja i baixa amb l'aire), passes, gota, ràdio, bomba i clics. Sense música. */
export class So {
  private c: AudioContext | null = null;
  private ventG!: GainNode; private ventF!: BiquadFilterNode; private bombaG!: GainNode; private radioG!: GainNode; private aiguaG!: GainNode; private motorG!: GainNode; private rodaG!: GainNode; private clicT = 0;
  private motoG!: GainNode; private motoF!: BiquadFilterNode; private motoO: OscillatorNode[] = []; private palesG!: GainNode; private palesF!: BiquadFilterNode;
  private tot!: BiquadFilterNode; private totG!: GainNode;
  private surt!: GainNode;      // (el volum del menú)
  private soroll!: AudioBuffer;

  /** Si l'AudioContext s'ha creat sense un clic (en continuar sol: 1551), es reprèn amb la primera tecla o clic. */
  repren(): void { if (this.c?.state === 'suspended' && !enPausa()) void this.c.resume(); }
  engega(): void {
    if (this.c) return this.repren();
    const c = this.c = new AudioContext(); apuntaSo(c); this.surt = sortidaSo(c, 'so'); const sortida = c.createGain(); sortida.gain.value = 0.5; this.tot = c.createBiquadFilter(); this.tot.type = 'lowpass'; this.tot.frequency.value = 20000; sortida.connect(this.tot).connect(this.surt); this.totG = sortida;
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
    // la moto (1844): el motor, dues dents de serra una mica desafinades i apagades; i les hèlixs, aire
    this.motoF = c.createBiquadFilter(); this.motoF.type = 'lowpass'; this.motoF.frequency.value = 200; this.motoG = c.createGain(); this.motoG.gain.value = 0; this.motoF.connect(this.motoG).connect(sortida);
    this.motoO = [1, 1.507, 0.5].map((k) => { const o = c.createOscillator(), g = c.createGain(); o.type = k === 0.5 ? 'triangle' : 'sawtooth'; o.frequency.value = 46 * k; g.gain.value = k === 0.5 ? 0.8 : 0.45; o.connect(g).connect(this.motoF); o.start(); return o; });
    [this.palesG, this.palesF] = capa('bandpass', 420, 1.1);
  }
  private a(g: GainNode, v: number, t = 0.15): void { if (this.c) g.gain.setTargetAtTime(v, this.c.currentTime, t); }

  /** Cada fotograma: el que sona de fons. */
  ambient(dt: number, o: { vent: number; dins: boolean; bomba: number; radio: number; aigua: number; motor: number }): void {
    if (!this.c) return;
    const t = this.c.currentTime, ratxa = 0.6 + 0.4 * Math.sin(t * 0.5) * Math.sin(t * 0.23);
    this.a(this.ventG, o.vent * ratxa * (o.dins ? 0.08 : 0.5)); this.ventF.frequency.value = 180 + ratxa * 320;
    this.a(this.bombaG, o.bomba * (Math.sin(t * 7) > 0.2 ? 0.16 : 0.01), 0.04); this.a(this.radioG, o.radio * 0.05); this.a(this.aiguaG, o.aigua * 0.12); this.a(this.motorG, o.motor * 0.1, 0.5);
  }
  private qui: object | null = null; private feta = 0; private esq = false;
  /** (1920) Cada fotograma, amb qui camina (bruna.ts en compta les petjades): el so del peu quan toca a terra, segons què trepitja; cap no és igual que l'altra. */
  camina(b: { petjades: number; vel: { x: number; z: number } }, terra: Terra): void {
    if (b !== this.qui) { this.qui = b; this.feta = b.petjades; } if (b.petjades === this.feta) return; this.feta = b.petjades; const c = this.c; if (!c) return;
    this.esq = !this.esq; const t = c.currentTime + 0.005, r = (k: number) => 1 + (Math.random() - 0.5) * k, v = Math.min(1, 0.55 + Math.hypot(b.vel.x, b.vel.z) * 0.1) * r(0.45), g = r(0.24) * (this.esq ? 0.96 : 1.04);
    const n = (d: number, f0: number, f1: number, q: number, dur: number, vol: number, atac = 0.003) => this.sorollA(t + d, f0 * g, f1 * g, q, dur * r(0.3), vol * v, atac);
    switch (terra) {
      case 'cami': n(0, 260, 190, 1.2, 0.07, 0.10); for (let i = 0; i < 4; i++) n(0.01 + i * 0.022 * r(0.8), 2200 + Math.random() * 1900, 1900, 1.6, 0.022, 0.045 * r(0.9)); break;      // la terra i la grava que es mou
      case 'herba': n(0, 190, 150, 1, 0.06, 0.07); n(0.015, 2900, 1500, 0.6, 0.13, 0.040, 0.035); break;                                       // tou, i les tiges que freguen
      case 'pedra': n(0, 1250, 900, 1.3, 0.035, 0.085); n(0.004, 330, 260, 1.4, 0.06, 0.09); n(0.06 * r(0.5), 1700, 1500, 1, 0.03, 0.018); break;      // el taló i, tot seguit, la punta
      case 'fusta': n(0, 230, 170, 3, 0.09, 0.17); n(0.002, 850, 700, 1.5, 0.03, 0.05); break;
      case 'metall': n(0, 480, 380, 1.4, 0.05, 0.09); n(0.003, 1750, 1600, 6, 0.09, 0.050); this.toA(t, 392 * g, 386 * g, 0.16, 0.012 * v, 'triangle', 0.003); break;      // la planxa, que ressona una mica
      case 'aigua': n(0, 700, 420, 0.8, 0.16, 0.085, 0.015); n(0.05, 2300, 1300, 0.8, 0.20, 0.035, 0.05); this.toA(t + 0.1 * r(0.6), 780 * g, 1500 * g, 0.05, 0.014 * v, 'sine', 0.004); break;
    }
  }
  private salaN: { b: BiquadFilterNode; g: GainNode; o: OscillatorNode; og: GainNode; ale: GainNode; af: BiquadFilterNode; t: number } | null = null;
  /** (1919) On és: el fons d'una sala buida. `esforc` (0–1), quant respira qui duu el vestit. */
  sala(quina: Sala, dt = 0, esforc = 0): void {
    const c = this.c; if (!c) return; const t = c.currentTime, [f, q, v, h, hv] = SALES[quina];
    if (!this.salaN) {
      if (!v) return; const s = c.createBufferSource(), b = c.createBiquadFilter(), g = c.createGain(), o = c.createOscillator(), og = c.createGain(), af = c.createBiquadFilter(), ale = c.createGain(); s.buffer = this.soroll; s.loop = true; b.type = af.type = 'bandpass'; b.frequency.value = f; b.Q.value = q; af.Q.value = 1.4; g.gain.value = og.gain.value = ale.gain.value = 0; o.type = 'sawtooth'; o.frequency.value = h;
      s.connect(b).connect(g).connect(this.surt); s.connect(af).connect(ale).connect(this.surt); const l = c.createBiquadFilter(); l.type = 'lowpass'; l.frequency.value = 700; o.connect(og).connect(l).connect(this.surt); s.start(); o.start(); this.salaN = { b, g, o, og, ale, af, t: 0 };
    }
    const S = this.salaN, a = (p: AudioParam, x: number, k: number) => p.setTargetAtTime(x, t, k); a(S.b.frequency, f, 0.3); a(S.b.Q, q, 0.3); a(S.g.gain, v, 0.5); a(S.o.frequency, h, 0.3); a(S.og.gain, hv, 0.5);
    if (quina !== 'vestit') { a(S.ale.gain, 0, 0.3); return; }
    // l'alè: agafa aire (més agut), el deixa anar (més greu i més llarg), i una pausa
    S.t = (S.t + dt * (0.21 + 0.17 * esforc)) % 1; const u = S.t, entra = u < 0.36, k = entra ? Math.sin(u / 0.36 * Math.PI) : u > 0.44 && u < 0.88 ? Math.sin((u - 0.44) / 0.44 * Math.PI) : 0; a(S.af.frequency, entra ? 1500 : 760, 0.05); a(S.ale.gain, k * k * (entra ? 0.020 : 0.030) * (0.7 + 0.6 * esforc), 0.06);
  }
  /** La bicicleta: les rodes a terra; pedalant, la cadena, i deixant-se anar, el tic-tic del pinyó. */
  bici(dt: number, v: number, pedala: boolean): void {
    if (!this.c) return; this.a(this.rodaG, Math.min(1, v / 9) * 0.11); if (v < 0.8) return;
    this.clicT += dt * (pedala ? v * 0.38 : v * 2.6); if (this.clicT > 1) { this.clicT %= 1; if (pedala) this.cop(1500, 0.06, 0.05); else this.cop(4200, 0.012, 0.10); }
  }
  /** La moto de la Kessel: `k`, quant empeny (0–1); `v`, la velocitat; `d`, a quants metres és. */
  moto(k: number, v: number, d: number): void {
    if (!this.c) return; const t = this.c.currentTime, prop = 1 / (1 + (Math.max(0, d - 2) / 9) ** 1.6), on = Math.min(1, k * 5), f = 44 + k * 26 + v * 2.4;
    this.a(this.motoG, on * (0.055 + 0.075 * k) * prop, 0.12); this.a(this.palesG, on * (0.05 + 0.09 * k + v * 0.004) * prop, 0.12); if (on < 0.01) return;
    [1, 1.507, 0.5].forEach((q, i) => this.motoO[i].frequency.setTargetAtTime(f * q, t, 0.18)); this.motoF.frequency.setTargetAtTime(170 + k * 330 + v * 14, t, 0.15); this.palesF.frequency.setTargetAtTime(300 + k * 260 + v * 22, t, 0.2);
  }
  /** La Llavor per dins (el pròleg), com les naus de Vesper: el retruny del buc, el motor, el xiulet del reactor i, quan n'hi ha, l'aire que la sacseja. */
  private nauN: { buc: GainNode; motor: GainNode; to: BiquadFilterNode; o: OscillatorNode[]; xiulet: GainNode; xo: OscillatorNode; aire: GainNode } | null = null;
  nau(gas: number, aire: number, viu: number): void {
    const c = this.c; if (!c) return; const t = c.currentTime;
    if (!this.nauN) {
      if (!viu && !aire) return; const s = c.createBufferSource(); s.buffer = this.soroll; s.loop = true; s.start(); const capa = (tipus: BiquadFilterType, f: number, q: number) => { const b = c.createBiquadFilter(), g = c.createGain(); b.type = tipus; b.frequency.value = f; b.Q.value = q; g.gain.value = 0; s.connect(b).connect(g).connect(this.surt); return g; };
      const to = c.createBiquadFilter(), motor = c.createGain(), xo = c.createOscillator(), xiulet = c.createGain(); to.type = 'lowpass'; to.frequency.value = 260; motor.gain.value = xiulet.gain.value = 0; to.connect(motor).connect(this.surt); xo.type = 'sine'; xo.frequency.value = 900; xo.connect(xiulet).connect(this.surt); xo.start();
      const o = [1, 1.012, 0.5].map((k) => { const x = c.createOscillator(), g = c.createGain(); x.type = k === 0.5 ? 'sine' : 'sawtooth'; x.frequency.value = 52 * k; g.gain.value = k === 0.5 ? 0.9 : 0.3; x.connect(g).connect(to); x.start(); return x; });
      this.nauN = { buc: capa('lowpass', 140, 0.9), motor, to, o, xiulet, xo, aire: capa('lowpass', 520, 0.6) };
    }
    // (afinat amb la música del vol, en Mi: de creuer, un Si; a fons, un Mi)
    const f = 52 + 30.4 * gas, n = this.nauN, a = (p: AudioParam, v: number, k = 0.12) => p.setTargetAtTime(v, t, k); a(n.buc.gain, viu * (0.16 + 0.30 * gas) + aire * 0.30); a(n.motor.gain, viu * (0.05 + 0.08 * gas)); a(n.to.frequency, 200 + 420 * gas); n.o.forEach((x, i) => a(x.frequency, f * [1, 1.012, 0.5][i], 0.25)); a(n.xiulet.gain, viu * (0.004 + 0.007 * gas)); a(n.xo.frequency, f * 16, 0.3); a(n.aire.gain, aire * (0.34 + 0.22 * Math.sin(t * 5.3) * Math.sin(t * 2.1)));
  }
  timbre(): void { for (const t of [0, 130]) despres(() => { this.to(2350, 2340, 0.7, 0.13); this.to(3720, 3700, 0.4, 0.06); }, t); }
  /** Quant d'aire hi ha per sentir-hi (1 tot, 0 gens): sense aire només arriba el que vibra pels peus. */
  aire(k: number): void { this.k = k; if (!this.c) return; const t = this.c.currentTime; this.tot.frequency.setTargetAtTime(180 * Math.pow(110, k), t, 0.1); this.totG.gain.setTargetAtTime(0.12 + 0.38 * k, t, 0.1); }
  private k = 1;
  /** La vàlvula de la Llavor, que peta (el pròleg). */
  avaria(): void { if (this.c) avaria(this.c, this.surt, this.soroll); }
  /** La Llavor que toca a terra i s'hi arrossega `atura` segons (el pròleg). */
  xoc(atura: number): void { if (this.c) xoc(this.c, this.surt, this.soroll, atura); }
  /** Un cop de soroll curt (passa, clic, porta). */
  cop(f = 900, durada = 0.08, vol = 0.3): void {
    const c = this.c; if (!c) return;
    const s = c.createBufferSource(); s.buffer = this.soroll; const b = c.createBiquadFilter(); b.type = 'bandpass'; b.frequency.value = f; b.Q.value = 1.2;
    const g = c.createGain(); g.gain.setValueAtTime(vol * (0.15 + 0.85 * this.k), c.currentTime); g.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + durada);
    s.connect(b).connect(g).connect(this.surt); s.start(c.currentTime, Math.random() * 2, durada + 0.02);
  }
  to(f0: number, f1: number, durada: number, vol: number): void {
    const c = this.c; if (!c) return;
    const o = c.createOscillator(), g = c.createGain(); o.frequency.setValueAtTime(f0, c.currentTime); o.frequency.exponentialRampToValueAtTime(f1, c.currentTime + durada);
    g.gain.setValueAtTime(vol * (0.15 + 0.85 * this.k), c.currentTime); g.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + durada); o.connect(g).connect(this.surt); o.start(); o.stop(c.currentTime + durada);
  }
  /** Els rems (barca.ts): la pala que entra a l'aigua i tiba; quan en surt, el degoteig. */
  rem(on: 'entra' | 'surt'): void {
    const c = this.c; if (!c) return; const t = c.currentTime, v = () => 0.85 + Math.random() * 0.3;
    if (on === 'entra') { this.sorollA(t, 650 * v(), 330, 1.3, 0.1, 0.12 * v(), 0.008); this.sorollA(t + 0.04, 1500 * v(), 700, 0.7, 0.55, 0.05 * v(), 0.12); this.toA(t, 340 * v(), 170, 0.07, 0.02, 'sine', 0.004); }
    else for (let i = 0; i < 4; i++) this.toA(t + 0.06 + i * 0.08 + Math.random() * 0.05, 1000 + Math.random() * 800, 1900 + Math.random() * 500, 0.04, 0.02 * v(), 'sine', 0.003);
  }
  /** Un crit curt («Vet!»), sense paraules: `k`, quant se sent, i `lluny`, 0 a tocar i 1 la paret de l'altra banda (l'eco de la 1769). */
  crit(k: number, lluny = 0): void {
    const c = this.c; if (!c) return; const t = c.currentTime, o = c.createOscillator(), g = c.createGain(), b = c.createBiquadFilter(); o.type = 'sawtooth'; o.frequency.setValueAtTime(300, t); o.frequency.linearRampToValueAtTime(345, t + 0.09); o.frequency.exponentialRampToValueAtTime(235, t + 0.36);
    b.type = 'lowpass'; b.frequency.value = 3800 * (1 - lluny * 0.8); const v = 0.2 * k * (0.15 + 0.85 * this.k); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + 0.05 + lluny * 0.06); g.gain.setValueAtTime(v, t + 0.2); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.36 + lluny * 0.35);
    for (const [f, q, w] of [[560, 5, 1], [1850, 9, 0.6], [2600, 9, 0.25]]) { const p = c.createBiquadFilter(), pg = c.createGain(); p.type = 'bandpass'; p.frequency.value = f; p.Q.value = q; pg.gain.value = w; o.connect(p).connect(pg).connect(b); }
    b.connect(g).connect(this.surt); o.start(t); o.stop(t + 0.8); if (lluny < 0.5) despres(() => this.cop(3600, 0.05, 0.12 * k), 330);
  }
  /** Dos homes que parlen lluny, darrere d'una paret (la presa: els que tornen amb el muntacàrregues): el murmuri, sense paraules. `k`, quant se sent. */
  gent(k: number): void {
    const c = this.c; if (!c) return; const b = c.createBiquadFilter(), s = c.createGain(); b.type = 'lowpass'; b.frequency.value = 900; s.gain.value = 0.34 * k * (0.15 + 0.85 * this.k); b.connect(s).connect(this.surt); let t = c.currentTime + 0.05;
    for (const [to, n] of [[112, 7], [146, 4], [108, 9], [150, 3]]) {      // les frases, una cadascun
      const o = c.createOscillator(), g = c.createGain(), f1 = c.createBiquadFilter(), f2 = c.createBiquadFilter(), g2 = c.createGain(); o.type = 'sawtooth'; f1.type = f2.type = 'bandpass'; f1.Q.value = 5; f2.Q.value = 8; g2.gain.value = 0.45; g.gain.value = 0; o.connect(g); g.connect(f1).connect(b); g.connect(f2).connect(g2).connect(b); o.start(t);
      for (let i = 0; i < n; i++) { const d = 0.11 + Math.random() * 0.1, cau = 1.12 - 0.24 * i / n; o.frequency.setTargetAtTime(to * cau * (0.95 + Math.random() * 0.1), t, 0.03); f1.frequency.setTargetAtTime([340, 480, 620, 700][Math.floor(Math.random() * 4)], t, 0.025); f2.frequency.setTargetAtTime(900 + Math.random() * 900, t, 0.03); g.gain.setTargetAtTime(0.7 + Math.random() * 0.3, t, 0.018); g.gain.setTargetAtTime(0.05, t + d * 0.7, 0.025); t += d; }
      g.gain.setTargetAtTime(0, t, 0.04); o.stop(t + 0.3); t += 0.25 + Math.random() * 0.3;
    }
  }
  gota(prop: number): void { this.to(900, 1700, 0.09, 0.14 * prop); }

  /** El so de la mà a l'element, segons quina mena d'acció és (sons-accions.ts), d'aquí a `retard` segons: quan la mà hi arriba. Cada vegada una mica diferent. */
  accio(f: Familia, retard = 0): void {
    const c = this.c; if (!c || f === 'cap' || f === 'res') return;
    const t = c.currentTime + retard, v = () => 0.9 + Math.random() * 0.2, n = (f0: number, q: number, dt: number, dur: number, vol: number, f1 = f0, atac = 0.004) => this.sorollA(t + dt, f0 * v(), f1 * v(), q, dur, vol * v(), atac);
    const o = (f0: number, f1: number, dt: number, dur: number, vol: number, forma: OscillatorType = 'sine', atac = 0.004) => this.toA(t + dt, f0 * v(), f1 * v(), dur, vol * v(), forma, atac);
    switch (f) {
      case 'mira': case 'resta': n(1800, 0.7, 0, 0.22, 0.035, 1400, 0.06); break;                                                               // la màniga, un pas
      case 'paper': for (let i = 0; i < 4; i++) n(4200 + Math.random() * 2000, 1.1, i * 0.07 + Math.random() * 0.03, 0.06, 0.07); break;
      case 'porta': n(2200, 3, 0, 0.03, 0.22); n(1400, 4, 0.05, 0.04, 0.14); o(210, 290, 0.12, 0.55, 0.035, 'sawtooth', 0.08); o(330, 250, 0.4, 0.35, 0.025, 'sawtooth', 0.05); break;   // la maneta i el grinyol
      case 'baldo': n(1300, 3, 0, 0.05, 0.25); n(3200, 1.5, 0.05, 0.22, 0.08, 2000, 0.02); n(900, 4, 0.3, 0.07, 0.3); break;          // el pany, el ferro que llisca i el cop al final
      case 'trapa': n(320, 2, 0, 0.12, 0.3); o(180, 240, 0.08, 0.45, 0.03, 'sawtooth', 0.06); break;
      case 'roda': for (let i = 0; i < 5; i++) n(2300 + i * 70, 6, i * 0.11, 0.03, 0.13); o(95, 80, 0, 0.6, 0.06, 'triangle', 0.08); break;   // el trinquet i el ferro que fa força
      case 'aixeta': n(1700, 5, 0, 0.03, 0.15); o(1350, 1650, 0.03, 0.22, 0.025, 'sine', 0.03); break;                              // la maneta, i el grinyol del metall
      case 'palanca': n(1100, 3, 0, 0.04, 0.2); n(420, 2.5, 0.16, 0.18, 0.4); o(170, 115, 0.16, 0.2, 0.08, 'triangle'); break;      // l'agafa, i el cop quan arriba
      case 'dial': for (let i = 0; i < 4; i++) n(3100 + i * 60, 7, i * 0.12, 0.012, 0.12); break;
      case 'boto': n(3400, 6, 0, 0.012, 0.3); n(2300, 6, 0.06, 0.015, 0.22); break;
      case 'agafa': n(2000, 0.8, 0, 0.14, 0.05, 1500, 0.03); n(1600, 4, 0.1, 0.03, 0.12); break;                                    // la mà que s'hi tanca
      case 'munta': for (let i = 0; i < 3; i++) n(2900, 7, i * 0.13, 0.02, 0.12); n(1200, 4, 0.42, 0.05, 0.22); break;              // el rosca i queda
      case 'pica': for (const d of [0, 0.19]) { n(260, 3, d, 0.14, 0.35); o(150, 135, d, 0.3, 0.05, 'triangle'); } break;           // dos cops de nus
      case 'vidre': n(5200, 2, 0, 0.35, 0.05, 3800, 0.05); o(2400, 2650, 0.05, 0.18, 0.012, 'sine', 0.04); n(1800, 5, 0.38, 0.03, 0.12); break;
      case 'escala': n(1250, 5, 0, 0.04, 0.2); o(880, 870, 0, 0.35, 0.02, 'triangle'); break;                                         // la mà al ferro
    }
  }
  private sorollA(t: number, f0: number, f1: number, q: number, dur: number, vol: number, atac: number): void {
    const c = this.c!; const s = c.createBufferSource(); s.buffer = this.soroll; const b = c.createBiquadFilter(); b.type = 'bandpass'; b.Q.value = q;
    b.frequency.setValueAtTime(f0, t); if (f1 !== f0) b.frequency.exponentialRampToValueAtTime(f1, t + dur);
    const g = c.createGain(), k = vol * (0.15 + 0.85 * this.k); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(k, t + atac); g.gain.exponentialRampToValueAtTime(0.0001, t + atac + dur);
    s.connect(b).connect(g).connect(this.surt); s.start(t, Math.random() * 2, atac + dur + 0.02);
  }
  private toA(t: number, f0: number, f1: number, dur: number, vol: number, forma: OscillatorType, atac: number): void {
    const c = this.c!; const o = c.createOscillator(), g = c.createGain(), k = vol * (0.15 + 0.85 * this.k); o.type = forma;
    o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(k, t + atac); g.gain.exponentialRampToValueAtTime(0.0001, t + atac + dur); o.connect(g).connect(this.surt); o.start(t); o.stop(t + atac + dur + 0.02);
  }
}
