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
