/** Les ombres del barri: el cos tapat i les botes de la ronda de Cabal (models/cabal.py), amb un fanalet a la mà. Ella, a més, amb les mans blanques de guix. */
import * as THREE from 'three/webgpu';
import type { Bruna } from '../../bruna';
import { carregaPeces } from '../peces';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export interface Peces { ombra: THREE.Mesh; bota: THREE.Mesh; ma: THREE.Texture; mascareta(b: Bruna, scene: THREE.Scene): THREE.Object3D }
export async function carregaOmbres(): Promise<Peces> {
  const p = await carregaPeces('cabal', 'petit', ['ombra', 'bota', 'mascareta']); for (const k of Object.values(p)) k.position.set(0, 0, 0);
  // una mà oberta, de guix, amb les vores gastades
  const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d')!; g.strokeStyle = g.fillStyle = '#f2efe4'; g.lineCap = 'round'; g.beginPath(); g.ellipse(128, 176, 46, 50, 0, 0, 7); g.fill(); for (const [x0, y0, x1, y1, w] of [[96, 150, 74, 62, 24], [116, 140, 108, 36, 26], [138, 140, 144, 34, 26], [158, 150, 178, 58, 23], [90, 190, 40, 142, 25]]) { g.lineWidth = w; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke(); }
  g.globalCompositeOperation = 'destination-out'; let s = 7; const r = () => (s = (s * 16807) % 2147483647) / 2147483647; for (let i = 0; i < 1500; i++) { g.globalAlpha = 0.25 + r() * 0.6; g.beginPath(); g.arc(r() * 256, r() * 256, 0.8 + r() * 3.2, 0, 7); g.fill(); } const ma = new THREE.CanvasTexture(c); ma.colorSpace = THREE.SRGBColorSpace;
  return { ombra: p.ombra, bota: p.bota, ma, mascareta(b, scene) {
    const cap = b.os('Head')!; scene.updateMatrixWorld(true); const o = cap.getWorldPosition(V()), d = V(Math.sin(b.rumb), 0, Math.cos(b.rumb)), m = p.mascareta.clone(); m.matrixAutoUpdate = false; const w = new THREE.Matrix4().compose(o.addScaledVector(d, 0.073).add(V(0, -0.034, 0)), new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), b.rumb), V(0.72, 0.64, 0.74)); m.matrix.copy(cap.matrixWorld).invert().multiply(w); cap.add(m); return m; } };
}
export class Ombra {
  readonly g = new THREE.Group(); fanal = 1; private cos: THREE.Mesh; private botes: THREE.Mesh[]; private llum = new THREE.PointLight(0xffd08a, 0, 9, 1.5); private bola: THREE.Mesh; private mans: THREE.Mesh[] = []; private t = 0; private fanalK = 1; private vel = 0; private pasT = 0;
  constructor(p: Peces, o: { mans?: boolean; alt?: number } = {}) {
    this.cos = p.ombra.clone(); this.botes = [-1, 1].map((s) => { const b = p.bota.clone(); b.position.x = s * 0.1; return b; }); this.g.add(this.cos, ...this.botes); this.g.scale.setScalar(o.alt ?? 0.94);
    this.bola = new THREE.Mesh(new THREE.SphereGeometry(0.09, 12, 10).scale(0.8, 0.8, 0.35), new THREE.MeshBasicNodeMaterial({ color: new THREE.Color(3, 2.2, 1.2) })); this.bola.position.set(0.32, 1.15, 0.47); this.llum.position.copy(this.bola.position).add(V(0, 0.05, 0.12)); this.g.add(this.bola, this.llum);
    if (o.mans) for (const s of [-1, 1]) { const m = new THREE.Mesh(new THREE.SphereGeometry(0.06, 12, 10).scale(0.8, 1.35, 0.7), new THREE.MeshStandardNodeMaterial({ color: '#f1eee4', roughness: 1, emissive: 0xffffff, emissiveIntensity: 0.12 })); m.position.set(s * 0.33, s > 0 ? 1.14 : 0.84, s > 0 ? 0.3 : 0.08); this.g.add(m); this.mans.push(m); }
  }
  /** Camina a `vel` cap a `rumb`; amb 0, quieta. */
  mou(dt: number, vel: number, rumb: number, k = 7): void { this.vel = vel; this.t += dt * (vel ? Math.max(vel, 1.1) / 1.15 : 0); const d = rumb - this.g.rotation.y; this.g.rotation.y += Math.atan2(Math.sin(d), Math.cos(d)) * (1 - Math.exp(-dt * k)); }
  /** Cert cada cop que posa un peu a terra. */
  passa(dt: number): boolean { this.pasT += dt * Math.max(1.1, this.vel) / 1.15 * 4.2 / Math.PI; if (this.pasT < 1) return false; this.pasT -= 1; return true; }
  pinta(dt: number): void {
    const f = this.t * 4.2, a = this.vel ? 1 : 0.0; this.fanalK += (this.fanal - this.fanalK) * (1 - Math.exp(-dt * 6)); this.llum.intensity = this.g.visible ? 7 * this.fanalK : 0; this.bola.scale.setScalar(0.35 + 0.65 * this.fanalK); this.bola.position.y = 1.15;
    this.cos.position.y = Math.abs(Math.sin(f)) * 0.03 * a; this.cos.rotation.set(0.05 * a, Math.sin(f) * 0.06 * a, Math.sin(f) * 0.025 * a); this.botes.forEach((b, k) => { const s = Math.sin(f + k * Math.PI); b.position.z = s * 0.24 * a; b.position.y = Math.max(0, Math.cos(f + k * Math.PI)) * 0.08 * a; b.rotation.x = -s * 0.3 * a; }); if (this.mans[0]) this.mans[0].position.z = 0.08 + Math.sin(f) * 0.14 * a;
  }
}
