/**
 * (1830) Les dues coses petites que es mouen soles a les sales quietes de la presa (la tercera, la gota de la resclosa, és a main.ts): un llum del túnel
 * que falla de tant en tant, i el ventilador de la taula de la caseta, que mou la punta d'un paper. No es toquen, i no van mai a compàs.
 */
import * as THREE from 'three/webgpu';
import { float, positionWorld, step, uniform } from 'three/tsl';
import { vesteix } from '../portes';

/** El llum que falla: el tercer del túnel (models/sales.py en posa un cada sis metres), que es veu bé des que s'hi entra i s'hi passa per sota. El del mig quedava massa lluny. */
const FALLA_X = 54;

/** La llum de les sales és cuita: per apagar-ne un, es treu de cada punt la part que li'n toca, que baixa de mica en mica amb la distància. */
export class LlumFalla {
  private k = uniform(1); private cua: [segons: number, llum: number][] = []; private espera = 1; private aprop = false;
  /** Per a AcabatSales.zones i zonesDif. */
  readonly zones: THREE.Node<"float">; readonly zonesDif: THREE.Node<"float">;
  constructor() {
    const d: any = positionWorld.x.sub(FALLA_X), q: any = d.div(2.7), treu: any = float(1).sub(this.k);
    this.zones = float(1).sub(treu.mul(0.78).mul(q.mul(q).add(1).pow(-1.5)));
    this.zonesDif = float(1).sub(treu.mul(step(d.abs(), 1.5)));
  }
  /** Quant fa el llum que és a `x` (per als que il·luminen l'Iri). */
  factor(x: number): number { return Math.abs(x - FALLA_X) < 1 ? this.k.value as number : 1; }
  /** `x`: on és l'Iri; `clic`, el so de cada cop que s'apaga o s'encén (0–1, segons si és a prop). Fora del túnel, encès i prou. */
  actualitza(dt: number, x: number, alTunel: boolean, clic: (v: number) => void): void {
    if (!alTunel) { this.k.value = 1; this.cua = []; this.espera = 1; this.aprop = false; return; }
    // en acostar-s'hi, sempre una ratxa: corrent, el túnel es passa en un quart de minut i es podria no veure'n cap de prop
    const aprop = Math.abs(x - FALLA_X) < 6; if (aprop && !this.aprop) this.espera = 0; this.aprop = aprop;
    if (!this.cua.length && (this.espera -= dt) <= 0) {
      // una ratxa: de dues a quatre pampallugues, i de vegades es queda una estona a mig gas abans de tornar. Mai més de tres per segon, que quan s'hi passa per sota omple la pantalla
      const r = (a: number, b: number) => a + Math.random() * (b - a), n = 2 + Math.floor(Math.random() * 3);
      for (let i = 0; i < n; i++) this.cua.push([r(0.07, 0.14), 0.02], [r(0.27, 0.5), r(0.55, 1)]);
      if (Math.random() < 0.5) this.cua.push([r(0.5, 1.3), 0.14]);
      this.espera = r(2.5, 6); clic(this.prop(x));
    }
    if (this.cua.length && (this.cua[0][0] -= dt) <= 0) { this.cua.shift(); clic(this.prop(x)); }
    const vol = this.cua[0]?.[1] ?? 1, k = this.k.value as number; this.k.value = k + (vol - k) * (1 - Math.exp(-dt * (vol < k ? 45 : 22)));
  }
  private prop(x: number): number { return Math.max(0, 1 - Math.abs(x - FALLA_X) / 16); }
}

/** L'origen de caseta.py, el boixó de les aspes i cap on mira (al voltant de y); la tassa que aguanta el paper, i la mida del paper. */
const ORIGEN = new THREE.Vector3(-20, 23.2, 0), BOIXO = new THREE.Vector3(0.34, 0.985, 0.25), GIR = 0.36, TASSA = new THREE.Vector3(0.6, 0.7762, 0.55), PAPER = [0.15, 0.21] as const;

export class Ventilador {
  private aspes = new THREE.Group(); private eix = new THREE.Vector3(Math.sin(GIR), 0, Math.cos(GIR)); private paper: THREE.Mesh<THREE.PlaneGeometry>; private quiet: Float32Array; private gir = 0; private alt = 0;
  constructor(scene: THREE.Object3D) {
    this.aspes.position.copy(ORIGEN).add(BOIXO); scene.add(this.aspes); vesteix('dins', [{ nom: 'aspes', pare: this.aspes, pos: BOIXO.clone().negate(), grisos: [] }], 'caseta');
    // un paper escrit, amb una cantonada sota la tassa: la que queda lliure s'aixeca i torna a caure
    const c = document.createElement('canvas'); c.width = 192; c.height = 268; const g = c.getContext('2d')!; g.fillStyle = '#d9d1bb'; g.fillRect(0, 0, 192, 268); g.fillStyle = '#4b4f55'; g.fillRect(18, 24, 82, 7);
    for (let k = 0; k < 11; k++) g.fillRect(18, 52 + k * 17, 150 - (k * 47 % 5) * 16, 3); const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4;
    const geo = new THREE.PlaneGeometry(PAPER[0], PAPER[1], 8, 12).rotateX(-Math.PI / 2).translate(-PAPER[0] / 2 + 0.03, 0, PAPER[1] / 2 - 0.03).rotateY(-0.22); this.quiet = Float32Array.from(geo.attributes.position.array);
    this.paper = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map, roughness: 0.95, side: THREE.DoubleSide })); this.paper.position.copy(ORIGEN).add(TASSA); this.paper.receiveShadow = true; this.paper.frustumCulled = false; scene.add(this.paper);
  }
  actualitza(dt: number, t: number): void {
    this.gir -= dt * 7.5; this.aspes.quaternion.setFromAxisAngle(this.eix, this.gir);
    const vent = Math.max(0, 0.35 + 0.4 * Math.sin(t * 0.83) + 0.35 * Math.sin(t * 2.17 + 1)); this.alt += (vent - this.alt) * (1 - Math.exp(-dt * 6));
    const p = this.paper.geometry.attributes.position as THREE.BufferAttribute, q = this.quiet;
    for (let i = 0; i < p.count; i++) { const x = q[i * 3], z = q[i * 3 + 2], d = Math.max(0, Math.hypot(x, z) - 0.09) / 0.13; p.setY(i, d * d * (0.1 * this.alt + 0.006 * this.alt * Math.sin(t * 19 - d * 5))); }
    p.needsUpdate = true; this.paper.geometry.computeVertexNormals();
  }
}
