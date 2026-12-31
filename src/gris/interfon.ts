/** L'interfon d'una porta de la Kessel (1952): la caixa, la reixeta, el botó taronja, el llum i el tub que puja per la paret. Com el del túnel (models/tunel.py). Mira cap a +z. */
import * as THREE from 'three/webgpu';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

export function interfon(pare: THREE.Object3D, p: THREE.Vector3, gir = 0, alt = 1.2): THREE.Group {
  const g = new THREE.Group(); g.position.copy(p); g.rotation.y = gir; pare.add(g);
  const mat = (c: string, r: number, m: number) => new THREE.MeshStandardNodeMaterial({ color: c, roughness: r, metalness: m }), panell = mat('#6d777f', 0.5, 0.45), negre = mat('#15171a', 0.9, 0.1), acer = mat('#a8aeb3', 0.35, 0.8), taronja = mat('#c8452e', 0.45, 0.1);
  const posa = (geo: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; g.add(o); return o; };
  posa(new THREE.BoxGeometry(0.28, 0.4, 0.012), acer, 0, 0, 0.006); posa(new RoundedBoxGeometry(0.24, 0.36, 0.08, 3, 0.014), panell, 0, 0, 0.045);
  posa(new THREE.BoxGeometry(0.17, 0.14, 0.004), negre, 0, 0.075, 0.086); for (let k = 0; k < 6; k++) posa(new RoundedBoxGeometry(0.17, 0.009, 0.008, 1, 0.002), acer, 0, 0.018 + k * 0.022, 0.09);
  posa(new THREE.CylinderGeometry(0.036, 0.04, 0.012, 24).rotateX(Math.PI / 2), acer, 0, -0.085, 0.09); posa(new THREE.CylinderGeometry(0.026, 0.027, 0.02, 24).rotateX(Math.PI / 2), taronja, 0, -0.085, 0.1);
  const llum = mat('#ffd9a0', 0.4, 0); llum.emissive.set('#ffb35c'); llum.emissiveIntensity = 1.6; posa(new THREE.SphereGeometry(0.009, 12, 8), llum, 0.085, -0.085, 0.087);
  for (const x of [-0.102, 0.102]) for (const y of [-0.162, 0.162]) posa(new THREE.CylinderGeometry(0.007, 0.007, 0.006, 6).rotateX(Math.PI / 2), acer, x, y, 0.087);
  posa(new THREE.CylinderGeometry(0.012, 0.012, alt, 10), negre, 0, 0.18 + alt / 2, 0.03); for (const k of [0.25, 0.75]) posa(new RoundedBoxGeometry(0.05, 0.02, 0.03, 1, 0.004), acer, 0, 0.18 + alt * k, 0.02);
  return g;
}
