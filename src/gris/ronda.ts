/**
 * La ronda de la Kessel (models/ronda.py): el vestit d'encerat, la màscara i el fanal a la mà, amb moviments de captura. La mateixa al camp de Cabal
 * (cabal/main.ts) i al barri (barri/main.ts).
 */
import * as THREE from 'three/webgpu';
import { AlsUlls } from './als-ulls';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import { carregaGlb } from './glb';
import { textures } from './textures';
import { fitxer } from '../fitxers';

const CLIPS = ['dreta', 'mira', 'camina'] as const; type Clip = typeof CLIPS[number];
export interface ModelRonda { escena: THREE.Object3D; clips: THREE.AnimationClip[]; info: Record<Clip, { velocitat: number; durada: number }>; mats: Record<string, THREE.Material> }
export async function carregaRonda(): Promise<ModelRonda> {
  const [g, info, map, normalMap] = await Promise.all([carregaGlb.loadAsync('models/ronda.glb'), fetch(fitxer('models/ronda.json')).then((r) => r.json()), textures.carrega('ronda/cos.webp', true), textures.carrega('ronda/cos_n.webp', false)]);
  for (const x of [map, normalMap]) { x.anisotropy = 8; x.wrapS = x.wrapT = THREE.RepeatWrapping; }
  const M = (o: THREE.MeshStandardNodeMaterialParameters) => new THREE.MeshStandardNodeMaterial({ vertexColors: true, ...o });
  return { escena: g.scene, clips: g.animations, info, mats: { roba: M({ map, normalMap, roughness: 0.92 }), cuir: M({ roughness: 0.62 }), metall: M({ roughness: 0.42, metalness: 0.8 }), vidre: M({ roughness: 0.12 }), fanalet: new THREE.MeshStandardNodeMaterial({ color: '#4d5a50', roughness: 0.55, metalness: 0.4 }) } };
}
export class Ronda {
  readonly g = new THREE.Group(); mirada!: AlsUlls; /** quanta llum fa el fanal */ fanal = 1; /** què fa quan està quieta */ gest: Clip = 'dreta'; readonly llanterna: THREE.Object3D;
  private mixer: THREE.AnimationMixer; private a = {} as Record<Clip, THREE.AnimationAction>; private vel = 0; private ma!: THREE.Object3D; private llum: THREE.PointLight | null; private bal = Math.random() * 6; private mig = 0;
  constructor(private m: ModelRonda, o: { alt?: number; /** l'escena, si el fanal fa llum al voltant (si no, només es veu encès). El llum hi va a part: si s'amagués amb la guarda, en aparèixer es recompilaria tot, 1 s aturat */ llum?: THREE.Object3D } = {}) {
    const cos = clone(m.escena); this.llanterna = cos.getObjectByName('fanalet')!; this.llanterna.removeFromParent(); this.llanterna.scale.setScalar(1.12);
    for (const r of [cos, this.llanterna]) r.traverse((x) => { const k = x as THREE.Mesh; if (!k.isMesh) return; k.material = m.mats[k.name] ?? m.mats.cuir; k.castShadow = r === cos; k.receiveShadow = true; k.frustumCulled = false; });
    cos.traverse((x) => { if (x.name.replace(/^Bip01[ _]/, '').replace(' ', '_') === 'R_Finger2') this.ma = x; });
    const bola = new THREE.Mesh(new THREE.SphereGeometry(0.03, 12, 10).scale(1, 1.45, 1), new THREE.MeshBasicNodeMaterial({ color: new THREE.Color(3, 2.1, 1.1) })); bola.position.y = -0.17; this.llanterna.add(bola);
    this.llum = o.llum ? new THREE.PointLight(0xffd08a, 0, 9, 1.5) : null; if (this.llum) o.llum!.add(this.llum);
    this.g.add(cos, this.llanterna); this.mirada = new AlsUlls(cos); this.g.scale.setScalar(o.alt ?? 1.03);
    this.mixer = new THREE.AnimationMixer(cos); for (const n of CLIPS) { const a = this.a[n] = this.mixer.clipAction(m.clips.find((c) => c.name === n)!); a.play(); a.setEffectiveWeight(n === 'dreta' ? 1 : 0); } this.mixer.update(Math.random() * 6);
  }
  os(n: string): THREE.Object3D | undefined { let r: THREE.Object3D | undefined; this.g.traverse((o) => { if (!r && o.name.replace(/^Bip01[ _]/, '').replace(' ', '_') === n) r = o; }); return r; }
  get rumb(): number { return this.g.rotation.y; }
  /** Camina a `vel` cap a `rumb`; amb 0, quieta. */
  mou(dt: number, vel: number, rumb: number, k = 7): void { this.vel = vel; const d = rumb - this.g.rotation.y; this.g.rotation.y += Math.atan2(Math.sin(d), Math.cos(d)) * (1 - Math.exp(-dt * k)); }
  /** Cert cada cop que posa un peu a terra. */
  passa(): boolean { if (this.vel < 0.1) return false; const a = this.a.camina, m = Math.floor(a.time / a.getClip().duration * 2 + 0.25); if (m === this.mig) return false; this.mig = m; return true; }
  pinta(dt: number): void {
    if (this.llum) this.llum.intensity = this.g.visible ? 4.5 * this.fanal : 0; if (!this.g.visible) return;
    const vol: Clip = this.vel > 0.1 ? 'camina' : this.gest, k = 1 - Math.exp(-dt * 8); for (const n of CLIPS) { const a = this.a[n]; a.setEffectiveWeight(a.getEffectiveWeight() + ((n === vol ? 1 : 0) - a.getEffectiveWeight()) * k); }
    if (this.vel > 0.1) this.a.camina.timeScale = this.vel / (this.m.info.camina.velocitat * this.g.scale.x); this.mirada.desfes(); this.mixer.update(dt); this.g.updateMatrixWorld(true); this.mirada.pas(dt, this.g.rotation.y);
    this.g.updateMatrixWorld(true); this.g.worldToLocal(this.ma.getWorldPosition(this.llanterna.position)); this.bal += dt * (this.vel ? 5.1 : 1.3); this.llanterna.rotation.x = Math.sin(this.bal) * (this.vel ? 0.12 : 0.02);
    if (this.llum) { this.llanterna.updateMatrixWorld(true); this.llanterna.localToWorld(this.llum.position.set(0, -0.17, 0.1)); }
  }
}
