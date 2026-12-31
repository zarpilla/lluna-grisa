/** El final del pròleg, en segons des que la nau s'atura: el batec que encén la carlinga, els dos dels pilots a les fosques (el segon, només el de la dreta) i la pampalluga amb què s'apaga cadascun (d'aquí a aquí, i quant brilla): primer l'esquerre. */
export const BATEC = 0.75, POLSOS = [1.95, 3.05], PAMPALLUGA_E = [[2.36, 2.41, 0.8], [2.49, 2.52, 0.35], [2.63, 2.68, 0.55]], PAMPALLUGA = [[4.10, 4.17, 1], [4.24, 4.27, 0.5], [4.36, 4.48, 0.9], [4.53, 4.56, 0.35], [4.70, 4.74, 0.6]];

/**
 * La Llavor toca a terra: el cop, greu, amb el cap de l'Iri contra el casc i els trastos que salten; el fregament de la panxa contra el terra durant `atura` segons; el segon cop, que
 * l'atura; i després, gairebé res: terra que cau, el metall que es refreda i un xiulet a les orelles.
 */
export function xoc(c: BaseAudioContext, surt: AudioNode, soroll: AudioBuffer, atura: number): void {
  const t = c.currentTime + 0.01, bus = c.createGain(), sat = c.createWaveShaper(), comp = c.createDynamicsCompressor(), fi = c.createGain(), corba = new Float32Array(1025);
  for (let i = 0; i < corba.length; i++) corba[i] = Math.tanh((i / 512 - 1) * 2.4); sat.curve = corba; sat.oversample = '2x'; comp.threshold.value = -9; comp.ratio.value = 6; comp.attack.value = 0.002; comp.release.value = 0.16; fi.gain.value = 0.8; bus.connect(sat).connect(comp).connect(fi).connect(surt);
  // (el que frega dura: no s'apaga de cop com els cops, sinó en línia recta)
  let frega = false; const sobre = (g: AudioParam, dt: number, atac: number, v: number, dur: number) => { g.setValueAtTime(0.0001, t + dt); g.exponentialRampToValueAtTime(v, t + dt + atac); if (frega) g.linearRampToValueAtTime(v * 0.25, t + dt + atac + dur); else g.exponentialRampToValueAtTime(0.0001, t + dt + atac + dur); };
  const n = (dt: number, tipus: BiquadFilterType, f0: number, f1: number, q: number, dur: number, v: number, atac = 0.002, on: AudioNode = bus) => { const s = c.createBufferSource(), b = c.createBiquadFilter(), g = c.createGain(); s.buffer = soroll; s.loop = true; b.type = tipus; b.Q.value = q; b.frequency.setValueAtTime(f0, t + dt); b.frequency.exponentialRampToValueAtTime(f1, t + dt + atac + dur); sobre(g.gain, dt, atac, v, dur); s.connect(b).connect(g).connect(on); s.start(t + dt, Math.random() * 2); s.stop(t + dt + atac + dur + 0.02); };
  const o = (dt: number, forma: OscillatorType, f0: number, f1: number, dur: number, v: number, atac = 0.003, on: AudioNode = bus) => { const s = c.createOscillator(), g = c.createGain(); s.type = forma; s.frequency.setValueAtTime(f0, t + dt); s.frequency.exponentialRampToValueAtTime(f1, t + dt + atac + dur); sobre(g.gain, dt, atac, v, dur); s.connect(g).connect(on); s.start(t + dt); s.stop(t + dt + atac + dur + 0.02); };
  const cop = (dt: number, k: number) => { o(dt, 'sine', 105, 24, 1.1, 1.5 * k); n(dt, 'lowpass', 2600, 110, 0.7, 0.7, 1.5 * k); n(dt, 'bandpass', 900, 420, 1.1, 0.35, 0.8 * k); for (const [f, v] of [[312, 0.20], [467, 0.16], [731, 0.12], [1190, 0.07]]) o(dt + 0.01, 'triangle', f, f * 0.93, 0.9, v * k); };
  // el cap de l'Iri contra el casc: un toc sord, i poca cosa més; i els trastos de la carlinga, que salten i reboten cada cop més seguit
  const casc = (dt: number, k: number) => { o(dt, 'sine', 230, 88, 0.16, 0.9 * k); n(dt, 'lowpass', 1100, 240, 1.2, 0.13, 0.9 * k); };
  const trastos = (dt: number, k: number) => { for (const [f, d0] of [[1240, 0.10], [1890, 0.16], [2530, 0.07]]) { let d = d0, pas = 0.20 + Math.random() * 0.08, v = 0.34 * k; for (let i = 0; i < 5; i++) { n(dt + d, 'bandpass', f, f * 0.85, 6, 0.06, v); o(dt + d, 'triangle', f * 0.93, f * 0.9, 0.10, v * 0.2); d += pas; pas *= 0.66; v *= 0.62; } } };
  cop(0, 1); casc(0.05, 0.7); trastos(0.02, 0.7);
  // la panxa que grata: soroll greu, la grava que pica a sota i el ferro que es queixa
  frega = true; n(0.08, 'lowpass', 900, 170, 0.8, atura, 0.75, 0.08); n(0.1, 'bandpass', 1500, 520, 0.8, atura - 0.1, 0.34, 0.1); o(0.25, 'sawtooth', 236, 128, atura - 0.4, 0.07, 0.15); o(0.3, 'sawtooth', 331, 171, atura - 0.45, 0.045, 0.2); frega = false;
  for (let d = 0.15; d < atura; d += 0.06 + Math.random() * 0.13) n(d, 'bandpass', 300 + Math.random() * 1300, 260, 3, 0.09, 0.3 + Math.random() * 0.45);
  cop(atura, 0.85); casc(atura + 0.06, 1); trastos(atura + 0.02, 1);
  // després, sense la saturació: terra que plou damunt del buc, el metall que es refreda i el xiulet a les orelles
  n(atura + 0.25, 'highpass', 2600, 4200, 0.6, 1.7, 0.05, 0.1, surt); for (const d of [0.9, 1.35, 2.2, 3.3]) { const f = 1700 + Math.random() * 1300; o(atura + d, 'triangle', f, f * 0.99, 0.10, 0.035, 0.002, surt); }
  for (const [d, v] of [[BATEC, 0.34], [POLSOS[0], 0.20], [POLSOS[1], 0.13]]) o(atura + d, 'sine', 58, 38, 0.55, v, 0.02, surt);      // (un batec a cada llum d'alarma: main.ts)
  for (const [d, , v] of [...PAMPALLUGA_E, ...PAMPALLUGA]) n(atura + d, 'bandpass', 3400, 2600, 5, 0.03, 0.16 * v, 0.001, surt);      // (i un espetec elèctric, molt fluix, a cada espurna)
  o(atura + 0.1, 'sine', 4180, 4150, 3.6, 0.022, 0.25, surt);
}

/**
 * La vàlvula que peta al pròleg (1800): un espetec sec, el cop greu, la xapa que s'esquinça, el vapor que s'escapa, trossos que reboten i el motor que
 * mor, amb una alarma a sobre. Tot sintetitzat, com la resta de sons (so.ts). A part, perquè també es pugui pintar amb un OfflineAudioContext i mesurar-lo.
 * Torna quants segons dura.
 */
export function avaria(c: BaseAudioContext, surt: AudioNode, soroll: AudioBuffer, vol = 1): number {
  const t = c.currentTime + 0.01, DURA = 6.5;
  // tot passa per una saturació (el pet ha de fer mal) i un compressor, que no passi mai del sostre
  const bus = c.createGain(), sat = c.createWaveShaper(), comp = c.createDynamicsCompressor(), fi = c.createGain();
  const corba = new Float32Array(1025); for (let i = 0; i < corba.length; i++) corba[i] = Math.tanh((i / 512 - 1) * 2.6);
  sat.curve = corba; sat.oversample = '2x'; comp.threshold.value = -10; comp.ratio.value = 6; comp.attack.value = 0.002; comp.release.value = 0.18; fi.gain.value = 0.62 * vol;
  bus.connect(sat).connect(comp).connect(fi).connect(surt);
  const sobre = (g: AudioParam, dt: number, atac: number, v: number, dur: number) => { g.setValueAtTime(0.0001, t + dt); g.exponentialRampToValueAtTime(v, t + dt + atac); g.exponentialRampToValueAtTime(0.0001, t + dt + atac + dur); };
  const n = (dt: number, tipus: BiquadFilterType, f0: number, f1: number, q: number, dur: number, v: number, atac = 0.001) => {
    const s = c.createBufferSource(), b = c.createBiquadFilter(), g = c.createGain(); s.buffer = soroll; s.loop = true; b.type = tipus; b.Q.value = q;
    b.frequency.setValueAtTime(f0, t + dt); b.frequency.exponentialRampToValueAtTime(f1, t + dt + atac + dur); sobre(g.gain, dt, atac, v, dur);
    s.connect(b).connect(g).connect(bus); s.start(t + dt, Math.random() * 2); s.stop(t + dt + atac + dur + 0.02);
  };
  const o = (dt: number, forma: OscillatorType, f0: number, f1: number, dur: number, v: number, atac = 0.002) => {
    const s = c.createOscillator(), g = c.createGain(); s.type = forma; s.frequency.setValueAtTime(f0, t + dt); s.frequency.exponentialRampToValueAtTime(f1, t + dt + atac + dur); sobre(g.gain, dt, atac, v, dur);
    s.connect(g).connect(bus); s.start(t + dt); s.stop(t + dt + atac + dur + 0.02);
  };
  // l'espetec i el cop greu, i un segon pet més curt
  n(0, 'highpass', 1400, 900, 0.7, 0.16, 1.6); n(0, 'lowpass', 5200, 160, 0.8, 0.9, 1.3); o(0, 'sine', 135, 27, 1.3, 1.3);
  n(0.19, 'bandpass', 2600, 700, 0.8, 0.22, 1.1); o(0.19, 'sine', 95, 30, 0.6, 0.7);
  // la xapa: parcials que no afinen entre ells i que cauen
  for (const [f, v] of [[1130, 0.16], [1687, 0.13], [2390, 0.12], [3170, 0.08]]) o(0.03, 'sawtooth', f * 1.25, f * 0.62, 0.85, v, 0.02);
  // el vapor a pressió, que es va quedant sense
  n(0.1, 'highpass', 5200, 2100, 0.9, 3.4, 0.34, 0.12); n(0.12, 'bandpass', 3900, 1500, 5, 2.6, 0.4, 0.1);
  // trossos que reboten per dins del motor
  for (const [dt, f, v] of [[0.42, 1500, 0.5], [0.61, 2300, 0.36], [0.74, 1250, 0.42], [1.02, 1900, 0.26], [1.31, 2700, 0.18]]) { n(dt, 'bandpass', f, f * 0.8, 6, 0.09, v); o(dt, 'triangle', f * 0.93, f * 0.9, 0.22, v * 0.22); }
  // el motor, que perd voltes i s'ofega
  o(0.05, 'sawtooth', 420, 34, 2.8, 0.34, 0.03); o(0.05, 'sawtooth', 431, 31, 2.8, 0.26, 0.03);
  // l'alarma: dues notes que es barallen, cada cop més fluixes
  for (let i = 0; i < 7; i++) { const v = 0.2 * (1 - i * 0.11); o(0.95 + i * 0.72, 'square', 988, 980, 0.24, v, 0.006); o(1.2 + i * 0.72, 'square', 740, 735, 0.24, v, 0.006); }
  return DURA;
}
