/**
 * «La Puntual» (models/racons.py), la barca dels racons, amb rems (1395). Comença dalt dels seus cavallets, lluny de l'aigua: «Avarar» la porta a l'aigua
 * (la pantalla en negre un moment, guio.ts) i l'Iri hi puja des de la vora (pasTram). Es rema d'esquena a proa, com de debò: la barca gira cap on van les
 * tecles i avança a estrebades. Flota on la deixen; si el llac baixa i la deixa en sec, s'hi torna a avarar. Se'n baixa allà on hi ha terra a prop de
 * l'aigua (una riba, l'escala de la porta de la presa). No té física pròpia: un raig per costat diu si topa, i l'alçada del terreny, si encalla.
 */
import * as THREE from 'three/webgpu';
import RAPIER from '@dimforge/rapier3d-compat';
import type { Bruna, Entrada, Muntada } from '../bruna';
import { S, avanca, cami, campana, corba, gira, munta, turmells, type Tram } from './munta';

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
/** Si, des d'aquest punt (de la barca), hi ha massa tros fins al banc del mig per a una sola gambada. */
const llarga = (p: THREE.Vector3) => Math.abs(p.z) > 1.2;
/** A partir de quina alçada (des de la quilla) no hi passa la cama: s'hi salta. */
const SALT = 1.4;
/** El contorn del buc (racons.py, costat), per saber si topa amb una paret; i el que s'hi pot arribar a fregar (m). */
const CONTORN = [0, 0.7, 1.3, 1.8, 2.1].flatMap((z) => { const a = AMPLE * (1 - (z / 2.1) ** 2.6) ** 0.6; return a < 0.01 ? [[0, z], [0, -z]] : z ? [[a, z], [-a, z], [a, -z], [-a, -z]] : [[a, 0], [-a, 0]]; }), FREC = 0.03;
export type Estat = 'cavallets' | 'aigua' | 'sec';
/** D'on penja la campana (racons.py). */
const FERRO = V(0, 1.79, 1.74);
/** La campana és dins la malla del casc: en treu els triangles, sense tornar a coure el model, i els torna en una malla a part que cau al mateix lloc. */
function despenja(casc: THREE.Mesh): THREE.Mesh {
  casc.updateMatrix(); const g = casc.geometry, p = g.attributes.position, ix = g.index!, q = V(0, 0, 0), seus: number[] = [], resta: number[] = [];
  const dins = Array.from({ length: p.count }, (_, i) => { q.fromBufferAttribute(p, i).applyMatrix4(casc.matrix); return Math.abs(q.x) < 0.115 && q.y > 1.15 && q.y < 1.797 && q.z > 1.62 && q.z < 1.86; });
  for (let i = 0; i < ix.count; i += 3) { const t = [ix.getX(i), ix.getX(i + 1), ix.getX(i + 2)]; (t.every((k) => dins[k]) ? seus : resta).push(...t); }
  const nova = (l: number[]) => { const n = new THREE.BufferGeometry(); for (const k of Object.keys(g.attributes)) n.setAttribute(k, g.attributes[k]); n.setIndex(l); return n; };
  casc.geometry = nova(resta); const o = new THREE.Mesh(nova(seus), casc.material); o.castShadow = casc.castShadow; o.receiveShadow = casc.receiveShadow; o.position.copy(casc.position); o.rotation.copy(casc.rotation); return o;
}

export class Barca {
  readonly grup = new THREE.Group();
  estat: Estat = 'cavallets';
  /** On és (el punt de sota la quilla, al mig) i cap on mira la proa. */
  readonly pos = new THREE.Vector3(); rumb = 0; v = 0;
  /** Per a les accions: el mig de la barca (es mou amb ella). */
  readonly on = new THREE.Vector3();
  /** Un cop de mà del corrent (la vall negada, a rem: 1657): quant multiplica la velocitat. */
  corrent = 1;
  muntada = false; /** Mentre hi puja o en baixa. */ private tram: Tram | null = null; private w = 0;
  /** Mentre hi puja: quant van els rems a lloc, quant els té agafats, la mà que va a la borda i quant s'inclina la barca. */
  private alRem = 1; private agafa = 1; private borda = { i: 0, w: 0, on: V(0, 0, 0) }; private tomba = 0;
  /** L'estrebada: on és (0–1), si rema, i quant pesa la pose de remar. */
  private fase = 0; private rema = 0; private gir = 0; private t = 0; private balanc = new THREE.Euler();
  private rems: THREE.Group[] = []; private xoc!: RAPIER.Collider; private cos!: RAPIER.RigidBody;
  private m: Muntada = { seient: V(0, 0, 0), mans: [V(0, 0, 0), V(0, 0, 0)], pedals: [V(0, 0, 0), V(0, 0, 0)], gir: new THREE.Quaternion(), w: 0, peu: 0, terra: V(0, 0, 0), talo: [0, 0] };
  /** Quan entra i surt la pala: per al so. */
  cop: 'entra' | 'surt' | null = null;

  /** (1886) La campana, amb el batall i la corda, penjada del seu ferro; i quant fa que l'han tocada (s). */
  private campana = new THREE.Group(); private campanaT = Infinity;
  tocaCampana(): void { this.campanaT = 0; }

  constructor(private mon: RAPIER.World, private bruna: Bruna, private alcada: (x: number, z: number) => number, private esLlac: (x: number, z: number) => boolean, private nivell: () => number) {}

  /** `casc` i `rem` vénen de racons.glb: el casc és a x = 20 i girat `gir`, com a racons.py; el rem, a x = 80, amb l'escàlem a l'origen. */
  munta(casc: THREE.Mesh, rem: THREE.Mesh, gir: number, x: number, lloc: THREE.Vector3): void {
    casc.rotation.y = -gir; casc.position.set(-x, 0, 0).applyAxisAngle(Y, -gir); this.grup.add(casc);
    { const o = despenja(casc); o.position.sub(FERRO); this.campana.position.copy(FERRO); this.campana.add(o); this.grup.add(this.campana); }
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

  /** (1856) Quant entra el contorn del buc a una paret (m), amb la barca a `p` i de cara a `rumb`, i cap on n'hauria de sortir. `topa` només mira cap on avança: girant, o quan
   *  s'aparta sola, la proa i la popa hi entraven. */
  private fica(p: THREE.Vector3, rumb: number): { d: number; surt: THREE.Vector3 } {
    const n = this.nivell(), s = Math.sin(rumb), c = Math.cos(rumb), pitjor = { d: 0, surt: V(0, 0, 0) };
    for (const [a, b] of CONTORN) {
      const x = a * c + b * s, z = -a * s + b * c, l = Math.hypot(x, z);
      for (const h of [0.1, 0.55]) {
        const t = this.mon.castRayAndGetNormal(new RAPIER.Ray({ x: p.x, y: n + h, z: p.z }, { x: x / l, y: 0, z: z / l }), l, true, F, undefined, this.xoc); if (!t) continue;
        const fora = V(t.normal.x, 0, t.normal.z); if (fora.lengthSq() < 0.05) fora.set(-x, 0, -z); fora.normalize(); if (fora.x * x + fora.z * z > 0) fora.negate();
        const d = (l - t.timeOfImpact) * Math.abs(fora.x * x + fora.z * z) / l; if (d > pitjor.d) { pitjor.d = d; pitjor.surt = fora; }
      }
    }
    return pitjor;
  }
  /** El lloc més a prop de `p` on el buc hi cap, empès per les parets que toca (o null). */
  private aparta(p: THREE.Vector3, rumb: number): THREE.Vector3 | null {
    const q = p.clone(); for (let i = 0; i < 4; i++) { const f = this.fica(q, rumb); if (f.d <= FREC) return q; q.addScaledVector(f.surt, f.d + 0.01); }
    return this.fica(q, rumb).d <= FREC ? q : null;
  }

  /** «Avarar»: la treu dels cavallets (o d'on s'ha quedat en sec) i la deixa a l'aigua més propera, amb la proa cap a fora i l'Iri que hi puja. Fals si no troba aigua. */
  avara(): boolean {
    const o = this.pos.clone(); let millor: THREE.Vector3 | null = null;
    for (let r = 2; r < 220 && !millor; r += 1.5) for (let k = 0; k < 48; k++) {
      const a = k / 48 * Math.PI * 2, p = o.clone().add(V(Math.sin(a) * r, 0, Math.cos(a) * r)), rumb = a;
      if (this.calat(p, rumb) > 0.45 && this.fons(p.x + Math.sin(a) * 4, p.z + Math.cos(a) * 4) > 0.45) { millor = p; this.rumb = rumb; break; }
    }
    if (!millor) return false;
    this.estat = 'aigua'; this.pos.copy(millor); this.v = 0; this.gir = 0; this.muntada = true; this.tram = null; this.w = 1; this.rema = 0; this.pinta(0); this.xoc.setEnabled(false);
    // si al costat s'hi toca de peus, l'Iri hi és dreta, amb l'aigua fins a la cuixa, i hi puja (quan la pantalla torna); si no, ja hi seu
    const P = this.llocs(0.85)[0]; if (P) { this.bruna.rumb = Math.atan2(this.pos.x - P.x, this.pos.z - P.z); this.bruna.teletransporta(P); this.enfila(P, this.bruna.rumb, 0.6); return true; }
    this.bruna.posaBici(this.on.clone(), 1 / 60, 'barca'); this.anima(0);
    return true;
  }
  /** Si se li pot pujar: a l'aigua, i l'Iri a prop i a peu. */
  get esPotPujar(): boolean { return this.estat === 'aigua' && !this.muntada; }
  /** Si hi està pujant o n'està baixant. */
  get enfilant(): boolean { return !!this.tram || !!this.ronda || !!this.surt?.baixa; }
  /** Des d'on hi puja: el lloc de la vora més a prop d'ella. Null si no n'hi ha cap a la seva altura (llavors, des d'on és). */
  llocPuja(): THREE.Vector3 | null {
    if (this.aLaBoia(this.bruna.pos) && this.pos.distanceTo(this.pas_!.on) < 0.8) return this.pas_!.dalt.clone();
    const p = this.bruna.pos, d = (q: THREE.Vector3) => Math.hypot(q.x - p.x, q.z - p.z); return this.llocs(0.85, 2.4).map((q) => this.aLaVora(q)).filter((q) => Math.abs(q.y - p.y) < 0.6 && d(q) < 2.2).sort((a, b) => d(a) - d(b))[0] ?? null;
  }
  /** Si `q` és dalt d'una teulada (s'hi ha de saltar), el mateix però arran del ràfec: el primer lloc, anant de la barca cap allà, que ja és a aquella alçada. */
  private aLaVora(q: THREE.Vector3): THREE.Vector3 {
    if (q.y < this.pos.y + SALT) return q; const d = q.clone().sub(this.pos).setY(0), l = d.length(); d.divideScalar(l);
    for (let r = 0.3; r < l; r += 0.1) {
      const p = this.pos.clone().addScaledVector(d, r), h = this.mon.castRay(new RAPIER.Ray({ x: p.x, y: q.y + 0.5, z: p.z }, { x: 0, y: -1, z: 0 }), 0.8, true, F, undefined, this.xoc);
      if (h) return p.addScaledVector(d, 0.3).setY(q.y);
    }
    return q;
  }
  puja(): void { if (!this.muntada) this.enfila(this.bruna.pos.clone(), this.bruna.rumb, 0); }
  private enfila(P: THREE.Vector3, rumb: number, espera: number): void {
    this.muntada = true; this.xoc.setEnabled(false); this.w = 0; this.v = 0; this.gir = 0; this.rema = 0; this.fase = 0;
    this.tram = { baixa: false, P, rumb, peus: espera ? turmells(P, rumb, this.bruna.turmell) : this.bruna.comencaMunta(), s: this.banda(P), t: -espera, prep: 0.2, dura: llarga(this.grup.worldToLocal(P.clone())) ? 2.4 : 1.8 };
  }
  /** De quin costat (de qui hi seu, d'esquena a proa) és un punt: 1, a la seva esquerra. */
  private banda(p: THREE.Vector3): 1 | -1 { return this.grup.worldToLocal(p.clone()).x <= 0 ? 1 : -1; }
  /** On pot baixar: terra ferma al costat, no gaire més amunt que la borda; si cal, mullant-se fins al genoll. Null si no n'hi ha. */
  baixada(): THREE.Vector3 | null {
    if (!this.muntada || this.enfilant) return null; const p = this.llocs(0.65)[0] ?? null; this.acosta = null; if (p) { this.riba = null; return this.aLaBoia(p) ? this.pas_!.dalt.clone() : p; }
    if (this.t - this.ribaT > 0.35 || this.t < this.ribaT) { this.ribaT = this.t; this.riba = this.cercaRiba(); }
    if (this.riba) this.acosta = this.riba; return this.riba?.p ?? null;
  }
  /** (1825) No cal arribar just al lloc: si a prop (uns 3 m) hi ha una riba o un graó on baixar, la barca s'hi arrima sola i llavors en baixa. */
  private acosta: { a: THREE.Vector3; rumb: number; p: THREE.Vector3 } | null = null; private riba: Barca['acosta'] = null; private ribaT = -1;
  private cercaRiba(): Barca['acosta'] {
    const n = this.nivell(), terra = (x: number, z: number) => { const h = this.mon.castRay(new RAPIER.Ray({ x, y: n + 2.2, z }, { x: 0, y: -1, z: 0 }), 2.85, true, F, undefined, this.xoc); return !!h; };
    let hiHa = false; for (let k = 0; k < 16 && !hiHa; k++) for (const r of [2.6, 4.2]) if (terra(this.pos.x + Math.sin(k * Math.PI / 8) * r, this.pos.z + Math.cos(k * Math.PI / 8) * r)) { hiHa = true; break; }
    if (!hiHa) return null; let frega: Barca['acosta'] = null;
    for (let r = 0.5; r <= 3.1; r += 0.5) for (let k = 0; k < 16; k++) {
      const ang = this.rumb + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * Math.PI / 8, a = this.pos.clone().add(V(Math.sin(ang) * r, 0, Math.cos(ang) * r)); if (this.calat(a, this.rumb) < 0.4 || this.topa(this.pos, a, this.rumb)) continue;
      const p = this.llocs(0.65, 1.5, a)[0]; if (!p || this.aLaBoia(p)) continue;
      if (this.camiNet(a, this.rumb)) return { a, rumb: this.rumb, p }; frega ??= { a, rumb: this.rumb, p };      // (1856: millor un lloc on el buc no toqui la paret)
    }
    return frega;
  }
  /** La boia (negada.ts): té barana i només s'hi puja per un pas. On s'amarra la barca, amb quin gir, i on queda dreta l'Iri, a dalt. */
  pas_: { centre: THREE.Vector3; radi: number; on: THREE.Vector3; gir: number; dalt: THREE.Vector3 } | null = null;
  private aLaBoia(p: THREE.Vector3): boolean { const b = this.pas_; return !!b && Math.hypot(p.x - b.centre.x, p.z - b.centre.z) < b.radi + 0.2; }
  /** Baixant a la boia des d'un altre costat, la barca hi fa la volta tota sola, de costat, fins al pas; llavors, en baixa. */
  private ronda: { a0: number; da: number; r0: number; r1: number; d0: number; cap: number; t: number; dura: number } | null = null;
  private atraca(): boolean {
    const b = this.pas_!, x = this.pos.x - b.centre.x, z = this.pos.z - b.centre.z, X = b.on.x - b.centre.x, Z = b.on.z - b.centre.z, a0 = Math.atan2(x, z), da = VOLTA(Math.atan2(X, Z) - a0), r0 = Math.hypot(x, z), r1 = Math.hypot(X, Z);
    if (Math.abs(da) * r1 < 0.25 && Math.abs(r0 - r1) < 0.25 && Math.abs(Math.sin(this.rumb - b.gir)) < 0.15) return false;
    // de cara cap on va; si és a tocar, com quedi més a prop de com està
    const tang = (s: number) => a0 + s * Math.PI / 2, cap = Math.abs(da) * r1 > 1.5 ? Math.sign(da) : Math.abs(VOLTA(this.rumb - tang(1))) < Math.PI / 2 ? 1 : -1, d0 = VOLTA(this.rumb - tang(cap));
    this.ronda = { a0, da, r0, r1, d0, cap, t: 0, dura: Math.max(0.8, Math.abs(da) * r1 / 1.7, Math.abs(d0) / 1.1, Math.abs(r0 - r1) / 1.2) }; return true;
  }
  private pasRonda(dt: number, o: NonNullable<Barca['ronda']>): void {
    const b = this.pas_!; o.t = Math.min(1, o.t + dt / o.dura); const k = S(o.t, 0, 1), a = o.a0 + o.da * k, gir = o.d0 * (1 - S(o.t, 0, 0.6));
    // primer es posa de costat, i després s'hi arrima; mentre gira, prou lluny perquè ni la proa ni la popa no es fiquin a la boia
    const lliure = b.radi + 0.35 + MIG * Math.abs(Math.sin(gir)), r = Math.max(o.r0 + (o.r1 - o.r0) * S(o.t, 0.35, 1), o.r0 + (lliure - o.r0) * S(o.t, 0, 0.12));
    this.pos.set(b.centre.x + Math.sin(a) * r, this.pos.y, b.centre.z + Math.cos(a) * r); this.rumb = VOLTA(a + o.cap * Math.PI / 2 + gir); this.v = this.gir = 0;
    const abans = this.fase; this.fase = (this.fase + dt) % 1; this.rema += ((o.t < 0.85 ? 1 : 0) - this.rema) * (1 - Math.exp(-dt * 4)); this.cop = abans < 0.02 && this.fase >= 0.02 ? 'entra' : abans < TIBA && this.fase >= TIBA ? 'surt' : null;
    if (o.t >= 1) { this.ronda = null; this.fase = 0; this.baixa(b.dalt.clone()); }
  }
  /** Els llocs del voltant on es pot estar dreta, amb l'aigua fins a `fons` com a molt; primer, els més bons. */
  private llocs(fons: number, alt = 1.5, pos = this.pos): THREE.Vector3[] {
    const n = this.nivell(), d = V(Math.sin(this.rumb), 0, Math.cos(this.rumb)), c = V(d.z, 0, -d.x), bons: { p: THREE.Vector3; k: number }[] = [];
    for (const [a, b] of [[1.3, 0], [-1.3, 0], [1.3, 0.9], [-1.3, 0.9], [1.3, -0.9], [-1.3, -0.9], [0.95, MIG - 0.4], [-0.95, MIG - 0.4], [0.95, -MIG + 0.4], [-0.95, -MIG + 0.4], [0, MIG + 0.7], [0, -MIG - 0.7], [1.7, 0], [-1.7, 0]]) {
      const p = pos.clone().addScaledVector(c, a).addScaledVector(d, b), h = this.mon.castRay(new RAPIER.Ray({ x: p.x, y: n + alt + 0.7, z: p.z }, { x: 0, y: -1, z: 0 }), alt + 2.5, true, F, undefined, this.xoc);
      if (!h) continue; const y = n + alt + 0.7 - h.timeOfImpact; if (y < n - fons || y > n + alt) continue;
      // que hi càpiga dreta
      if (this.mon.castRay(new RAPIER.Ray({ x: p.x, y: y + 0.1, z: p.z }, { x: 0, y: 1, z: 0 }), 1.7, true, F, undefined, this.xoc)) continue;
      // i que els peus hi tinguin lloc: una barana (la del replà de la presa, amb el llac encara alt) no és terra
      if ([[0.2, 0], [-0.2, 0], [0, 0.2], [0, -0.2]].filter(([x, z]) => this.mon.castRay(new RAPIER.Ray({ x: p.x + x, y: y + 0.45, z: p.z + z }, { x: 0, y: -1, z: 0 }), 0.9, true, F, undefined, this.xoc)).length < 3) continue;
      bons.push({ p: p.setY(y + 0.05), k: Math.abs(a) + Math.abs(b) - (y > n - 0.1 ? 0.5 : 0) + Math.max(0, n - 0.35 - y) * 2 });
    }
    return bons.sort((a, b) => a.k - b.k).map((q) => q.p);
  }
  /** Baixa al lloc `p` (de baixada()). */
  baixa(p: THREE.Vector3): void {
    if (this.enfilant || this.aLaBoia(p) && this.atraca()) return;
    if (this.acosta && this.acosta.p.distanceTo(p) < 0.01) { const o = this.acosta; this.acosta = null; this.surt = { a: o.a, rumb: o.rumb, de: this.pos.clone(), rumb0: this.rumb, t: 0, baixa: p.clone() }; return; }
    const rumb = Math.atan2(p.x - this.pos.x, p.z - this.pos.z);
    this.tram = { baixa: true, P: p.clone(), rumb, peus: turmells(p, rumb, this.bruna.turmell - 0.05), s: this.banda(p), t: 0, prep: 0.2, dura: llarga(this.grup.worldToLocal(p.clone())) ? 2.4 : 1.8 };
  }
  /**
   * Pujar-hi, o baixar-ne (el mateix, enrere): una mà a la borda, una cama a dins i després l'altra, mentre es gira d'esquena a proa; dreta al mig, s'asseu i agafa
   * els rems. La barca s'inclina cap a on la trepitja.
   */
  private U = munta();
  private pasTram(dt: number, q: Tram): void {
    const M = THREE.MathUtils, b = this.bruna, abans = q.t, { v, fet } = avanca(q, dt), U = this.U, g = this.grup, L = (x: number, y: number, z: number) => g.localToWorld(V(x, y, z));
    const p = g.worldToLocal(q.P.clone()), sx = Math.sign(p.x) || 1, punta = Math.abs(p.x) < 0.6 && Math.abs(p.z) > MIG, zc = M.clamp(p.z, punta ? -2.05 : -1.7, punta ? 2.05 : 1.7);      // (per la punta, pel costat del pal)
    const ample = punta ? 0.2 : 0.74 * (1 - Math.abs(zc / 2.1) ** 2.6) ** 0.6, borda = 1.04 + 0.22 * (zc / 2.1) ** 2, final = VOLTA(this.rumb + Math.PI);
    // des de la proa o la popa, el banc del mig és massa lluny per a una sola gambada: una passa entremig
    const mig = llarga(p) && p.y < SALT ? V(0, 0.52, p.z > 0 ? 0.8 : -1.3) : null, llis = (x: number, z: number) => L(x, PEUS[0].y + b.turmell - 0.01, z);
    this.w = S(v, mig ? 0.7 : 0.6, 0.94);
    const cos = [p, V(sx * ample, Math.max(p.y, 0.5), mig ? zc : M.lerp(zc, -0.05, 0.25)), ...(mig ? [mig] : []), V(0, 0.52, -0.05), V(0, 0.5, SEIENT.z)].map((x) => g.localToWorld(x.clone()));
    const k = mig ? S(v, 0.04, 0.4) / 2 + S(v, 0.4, 0.7) / 4 + S(v, 0.7, 0.94) / 4 : S(v, 0.06, 0.6) * 2 / 3 + S(v, 0.6, 0.94) / 3;
    // des d'una teulada o un moll alt, un salt: s'ajup, va enfora i cau a peu junt a la barca (si baixés en línia recta, travessaria la paret)
    const cau = mig ?? V(0, 0.52, -0.05), fi = mig ? 0.4 : 0.6, salt = p.y >= SALT ? M.clamp((v - 0.12) / (fi - 0.12), 0, 1) : -1, vola = salt >= 0 && salt < 1, entre = (u: number, y: number) => p.clone().lerp(cau, u).setY(y);
    const J = vola ? g.localToWorld(cami([p, entre(Math.min(0.7, 0.65 / Math.hypot(p.x - cau.x, p.z - cau.z)), p.y + 0.28), entre(0.97, p.y - 0.35), cau], salt * (0.75 + 0.25 * salt))) : null, ajup = salt < 0 ? 0 : 0.17 * campana(v, 0.02, 0.16) + 0.22 * campana(v, fi - 0.04, fi + 0.12);
    const on = J ?? corba(cos, k); on.y -= ajup; b.posaBici(on, dt, 'barca'); b.rumb = gira(q.rumb, final, mig ? S(v, 0.36, 0.7) : S(v, 0.08, 0.6));
    // el peu que entra primer és el de més enllà; per sobre de la borda i del rem que hi reposa
    const primer = q.s > 0 ? 1 : 0, esq = V(Math.cos(b.rumb), 0, -Math.sin(b.rumb)), davant = V(Math.sin(b.rumb), 0, Math.cos(b.rumb)), cara = Math.cos(q.rumb - this.rumb) >= 0 ? 1 : -1;
    for (const i of [0, 1] as const) {
      const f = U.peus[i], un = i === primer, x = i ? 0.15 : -0.15, seu = M.clamp((v - (un ? 0.72 : 0.78)) / 0.2, 0, 1), P = llis(x, -0.1), W = mig ? llis((i ? -0.1 : 0.1) * cara, mig.z) : null;
      const vol = (de: number, a: number) => M.clamp((v - de) / (a - de), 0, 1), t = W ? (un ? vol(0.02, 0.24) : vol(0.2, 0.42)) : un ? vol(0.02, 0.36) : vol(0.32, 0.66), t2 = W ? (un ? vol(0.42, 0.57) : vol(0.54, 0.7)) : 0;
      if (vola) { const a = q.peus[i].clone().sub(q.P), z = (W ?? P).clone().sub(g.localToWorld(cau.clone())); f.on.copy(J!).add(a.lerp(z, salt)).y += Math.sin(Math.PI * salt) * (i ? 0.16 : 0.08); }
      else if (salt >= 1 && t2 <= 0) f.on.copy(W ?? P);
      else if (t2 > 0) f.on.copy(cami([W!, L(x * 0.5, 1.08, (mig!.z - 0.1) / 2 + (mig!.z > 0 ? 0.1 : -0.25)), P], M.lerp(t2, S(t2, 0, 1), 0.5)));      // (per sobre del banc)
      else if (t > 0) { const z = mig ? mig.z : -0.1; f.on.copy(cami([q.peus[i], L(sx * (ample + (punta ? 0 : 0.12)), borda + 0.24, M.lerp(zc, z, punta ? 0 : 0.3)), L(sx * Math.max(0.1, ample - 0.25), borda + 0.18, M.lerp(zc, z, punta ? 0.3 : 0.55)), W ?? P], M.lerp(t, S(t, 0, 1), 0.5))); }
      else f.on.copy(q.peus[i]);
      f.on.y += Math.sin(Math.PI * seu) * 0.05; f.fi = S(seu, 0, 1); f.vola = vola ? 0.5 * campana(salt, 0, 1) : Math.max(salt < 0 ? campana(t, 0, 1) : 0, campana(t2, 0, 1)); f.w = q.baixa ? S(v, 0, 0.06) : 1; f.pol.copy(davant).addScaledVector(esq, i ? -0.35 : 0.35).add(V(0, 0.7, 0)).normalize();
    }
    // les mans: la del costat de la vora, a la borda; després, totes dues als rems
    this.alRem = S(v, 0.76, 1); this.agafa = S(v, 0.64, 0.82); U.mans[0] = U.mans[1] = this.agafa; const m = 1 - primer; this.borda.i = m; this.borda.on.copy(mig ? L(sx * 0.62, 1.12, zc * 0.72) : L(sx * ample, borda + 0.05, zc * 0.5 - 0.25)); this.borda.w = salt >= 0 ? 0 : mig ? S(v, 0.08, 0.2) * (1 - S(v, 0.36, 0.5)) : S(v, 0.1, 0.25) * (1 - S(v, 0.55, 0.72)); U.mans[m] = Math.max(this.agafa, this.borda.w);
    U.ajup = 0.4 * campana(v, 0.05, 0.62) + 0.3 * campana(v, 0.55, 0.98); this.tomba = -sx * 0.075 * campana(v, 0.05, 0.75);
    // un esquitx quan un peu surt de l'aigua o hi entra
    { const tot = q.prep + q.dura, quan = [0.02, mig ? 0.2 : 0.32].map((x) => q.prep + x * q.dura).map((x) => (q.baixa ? tot - x : x)); if (q.P.y < this.nivell() - 0.1 && quan.some((x) => abans < x && q.t >= x)) this.cop = q.baixa ? 'entra' : 'surt'; }
    this.m.munta = U; this.anima(dt);
    if (!fet) return;
    this.tram = null; this.m.munta = null; this.tomba = 0; this.alRem = 1; this.borda.w = 0; if (!q.baixa) return;
    this.muntada = false; this.w = 0; this.rema = 0; this.v = 0; for (const r of this.rems) r.children[0].children[0].rotation.x = 0; this.posaRems(DESATS.a, DESATS.b);
    b.rumb = q.rumb; b.teletransporta(q.P); this.xoc.setEnabled(true); this.pinta(0);
  }
  /** Per tornar-la a posar on era (la partida desada). */
  posa(estat: Estat, p: THREE.Vector3, rumb: number): void { this.surt = null; this.estat = estat; this.pos.copy(p); this.rumb = rumb; this.xoc.setEnabled(estat !== 'cavallets'); this.pinta(0); }

  /** El corrent se l'endú, amb l'Iri a dins, a un altre lloc (quan el focus l'enxampa, 1657). */
  arrossega(p: THREE.Vector3, rumb: number): void { this.surt = this.ronda = null; if (this.tram) { this.tram = null; this.m.munta = null; this.w = this.alRem = this.agafa = 1; this.tomba = this.borda.w = 0; } this.pos.copy(p); this.rumb = rumb; this.v = this.gir = this.fase = this.quiet = 0; this.quietDe.copy(p); }

  /** Cada fotograma: flota, encalla o es queda on és. Si l'Iri hi va, `e` i `yaw` són les tecles i la càmera. */
  pas(dt: number, e: Entrada | null, yaw: number): void {
    this.t += dt; this.cop = null;
    if (this.campanaT < 5) { this.campanaT += dt; this.campana.rotation.z = 0.34 * Math.sin(this.campanaT * 5.2) * Math.exp(-this.campanaT * 0.95) * (1 - S(this.campanaT, 4, 5)); }
    if (this.estat !== 'cavallets') {
      // (la vora és una paret, no un fons: si en toca, no s'hi pot ficar més, però sura igual; si no, a l'amarra de l'escola s'enfonsava, 1582)
      const c = this.calat(this.pos, this.rumb, false), fonda = c <= 0.3 && !this.ronda && this.fons(this.pos.x, this.pos.z, false) > CALAT; this.estat = c > 0.22 || this.ronda || fonda ? 'aigua' : 'sec';
      if (fonda && !this.tram && !this.surt) this.rellisca(dt, c);
      if (this.ronda) this.pasRonda(dt, this.ronda);
      else if (this.muntada && e && !this.tram) this.rem(dt, e, yaw);
      else { this.v *= Math.exp(-dt * (this.tram ? 6 : 0.6)); if (this.tram) this.rema *= Math.exp(-dt * 6); if (this.v > 0.02) this.avanca(dt); }
    }
    this.pinta(dt); if (this.tram) this.pasTram(dt, this.tram); else if (this.muntada) { this.bruna.posaBici(this.on.clone(), dt, 'barca'); this.anima(dt); }
    else if (this.estat !== 'cavallets') { const t = this.cos.translation(); if (Math.abs(t.x - this.pos.x) + Math.abs(t.y - this.pos.y) + Math.abs(t.z - this.pos.z) > 0.01) { this.cos.setTranslation(this.pos, true); this.cos.setRotation(this.grup.quaternion, true); } }
  }

  /** (1825) L'aigua baixa i una punta del buc toca un graó, amb fondària de sobres sota el mig: no s'hi queda penjada (s'enfonsava fins al fons), en rellisca. */
  private rellisca(dt: number, c: number): void {
    const [, ...voltant] = this.punts(this.pos, this.rumb), cap = V(0, 0, 0); for (const q of voltant) if (this.fons(q.x, q.z, false) < 0.35) cap.add(this.pos).sub(q);
    cap.setY(0); if (cap.lengthSq() < 1e-4) return; const q = this.pos.clone().addScaledVector(cap.normalize(), 0.7 * dt); if (this.calat(q, this.rumb, false) >= c - 0.001 && !this.topa(this.pos, q, this.rumb)) this.pos.copy(q);
  }
  /** (1597) Si fa estona que rema i no es mou (la vora de l'escola no la deixa girar cap on vol, i de cara no avança), la barca s'aparta sola cap a l'aigua
   *  lliure més propera, millor cap on vol anar: on és l'aigua, cap a on mira la proa, i d'on surt. */
  private surt: { a: THREE.Vector3; rumb: number; de: THREE.Vector3; rumb0: number; t: number; baixa?: THREE.Vector3 } | null = null;
  private quiet = 0; private quietDe = new THREE.Vector3();
  private sortida(vol: THREE.Vector3, neta = true): { a: THREE.Vector3; rumb: number } | null {
    const vull = vol.lengthSq() > 0.01 ? Math.atan2(vol.x, vol.z) : this.rumb; let millor: { a: THREE.Vector3; rumb: number } | null = null, m = Infinity;
    for (let r = 0.8; r <= 8; r += 0.4) for (let k = 0; k < 32; k++) {
      const ang = k / 32 * Math.PI * 2, p = this.pos.clone().add(V(Math.sin(ang) * r, 0, Math.cos(ang) * r)), nota = r - Math.cos(VOLTA(ang - vull)) * 1.5; if (nota >= m) continue;
      const rumb = [vull, ang, this.rumb].find((q) => this.calat(p, q) > 0.45 && (!neta || this.camiNet(p, q))); if (rumb === undefined || this.topa(this.pos, p, ang)) continue;
      m = nota; millor = { a: p, rumb };
    }
    return millor ?? (neta ? this.sortida(vol, false) : null);      // (si no n'hi ha cap de neta, qualsevol: val més fregar que quedar-s'hi encallada)
  }
  /** Si, anant d'on és a `a` mentre gira cap a `rumb`, el buc no entra a cap paret (més del que ja hi és). */
  private camiNet(a: THREE.Vector3, rumb: number): boolean {
    const d0 = Math.max(FREC, this.fica(this.pos, this.rumb).d), n = Math.ceil(Math.max(this.pos.distanceTo(a) / 0.4, Math.abs(VOLTA(rumb - this.rumb)) / 0.2, 1));
    for (let i = n; i > 0; i--) if (this.fica(this.pos.clone().lerp(a, i / n), this.rumb + VOLTA(rumb - this.rumb) * i / n).d > (i === n ? FREC : d0)) return false;
    return true;
  }
  private rem(dt: number, e: Entrada, yaw: number) {
    const M = THREE.MathUtils, vol = V(-Math.sin(yaw) * e.z + Math.cos(yaw) * e.x, 0, -Math.cos(yaw) * e.z - Math.sin(yaw) * e.x), vull = vol.lengthSq() > 0.01;
    if (this.surt) {
      const s = this.surt; s.t = Math.min(1, s.t + dt / Math.max(0.8, s.de.distanceTo(s.a) / 1.2)); const k = M.smoothstep(s.t, 0, 1);
      this.pos.lerpVectors(s.de, s.a, k).setY(s.de.y); this.rumb = VOLTA(s.rumb0 + VOLTA(s.rumb - s.rumb0) * k); this.v = 0; this.gir = 0;
      this.fase = (this.fase + dt) % 1; this.rema += (1 - this.rema) * (1 - Math.exp(-dt * 4));
      if (s.t >= 1) { this.surt = null; this.quiet = 0; this.quietDe.copy(this.pos); if (s.baixa) this.baixa(s.baixa); } return;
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
    const p0 = this.pos.clone(), r0 = this.rumb; if (nou > 0.25 || nou >= ara) this.rumb = r2; else this.gir = 0;
    this.avanca(dt);
    // (1856) si el buc toca una paret, la paret l'empeny; i si allà no hi cap (un passadís estret), es queda com estava
    const f = this.fica(this.pos, this.rumb); if (f.d <= FREC) return;
    const q = this.aparta(this.pos, this.rumb), c1 = q ? this.calat(q, this.rumb) : -9; if (q && (c1 > 0.25 || c1 >= ara)) { this.pos.copy(q); this.v *= Math.exp(-dt * 1.5); return; }
    if (f.d >= this.fica(p0, r0).d) { this.pos.copy(p0); this.rumb = r0; this.gir = 0; this.v *= 0.5; }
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
      this.balanc.set((Math.sin(this.t * 1.3) * 0.012 + Math.sin(this.t * 2.1 + 2) * 0.007 - tiba * 0.02 - Math.min(this.v, 3) * 0.006) * ona, this.rumb, (Math.sin(this.t * 0.9 + 1) * 0.02 + Math.sin(this.t * 1.7) * 0.012 + this.gir * this.v * 0.02) * ona + (sec ? 0.05 : this.tomba), 'YXZ');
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
    this.plega(dt); const des = this.tram ? this.plec.map((x) => Math.max(x, 1 - this.alRem)) : this.plec; this.posaRems(a, b, des); this.grup.updateMatrixWorld(true);
    const m = this.m; m.w = this.w; m.peu = 0; m.talo = [0, 0]; m.gir.copy(this.grup.quaternion).multiply(new THREE.Quaternion().setFromAxisAngle(Y, Math.PI));
    m.seient.copy(SEIENT).applyMatrix4(this.grup.matrixWorld); m.terra.copy(this.on);
    // (va d'esquena a proa: la seva mà i el seu peu esquerres són al costat -x de la barca, el del segon rem)
    for (const i of [0, 1] as const) { m.mans[1 - i].set(-PUNY, 0, 0).applyMatrix4(this.rems[i].children[0].matrixWorld).lerp(GENOLL.clone().setX(i ? -GENOLL.x : GENOLL.x).applyMatrix4(this.grup.matrixWorld), M.smoothstep(this.plec[i], 0, 1)); if (this.tram && this.borda.w > 0 && this.borda.i === 1 - i) m.mans[1 - i].lerp(this.borda.on, 1 - this.agafa); m.pedals[i].copy(PEUS[1 - i]).applyMatrix4(this.grup.matrixWorld); }
    this.bruna.animaBici(dt, m, M.lerp(1.2, M.lerp(2.6, -1.6, k), r));
  }
}
