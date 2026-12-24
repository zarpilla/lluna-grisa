/**
 * La bicicleta del poble (models/bici.py). L'Iri hi puja i hi baixa on vol, i es queda on la deixa. Gira cap on va la càmera, però a poc a poc i
 * inclinant-se: com més corre, més ampla és la volta. A les pujades perd velocitat i a les baixades en guanya. El cos és la mateixa càpsula de quan va a
 * peu (Bruna.mouBici); l'alçada i el pendent els donen dos raigs, un per roda. Els peus i les mans els posa Bruna.animaBici.
 */
import * as THREE from 'three/webgpu';
import RAPIER from '@dimforge/rapier3d-compat';
import type { Bruna, Entrada, Muntada } from '../bruna';

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
/** Mides de bici.py: radi de roda, eixos (z), pedaler, i per on gira la direcció. */
const R = 0.33, DAV = 0.56, DAR = -0.5, EIX = V(0, 0.29, -0.04), CAP = V(0, 0.615, 0.375), CAPDIR = V(0, 0.21, -0.057).normalize(), BATALLA = DAV - DAR;
const SEIENT = V(0, 0.985, -0.275), MANS = [V(0.303, 0.984, 0.135), V(-0.303, 0.984, 0.135)], PEDALS = [V(0.125, 0.122, -0.04), V(-0.125, 0.458, -0.04)];
const X = V(1, 0, 0), DESENVOLUPA = 5.2;                              // metres per volta de pedal
/** El cavallet: gira a CAVALLET i, plegat, la punta va cap enrere, arran de la tija de la cadena (bici.py). */
const CAVALLET = V(0.03, 0.27, -0.17), PLEGAT = new THREE.Quaternion().setFromUnitVectors(V(0.10, -0.215, -0.13).normalize(), V(0.05, 0.055, -0.28).normalize()), DRET = new THREE.Quaternion();
const VOLTA = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
export type Peca = 'quadre' | 'direccio' | 'roda_d' | 'roda_t' | 'bieles' | 'pedal_e' | 'pedal_d' | 'peu';

export class Bici {
  readonly grup = new THREE.Group();
  /** On és (a terra, entre les dues rodes) i cap on mira. */
  readonly pos = new THREE.Vector3(); rumb = 0; v = 0;
  /** Per a l'acció de pujar-hi (es mou amb ella). */
  readonly on = new THREE.Vector3(); readonly centre = new THREE.Vector3();
  muntada = false; pedala = false; private frena = false; private w = 0; private de: THREE.Vector3 | null = null; private deT = 0;
  private gir = 0; private pendent = 0; private roll = 0; private y = 0; private volta = 0; private rodat = 0; private peu = 1; private dir = 0; private plega = 0;
  private G = { dir: new THREE.Group(), rd: new THREE.Group(), rt: new THREE.Group(), bi: new THREE.Group(), pe: new THREE.Group(), pd: new THREE.Group(), cv: new THREE.Group() };
  private xoc: RAPIER.Collider; private cos: RAPIER.RigidBody;
  private m: Muntada = { seient: V(0, 0, 0), mans: [V(0, 0, 0), V(0, 0, 0)], pedals: [V(0, 0, 0), V(0, 0, 0)], gir: new THREE.Quaternion(), w: 0, peu: 0, terra: V(0, 0, 0), talo: [0, 0] };

  constructor(private mon: RAPIER.World, private bruna: Bruna) {
    this.cos = mon.createRigidBody(RAPIER.RigidBodyDesc.fixed()); this.xoc = mon.createCollider(RAPIER.ColliderDesc.cuboid(0.07, 0.42, 0.8).setTranslation(0, 0.46, 0), this.cos);
  }

  munta(p: Record<Peca, THREE.Mesh>): void {
    const { dir, rd, rt, bi, pe, pd, cv } = this.G, penja = (g: THREE.Group, m: THREE.Mesh, on: THREE.Vector3, pare: THREE.Object3D, restaPare = V(0, 0, 0)) => { m.position.sub(on); g.add(m); g.position.copy(on).sub(restaPare); pare.add(g); };
    this.grup.add(p.quadre); penja(dir, p.direccio, CAP, this.grup); penja(rd, p.roda_d, V(0, R, DAV), dir, CAP); penja(rt, p.roda_t, V(0, R, DAR), this.grup);
    penja(bi, p.bieles, EIX, this.grup); penja(pe, p.pedal_e, PEDALS[0], bi, EIX); penja(pd, p.pedal_d, PEDALS[1], bi, EIX); penja(cv, p.peu, CAVALLET, this.grup);
  }

  private terra(x: number, z: number, y: number): number {
    const h = this.mon.castRay(new RAPIER.Ray({ x, y: y + 1.1, z }, { x: 0, y: -1, z: 0 }), 3, true, RAPIER.QueryFilterFlags.EXCLUDE_KINEMATIC); return h ? y + 1.1 - h.timeOfImpact : y;
  }
  /** Mira on toquen les rodes: alçada i pendent. */
  private assenta(k: number) {
    const s = Math.sin(this.rumb), c = Math.cos(this.rumb), a = this.terra(this.pos.x + s * DAV, this.pos.z + c * DAV, this.pos.y), b = this.terra(this.pos.x + s * DAR, this.pos.z + c * DAR, this.pos.y);
    const p = THREE.MathUtils.clamp(Math.atan2(a - b, BATALLA), -0.75, 0.75), y = b + Math.tan(p) * -DAR; this.pendent += (p - this.pendent) * k; this.y += (y - this.y) * Math.min(1, k * 1.6);
  }
  /** La deixa dreta amb el peu, al lloc `p`. */
  aparca(p: THREE.Vector3, rumb: number): void {
    this.xoc.setEnabled(false); this.pos.copy(p); this.rumb = rumb; this.v = 0; this.gir = 0; this.dir = 0.28; this.roll = 0.11; this.plega = 0; this.y = p.y; this.assenta(1); this.assenta(1); this.pos.y = this.y; this.pinta();
    // (1584) el xoc, inclinat com la bici: en un pendent, si no, un cap quedava enlaire i l'altre colgat, i no s'hi arribava
    this.cos.setTranslation({ x: p.x, y: this.y, z: p.z }, true); const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(-this.pendent, rumb, 0, 'YXZ')); this.cos.setRotation(q, true); this.xoc.setEnabled(true);
  }

  puja(): void {
    if (this.muntada) return; this.muntada = true; this.frena = false; this.xoc.setEnabled(false); this.de = this.bruna.pos.clone(); this.deT = 0; this.w = 0; this.peu = 1; this.v = 0; this.y = this.pos.y;
  }
  /** Frena i, quan gairebé està aturada, en baixa. */
  baixa(): void { if (this.muntada && !this.de) this.frena = true; }
  /** On es queda l'Iri quan en baixa: al costat lliure (l'esquerre, si pot). */
  costat(): THREE.Vector3 {
    const esq = V(Math.cos(this.rumb), 0, -Math.sin(this.rumb)), lliure = (s: number) => !this.mon.castRay(new RAPIER.Ray({ x: this.pos.x, y: this.pos.y + 0.8, z: this.pos.z }, esq.clone().multiplyScalar(s)), 1, true, RAPIER.QueryFilterFlags.EXCLUDE_KINEMATIC);
    const s = lliure(1) || !lliure(-1) ? 1 : -1, p = this.pos.clone().addScaledVector(esq, s * 0.62); p.y = this.terra(p.x, p.z, this.pos.y) + 0.04; return p;
  }
  /** Si s'hi està enfilant (encara no hi va). */
  get enfilant(): boolean { return !!this.de; }
  private desmunta() {
    const p = this.costat();
    this.muntada = this.frena = false; this.w = 0; this.aparca(this.pos.clone().setY(this.y), this.rumb); this.bruna.rumb = this.rumb; this.bruna.teletransporta(p);
  }

  /** Cada fotograma, mentre hi va. `yaw`: cap on mira la càmera. */
  pas(dt: number, e: Entrada, yaw: number): void {
    const b = this.bruna, M = THREE.MathUtils;
    if (this.de) {                                                   // s'hi enfila
      this.deT = Math.min(1, this.deT + dt / 0.55); const k = M.smoothstep(this.deT, 0, 1); this.w = k; this.roll = M.lerp(0.11, -0.10, k); this.dir = 0.28 * (1 - k); this.plega = M.smoothstep(this.deT, 0.35, 0.8); this.pinta();
      b.posaBici(this.de.clone().lerp(this.pos, k).setY(M.lerp(this.de.y, this.y, k)), dt); this.anima(dt); if (this.deT >= 1) { this.de = null; b.posaBici(this.pos.clone().setY(this.y + 0.05), dt); } return;
    }
    const vol = V(-Math.sin(yaw) * e.z + Math.cos(yaw) * e.x, 0, -Math.cos(yaw) * e.z - Math.sin(yaw) * e.x), vull = vol.lengthSq() > 0.01 && !this.frena;
    const dif = vull ? VOLTA(Math.atan2(vol.x, vol.z) - this.rumb) : 0, enrere = Math.abs(dif) > 2.1 && this.v > 2.2;
    // el gir: com més corre, més a poc a poc; parada, gairebé no gira
    const wMax = M.lerp(2.7, 1.15, M.clamp(this.v / 9, 0, 1)) * M.clamp(0.55 + this.v / 1.6, 0, 1), volGir = vull && !enrere ? M.clamp(dif * 3.2, -wMax, wMax) : 0;
    this.gir += (volGir - this.gir) * (1 - Math.exp(-dt * 7)); this.rumb = VOLTA(this.rumb + this.gir * dt);
    // la velocitat
    // (1592) costa amunt, pedalant, el pendent ja és al sostre i no es resta un altre cop: al màxim pendent (0,75) va a 4,2 m/s, com l'Iri corrent
    const sp = Math.sin(this.pendent), sostre = Math.min(e.maxim ?? Infinity, (e.camina ? 7 : 10.5) * (e.terra ?? 1) * M.clamp(1 - sp * 0.8, 0.6, 1.3)) * Math.max(0.22, Math.cos(dif));
    this.pedala = vull && !enrere && this.v < sostre + 0.2;
    let a = this.frena || enrere ? -8 : this.pedala ? (sostre - this.v) * 1.3 + 0.4 : (vull ? -1.2 : -0.9 - this.v * 0.05) - Math.max(0, 1 - (e.terra ?? 1)) * this.v * 0.55;      // (l'herba alta frena fins i tot de baixada)
    if (a > 3.2) a = 3.2;
    this.v = M.clamp(this.v + (a - (this.v > 0.4 && (!this.pedala || sp < 0) ? sp * 5.5 : 0)) * dt, 0, 13);
    if (this.pedala) this.v = Math.max(this.v, 0.8);                  // l'empenta amb el peu (més a poc a poc, la càpsula no es mou)
    // una paret al davant: la roda hi arriba abans que el cos
    const s = Math.sin(this.rumb), c = Math.cos(this.rumb), h = this.mon.castRayAndGetNormal(new RAPIER.Ray({ x: this.pos.x, y: this.pos.y + 0.75, z: this.pos.z }, { x: s, y: Math.max(0, sp), z: c }), 1.6, true, RAPIER.QueryFilterFlags.EXCLUDE_KINEMATIC);
    // (1592) només si hi va de cara: de biaix, hi llisca (el controlador la fa córrer arran de la paret) i la roda es gira cap on llisca
    if (h && h.normal.y < 0.6 && -(h.normal.x * s + h.normal.z * c) / (Math.hypot(h.normal.x, h.normal.z) || 1) > 0.75) this.v = Math.min(this.v, Math.max(0, (h.timeOfImpact - 0.95) * 7));
    const de = b.pos.clone(); b.mouBici(dt, s * this.v, c * this.v);
    const dx = b.pos.x - de.x, dz = b.pos.z - de.z, fet = Math.hypot(dx, dz) / Math.max(dt, 1e-4); if (this.v > 1 && fet < this.v * 0.55) this.v = Math.max(0, fet, this.v - 22 * dt);      // (un sol fotograma encallat gairebé no es nota)
    if (this.v > 0.8 && fet > this.v * 0.3) { const d = VOLTA(Math.atan2(dx, dz) - this.rumb); if (Math.abs(d) > 0.08 && Math.abs(d) < 1.4) this.rumb = VOLTA(this.rumb + d * Math.min(1, dt * 5)); }
    this.pos.copy(b.pos); if (Math.abs(this.y - this.pos.y) > 1) this.y = this.pos.y; this.assenta(1 - Math.exp(-dt * 13));
    this.rodat += this.v * dt / R; if (this.pedala) this.volta += Math.max(this.v, 0.8) * dt / DESENVOLUPA * Math.PI * 2;
    // aturada, posa el peu esquerre a terra i s'hi recolza
    this.peu += ((this.v < 0.5 && !this.pedala ? 1 : 0) - this.peu) * (1 - Math.exp(-dt * 7));
    this.roll += (M.lerp(M.clamp(-Math.atan(this.v * this.gir / 9.8), -0.42, 0.42), -0.10, this.peu) - this.roll) * (1 - Math.exp(-dt * 9));
    this.dir += (M.clamp(Math.atan2(this.gir * BATALLA, Math.max(this.v, 1.4)), -0.65, 0.65) - this.dir) * (1 - Math.exp(-dt * 12));
    this.pinta(); b.rumb = this.rumb; this.anima(dt);
    if (this.frena && this.v < 0.6) this.desmunta();
  }

  private pinta() {
    const { dir, rd, rt, bi, pe, pd, cv } = this.G, g = this.grup; if (this.muntada && !this.de) this.plega = 1; g.position.set(this.pos.x, this.y, this.pos.z); g.rotation.set(-this.pendent, this.rumb, this.roll, 'YXZ');
    dir.quaternion.setFromAxisAngle(CAPDIR, this.dir); rd.quaternion.setFromAxisAngle(X, this.rodat); rt.quaternion.copy(rd.quaternion); bi.quaternion.setFromAxisAngle(X, this.volta); pe.quaternion.setFromAxisAngle(X, -this.volta); pd.quaternion.copy(pe.quaternion); cv.quaternion.slerpQuaternions(DRET, PLEGAT, this.plega);
    g.updateMatrixWorld(true); this.centre.copy(this.pos).setY(this.y + 0.55); this.on.copy(this.pos).setY(this.y + 0.9);
  }
  /** On han d'anar el cul, les mans i els peus. */
  private anima(dt: number) {
    const { m, G, grup } = this; m.w = this.w; m.peu = this.peu; m.gir.copy(grup.quaternion); m.seient.copy(SEIENT).applyMatrix4(grup.matrixWorld);
    for (const i of [0, 1] as const) {
      m.mans[i].copy(MANS[i]).sub(CAP).applyMatrix4(G.dir.matrixWorld); m.pedals[i].copy(PEDALS[i]).sub(EIX).applyMatrix4(G.bi.matrixWorld);
      m.talo[i] = -0.10 - 0.22 * Math.sin(this.volta + (i ? Math.PI : 0) + 0.5);
    }
    const esq = V(Math.cos(this.rumb), 0, -Math.sin(this.rumb)); m.terra.copy(this.pos).addScaledVector(esq, 0.30).add(V(Math.sin(this.rumb) * -0.02, 0, Math.cos(this.rumb) * -0.02)); if (this.peu > 0.02) m.terra.y = this.terra(m.terra.x, m.terra.z, this.y);
    this.bruna.animaBici(dt, m);
  }
}
