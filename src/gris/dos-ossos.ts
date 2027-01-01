/** Dos ossos (un braç) fins a un punt del món, per a les persones que no són la Bruna: el colze, cap a `pol`. */
import * as THREE from 'three/webgpu';

const p = (o: THREE.Object3D) => o.getWorldPosition(new THREE.Vector3());

/** Gira `a` perquè el seu fill `b` quedi en la direcció `d` (del món). `w`: quant, de 0 a 1. */
function apunta(a: THREE.Object3D, b: THREE.Object3D, d: THREE.Vector3, w: number): void {
  const q = new THREE.Quaternion().slerp(new THREE.Quaternion().setFromUnitVectors(p(b).sub(p(a)).normalize(), d.clone().normalize()), w), m = a.parent!.getWorldQuaternion(new THREE.Quaternion());
  a.quaternion.premultiply(m).premultiply(q).premultiply(m.invert()); a.updateMatrixWorld(true);
}
export function doblega(a: THREE.Object3D, b: THREE.Object3D, c: THREE.Object3D, on: THREE.Vector3, pol: THREE.Vector3, w: number): void {
  if (w < 0.001) return; const S = p(a), E = p(b), l1 = S.distanceTo(E), l2 = E.distanceTo(p(c)), dir = on.clone().sub(S), d = THREE.MathUtils.clamp(dir.length(), Math.abs(l1 - l2) + 0.02, (l1 + l2) * 0.995); dir.normalize();
  const cosA = (l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), pp = pol.clone().addScaledVector(dir, -pol.dot(dir)).normalize();
  const colze = S.clone().addScaledVector(dir, l1 * cosA).addScaledVector(pp, l1 * Math.sqrt(Math.max(0, 1 - cosA * cosA)));
  apunta(a, b, colze.clone().sub(S), w); apunta(b, c, S.addScaledVector(dir, d).sub(p(b)), w);
}
