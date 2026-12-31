/** El raig de la Draga, que aboca al mig de l'embassament. Torna `raigForca` (0–1), quant aboca, i els esquitxos de baix. */
import * as THREE from 'three/webgpu';
import { abs, cameraPosition, dot, mx_noise_float, normalWorld, normalize, positionWorld, smoothstep, time, uniform, vec3 } from 'three/tsl';

export function feRaig(scene: THREE.Object3D) {
  const raigDraga = new THREE.Mesh(new THREE.CylinderGeometry(70, 7, 3200, 28, 1, true),
    new THREE.MeshBasicNodeMaterial({ color: '#e8664f', transparent: true, depthWrite: false, fog: false }));
  // tou de les vores i esvaït cap amunt; `raigForca` (0–1) és quant aboca. El vermell és el feix, i no una barra: va a bandes que baixen (1369)
  const raigForca = uniform(0.35), cara = abs(dot(normalize(cameraPosition.sub(positionWorld)), normalWorld)), q = positionWorld;
  const bandes = mx_noise_float(vec3(q.x.mul(0.04), q.y.mul(0.006).add(time.mul(0.45)), q.z.mul(0.04))).mul(0.55).add(0.7).clamp(0.25, 1);
  raigDraga.material.opacityNode = smoothstep(0.05, 0.95, cara).mul(smoothstep(3000, 500, positionWorld.y)).mul(raigForca.min(0.7)).mul(bandes).mul(0.75);      // (1621) a tota força, el vermell no passa de 0,7: hi mana l'aigua blanca de dins (si no, semblava un làser)
  raigDraga.position.set(-338, 1600, -265); raigDraga.rotation.z = 0.08; scene.add(raigDraga);
  // quan descarrega: a dins, l'aigua que cau, blanca i a ratlles; i a baix, els esquitxos
  const cauQuant = smoothstep(0.1, 0.95, raigForca);      // (també en repòs n'hi cau una mica: és aigua, no un làser)
  const cau = new THREE.Mesh(new THREE.CylinderGeometry(52, 4.6, 3200, 28, 1, true), new THREE.MeshBasicNodeMaterial({ color: '#e9f4f6', transparent: true, depthWrite: false, fog: false })), p = positionWorld;
  const ratlles = mx_noise_float(vec3(p.x.mul(0.55), p.y.mul(0.035).add(time.mul(2.6)), p.z.mul(0.55))).mul(0.9).add(0.45).clamp(0, 1);
  cau.material.opacityNode = smoothstep(0.05, 0.8, cara).mul(smoothstep(1500, 60, p.y)).mul(ratlles).mul(cauQuant);
  cau.position.copy(raigDraga.position); cau.rotation.copy(raigDraga.rotation); cau.renderOrder = 1; scene.add(cau);
  const esquitxos = ([[30, 15], [17, 30]] as const).map(([w, h]) => {
    const boira = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 14), new THREE.MeshBasicNodeMaterial({ color: '#e3edef', transparent: true, depthWrite: false, fog: false }));
    const soroll = mx_noise_float(vec3(p.x.mul(0.09), p.y.mul(0.11).sub(time.mul(0.5)), p.z.mul(0.09))).mul(0.5).add(0.75);
    boira.material.opacityNode = smoothstep(0.1, 1, cara).pow(1.6).mul(soroll).mul(cauQuant.max(raigForca.min(0.35))).mul(0.75).clamp(0, 1); boira.position.set(-210, 12, -265); boira.scale.set(w, h, w); boira.renderOrder = 2; scene.add(boira); return boira;
  });
  return { raigForca, esquitxos };
}
