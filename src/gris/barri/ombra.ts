/** Dues peces del barri: la mà de guix de les parets i la mascareta de Cabal (models/cabal.py), que es posa al cap de qui sigui. La gent és a persona.ts i a ../ronda.ts. */
import * as THREE from 'three/webgpu';
import { cintes } from '../cintes';
import { carregaPeces } from '../peces';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export interface Peces { ma: THREE.Texture; mascareta(b: { os(n: string): THREE.Object3D | undefined; rumb: number }, scene: THREE.Scene, avant?: number, amunt?: number, mida?: number): THREE.Object3D }
export async function carregaOmbres(): Promise<Peces> {
  const p = await carregaPeces('cabal', 'petit', ['mascareta']); for (const k of Object.values(p)) k.position.set(0, 0, 0);
  // una mà oberta, de guix, amb les vores gastades
  const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d')!; g.strokeStyle = g.fillStyle = '#f2efe4'; g.lineCap = 'round'; g.beginPath(); g.ellipse(128, 176, 46, 50, 0, 0, 7); g.fill(); for (const [x0, y0, x1, y1, w] of [[96, 150, 74, 62, 24], [116, 140, 108, 36, 26], [138, 140, 144, 34, 26], [158, 150, 178, 58, 23], [90, 190, 40, 142, 25]]) { g.lineWidth = w; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke(); }
  g.globalCompositeOperation = 'destination-out'; let s = 7; const r = () => (s = (s * 16807) % 2147483647) / 2147483647; for (let i = 0; i < 1500; i++) { g.globalAlpha = 0.25 + r() * 0.6; g.beginPath(); g.arc(r() * 256, r() * 256, 0.8 + r() * 3.2, 0, 7); g.fill(); } const ma = new THREE.CanvasTexture(c); ma.colorSpace = THREE.SRGBColorSpace;
  return { ma, mascareta(b, scene, avant = 0.073, amunt = -0.034, mida = 1) {
    const cap = b.os('Head')!; scene.updateMatrixWorld(true); const o = cap.getWorldPosition(V()), d = V(Math.sin(b.rumb), 0, Math.cos(b.rumb)), m = p.mascareta.clone(); m.matrixAutoUpdate = false; const w = new THREE.Matrix4().compose(o.addScaledVector(d, avant).add(V(0, amunt, 0)), new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), b.rumb), V(0.72, 0.64, 0.74).multiplyScalar(mida)); m.matrix.copy(cap.matrixWorld).invert().multiply(w); cap.add(m); let arrel: THREE.Object3D = cap; while (arrel.parent && arrel.parent !== scene) arrel = arrel.parent; cintes(m, arrel); return m; } };
}
