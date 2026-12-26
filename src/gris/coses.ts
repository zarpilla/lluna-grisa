/**
 * Coses al mig de les sales de la Kessel (1672): objectes amb llum en temps real sobre un terra que la té cuita. Cadascun, amb la seva taca d'ombra i el cos
 * que topa. Ho fan servir els comptadors de Cabal (terminal/fondaria.ts) i l'acoblament i els vestidors de Nimbus (cisterna/fondaria.ts).
 */
import * as THREE from 'three/webgpu';
import RAPIER from '@dimforge/rapier3d-compat';
import { abs, length, max, positionLocal, smoothstep, vec2 } from 'three/tsl';

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
/** `llumX`: d'on ve la llum del sostre en un punt (l'ombra s'estira cap a l'altra banda). `fosca`: quant de fosca és l'ombra. */
export function fesCoses(scene: THREE.Object3D, mon: RAPIER.World, llumX: (p: THREE.Vector3) => number, fosca = 1) {
  const solid = (x: number, z: number, w: number, h: number, d: number, gir: number) => { const q = new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), gir); mon.createCollider(RAPIER.ColliderDesc.cuboid(w / 2, h / 2, d / 2).setTranslation(x, h / 2, z).setRotation(q).setFriction(0)); };
  // l'ombra a terra (el terra té la llum cuita i no rep la dels focus): fosca sota l'objecte i esvaint-se uns 35 cm enfora, estirada cap a fora del llum
  // (abans era una taca rodona, i l'objecte la tapava tota des de la càmera)
  const VORA = 0.38;
  const terra = (x: number, z: number, w: number, d: number, gir: number) => {
    const taca = new THREE.MeshBasicNodeMaterial({ color: '#000000', transparent: true, depthWrite: false }), q: any = max(abs(positionLocal.xy).sub(vec2(w / 2 - 0.08, d / 2 - 0.08)), 0); taca.opacityNode = smoothstep(0, VORA, length(q)).oneMinus().mul(0.58 * fosca) as any;
    const l = llumX(V(x, 0, z)), m = new THREE.Mesh(new THREE.PlaneGeometry(w + VORA * 2, d + VORA * 2), taca); m.rotation.set(-Math.PI / 2, 0, gir); m.position.set(x + Math.sign(x - l) * Math.min(0.2, Math.abs(x - l) * 0.12), 0.03, z + 0.05); m.renderOrder = 1; scene.add(m);
  };
  return {
    /** Un objecte a (x, z), girat; w, h, d: el que ocupa. `topa`: si no s'hi pot passar per sobre. */
    posa: (o: THREE.Object3D, x: number, z: number, gir: number, w: number, h: number, d: number, topa = true) => { o.position.set(x, 0, z); o.rotation.y = gir; scene.add(o); terra(x, z, w, d, gir); if (topa) solid(x, z, w, h, d, gir); },
    /** Enfosqueix els materials d'un objecte. */
    apaga: (o: THREE.Object3D, k: number) => { const fets = new Set<THREE.Material>(); o.traverse((x) => { const m = (x as THREE.Mesh).material as THREE.MeshStandardNodeMaterial | undefined; if (m?.color && !fets.has(m)) { fets.add(m); m.color.multiplyScalar(k); } }); },
    /** Un cable o una mànega, pels punts. */
    tub: (ps: THREE.Vector3[], r: number, m: THREE.Material) => { const t = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(ps), ps.length * 14, r, 8), m); t.castShadow = t.receiveShadow = true; scene.add(t); return t; },
  };
}
