/**
 * La Bruna (prova 2 del pla): el controlador de Rapier i l'animació, calculada en directe com a Resclosa (persona.ts).
 * Corre, salta amb la gravetat de la Tèbia i s'enfila a qualsevol paret prou dreta (terreny o roca) mentre li quedi
 * resistència. El model és provisional: l'Iri de Resclosa.
 *
 * Estats: a terra, a l'aire, a la paret, i «pujant» (el moment de passar per damunt de la vora quan s'acaba la paret).
 */
import * as THREE from 'three/webgpu';
import RAPIER from '@dimforge/rapier3d-compat';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

export const GRAVETAT = Number(new URLSearchParams(location.search).get('g') ?? 3.4);
const ALCADA = 1.62, RADI = 0.3, MIG = ALCADA / 2 - RADI;          // càpsula: 1,62 m
const CORRE = 5.2, ESPRINT = 8, CAMINA = 2.2, SALT = 2.1;           // m/s; salt en metres
const ENFILA = 1.5, RESIST = 10;                                     // m/s a la paret; segons de resistència
const PARET = 0.62;                                                  // normal.y per sota de la qual és paret (52°, on ja no hi pot caminar)

export type Estat = 'terra' | 'aire' | 'paret' | 'pujant';
export interface Entrada { x: number; z: number; salta: boolean; esprint: boolean; camina: boolean }

const X = new THREE.Vector3(1, 0, 0), Y = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3(0, 0, 1);
const D = new THREE.Quaternion(), T = new THREE.Quaternion();

export class Bruna {
  readonly grup = new THREE.Group();
  private cos = new THREE.Group();
  readonly pos = new THREE.Vector3();
  readonly vel = new THREE.Vector3();
  estat: Estat = 'aire';
  resistencia = RESIST;
  readonly resistMax = RESIST;
  private rumb = 0;                                  // cap on mira (radians, 0 = +z)
  private normal = new THREE.Vector3();             // de la paret on és
  private pujada = { t: 0, de: new THREE.Vector3(), a: new THREE.Vector3() };
  private saltAbans = false;
  private terraT = 0;                               // quanta estona fa que trepitja terra (per recuperar resistència)
  private noAgafa = 0;                              // després d'esgotar-se, una estona sense poder-se agafar
  private ossos = new Map<string, { os: THREE.Bone; repos: THREE.Quaternion; pare: THREE.Quaternion; inv: THREE.Quaternion }>();
  private fase = 0; private faseParet = 0; private aireT = 0; private velSuau = 0; private inclina = 0;
  private body!: RAPIER.RigidBody; private col!: RAPIER.Collider; private kcc!: RAPIER.KinematicCharacterController;

  constructor(private mon: RAPIER.World) {}

  async inicia(scene: THREE.Scene, on: THREE.Vector3): Promise<void> {
    const g = (await new GLTFLoader().loadAsync('models/bruna.glb')).scene;
    this.cos.add(g); this.cos.scale.setScalar(ALCADA); this.grup.add(this.cos); scene.add(this.grup);
    g.updateMatrixWorld(true);
    g.traverse((o) => {
      if ((o as THREE.Mesh).isMesh) { o.castShadow = true; o.receiveShadow = true; o.frustumCulled = false; }
      if (!(o as THREE.Bone).isBone) return;
      const pare = o.parent!.getWorldQuaternion(new THREE.Quaternion());
      this.ossos.set(o.name, { os: o as THREE.Bone, repos: o.quaternion.clone(), pare, inv: pare.clone().invert() });
    });
    this.body = this.mon.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(on.x, on.y + ALCADA / 2, on.z));
    this.col = this.mon.createCollider(RAPIER.ColliderDesc.capsule(MIG, RADI).setFriction(0), this.body);
    const k = this.kcc = this.mon.createCharacterController(0.03);
    k.setUp({ x: 0, y: 1, z: 0 });
    k.setMaxSlopeClimbAngle((52 * Math.PI) / 180);
    k.setMinSlopeSlideAngle((58 * Math.PI) / 180);
    k.enableAutostep(0.5, 0.25, false);
    k.enableSnapToGround(0.5);
    k.setSlideEnabled(true);
    this.pos.copy(on);
  }

  /** Posa la Bruna en un lloc (la demo i el començament). */
  teletransporta(p: THREE.Vector3): void {
    this.body.setNextKinematicTranslation({ x: p.x, y: p.y + ALCADA / 2, z: p.z });
    this.body.setTranslation({ x: p.x, y: p.y + ALCADA / 2, z: p.z }, true);
    this.pos.copy(p); this.vel.set(0, 0, 0); this.estat = 'terra';
  }

  /** `yaw`: cap on mira la càmera, per fer les tecles relatives a la càmera. */
  pas(dt: number, e: Entrada, yaw: number): void {
    const salta = e.salta && !this.saltAbans; this.saltAbans = e.salta;
    if (this.estat !== 'terra') this.terraT = 0;
    this.noAgafa = Math.max(0, this.noAgafa - dt);
    const fw = new THREE.Vector3(-Math.sin(yaw), 0, -Math.cos(yaw)), dr = new THREE.Vector3(-fw.z, 0, fw.x);
    const vol = fw.multiplyScalar(e.z).add(dr.multiplyScalar(e.x));
    if (vol.lengthSq() > 1) vol.normalize();
    let mou = new THREE.Vector3();

    if (this.estat === 'pujant') {
      const p = this.pujada; p.t += dt / 0.45;
      const k = Math.min(1, p.t), s = k * k * (3 - 2 * k);
      // primer amunt, després endavant
      const nou = new THREE.Vector3().copy(p.de).lerp(p.a, s); nou.y = p.de.y + (p.a.y - p.de.y) * Math.min(1, k * 1.6);
      this.body.setNextKinematicTranslation({ x: nou.x, y: nou.y + ALCADA / 2, z: nou.z });
      this.pos.copy(nou);
      if (k >= 1) { this.estat = 'terra'; this.vel.set(0, 0, 0); }
      this.anima(dt);
      return;
    }

    if (this.estat === 'paret') {
      this.resistencia -= dt * (vol.lengthSq() > 0.01 ? 1 : 0.35);
      const amunt = Y.clone().addScaledVector(this.normal, -this.normal.y).normalize();
      const costat = new THREE.Vector3().crossVectors(amunt, this.normal).normalize();
      // a la paret, W és amunt i A/D de costat (respecte de la càmera, però dins del pla de la paret)
      const iy = e.z, ix = new THREE.Vector3(-Math.sin(yaw + Math.PI / 2), 0, -Math.cos(yaw + Math.PI / 2)).dot(costat) > 0 ? e.x : -e.x;
      const v = amunt.multiplyScalar(iy * ENFILA).add(costat.multiplyScalar(ix * ENFILA * 0.8));
      this.vel.copy(v);
      mou = v.clone().multiplyScalar(dt).addScaledVector(this.normal, -0.6 * dt);
      if (salta && this.resistencia > 1.2) {                        // salt de paret: una estirada amunt
        this.resistencia -= 1.2; this.vel.copy(Y).multiplyScalar(4.2).addScaledVector(this.normal, 0.4); this.estat = 'aire';
      }
      if (this.resistencia <= 0 || (e.z < -0.5 && this.aTerraSotaPeus())) {
        if (this.resistencia <= 0) this.noAgafa = 1.5;
        this.estat = 'aire'; this.vel.copy(this.normal).multiplyScalar(1.2);
      }
      this.faseParet += (Math.abs(iy) + Math.abs(ix) * 0.7) * dt * 1.6;
    } else {
      const terra = this.estat === 'terra';
      const max = e.camina ? CAMINA : e.esprint ? ESPRINT : CORRE;
      const obj = vol.clone().multiplyScalar(max);
      const acc = terra ? 30 : 6;
      const hv = new THREE.Vector3(this.vel.x, 0, this.vel.z);
      hv.lerp(obj, 1 - Math.exp(-acc * dt * 0.35));
      this.vel.x = hv.x; this.vel.z = hv.z;
      if (terra) {
        this.vel.y = -0.5;
        if (salta) { this.vel.y = Math.sqrt(2 * GRAVETAT * SALT); this.estat = 'aire'; this.aireT = 0; }
        this.terraT += dt;
        if (this.terraT > 0.5) this.resistencia = Math.min(RESIST, this.resistencia + dt * 4);
      } else {
        this.vel.y = Math.max(-25, this.vel.y - GRAVETAT * dt);
        this.aireT += dt;
      }
      mou = this.vel.clone().multiplyScalar(dt);
      if (vol.lengthSq() > 0.01) this.rumb = girVers(this.rumb, Math.atan2(vol.x, vol.z), dt * 10);
      // anant cap a una paret, s'hi agafa
      if (vol.lengthSq() > 0.25 && this.resistencia > 1 && this.noAgafa <= 0) {
        const pr = this.paretDavant(new THREE.Vector3(Math.sin(this.rumb), 0, Math.cos(this.rumb)));
        if (pr && (this.estat === 'aire' || pr.dist < 0.4)) { this.normal.copy(pr.n); this.estat = 'paret'; this.vel.set(0, 0, 0); }
      }
    }

    this.kcc.computeColliderMovement(this.col, mou, RAPIER.QueryFilterFlags.EXCLUDE_SENSORS);
    const m = this.kcc.computedMovement();
    const t = this.body.translation();
    this.body.setNextKinematicTranslation({ x: t.x + m.x, y: t.y + m.y, z: t.z + m.z });
    this.pos.set(t.x + m.x, t.y + m.y - ALCADA / 2, t.z + m.z);

    if (this.estat === 'paret') {
      this.rumb = Math.atan2(-this.normal.x, -this.normal.z);
      const pr = this.paretDavant(this.normal.clone().negate(), 1.0);
      if (!pr) {
        // s'ha acabat la paret: si pujava, passa per damunt de la vora; si no, cau
        if (this.vel.y > 0.1) this.vora(); else { this.estat = 'aire'; this.vel.set(0, 0, 0); }
      } else if (pr.n.y >= PARET + 0.15) { this.estat = 'terra'; }
      else this.normal.lerp(pr.n, 0.3).normalize();
    } else {
      // ha topat amb una paret massa dreta per caminar-hi, anant-hi de cara: s'hi agafa
      if (vol.lengthSq() > 0.25 && this.resistencia > 1 && this.noAgafa <= 0) {
        for (let i = 0; i < this.kcc.numComputedCollisions(); i++) {
          const c = this.kcc.computedCollision(i); if (!c) continue;
          const n = new THREE.Vector3(c.normal1.x, c.normal1.y, c.normal1.z);
          const cap = new THREE.Vector3(vol.x, 0, vol.z).normalize();
          if (n.y < PARET && n.y > -0.3 && n.dot(cap) < -0.35) { this.normal.copy(n); this.estat = 'paret'; this.vel.set(0, 0, 0); break; }
        }
      }
      const aterra = this.estat !== 'paret' && this.kcc.computedGrounded();
      if (this.estat === 'paret') { /* acaba d'agafar-s'hi */ }
      else if (aterra && this.vel.y <= 0) this.estat = 'terra';
      else if (!aterra && this.estat === 'terra') { this.estat = 'aire'; this.aireT = 0; this.vel.y = 0; }
      if (this.estat === 'aire' && m.y > mou.y + 0.0001 && this.vel.y > 0) this.vel.y = 0;    // (s'ha donat un cop al cap)
    }
    this.anima(dt);
  }

  /** Raig des del pit cap a `dir`: hi ha paret? */
  private paretDavant(dir: THREE.Vector3, abast = 0.7): { n: THREE.Vector3; dist: number } | null {
    const t = this.body.translation();
    for (const alt of [0.25, -0.35]) {
      const ray = new RAPIER.Ray({ x: t.x, y: t.y + alt, z: t.z }, { x: dir.x, y: dir.y, z: dir.z });
      const h = this.mon.castRayAndGetNormal(ray, RADI + abast, true, undefined, undefined, this.col);
      if (h && h.normal.y < PARET) return { n: new THREE.Vector3(h.normal.x, h.normal.y, h.normal.z), dist: h.timeOfImpact - RADI };
    }
    return null;
  }
  private aTerraSotaPeus(): boolean {
    const t = this.body.translation();
    return !!this.mon.castRay(new RAPIER.Ray({ x: t.x, y: t.y, z: t.z }, { x: 0, y: -1, z: 0 }), ALCADA / 2 + 0.15, true, undefined, undefined, this.col);
  }
  /** Passa per damunt de la vora: busca el terra just a l'altra banda i hi va en un moviment. */
  private vora(): void {
    const t = this.body.translation(), dins = this.normal.clone().negate().setY(0).normalize();
    const desde = new THREE.Vector3(t.x, t.y + ALCADA, t.z).addScaledVector(dins, 0.7);
    const h = this.mon.castRay(new RAPIER.Ray(desde, { x: 0, y: -1, z: 0 }), ALCADA * 1.5, true, undefined, undefined, this.col);
    if (!h) { this.estat = 'aire'; this.vel.set(0, 0, 0); return; }
    const y = desde.y - h.timeOfImpact;
    this.pujada = { t: 0, de: this.pos.clone(), a: new THREE.Vector3(desde.x, y + 0.02, desde.z) };
    this.estat = 'pujant';
  }

  // ---- L'animació ----

  /** Gira un os respecte del seu repòs, amb els eixos del model: endavant (X), de costat (Z) i sobre si mateix (Y). Com persona.ts. */
  private posa(nom: string, endavant: number, costat = 0, volta = 0): void {
    const o = this.ossos.get(nom); if (!o) return;
    D.setFromAxisAngle(X, -endavant);
    if (costat) D.multiply(T.setFromAxisAngle(Z, costat));
    if (volta) D.multiply(T.setFromAxisAngle(Y, volta));
    o.os.quaternion.copy(o.inv).multiply(D).multiply(o.pare).multiply(o.repos);
  }

  private anima(dt: number): void {
    const hv = Math.hypot(this.vel.x, this.vel.z), terra = this.estat === 'terra';
    this.velSuau += ((terra ? hv : 0) - this.velSuau) * Math.min(1, dt * 10);
    const v = this.velSuau;
    // el pas: un cicle cada dues passes; la gambada creix amb la velocitat
    const gambada = 0.9 + v * 0.17;
    this.fase += (v * dt) / (gambada * 2);
    const f = this.fase * Math.PI * 2, corre = Math.min(1, v / CORRE), camina = Math.min(1, v / 1.2);
    const paret = this.estat === 'paret' || this.estat === 'pujant' ? 1 : 0;
    const aire = this.estat === 'aire' ? Math.min(1, this.aireT * 4) : 0;
    this.inclina += ((corre * 0.18 + (v > CORRE + 0.5 ? 0.1 : 0)) - this.inclina) * Math.min(1, dt * 6);

    const cama = (n: 'E' | 'D', ph: number) => {
      const s = Math.sin(ph), c = Math.cos(ph);
      let cuixa = s * (0.25 + corre * 0.45) * camina, genoll = Math.max(0, -c) * (0.4 + corre * 0.9) * camina + 0.05, peu = 0;
      // a l'aire: una cama endavant i l'altra plegada
      const a = n === 'E' ? 1 : -1;
      cuixa += (a * 0.5 + 0.25 - cuixa) * aire; genoll += (0.9 + a * 0.3 - genoll) * aire;
      // a la paret: genolls amunt, alternant
      const pp = Math.sin(this.faseParet * Math.PI * 2 + (n === 'E' ? 0 : Math.PI));
      cuixa += (0.75 + pp * 0.35 - cuixa) * paret; genoll += (1.2 + pp * 0.35 - genoll) * paret;
      peu = -genoll * 0.3 + cuixa * 0.1;
      this.posa('cuixa' + n, cuixa); this.posa('cama' + n, -genoll); this.posa('peu' + n, peu);
    };
    cama('E', f); cama('D', f + Math.PI);
    const brac = (n: 'E' | 'D', ph: number) => {
      const s = n === 'E' ? 1 : -1;
      let b = -Math.sin(ph) * (0.25 + corre * 0.55) * camina, c = 0.2 + corre * 1.1, o = 0.08 + corre * 0.05;
      b += (1.4 - b) * aire * 0.6; o += (0.6 - o) * aire;
      const pp = Math.sin(this.faseParet * Math.PI * 2 + (n === 'E' ? Math.PI : 0));
      b += (2.6 + pp * 0.35 - b) * paret; c += (0.5 - pp * 0.35 - c) * paret; o += (0.25 - o) * paret;
      this.posa('brac' + n, b, s * o); this.posa('avant' + n, c);
    };
    brac('E', f); brac('D', f + Math.PI);
    this.posa('tronc', -this.inclina * 0.5 + paret * 0.15, 0, Math.sin(f) * 0.12 * corre);
    this.posa('pit', -this.inclina * 0.4, 0, Math.sin(f) * 0.1 * corre);
    this.posa('cap', this.inclina * 0.6 + paret * -0.5);
    // el cos: bota en cada pas; a la paret, enganxat
    const bot = terra ? Math.abs(Math.cos(f)) * 0.035 * corre : 0;
    this.cos.position.set(0, bot - paret * 0.0, paret * 0.12);
    this.grup.position.copy(this.pos);
    this.grup.rotation.y = this.rumb;
  }
}

function girVers(a: number, b: number, k: number): number {
  let d = b - a; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2;
  return a + d * Math.min(1, k);
}
