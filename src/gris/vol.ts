/**
 * Pilotar la Guarda 3 (models/guarda.glb, la de Vesper). Prova de vol, ?vol (o ?inici=vol): la guarda surt de davant de la presa i ha de passar per
 * les balises (el poble, la nau, l'aigua, la presa i el congost, cap a Cabal). És per a la part 5, quan l'Iri i la Vet marxen amb la Guarda 3.
 *
 * Es pilota com la bici: el ratolí diu cap on, W/S endavant i enrere, A/D de costat, Espai amunt, C avall, i Maj, a fons. No es pot xocar:
 * l'estabilitzador mira el terra, l'aigua, les parets i fins on es pot anar, i si cal, frena, puja o gira, i ho diu a la pantalla.
 *   - El terra: sempre deixa un marge per sota (TERRA), i mira endavant per on passarà: si al davant puja, puja abans; si no hi és a temps, frena.
 *   - Les parets (la presa, les cases, les roques): uns raigs en la direcció on va; si no pot parar a temps, li treu la velocitat cap a la paret.
 *   - El sostre: no puja més de SOSTRE per sobre del terra.
 *   - El límit: la vall s'acaba (com a main.ts), i a prop de la vora la guarda no hi va.
 * La guarda no té cos de Rapier: es mou sola i només llança raigs (sense els cossos cinemàtics, que són la Bruna).
 */
import * as THREE from 'three/webgpu';
import RAPIER from '@dimforge/rapier3d-compat';
import { Motors } from './motors';
import { carregaGlb } from './glb';

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
/** «cap cop», «un cop» o «{n} cops»: les tres formes, en aquest ordre, al JSON. */
export const cops = (f: readonly string[], n: number): string => f[Math.min(n, 2)].replace('{n}', String(n));
const VOLTA = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
const F = RAPIER.QueryFilterFlags.EXCLUDE_KINEMATIC | RAPIER.QueryFilterFlags.EXCLUDE_SENSORS;
/** guarda.glb: el morro (l'ull) mira a -z, i de dalt a baix va de -2,8 a 3,3. */
const SOTA = 2.8;
/** Les velocitats (m/s): endavant, a fons, enrere, de costat, i amunt i avall. I quant gira (rad/s). */
const VEL = { davant: 24, fons: 38, enrere: 8, costat: 10, amunt: 8, gir: 1.5 };
/** L'estabilitzador: el marge mínim per sota, el sostre per sobre del terra, el marge davant d'una paret, i quant pot pujar sol (m/s). */
const TERRA = 4, SOSTRE = 110, PARET = 7, PUJA = 15;

export interface Comandament { endavant: number; costat: number; amunt: number; fons: boolean }
/** Per on es pot volar en un lloc estret (vall.ts, corredor): quant falta fins a la vora, cap on és enfora i el sostre. On no n'hi ha, null. */
export type Corredor = (x: number, z: number) => { d: number; nx: number; nz: number; sostre: number; paret: number; px: number; pz: number } | null;
export type Avis = 'terra' | 'aigua' | 'sostre' | 'paret' | 'limit';
export interface TextosVol { ajuda: string; avisos: Record<Avis, string>; estabilitzador: string; senseEst: string; balisa: string; enrere: string; fi: string; salts: string[]; velocitat: string; alcada: string; torna: string }

export class GuardaVol {
  readonly grup = new THREE.Group();
  readonly pos = new THREE.Vector3(); readonly vel = new THREE.Vector3(); rumb = 0;
  /** Què ha fet l'estabilitzador aquest fotograma (o null), i quantes vegades ha saltat. */
  avis: Avis | null = null; activacions = 0;
  /** Quant més amunt ha d'anar (si porta una cosa penjada). I, si ha d'estar-se en un lloc (beu, la fan aturar...), on: hi va sola. */
  sobra = 0; fixa: THREE.Vector3 | null = null; lenta = 1.6;
  /** (1569) La balisa següent: a prop, si s'hi va, la guarda frena i s'hi encara sola (no hi dona voltes). */
  iman: THREE.Vector3 | null = null;
  /** (1688) A l'aigua i amb els motors apagats: s'hi gronxa, com qualsevol cosa que sura. */
  apagada = false;
  /** (1688) Sense l'estabilitzador, a la gola del congost: es pilota a mà, a poc a poc, el vent l'empeny i topa amb les parets (`cops`). */
  ma = false; cops = 0; onCop: (() => void) | null = null; private copT = 0;
  private model = new THREE.Group(); private motors: Motors | null = null;
  /** (2027) L'alçada de l'aigua, si n'hi ha: a sobre, l'avís no diu «terra». */
  aigua = -Infinity; get damuntAigua(): boolean { return this.superficie(this.pos.x, this.pos.z) <= this.aigua + 0.3; }
  /** (2071) Si de debò és arran de l'aigua, i no que al davant hi puja el terra. */
  get arran(): boolean { return this.pos.y - this.aigua < SOTA + TERRA + this.sobra + 3.5; }
  private gir = 0; private cap = 0; private balanc = 0; private empenta = 0; private t = 0; private abans: Avis | null = null; private terraAbans = 0; private estret = false; private sura = 0;

  constructor(private mon: RAPIER.World, private superficie: (x: number, z: number) => number, private limit: (x: number, z: number) => number, private corredor: Corredor = () => null) {
    this.model.rotation.y = Math.PI; this.grup.add(this.model);
  }

  async carrega(escena: THREE.Object3D): Promise<void> {
    const gl = await carregaGlb.loadAsync('models/guarda.glb');
    gl.scene.traverse((o) => { if (o instanceof THREE.Mesh) o.castShadow = true; });
    this.motors = new Motors(gl.scene, true); this.model.add(gl.scene); escena.add(this.grup);
  }

  posa(p: THREE.Vector3, rumb: number): void { this.pos.copy(p); this.rumb = rumb; this.vel.set(0, 0, 0); this.pinta(0); }

  /** On és el terra (o el que hi hagi a sota: la presa, una teulada) en un punt; NaN si encara no s'ha carregat, i llavors el d'abans. */
  private terra(x: number, z: number, y: number): number {
    let h = this.superficie(x, z); if (Number.isNaN(h)) h = this.terraAbans; else this.terraAbans = h;
    // (al congost, el que té per sobre no és terra: ha de poder passar per sota del pont i de l'arc, i no saltar-los)
    const dalt = this.estret ? 3 : 30, r = this.mon.castRay(new RAPIER.Ray({ x, y: y + dalt, z }, { x: 0, y: -1, z: 0 }), dalt + SOTA + TERRA + 40, true, F);
    return r ? Math.max(h, y + dalt - r.timeOfImpact) : h;
  }

  /** Cada fotograma. `yaw`: cap on mira la càmera (la guarda hi gira quan va). */
  pas(dt: number, c: Comandament, yaw: number): void {
    this.t += dt; const M = THREE.MathUtils, v = this.vel, avisos = new Set<Avis>();
    if (this.fixa) {
      const abans = this.pos.clone(); this.pos.lerp(this.fixa, 1 - Math.exp(-dt * this.lenta)); v.copy(this.pos).sub(abans).divideScalar(Math.max(dt, 1e-3)).clampLength(0, VEL.fons);
      this.gir *= Math.exp(-dt * 4); this.empenta += ((this.apagada ? 0 : 0.35) - this.empenta) * (1 - Math.exp(-dt * 3)); this.avis = this.abans = null; this.pinta(dt); return;
    }
    if (this.ma) { this.pasMa(dt, c, yaw); return; }
    // el rumb: cap on mira la càmera, però només quan es mou o se li demana (aturada, la càmera pot voltar-la)
    const mou = c.endavant !== 0 || c.costat !== 0 || Math.hypot(v.x, v.z) > 4;
    const dif = VOLTA(yaw + Math.PI - this.rumb), volGir = mou ? M.clamp(dif * 3, -VEL.gir, VEL.gir) : 0;
    this.gir += (volGir - this.gir) * (1 - Math.exp(-dt * 5)); this.rumb = VOLTA(this.rumb + this.gir * dt);
    // el que volen les tecles: endavant i de costat, en el sentit de la guarda; amunt i avall, a part
    const f = V(Math.sin(this.rumb), 0, Math.cos(this.rumb)), d = V(-f.z, 0, f.x);
    const davant = c.endavant > 0 ? c.endavant * (c.fons ? VEL.fons : VEL.davant) : c.endavant * VEL.enrere;
    const vol = f.clone().multiplyScalar(davant).addScaledVector(d, c.costat * VEL.costat); vol.y = c.amunt * VEL.amunt;
    // (1569) a menys de 35 m de la balisa, si s'hi va més o menys de cara: s'hi encara, alçada inclosa, i frena com més a prop (l'última passada, a poc a poc)
    let prop = 0;
    if (this.iman && c.endavant > 0) {
      const a = this.iman.clone().sub(this.pos), l = Math.hypot(a.x, a.z), cap = V(a.x, 0, a.z).divideScalar(Math.max(l, 1e-3));
      if (l < 35 && cap.dot(f) > 0.3) {
        prop = 1 - M.smoothstep(l, 12, 35); const vmax = M.lerp(Math.hypot(vol.x, vol.z), Math.max(7, l * 0.55), prop), dir = V(vol.x, 0, vol.z).normalize().lerp(cap, prop).normalize();
        vol.x = dir.x * vmax; vol.z = dir.z * vmax; if (!c.amunt) vol.y = M.clamp(a.y * 0.8, -VEL.amunt, VEL.amunt) * prop;
      }
    }
    // pesa: arrenca i frena a poc a poc (més de pressa per frenar que per arrencar; a prop d'una balisa, més àgil)
    const kH = 1 - Math.exp(-dt * (vol.lengthSq() > v.lengthSq() ? 1.1 : 2.0) * (1 + prop)), kV = 1 - Math.exp(-dt * 2.4);
    v.x += (vol.x - v.x) * kH; v.z += (vol.z - v.z) * kH; v.y += (vol.y - v.y) * kV;
    this.empenta += ((Math.abs(c.endavant) + Math.abs(c.costat) + Math.abs(c.amunt) > 0 ? (c.fons ? 1 : 0.65) : 0.25) - this.empenta) * (1 - Math.exp(-dt * 3));

    // ---- L'estabilitzador ----
    // 1. Les parets: raigs des del centre i des dels costats, cap on va; si no pot parar a temps, li treu la velocitat cap a la paret
    const s = v.length();
    if (s > 0.5) {
      const u = v.clone().divideScalar(s), lat = V(-u.z, 0, u.x).normalize(), llarg = s * 1.6 + PARET + 4;
      let millor: { d: number; n: THREE.Vector3 } | null = null;
      for (const o of [V(0, 0, 0), lat.clone().multiplyScalar(3.2), lat.clone().multiplyScalar(-3.2), V(0, 2.6, 0), V(0, -SOTA + 0.4, 0)]) {
        const h = this.mon.castRayAndGetNormal(new RAPIER.Ray(this.pos.clone().add(o), u), llarg, true, F);
        if (h && (!millor || h.timeOfImpact < millor.d)) millor = { d: h.timeOfImpact, n: V(h.normal.x, h.normal.y, h.normal.z) };
      }
      if (millor) {
        const cap = -v.dot(millor.n), pot = Math.max(0, millor.d - PARET) * 1.1;          // la velocitat cap a la paret, i la que es pot permetre
        if (cap > pot) { v.addScaledVector(millor.n, cap - pot); if (cap - pot > 1.2) avisos.add('paret'); }
        if (millor.d < PARET * 0.6) v.addScaledVector(millor.n, (PARET * 0.6 - millor.d) * 2);      // massa a prop: se n'aparta
      }
    }
    // 2. El terra: aquí i per on passarà; si al davant puja, puja abans, i si no hi és a temps, frena
    const K = this.corredor(this.pos.x, this.pos.z); this.estret = !!K;
    const h0 = this.terra(this.pos.x, this.pos.z, this.pos.y), minim = (h: number) => h + SOTA + TERRA + this.sobra;
    let pujar = (minim(h0) - this.pos.y) * 2.5, frena = 1;
    for (const tt of [0.5, 1, 1.6, 2.4]) {
      let x = this.pos.x + v.x * tt, z = this.pos.z + v.z * tt; const k = K && this.corredor(x, z); if (k) { x -= k.px * k.paret; z -= k.pz * k.paret; }      // (al congost, el camí gira: es mira el fons, i no la paret del revolt)
      const falta = minim(this.terra(x, z, this.pos.y)) - (this.pos.y + Math.min(0, v.y) * tt);
      if (falta > 0) { pujar = Math.max(pujar, falta / tt); if (falta / tt > PUJA) frena = Math.min(frena, PUJA / (falta / tt)); }
    }
    const arran = this.pos.y - SOTA - h0 < 10;      // (2181) amb aire a sota, el que puja al davant és un obstacle, i no el terra
    if (pujar > v.y) { if (arran && pujar - v.y > 3 || c.amunt < 0) avisos.add('terra'); v.y = Math.min(Math.max(v.y, pujar), PUJA); }
    if (frena < 1) { v.x *= M.lerp(1, frena, 1 - Math.exp(-dt * 6)); v.z *= M.lerp(1, frena, 1 - Math.exp(-dt * 6)); avisos.add(arran ? 'terra' : 'paret'); }
    // 3. El sostre
    const sostre = K ? Math.max(K.sostre, h0 + SOTA + TERRA + 6) : h0 + SOTA + SOSTRE;
    if (this.pos.y + v.y * 0.8 > sostre && v.y > 0) { v.y = Math.min(v.y, Math.max(0, (sostre - this.pos.y) * 1.5)); if (c.amunt > 0) avisos.add('sostre'); }
    if (this.pos.y > sostre + 2) v.y = Math.min(v.y, -3);
    // 4. El límit de la vall: a prop de la vora, cap enfora no hi va
    const r = Math.hypot(this.pos.x, this.pos.z), lim = this.limit(this.pos.x, this.pos.z) - 30;
    if (K) {      // (al congost: el corredor, i no el cercle de la vall)
      const n = V(K.nx, 0, K.nz), fora = v.dot(n), pot = Math.max(0, K.d) * 1.3; if (fora > pot) { v.addScaledVector(n, pot - fora); if (fora - pot > 1.5) avisos.add('paret'); } if (K.d < 0) v.addScaledVector(n, K.d * 1.5);
    } else if (r > lim - 40) {
      const n = V(this.pos.x / r, 0, this.pos.z / r), fora = v.dot(n), pot = Math.max(0, lim - r) * 0.8;
      if (fora > pot) { v.addScaledVector(n, -(fora - pot)); if (fora - pot > 1) avisos.add('limit'); }
      if (r > lim) v.addScaledVector(n, -(r - lim) * 1.5);
    }

    // es mou; i, per si de cas, mai no entra al terra ni dins d'una paret
    const pas = v.clone().multiplyScalar(dt), l = pas.length();
    if (l > 1e-4) { const h = this.mon.castRay(new RAPIER.Ray(this.pos, pas.clone().divideScalar(l)), l + 3, true, F); if (h) pas.multiplyScalar(Math.max(0, h.timeOfImpact - 3) / l); }
    this.pos.add(pas);
    const baix = minim(this.terra(this.pos.x, this.pos.z, this.pos.y)) - TERRA * 0.5; if (this.pos.y < baix) { this.pos.y = baix; v.y = Math.max(0, v.y); }

    // l'avís: el més greu dels d'aquest fotograma; compta quan comença
    this.avis = avisos.has('paret') ? 'paret' : avisos.has('terra') ? 'terra' : avisos.has('limit') ? 'limit' : avisos.has('sostre') ? 'sostre' : null;
    if (this.avis && this.avis !== this.abans) this.activacions++; this.abans = this.avis;
    this.pinta(dt);
  }

  /** A mà: res no frena ni aparta la guarda de les parets, i el vent se l'emporta de costat. Si topa, rebota una mica i continua. */
  private pasMa(dt: number, c: Comandament, yaw: number): void {
    const M = THREE.MathUtils, v = this.vel, t = this.t, dif = VOLTA(yaw + Math.PI - this.rumb), mou = c.endavant !== 0 || c.costat !== 0;
    this.gir += ((mou ? M.clamp(dif * 2.5, -0.9, 0.9) : 0) - this.gir) * (1 - Math.exp(-dt * 4)); this.rumb = VOLTA(this.rumb + this.gir * dt);
    const f = V(Math.sin(this.rumb), 0, Math.cos(this.rumb)), d = V(-f.z, 0, f.x), vent = Math.sin(t * 0.8) * 1.5 + Math.sin(t * 2.1 + 1) * 0.8;
    const vol = f.clone().multiplyScalar(c.endavant > 0 ? 6.5 : c.endavant * 4).addScaledVector(d, c.costat * 4.2 + vent); vol.y = c.amunt * 3.5;
    v.lerp(vol, 1 - Math.exp(-dt * 1.7)); this.empenta += (0.45 + (mou ? 0.25 : 0) - this.empenta) * (1 - Math.exp(-dt * 3)); this.copT -= dt; this.avis = this.abans = null;
    this.pos.addScaledVector(v, dt);
    for (const [ff, dd] of [[0, 3], [0, -3], [2, 2.6], [2, -2.6], [-2, 2.6], [-2, -2.6], [3.4, 0], [-3.4, 0]]) {
      const o = f.clone().multiplyScalar(ff).addScaledVector(d, dd), h = this.superficie(this.pos.x + o.x, this.pos.z + o.z); if (Number.isNaN(h) || h < this.pos.y - 1.2) continue;
      const n = o.normalize(), cap = v.dot(n); this.pos.addScaledVector(n, -0.12); if (cap > -0.8) v.addScaledVector(n, -0.8 - cap - Math.max(0, cap) * 0.5);
      if (this.copT <= 0) { this.cops++; this.balanc += Math.sign(dd || 1) * 0.12; this.onCop?.(); } this.copT = Math.max(this.copT, 0.9);
    }
    const h = this.superficie(this.pos.x, this.pos.z); if (!Number.isNaN(h)) { const y = M.clamp(this.pos.y, h + SOTA + 3, Math.max(h + SOTA + 3, h + 20)); if (y !== this.pos.y) { this.pos.y += (y - this.pos.y) * (1 - Math.exp(-dt * 5)); v.y = 0; } }
    this.pinta(dt);
  }

  /** La inclinació: es tomba en els girs i de costat, i abaixa el morro quan accelera. */
  private pinta(dt: number) {
    this.motors?.pas(dt, this.empenta);
    const M = THREE.MathUtils, f = V(Math.sin(this.rumb), 0, Math.cos(this.rumb)), d = V(-f.z, 0, f.x), k = 1 - Math.exp(-dt * 3);
    this.balanc += (M.clamp(-this.gir * 0.18 + this.vel.dot(d) * 0.015, -0.28, 0.28) - this.balanc) * k;
    this.cap += (M.clamp(this.vel.dot(f) * 0.0035, -0.06, 0.14) - this.cap) * k;
    this.sura += ((this.apagada ? 1 : 0) - this.sura) * k; const s = this.sura;
    this.grup.position.copy(this.pos).setY(this.pos.y + Math.sin(this.t * 1.4) * 0.12);
    this.grup.rotation.set(this.cap + Math.sin(this.t * 0.9) * 0.025 * s, this.rumb, this.balanc + Math.sin(this.t * 0.7 + 1) * 0.045 * s, 'YXZ');
  }
  /** El més avall on pot anar en un punt (el centre): el que deixa l'estabilitzador. */
  minim(x: number, z: number): number { return this.terra(x, z, 370) + SOTA + TERRA + this.sobra; }
  /** Quant empeny ara (0–1), per al so. */
  get motor(): number { return this.empenta; }
}

/** Una balisa de la ruta: on és (x, z) i a quina alçada per sobre del terra (o `y`, l'alçada del món). `atura`: no passa sola, cal fer-hi una cosa (volta.ts). */
export interface Balisa { x: number; z: number; alt: number; y?: number; atura?: boolean; /** Al congost: s'hi passa de llarg, a fons, sense que la guarda freni per encarar-s'hi. */ llarg?: boolean; /** (1688) La mateixa balisa, per l'altre camí (ProvaVol.branca). */ altra?: { x: number; z: number; alt: number } }

/**
 * La prova de vol: la guarda, la ruta de balises, l'HUD (velocitat, alçada, l'estabilitzador) i la càmera de darrere.
 * main.ts la crea amb ?vol i, cada fotograma, li passa les tecles i el ratolí.
 */
export class ProvaVol {
  readonly guarda: GuardaVol;
  private anelles: THREE.Mesh[] = []; seguent = 0; private t = 0; private fet = -1; private avisT = 0; private avisAra: Avis | null = null; private ajudaFins = 25;
  private hud = document.createElement('div'); private marca = document.createElement('div'); private avisEl = document.createElement('div'); private ajudaEl = document.createElement('div');
  private mira = new THREE.Vector3(); private dist = 16;
  /** (1688) Quan la ruta té dos camins: 0, encara s'ha de triar (es veuen totes dues balises); 1, el de sempre; 2, l'altre. `noms`: els rètols de l'un i de l'altre. */
  branca: 0 | 1 | 2 = 0; noms: [string, string] = ['', '']; private altra: THREE.Mesh | null = null; private marca2 = document.createElement('div');

  constructor(private escena: THREE.Object3D, private mon: RAPIER.World, private superficie: (x: number, z: number) => number, limit: (x: number, z: number) => number,
    private ruta: Balisa[], private T: TextosVol, private so: { to(f0: number, f1: number, durada: number, vol: number): void }, private cronometre = true, corredor?: Corredor) {
    this.guarda = new GuardaVol(mon, superficie, limit, corredor);
  }

  async inicia(inici: THREE.Vector3, rumb: number): Promise<void> {
    await this.guarda.carrega(this.escena); this.guarda.posa(inici, rumb); this.mira.copy(inici);
    const mat = (o: number) => new THREE.MeshBasicNodeMaterial({ color: new THREE.Color('#ffb347'), transparent: true, opacity: o, depthWrite: false, blending: THREE.AdditiveBlending });
    for (const b of this.ruta) { const m = new THREE.Mesh(new THREE.TorusGeometry(9, 0.35, 8, 48), mat(0.25)); m.position.set(b.x, inici.y, b.z); m.renderOrder = 4; this.escena.add(m); this.anelles.push(m); }
    if (this.ruta.some((b) => b.altra)) { this.altra = new THREE.Mesh(new THREE.TorusGeometry(9, 0.35, 8, 48), mat(0.85)); (this.altra.material as THREE.MeshBasicNodeMaterial).color.set('#7fd0e8'); this.altra.visible = false; this.escena.add(this.altra); }
    // l'HUD
    const css = document.createElement('style');
    css.textContent = `#vol { left: 22px; top: 18px; font: 600 15px/1.5 system-ui; color: #eef0f1; background: rgba(11,13,16,.55); padding: 8px 14px; border-radius: 8px; }
      #vol .est { color: #8fd18a; } #vol .est.actiu { color: #ffb347; }
      html:has(#foscor:not(.fora)) :is(#vol, #volAjuda, #volMarca, #volMarca2, #volAvis) { opacity: 0 !important; }
      #volAvis { left: 50%; top: max(22vh, 256px); transform: translateX(-50%); font: 700 20px system-ui; letter-spacing: .06em; color: #1c1a21; background: #ffb347; padding: 8px 20px; border-radius: 6px; }
      .volMarca { left: 0; top: 0; color: #ffb347; font: 700 14px system-ui; } #volMarca2 { color: #7fd0e8; } .volMarca i { position: absolute; left: -14px; top: -14px; width: 24px; height: 24px; border: 3px solid currentColor; border-radius: 50%; }
      .volMarca span { position: absolute; left: -70px; top: 18px; width: 140px; text-align: center; }
      .volMarca b { position: absolute; left: -9px; top: -12px; font-size: 18px; display: none; transform-origin: 9px 12px; } .volMarca.fora b { display: block; }
      #volAjuda { left: 22px; top: 122px; font: 15px/1.6 system-ui; color: #eef0f1; background: rgba(11,13,16,.62); padding: 10px 16px; border-radius: 8px; white-space: pre-line; } #volAjuda kbd { font: 600 13px system-ui; border: 1px solid #eef0f1aa; border-radius: 4px; padding: 0 5px; }`;
    document.head.append(css);
    for (const [e, id] of [[this.hud, 'vol'], [this.marca, 'volMarca'], [this.marca2, 'volMarca2'], [this.avisEl, 'volAvis'], [this.ajudaEl, 'volAjuda']] as const) { e.id = id; e.className = 'hud' + (id.startsWith('volMarca') ? ' volMarca' : ''); document.body.append(e); }
    this.hud.classList.add('hi'); this.ajudaEl.innerHTML = this.T.ajuda; this.ajudaEl.classList.add('hi'); this.marca.innerHTML = this.marca2.innerHTML = '<i></i><b>➤</b><span></span>';
  }

  /** La balisa següent, o la que es digui. */
  avanca(): void { this.salta(this.seguent + 1); this.so.to(660, 990, 0.3, 0.16); }
  /** Sense l'ajuda de les tecles (el pla final de l'epíleg). */
  amagaAjuda(): void { this.ajudaFins = 0; }
  /** (2185) Mentre la càmera és d'una escena, cap marca: la posició és la de l'última vegada. */
  amagaMarques(): void { this.marca.classList.remove('hi'); this.marca2.classList.remove('hi'); }
  salta(n: number): void { this.seguent = n; if (n >= this.anelles.length && this.fet < 0) this.fet = this.t; }

  /** Cada fotograma. */
  pas(dt: number, c: Comandament, yaw: number): void {
    this.t += dt; const g = this.guarda; g.iman = this.ruta[this.seguent]?.llarg ? null : this.anelles[this.seguent]?.position ?? null; g.pas(dt, c, yaw);
    // les balises: l'alçada, quan el terra ja s'ha carregat; la següent, ben encesa
    // (l'alçada, cada mig segon: una balisa sempre és on la guarda hi pot arribar, per sobre del que deixa l'estabilitzador)
    const alca = Math.floor(this.t * 2) !== Math.floor((this.t - dt) * 2);
    this.anelles.forEach((m, i) => {
      const r = this.ruta[i], b: Balisa = r.altra && this.branca === 2 ? { ...r, ...r.altra } : r; m.position.x = b.x; m.position.z = b.z; const h = this.superficie(b.x, b.z), min = alca ? this.guarda.minim(b.x, b.z) : NaN;
      if (b.y !== undefined) m.position.y = b.y; else if (b.llarg) { if (!Number.isNaN(h)) m.position.y = h + b.alt; } else if (alca && !Number.isNaN(h)) m.position.y = Math.max(h + b.alt, min + 2);
      const n = this.ruta[i + 1] ?? this.ruta[i - 1]; if (b.atura) m.rotation.set(Math.PI / 2, 0, 0); else if (n) m.lookAt(n.x, m.position.y, n.z);
      m.visible = i >= this.seguent && !(b.atura && this.guarda.fixa);      // (ja hi és, bevent o deixant la barca: l'anella li quedaria tot al voltant, i la càmera a dins, 1667)
      // (2184) les d'aturar-s'hi, ajagudes i amples com un tros de poble: de prop, el tub ratllava les teulades i la guarda de groc; s'apaguen en arribar-hi
      (m.material as THREE.MeshBasicNodeMaterial).opacity = (i === this.seguent ? 0.85 + Math.sin(this.t * 5) * 0.15 : 0.18) * (b.atura ? THREE.MathUtils.smoothstep(Math.hypot(m.position.x - this.guarda.pos.x, m.position.z - this.guarda.pos.z), 24, 48) : 1);
    });
    const A = this.altra, a2 = this.triant ? this.ruta[this.seguent].altra! : null; if (A) { A.visible = !!a2; if (a2) { const h = this.superficie(a2.x, a2.z); if (!Number.isNaN(h)) A.position.set(a2.x, h + a2.alt, a2.z); A.lookAt(g.pos.x, A.position.y, g.pos.z); } }
    const ara = this.anelles[this.seguent];
    // compta si hi passa a través, o per sobre si l'estabilitzador no la deixa baixar tant
    if (ara && !this.ruta[this.seguent].atura && Math.hypot(ara.position.x - g.pos.x, ara.position.z - g.pos.z) < (this.ruta[this.seguent].llarg ? 30 : 14) && g.pos.y - ara.position.y > -14 && g.pos.y - ara.position.y < 24) { this.seguent++; this.so.to(660, 990, 0.3, 0.16); if (this.seguent === this.anelles.length) { this.fet = this.t; this.so.to(520, 1320, 0.9, 0.18); } }
    // l'avís de l'estabilitzador: es queda una estona a la pantalla, amb un xiulet quan comença
    // (2071: sobre l'aigua, a l'alçada de les balises o baixant a la que toca, l'estabilitzador fa la seva feina i calla; avisa de qui va més avall que la ruta)
    const B = this.anelles[this.seguent]?.position, baixa = !!this.ruta[this.seguent]?.atura && !!B && Math.hypot(B.x - g.pos.x, B.z - g.pos.z) < 45;
    const avis = g.avis === 'terra' && g.damuntAigua ? (B && (baixa || g.pos.y > B.y - 1.5) ? null : g.arran ? 'aigua' : 'terra') : g.avis;
    if (avis) { if (avis !== this.avisAra) { this.avisEl.textContent = this.T.avisos[avis]; if (this.avisT <= 0) this.so.to(880, 660, 0.22, 0.12); } this.avisAra = avis; this.avisT = 1.6; }
    this.avisT -= dt; if (this.avisT <= 0) this.avisAra = null; this.avisEl.classList.toggle('hi', this.avisT > 0);
    if (c.endavant || c.costat || c.amunt) this.ajudaFins = Math.min(this.ajudaFins, this.t + 12); this.ajudaEl.classList.toggle('hi', this.t < this.ajudaFins);
    const alt = g.pos.y - SOTA - this.superficie(g.pos.x, g.pos.z);
    this.hud.innerHTML = `${this.T.velocitat} ${Math.round(g.vel.length() * 3.6)} km/h<br>${this.T.alcada} ${Number.isFinite(alt) ? Math.max(0, Math.round(alt)) : '–'} m<br>`
      + `<span class="est ${this.avisT > 0 || g.ma ? 'actiu' : ''}">${g.ma ? '○ ' + this.T.senseEst : '● ' + this.T.estabilitzador}</span> · ${Math.min(this.seguent, this.anelles.length)}/${this.anelles.length}`
      + (this.fet >= 0 && this.cronometre ? `<br>${this.T.fi.replace('{t}', `${Math.floor(this.fet / 60)}:${String(Math.floor(this.fet % 60)).padStart(2, '0')}`).replace('{n}', cops(this.T.salts, g.activacions))}<br>${this.T.torna}` : '');
  }

  /** La càmera, darrere i una mica per sobre; si el ratolí no es toca, es posa sola darrere la guarda (com a la bici). */
  camera(camera: THREE.PerspectiveCamera, yaw: number, pitch: number, dt: number): void {
    const g = this.guarda, k = 1 - Math.exp(-dt * 8); this.mira.lerp(g.pos.clone().setY(g.pos.y + 2.2), k);
    const p = THREE.MathUtils.clamp(pitch - 0.12, -1.0, 0.45), dir = V(Math.sin(yaw) * Math.cos(p), -Math.sin(p), Math.cos(yaw) * Math.cos(p));
    const volguda = 15 + g.vel.length() * 0.12, h = this.mon.castRay(new RAPIER.Ray(this.mira, dir), volguda + 1, true, F);
    const d = h ? Math.max(4, h.timeOfImpact - 1) : volguda; this.dist = d < this.dist ? d : this.dist + (d - this.dist) * (1 - Math.exp(-dt * 3));
    camera.position.copy(this.mira).addScaledVector(dir, this.dist);
    const terra = this.superficie(camera.position.x, camera.position.z); if (Number.isFinite(terra)) camera.position.y = Math.max(camera.position.y, terra + 1.5);
    camera.lookAt(this.mira); camera.fov = 62 + THREE.MathUtils.smoothstep(g.vel.length(), 15, 38) * 10; camera.updateProjectionMatrix();
    // la marca de la balisa següent: on cau a la pantalla, o a la vora si no s'hi veu
    camera.updateMatrixWorld(); const tria = this.triant; this.pintaMarca(this.marca, this.anelles[this.seguent], tria ? this.noms[0] : this.T.balisa, camera); this.pintaMarca(this.marca2, tria ? this.altra : null, this.noms[1], camera);
  }
  /** Si ara s'ha de triar camí. */
  private get triant(): boolean { return !this.branca && !!this.ruta[this.seguent]?.altra; }
  private pintaMarca(marca: HTMLElement, b: THREE.Mesh | null | undefined, nom: string, camera: THREE.PerspectiveCamera): void {
    const g = this.guarda; marca.classList.toggle('hi', !!b?.visible); if (!b?.visible) return;
    const q = b.position.clone().applyMatrix4(camera.matrixWorldInverse), W = innerWidth, H = innerHeight, darrere = q.z > -0.1;
    const kk = H / 2 / Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) / Math.max(0.1, Math.abs(q.z)); let x = q.x * kk, y = -q.y * kk;
    // (1539) si és darrere, a la vora del costat cap on s'ha de girar, amb una fletxa i «enrere»; si és fora de la pantalla, la fletxa hi apunta
    const fora = darrere || Math.abs(x) > W / 2 - 50 || Math.abs(y) > H / 2 - 50;
    if (darrere) { x = (q.x >= 0 ? 1 : -1) * (W / 2 - 90); y = THREE.MathUtils.clamp(-q.y / Math.max(1, Math.hypot(q.x, q.z)) * H / 2, -H / 4, H / 4); }
    else if (fora) { const s = Math.min((W / 2 - 90) / Math.max(1, Math.abs(x)), (H / 2 - 60) / Math.max(1, Math.abs(y))); x *= s; y *= s; }
    marca.style.transform = `translate(${W / 2 + x}px, ${H / 2 + y}px)`; marca.classList.toggle('fora', fora);
    // (2183) mai damunt d'un text
    const mx = W / 2 + x, my = H / 2 + y; marca.style.visibility = ['peu', 'pista', 'volAvis'].some((id) => { const e = document.getElementById(id); if (!e?.classList.contains('hi')) return false; const r = e.getBoundingClientRect(); return mx > r.left - 50 && mx < r.right + 50 && my > r.top - 40 && my < r.bottom + 16; }) ? 'hidden' : '';
    const fl = marca.querySelector('b') as HTMLElement; fl.style.transform = `rotate(${Math.atan2(y, x)}rad) translateX(26px)`;
    marca.querySelector('span')!.textContent = `${nom}${darrere ? ' · ' + this.T.enrere : ''} · ${Math.round(b.position.distanceTo(g.pos))} m`;
  }

  get acabada(): boolean { return this.fet >= 0; }
  /** Per a la prova automàtica: la balisa següent (o null) i on és. */
  get balisa(): THREE.Vector3 | null { return this.anelles[this.seguent]?.position ?? null; }
}
