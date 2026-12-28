/**
 * (1788) La guarda que passa: quan l'Iri surt de la casa amb la vàlvula, una guarda de la Kessel ve de la presa, mira el poble des de dalt i se'n va. S'hi ha
 * d'amagar: a dins, enganxada a una paret o lluny del feix. Si la veu, no es perd res, però queda apuntat (`passada`, desa.ts) i a la part 3 el focus va més de pressa.
 * (1814) A l'acte 2 en torna a passar una, lluny, per sobre del llac i sense aturar-se (`travessa`): aquesta no busca ningú.
 */
import * as THREE from 'three/webgpu';
import { length, positionLocal, smoothstep, uniform } from 'three/tsl';
import RAPIER from '@dimforge/rapier3d-compat';
import { carregaGlb } from './glb';
import { Motors } from './motors';

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
/** A quina alçada mira (baixa: de més amunt, una paret no tapava res), el radi del feix a terra i quanta estona l'ha de tenir a dins per llegir-la (s). */
const ALT = 14, FEIX = 8, LLEGEIX = 1.5;
/** (1814) El camí de la que creua el llac: del congost, per sobre de la presa, i a ponent (x, alçada, z). */
const LLAC: [number, number, number][] = [[400, 95, -470], [268, 52, -242], [165, 40, -185], [40, 36, -245], [-130, 42, -270], [-420, 75, -315], [-700, 170, -340]];
interface Parada { p: THREE.Vector3; s: number }

export class Passada {
  activa = false; vista = false;
  /** Creua el llac, lluny (acte 2). */ lluny = false;
  /** Quant ha llegit ja de l'Iri (0–1), i si entre l'una i l'altra hi ha alguna cosa. */ llegint = 0; tapada = false;
  private llum = uniform(1);
  readonly grup = new THREE.Group();
  private motors: Motors | null = null; private con: THREE.Mesh; private taca: THREE.Mesh; private parades: Parada[] = []; private i = 0; private quieta = 0; private t = 0; private aDins = 0;
  private v = V(0, 0, 0); private rumb = 0; private on = V(0, 0, 0); private dir = V(1, 0, 0); private terra = 0;
  private raig = new RAPIER.Ray({ x: 0, y: 0, z: 0 }, { x: 0, y: -1, z: 0 });

  constructor(private escena: THREE.Scene, private mon: RAPIER.World) {
    const m = new THREE.MeshBasicNodeMaterial({ color: new THREE.Color('#ffe9bd'), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false });      // (només per fora: des de dins, el que s'ha de veure clar és el terra)
    m.opacityNode = smoothstep(-1.05, 0, positionLocal.y).mul(0.22).add(0.05).mul(this.llum) as any;
    this.con = new THREE.Mesh(new THREE.ConeGeometry(1, 1, 40, 1, true).translate(0, -0.5, 0), m); this.con.renderOrder = 5;      // (la punta, a la panxa de la guarda)
    const mt = new THREE.MeshBasicNodeMaterial({ color: new THREE.Color('#ffe2a6'), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
    mt.opacityNode = smoothstep(1, 0.9, length(positionLocal.xz)).mul(0.3).mul(this.llum) as any; this.taca = new THREE.Mesh(new THREE.CircleGeometry(1, 56).rotateX(-Math.PI / 2), mt); this.taca.scale.setScalar(FEIX); this.taca.renderOrder = 4;
    this.grup.visible = this.con.visible = this.taca.visible = false; escena.add(this.grup, this.con, this.taca);
  }
  async carrega(): Promise<void> {
    const gl = await carregaGlb.loadAsync('models/guarda.glb'); gl.scene.traverse((o) => { if (o instanceof THREE.Mesh) o.castShadow = true; });
    this.motors = new Motors(gl.scene, false); this.grup.add(gl.scene);
  }
  /** Ve de `de` (la presa) i mira al voltant de `on` (la porta de la casa). */
  comenca(on: THREE.Vector3, de: THREE.Vector3): void {
    this.activa = true; this.lluny = false; this.on.copy(on); this.terra = on.y; const d = this.dir.copy(de).sub(on).setY(0).normalize();
    this.grup.position.copy(on).addScaledVector(d, 190).setY(on.y + 55); this.rumb = Math.atan2(-d.x, -d.z); this.v.set(0, 0, 0); this.i = 0; this.quieta = 0; this.t = 0;
    this.parades = [{ p: this.a(30), s: 3.5 }, { p: this.a(0), s: 4.5 }, { p: this.a(-42), s: 2.5 }, { p: this.a(-300).setY(on.y + 90), s: 0 }];
    this.grup.visible = true;
  }
  /** (1814) Creua el llac i se'n va. */
  travessa(): void {
    const p = LLAC.map((q) => V(...q)); this.activa = this.lluny = true; this.tapada = true; this.t = 0; this.i = 1; this.parades = p.map((q) => ({ p: q, s: 0 }));
    this.grup.position.copy(p[0]); this.v.copy(p[1]).sub(p[0]).setLength(30); this.rumb = Math.atan2(this.v.x, this.v.z); this.grup.visible = true; this.llum.value = 1;
  }
  private creua(dt: number, nivell: number): 'res' | 'fi' {
    const G = this.grup.position, q = this.parades[this.i].p; this.t += dt; this.v.lerp(q.clone().sub(G).setLength(30), 1 - Math.exp(-dt * 0.9)); G.addScaledVector(this.v, dt);
    const r = Math.atan2(this.v.x, this.v.z) - this.rumb, gir = Math.atan2(Math.sin(r), Math.cos(r)); this.rumb += gir * (1 - Math.exp(-dt * 1.6)); this.grup.rotation.set(0.2, this.rumb + Math.PI, THREE.MathUtils.clamp(-gir * 0.6, -0.35, 0.35), 'YXZ'); this.motors?.pas(dt, 0.8);
    if (G.distanceTo(q) < 40 && ++this.i >= this.parades.length) { this.acaba(); return 'fi'; }
    // el feix, a l'aigua (o a la presa): va escombrant el llac
    this.raig.origin = { x: G.x, y: G.y - 2, z: G.z }; this.raig.dir = { x: 0, y: -1, z: 0 }; const t = this.mon.castRay(this.raig, 120, true, RAPIER.QueryFilterFlags.EXCLUDE_KINEMATIC), y = Math.max(nivell, t ? G.y - 2 - t.timeOfImpact : nivell), l = G.y - 1.2 - y;
    this.con.visible = this.taca.visible = G.x < 285 && G.x > -330; this.taca.quaternion.identity(); this.taca.position.set(G.x, y + 0.12, G.z); this.con.position.set(G.x, G.y - 1.2, G.z); this.con.scale.set(FEIX * 1.06, l * 1.06, FEIX * 1.06); return 'res';
  }
  private a(m: number): THREE.Vector3 { return this.on.clone().addScaledVector(this.dir, m).setY(this.on.y + ALT); }
  /** Quant se sent el motor (0–1). */
  so(b: THREE.Vector3): number { return this.activa ? THREE.MathUtils.clamp((this.lluny ? 0.95 : 1.15) - this.grup.position.distanceTo(b) / (this.lluny ? 330 : 170), 0, 1) : 0; }

  /** Cada fotograma: `cap`, el cap de l'Iri; `fora`, si és a l'aire lliure; `nivell`, el de l'aigua. */
  pas(dt: number, cap: THREE.Vector3, fora: boolean, nivell: number): 'res' | 'vista' | 'fi' {
    if (!this.activa) return 'res';
    if (this.lluny) return this.creua(dt, nivell);
    const G = this.grup.position, q = this.parades[this.i], ultima = this.i === this.parades.length - 1; this.t += dt;
    const v = q.p.clone().sub(G).multiplyScalar(0.9).clampLength(0, ultima ? 34 : 27); this.v.lerp(v, 1 - Math.exp(-dt * 1.8)); G.addScaledVector(this.v, dt);
    const h = Math.hypot(this.v.x, this.v.z); if (h > 2) { const r = Math.atan2(this.v.x, this.v.z) - this.rumb; this.rumb += Math.atan2(Math.sin(r), Math.cos(r)) * (1 - Math.exp(-dt * 1.6)); }
    this.grup.rotation.set(0.05 + h * 0.006, this.rumb + Math.PI, 0, 'YXZ'); this.motors?.pas(dt, 0.45 + h * 0.015);
    if (Math.hypot(q.p.x - G.x, q.p.z - G.z) < 3) {
      if (ultima) { this.acaba(); return 'fi'; }
      if ((this.quieta += dt) > q.s) { this.quieta = 0; this.i++; if (this.i === 1 && fora && !this.tapada) this.parades[1].p.set(cap.x, cap.y + ALT, cap.z); }      // (la segona parada és on era l'Iri: qui no es mou, la troba. Però només si la veu: abans hi anava igual, i amagar-se darrere d'una paret no servia de res, 1813)
    }
    // el feix, dret avall fins a terra
    this.raig.origin = { x: G.x, y: G.y - 2, z: G.z }; this.raig.dir = { x: 0, y: -1, z: 0 }; const t = this.mon.castRayAndGetNormal(this.raig, 120, true, RAPIER.QueryFilterFlags.EXCLUDE_KINEMATIC);
    if (t && t.normal.y > 0.8) this.taca.quaternion.slerp(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), V(t.normal.x, t.normal.y, t.normal.z)), 1 - Math.exp(-dt * 6));      // (la taca, inclinada com el terra)
    const y = t ? G.y - 2 - t.timeOfImpact : this.terra, mira = !ultima && Math.hypot(G.x - this.on.x, G.z - this.on.z) < 95, l = G.y - 1.2 - y; this.con.visible = this.taca.visible = mira; this.taca.position.set(G.x, y + 0.06, G.z); this.con.position.set(G.x, G.y - 1.2, G.z); this.con.scale.set(FEIX * 1.06, l * 1.06, FEIX * 1.06);
    // (1813) si hi ha res entre l'una i l'altra, sigui on sigui el feix: és el que diu si l'Iri està amagada (amb mig cos tapat ja n'hi ha prou)
    this.tapada = !fora || this.tapa(G, cap);
    const veu = mira && !this.tapada && !this.vista && this.t > 4 && Math.hypot(cap.x - G.x, cap.z - G.z) < FEIX;
    this.aDins = veu ? this.aDins + dt : Math.max(0, this.aDins - dt); this.llegint = Math.min(1, this.aDins / LLEGEIX); this.llum.value = this.vista ? 1.4 : 1 + 1.1 * this.llegint;
    if (this.aDins < LLEGEIX) return 'res';
    // l'ha llegida: s'hi queda a sobre una estona, i se'n va
    this.aDins = this.llegint = 0; this.vista = true; this.i = 2; this.quieta = 0; this.parades[2] = { p: V(cap.x, cap.y + ALT - 5, cap.z), s: 6 }; return 'vista';
  }
  private tapa(de: THREE.Vector3, cap: THREE.Vector3): boolean {
    const o = V(de.x, de.y - 2, de.z), d = cap.clone().setY(cap.y - 0.6).sub(o), n = d.length(); this.raig.origin = o; this.raig.dir = d.divideScalar(n);
    return !!this.mon.castRay(this.raig, n - 0.25, true, RAPIER.QueryFilterFlags.EXCLUDE_KINEMATIC);
  }
  /** Si aquí tampoc no la veurà des d'on li queda per passar: una cantonada pot tapar ara, i d'aquí un moment, no. */
  segura(cap: THREE.Vector3, fora: boolean): boolean {
    if (!fora) return true; if (!this.tapada) return false;
    return this.parades.slice(this.i, -1).every(({ p }) => Math.hypot(cap.x - p.x, cap.z - p.z) > FEIX + 1 || this.tapa(p, cap));      // (de passada, no té temps de llegir-la)
  }
  private acaba(): void { this.activa = this.lluny = false; this.llegint = 0; this.grup.visible = this.con.visible = this.taca.visible = false; }
  /** Quan ja no n'ha de passar cap més. */
  allibera(): void {
    this.acaba(); this.escena.remove(this.grup, this.con, this.taca);
    this.grup.traverse((o) => { if (o instanceof THREE.Mesh) { o.geometry.dispose(); for (const m of [o.material].flat()) { for (const x of Object.values(m)) if (x instanceof THREE.Texture) x.dispose(); m.dispose(); } } });
  }
}
