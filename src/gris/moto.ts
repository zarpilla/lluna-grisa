/**
 * La moto de la guàrdia (1844): sense rodes, va a un pam de terra i també per sobre de l'aigua. PROVA EN CAIXES GRISES: el model és provisional.
 * Es porta com la bici: el ratolí diu cap on. Pesa i derrapa una mica (més a l'aigua), i salta quan el terra se'n va de sota. No té cos de Rapier mentre
 * va: uns raigs diuen on és el terra i si hi ha una paret al davant, i l'Iri hi va a sobre (Bruna.posaBici).
 */
import * as THREE from 'three/webgpu';
import RAPIER from '@dimforge/rapier3d-compat';
import type { Bruna, Entrada, Muntada } from '../bruna';

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z), M = THREE.MathUtils;
const VOLTA = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
const F = RAPIER.QueryFilterFlags.EXCLUDE_KINEMATIC | RAPIER.QueryFilterFlags.EXCLUDE_SENSORS;
/** A quina alçada va (m), aparcada i en marxa; i les velocitats (m/s): de passeig, a fons (Maj), i el màxim entre cases. */
const ALT = { quieta: 0.16, va: 0.42 }, VEL = { va: 10, fons: 15, poble: 8.5 }, CAU = 8, BOT = 6;
/** El que pot pujar de cop (un graó, una pedra) i mitja llargada i mitja amplada. */
const GRAO = 0.75, LLARG = 1.15, AMPLE = 0.42;
/** On va l'Iri: el cul, les mans i els peus (davant, +z). */
const SEIENT = V(0, 0.93, -0.22), MANS = [V(0.33, 1.06, 0.4), V(-0.33, 1.06, 0.4)], PEUS = [V(0.27, 0.3, 0.02), V(-0.27, 0.3, 0.02)];

export class Moto {
  readonly grup = new THREE.Group(); readonly pos = V(0, 0, 0); readonly vel = V(0, 0, 0); rumb = 0;
  readonly on = V(0, 0, 0); readonly centre = V(0, 0, 0);
  /** Si hi és (abans de sortir de la presa, no), si l'Iri hi va, i si ara és damunt de l'aigua. */
  hiEs = false; muntada = false; aLAigua = false;
  /** El que ha passat aquest fotograma, per als sons: un cop contra una paret, o la caiguda després d'un salt (m/s). */
  cop = 0; aterra = 0; /** Quant empeny (0–1). */ motor = 0;
  /** A on pot anar (main.ts): fals, i es queda on era. */
  potAnar: (p: THREE.Vector3) => boolean = () => true;
  private vy = 0; private gir = 0; private w = 0; private de: THREE.Vector3 | null = null; private deT = 0; private frena = false; private alt = ALT.quieta; private aire = 0; private t = 0;
  private cap = 0; private roll = 0; private direccio = new THREE.Group(); private cos: RAPIER.RigidBody; private xoc: RAPIER.Collider; private llums: THREE.MeshStandardNodeMaterial;
  private m: Muntada = { seient: V(0, 0, 0), mans: [V(0, 0, 0), V(0, 0, 0)], pedals: [V(0, 0, 0), V(0, 0, 0)], gir: new THREE.Quaternion(), w: 0, peu: 0, terra: V(0, 0, 0), talo: [0.1, 0.1] };

  constructor(private mon: RAPIER.World, private bruna: Bruna, private aigua: (x: number, z: number) => number, escena: THREE.Object3D) {
    this.cos = mon.createRigidBody(RAPIER.RigidBodyDesc.fixed()); this.xoc = mon.createCollider(RAPIER.ColliderDesc.cuboid(0.3, 0.42, 1.1).setTranslation(0, 0.5, 0), this.cos); this.xoc.setEnabled(false);
    const gris = new THREE.MeshStandardNodeMaterial({ color: '#8b8f92', roughness: 0.6 }), fosc = new THREE.MeshStandardNodeMaterial({ color: '#3c4043', roughness: 0.7 });
    this.llums = new THREE.MeshStandardNodeMaterial({ color: '#30383a', emissive: '#ffb066', emissiveIntensity: 0 });
    const caixa = (pare: THREE.Object3D, w: number, h: number, l: number, x: number, y: number, z: number, m: THREE.Material, rx = 0) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, l), m); o.position.set(x, y, z); o.rotation.x = rx; o.castShadow = true; pare.add(o); };
    const g = this.grup; caixa(g, 0.44, 0.3, 1.5, 0, 0.42, -0.1, gris); caixa(g, 0.34, 0.24, 0.75, 0, 0.5, 0.85, gris, 0.28); caixa(g, 0.3, 0.16, 0.85, 0, 0.76, -0.32, fosc); caixa(g, 0.34, 0.34, 0.4, 0, 0.74, 0.32, gris, -0.4); caixa(g, 0.26, 0.12, 0.5, 0, 0.78, -0.95, gris, 0.25);
    for (const s of [1, -1]) { caixa(g, 0.2, 0.12, 0.5, s * 0.3, 0.24, 0.02, fosc); caixa(g, 0.16, 0.16, 0.6, s * 0.34, 0.3, 0.72, fosc); caixa(g, 0.16, 0.16, 0.6, s * 0.34, 0.3, -0.78, fosc); }
    for (const [x, z] of [[0.34, 0.72], [-0.34, 0.72], [0.34, -0.78], [-0.34, -0.78]]) caixa(g, 0.12, 0.02, 0.5, x, 0.21, z, this.llums);
    this.direccio.position.set(0, 0.96, 0.42); caixa(this.direccio, 0.78, 0.04, 0.04, 0, 0.1, 0, fosc); caixa(this.direccio, 0.05, 0.22, 0.05, 0, 0, 0.03, fosc); g.add(this.direccio); g.visible = false; escena.add(g);
  }

  get v(): number { return Math.hypot(this.vel.x, this.vel.z); }
  get enfilant(): boolean { return !!this.de; }

  /** El que té a sota: el terra (o l'obra) que toca un raig des d'una mica més amunt, o l'aigua. */
  private sota(x: number, z: number, y: number): { y: number; aigua: boolean } {
    const h = this.mon.castRay(new RAPIER.Ray({ x, y: y + 1.3, z }, { x: 0, y: -1, z: 0 }), 90, true, F, undefined, this.xoc), t = h ? y + 1.3 - h.timeOfImpact : -Infinity, a = this.aigua(x, z);
    return a > t ? { y: a, aigua: true } : { y: h ? t : y - 90, aigua: false };
  }

  aparca(p: THREE.Vector3, rumb: number): void {
    this.hiEs = true; this.grup.visible = true; this.rumb = rumb; this.vel.set(0, 0, 0); this.vy = 0; this.gir = this.roll = 0; this.alt = ALT.quieta; this.pos.copy(p); this.pos.y = this.sota(p.x, p.z, p.y).y + this.alt; this.pinta(0); this.fixa();
  }
  private fixa() { this.cos.setTranslation(this.pos, true); this.cos.setRotation(new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), this.rumb), true); this.xoc.setEnabled(true); }
  puja(): void { if (this.muntada || !this.hiEs) return; this.muntada = true; this.frena = false; this.xoc.setEnabled(false); this.de = this.bruna.pos.clone(); this.deT = 0; this.w = 0; }
  /** On pot baixar: al costat, en terra ferma o amb l'aigua per sota del genoll. Null, si no n'hi ha. */
  baixada(): THREE.Vector3 | null {
    for (const s of [1, -1]) {
      const c = V(Math.cos(this.rumb) * s, 0, -Math.sin(this.rumb) * s), o = this.pos.clone().setY(this.pos.y + 0.7);
      if (this.mon.castRay(new RAPIER.Ray(o, c), 1.1, true, F, undefined, this.xoc)) continue;
      const p = this.pos.clone().addScaledVector(c, 0.8), h = this.mon.castRay(new RAPIER.Ray({ x: p.x, y: p.y + 0.8, z: p.z }, { x: 0, y: -1, z: 0 }), 3, true, F, undefined, this.xoc); if (!h) continue;
      p.y = p.y + 0.8 - h.timeOfImpact; if (this.aigua(p.x, p.z) - p.y > 0.6) continue; p.y += 0.04; return p;
    }
    return null;
  }
  baixa(): void { if (this.muntada && !this.de) this.frena = true; }
  /** Un salt (Espai): prou per passar l'ampit de la presa o una tanca. */
  salta(): boolean { if (!this.muntada || this.de || this.aire > 0.15 || this.frena) return false; this.vy = BOT; this.enlaira = 0.12; this.aire = 0.13; return true; }
  private enlaira = 0;
  /** L'estabilitzador: quant d'espai té al voltant (0, entre cases; 1, camp obert) i a quina velocitat pot anar per no estavellar-se. */
  espai = 1; private limit = Infinity;
  private mira(dt: number, f: THREE.Vector3) {
    const o = { x: this.pos.x, y: this.pos.y + 1, z: this.pos.z }, raig = (x: number, z: number, max: number) => { const h = this.mon.castRayAndGetNormal(new RAPIER.Ray(o, { x, y: 0, z }), max, true, F, undefined, this.xoc); return h && h.normal.y < 0.6 ? h.timeOfImpact : max; };
    let s = 0; for (let i = 0; i < 8; i++) { const a = this.rumb + i * Math.PI / 4; s += raig(Math.sin(a), Math.cos(a), 14) / 14; }
    this.espai += (s / 8 - this.espai) * (1 - Math.exp(-dt * 2.5));
    // al davant (cap on va, i una mica als costats): la velocitat de la qual encara es pot aturar
    const v = this.v, u = v > 1 ? this.vel.clone().divideScalar(v) : f; let d = 26; for (const a of [0, 0.16, -0.16]) { const c = Math.cos(a), n = Math.sin(a); d = Math.min(d, raig(u.x * c + u.z * n, u.z * c - u.x * n, 26)); }
    this.limit = d < 26 ? 2.5 + Math.sqrt(2 * 9 * Math.max(0, d - LLARG - 0.4)) : Infinity;
  }

  pas(dt: number, e: Entrada, yaw: number): void {
    this.t += dt; this.cop = this.aterra = 0; const b = this.bruna; if (!this.hiEs) return;
    if (!this.muntada) { this.motor *= Math.exp(-dt * 2); this.alt += (ALT.quieta - this.alt) * (1 - Math.exp(-dt * 2)); const s = this.sota(this.pos.x, this.pos.z, this.pos.y); this.aLAigua = s.aigua; this.pos.y += (s.y + this.alt - this.pos.y) * (1 - Math.exp(-dt * 4)); this.pinta(dt); return; }
    if (this.de) {
      this.deT = Math.min(1, this.deT + dt / 0.6); const k = M.smoothstep(this.deT, 0, 1); this.w = k; this.alt = M.lerp(ALT.quieta, ALT.va, k); this.pos.y = this.sota(this.pos.x, this.pos.z, this.pos.y).y + this.alt; this.motor = 0.35 * k;
      this.pinta(dt); b.posaBici(this.de.clone().lerp(this.pos, k), dt); this.anima(dt); if (this.deT >= 1) this.de = null; return;
    }
    // ---- Cap on vol anar: el rumb gira cap a la càmera, i la velocitat el segueix amb una mica de derrapada
    const vol = V(-Math.sin(yaw) * e.z + Math.cos(yaw) * e.x, 0, -Math.cos(yaw) * e.z - Math.sin(yaw) * e.x), vull = vol.lengthSq() > 0.01 && !this.frena, v = this.v;
    const dif = vull ? VOLTA(Math.atan2(vol.x, vol.z) - this.rumb) : 0, enrere = Math.abs(dif) > 2.1 && v > 3;
    const wMax = M.lerp(2.6, 1.5, M.clamp(v / VEL.fons, 0, 1)); this.gir += ((vull && !enrere ? M.clamp(dif * 3, -wMax, wMax) : 0) - this.gir) * (1 - Math.exp(-dt * 5)); this.rumb = VOLTA(this.rumb + this.gir * dt);
    const f = V(Math.sin(this.rumb), 0, Math.cos(this.rumb)), c = V(f.z, 0, -f.x), enTerra = this.aire < 0.12;
    let vf = this.vel.dot(f), vc = this.vel.dot(c);
    this.mira(dt, f); const poble = M.lerp(VEL.poble, VEL.fons, M.smoothstep(this.espai, 0.5, 0.85));
    const sostre = Math.min(this.limit, poble, e.camina ? VEL.va : VEL.fons) * M.clamp(1 + Math.sin(this.cap) * 0.7, 0.55, 1.2) * Math.max(0.25, Math.cos(dif));
    if (this.frena || enrere) vf -= Math.sign(vf) * Math.min(Math.abs(vf), 13 * dt); else if (vull) vf += M.clamp((sostre - vf) * (vf > this.limit ? 6 : 1.5), vf > this.limit && enTerra ? -16 : -5, e.camina ? 6 : 9) * dt; else vf *= Math.exp(-dt * 0.55);
    vc *= Math.exp(-dt * (enTerra ? (this.aLAigua ? 1.9 : 3.2) : 0.3)); this.vel.copy(f).multiplyScalar(vf).addScaledVector(c, vc);
    this.motor += ((vull ? (e.camina ? 0.65 : 1) : 0.3) - this.motor) * (1 - Math.exp(-dt * 4));
    // ---- Les parets: raigs cap on va, des del mig i els costats, baixos i alts; li treuen la velocitat cap a la paret, i hi llisca
    for (let q = 0; q < 2; q++) {
      const s = this.v; if (s < 0.05) break; const u = this.vel.clone().divideScalar(s), l = V(u.z, 0, -u.x), arriba = LLARG * Math.abs(u.dot(f)) + AMPLE * Math.abs(u.dot(c)) + 0.15; let prop: { d: number; n: THREE.Vector3 } | null = null;
      for (const a of [0, AMPLE, -AMPLE]) for (const y of [GRAO - this.alt, 1.0]) {
        const h = this.mon.castRayAndGetNormal(new RAPIER.Ray(this.pos.clone().addScaledVector(l, a).setY(this.pos.y + y), u), arriba + s * dt + 0.2, true, F, undefined, this.xoc);
        if (h && h.normal.y < 0.6 && (!prop || h.timeOfImpact < prop.d)) prop = { d: h.timeOfImpact, n: V(h.normal.x, 0, h.normal.z).normalize() };
      }
      if (!prop) break; const cap = -this.vel.dot(prop.n), pot = Math.max(0, prop.d - arriba) / Math.max(dt, 1e-3); if (cap <= pot) break;
      if (cap > 4) { this.cop = Math.max(this.cop, cap); this.vel.addScaledVector(prop.n, cap * 1.06); } else this.vel.addScaledVector(prop.n, cap - pot);
    }
    const abans = this.pos.clone(); this.pos.addScaledVector(this.vel, dt);
    // ---- L'alçada: sura damunt del que té a sota (el davant mana una mica, per pujar abans); si el terra se'n va, vola i cau
    let mig: { y: number; aigua: boolean }; const S = (d: number, l = 0) => this.sota(this.pos.x + f.x * d + c.x * l, this.pos.z + f.z * d + c.z * l, this.pos.y), dav = S(LLARG), dar = S(-LLARG);
    mig = S(0); if (!this.potAnar(this.pos) || mig.y - (abans.y - this.alt) > GRAO + 0.35) {
      // no hi pot anar: hi llisca pel costat que pugui, i si no s'atura (rebotar-hi feia tremolar)
      const alcada = (p: THREE.Vector3) => this.sota(p.x, p.z, p.y).y - (abans.y - this.alt) <= GRAO + 0.35, px = abans.clone().setX(this.pos.x), pz = abans.clone().setZ(this.pos.z), v0 = this.v;
      if (this.potAnar(px) && alcada(px)) { this.pos.copy(px); this.vel.z = 0; } else if (this.potAnar(pz) && alcada(pz)) { this.pos.copy(pz); this.vel.x = 0; } else { this.pos.copy(abans); this.vel.set(0, 0, 0); }
      this.cop = Math.max(this.cop, v0 - this.v); mig = S(0);
    }
    this.aLAigua = mig.aigua; this.alt += (ALT.va + (this.aLAigua ? 0.06 * Math.sin(this.t * 2.3) * Math.min(1, 0.3 + v / 10) : 0) - this.alt) * (1 - Math.exp(-dt * 6));
    const y0 = Math.max(mig.y, Math.min(dav.y, mig.y + 0.7) * 0.6 + mig.y * 0.4) + this.alt, sobra = this.pos.y - y0;
    this.enlaira = Math.max(0, this.enlaira - dt);
    if (sobra > 0.22 || this.enlaira > 0) { this.vy -= CAU * dt; this.aire += dt; }
    else { if (this.aire > 0.25 && this.vy < -1.5) this.aterra = -this.vy; this.aire = 0; this.vy += (-sobra * 90 - this.vy * 13) * dt; }
    this.pos.y += this.vy * dt; if (this.pos.y < mig.y + 0.12) { this.pos.y = mig.y + 0.12; this.vy = Math.max(this.vy, 0); }
    // ---- La inclinació
    const pend = this.aire > 0.05 ? M.clamp(this.vy * 0.05, -0.3, 0.2) : M.clamp(Math.atan2(Math.max(-1.2, Math.min(1.2, dav.y - dar.y)), LLARG * 2), -0.6, 0.6), tira = vull && !enrere ? M.clamp((sostre - vf) * 0.018, -0.05, 0.12) : this.frena || enrere ? -0.1 : 0;
    this.cap += (-(pend + tira) - this.cap) * (1 - Math.exp(-dt * 8)); this.roll += (M.clamp(-Math.atan(v * this.gir / 9.8) * 0.75, -0.6, 0.6) - this.roll) * (1 - Math.exp(-dt * 6));
    this.pinta(dt); b.rumb = this.rumb; b.posaBici(this.pos, dt); this.anima(dt);
    if (this.frena && this.v < 0.7) {
      this.vel.set(0, 0, 0); this.frena = false; const p = this.baixada(); if (p) { this.muntada = false; this.w = 0; this.fixa(); b.teletransporta(p); }
    }
  }

  private pinta(dt: number) {
    this.grup.position.copy(this.pos).setY(this.pos.y - 0.2 + Math.sin(this.t * 1.7) * 0.012); this.grup.rotation.set(this.cap, this.rumb, this.roll, 'YXZ'); this.direccio.rotation.y += (M.clamp(this.gir * 0.3, -0.4, 0.4) - this.direccio.rotation.y) * (1 - Math.exp(-dt * 10));
    this.llums.emissiveIntensity = this.motor * 3; this.grup.updateMatrixWorld(true); this.centre.copy(this.pos).setY(this.pos.y + 0.45); this.on.copy(this.pos).setY(this.pos.y + 0.75);
  }
  private anima(dt: number) {
    const { m, grup } = this; m.w = this.w; m.gir.copy(grup.quaternion); m.seient.copy(SEIENT).applyMatrix4(grup.matrixWorld); m.terra.copy(this.pos);
    for (const i of [0, 1] as const) { m.mans[i].copy(MANS[i]).applyMatrix4(grup.matrixWorld); m.pedals[i].copy(PEUS[i]).applyMatrix4(grup.matrixWorld); }
    this.bruna.animaBici(dt, m, 1.2 + this.motor * 0.5);
  }
}
