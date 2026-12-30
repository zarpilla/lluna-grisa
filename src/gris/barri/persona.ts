/**
 * La dona dels nivells (models/dona.py): un cos de Rocketbox amb moviments de captura (dreta, mira al voltant, camina, corre, ofereix una cosa, parla, escolta) i el fanalet
 * penjat de la mà dreta. A l'epíleg, les altres treballadores són el mateix model, vestides diferent (`altra`).
 */
import * as THREE from 'three/webgpu';
import { float, max, mix, mx_noise_float, smoothstep, step, texture, uv, vec3 } from 'three/tsl';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import { carregaGlb } from '../glb';
import { AlsUlls } from '../als-ulls';
import { Parpelles } from '../parpelles';
import { textures } from '../textures';
import { fitxer } from '../../fitxers';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), CLIPS = ['dreta', 'mira', 'camina', 'corre', 'ofereix', 'parla', 'escolta'] as const; type Clip = typeof CLIPS[number];
export interface Model { escena: THREE.Object3D; clips: THREE.AnimationClip[]; info: Record<Clip, { velocitat: number; durada: number }>; tex: Record<string, THREE.Texture> }
export async function carregaDona(): Promise<Model> {
  const noms = ['cos', 'cos_n', 'cap', 'cap_n', 'cabell'], [g, info, ...t] = await Promise.all([carregaGlb.loadAsync('models/dona.glb'), fetch(fitxer('models/dona.json')).then((r) => r.json()), ...noms.map((n) => textures.carrega(`dona/${n}.webp`, !n.endsWith('_n')))]);
  for (const x of t) { x.anisotropy = 8; x.wrapS = x.wrapT = THREE.RepeatWrapping; } return { escena: g.scene, clips: g.animations, info, tex: Object.fromEntries(noms.map((n, i) => [n, t[i]])) };
}
/** El cos sense la motxilla: comparteix la textura amb els pantalons, i se sap quina és perquè penja de l'esquena i no de les cames. */
let sense: THREE.BufferGeometry | null = null;
function senseMotxilla(k: THREE.SkinnedMesh): THREE.BufferGeometry {
  if (sense) return sense; const g = k.geometry, u = g.attributes.uv, si = g.attributes.skinIndex, sw = g.attributes.skinWeight, ix = g.index!, r: number[] = [];
  const cama = k.skeleton.bones.map((b) => /Thigh|Calf|Foot|Toe|Pelvis/.test(b.name)), es = (v: number) => { let m = 0; for (let j = 1; j < 4; j++) if (sw.getComponent(v, j) > sw.getComponent(v, m)) m = j; return u.getX(v) > 0.72 && u.getY(v) > 0.7 && !cama[si.getComponent(v, m)]; };
  for (let i = 0; i < ix.count; i += 3) { const t = [ix.getX(i), ix.getX(i + 1), ix.getX(i + 2)]; if (!t.every(es)) r.push(...t); } sense = g.clone(); sense.setIndex(r); return sense;
}
export class Persona {
  readonly g = new THREE.Group(); mirada!: AlsUlls; parpelles: Parpelles; fanal = 1; /** quan està quieta: dreta, mirant o oferint alguna cosa */ gest: Clip = 'dreta';
  private mixer: THREE.AnimationMixer; private a = {} as Record<Clip, THREE.AnimationAction>; private vel = 0; private fanalK = 1; private mig = 0; private ma: THREE.Object3D; private llanterna: THREE.Object3D; private bola: THREE.Mesh; private llum = new THREE.PointLight(0xffd08a, 0, 9, 1.5); private bal = 0;
  constructor(private m: Model, private o: { guix?: boolean; alt?: number; /** en lloc del fanalet, això a la mà (1706) */ ma?: THREE.Object3D; /** el to de la roba */ to?: string; /** una altra treballadora: abric, gorra i bufanda d'un altre color, i sense motxilla, que no es confongui amb la dona dels nivells */ altra?: boolean; /** l'escena: el llum del fanal hi va a part (ronda.ts) */ llum?: THREE.Object3D } = {}) {
    const cos = clone(m.escena), T_ = m.tex, mc = new THREE.MeshStandardNodeMaterial({ map: T_.cos, normalMap: T_.cos_n, roughness: 0.93 }), mp = new THREE.MeshStandardNodeMaterial({ map: T_.cap, normalMap: T_.cap_n, roughness: 0.62 }), mh = new THREE.MeshStandardNodeMaterial({ map: T_.cabell, alphaTest: 0.4, side: THREE.DoubleSide, roughness: 0.75 });
    if (o.to) mc.color.set(o.to);
    if (o.altra) { // les peces, per la seva zona a la textura (models/dona.py): la bufanda i la gorra; l'abric és l'únic blau
      const u = uv(), dins = (x0: number, x1: number, y0: number, y1: number) => step(x0, u.x).mul(step(u.x, x1)).mul(step(y0, u.y)).mul(step(u.y, y1)), c = texture(T_.cos, u).rgb, g = c.r.add(c.g, c.b).div(3), abric = smoothstep(0.004, 0.02, c.b.sub(c.r)), to = new THREE.Color(o.to ?? '#ffffff');
      mc.colorNode = mix(mix(c, vec3(4.1, 3.9, 3.3).mul(g), abric), vec3(0.16, 0.24, 0.2).mul(g.mul(2)), dins(0.515, 0.675, 0, 0.084)).mul(vec3(to.r, to.g, to.b));
      const k = texture(T_.cap, u).rgb, gk = k.r.add(k.g, k.b).div(3); mp.colorNode = mix(k, vec3(0.22, 0.32, 0.27).mul(gk.mul(2)), dins(0.742, 0.988, 0.672, 0.983)); }
    if (o.guix) { // les mans són als dos racons de dalt de la textura: blanques de guix, més gastat a trossos
      const u = uv(), on = max(step(u.x, 0.172), step(0.828, u.x)).mul(step(u.y, 0.272)), n = smoothstep(-0.45, 0.1, mx_noise_float(vec3(u.mul(46), 3))), c = texture(T_.cos, u).rgb; mc.colorNode = mix(c, vec3(0.8, 0.78, 0.71).mul(c.g.mul(0.5).add(0.72)), on.mul(n.mul(0.75).add(float(0.2)))); }
    this.llanterna = cos.getObjectByName('fanalet')!; this.llanterna.removeFromParent(); if (o.ma) this.llanterna = o.ma; else (this.llanterna as THREE.Mesh).material = new THREE.MeshStandardNodeMaterial({ color: '#4d5a50', roughness: 0.55, metalness: 0.4 }); this.llanterna.castShadow = !!o.ma;
    // (el model comprimit no porta materials: del cap, la segona meitat són els cabells solts i les pestanyes)
    cos.traverse((x) => { const k = x as THREE.SkinnedMesh; if (!k.isMesh) return; k.material = k.name === 'cos' ? mc : k.name.endsWith('_1') ? mh : mp; k.castShadow = k.receiveShadow = true; k.frustumCulled = false; if (o.altra && k.name === 'cos') k.geometry = senseMotxilla(k); });
    this.g.add(cos, this.llanterna); this.mirada = new AlsUlls(cos); this.ma = this.os('R_Finger2')!; this.g.scale.setScalar(o.alt ?? 0.95);
    this.bola = new THREE.Mesh(new THREE.SphereGeometry(0.03, 12, 10).scale(1, 1.45, 1), new THREE.MeshBasicNodeMaterial({ color: new THREE.Color(3, 2.1, 1.1) })); this.bola.position.y = -0.17; this.llum.position.set(0, -0.17, 0.1); if (!o.ma) { this.llanterna.add(this.bola); (o.llum ?? this.llanterna).add(this.llum); }
    this.mixer = new THREE.AnimationMixer(cos); for (const n of CLIPS) { const a = this.a[n] = this.mixer.clipAction(m.clips.find((c) => c.name === n)!); a.play(); a.setEffectiveWeight(n === 'dreta' ? 1 : 0); } this.a.ofereix.setLoop(THREE.LoopOnce, 1); this.a.ofereix.clampWhenFinished = true; this.mixer.update(Math.random()); this.parpelles = new Parpelles(cos);
  }
  /** Quant aixeca el cap (radians), per damunt del moviment. */
  amunt = 0;
  os(n: string): THREE.Object3D | undefined { let r: THREE.Object3D | undefined; this.g.traverse((o) => { if (!r && o.name.replace(/^Bip01[ _]/, '').replace(' ', '_') === n) r = o; }); return r; }
  get rumb(): number { return this.g.rotation.y; }
  /** Camina a `vel` cap a `rumb`; amb 0, quieta. */
  mou(_dt: number, vel: number, rumb: number, k = 7): void { this.vel = vel; const d = rumb - this.g.rotation.y; this.g.rotation.y += Math.atan2(Math.sin(d), Math.cos(d)) * (1 - Math.exp(-_dt * k)); }
  fes(gest: Clip): void { if (this.gest !== gest) { this.gest = gest; if (gest === 'ofereix' || gest === 'mira') this.a[gest].reset().play().setEffectiveWeight(0); } }
  /** Cert cada cop que posa un peu a terra. */
  passa(_dt: number): boolean { const a = this.vel > 2.4 ? this.a.corre : this.a.camina, m = Math.floor(a.time / a.getClip().duration * 2 + 0.25); if (m === this.mig) return false; this.mig = m; return true; }
  pinta(dt: number): void {
    const e = this.g.scale.x, vol: Clip = this.vel > 2.4 ? 'corre' : this.vel > 0.1 ? 'camina' : this.gest, k = 1 - Math.exp(-dt * (vol === 'parla' || vol === 'escolta' ? 3 : vol === 'dreta' && this.a.ofereix.getEffectiveWeight() > 0.01 ? 4 : 8)); this.mirada.desfes();      // (el braç que ha ofert, sense pressa)
    for (const n of CLIPS) { const a = this.a[n]; a.setEffectiveWeight(a.getEffectiveWeight() + ((n === vol ? 1 : 0) - a.getEffectiveWeight()) * k); } for (const n of ['camina', 'corre'] as const) if (this.vel > 0.1) this.a[n].timeScale = this.vel / (this.m.info[n].velocitat * e); this.mixer.update(dt); this.parpelles.pas(dt);
    this.g.updateMatrixWorld(true); this.mirada.pas(dt, this.g.rotation.y);
    if (this.amunt) for (const [n, k] of [['Neck', 0.4], ['Head', 0.6]] as const) this.os(n)?.rotateZ(-this.amunt * k);
    this.g.updateMatrixWorld(true); this.g.worldToLocal(this.ma.getWorldPosition(this.llanterna.position)); this.bal += dt * (this.vel ? 5.1 : 1.3); this.llanterna.rotation.x = Math.sin(this.bal) * (this.vel ? 0.12 : 0.02);
    if (this.o.llum) { this.llanterna.updateMatrixWorld(true); this.llanterna.localToWorld(this.llum.position.set(0, -0.17, 0.1)); }
    this.fanalK += (this.fanal - this.fanalK) * (1 - Math.exp(-dt * 6)); this.llum.intensity = this.g.visible ? 7 * this.fanalK : 0; this.bola.scale.setScalar(0.4 + 0.6 * this.fanalK);
  }
}
