/**
 * La moto de la Kessel (1844): sense rodes, va a dos pams de terra i també per sobre de l'aigua. El model és «La Libèl·lula» (models/moto.py).
 * Es porta com la bici: el ratolí diu cap on. Pesa i derrapa una mica (més a l'aigua), i salta quan el terra se'n va de sota. No té cos de Rapier mentre
 * va: uns raigs diuen on és el terra i si hi ha una paret al davant, i l'Iri hi va a sobre (Bruna.posaBici).
 */
import * as THREE from 'three/webgpu';
import RAPIER from '@dimforge/rapier3d-compat';
import type { Bruna, Entrada, Muntada } from '../bruna';
import { S as suau, avanca, cami, campana, gira, munta, passa, turmells, type Tram } from './munta';

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z), M = THREE.MathUtils;
const VOLTA = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
const F = RAPIER.QueryFilterFlags.EXCLUDE_KINEMATIC | RAPIER.QueryFilterFlags.EXCLUDE_SENSORS;
/** A quina alçada va (m), aparcada i en marxa; i les velocitats (m/s): de passeig, a fons (Maj), i el màxim entre cases. */
const ALT = { quieta: -0.055, aigua: 0.1, va: 0.34 }, VEL = { va: 10, fons: 15, poble: 8.5 }, CAU = 8, BOT = 6;
/** El que pot pujar de cop (un graó, una pedra) i mitja llargada i mitja amplada. */
const GRAO = 0.75, LLARG = 1.25, AMPLE = 0.46;
/** On va l'Iri: el cul, les mans i els peus (davant, +z). */
const SEIENT = V(0, 0.97, -0.25), MANS = [V(0.34, 1.05, 0.27), V(-0.34, 1.05, 0.27)], PEUS = [V(0.21, 0.375, 0.1), V(-0.21, 0.375, 0.1)];
/** Els punts de gir (moto.py): el tub de la direcció, i els eixos de les dues hèlixs. */
const CAP = V(0, 0.765, 0.507), CAPDIR = V(0, 1, -0.27).normalize(), EIX_D = V(0, 0.36, 0.86), EIX_T = V(0, 0.36, -0.80), Y = V(0, 1, 0);
export type PecaMoto = 'cos' | 'direccio' | 'helix_d' | 'helix_t' | 'calor_d' | 'calor_t' | 'far' | 'cua';

export class Moto {
  readonly grup = new THREE.Group(); readonly pos = V(0, 0, 0); readonly vel = V(0, 0, 0); rumb = 0;
  readonly on = V(0, 0, 0); readonly centre = V(0, 0, 0);
  /** Si hi és (abans de sortir de la presa, no), si l'Iri hi va, i si ara és damunt de l'aigua. */
  hiEs = false; muntada = false; aLAigua = false;
  /** La Kessel l'ha cridada amb l'Iri a sobre (persecucio.ts): no fa cas del manillar i va per aquests punts. Només es pot frenar i saltar-ne. */
  crida: THREE.Vector2[] | null = null;
  /** El que ha passat aquest fotograma, per als sons: un cop contra una paret, o la caiguda després d'un salt (m/s). */
  cop = 0; aterra = 0; /** Quant empeny (0–1). */ motor = 0;
  /** A on pot anar (main.ts): fals, i es queda on era. */
  potAnar: (p: THREE.Vector3) => boolean = () => true;
  private vy = 0; private gir = 0; private w = 0; private tram: Tram | null = null; private U = munta(); private voltes = 0; private sola: THREE.Vector3 | null = null; private solaT = 0; private frena = false; private alt = ALT.quieta; private aire = 0; private t = 0;
  private cap = 0; private roll = 0; private dir = 0; private direccio = new THREE.Group(); private hd = new THREE.Group(); private ht = new THREE.Group(); private cos: RAPIER.RigidBody; private xoc: RAPIER.Collider; private brilla: { m: THREE.MeshStandardNodeMaterial; de: number; a: number }[] = [];
  private m: Muntada = { seient: V(0, 0, 0), mans: [V(0, 0, 0), V(0, 0, 0)], pedals: [V(0, 0, 0), V(0, 0, 0)], gir: new THREE.Quaternion(), w: 0, peu: 0, terra: V(0, 0, 0), talo: [0.1, 0.1] };

  constructor(private mon: RAPIER.World, private bruna: Bruna, private aigua: (x: number, z: number) => number, escena: THREE.Object3D) {
    this.cos = mon.createRigidBody(RAPIER.RigidBodyDesc.fixed()); this.xoc = mon.createCollider(RAPIER.ColliderDesc.cuboid(0.42, 0.45, 1.2).setTranslation(0, 0.5, 0), this.cos); this.xoc.setEnabled(false);
    this.grup.visible = false; escena.add(this.grup);
  }
  /** Les peces de moto.py: la forquilla i la carcassa del davant giren amb el manillar, i les pales, dins de cada carcassa. */
  munta(p: Record<PecaMoto, THREE.Mesh>): void {
    const llum = (o: THREE.Mesh, c: string, de: number, a: number) => { const m = new THREE.MeshStandardNodeMaterial({ color: '#241c18', roughness: 0.6, emissive: c, emissiveIntensity: 0 }); o.material = m; o.castShadow = false; this.brilla.push({ m, de, a }); };
    llum(p.calor_d, '#ff7a30', 0.8, 3.2); llum(p.calor_t, '#ff7a30', 0.8, 3.2); llum(p.far, '#ffe2b0', 1.6, 2.2); llum(p.cua, '#ff2a14', 1.2, 1.8);
    const { direccio, hd, ht } = this; for (const o of [p.direccio, p.calor_d, p.far]) { o.position.sub(CAP); direccio.add(o); } direccio.position.copy(CAP);
    p.helix_d.position.sub(EIX_D); hd.add(p.helix_d); hd.position.copy(EIX_D).sub(CAP); direccio.add(hd); p.helix_t.position.sub(EIX_T); ht.add(p.helix_t); ht.position.copy(EIX_T);
    this.grup.add(p.cos, p.calor_t, p.cua, direccio, ht);
  }

  get v(): number { return Math.hypot(this.vel.x, this.vel.z); }
  get enfilant(): boolean { return !!this.tram; }

  /** El que té a sota: el terra (o l'obra) que toca un raig des d'una mica més amunt, o l'aigua. */
  private sota(x: number, z: number, y: number): { y: number; aigua: boolean } {
    const raig = (de: number) => { const h = this.mon.castRay(new RAPIER.Ray({ x, y: de, z }, { x: 0, y: -1, z: 0 }), 90, true, F, undefined, this.xoc); return h ? de - h.timeOfImpact : null; }, a = this.aigua(x, z);
    const t = raig(y + 1.3) ?? raig(y + 80) ?? y;      // (si a sota no hi ha res, és que ha quedat colgada: el terra és amunt)
    return a > t ? { y: a, aigua: true } : { y: t, aigua: false };
  }

  aparca(p: THREE.Vector3, rumb: number): void {
    this.hiEs = true; this.grup.visible = true; this.rumb = rumb; this.vel.set(0, 0, 0); this.vy = 0; this.gir = this.roll = 0; this.alt = ALT.quieta; this.pos.copy(p); const s = this.sota(p.x, p.z, p.y); this.aLAigua = s.aigua; this.alt = this.altQuieta(); this.pos.y = s.y + this.alt; this.motor = 0; this.assenta(1); this.pinta(0); this.fixa();
  }
  private altQuieta(): number { return this.aLAigua ? ALT.aigua : ALT.quieta; }
  private fixa() { this.cos.setTranslation(this.pos, true); this.cos.setRotation(new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), this.rumb), true); this.xoc.setEnabled(true); }
  puja(): void {
    if (this.muntada || !this.hiEs || this.sola) return; const b = this.bruna; this.muntada = true; this.frena = false; this.xoc.setEnabled(false); this.w = 0; this.gir = 0; this.vel.set(0, 0, 0); this.vy = 0; this.aire = 0;
    this.apartaT = 0; const s = this.bandaDe(b.pos), gira_ = Math.abs(VOLTA(b.rumb - this.rumb)), lluny = b.pos.distanceTo(this.alCostat(s, 0.38, -0.1));
    this.tram = { baixa: false, P: b.pos.clone(), rumb: b.rumb, peus: b.comencaMunta(), s, t: 0, prep: M.clamp(Math.max(gira_ / 4.5, lluny / 1.6), 0.3, 1.1), dura: 1.2 };
  }
  /** Se'n va tota sola cap a `a`, i quan ja és lluny desapareix. */
  torna(a: THREE.Vector3): void { if (this.muntada || !this.hiEs) return; this.sola = a.clone(); this.solaT = 0; this.frena = false; this.vel.set(0, 0, 0); this.vy = 0; this.aire = 0; this.xoc.setEnabled(false); }
  get marxant(): boolean { return !!this.sola; }
  treu(): void { this.hiEs = this.grup.visible = false; this.sola = null; this.motor = 0; this.xoc.setEnabled(false); }
  /** (1896) On s'ha de posar per pujar-hi: a peu, al seu costat. Si ve de davant o de darrere, primer per la cantonada del costat lliure: si no, la travessava. */
  lloc(): THREE.Vector3[] {
    const b = this.bruna.pos, a = Math.sin(this.rumb), c = Math.cos(this.rumb), x = b.x - this.pos.x, z = b.z - this.pos.z, llarg = x * a + z * c; let s = this.bandaDe(b);
    if (Math.abs(x * c - z * a) > 0.7) return [this.alCostat(s, 0.78, -0.1)];
    if (this.mon.castRay(new RAPIER.Ray(this.pos.clone().setY(this.pos.y + 0.7), { x: c * s, y: 0, z: -a * s }), 1.2, true, F, undefined, this.xoc)) s = s > 0 ? -1 : 1;
    return [this.alCostat(s, 0.85, Math.sign(llarg) * 1.6), this.alCostat(s, 0.78, -0.1)];
  }
  private bandaDe(p: THREE.Vector3): 1 | -1 { return (p.x - this.pos.x) * Math.cos(this.rumb) - (p.z - this.pos.z) * Math.sin(this.rumb) >= 0 ? 1 : -1; }
  private alCostat(s: number, x: number, z: number): THREE.Vector3 {
    const a = Math.sin(this.rumb), c = Math.cos(this.rumb), p = V(this.pos.x + c * s * x + a * z, this.pos.y, this.pos.z - a * s * x + c * z), h = this.mon.castRay(new RAPIER.Ray({ x: p.x, y: p.y + 1, z: p.z }, { x: 0, y: -1, z: 0 }), 3.5, true, F, undefined, this.xoc);
    p.y = h ? p.y + 1 - h.timeOfImpact : this.pos.y - this.alt; return p;
  }
  /** Aparcada, segueix el pendent del terra (l'aigua és plana). */
  private assenta(k: number) {
    const s = Math.sin(this.rumb), c = Math.cos(this.rumb), y = (d: number, l: number) => this.sota(this.pos.x + s * d + c * l, this.pos.z + c * d - s * l, this.pos.y).y;
    this.cap += (-M.clamp(Math.atan2(y(0.85, 0) - y(-0.8, 0), 1.65), -0.6, 0.6) - this.cap) * k; this.roll += (M.clamp(Math.atan2(y(0, 0.35) - y(0, -0.35), 0.7), -0.4, 0.4) - this.roll) * k;
  }
  /**
   * Pujar-hi, o baixar-ne (el mateix, enrere), com a la bici: s'hi posa al costat, entre les dues carcasses, agafa el manillar, es doblega
   * endavant decantant els malucs, passa la cama de fora, gairebé estirada, arran de la cua, i s'asseu; l'altre peu va a l'estrep quan la moto s'engega i s'aixeca.
   */
  private pasTram(dt: number, q: Tram): void {
    const b = this.bruna, { a, v, fet } = avanca(q, dt), U = this.U, s = q.s, g = this.grup;
    this.w = suau(v, 0.3, 0.85); const enlaira = suau(v, 0.72, 1), so = this.sota(this.pos.x, this.pos.z, this.pos.y); this.aLAigua = so.aigua; this.alt = M.lerp(this.altQuieta(), ALT.va, enlaira); this.pos.y = so.y + this.alt; this.motor = Math.max(0.3 * suau(v, 0.6, 0.9), this.motor * Math.exp(-dt * 3));
    this.assenta(1 - Math.exp(-dt * 6)); this.pinta(dt);
    const C = this.alCostat(s, 0.38, -0.1), k = suau(a, 0, 1); b.posaBici(q.P.clone().lerp(C, k).lerp(this.pos, suau(v, 0.12, 0.8)), dt); b.rumb = gira(q.rumb, this.rumb, k);
    const fora = s > 0 ? 1 : 0, dins = 1 - fora, enTerra = (x: number, z: number) => this.alCostat(s, x, z).add(V(0, b.turmell - 0.03, 0)), quiet = enTerra(0.37, 0.02), surt = enTerra(0.4, -0.22), Fo = U.peus[fora], D = U.peus[dins];
    const esq = V(Math.cos(this.rumb), 0, -Math.sin(this.rumb)), davant = V(Math.sin(this.rumb), 0, Math.cos(this.rumb)), L = (x: number, y: number, z: number) => g.localToWorld(V(s * x, y, z)), p = M.clamp((v - 0.06) / 0.7, 0, 1);
    Fo.on.copy(v > 0 ? cami([surt, L(0.46, 0.78, -0.66), L(0.22, 1.07, -0.82), L(-0.12, 1.08, -0.80), L(-0.40, 0.82, -0.42), L(-0.24, 0.47, -0.02)], M.lerp(p, suau(p, 0, 1), 0.6)) : passa(q.peus[fora], surt, M.clamp(a * 2, 0, 1), 0.07));
    Fo.vola = campana(p, 0, 1); Fo.fi = suau(v, 0.72, 0.9); Fo.pol.copy(davant).multiplyScalar(0.35).addScaledVector(esq, -s * 0.9).normalize();
    const puja = M.clamp((v - 0.74) / 0.26, 0, 1); D.on.copy(passa(q.peus[dins], quiet, M.clamp(a * 2 - 1, 0, 1), 0.07)).y += Math.sin(Math.PI * puja) * 0.07; D.vola = 0; D.fi = suau(puja, 0, 1);
    for (const f of U.peus) f.w = q.baixa ? suau(a, 0, 0.3) : 1;
    U.mans[dins] = suau(a, 0.35, 1); U.mans[fora] = suau(v, 0, 0.25); U.ajup = 0.22 * suau(a, 0.4, 1) * (1 - suau(v, 0.6, 1)) + 0.06 * campana(v, 0, 0.85); U.malucs = 0.42 * campana(v, 0, 0.8); U.tomba = -s * 0.38 * campana(v, 0, 0.78);
    this.m.munta = U; this.anima(dt); if (!fet) return;
    this.tram = null; this.m.munta = null;
    if (q.baixa) { this.muntada = false; this.w = 0; this.fixa(); b.rumb = this.rumb; b.teletransporta(q.P); }
  }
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
  baixa(): void { if (this.muntada && !this.tram) this.frena = true; }
  /** Un salt (Espai): prou per passar l'ampit de la presa o una tanca. */
  salta(): boolean { if (!this.muntada || this.crida || this.tram || this.aire > 0.15 || this.enlaira > 0 || this.frena) return false; this.vy = BOT; this.enlaira = 0.12; this.aire = 0.13; return true; }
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

  /** Cridada, cap on tira: de dret al punt, o pel costat lliure més a prop si hi ha alguna cosa al mig (s'encallava en un cartell). Si tot i així no avança, s'atura i en pot baixar. */
  private esquiva(dt: number, q: THREE.Vector2): THREE.Vector3 {
    const a0 = Math.atan2(q.x - this.pos.x, q.y - this.pos.z), max = Math.min(9, Math.hypot(q.x - this.pos.x, q.y - this.pos.z));
    const lliure = (a: number) => { const x = Math.sin(a), z = Math.cos(a); return [0, 0.8, -0.8].every((l) => [0.5, 1].every((y) => { const h = this.mon.castRayAndGetNormal(new RAPIER.Ray({ x: this.pos.x + z * l, y: this.pos.y + y, z: this.pos.z - x * l }, { x, y: 0, z }), max, true, F, undefined, this.xoc); return !h || h.normal.y >= 0.6; })); };
    const s = this.banda, d = [0, 0.35, -0.35, 0.7, -0.7, 1.05, -1.05, 1.4, -1.4, 1.75, -1.75].map((k) => k * s).find((k) => lliure(a0 + k)) ?? 0; if (d) this.banda = d > 0 ? 1 : -1;
    this.encallada = this.v < 1 ? this.encallada + dt : 0; if (this.encallada > 3 && this.baixada()) { this.encallada = 0; this.crida = null; this.frena = true; }
    return V(Math.sin(a0 + d), 0, Math.cos(a0 + d));
  }
  /** (1948) On, abans de baixar-ne, s'ha d'apartar del que té a tocar (la Llavor: hi quedava un pas massa estret i l'Iri s'hi encaixava). */
  aparta: (p: THREE.Vector3) => boolean = () => false; private apartaT = 0;
  /** Llisca de costat fins que entre la moto i la nau s'hi passa bé, 2,5 s com a molt. Torna si encara hi va. */
  private daCosta(dt: number): boolean {
    if (this.apartaT > 2.5 || !this.aparta(this.pos)) return false;
    const o = { x: this.pos.x, y: this.pos.y + 0.6, z: this.pos.z }, fuig = V(0, 0, 0), f = V(Math.sin(this.rumb), 0, Math.cos(this.rumb));
    for (let i = 0; i < 16; i++) { const a = i * Math.PI / 8, u = V(Math.sin(a), 0, Math.cos(a)), c = Math.abs(u.dot(f)), l = 1.15 + Math.min(AMPLE / Math.max(0.05, Math.sqrt(1 - c * c)), LLARG / Math.max(0.05, c)), h = this.mon.castRay(new RAPIER.Ray(o, u), l, true, F, undefined, this.xoc); if (h) fuig.addScaledVector(u, h.timeOfImpact - l); }
    if (fuig.length() < 0.08) return false; this.apartaT += dt; fuig.setLength(1.1).sub(this.vel).clampLength(0, 4 * dt); this.vel.add(fuig); return true;
  }
  private banda = 1; private encallada = 0;

  pas(dt: number, e: Entrada, yaw: number): void {
    this.cop = this.aterra = 0; if (!this.hiEs) return; let cop = 0, aterra = 0;
    // un fotograma llarg, a trossos: a 15 m/s, d'un sol pas es menjava un pendent o una paret
    const n = this.tram ? 1 : Math.max(1, Math.ceil(dt / 0.025)); for (let i = 0; i < n; i++) { this.passet(dt / n, e, yaw); cop = Math.max(cop, this.cop); aterra = Math.max(aterra, this.aterra); }
    this.cop = cop; this.aterra = aterra;
  }
  private passet(dt: number, e: Entrada, yaw: number): void {
    this.t += dt; this.cop = this.aterra = 0; const b = this.bruna; if (!this.hiEs) return;
    if (this.tram) { this.pasTram(dt, this.tram); return; }
    if (this.sola) { this.solaT += dt; if (this.solaT > 25 || this.pos.distanceTo(b.pos) > 170 || this.pos.distanceTo(this.sola) < 12) { this.treu(); return; } }
    else if (!this.muntada) {
      // aparcada: a terra, amb el motor parat; si l'aigua li arriba, s'engega sola, fluixet, i sura
      const s = this.sota(this.pos.x, this.pos.z, this.pos.y); this.aLAigua = s.aigua; this.motor += ((s.aigua ? 0.16 : 0) - this.motor) * (1 - Math.exp(-dt * 1.6)); this.alt += (this.altQuieta() - this.alt) * (1 - Math.exp(-dt * 3));
      const y = this.pos.y; this.pos.y += (s.y + this.alt - y) * (1 - Math.exp(-dt * 5)); this.assenta(1 - Math.exp(-dt * 4)); this.pinta(dt); if (Math.abs(this.cos.translation().y - this.pos.y) > 0.05) this.fixa(); return;
    }
    // ---- Cap on vol anar: el rumb gira cap a la càmera, i la velocitat el segueix amb una mica de derrapada
    if (this.crida) { const q = this.crida; while (q.length && Math.hypot(q[0].x - this.pos.x, q[0].y - this.pos.z) < 7) q.shift(); if (!q.length) { this.crida = null; this.frena = true; } }
    const vol = this.sola ? this.sola.clone().sub(this.pos).setY(0).normalize() : this.crida ? this.esquiva(dt, this.crida[0]) : V(-Math.sin(yaw) * e.z + Math.cos(yaw) * e.x, 0, -Math.cos(yaw) * e.z - Math.sin(yaw) * e.x), vull = vol.lengthSq() > 0.01 && !this.frena, v = this.v;
    const dif = vull ? VOLTA(Math.atan2(vol.x, vol.z) - this.rumb) : 0, enrere = Math.abs(dif) > 2.1 && v > 3;
    const wMax = M.lerp(2.6, 1.5, M.clamp(v / VEL.fons, 0, 1)); this.gir += ((vull && !enrere ? M.clamp(dif * 3, -wMax, wMax) : 0) - this.gir) * (1 - Math.exp(-dt * 5)); this.rumb = VOLTA(this.rumb + this.gir * dt);
    const f = V(Math.sin(this.rumb), 0, Math.cos(this.rumb)), c = V(f.z, 0, -f.x), enTerra = this.aire < 0.12;
    let vf = this.vel.dot(f), vc = this.vel.dot(c);
    this.mira(dt, f); const poble = M.lerp(VEL.poble, VEL.fons, M.smoothstep(this.espai, 0.5, 0.85));
    const sostre = Math.min(this.limit, poble, this.crida ? 10.5 : e.camina ? VEL.va : VEL.fons) * M.clamp(1 + Math.sin(this.cap) * 0.7, 0.55, 1.2) * Math.max(0.25, Math.cos(dif));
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
    this.pinta(dt); if (this.sola) return; b.rumb = this.rumb; b.posaBici(this.pos, dt); this.anima(dt);
    if (this.frena && this.v < 0.7 && this.daCosta(dt)) return;
    if (this.frena && this.v < 0.7) {
      this.vel.set(0, 0, 0); this.frena = false; this.gir = 0; const P = this.baixada(); if (P) this.crida = null; if (P) this.tram = { baixa: true, P, rumb: this.rumb, peus: turmells(P, this.rumb, b.turmell - 0.04), s: this.bandaDe(P), t: 0, prep: 0.35, dura: 1.1 };
    }
  }

  private pinta(dt: number) {
    this.grup.position.copy(this.pos).setY(this.pos.y - 0.2 + Math.sin(this.t * 1.7) * 0.012 * (this.muntada || this.sola || this.aLAigua ? 1 : 0)); this.grup.rotation.set(this.cap, this.rumb, this.roll, 'YXZ'); this.dir += (M.clamp(this.gir * 0.22, -0.3, 0.3) - this.dir) * (1 - Math.exp(-dt * 10)); this.direccio.quaternion.setFromAxisAngle(CAPDIR, this.dir);
    this.voltes = (this.voltes + Math.min(1, this.motor * 3) * (7 + this.motor * 17) * dt) % (Math.PI * 2); this.hd.quaternion.setFromAxisAngle(Y, this.voltes); this.ht.quaternion.setFromAxisAngle(Y, -this.voltes);
    for (const { m, de, a } of this.brilla) m.emissiveIntensity = Math.min(1, this.motor * 4) * (de + (a - de) * this.motor); this.grup.updateMatrixWorld(true); this.centre.copy(this.pos).setY(this.pos.y + 0.62);      // (1947: la caixa, sense tocar el terra, que si no també es pintava)
    this.on.copy(this.pos).setY(this.pos.y + 0.75);
  }
  private anima(dt: number) {
    const { m, grup } = this; m.w = this.w; m.gir.copy(grup.quaternion); m.seient.copy(SEIENT).applyMatrix4(grup.matrixWorld); m.terra.copy(this.pos);
    for (const i of [0, 1] as const) { m.mans[i].copy(MANS[i]).sub(CAP).applyMatrix4(this.direccio.matrixWorld); m.pedals[i].copy(PEUS[i]).applyMatrix4(grup.matrixWorld); }
    this.bruna.animaBici(dt, m, 1.2 + this.motor * 0.5);
  }
}
