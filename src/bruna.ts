/**
 * La Bruna (prova 2 del pla): el controlador de Rapier i l'animació. Corre, salta amb la gravetat de la Tèbia i
 * s'enfila a qualsevol paret prou dreta (terreny o roca) mentre li quedi resistència.
 *
 * El model és models/bruna.py (Blender): esquelet de Rocketbox i les seves animacions de captura de moviment (dreta,
 * camina, corre, esprinta), que es barregen segons la velocitat amb una fase de passa compartida (bruna.json diu la
 * velocitat de cada animació i en quin moment hi va el peu esquerre davant). A l'aire, el cicle de córrer s'atura al
 * moment de vol; a la paret, els braços i les cames es posen per programa (`apunta`).
 *
 * Estats: a terra, a l'aire, a la paret, i «pujant» (el moment de passar per damunt de la vora quan s'acaba la paret).
 */
import * as THREE from 'three/webgpu';
import RAPIER from '@dimforge/rapier3d-compat';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

export const GRAVETAT = Number(new URLSearchParams(location.search).get('g') ?? 3.4);
const ALCADA = 1.62, RADI = 0.3, MIG = ALCADA / 2 - RADI;          // càpsula: 1,62 m
const CORRE = 4.2, ESPRINT = 6.5, CAMINA = 1.5, SALT = 2.1;         // m/s (les del mocap: 1,1 / 3 / 5); salt en metres
const ENFILA = 1.5, RESIST = 10;                                     // m/s a la paret; segons de resistència
const SOLA = 0.03;                                                   // el controlador la deixa 3 cm amunt del terra (l'offset): el model hi baixa
const PARET = 0.62;                                                  // normal.y per sota de la qual és paret (52°, on ja no hi pot caminar)

export type Estat = 'terra' | 'aire' | 'paret' | 'pujant';
export interface Entrada { x: number; z: number; salta: boolean; esprint: boolean; camina: boolean; /** velocitat màxima (m/s), als interiors */ maxim?: number }

const Y = new THREE.Vector3(0, 1, 0);
const LOCO = ['dreta', 'camina', 'corre', 'esprinta'] as const;
type Info = Record<string, { velocitat: number; durada: number; esquerre: number; vol: number }>;
const Q = new THREE.Quaternion(), Q2 = new THREE.Quaternion(), A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3();

export class Bruna {
  readonly grup = new THREE.Group();
  private cos = new THREE.Group();
  readonly pos = new THREE.Vector3();
  readonly vel = new THREE.Vector3();
  estat: Estat = 'aire';
  resistencia = RESIST;
  readonly resistMax = RESIST;
  /** Als interiors ni s'enfila ni salta. */
  aDins = false;
  private gest = { t: 1, on: new THREE.Vector3() };   // allarga el braç cap a un punt (agafar, obrir): t de 0 a 1
  rumb = 0;                                  // cap on mira (radians, 0 = +z)
  private normal = new THREE.Vector3();             // de la paret on és
  private pujada = { t: 0, de: new THREE.Vector3(), a: new THREE.Vector3() };
  private saltAbans = false;
  private terraT = 0;                               // quanta estona fa que trepitja terra (per recuperar resistència)
  private noAgafa = 0;                              // després d'esgotar-se, una estona sense poder-se agafar
  private ossos = new Map<string, THREE.Bone>();
  private mixer!: THREE.AnimationMixer;
  private accions = new Map<string, THREE.AnimationAction>();
  private info!: Info;
  private fase = 0; private faseParet = 0; private aireT = 0; private velSuau = 0;
  private pesAire = 0; private pesParet = 0;
  private body!: RAPIER.RigidBody; private col!: RAPIER.Collider; private kcc!: RAPIER.KinematicCharacterController;

  constructor(private mon: RAPIER.World, private qui: 'bruna' | 'iri' | 'iri-real' = 'bruna') {}

  async inicia(scene: THREE.Scene, on: THREE.Vector3): Promise<void> {
    const [gltf, info] = await Promise.all([new GLTFLoader().loadAsync(`models/${this.qui}.glb`), fetch(`models/${this.qui}.json`).then((r) => r.json())]);
    const g = gltf.scene; this.info = info;
    this.cos.add(g); this.grup.add(this.cos); scene.add(this.grup);
    g.traverse((o) => {
      if ((o as THREE.Mesh).isMesh) { o.castShadow = true; o.receiveShadow = true; o.frustumCulled = false; }
      if ((o as THREE.Bone).isBone) this.ossos.set(o.name.replace(/^Bip01_?/, '').replace(/_/g, ' ').trim(), o as THREE.Bone);
    });
    this.mixer = new THREE.AnimationMixer(g);
    for (const clip of gltf.animations) this.accions.set(clip.name, this.mixer.clipAction(clip));
    const corre = gltf.animations.find((c) => c.name === 'corre')!.clone(); corre.name = 'aire';
    this.accions.set('aire', this.mixer.clipAction(corre));
    for (const a of this.accions.values()) { a.play(); a.setEffectiveWeight(0); a.timeScale = 0; }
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

  /** Es gira cap a `p` i hi allarga la mà (provisional: Rocketbox no té cap animació d'agafar). */
  allarga(p: THREE.Vector3): void {
    this.gest.t = 0; this.gest.on.copy(p);
    if (this.estat === 'terra') this.rumb = Math.atan2(p.x - this.pos.x, p.z - this.pos.z);
  }

  /** `yaw`: cap on mira la càmera, per fer les tecles relatives a la càmera. */
  pas(dt: number, e: Entrada, yaw: number): void {
    const salta = e.salta && !this.saltAbans && !this.aDins; this.saltAbans = e.salta;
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
      const max = Math.min(e.maxim ?? Infinity, e.camina ? CAMINA : e.esprint ? ESPRINT : CORRE);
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
      if (vol.lengthSq() > 0.25 && !this.aDins && this.resistencia > 1 && this.noAgafa <= 0) {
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
      if (vol.lengthSq() > 0.25 && !this.aDins && this.resistencia > 1 && this.noAgafa <= 0) {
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

  private anima(dt: number): void {
    const hv = Math.hypot(this.vel.x, this.vel.z), terra = this.estat === 'terra';
    this.velSuau += ((terra ? hv : 0) - this.velSuau) * Math.min(1, dt * 8);
    const v = this.velSuau, I = this.info;
    // pesos de la locomoció: entre les dues animacions més properes per velocitat
    const vs = LOCO.map((n) => I[n].velocitat);
    const pes = new Map<string, number>(LOCO.map((n) => [n, 0]));
    let i = 0; while (i < vs.length - 2 && v > vs[i + 1]) i++;
    const k = THREE.MathUtils.clamp((v - vs[i]) / (vs[i + 1] - vs[i]), 0, 1);
    pes.set(LOCO[i], 1 - k); pes.set(LOCO[i + 1], k);
    // la fase de passa, compartida: avança amb la freqüència barrejada, escalada perquè els peus no rellisquin
    let vb = 0, fq = 0;
    for (const n of LOCO) { const w = pes.get(n)!; if (n === 'dreta') continue; vb += w * I[n].velocitat; fq += w / I[n].durada; }
    if (vb > 0.05) this.fase = (this.fase + dt * fq * Math.min(1.6, v / vb) / Math.max(0.05, 1 - pes.get('dreta')!)) % 1;
    for (const n of LOCO) {
      const a = this.accions.get(n)!;
      a.time = n === 'dreta' ? (a.time + dt) % I.dreta.durada : ((this.fase + I[n].esquerre) % 1) * I[n].durada;
    }
    // a l'aire, el moment de vol de córrer; a la paret, la pose dreta i a sobre els braços i les cames
    const paret = this.estat === 'paret' || this.estat === 'pujant';
    this.pesAire += ((this.estat === 'aire' && this.aireT > 0.08 ? 1 : 0) - this.pesAire) * Math.min(1, dt * 10);
    this.pesParet += ((paret ? 1 : 0) - this.pesParet) * Math.min(1, dt * 10);
    this.accions.get('aire')!.time = I.corre.vol;
    const resta = (1 - this.pesAire) * (1 - this.pesParet);
    for (const n of LOCO) this.accions.get(n)!.setEffectiveWeight(pes.get(n)! * resta + (n === 'dreta' ? this.pesParet * (1 - this.pesAire) : 0));
    this.accions.get('aire')!.setEffectiveWeight(this.pesAire);
    this.mixer.update(0);
    this.grup.position.copy(this.pos).y -= SOLA;
    this.grup.rotation.y = this.rumb;
    this.cos.position.set(0, 0, this.pesParet * 0.12);
    if (this.pesParet > 0.01) this.enfila(this.pesParet);
    if (this.gest.t < 1) {
      this.gest.t = Math.min(1, this.gest.t + dt / 0.9);
      const w = Math.sin(this.gest.t * Math.PI);
      this.grup.updateMatrixWorld(true);
      const d = this.gest.on.clone().sub(this.pos).setY(this.gest.on.y - this.pos.y - 1.3).applyQuaternion(this.grup.quaternion.clone().invert()).normalize();
      this.apunta('R UpperArm', 'R Forearm', d.x - 0.15, d.y - 0.25, d.z, w); this.apunta('R Forearm', 'R Hand', d.x, d.y + 0.1, d.z, w);
    }
  }

  /** La pose de la paret: braços amunt i cames plegades, alternant amb el moviment (direccions al marc de la Bruna:
   * +x a la seva esquerra, +y amunt, +z endavant, cap a la paret). */
  private enfila(w: number): void {
    this.grup.updateMatrixWorld(true);
    const f = this.faseParet * Math.PI * 2;
    for (const [c, s, ph] of [['L', 1, 0], ['R', -1, Math.PI]] as const) {
      const p = Math.sin(f + ph);
      this.apunta(`${c} UpperArm`, `${c} Forearm`, s * 0.35, 1, 0.35 + p * 0.1, w);
      this.apunta(`${c} Forearm`, `${c} Hand`, s * 0.1, 1, 0.25 - p * 0.15, w);
      this.apunta(`${c} Thigh`, `${c} Calf`, s * 0.25, -0.35 + p * 0.45, 0.75, w);
      this.apunta(`${c} Calf`, `${c} Foot`, s * 0.05, -1, -0.05, w);
    }
  }

  /** Gira l'os `nom` perquè apunti (cap al fill) a la direcció (x, y, z) del marc de la Bruna, amb pes w. */
  private apunta(nom: string, fill: string, x: number, y: number, z: number, w: number): void {
    const o = this.ossos.get(nom), c = this.ossos.get(fill); if (!o || !c) return;
    o.getWorldPosition(A); c.getWorldPosition(B);
    B.sub(A).normalize();
    C.set(x, y, z).normalize().applyQuaternion(this.grup.quaternion);
    Q.setFromUnitVectors(B, C); Q2.identity().slerp(Q, w);
    // gir al món → local: q_local' = q_pare⁻¹ · Q · q_món
    o.getWorldQuaternion(TMP);
    o.parent!.getWorldQuaternion(PARE).invert();
    o.quaternion.copy(PARE.multiply(Q2).multiply(TMP));
    o.updateMatrixWorld(true);
  }
}

const TMP = new THREE.Quaternion(), PARE = new THREE.Quaternion();

function girVers(a: number, b: number, k: number): number {
  let d = b - a; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2;
  return a + d * Math.min(1, k);
}
