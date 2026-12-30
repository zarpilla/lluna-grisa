/**
 * La pintada dels veïns a la façana de la botiga (tasca 1576): «NO ÉS SEQUERA, ÉS SAQUEIG», amb el final tapat de gris Kessel. A la part 3,
 * sota l'aigua, el gris ha marxat i es llegeix sencera. I el rebut de l'aigua clavat a la paret de la cuina (1577).
 * Són calcomanies (un pla amb una textura de canvas), per no haver de tornar a coure el carrer ni la cuina.
 */
import * as THREE from 'three/webgpu';
import { T } from './veus';

const GRIS_KESSEL = '#9c9e9c';

function dibuixa(c: HTMLCanvasElement, tapada: boolean) {
  const g = c.getContext('2d')!, W = c.width, H = c.height, [l1, l2, tapat] = T.retols.pintada;
  g.clearRect(0, 0, W, H);
  let llavor = 5; const rnd = () => ((llavor = (llavor * 16807) % 2147483647) / 2147483647);
  /** Esprai: el traç amb una vora borrosa i algun regalim. */
  const linia = (t: string, x: number, y: number, px: number, gir: number) => {
    g.save(); g.translate(x, y); g.rotate(gir); g.font = `900 ${px}px Impact, 'Arial Black', system-ui, sans-serif`; g.textBaseline = 'alphabetic';
    const cap = W * 0.92 - x; if (g.measureText(t).width > cap) { px *= cap / g.measureText(t).width; g.font = `900 ${px}px Impact, 'Arial Black', system-ui, sans-serif`; }
    g.fillStyle = '#7d1d16'; g.shadowColor = 'rgba(125,29,22,0.7)'; g.shadowBlur = px * 0.08; g.fillText(t, 0, 0); g.shadowBlur = 0;
    const w = g.measureText(t).width;
    for (let k = 0; k < 7; k++) { const rx = rnd() * w, ll = px * (0.15 + rnd() * 0.45); g.fillRect(rx, -px * 0.05, 3 + rnd() * 3, ll); g.beginPath(); g.arc(rx + 2.5, ll - px * 0.05, 3.5, 0, 7); g.fill(); }
    g.restore(); return w;
  };
  const mida = (t: string, x: number, px: number) => { g.font = `900 ${px}px Impact, 'Arial Black', system-ui, sans-serif`; const w = g.measureText(t).width, cap = W * 0.92 - x; return w > cap ? px * cap / w : px; };
  const px1 = mida(l1, W * 0.04, H * 0.4), px2 = mida(l2, W * 0.1, H * 0.42);
  linia(l1, W * 0.04, H * 0.4, px1, -0.03);
  // la segona línia: «ÉS» es llegeix; «SAQUEIG», a sota del gris
  const x2 = W * 0.1, y2 = H * 0.9, gir2 = -0.02;
  linia(l2, x2, y2, px2, gir2);
  if (!tapada) return;
  g.save(); g.translate(x2, y2); g.rotate(gir2); g.font = `900 ${px2}px Impact, 'Arial Black', system-ui, sans-serif`;
  const a = g.measureText(l2.slice(0, l2.length - tapat.length)).width, b = g.measureText(l2).width;
  g.restore();
  // el gris, a rodets mal donats: tres passades que no coincideixen, i al final, mig gastat (s'hi endevina «…QUEIG»)
  g.save(); g.translate(x2, y2); g.rotate(gir2);
  for (let k = 0; k < 3; k++) {
    const y0 = -px2 * 0.95 + k * px2 * 0.38, h = px2 * 0.46;
    g.fillStyle = GRIS_KESSEL; g.globalAlpha = 1;
    g.beginPath(); g.moveTo(a - 8 + rnd() * 6, y0);
    for (let x = a; x < b * 0.72; x += 22) g.lineTo(x, y0 + (rnd() - 0.5) * 6);
    for (let x = b * 0.72; x > a - 10; x -= 22) g.lineTo(x, y0 + h + (rnd() - 0.5) * 6);
    g.closePath(); g.fill();
    // la punta, amb poca pintura: es transparenta
    g.globalAlpha = 0.72; g.fillRect(b * 0.72, y0 + 4, (b - b * 0.72) + 18, h - 8);
  }
  g.restore(); g.globalAlpha = 1;
}

export class Pintada {
  readonly mesh: THREE.Mesh;
  private c = document.createElement('canvas');
  private tex: THREE.CanvasTexture;
  /** `centre`: el mig de la pintada, a la façana; `gir`: el gir de la façana (el pla mira cap a fora). */
  constructor(scene: THREE.Scene, readonly centre: THREE.Vector3, gir: number, w = 2.9, h = 1.25) {
    this.c.width = 1024; this.c.height = Math.round(1024 * h / w); dibuixa(this.c, true);
    this.tex = new THREE.CanvasTexture(this.c); this.tex.colorSpace = THREE.SRGBColorSpace; this.tex.anisotropy = 8;
    const m = new THREE.MeshStandardNodeMaterial({ map: this.tex, transparent: true, roughness: 0.95, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m); this.mesh.position.copy(centre); this.mesh.rotation.y = gir; this.mesh.receiveShadow = true; this.mesh.renderOrder = 1;      // (abans que l'aigua, que és el 2: si no, amb el poble negat, hi surava per sobre)
    scene.add(this.mesh);
  }
  /** A la part 3, l'aigua se n'ha endut el gris. */
  neta() { dibuixa(this.c, false); this.tex.needsUpdate = true; }
}

/** Un paper clavat a la paret, amb el text escrit a màquina. */
export function paper(scene: THREE.Scene, text: string, on: THREE.Vector3, ry: number, w: number, h: number): THREE.Mesh {
  const c = document.createElement('canvas'); c.width = 384; c.height = Math.round(384 * h / w); const g = c.getContext('2d')!;
  g.fillStyle = '#e4dcc6'; g.fillRect(0, 0, c.width, c.height); g.fillStyle = 'rgba(120,95,50,0.18)'; g.fillRect(0, c.height * 0.82, c.width, c.height * 0.18);
  const ls = text.split('\n'), px = c.height / (ls.length + 3); g.fillStyle = '#2a2622'; g.textBaseline = 'top';
  ls.forEach((ratlla, i) => { const l = ratlla.replace(/^\*/, ''), neg = i === 0 || l !== ratlla;      // (un * al davant, en negreta)
    g.font = `${neg ? 700 : 400} ${px}px 'Courier New', monospace`; let p = px; const a = g.measureText(l).width; if (a > c.width * 0.88) { p *= c.width * 0.88 / a; g.font = `${neg ? 700 : 400} ${p}px 'Courier New', monospace`; } g.fillText(l, c.width * 0.06, px * (1.2 + i * 1.25) + (i ? px * 0.4 : 0)); });
  g.strokeStyle = '#8a2a20'; g.lineWidth = 3; g.beginPath(); g.ellipse(c.width * 0.72, c.height * 0.88, 44, 20, -0.2, 0, 7); g.stroke();      // el segell
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardNodeMaterial({ map: t, roughness: 0.9, emissive: '#ffe9c4', emissiveMap: t, emissiveIntensity: 0.10, polygonOffset: true, polygonOffsetFactor: -2 }));
  m.position.copy(on); m.rotation.set(0, ry, 0.04); m.receiveShadow = true; scene.add(m); return m;
}
