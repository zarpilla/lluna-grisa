/**
 * Pujar a la bicicleta o a la barca, i baixar-ne (bici.ts, barca.ts). Una sola animació per a cada una, que es fa del dret per pujar-hi i del revés per
 * baixar-ne: el cos i els peus passen per uns punts, i Bruna.animaBici hi doblega les cames i els braços.
 */
import * as THREE from 'three/webgpu';
import type { Munta, PeuMunta } from '../bruna';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
/** De 0 a 1 entre `a` i `b`, suau. */
export const S = (t: number, a: number, b: number) => THREE.MathUtils.smoothstep(t, a, b);
/** Una campana: 0 fora de (a, b), 1 al mig. */
export const campana = (t: number, a: number, b: number) => (t <= a || t >= b ? 0 : Math.sin(Math.PI * (t - a) / (b - a)) ** 2);
const VOLTA = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
export const gira = (de: number, a: number, k: number) => VOLTA(de + VOLTA(a - de) * k);

/** Un cop de pujar o de baixar: d'on surt (o on va a parar) l'Iri, dreta, amb els dos turmells i cap on mira; el costat (1: l'esquerra de qui hi va) i el temps. */
export interface Tram { baixa: boolean; P: THREE.Vector3; rumb: number; peus: [THREE.Vector3, THREE.Vector3]; s: 1 | -1; t: number; prep: number; dura: number }

/** On té els turmells dreta a `p`, mirant cap a `rumb`. */
export function turmells(p: THREE.Vector3, rumb: number, alt: number): [THREE.Vector3, THREE.Vector3] {
  const e = V(Math.cos(rumb), 0, -Math.sin(rumb)); return [p.clone().addScaledVector(e, 0.1).setY(p.y + alt), p.clone().addScaledVector(e, -0.1).setY(p.y + alt)];
}
/** Avança el tram. Torna `a` (0–1, la preparació: acostar-s'hi i girar-se), `v` (0–1, la resta) i si s'ha acabat; de baixada, compten enrere. (Si el joc s'encalla un moment, el moviment
 *  s'espera: no en salta cap tros.) */
export function avanca(q: Tram, dt: number): { a: number; v: number; fet: boolean } {
  const tot = q.prep + q.dura; q.t = Math.min(tot, q.t + Math.min(dt, 0.05)); const t = Math.max(0, q.baixa ? tot - q.t : q.t);
  return { a: Math.min(1, t / q.prep), v: Math.max(0, (t - q.prep) / q.dura), fet: q.t >= tot };
}
/** Una passa de `a` a `b`, aixecant el peu `alt` metres. */
export function passa(a: THREE.Vector3, b: THREE.Vector3, k: number, alt: number): THREE.Vector3 {
  return a.clone().lerp(b, S(k, 0, 1)).add(V(0, Math.sin(Math.PI * THREE.MathUtils.clamp(k, 0, 1)) * alt, 0));
}
/** El camí que passa per tots els punts, a `k` (0–1). */
export const corba = (punts: THREE.Vector3[], k: number): THREE.Vector3 => new THREE.CatmullRomCurve3(punts, false, 'centripetal').getPoint(THREE.MathUtils.clamp(k, 0, 1));
/** El mateix, a velocitat constant (per als peus: els trams curts no van més a poc a poc que els llargs). */
export const cami = (punts: THREE.Vector3[], k: number): THREE.Vector3 => { const c = new THREE.CatmullRomCurve3(punts, false, 'centripetal'); c.arcLengthDivisions = 40; return c.getPointAt(THREE.MathUtils.clamp(k, 0, 1)); };
export const munta = (): Munta => { const p = (): PeuMunta => ({ on: V(), w: 1, fi: 0, vola: 0, pol: V(0, 0, 1) }); return { mans: [0, 0], peus: [p(), p()], ajup: 0 }; };
