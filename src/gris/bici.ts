/**
 * La bicicleta del poble (models/bici.py). L'Iri hi puja i hi baixa on vol, i es queda on la deixa. Gira cap on va la càmera, però a poc a poc i
 * inclinant-se: com més corre, més ampla és la volta. A les pujades perd velocitat i a les baixades en guanya. El cos és la mateixa càpsula de quan va a
 * peu (Bruna.mouBici); l'alçada i el pendent els donen dos raigs, un per roda. Els peus i les mans els posa Bruna.animaBici.
 */
import * as THREE from 'three/webgpu';
import RAPIER from '@dimforge/rapier3d-compat';
import type { Bruna, Entrada, Muntada } from '../bruna';
import { S, avanca, cami, campana, gira, munta, passa, turmells, type Tram } from './munta';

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
  muntada = false; pedala = false; private frena = false; private w = 0; /** Mentre hi puja o en baixa. */ private tram: Tram | null = null; private U = munta();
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
    const h = this.mon.castRay(new RAPIER.Ray({ x, y: y + 1.1, z }, { x: 0, y: -1, z: 0 }), 3, true, RAPIER.QueryFilterFlags.EXCLUDE_KINEMATIC), t = h ? y + 1.1 - h.timeOfImpact : y; return t - y > 0.36 ? y : t;      // (1923: més amunt no és una pujada, és una paret o una caixa: la roda es queda plana)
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

  /** On es posa l'Iri per pujar-hi: al costat d'on és, a l'altura del selló. */
  lloc(): THREE.Vector3 { return this.alCostat(this.bandaDe(this.bruna.pos), 0.45, -0.12); }
  private bandaDe(p: THREE.Vector3): 1 | -1 { return (p.x - this.pos.x) * Math.cos(this.rumb) - (p.z - this.pos.z) * Math.sin(this.rumb) >= 0 ? 1 : -1; }
  private alCostat(s: number, x: number, z: number): THREE.Vector3 {
    const a = Math.sin(this.rumb), c = Math.cos(this.rumb), p = V(this.pos.x + c * s * x + a * z, this.pos.y, this.pos.z - a * s * x + c * z); p.y = this.terra(p.x, p.z, this.pos.y); return p;
  }
  puja(): void {
    if (this.muntada) return; const b = this.bruna; this.muntada = true; this.frena = false; this.xoc.setEnabled(false); this.w = 0; this.peu = 1; this.v = 0; this.y = this.pos.y;
    const s = this.bandaDe(b.pos), gir = Math.abs(VOLTA(b.rumb - this.rumb)), lluny = b.pos.distanceTo(this.alCostat(s, 0.50, -0.16));
    this.tram = { baixa: false, P: b.pos.clone(), rumb: b.rumb, peus: b.comencaMunta(), s, t: 0, prep: THREE.MathUtils.clamp(Math.max(gir / 4.5, lluny / 1.6), 0.35, 0.9), dura: 1.25 };
  }
  /** Frena i, quan gairebé està aturada, en baixa. */
  baixa(): void { if (this.muntada && !this.tram) this.frena = true; }
  /** On es queda l'Iri quan en baixa: al costat lliure (l'esquerre, si pot). */
  costat(): THREE.Vector3 {
    // (1993) hi ha de cabre dreta i tenir terra a sota: arrambada a una barana amb una màquina a l'altra banda, baixava per fora, a l'aire. Si no hi cap de costat, darrere o davant
    const esq = V(Math.cos(this.rumb), 0, -Math.sin(this.rumb)), davant = V(Math.sin(this.rumb), 0, Math.cos(this.rumb)), F = RAPIER.QueryFilterFlags.EXCLUDE_KINEMATIC, cos = new RAPIER.Capsule(0.45, 0.24);
    const hiCap = (p: THREE.Vector3) => { const c = p.clone().sub(this.pos).setY(0), l = c.length(); return !this.mon.castRay(new RAPIER.Ray({ x: this.pos.x, y: this.pos.y + 0.8, z: this.pos.z }, c.divideScalar(l)), l + 0.3, true, F)
      && !this.mon.intersectionWithShape({ x: p.x, y: p.y + 1.05, z: p.z }, { x: 0, y: 0, z: 0, w: 1 }, cos, F) && !!this.mon.castRay(new RAPIER.Ray({ x: p.x, y: this.pos.y + 0.8, z: p.z }, { x: 0, y: -1, z: 0 }), 1.7, true, F); };
    const llocs = [[1, 0], [-1, 0], [0, -1.35], [0, 1.45]].map(([s, d]) => this.pos.clone().addScaledVector(esq, s * 0.62).addScaledVector(davant, d)); for (const p of llocs) p.y = this.terra(p.x, p.z, this.pos.y) + 0.04;
    return llocs.find(hiCap) ?? llocs[2];
  }
  /** Si hi està pujant o n'està baixant (no hi va). */
  get enfilant(): boolean { return !!this.tram; }
  private desmunta() {
    const P = this.costat(); this.v = 0; this.tram = { baixa: true, P, rumb: this.rumb, peus: turmells(P, this.rumb, this.bruna.turmell - 0.04), s: this.bandaDe(P), t: 0, prep: 0.4, dura: 1.15 };
  }
  /**
   * Pujar-hi, o baixar-ne (el mateix, enrere). S'hi posa al costat, de cara endavant, agafa el manillar i s'inclina la bici cap a ella; la cama de fora
   * passa per davant del selló, per damunt del tub, que és baix (bici.py: per darrere hi ha la caixa, i s'hauria d'obrir de cames fins a un metre d'alt); es
   * queda dreta amb una cama a cada banda i s'asseu enrere. Per l'esquerra, la cama que passa és la dreta i va al pedal; per la dreta, l'esquerra, i acaba a terra.
   */
  private pasTram(dt: number, q: Tram): void {
    const M = THREE.MathUtils, b = this.bruna, { a, v, fet } = avanca(q, dt), U = this.U, s = q.s, g = this.grup, seu = S(v, 0.6, 0.96);
    this.w = seu; this.roll = M.lerp(M.lerp(0.11, -s * 0.2, S(a, 0.45, 1)), -0.10, S(v, 0.36, 0.74)); this.dir = 0.28 * (1 - S(a, 0.4, 1)); this.plega = S(v, 0, 0.22); this.peu = 1; this.pinta();
    // el cos: al costat; damunt del tub, entre el selló i el manillar; i al selló (amb w)
    const C = this.alCostat(s, 0.50, -0.16), D0 = this.alCostat(s, 0.03, 0.0), k = S(a, 0, 1);
    b.posaBici(q.P.clone().lerp(C, k).lerp(D0, S(v, 0.2, 0.6)).lerp(this.pos.clone().setY(this.y), seu), dt); b.rumb = gira(q.rumb, this.rumb, k);
    // els peus: a la preparació, una passa cada un; després, el de fora per sobre, i l'altre aguanta
    const fora = s > 0 ? 1 : 0, dins = 1 - fora, alt = b.turmell - 0.03, enTerra = (x: number, z: number) => this.alCostat(s, x, z).add(V(0, alt, 0)), quiet = enTerra(0.52, -0.13), surt = enTerra(0.37, -0.20);
    const F = U.peus[fora], D = U.peus[dins], esq = V(Math.cos(this.rumb), 0, -Math.sin(this.rumb)), davant = V(Math.sin(this.rumb), 0, Math.cos(this.rumb));
    const p = M.clamp((v - 0.04) / 0.68, 0, 1), final = (fora ? this.m.pedals[1] : enTerra(-0.3, -0.02)).clone(); if (fora) final.addScaledVector(davant, -0.12).y += 0.1;
    const L = (x: number, y: number, z: number) => g.localToWorld(V(s * x, y, z));
    F.on.copy(v > 0 ? cami([surt, L(0.24, 0.42, -0.10), L(0.10, 0.65, -0.05), L(-0.09, 0.66, -0.04), L(-0.18, 0.60, -0.06), final], M.lerp(p, S(p, 0, 1), 0.6)) : passa(q.peus[fora], surt, M.clamp(a * 2, 0, 1), 0.07));
    F.vola = campana(p, 0, 1); F.fi = S(v, 0.72, 0.9); F.pol.copy(davant).addScaledVector(esq, s * 0.1).add(V(0, 0.6, 0)).normalize(); F.punta = -0.1;
    // l'altre: s'està quiet fins que ella ja és damunt; llavors, una passa curta fins on es recolza, o al pedal
    const puja = M.clamp((v - 0.66) / 0.3, 0, 1); D.on.copy(passa(q.peus[dins], quiet, M.clamp(a * 2 - 1, 0, 1), 0.07)).y += Math.sin(Math.PI * puja) * 0.06; D.vola = 0; D.fi = S(puja, 0, 1);
    for (const f of U.peus) f.w = q.baixa ? S(a, 0, 0.3) : 1;
    // les mans, totes dues al manillar abans d'aixecar la cama; i el cos, una mica enfora, per fer-li lloc
    U.mans[dins] = S(a, 0.35, 0.9); U.mans[fora] = S(a, 0.5, 1); U.ajup = 0.16 * S(a, 0.4, 1) * (1 - S(v, 0.15, 0.5)); U.colzes = S(a, 0.3, 0.9) * (1 - seu); U.tomba = -s * 0.12 * campana(v, 0, 0.62);
    this.m.munta = U; this.anima(dt);
    if (!fet) return;
    this.tram = null; this.m.munta = null;
    if (q.baixa) { this.muntada = this.frena = false; this.w = 0; this.aparca(this.pos.clone().setY(this.y), this.rumb); b.rumb = this.rumb; b.teletransporta(q.P); }
    else b.posaBici(this.pos.clone().setY(this.y + 0.05), dt);
  }

  /** Cada fotograma, mentre hi va. `yaw`: cap on mira la càmera. */
  pas(dt: number, e: Entrada, yaw: number): void {
    const b = this.bruna, M = THREE.MathUtils;
    if (this.tram) { this.pasTram(dt, this.tram); return; }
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
    if (this.frena && this.v < 0.05 && this.peu > 0.85) this.desmunta();      // (aturada i amb el peu a terra)
  }

  private pinta() {
    const { dir, rd, rt, bi, pe, pd, cv } = this.G, g = this.grup; if (this.muntada && !this.tram) this.plega = 1; g.position.set(this.pos.x, this.y, this.pos.z); g.rotation.set(-this.pendent, this.rumb, this.roll, 'YXZ');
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
