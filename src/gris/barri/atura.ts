/** On es posa la ronda per aturar la Vet: un lloc on hi càpiga (fanalet inclòs), on pugui arribar caminant, i d'on la càmera la vegi sencera. Sense pàgina: també ho fa servir la prova. */
import * as THREE from 'three/webgpu';
import RAPIER from '@dimforge/rapier3d-compat';
import { C, buit, cel } from './formes';

const RF = RAPIER.QueryFilterFlags.EXCLUDE_KINEMATIC, I = { x: 0, y: 0, z: 0, w: 1 }, COS = new RAPIER.Capsule(0.4, 0.5), PRIM = new RAPIER.Capsule(0.4, 0.3);
const hiCap = (mon: RAPIER.World, p: THREE.Vector3, f: RAPIER.Capsule) => !mon.intersectionWithShape({ x: p.x, y: 1, z: p.z }, I, f, RF);
const pas = (mon: RAPIER.World, a: THREE.Vector3, b: THREE.Vector3) => { const n = Math.ceil(a.distanceTo(b) / 0.2); for (let i = 1; i <= n; i++) if (!hiCap(mon, a.clone().lerp(b, i / n), PRIM)) return false; return true; };
const veu = (mon: RAPIER.World, a: THREE.Vector3, b: THREE.Vector3) => { const v = b.clone().sub(a), l = v.length(); return !mon.castRay(new RAPIER.Ray(a, v.divideScalar(l)), l, true, RF); };
/** Fins on es pot anar de `o` cap a `d`, com a molt `l`, sense tocar cap paret. */
export const lliure = (mon: RAPIER.World, o: THREE.Vector3, d: THREE.Vector3, l: number): number => { const h = mon.castRay(new RAPIER.Ray(o, d), l + 0.25, true, RF); return h ? Math.max(0.1, h.timeOfImpact - 0.25) : l; };
/** La càmera, per damunt de l'espatlla de la Vet. (1818) Si té una paret darrere, s'hi acosta. */
export function espatlla(mon: RAPIER.World, vet: THREE.Vector3, f: THREE.Vector3, s: number): THREE.Vector3 {
  const costat = new THREE.Vector3(-f.z * s, 0, f.x * s), ull = vet.clone().setY(1.68), o = ull.clone().addScaledVector(costat, lliure(mon, ull, costat, 0.45)); return o.addScaledVector(f, -lliure(mon, o, f.clone().negate(), 0.95));
}
export interface Lloc { on: THREE.Vector3; /** per on passa, si no hi pot anar de dret */ via: THREE.Vector3 | null; camera: THREE.Vector3; /** cap on mira la Vet */ f: THREE.Vector3; /** es veu sencera */ net: boolean }
export function llocAtura(mon: RAPIER.World, vet: THREE.Vector3, ronda: THREE.Vector3): Lloc {
  const v = vet.clone().setY(0), g = ronda.clone().setY(0), d0 = v.distanceTo(g), rumb = Math.atan2(g.x - v.x, g.z - v.z), llocs: { on: THREE.Vector3; cost: number }[] = [];
  if (d0 <= 3 && d0 > 1.5) llocs.push({ on: g.clone(), cost: 0 });
  for (const l of [2.6, 2.2, 3, 1.8]) for (let k = 0; k <= 12; k++) for (const s of k && k < 12 ? [1, -1] : [1]) { const a = rumb + s * k * Math.PI / 12; llocs.push({ on: v.clone().add(new THREE.Vector3(Math.sin(a) * l, 0, Math.cos(a) * l)), cost: 0.05 + k * 0.15 + Math.abs(l - 2.6) * 0.5 }); }
  const vies: THREE.Vector3[] = []; for (let c = Math.round(v.x / C) - 3; c <= Math.round(v.x / C) + 3; c++) for (let f = Math.round(v.z / C) - 3; f <= Math.round(v.z / C) + 3; f++) if (buit(c, f)) { const p = cel(c, f); if (p.distanceTo(v) > 0.7 && pas(mon, g, p)) vies.push(p); }
  let segon: Lloc | null = null;
  for (const { on } of llocs.sort((a, b) => a.cost - b.cost)) {
    if (on.distanceTo(g) > 0.01 && !hiCap(mon, on, COS) || !veu(mon, v.clone().setY(1.5), on.clone().setY(1.5))) continue;
    const via = pas(mon, g, on) ? null : vies.filter((p) => pas(mon, p, on)).sort((a, b) => a.distanceTo(g) + a.distanceTo(on) - b.distanceTo(g) - b.distanceTo(on))[0]; if (via === undefined) continue;
    const f = on.clone().sub(v).normalize(), lat = new THREE.Vector3(-f.z, 0, f.x);
    for (const s of [1, -1]) { const camera = espatlla(mon, v, f, s), net = [-0.5, 0, 0.5].every((k) => [0.9, 1.6].every((y) => veu(mon, camera, on.clone().addScaledVector(lat, k).setY(y)))), r = { on, via, camera, f, net }; if (net) return r; segon ??= r; }
  }
  if (segon) return segon; const f = g.clone().sub(v).normalize(); return { on: g, via: null, camera: espatlla(mon, v, f, 1), f, net: false };      // no passa mai (proves/barri.mjs)
}
