/**
 * Les veus gravades (prova del 2026-12-29: el pròleg i la vall fins al poble, amb les veus d'Aigua Verne). Les fa eines/veus.py, a public/veus.
 * Són netes: la ràdio de la Vet i el casc de l'Iri es fan aquí. Una línia sense gravació surt només escrita, com sempre (veus.ts).
 *   ?veus=no   sense veus
 */
import type { Alineacio } from './boca';
import { fitxer } from '../fitxers';
import { parla, sortida } from './opcions';
import { apuntaSo } from './temps';

const BASE = 'veus/aigua-verne/';
interface Fitxa { d: number; c: string; s: number[]; e: number[] }
export interface Dient { dura: number; ali: Alineacio; para(): void }

/** Les lletres que la ràdio es menja (de la primera a l'última, sense comptar aquesta) i les línies que queden a mitges. */
const FORATS: Record<string, [number, number][]> = { 'v-hola': [[0, 1]], 'pl-tall': [[9, 11]] };
const A_MITGES = new Set(['v-poble', 'pl-tall']);

export class Locucio {
  private c: AudioContext | null = null; private index: Promise<Record<string, Fitxa>>; private dades = new Map<string, Promise<ArrayBuffer | null>>();
  private net!: GainNode; private radio!: AudioNode; private casc!: AudioNode; private soroll!: AudioBuffer; private sorollG!: GainNode;

  constructor() {
    const zona = document.documentElement.dataset.zona, si = (zona === 'proleg' || zona === 'vall') && new URLSearchParams(location.search).get('veus') !== 'no';
    this.index = !si ? Promise.resolve({}) : fetch(fitxer(BASE + 'index.json')).then((r) => (r.ok ? r.json() : {})).catch(() => ({}));
    void this.index.then((x) => { for (const id in x) if (id.startsWith('pl-') === (zona === 'proleg')) this.dades.set(id, fetch(fitxer(`${BASE}${id}.mp3`)).then((r) => (r.ok ? r.arrayBuffer() : null)).catch(() => null)); });
    if (si) for (const n of ['pointerdown', 'keydown'] as const) addEventListener(n, () => { if (this.c?.state === 'suspended') void this.c.resume(); });
  }
  async te(id: string): Promise<boolean> { return id in await this.index; }

  private engega(): AudioContext {
    if (this.c) return this.c; const c = this.c = new AudioContext(); apuntaSo(c); const surt = sortida(c, 'veus');
    const filtre = (tipus: BiquadFilterType, f: number, q = 0.7, g = 0) => { const b = c.createBiquadFilter(); b.type = tipus; b.frequency.value = f; b.Q.value = q; b.gain.value = g; return b; };
    this.net = c.createGain(); this.net.connect(surt);
    // la ràdio: poca amplada, una mica saturada (els guanys, mesurats: ràdio, casc i net sonen igual de fort)
    const r0 = filtre('highpass', 420), sat = c.createWaveShaper(), corba = new Float32Array(513); for (let i = 0; i < 513; i++) corba[i] = Math.tanh((i / 256 - 1) * 2.6) / Math.tanh(2.6); sat.curve = corba;
    const r1 = c.createGain(); r1.gain.value = 0.38; r0.connect(filtre('peaking', 1700, 0.9, 5)).connect(sat).connect(filtre('highpass', 350)).connect(filtre('lowpass', 3300)).connect(r1).connect(surt); this.radio = r0;
    // el casc: tancat, amb les parets a tocar
    const k0 = filtre('lowpass', 3800), eco = c.createDelay(0.05), ecoG = c.createGain(), k1 = c.createGain(); k1.gain.value = 0.75; k1.connect(surt); eco.delayTime.value = 0.009; ecoG.gain.value = 0.35; k0.connect(filtre('peaking', 700, 1.1, 4)).connect(k1); k0.connect(eco).connect(ecoG).connect(k1); this.casc = k0;
    this.soroll = c.createBuffer(1, c.sampleRate, c.sampleRate); const d = this.soroll.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    this.sorollG = c.createGain(); this.sorollG.gain.value = 0.05; this.sorollG.connect(filtre('bandpass', 2000, 0.8)).connect(surt); return c;
  }
  /** L'estàtica d'un forat de la ràdio. */
  private estatica(c: AudioContext, t: number, s: number): void { const f = c.createBufferSource(), g = c.createGain(); f.buffer = this.soroll; f.connect(g).connect(this.sorollG); g.gain.setValueAtTime(1, t); g.gain.setTargetAtTime(0, t + s * 0.7, s * 0.12); f.start(t, Math.random() * 0.3, s); }

  /** Diu la línia i torna quant dura i els temps de cada lletra, o null si no té gravació, si ja s'ha tallat o si el navegador encara no deixa sonar res. */
  async diu(id: string, com: 'net' | 'radio' | 'casc', tallada: () => boolean = () => false): Promise<Dient | null> {
    const x = (await this.index)[id]; if (!x) return null; const dades = await this.dades.get(id); if (!dades) return null;
    const c = this.engega(); if (c.state !== 'running') { await Promise.race([c.resume(), new Promise((r) => setTimeout(r, 250))]); if ((c.state as string) !== 'running') return null; }
    let buf: AudioBuffer; try { buf = await c.decodeAudioData(dades.slice(0)); } catch { return null; } if (tallada()) return null;
    const f = c.createBufferSource(), g = c.createGain(), t = c.currentTime + 0.01; f.buffer = buf; f.connect(g).connect(com === 'radio' ? this.radio : com === 'casc' ? this.casc : this.net); g.gain.setValueAtTime(1, t);
    for (const [a, b] of FORATS[id] ?? []) { const de = t + (a ? x.s[a] : 0), fi = t + x.s[b]; g.gain.setValueAtTime(0, de); g.gain.setValueAtTime(1, fi); this.estatica(c, de, fi - de); }
    if (A_MITGES.has(id)) this.estatica(c, t + x.d, 0.45);
    f.start(t); parla(true); f.onended = () => parla(false);
    return { dura: x.d, ali: { characters: [...x.c], character_start_times_seconds: x.s, character_end_times_seconds: x.e }, para: () => { const q = c.currentTime; g.gain.cancelScheduledValues(q); g.gain.setTargetAtTime(0, q, 0.025); try { f.stop(q + 0.12); } catch { /* ja s'ha acabat */ } } };
  }
}
