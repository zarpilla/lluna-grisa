/**
 * «La Puntual» (models/racons.py), la barca dels racons, amb rems (1395). Comença dalt dels seus cavallets, lluny de l'aigua: «Avarar» la porta a l'aigua
 * (la pantalla en negre un moment, guio.ts) i l'Iri ja hi és asseguda, als rems. Es rema d'esquena a proa, com de debò: la barca gira cap on van les
 * tecles i avança a estrebades. Flota on la deixen; si el llac baixa i la deixa en sec, s'hi torna a avarar. Se'n baixa allà on hi ha terra a prop de
 * l'aigua (una riba, l'escala de la porta de la presa). No té física pròpia: un raig per costat diu si topa, i l'alçada del terreny, si encalla.
 */
import * as THREE from 'three/webgpu';
import RAPIER from '@dimforge/rapier3d-compat';
import type { Bruna, Entrada, Muntada } from '../bruna';

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z), Y = V(0, 1, 0);
/** Del model (racons.py, barca): proa a +z. El banc del mig, l'escàlem, on fan força els peus, la quilla i fins on s'enfonsa, i la mida del buc. */
const SEIENT = V(0, 0.86, 0.38), ESCALEM = V(0.765, 1.14, 0), PEUS = [V(0.13, 0.53, -0.3), V(-0.13, 0.53, -0.3)], QUILLA = 0.4, CALAT = 0.62, MIG = 2.1, AMPLE = 0.76;
/** El rem (racons.py, rem): on el té la mà i on és el mig de la pala, des de l'escàlem. */
const PUNY = 0.58, PALA = 1.3;
/** Els angles del rem: endavant (la pala cap a proa) quan entra, enrere quan surt; i quant s'enfonsa la pala (i, al revés, quant s'aixeca el puny). */
const ENTRA = 0.72, SURT = -0.42, DINS = Math.asin((ESCALEM.y - CALAT + 0.05) / PALA), FORA = 0.14, REPOS = { a: -0.15, b: 0.06 };
/** Sense ningú als rems, desats: als escàlems, al llarg de la barca, amb la pala a popa damunt del banc. */
const DESATS = { a: -1.48, b: 0.1 };
/** On deixa la mà (costat +x) quan el rem d'aquell costat va plegat: al genoll. */
const GENOLL = V(0.2, 1.06, -0.02);
/** Quina part de l'estrebada va amb la pala dins l'aigua. */
const TIBA = 0.42;
const VOLTA = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
const F = RAPIER.QueryFilterFlags.EXCLUDE_KINEMATIC | RAPIER.QueryFilterFlags.EXCLUDE_SENSORS;
export type Estat = 'cavallets' | 'aigua' | 'sec';

export class Barca {
  readonly grup = new THREE.Group();
  estat: Estat = 'cavallets';
  /** On és (el punt de sota la quilla, al mig) i cap on mira la proa. */
  readonly pos = new THREE.Vector3(); rumb = 0; v = 0;
  /** Per a les accions: el mig de la barca (es mou amb ella). */
  readonly on = new THREE.Vector3();
  /** Un cop de mà del corrent (la vall negada, a rem: 1657): quant multiplica la velocitat. */
  corrent = 1;
  muntada = false; private de: THREE.Vector3 | null = null; private deT = 0; private w = 0;
  /** L'estrebada: on és (0–1), si rema, i quant pesa la pose de remar. */
  private fase = 0; private rema = 0; private gir = 0; private t = 0; private balanc = new THREE.Euler();
  private rems: THREE.Group[] = []; private xoc!: RAPIER.Collider; private cos!: RAPIER.RigidBody;
  private m: Muntada = { seient: V(0, 0, 0), mans: [V(0, 0, 0), V(0, 0, 0)], pedals: [V(0, 0, 0), V(0, 0, 0)], gir: new THREE.Quaternion(), w: 0, peu: 0, terra: V(0, 0, 0), talo: [0, 0] };
  /** Quan entra i surt la pala: per al so. */
  cop: 'entra' | 'surt' | null = null;

  constructor(private mon: RAPIER.World, private bruna: Bruna, private alcada: (x: number, z: number) => number, private esLlac: (x: number, z: number) => boolean, private nivell: () => number) {}

  /** `casc` i `rem` vénen de racons.glb: el casc és a x = 20 i girat `gir`, com a racons.py; el rem, a x = 80, amb l'escàlem a l'origen. */
  munta(casc: THREE.Mesh, rem: THREE.Mesh, gir: number, x: number, lloc: THREE.Vector3): void {
    casc.rotation.y = -gir; casc.position.set(-x, 0, 0).applyAxisAngle(Y, -gir); this.grup.add(casc);
    for (const s of [1, -1]) {
      const g = new THREE.Group(), m = s > 0 ? rem : rem.clone(); m.position.set(-80, 0, 0); const dins = new THREE.Group(); dins.add(m); if (s < 0) dins.rotation.y = Math.PI;
      g.add(dins); g.position.copy(ESCALEM).setX(s * ESCALEM.x); this.grup.add(g); this.rems.push(g);
    }
    this.cos = this.mon.createRigidBody(RAPIER.RigidBodyDesc.fixed()); this.xoc = this.mon.createCollider(RAPIER.ColliderDesc.cuboid(AMPLE, 0.33, MIG).setTranslation(0, QUILLA + 0.33, 0).setFriction(0.8), this.cos); this.xoc.setEnabled(false);
    this.pos.copy(lloc); this.rumb = gir; this.posaRems(DESATS.a, DESATS.b); this.pinta(0);
  }

  /** Quanta aigua hi ha a sota d'un punt (negatiu: terra seca): fins al terreny, o fins a allò que hi hagi submergit (la cornisa de la porta de la presa). */
  /** On no s'hi pot ficar (la vall negada: el voltant de l'escola, sota el ràfec de la teulada, i la boia; 1564, 1567): quant s'hi entra (m), o 0. Com més endins, menys fons: així sempre se'n pot sortir. */
  vora: ((x: number, z: number) => number) | null = null;
  private fons(x: number, z: number, ambVora = true): number {
    if (!this.esLlac(x, z)) return -1; const dins = ambVora ? this.vora?.(x, z) ?? 0 : 0; if (dins > 0) return -dins; const n = this.nivell(), h = this.mon.castRay(new RAPIER.Ray({ x, y: n + 0.3, z }, { x: 0, y: -1, z: 0 }), 1.2, true, F, undefined, this.xoc);
    return Math.min(n - this.alcada(x, z), h ? h.timeOfImpact - 0.3 : Infinity);
  }
  private punts(p: THREE.Vector3, rumb: number) { const d = V(Math.sin(rumb), 0, Math.cos(rumb)), c = V(d.z, 0, -d.x); return [p.clone(), p.clone().addScaledVector(d, MIG - 0.3), p.clone().addScaledVector(d, -MIG + 0.3), p.clone().addScaledVector(c, AMPLE * 0.8), p.clone().addScaledVector(c, -AMPLE * 0.8)]; }
  /** La fondària més petita sota el buc. */
  private calat(p: THREE.Vector3, rumb: number, ambVora = true): number { return Math.min(...this.punts(p, rumb).map((q) => this.fons(q.x, q.z, ambVora))); }
  /** Si topa amb alguna cosa (la presa, l'escala, el moll) anant de `p` a `q`, a l'altura de la borda. */
  private topa(p: THREE.Vector3, q: THREE.Vector3, rumb: number): boolean {
    const y = this.nivell() + 0.25, dir = q.clone().sub(p).setY(0), l = dir.length(); if (l < 1e-5) return false; dir.divideScalar(l);
    const c = V(Math.cos(rumb), 0, -Math.sin(rumb)), d = V(Math.sin(rumb), 0, Math.cos(rumb));
    for (const [a, b] of [[0, MIG], [AMPLE, MIG * 0.6], [-AMPLE, MIG * 0.6], [AMPLE, -MIG * 0.6], [-AMPLE, -MIG * 0.6], [0, -MIG]]) {
      const o = p.clone().addScaledVector(c, a).addScaledVector(d, b); if (dir.dot(V(c.x * a + d.x * b, 0, c.z * a + d.z * b)) < 0) continue;      // (només els punts del costat cap on va)
      if (this.mon.castRay(new RAPIER.Ray({ x: o.x, y, z: o.z }, { x: dir.x, y: 0, z: dir.z }), l + 0.15, true, F, undefined, this.xoc)) return true;
    }
    return false;
  }

  /** «Avarar»: la treu dels cavallets (o d'on s'ha quedat en sec) i la deixa a l'aigua més propera, amb la proa cap a fora i l'Iri asseguda. Fals si no troba aigua. */
  avara(): boolean {
    const o = this.pos.clone(); let millor: THREE.Vector3 | null = null;
    for (let r = 2; r < 220 && !millor; r += 1.5) for (let k = 0; k < 48; k++) {
      const a = k / 48 * Math.PI * 2, p = o.clone().add(V(Math.sin(a) * r, 0, Math.cos(a) * r)), rumb = a;
      if (this.calat(p, rumb) > 0.45 && this.fons(p.x + Math.sin(a) * 4, p.z + Math.cos(a) * 4) > 0.45) { millor = p; this.rumb = rumb; break; }
    }
    if (!millor) return false;
    this.estat = 'aigua'; this.pos.copy(millor); this.v = 0; this.gir = 0; this.muntada = true; this.de = null; this.w = 1; this.rema = 0; this.pinta(0); this.xoc.setEnabled(false);
    this.bruna.posaBici(this.on.clone(), 1 / 60, 'barca'); this.anima(0);
    return true;
  }
  /** Si se li pot pujar: a l'aigua, i l'Iri a prop i a peu. */
  get esPotPujar(): boolean { return this.estat === 'aigua' && !this.muntada; }
  puja(): void { if (this.muntada) return; this.muntada = true; this.xoc.setEnabled(false); this.de = this.bruna.pos.clone(); this.deT = 0; this.w = 0; this.v = 0; }
  /** On pot baixar: terra ferma al costat, no gaire més amunt que la borda ni sota l'aigua. Null si no n'hi ha. */
  baixada(): THREE.Vector3 | null {
    if (!this.muntada || this.de) return null;
    const n = this.nivell(), d = V(Math.sin(this.rumb), 0, Math.cos(this.rumb)), c = V(d.z, 0, -d.x); let millor: THREE.Vector3 | null = null, dm = Infinity;
    for (const [a, b] of [[1.3, 0], [-1.3, 0], [1.3, 0.9], [-1.3, 0.9], [1.3, -0.9], [-1.3, -0.9], [0, MIG + 0.7], [0, -MIG - 0.7], [1.7, 0], [-1.7, 0]]) {
      const p = this.pos.clone().addScaledVector(c, a).addScaledVector(d, b), h = this.mon.castRay(new RAPIER.Ray({ x: p.x, y: n + 2.2, z: p.z }, { x: 0, y: -1, z: 0 }), 4, true, F, undefined, this.xoc);
      if (!h) continue; const y = n + 2.2 - h.timeOfImpact; if (y < n - 0.5 || y > n + 1.5) continue;
      // que hi càpiga dreta
      if (this.mon.castRay(new RAPIER.Ray({ x: p.x, y: y + 0.1, z: p.z }, { x: 0, y: 1, z: 0 }), 1.7, true, F, undefined, this.xoc)) continue;
      const k = Math.abs(a) + Math.abs(b) - (y > n - 0.1 ? 0.5 : 0); if (k < dm) { dm = k; millor = p.setY(y + 0.05); }
    }
    return millor;
  }
  /** Baixa al lloc `p` (de baixada()). */
  baixa(p: THREE.Vector3): void {
    this.muntada = false; this.w = 0; this.rema = 0; this.v = 0; for (const g of this.rems) g.children[0].children[0].rotation.x = 0; this.posaRems(DESATS.a, DESATS.b);
    this.bruna.rumb = Math.atan2(p.x - this.pos.x, p.z - this.pos.z); this.bruna.teletransporta(p); this.xoc.setEnabled(true); this.pinta(0);
  }
  /** Per tornar-la a posar on era (la partida desada). */
  posa(estat: Estat, p: THREE.Vector3, rumb: number): void { this.surt = null; this.estat = estat; this.pos.copy(p); this.rumb = rumb; this.xoc.setEnabled(estat !== 'cavallets'); this.pinta(0); }

  /** El corrent se l'endú, amb l'Iri a dins, a un altre lloc (quan el focus l'enxampa, 1657). */
  arrossega(p: THREE.Vector3, rumb: number): void { this.surt = null; this.pos.copy(p); this.rumb = rumb; this.v = this.gir = this.fase = this.quiet = 0; this.quietDe.copy(p); }

  /** Cada fotograma: flota, encalla o es queda on és. Si l'Iri hi va, `e` i `yaw` són les tecles i la càmera. */
  pas(dt: number, e: Entrada | null, yaw: number): void {
    this.t += dt; const M = THREE.MathUtils;
    if (this.estat !== 'cavallets') {
      // (la vora és una paret, no un fons: si en toca, no s'hi pot ficar més, però sura igual; si no, a l'amarra de l'escola s'enfonsava, 1582)
      const c = this.calat(this.pos, this.rumb, false); this.estat = c > 0.22 ? 'aigua' : 'sec';
      if (this.muntada && e && !this.de) this.rem(dt, e, yaw);
      else { this.v *= Math.exp(-dt * 0.6); if (this.v > 0.02) this.avanca(dt); }
    }
    if (this.de) {                                                       // s'hi asseu
      this.deT = Math.min(1, this.deT + dt / 0.7); const k = M.smoothstep(this.deT, 0, 1); this.w = k;
      this.bruna.posaBici(this.de.clone().lerp(this.on, k), dt, 'barca'); if (this.deT >= 1) this.de = null;
    }
    this.pinta(dt); if (this.muntada) { if (!this.de) this.bruna.posaBici(this.on.clone(), dt, 'barca'); this.anima(dt); }
    else if (this.estat !== 'cavallets') { const t = this.cos.translation(); if (Math.abs(t.x - this.pos.x) + Math.abs(t.y - this.pos.y) + Math.abs(t.z - this.pos.z) > 0.01) { this.cos.setTranslation(this.pos, true); this.cos.setRotation(this.grup.quaternion, true); } }
  }

  /** (1597) Si fa estona que rema i no es mou (la vora de l'escola no la deixa girar cap on vol, i de cara no avança), la barca s'aparta sola cap a l'aigua
   *  lliure més propera, millor cap on vol anar: on és l'aigua, cap a on mira la proa, i d'on surt. */
  private surt: { a: THREE.Vector3; rumb: number; de: THREE.Vector3; rumb0: number; t: number } | null = null;
  private quiet = 0; private quietDe = new THREE.Vector3();
  private sortida(vol: THREE.Vector3): { a: THREE.Vector3; rumb: number } | null {
    const vull = vol.lengthSq() > 0.01 ? Math.atan2(vol.x, vol.z) : this.rumb; let millor: { a: THREE.Vector3; rumb: number } | null = null, m = Infinity;
    for (let r = 0.8; r <= 8; r += 0.4) for (let k = 0; k < 32; k++) {
      const ang = k / 32 * Math.PI * 2, p = this.pos.clone().add(V(Math.sin(ang) * r, 0, Math.cos(ang) * r)), nota = r - Math.cos(VOLTA(ang - vull)) * 1.5; if (nota >= m) continue;
      const rumb = [vull, ang, this.rumb].find((q) => this.calat(p, q) > 0.45); if (rumb === undefined || this.topa(this.pos, p, ang)) continue;
      m = nota; millor = { a: p, rumb };
    }
    return millor;
  }
  private rem(dt: number, e: Entrada, yaw: number) {
    const M = THREE.MathUtils, vol = V(-Math.sin(yaw) * e.z + Math.cos(yaw) * e.x, 0, -Math.cos(yaw) * e.z - Math.sin(yaw) * e.x), vull = vol.lengthSq() > 0.01;
    if (this.surt) {
      const s = this.surt; s.t = Math.min(1, s.t + dt / Math.max(0.8, s.de.distanceTo(s.a) / 1.2)); const k = M.smoothstep(s.t, 0, 1);
      this.pos.lerpVectors(s.de, s.a, k).setY(s.de.y); this.rumb = VOLTA(s.rumb0 + VOLTA(s.rumb - s.rumb0) * k); this.v = 0; this.gir = 0;
      this.fase = (this.fase + dt) % 1; this.rema += (1 - this.rema) * (1 - Math.exp(-dt * 4));
      if (s.t >= 1) { this.surt = null; this.quiet = 0; this.quietDe.copy(this.pos); } return;
    }
    if (!vull || this.pos.distanceTo(this.quietDe) > 0.3) { this.quiet = 0; this.quietDe.copy(this.pos); }
    else if ((this.quiet += dt) > 2.2) { this.quiet = 0; const o = this.sortida(vol); if (o) this.surt = { ...o, de: this.pos.clone(), rumb0: this.rumb, t: 0 }; }
    const dif = vull ? VOLTA(Math.atan2(vol.x, vol.z) - this.rumb) : 0;
    // els rems: una estrebada cada segon i poc; corrent (Maj), més seguides
    const ritme = e.camina ? 0.75 : 1.0, abans = this.fase; this.rema += ((vull ? 1 : 0) - this.rema) * (1 - Math.exp(-dt * 4));
    if (vull || this.fase > 0.02 && this.fase < 0.98) this.fase = (this.fase + dt * ritme * (vull ? 1 : 1.6)) % 1; else this.fase = 0;
    this.cop = abans < 0.02 && this.fase >= 0.02 && vull ? 'entra' : abans < TIBA && this.fase >= TIBA ? 'surt' : null;
    const tiba = this.fase < TIBA && vull, sostre = (e.camina ? 2.0 * this.corrent : 3.5 * (0.7 + 0.3 * this.corrent)) * Math.max(0, Math.cos(dif));      // (corrent, una mica més: de l'escola a la boia hi ha 270 m, 1501)
    if (tiba) this.v += (sostre * 1.35 - this.v) * dt * 2.2 * Math.sin(Math.PI * this.fase / TIBA); this.v *= Math.exp(-dt * 0.35);
    // gira: amb un rem que tiba i l'altre que frena, també parada
    const g = vull ? M.clamp(dif * 1.4, -0.75, 0.75) : 0; this.gir += (g - this.gir) * (1 - Math.exp(-dt * 2.5));
    const r2 = VOLTA(this.rumb + this.gir * dt), ara = this.calat(this.pos, this.rumb), nou = this.calat(this.pos, r2);      // (girant, tampoc no es fica dins la vora: 1582)
    if (nou > 0.25 || nou >= ara) this.rumb = r2; else this.gir = 0;
    this.avanca(dt);
  }
  private avanca(dt: number) {
    const d = V(Math.sin(this.rumb), 0, Math.cos(this.rumb)), q = this.pos.clone().addScaledVector(d, this.v * dt), ara = this.calat(this.pos, this.rumb), nou = this.calat(q, this.rumb);
    if ((nou > 0.25 || nou > ara + 0.001) && !this.topa(this.pos, q, this.rumb)) { this.pos.copy(q); return; }
    // de cap contra una paret o una teulada: llisca cap al costat lliure i hi gira la proa a poc a poc, com la Iri a peu (1501)
    if (this.muntada) for (const a of [0.7, -0.7, 1.2, -1.2]) {
      const r = this.rumb + a, q2 = this.pos.clone().addScaledVector(V(Math.sin(r), 0, Math.cos(r)), this.v * dt * 0.6);
      if (this.calat(q2, this.rumb) > 0.25 && !this.topa(this.pos, q2, r)) { this.pos.copy(q2); this.rumb = VOLTA(this.rumb + Math.sign(a) * dt * 0.9); this.v *= Math.exp(-dt * 1.5); return; }
    }
    this.v = Math.max(0, this.v - 6 * dt) * 0.5;                    // encalla o topa: s'atura en sec
  }

  /** Quant de plegat va cada rem (1: al llarg de la barca), si al seu costat no hi cap estès: a tocar de l'escala de la porta, travessava la barana (1621). */
  private plec = [0, 0];
  private plega(dt: number): void {
    const n = this.nivell(), M = THREE.MathUtils;
    for (const [i, s] of [[0, 1], [1, -1]] as const) {
      const o = this.grup.localToWorld(ESCALEM.clone().setX(s * ESCALEM.x)); let lliure = true;
      for (const a of [ENTRA, REPOS.a, SURT]) for (const h of [0.3, 0.6]) {
        const d = V(s * Math.cos(a), 0, Math.sin(a)).applyAxisAngle(Y, this.rumb);
        if (lliure && this.mon.castRay(new RAPIER.Ray({ x: o.x, y: n + h, z: o.z }, { x: d.x, y: 0, z: d.z }), PALA + 0.45, true, F, undefined, this.xoc)) lliure = false;
      }
      this.plec[i] = M.clamp(this.plec[i] + (lliure ? -1.5 : 3) * dt, 0, 1);
    }
  }
  private posaRems(a0: number, b0: number, plec = [0, 0]) {
    for (const [i, s] of [[0, 1], [1, -1]] as const) { const k = THREE.MathUtils.smoothstep(plec[i], 0, 1), a = a0 + (DESATS.a - a0) * k, b = b0 + (DESATS.b - b0) * k, u = V(s * Math.cos(a) * Math.cos(b), -Math.sin(b), Math.sin(a) * Math.cos(b)); this.rems[i].quaternion.setFromUnitVectors(V(s, 0, 0), u); }
  }
  private pinta(dt: number) {
    const n = this.nivell(), g = this.grup;
    if (this.estat === 'cavallets') { g.position.copy(this.pos); g.quaternion.setFromAxisAngle(Y, this.rumb); }
    else {
      // en sec, s'asseu damunt del que tingui a sota: el fang, o el replà de la porta si s'hi ha quedat a sobre quan l'aigua ha baixat
      const sec = this.estat === 'sec', yAigua = n - CALAT; let y = yAigua;
      if (sec) { const o = Math.max(n, this.pos.y + QUILLA) + 1.5, h = this.mon.castRay(new RAPIER.Ray({ x: this.pos.x, y: o, z: this.pos.z }, { x: 0, y: -1, z: 0 }), 40, true, F, undefined, this.xoc), terra = h ? o - h.timeOfImpact : this.alcada(this.pos.x, this.pos.z), yTerra = terra - QUILLA + 0.08; y = Math.max(yTerra, Math.min(yAigua, yTerra + 0.3)); }
      this.pos.y = this.pos.y ? this.pos.y + (y - this.pos.y) * Math.min(1, dt * 3 || 1) : y;
      // es gronxa una mica a l'aigua, i quan rema, cabeceja a cada estrebada
      const ona = sec ? 0 : 1, tiba = this.muntada && this.fase < TIBA ? Math.sin(Math.PI * this.fase / TIBA) * this.rema : 0;
      this.balanc.set((Math.sin(this.t * 1.3) * 0.012 + Math.sin(this.t * 2.1 + 2) * 0.007 - tiba * 0.02 - Math.min(this.v, 3) * 0.006) * ona, this.rumb, (Math.sin(this.t * 0.9 + 1) * 0.02 + Math.sin(this.t * 1.7) * 0.012 + this.gir * this.v * 0.02) * ona + (sec ? 0.05 : 0), 'YXZ');
      g.position.copy(this.pos).setY(this.pos.y + (Math.sin(this.t * 1.1) * 0.018 + Math.sin(this.t * 1.9 + 1) * 0.008) * ona); g.quaternion.setFromEuler(this.balanc);
    }
    g.updateMatrixWorld(true); this.on.copy(V(0, 0.5, SEIENT.z)).applyMatrix4(g.matrixWorld);
  }
  /** On és el mig de la pala d'un rem (estela.ts). */
  pala(i: 0 | 1, a: THREE.Vector3): THREE.Vector3 { return this.rems[i].localToWorld(a.set(i ? -PALA : PALA, -0.065, 0)); }
  /** Els rems i la pose: el cos es tira endavant quan la pala entra i enrere quan tiba. */
  private anima(dt: number) {
    const M = THREE.MathUtils, f = this.fase, r = this.rema, tiba = f < TIBA;
    const k = tiba ? M.smootherstep(f / TIBA, 0, 1) : 1 - M.smootherstep((f - TIBA) / (1 - TIBA), 0, 1);       // 0: pala endavant; 1: al pit
    const a = M.lerp(REPOS.a, M.lerp(ENTRA, SURT, k), r), entra = Math.min(M.smoothstep(f, 0, 0.06), 1 - M.smoothstep(f, TIBA - 0.06, TIBA + 0.04)), b = M.lerp(REPOS.b, M.lerp(FORA, DINS, tiba ? entra : 0), r);
    // tornant endavant, fora de l'aigua, la pala va plana (talla l'aire i no pica les ones)
    const plana = tiba ? 0 : M.smoothstep(f, TIBA + 0.04, TIBA + 0.16) * (1 - M.smoothstep(f, 0.84, 0.97)) * r;
    for (const g of this.rems) g.children[0].children[0].rotation.x = plana * 1.25;
    this.plega(dt); this.posaRems(a, b, this.plec); this.grup.updateMatrixWorld(true);
    const m = this.m; m.w = this.w; m.peu = 0; m.talo = [0, 0]; m.gir.copy(this.grup.quaternion).multiply(new THREE.Quaternion().setFromAxisAngle(Y, Math.PI));
    m.seient.copy(SEIENT).applyMatrix4(this.grup.matrixWorld); m.terra.copy(this.on);
    // (va d'esquena a proa: la seva mà i el seu peu esquerres són al costat -x de la barca, el del segon rem)
    for (const i of [0, 1] as const) { m.mans[1 - i].set(-PUNY, 0, 0).applyMatrix4(this.rems[i].children[0].matrixWorld).lerp(GENOLL.clone().setX(i ? -GENOLL.x : GENOLL.x).applyMatrix4(this.grup.matrixWorld), M.smoothstep(this.plec[i], 0, 1)); m.pedals[i].copy(PEUS[1 - i]).applyMatrix4(this.grup.matrixWorld); }
    this.bruna.animaBici(dt, m, M.lerp(1.2, M.lerp(2.6, -1.6, k), r));
  }
}
