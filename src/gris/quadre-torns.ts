/** Un quadre de torns sense lletres (1955): files amb una targeta a cada nau que té ruta. El que hi diu, ho diu la Vet quan el mira. */
import * as THREE from 'three/webgpu';

/** De cada fila: `null`, buida; o la targeta, amb el color. La que es posa mentre es juga és taronja, i va signada. */
export type Fila = 'blava' | 'taronja' | null;
const TARGES = { blava: '#5d7f93', taronja: '#c8622e' };

export function quadreTorns(files: Fila[], p: THREE.Vector3, w = 2.8, h = 1.2): THREE.Mesh {
  const c = document.createElement('canvas'), W = c.width = 1024, H = c.height = Math.round(1024 * h / w), g = c.getContext('2d')!, M = 34, X0 = M + 150, F = (H - 2 * M) / files.length, C = (W - M - X0) / 6;
  let k = 4391; const rnd = () => (k = (k * 16807 + 11) % 2147483647) / 2147483647;
  g.fillStyle = '#d9d3c2'; g.fillRect(0, 0, W, H);
  for (let i = 0; i < 24; i++) { const x = rnd() * W, y = rnd() * H, r = 60 + rnd() * 220, t = g.createRadialGradient(x, y, 0, x, y, r); t.addColorStop(0, `rgba(72,60,42,${0.03 + rnd() * 0.05})`); t.addColorStop(1, 'rgba(72,60,42,0)'); g.fillStyle = t; g.fillRect(0, 0, W, H); }
  g.strokeStyle = 'rgba(48,50,52,0.75)'; g.lineWidth = 3; g.strokeRect(M, M, W - 2 * M, H - 2 * M);
  files.forEach((_, i) => { if (i) { g.beginPath(); g.moveTo(M, M + i * F); g.lineTo(W - M, M + i * F); g.stroke(); } });
  g.lineWidth = 1.5; for (let i = 0; i < 6; i++) { g.beginPath(); g.moveTo(X0 + i * C, M); g.lineTo(X0 + i * C, H - M); g.stroke(); }
  files.forEach((f, i) => {
    const y = M + (i + 0.5) * F, a = Math.min(F * 0.62, 84);
    // la nau de cada fila: el dibuix, vista de dalt
    g.fillStyle = 'rgba(48,50,52,0.8)'; g.beginPath(); g.ellipse(M + 75, y, 42, a * 0.24, 0, 0, 7); g.fill(); for (const s of [-1, 1]) { g.beginPath(); g.ellipse(M + 60, y + s * a * 0.27, 17, a * 0.13, 0, 0, 7); g.fill(); }
    if (!f) return; const x = X0 + C * (f === 'taronja' ? 2.1 : 0.12 + (i % 2) * 0.9), l = C * (f === 'taronja' ? 1.8 : 3.4);
    g.fillStyle = 'rgba(0,0,0,0.28)'; g.fillRect(x + 4, y - a / 2 + 6, l, a); g.fillStyle = TARGES[f]; g.fillRect(x, y - a / 2, l, a); g.fillStyle = 'rgba(255,255,255,0.16)'; g.fillRect(x, y - a / 2, l, 4);
    g.fillStyle = '#c9c7c0'; for (const q of [x + 14, x + l - 14]) { g.beginPath(); g.arc(q, y - a / 2 + 14, 5, 0, 7); g.fill(); }
    if (f === 'taronja') { g.strokeStyle = '#1f2224'; g.lineWidth = 4; g.lineCap = 'round'; g.beginPath(); g.moveTo(x + l * 0.24, y + a * 0.12); g.bezierCurveTo(x + l * 0.34, y - a * 0.4, x + l * 0.4, y + a * 0.42, x + l * 0.5, y); g.bezierCurveTo(x + l * 0.56, y - a * 0.24, x + l * 0.62, y + a * 0.3, x + l * 0.8, y - a * 0.04); g.stroke(); }
  });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardNodeMaterial({ map: t, roughness: 0.62 })); m.position.copy(p); m.receiveShadow = true; return m;
}
