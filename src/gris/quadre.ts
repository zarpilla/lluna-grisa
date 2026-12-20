/**
 * El quadre realista, amb dues maneres de suavitzar les vores: quatre mostres per píxel (la bona: aguanta cables, cordes i herba) o un repàs al final
 * sobre la imatge acabada (FXAA: amb una gràfica integrada estalvia una cinquena part del fotograma, però els fils prims es trenquen). Va amb la bona
 * fins que no s'arriba a 60 fps (Resolucio). ?vores=mostres o ?vores=fxaa la fixen.
 */
import * as THREE from 'three/webgpu';
import { convertToTexture, pass, renderOutput } from 'three/tsl';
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
  prepara(): void { this.vores = 'fxaa'; this.pinta(); this.vores = 'mostres'; }
  pinta(): void {
    if (this.vores === 'mostres') { this.renderer.render(this.scene, this.camera); return; }
    let t = this.tub;
    if (!t) {
      t = this.tub = new THREE.RenderPipeline(this.renderer); t.outputColorTransform = false;
      // (l'FXAA busca els contrastos tal com es veuen: va després del to i del color de pantalla)
      t.outputNode = fxaa(convertToTexture(renderOutput(pass(this.scene, this.camera, { samples: 0 }))));
    }
    t.render();
  }
}

/**
 * La qualitat que s'adapta: si la gràfica no arriba a 60 fps, primer se suavitzen les vores amb menys feina i després es pinta més petit, i el
 * navegador ho amplia. Puja a poc a poc quan torna a anar bé, i si al 72% va igual que sencer (el coll d'ampolla és un altre), torna a mida sencera.
 */
export class Resolucio {
  private static GRAUS = [{ mida: 1, vores: 'mostres' }, { mida: 1, vores: 'fxaa' }, { mida: 0.85, vores: 'fxaa' }, { mida: 0.72, vores: 'fxaa' }, { mida: 0.6, vores: 'fxaa' }] as const;
  private i = 0; private ms: number[] = []; private bons = 0; private espera = 15; private pujava = false; private sencer = 0; private descans = 0; private base: number;
  fixa = false;
  constructor(private renderer: THREE.WebGPURenderer, private quadre: Quadre) { this.base = renderer.getPixelRatio(); }
  get grau() { return Resolucio.GRAUS[this.i]; }
  private posa(i: number) { const { mida, vores } = Resolucio.GRAUS[(this.i = i)]; this.quadre.vores = vores; if (this.renderer.getPixelRatio() !== this.base * mida) this.renderer.setPixelRatio(this.base * mida); this.ms.length = 0; }
  /** Cada fotograma, abans de pintar. `ms`: el que ha trigat l'anterior; `quieta`: si ara no s'ha de mesurar (es carrega terreny, hi ha un tall…). */
  pas(ms: number, quieta: boolean): void {
    if (this.fixa || quieta || document.hidden || ms > 250) { this.ms.length = 0; return; }
    this.descans = Math.max(0, this.descans - ms / 1000); this.ms.push(ms); if (this.ms.length < 45) return;
    const s = this.ms.slice().sort((a, b) => a - b), m = s[Math.floor(s.length * 0.6)], temps = this.ms.reduce((a, b) => a + b, 0) / 1000; this.ms.length = 0;
    const pujava = this.pujava; this.pujava = false;
    if (this.i === 3 && this.sencer && m > this.sencer * 0.93) { this.sencer = 0; this.posa(1); this.descans = 60; return; }
    if (m > 18.5) {
      this.bons = 0; if (pujava) this.espera = Math.min(240, this.espera * 2);             // havia pujat massa aviat
      if (this.i < Resolucio.GRAUS.length - 1 && !this.descans) { this.sencer = this.i === 1 ? m : this.i === 2 ? this.sencer : 0; this.posa(this.i + 1); }
    } else if (this.i && (this.bons += temps) > this.espera) { this.bons = 0; this.pujava = true; this.sencer = 0; this.posa(this.i - 1); }
  }
}
