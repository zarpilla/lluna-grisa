/**
 * L'onada que fa la descàrrega quan cau més que mai (el salt de la Llavor, salt.ts): dues crestes rodones que surten del peu del raig i travessen el llac fins al
 * poble. És una malla corbada que va per damunt del pla de l'aigua; el que hi ha a sota (les teulades baixes) hi queda tapat. La mateixa forma, a la CPU
 * (`alt`), diu quant puja la nau.
 */
import * as THREE from 'three/webgpu';
import { Fn, attribute, clamp, exp, float, max, mix, mx_noise_float, normalize, positionWorld, sin, cos, smoothstep, step, sub, time, transformNormalToView, uniform, varying, vec2, vec3 } from 'three/tsl';
import type { Atmosfera } from '../atmosfera';
import { ones, reflex } from '../aigua';
import { cs } from '../tsl';

/** Quant hi ha d'una cresta a l'altra, quant fa la segona, i com és de llarga cada cara de l'onada (la de davant, dreta; la de darrere, estesa): metres. */
export const SEPARA = 48; const SEGONA = 0.85, DAVANT = 4.2, DARRERE = 13;
/** L'arc que se'n fa (radians a banda i banda) i de la punta de davant a la cua. */
const ARC = 0.42, CAP = 14, CUA = SEPARA + 40;
const cresta = (d: number) => Math.exp(-((d / (d > 0 ? DAVANT : DARRERE)) ** 2));

export class Onada {
  readonly malla: THREE.Mesh; private r = uniform(0); private a = uniform(0);
  /** `de`: d'on surt; `cap`: cap on va (el mig de l'arc). */
  constructor(escena: THREE.Object3D, atm: Atmosfera, readonly de: THREE.Vector3, cap: THREE.Vector3) {
    const NA = 200, NR = 150, p: number[] = [], ix: number[] = []; for (let j = 0; j <= NR; j++) for (let i = 0; i <= NA; i++) p.push((i / NA * 2 - 1) * ARC, 0, CAP - (CAP + CUA) * j / NR);
    for (let j = 0; j < NR; j++) for (let i = 0; i < NA; i++) { const k = j * (NA + 1) + i; ix.push(k, k + 1, k + NA + 1, k + 1, k + NA + 2, k + NA + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix);
    const mig = Math.atan2(cap.x - de.x, cap.z - de.z), q: any = attribute('position', 'vec3'), ang: any = q.x.add(mig), dir: any = vec2(sin(ang), cos(ang));
    // la cresta no va dreta: unes parts van una mica més endavant i són més altes que les altres; a les puntes de l'arc, res
    const tort: any = mx_noise_float(vec2(q.x.mul(17), this.r.mul(0.012))), avanc: any = tort.mul(3.2), forta: any = tort.mul(0.16).add(1).mul(smoothstep(1, 0.72, q.x.abs().div(ARC)));
    const una = (d: any): any => { const l = mix(float(DARRERE), float(DAVANT), step(0, d)); return exp(d.div(l).pow(2).negate()); }, d0: any = q.z.sub(avanc), h: any = una(d0).add(una(d0.add(SEPARA)).mul(SEGONA)).mul(forta);
    const pend = (d: any): any => { const l = mix(float(DARRERE), float(DAVANT), step(0, d)); return una(d).mul(d).mul(-2).div(l.mul(l)); }, dh: any = varying(pend(d0).add(pend(d0.add(SEPARA)).mul(SEGONA)).mul(forta).mul(this.a)), H: any = varying(h), D: any = varying(d0), U: any = varying(dir);
    const m = new THREE.MeshStandardNodeMaterial({ roughness: 0.14, transparent: true });
    const rr: any = this.r.add(q.z); m.positionNode = vec3(dir.x.mul(rr), h.mul(this.a), dir.y.mul(rr));
    const n0: any = ones(positionWorld.xz, float(0.42)), n: any = normalize(vec3(n0.x.div(n0.y).sub(dh.mul(U.x)), 1, n0.z.div(n0.y).sub(dh.mul(U.y)))); m.normalNode = transformNormalToView(n);
    const { f, cel } = reflex(atm, n), xz = positionWorld.xz, t: any = time.mul(0.7);
    // l'escuma: a la cresta i cara avall, a regalims; i al darrere, la xarxa que hi deixa
    const gra: any = mx_noise_float(vec3(xz.mul(0.9), t)).mul(0.5).add(mx_noise_float(vec3(xz.mul(2.9), t.mul(1.6))).mul(0.45)).add(mx_noise_float(vec3(xz.mul(8.5), t.mul(2.4))).mul(0.4)), prop = (d: any): any => max(smoothstep(-2.6, 0.2, d).mul(smoothstep(5.2, 0.8, d)), exp(d.add(3).div(11)).mul(step(d, -2.6)).mul(0.42));
    const zona: any = max(prop(D), prop(D.add(SEPARA))).mul(smoothstep(0.5, 1.5, this.a)), blanc: any = smoothstep(sub(0.66, zona.mul(0.62)), sub(0.86, zona.mul(0.56)), gra.mul(0.5).add(0.5)).mul(smoothstep(0.05, 0.3, zona));
    // el gruix de la cresta deixa passar la llum: més verda
    const verd: any = smoothstep(0.35, 1, H).mul(0.55); m.colorNode = Fn(() => mix(mix(cs(0.10, 0.19, 0.20), cs(0.22, 0.37, 0.34), verd).mul(sub(1, f)), cs(0.82, 0.87, 0.88), blanc))();
    m.emissiveNode = cel.mul(f).mul(sub(1, blanc)); m.opacityNode = clamp(max(smoothstep(0.04, 0.30, H.mul(this.a)), blanc.mul(smoothstep(0.01, 0.1, H.mul(this.a)))), 0, 1); m.alphaTest = 0.01;
    this.malla = new THREE.Mesh(g, m); this.malla.position.copy(de); this.malla.renderOrder = 2.5; this.malla.frustumCulled = false; this.malla.visible = false; escena.add(this.malla);
  }
  /** On és la primera cresta (metres des d'on surt), quant fa i a quin nivell és l'aigua. */
  posa(r: number, a: number, nivell: number): void { this.r.value = r; this.a.value = a; this.malla.position.y = nivell + 0.01; this.malla.visible = a > 0.02; }
  /** A quants metres d'on surt és un punt. */
  lluny(x: number, z: number): number { return Math.hypot(x - this.de.x, z - this.de.z); }
  /** Quant puja l'aigua a (x, z). */
  alt(x: number, z: number): number { const d = this.lluny(x, z) - (this.r.value as number); return (cresta(d) + SEGONA * cresta(d + SEPARA)) * (this.a.value as number); }
  treu(): void { this.malla.removeFromParent(); this.malla.geometry.dispose(); (this.malla.material as THREE.Material).dispose(); }
}
