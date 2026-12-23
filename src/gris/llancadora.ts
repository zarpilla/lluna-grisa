/**
 * Una llançadora de la Kessel (la 6 de Nimbus i de Cabal), feta amb peces de three en lloc de caixes (1512, 1491).
 * L'origen és a terra, al mig; el morro (la cabina) mira a −x; uns 5 × 3,4 × 3,4 m, com les caixes que substitueix.
 */
import * as THREE from 'three/webgpu';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

let pell: THREE.CanvasTexture | null = null;
/** La planxa: panells, reblons, brutícia que baixa i una franja granat de la Kessel. */
function planxa(): THREE.CanvasTexture {
  if (pell) return pell;
  const c = document.createElement('canvas'); c.width = c.height = 512; const g = c.getContext('2d')!;
  g.fillStyle = '#b9b5aa'; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(${70 + Math.random() * 40},${65 + Math.random() * 30},${55 + Math.random() * 20},${Math.random() * 0.08})`; g.fillRect(Math.random() * 512, Math.random() * 512, 3 + Math.random() * 30, 2 + Math.random() * 12); }
  const reg = g.createLinearGradient(0, 0, 0, 512); reg.addColorStop(0, 'rgba(60,50,40,0)'); reg.addColorStop(1, 'rgba(60,50,40,0.35)'); g.fillStyle = reg; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 40; i++) { const x = Math.random() * 512; g.fillStyle = 'rgba(50,42,34,0.12)'; g.fillRect(x, Math.random() * 300, 2 + Math.random() * 3, 80 + Math.random() * 200); }
  g.fillStyle = '#5e221b'; g.fillRect(0, 300, 512, 34); g.fillStyle = 'rgba(30,20,15,0.25)'; g.fillRect(0, 334, 512, 3);
  g.strokeStyle = 'rgba(40,36,30,0.55)'; g.lineWidth = 2;
  for (let x = 0; x <= 512; x += 128) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 512); g.stroke(); }
  for (let y = 0; y <= 512; y += 170) { g.beginPath(); g.moveTo(0, y); g.lineTo(512, y); g.stroke(); }
  g.fillStyle = 'rgba(40,36,30,0.6)'; for (let x = 6; x < 512; x += 16) for (const y of [6, 164, 176, 334, 346, 506]) { g.beginPath(); g.arc(x, y, 1.6, 0, 7); g.fill(); }
  pell = new THREE.CanvasTexture(c); pell.colorSpace = THREE.SRGBColorSpace; pell.wrapS = pell.wrapT = THREE.RepeatWrapping; pell.anisotropy = 8; return pell;
}

function numero(n: string): THREE.MeshStandardNodeMaterial {
  const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d')!;
  g.fillStyle = '#e8e1cf'; g.font = '700 200px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(n, 128, 140);
  g.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 260; i++) { g.fillStyle = `rgba(0,0,0,${Math.random() * 0.6})`; g.fillRect(Math.random() * 256, Math.random() * 256, 1 + Math.random() * 6, 1 + Math.random() * 4); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return new THREE.MeshStandardNodeMaterial({ map: t, transparent: true, roughness: 0.7, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
}

export function llancadora(n = '6'): THREE.Group {
  const grup = new THREE.Group(); grup.name = 'llancadora-' + n;
  const cos = new THREE.MeshStandardNodeMaterial({ map: planxa(), roughness: 0.62, metalness: 0.25 });
  const fosc = new THREE.MeshStandardNodeMaterial({ color: '#2b2d30', roughness: 0.55, metalness: 0.6 });
  const acer = new THREE.MeshStandardNodeMaterial({ color: '#6a6e72', roughness: 0.4, metalness: 0.8 });
  const vidre = new THREE.MeshStandardNodeMaterial({ color: '#1b262c', roughness: 0.08, metalness: 0.6, emissive: '#0d1a20', emissiveIntensity: 0.4 });
  const broc = new THREE.MeshStandardNodeMaterial({ color: '#2b2d30', roughness: 0.55, metalness: 0.6, side: THREE.DoubleSide });
  const groc = new THREE.MeshStandardNodeMaterial({ color: '#b48e2f', roughness: 0.5, metalness: 0.2 });
  const m = (geo: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number, z: number) => { const o = new THREE.Mesh(geo, mat); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; grup.add(o); return o; };

  // el buc i la carena dels motors
  m(new RoundedBoxGeometry(4.7, 2.2, 3.1, 3, 0.22), cos, 0.1, 1.75, 0);
  m(new RoundedBoxGeometry(3.0, 0.6, 1.8, 3, 0.22), cos, 0.5, 3.05, 0);
  // la cabina: el morro inclinat amb el vidre
  const morro = m(new RoundedBoxGeometry(1.2, 1.5, 2.7, 3, 0.2), cos, -2.25, 1.95, 0); morro.rotation.z = -0.35;
  const v = m(new THREE.PlaneGeometry(2.1, 0.75), vidre, -2.25 - 0.615 * Math.cos(0.35) + 0.25 * Math.sin(0.35), 1.95 + 0.615 * Math.sin(0.35) + 0.25 * Math.cos(0.35), 0); v.rotation.set(0, -Math.PI / 2, 0); v.rotateX(-0.35);      // (a la cara del morro, amb la mateixa inclinació: abans en sortia la punta com un rombe negre, 1561)
  for (const z of [-1.56, 1.56]) { const f = m(new THREE.PlaneGeometry(0.9, 0.45), vidre, -1.6, 2.35, z); f.rotation.y = z > 0 ? 0 : Math.PI; }
  // el sensor del morro i els llums
  const s = m(new THREE.CylinderGeometry(0.22, 0.28, 0.5, 16), fosc, -2.85, 1.3, 0); s.rotation.z = Math.PI / 2;
  // els patins i les potes
  for (const z of [-1.3, 1.3]) {
    m(new RoundedBoxGeometry(4.4, 0.16, 0.22, 2, 0.06), acer, 0, 0.08, z);
    for (const x of [-1.4, 1.4]) { const p = m(new THREE.CylinderGeometry(0.07, 0.07, 0.6, 8), fosc, x, 0.42, z * 0.92); p.rotation.x = z > 0 ? -0.25 : 0.25; }
  }
  // els dos broquets de darrere
  for (const z of [-0.7, 0.7]) { const t = m(new THREE.CylinderGeometry(0.42, 0.34, 0.6, 18, 1, true), broc, 2.65, 1.6, z); t.rotation.z = Math.PI / 2; const d = m(new THREE.CircleGeometry(0.33, 18), new THREE.MeshBasicNodeMaterial({ color: '#0b0b0c' }), 2.5, 1.6, z); d.rotation.y = Math.PI / 2; }
  // l'escotilla del costat (+z), les baranes i les anelles de la grua
  m(new RoundedBoxGeometry(0.9, 1.4, 0.06, 2, 0.03), fosc, 0.6, 1.45, 1.56);
  m(new THREE.BoxGeometry(0.5, 0.06, 0.05), groc, 0.6, 1.0, 1.6);
  for (const x of [-0.6, 1.6]) { const a = m(new THREE.TorusGeometry(0.16, 0.04, 8, 16), groc, x, 3.5, 0); a.rotation.y = Math.PI / 2; }
  // el número, a tots dos costats
  const num = numero(n);
  for (const z of [-1.565, 1.565]) { const p = m(new THREE.PlaneGeometry(1.1, 1.1), num, -0.7, 1.85, z); p.rotation.y = z > 0 ? 0 : Math.PI; p.castShadow = false; }
  return grup;
}
