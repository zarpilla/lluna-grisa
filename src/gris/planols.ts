/** Els plànols de la Kessel que es veuen de prop (1660): el de la Guarda 3, a la placa de la cambra de bombes (negada.ts i terminal/main.ts). Els textos, a text/ca.json (`retols`). */
import * as THREE from 'three/webgpu';
import { T } from './veus';

/** La guarda de costat: el dipòsit rodó, la cambra al mig amb la bomba, la mànega cap avall i els quatre motors. La cambra, marcada en vermell: és on és qui ho llegeix. */
export function placaGuarda(w = 0.9, h = 0.6): THREE.Mesh {
  const c = document.createElement('canvas'), W = c.width = 1536, H = c.height = 1024, g = c.getContext('2d')!, R = T.retols.guarda, BLAU = '#1f3f66', VERMELL = '#a8321c';
  g.fillStyle = '#e6dfcb'; g.fillRect(0, 0, W, H); g.lineCap = g.lineJoin = 'round';
  g.strokeStyle = 'rgba(31,63,102,.13)'; g.lineWidth = 2; for (let x = 64; x < W; x += 64) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, H); g.stroke(); } for (let y = 64; y < H; y += 64) { g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); }
  g.strokeStyle = BLAU; g.lineWidth = 6; g.strokeRect(28, 28, W - 56, H - 56);
  const X = 700, Y = 520, r = 270;
  // els motors, als braços
  for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { const x = X + sx * 400, y = Y + sy * 230; g.lineWidth = 16; g.beginPath(); g.moveTo(X + sx * 225, Y + sy * 140); g.lineTo(x - sx * 40, y); g.stroke(); g.lineWidth = 8; g.fillStyle = '#cfc6ad'; g.beginPath(); g.roundRect(x - 62, y - 44, 124, 88, 22); g.fill(); g.stroke(); }
  // el dipòsit, amb l'aigua
  g.fillStyle = '#d8d3c0'; g.beginPath(); g.arc(X, Y, r, 0, 7); g.fill(); g.save(); g.clip(); g.fillStyle = 'rgba(58,112,150,.45)'; g.fillRect(X - r, Y - 90, 2 * r, r + 90); g.restore(); g.lineWidth = 12; g.beginPath(); g.arc(X, Y, r, 0, 7); g.stroke();
  // la cambra i la bomba
  g.fillStyle = '#f3ecd9'; g.fillRect(X - 105, Y - 70, 210, 150); g.strokeStyle = VERMELL; g.lineWidth = 14; g.strokeRect(X - 105, Y - 70, 210, 150);
  g.strokeStyle = BLAU; g.lineWidth = 8; g.beginPath(); g.arc(X - 35, Y + 25, 38, 0, 7); g.stroke(); g.beginPath(); g.moveTo(X - 35, Y - 13); g.lineTo(X - 35, Y - 180); g.moveTo(X - 62, Y + 25); g.lineTo(X - 8, Y + 25); g.stroke();
  // la mànega
  g.lineWidth = 22; g.beginPath(); g.moveTo(X, Y + r); g.bezierCurveTo(X, Y + r + 90, X + 120, Y + r + 60, X + 130, Y + r + 150); g.stroke();
  // els noms, amb la ratlla cap a la peça
  g.font = '600 50px ui-monospace, monospace'; g.textBaseline = 'middle'; g.lineWidth = 5; g.textAlign = 'left';
  for (const [nom, tx, ty, px, py, col] of [[R.diposit, 1110, 400, X + 200, Y - 130, BLAU], [R.cambra, 1110, 520, X + 105, Y, VERMELL], [R.bomba, 1110, 640, X + 5, Y + 32, BLAU]] as const) { g.strokeStyle = g.fillStyle = col; g.fillText(nom, tx, ty); g.beginPath(); g.moveTo(tx - 18, ty); g.lineTo(px, py); g.stroke(); g.beginPath(); g.arc(px, py, 9, 0, 7); g.fill(); }
  g.fillStyle = BLAU; g.font = '700 64px ui-monospace, monospace'; g.fillText(R.titol, 70, 100); g.font = '600 38px ui-monospace, monospace'; g.textAlign = 'right'; g.fillText(T.models.kessel, W - 70, H - 80);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardNodeMaterial({ map: t, roughness: 0.8 }));
}
