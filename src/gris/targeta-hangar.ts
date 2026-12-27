/** La targeta de l'hangar de Cabal: la que la dona dels nivells dona a la Vet (barri/main.ts). A mida real (17 × 11 cm, de cara amunt). */
import * as THREE from 'three/webgpu';
import { T } from './veus';

export function feTargeta(): THREE.Mesh {
  const c = document.createElement('canvas'); c.width = 256; c.height = 160; const g = c.getContext('2d')!; g.fillStyle = '#d9d2bf'; g.fillRect(0, 0, 256, 160); g.fillStyle = '#5e221b'; g.fillRect(0, 0, 256, 34);
  g.fillStyle = '#efe9da'; g.font = '700 24px system-ui, sans-serif'; g.fillText(T.retols.terminal.targeta[0], 12, 26); g.fillStyle = '#23211e'; g.font = '600 20px system-ui, sans-serif'; g.fillText(T.retols.terminal.targeta[1], 12, 70); g.fillText(T.retols.terminal.targeta[2], 12, 100);
  g.fillStyle = '#b48e2f'; g.fillRect(190, 110, 50, 34); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  const vora = new THREE.MeshStandardNodeMaterial({ color: '#d9d2bf' }), cara = new THREE.MeshStandardNodeMaterial({ map: t, roughness: 0.4 });
  return new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.004, 0.11), [vora, vora, cara, vora, vora, vora]);
}
