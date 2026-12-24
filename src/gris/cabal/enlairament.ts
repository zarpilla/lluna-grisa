/**
 * La torre de pujada de Cabal: la llançadora que carrega l'aigua i s'enlaira cap a Nimbus. Una a l'andana, plena; després, la 1 i la 2 s'hi van tornant mentre
 * la Vet és a la primera travessa (n'arriba una, carrega i se'n va). Els models: models/torre.py i models/llancadora.py.
 * El temps d'un vol és `t`, en segons des que deixa l'andana; l'arribada és el mateix camí al revés, però venint de cap a la vall.
 */
import * as THREE from 'three/webgpu';
import { llancadora } from '../llancadora';
import { carregaPeces } from '../peces';
import type { So } from '../so';
import { Vapor } from '../vapor';
import { LLOCS } from './formes';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), { smoothstep, clamp } = THREE.MathUtils;
/** El gir de la torre, on es posa la nau (sobre els patins) i els segons de cada cosa. */
export const GIR = 0.4, ANDANA = V(9.6, 20.93, 0), PREPARA = 3.4, VOL = 17, CARREGA = 34, BUIDA = 26;
const aMon = (p: THREE.Vector3) => p.clone().applyAxisAngle(V(0, 1, 0), GIR).add(LLOCS.torre);
export type Moment = 'quieta' | 'prepara' | 'puja' | 'fora' | 'baixa';

export class Enlairament {
  moment: Moment = 'quieta'; t = 0; /** Quant se sent (0–1). */ soroll = 0; readonly nau = new THREE.Group(); readonly cap = aMon(V(10.6, 0, 0)).sub(aMon(V(9.6, 0, 0)));
  /** Si es deixa sol, va fent: després d'una, en ve una altra. */
  sola = false;
  private models = ['1', '2'].map((n) => llancadora(n)); private quina = 0; private vapor: Vapor; private manega: THREE.Mesh | null = null; private llum = new THREE.MeshBasicNodeMaterial({ color: '#ffffff' }); private plega = 0; private resta = 0; private torre = new THREE.Group(); private boqueja = 0;

  constructor(private scene: THREE.Scene, private so: So) {
    this.models.forEach((m, i) => { m.rotation.y = Math.PI; m.visible = i === 0; this.nau.add(m); }); scene.add(this.nau, this.torre); this.torre.position.copy(LLOCS.torre); this.torre.rotation.y = GIR; this.vapor = new Vapor(scene, 420); this.posa();
  }
  async carrega(): Promise<THREE.Mesh> {
    const [{ andana, llums_a, manega_t }, { pila_f }] = await Promise.all([carregaPeces('torre', 'torre', ['andana', 'llums_a', 'manega_t']), carregaPeces('torre', 'pila', ['pila_f'])]);
    llums_a.material = this.llum; llums_a.castShadow = false; this.manega = manega_t; manega_t.position.y = 24.92; this.torre.add(andana, llums_a, manega_t); return pila_f;
  }
  /** On és el mig de la nau. */
  get mig(): THREE.Vector3 { return this.nau.position.clone().add(V(0, 1.7, 0)); }
  enlaira(): void { if (this.moment !== 'quieta') return; this.moment = 'prepara'; this.t = 0; }

  /** On és i com va, `t` segons després de deixar l'andana (o abans d'arribar-hi: ve de costat, i es gira). */
  private posa(): void {
    const t = Math.max(0, this.t), baixa = this.moment === 'baixa', h = t < 4 ? 0.55 * t * t : 8.8 + 4.4 * (t - 4) + 1.2 * (t - 4) ** 2, f = t < 2.6 ? 0 : 3 * (t - 2.6) ** 2, dir = baixa ? V(Math.sin(0.5), 0, Math.cos(0.5)) : this.cap;
    this.nau.position.copy(aMon(ANDANA)).add(V(0, this.moment === 'puja' || baixa ? h : 0, 0)).addScaledVector(dir, this.moment === 'puja' || baixa ? f : 0);
    const vola = this.moment === 'puja' || baixa ? 1 : 0, gira = baixa ? smoothstep(t, 1.5, 6) : 0, rumb = GIR + gira * (Math.atan2(dir.z, -dir.x) - GIR), alca = vola * (baixa ? 0.12 : 0.5) * smoothstep(t, 2.2, 6), tremola = vola * (1 - smoothstep(t, 3, 7));
    this.nau.rotation.set(0, rumb, 0); this.nau.rotateZ(alca + Math.sin(t * 5.1) * 0.012 * tremola); this.nau.rotateX(Math.sin(t * 3.7) * 0.02 * tremola); this.nau.visible = this.moment !== 'fora';
  }

  pas(dt: number, camera: THREE.Camera, vent = V()): void {
    const m = this.moment; if (m === 'prepara') { this.t += dt; if (this.t >= PREPARA) { this.moment = 'puja'; this.t = 0; } }
    else if (m === 'puja') { this.t += dt; if (this.t > VOL) { this.moment = 'fora'; this.resta = BUIDA; } }
    else if (m === 'fora' && this.sola) { if ((this.resta -= dt) < 0) { this.quina = 1 - this.quina; this.models.forEach((x, i) => { x.visible = i === this.quina; }); this.moment = 'baixa'; this.t = VOL; } }
    else if (m === 'baixa') { this.t -= dt * (this.t < 2 ? 0.55 : 0.9); if (this.t <= 0) { this.t = 0; this.moment = 'quieta'; this.resta = CARREGA; this.so.cop(70, 0.5, 0.25); } }
    else if (m === 'quieta' && this.sola) { if ((this.resta -= dt) < 0) this.enlaira(); }
    this.posa(); const { moment, t } = this, vola = moment === 'puja' || moment === 'baixa';
    // la mànega: clavada mentre carrega; plegada, abans de sortir
    const plega = moment === 'quieta' ? 0 : moment === 'prepara' ? smoothstep(t, 0.5, 1.6) : 1; this.plega += (plega - this.plega) * (1 - Math.exp(-dt * 6)); if (this.manega) this.manega.scale.y = 1 - 0.6 * this.plega;
    // els llums: quiets carregant, vermells i de pressa quan se'n va o n'arriba una
    this.boqueja += dt; const avis = moment === 'prepara' || (vola && t < 6), on = (this.boqueja * (avis ? 3 : 0.5)) % 1 < 0.5; this.llum.color.set(avis ? (on ? '#ff3a22' : '#3a0d08') : on ? '#f4f1e4' : '#8d8a80');
    // el vapor: a sota, contra la planxa, i s'obre en rotllana; després, per les dues toveres del darrere
    const forca = moment === 'prepara' ? smoothstep(t, 1.4, PREPARA) * 0.7 : vola ? 1 - 0.55 * smoothstep(t, 7, VOL) : 0, base = aMon(ANDANA), alt = this.nau.position.y - ANDANA.y; this.resten += forca * dt * (alt < 9 ? 62 : 30);
    while (this.resten > 1) {
      this.resten--; const a = Math.random() * 6.28, r = Math.random();
      if (alt < 9 && Math.random() < 0.75) { const d = V(Math.cos(a), 0, Math.sin(a)); this.vapor.bufa(base.clone().addScaledVector(d, 0.6 + r * 1.4).add(V(0, 0.25, 0)), d.multiplyScalar((4 + r * 5) * (0.35 + forca * 0.65)).add(V(0, 0.4 + Math.random() * 1.3, 0)), 0.9, 6 + 3 * r, 4.2, 0.42); }
      else { const e = Math.random() < 0.5 ? -0.7 : 0.7, q = this.nau.quaternion, k = smoothstep(alt, 4, 16); const p = V(THREE.MathUtils.lerp(Math.random() * 3 - 1.5, -2.8, k), THREE.MathUtils.lerp(0.35, 1.6, k), e).applyQuaternion(q).add(this.nau.position), v = V(-13 * k, -9 * (1 - k * 0.6), 0).applyQuaternion(q).add(V(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).multiplyScalar(1.6)); this.vapor.bufa(p, v, 0.7, 4.5 + 3 * r, 3.6, 0.4); }
    }
    this.vapor.pas(dt, camera, vent); this.soroll = clamp(forca * (vola ? 1.25 - t / VOL * 0.7 : 1), 0, 1);
  }
  private resten = 0;
  /** De cop, a mitja feina: ja se n'ha anat i en vindran d'altres (en reprendre una partida). */
  ja(): void { this.moment = 'fora'; this.resta = 12; this.sola = true; this.posa(); }
  amaga(): void { this.moment = 'fora'; this.sola = false; this.posa(); }
}
