/** La Gris vista per la finestra de la cabina de la Cantimplora: a la part 2 (cisterna/sales.ts) i a l'epíleg, la mateixa (1707). */
import * as THREE from 'three/webgpu';

/** La Gris, per la finestra: el cel d'estrelles, la lluna amb mars, cràters (la llum ve de dalt a l'esquerra) i la vora fosca, i el raig de la Draga. */
export function pintaLluna(): THREE.CanvasTexture {
  const W = 2048, H = 1024, c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d')!;
  let llavor = 7; const rnd = () => { llavor = (llavor * 16807) % 2147483647; return (llavor - 1) / 2147483646; };
  g.fillStyle = '#04060a'; g.fillRect(0, 0, W, H);
  for (let i = 0; i < 520; i++) { const m = rnd() < 0.08 ? 2.6 : 1.2 + rnd(); g.fillStyle = `rgba(${220 + rnd() * 35},${225 + rnd() * 30},255,${0.25 + rnd() * 0.7})`; g.fillRect(rnd() * W, rnd() * H, m, m); }
  const cx = 1100, cy = 1250, R = 860;
  g.save(); g.beginPath(); g.arc(cx, cy, R, 0, Math.PI * 2); g.clip();
  const base = g.createRadialGradient(cx - R * 0.4, cy - R * 0.6, R * 0.05, cx, cy, R * 1.02); base.addColorStop(0, '#c4c3bc'); base.addColorStop(0.55, '#9b9a94'); base.addColorStop(1, '#55565a'); g.fillStyle = base; g.fillRect(cx - R, cy - R, 2 * R, 2 * R);
  // els mars: taques fosques fetes de moltes rodones molt fluixes
  for (let m = 0; m < 9; m++) { const mx = cx + (rnd() - 0.5) * R * 1.5, my = cy - R * (0.35 + rnd() * 0.55), mr = 60 + rnd() * 170; for (let i = 0; i < 40; i++) { g.fillStyle = 'rgba(70,72,76,0.06)'; g.beginPath(); g.arc(mx + (rnd() - 0.5) * mr * 1.6, my + (rnd() - 0.5) * mr * 0.9, mr * (0.25 + rnd() * 0.5), 0, Math.PI * 2); g.fill(); } }
  // els cràters: aplanats cap a la vora; la paret de cara a la llum, fosca, i la de l'altra banda, clara
  for (let i = 0; i < 340; i++) {
    const a = rnd() * Math.PI * 2, d = Math.sqrt(rnd()) * R * 0.97, x = cx + Math.cos(a) * d, y = cy + Math.sin(a) * d; if (y > H + 40) continue;
    const rc = 3 + Math.pow(rnd(), 3) * 70, aplana = Math.max(0.18, Math.sqrt(1 - (d / R) ** 2)), el = (dx: number, dy: number, k: number, col: string) => {
      g.save(); g.translate(x + dx, y + dy); g.rotate(a); g.scale(aplana, 1); g.fillStyle = col; g.beginPath(); g.arc(0, 0, rc * k, 0, Math.PI * 2); g.fill(); g.restore();
    };
    el(-rc * 0.12, -rc * 0.12, 1.12, 'rgba(225,224,218,0.22)'); el(0, 0, 1, 'rgba(58,58,60,0.32)'); el(rc * 0.16, rc * 0.16, 0.8, 'rgba(178,177,171,0.30)');
  }
  // el gra
  { const x0 = cx - R, y0 = Math.max(0, cy - R), w = 2 * R, h = H - y0, d = g.getImageData(x0, y0, w, h), p = d.data; for (let i = 0; i < p.length; i += 4) { const n = (rnd() - 0.5) * 18; p[i] += n; p[i + 1] += n; p[i + 2] += n; } g.putImageData(d, x0, y0); }
  const vora = g.createRadialGradient(cx, cy, R * 0.72, cx, cy, R); vora.addColorStop(0, 'rgba(0,0,0,0)'); vora.addColorStop(1, 'rgba(5,6,9,0.6)'); g.fillStyle = vora; g.fillRect(cx - R, cy - R, 2 * R, 2 * R);
  g.restore();
  // el raig de la Draga: baixa del cel fins a la lluna, amb una lluïssor al voltant i on toca
  const rx = 1230, toca = cy - Math.sqrt(R * R - (rx - cx) ** 2);
  g.globalCompositeOperation = 'lighter';
  for (const [w, a] of [[110, 0.07], [40, 0.16], [12, 0.75]] as const) { const l = g.createLinearGradient(0, 0, 0, toca); l.addColorStop(0, `rgba(210,235,255,${a * 0.5})`); l.addColorStop(1, `rgba(210,235,255,${a})`); g.fillStyle = l; g.fillRect(rx - w / 2, 0, w, toca); }
  const brill = g.createRadialGradient(rx, toca, 0, rx, toca, 160); brill.addColorStop(0, 'rgba(220,240,255,0.55)'); brill.addColorStop(1, 'rgba(220,240,255,0)'); g.fillStyle = brill; g.fillRect(rx - 160, toca - 160, 320, 320);
  g.globalCompositeOperation = 'source-over';
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
