/**
 * (1830) Les dues coses petites que es mouen soles a les sales quietes de la presa (la tercera, la gota de la resclosa, és a main.ts): un llum del túnel
 * que falla de tant en tant, i l'extractor d'humitat de la caseta. No es toquen, i no van mai a compàs.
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

/** L'extractor d'humitat de la paret de la caseta (models/caseta.py): l'origen del model, el centre de les aspes i el radi del tub. */
const ORIGEN = new THREE.Vector3(-20, 23.2, 0), CENTRE = new THREE.Vector3(0.65, 2.08, 0), RADI = 0.194;

/** Gira a poc a poc i, a contrallum, les aspes van tapant la claror que entra per la persiana de fora. */
export class Extractor {
  private aspes = new THREE.Group();
  constructor(scene: THREE.Object3D) {
    this.aspes.position.copy(ORIGEN).add(CENTRE); scene.add(this.aspes); vesteix('dins', [{ nom: 'aspes', pare: this.aspes, pos: CENTRE.clone().negate(), grisos: [] }], 'caseta');
    const claror = new THREE.Mesh(new THREE.CircleGeometry(RADI, 40), new THREE.MeshBasicMaterial({ color: 0x6e797d })); claror.position.copy(this.aspes.position).setZ(0.004); scene.add(claror);
  }
  /** El motor és vell: no va mai ben bé a la mateixa velocitat. */
  actualitza(dt: number, t: number): void { this.aspes.rotation.z -= dt * (3.4 + 0.5 * Math.sin(t * 0.7) + 0.35 * Math.sin(t * 1.9 + 1)); }
}
