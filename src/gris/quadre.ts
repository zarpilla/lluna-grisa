/**
 * El quadre realista, amb dues maneres de suavitzar les vores: quatre mostres per píxel (la bona: aguanta cables, cordes i herba) o un repàs al final
 * sobre la imatge acabada (FXAA: amb una gràfica integrada estalvia una cinquena part del fotograma, però els fils prims es trenquen). Va amb la bona
 * fins que no s'arriba a 60 fps (Resolucio). ?vores=mostres o ?vores=fxaa la fixen.
 */
import * as THREE from 'three/webgpu';
import { convertToTexture, pass, renderOutput, vec4 } from 'three/tsl';
import { DESAT, FIX, detall, recorda } from '../detall';
import { acabaDeReprendre } from './temps';
import { fxaa } from 'three/addons/tsl/display/FXAANode.js';

export type Vores = 'mostres' | 'fxaa';

export class Quadre {
  private tub: THREE.RenderPipeline | null = null; private fixes: Vores | null; private ara: Vores = 'mostres';
  constructor(private renderer: THREE.WebGPURenderer, private scene: THREE.Scene, private camera: THREE.PerspectiveCamera, vores: string | null) {
    this.fixes = vores === 'mostres' || vores === 'fxaa' ? vores : null;
  }
  get vores(): Vores { return this.fixes ?? this.ara; }
  set vores(v: Vores) { this.ara = v; }
  /** Un cop, mentre es carrega: que canviar de l'una a l'altra no faci cap estrebada. */
  prepara(): void { const v = this.ara; this.vores = 'fxaa'; this.pinta(); this.vores = 'mostres'; this.pinta(); this.vores = v; }
  pinta(): void {
    if (this.vores === 'mostres') { this.renderer.render(this.scene, this.camera); return; }
    let t = this.tub;
    if (!t) {
      t = this.tub = new THREE.RenderPipeline(this.renderer); t.outputColorTransform = false;
      // (l'FXAA busca els contrastos tal com es veuen: va després del to i del color de pantalla)
      // (1832) opac del tot: els blens (alphaToCoverage) hi deixen l'alfa a mitges i, sense mostres, cada punt de cabell sortia més fosc o més clar
      const net = pass(this.scene, this.camera, { samples: 0 }) as any; t.outputNode = fxaa(convertToTexture(renderOutput(vec4(net.rgb, 1))));
    }
    t.render();
  }
}

/**
 * La qualitat que s'adapta, a totes les parts (1724): si la gràfica no arriba a 60 fps, primer se suavitzen les vores amb menys feina, després es treu el
 * detall que menys es nota (../detall.ts: ombres, herba, terreny) i al final es pinta més petit, i el navegador ho amplia. Puja a poc a poc quan torna a
 * anar bé. Si pintar més petit no hi fa res (el coll d'ampolla no són els píxels), torna a mida sencera i es queda amb el mínim de detall.
 */
const GRAUS = [
  { mida: 1, vores: 'mostres', menys: 0 }, { mida: 1, vores: 'fxaa', menys: 0 }, { mida: 1, vores: 'fxaa', menys: 1 },
  { mida: 0.85, vores: 'fxaa', menys: 1 }, { mida: 0.72, vores: 'fxaa', menys: 2 }, { mida: 0.6, vores: 'fxaa', menys: 2 },
] as const;
export class Resolucio {
  private i = 0; private ms: number[] = []; private bons = 0; private espera = 15; private pujava = false; private sencer = 0; private descans = 0; private base: number;
  private minim = false; private abans = 0; private torn = 0; private llums: THREE.Light[] = []; private tocades = new Set<THREE.LightShadow>();
  fixa = FIX !== null;
  /** `escenes`: on hi ha els llums amb ombra (els de la vall van a part, amb les seves cascades: atmosfera.ts). */
  constructor(private renderer: THREE.WebGPURenderer, private quadre: { vores: Vores; pinta?(): void }, private escenes: THREE.Scene[] = []) { this.base = renderer.getPixelRatio(); if (DESAT) this.posa(DESAT); (window as any).__qualitat = this; }
  get grau() { return GRAUS[this.i]; }
  private posa(i: number) {
    const { mida, vores, menys } = GRAUS[(this.i = i)]; this.quadre.vores = vores; if (this.renderer.getPixelRatio() !== this.base * mida) this.renderer.setPixelRatio(this.base * mida); this.ms.length = 0;
    if (i < 2) this.minim = false; detall.ombres = detall.herba = detall.terreny = this.minim ? 2 : menys; recorda(i);
  }
  /** El fotograma sencer d'una part: mesura el temps des de l'anterior, ajusta i pinta. */
  pinta(quieta = false): void { const ara = performance.now(), ms = ara - this.abans; this.abans = ara; this.pas(ms, quieta || acabaDeReprendre()); this.quadre.pinta!(); }
  /** Cada fotograma, abans de pintar. `ms`: el que ha trigat l'anterior; `quieta`: si ara no s'ha de mesurar (es carrega terreny, hi ha un tall…). */
  pas(ms: number, quieta: boolean): void {
    this.ombres(); if (this.fixa || quieta || document.hidden || ms > 1000) { this.ms.length = 0; return; }
    // (n'hi ha prou amb 45 fotogrames o, si va molt lent, amb segon i mig)
    this.descans = Math.max(0, this.descans - ms / 1000); this.ms.push(ms); const temps = this.ms.reduce((a, b) => a + b, 0) / 1000; if (this.ms.length < 45 && !(temps > 1.5 && this.ms.length >= 12)) return;
    // (el fotograma típic o, si és més alta, la mitjana sense les dues estrebades més llargues: quan la gràfica no arriba, sovint en surten uns quants de cop i després un de molt llarg)
    const s = this.ms.slice().sort((a, b) => a - b), menys2 = s.slice(0, -2), m = Math.max(s[Math.floor(s.length * 0.6)], menys2.reduce((a, b) => a + b, 0) / menys2.length); this.ms.length = 0;
    const pujava = this.pujava; this.pujava = false;
    if (this.i === 4 && this.sencer && m > this.sencer * 0.93) { this.sencer = 0; this.minim = true; this.posa(2); this.descans = 60; return; }
    if (m > 18.5) {
      this.bons = 0; if (pujava) this.espera = Math.min(240, this.espera * 2);             // havia pujat massa aviat
      if (this.i < GRAUS.length - 1 && !this.descans) { if (this.i === 2) this.sencer = m; else if (this.i !== 3) this.sencer = 0; this.posa(this.i === 0 && m > 34 ? 2 : this.i + 1); }      // (si va molt malament, de dos en dos)
    } else if (this.i && (this.bons += temps) > this.espera) { this.bons = 0; this.pujava = true; this.sencer = 0; this.posa(this.i - 1); }
  }
  /** Amb menys detall, les ombres dels llums es refan un de cada dos o tres fotogrames. */
  private ombres(): void {
    const cada = detall.ombres + 1; this.torn++;
    if (cada === 1) { for (const s of this.tocades) s.autoUpdate = true; this.tocades.clear(); this.llums.length = 0; return; }
    if (!this.llums.length || this.torn % 120 === 0) { this.llums = []; for (const e of this.escenes) e.traverse((o) => { const l = o as THREE.DirectionalLight; if (l.isLight && l.castShadow && l.shadow && !(l.shadow as any).shadowNode) this.llums.push(l); }); }
    this.llums.forEach((l, k) => { const s = (l as THREE.DirectionalLight).shadow; if (!l.visible || !l.intensity) return; this.tocades.add(s); s.autoUpdate = false; if ((this.torn + k) % cada === 0) s.needsUpdate = true; });
  }
}
