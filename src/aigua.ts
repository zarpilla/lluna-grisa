import * as THREE from 'three/webgpu';
import { Fn, mix, positionWorld, mx_noise_float, time, float, smoothstep, cameraPosition, length } from 'three/tsl';
import type { Atmosfera } from './atmosfera';
import type { Terreny } from './terreny';
import { cs } from './tsl';

/** L'aigua del llac: un pla amb el nivell que mana l'atmosfera (baixa quan l'aire marxa). */
export function feAigua(ter: Terreny, atm: Atmosfera): THREE.Mesh {
  const L = ter.info.llac;
  const g = new THREE.PlaneGeometry(L.rx * 2.6, L.rz * 2.6, 1, 1); g.rotateX(-Math.PI / 2);
  const m = new THREE.MeshStandardNodeMaterial({ roughness: 0.06, metalness: 0.0, transparent: true });
  m.colorNode = Fn(() => {
    const ona = mx_noise_float(positionWorld.xz.mul(0.08).add(time.mul(0.05))).mul(0.5).add(0.5);
    return mix(cs(0.10, 0.20, 0.26), cs(0.20, 0.32, 0.36), ona);
  })();
  m.opacityNode = Fn(() => mix(float(0.55), float(0.92), smoothstep(5, 80, length(positionWorld.sub(cameraPosition)))))();
  const mesh = new THREE.Mesh(g, m);
  mesh.position.set(L.x, 0, L.z);
  mesh.onBeforeRender = () => { mesh.position.y = atm.aigua.value as number; mesh.visible = (atm.aigua.value as number) > L.fons + 0.05; };
  return mesh;
}
