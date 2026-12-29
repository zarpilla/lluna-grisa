/**
 * (1849) El rètol de sortida: sense lletres, igual en totes les llengües. Una figura que corre cap a una porta, sobre verd. El de la llançadora és al model
 * (models/metall.py, `icona_sortida`), amb el mateix dibuix.
 */
import * as THREE from 'three/webgpu';

/** El cap [x, y, radi] i els membres [gruix, x, y, x, y…], amb y amunt i la figura d'alçada 1; la porta: [x0, y0, x1, y1]. */
const CAP = [0.1, 0.87, 0.085], MEMBRES = [[0.17, 0.05, 0.66, -0.02, 0.44], [0.075, 0.08, 0.69, 0.22, 0.56, 0.35, 0.64], [0.075, 0.03, 0.7, -0.15, 0.68, -0.23, 0.53], [0.095, 0, 0.42, 0.18, 0.31, 0.15, 0.08], [0.095, -0.03, 0.42, -0.1, 0.22, -0.32, 0.17]], PORTA = [0.47, 0.03, 0.93, 0.97];

export function placaSortida(scene: THREE.Object3D, p: THREE.Vector3, w: number, h: number): THREE.Mesh {
  const c = document.createElement('canvas'), W = c.width = 512, H = c.height = Math.round(512 * h / w), g = c.getContext('2d')!, s = H * 0.8, X = (x: number) => W / 2 + (x - 0.3) * s, Y = (y: number) => H * 0.9 - y * s, CLAR = '#e9e4d4', VERD = '#2c6b4a';
  g.fillStyle = VERD; g.fillRect(0, 0, W, H); g.fillStyle = CLAR; g.fillRect(X(PORTA[0]), Y(PORTA[3]), (PORTA[2] - PORTA[0]) * s, (PORTA[3] - PORTA[1]) * s);
  g.strokeStyle = CLAR; g.lineCap = g.lineJoin = 'round'; g.beginPath(); g.arc(X(CAP[0]), Y(CAP[1]), CAP[2] * s, 0, 7); g.fill();
  for (const [gr, ...q] of MEMBRES) { g.lineWidth = gr * s; g.beginPath(); for (let i = 0; i < q.length; i += 2) g.lineTo(X(q[i]), Y(q[i + 1])); g.stroke(); }
  const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8; const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardNodeMaterial({ map, roughness: 0.6 })); m.position.copy(p); m.receiveShadow = true; scene.add(m); return m;
}
