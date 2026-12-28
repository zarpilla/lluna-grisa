/**
 * (1788) La guarda que passa: quan l'Iri surt de la casa amb la vàlvula, una guarda de la Kessel ve de la presa, mira el poble des de dalt i se'n va. S'hi ha
 * d'amagar: a dins, darrere d'una casa o lluny del feix. Si la veu, no es perd res, però queda apuntat (`passada`, desa.ts) i a la part 3 el focus va més de pressa.
 */
import * as THREE from 'three/webgpu';
import { length, positionLocal, smoothstep } from 'three/tsl';
import RAPIER from '@dimforge/rapier3d-compat';
import { carregaGlb } from './glb';
import { Motors } from './motors';

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
/** A quina alçada mira, el radi del feix a terra i quanta estona l'ha de tenir a dins per llegir-la (s). */
const ALT = 20, FEIX = 8, LLEGEIX = 0.9;
interface Parada { p: THREE.Vector3; s: number }

export class Passada {
  activa = false; vista = false;
  readonly grup = new THREE.Group();
  private motors: Motors | null = null; private con: THREE.Mesh; private taca: THREE.Mesh; private parades: Parada[] = []; private i = 0; private quieta = 0; private t = 0; private aDins = 0;
  private v = V(0, 0, 0); private rumb = 0; private on = V(0, 0, 0); private dir = V(1, 0, 0); private terra = 0;
  private raig = new RAPIER.Ray({ x: 0, y: 0, z: 0 }, { x: 0, y: -1, z: 0 });

  constructor(private escena: THREE.Scene, private mon: RAPIER.World) {
    const m = new THREE.MeshBasicNodeMaterial({ color: new THREE.Color('#ffe9bd'), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false });      // (només per fora: des de dins, el que s'ha de veure clar és el terra)
    m.opacityNode = smoothstep(-1.05, 0, positionLocal.y).mul(0.22).add(0.05) as any;
    this.con = new THREE.Mesh(new THREE.ConeGeometry(1, 1, 40, 1, true).translate(0, -0.5, 0), m); this.con.renderOrder = 5;      // (la punta, a la panxa de la guarda)
    const mt = new THREE.MeshBasicNodeMaterial({ color: new THREE.Color('#ffe2a6'), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
    mt.opacityNode = smoothstep(1, 0.9, length(positionLocal.xz)).mul(0.3) as any; this.taca = new THREE.Mesh(new THREE.CircleGeometry(1, 56).rotateX(-Math.PI / 2), mt); this.taca.scale.setScalar(FEIX); this.taca.renderOrder = 4;
    this.grup.visible = this.con.visible = this.taca.visible = false; escena.add(this.grup, this.con, this.taca);
  }
  async carrega(): Promise<void> {
    const gl = await carregaGlb.loadAsync('models/guarda.glb'); gl.scene.traverse((o) => { if (o instanceof THREE.Mesh) o.castShadow = true; });
    this.motors = new Motors(gl.scene, false); this.grup.add(gl.scene);
  }
  /** Ve de `de` (la presa) i mira al voltant de `on` (la porta de la casa). */
  comenca(on: THREE.Vector3, de: THREE.Vector3): void {
    this.activa = true; this.on.copy(on); this.terra = on.y; const d = this.dir.copy(de).sub(on).setY(0).normalize();
    this.grup.position.copy(on).addScaledVector(d, 190).setY(on.y + 55); this.rumb = Math.atan2(-d.x, -d.z); this.v.set(0, 0, 0); this.i = 0; this.quieta = 0; this.t = 0;
    this.parades = [{ p: this.a(30), s: 3.5 }, { p: this.a(0), s: 4.5 }, { p: this.a(-42), s: 2.5 }, { p: this.a(-300).setY(on.y + 90), s: 0 }];
    this.grup.visible = true;
  }
  private a(m: number): THREE.Vector3 { return this.on.clone().addScaledVector(this.dir, m).setY(this.on.y + ALT); }
  /** Quant se sent el motor (0–1). */
  so(b: THREE.Vector3): number { return this.activa ? THREE.MathUtils.clamp(1.15 - this.grup.position.distanceTo(b) / 170, 0, 1) : 0; }

  /** Cada fotograma: `cap`, el cap de l'Iri; `fora`, si és a l'aire lliure. */
  pas(dt: number, cap: THREE.Vector3, fora: boolean): 'res' | 'vista' | 'fi' {
    if (!this.activa) return 'res';
    const G = this.grup.position, q = this.parades[this.i], ultima = this.i === this.parades.length - 1; this.t += dt;
    const v = q.p.clone().sub(G).multiplyScalar(0.9).clampLength(0, ultima ? 34 : 27); this.v.lerp(v, 1 - Math.exp(-dt * 1.8)); G.addScaledVector(this.v, dt);
    const h = Math.hypot(this.v.x, this.v.z); if (h > 2) { const r = Math.atan2(this.v.x, this.v.z) - this.rumb; this.rumb += Math.atan2(Math.sin(r), Math.cos(r)) * (1 - Math.exp(-dt * 1.6)); }
    this.grup.rotation.set(0.05 + h * 0.006, this.rumb + Math.PI, 0, 'YXZ'); this.motors?.pas(dt, 0.45 + h * 0.015);
    if (Math.hypot(q.p.x - G.x, q.p.z - G.z) < 3) {
      if (ultima) { this.acaba(); return 'fi'; }
      if ((this.quieta += dt) > q.s) { this.quieta = 0; this.i++; if (this.i === 1 && fora) this.parades[1].p.set(cap.x, cap.y + ALT, cap.z); }      // (la segona parada és on era l'Iri: qui no es mou, la troba)
    }
    // el feix, dret avall fins a terra
    this.raig.origin = { x: G.x, y: G.y - 2, z: G.z }; this.raig.dir = { x: 0, y: -1, z: 0 }; const t = this.mon.castRayAndGetNormal(this.raig, 120, true, RAPIER.QueryFilterFlags.EXCLUDE_KINEMATIC);
    if (t && t.normal.y > 0.8) this.taca.quaternion.slerp(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), V(t.normal.x, t.normal.y, t.normal.z)), 1 - Math.exp(-dt * 6));      // (la taca, inclinada com el terra)
    const y = t ? G.y - 2 - t.timeOfImpact : this.terra, mira = !ultima && Math.hypot(G.x - this.on.x, G.z - this.on.z) < 95, l = G.y - 1.2 - y; this.con.visible = this.taca.visible = mira; this.taca.position.set(G.x, y + 0.06, G.z); this.con.position.set(G.x, G.y - 1.2, G.z); this.con.scale.set(FEIX * 1.06, l * 1.06, FEIX * 1.06);
    let veu = false;
    if (mira && fora && !this.vista && this.t > 4 && Math.hypot(cap.x - G.x, cap.z - G.z) < FEIX) {
      const d = cap.clone().setY(cap.y - 0.15).sub(V(G.x, G.y - 2, G.z)), n = d.length(); d.divideScalar(n); this.raig.dir = d; veu = !this.mon.castRay(this.raig, n - 0.25, true, RAPIER.QueryFilterFlags.EXCLUDE_KINEMATIC);
    }
    this.aDins = veu ? this.aDins + dt : Math.max(0, this.aDins - dt); if (this.aDins < LLEGEIX) return 'res';
    // l'ha llegida: s'hi queda a sobre una estona, i se'n va
    this.aDins = 0; this.vista = true; this.i = 2; this.quieta = 0; this.parades[2] = { p: V(cap.x, cap.y + ALT - 5, cap.z), s: 6 }; return 'vista';
  }
  private acaba(): void {
    this.activa = false; this.escena.remove(this.grup, this.con, this.taca);
    this.grup.traverse((o) => { if (o instanceof THREE.Mesh) { o.geometry.dispose(); for (const m of [o.material].flat()) { for (const x of Object.values(m)) if (x instanceof THREE.Texture) x.dispose(); m.dispose(); } } });
  }
}
