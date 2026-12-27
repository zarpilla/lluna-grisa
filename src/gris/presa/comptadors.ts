/**
 * (1594) Les peces de la sala dels comptadors (sales.ts, sala 3): els comptadors de debò (caixa de ferro, bisell, esfera graduada, vidre i
 * agulla amb contrapès), les palanques del banc (base, guia i eix, que giren des de baix) i el marcador del preu del litre (de lamel·les que
 * cauen quan canvia una xifra, amb llumetes que fan pampallugues mentre puja). Tot de three: l'acabat de Blender (models/sales.py) només hi
 * posa les palanques i els tubs de coure.
 */
import * as THREE from 'three/webgpu';
import { tempsJoc } from '../temps';
import { T } from '../veus';

const mat = (color: string, o: { rug?: number; metall?: number } = {}) => new THREE.MeshStandardNodeMaterial({ color: new THREE.Color(color), roughness: o.rug ?? 0.6, metalness: o.metall ?? 0 });
const FERRO_FOSC = mat('#2f3337', { rug: 0.55, metall: 0.55 }), BISELL = mat('#8c8a80', { rug: 0.35, metall: 0.75 }), CARGOL = mat('#6e6d66', { rug: 0.4, metall: 0.7 });
const AGULLA = mat('#a52a19', { rug: 0.45 }), NEGRE = mat('#1d1e20', { rug: 0.5, metall: 0.3 });

/** L'esfera: graduada tota la volta (comptadors de cabal: l'agulla hi dona voltes), xifres del 0 al 9 i les unitats (el nom és a la placa de sota). */
const ESFERES = new Map<number, THREE.CanvasTexture>();
function esfera(px: number): THREE.CanvasTexture {
  const ja = ESFERES.get(px); if (ja) return ja;
  const c = document.createElement('canvas'); c.width = c.height = px; const g = c.getContext('2d')!, R = px / 2;
  const fons = g.createRadialGradient(R, R * 0.9, R * 0.1, R, R, R); fons.addColorStop(0, '#f3eddd'); fons.addColorStop(0.85, '#e4dcc6'); fons.addColorStop(1, '#c9bfa6');
  g.fillStyle = fons; g.fillRect(0, 0, px, px);
  g.translate(R, R); g.strokeStyle = '#2a2724'; g.fillStyle = '#2a2724';
  g.lineWidth = px * 0.006; g.beginPath(); g.arc(0, 0, R * 0.93, 0, Math.PI * 2); g.stroke(); g.beginPath(); g.arc(0, 0, R * 0.78, 0, Math.PI * 2); g.stroke();
  for (let k = 0; k < 50; k++) {
    const a = (k / 50) * Math.PI * 2, gran = k % 5 === 0; g.lineWidth = px * (gran ? 0.012 : 0.005);
    g.beginPath(); g.moveTo(Math.sin(a) * R * 0.93, -Math.cos(a) * R * 0.93); g.lineTo(Math.sin(a) * R * (gran ? 0.8 : 0.86), -Math.cos(a) * R * (gran ? 0.8 : 0.86)); g.stroke();
  }
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `600 ${Math.round(px * 0.085)}px system-ui, sans-serif`;
  for (let k = 0; k < 10; k++) { const a = (k / 10) * Math.PI * 2; g.fillText(String(k), Math.sin(a) * R * 0.66, -Math.cos(a) * R * 0.66); }
  // una franja vermella a la zona alta, com als manòmetres de la casa
  g.strokeStyle = '#a8321f'; g.lineWidth = px * 0.022; g.beginPath(); g.arc(0, 0, R * 0.885, -Math.PI / 2 + Math.PI * 1.6, -Math.PI / 2 + Math.PI * 1.95); g.stroke();
  g.fillStyle = '#3a3631'; g.font = `500 ${Math.round(px * 0.05)}px system-ui, sans-serif`; g.fillText(T.retols.comptador, 0, -R * 0.3);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; ESFERES.set(px, t); return t;
}

/** Un reflex suau per al vidre (el vidre en si gairebé no es veu). */
let REFLEX: THREE.CanvasTexture | null = null;
function reflex(): THREE.CanvasTexture {
  if (REFLEX) return REFLEX;
  const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d')!;
  const gr = g.createLinearGradient(40, 30, 150, 160); gr.addColorStop(0, 'rgba(255,255,255,0.55)'); gr.addColorStop(0.5, 'rgba(255,255,255,0.12)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.beginPath(); g.ellipse(100, 92, 92, 52, -0.75, 0, Math.PI * 2); g.fill();
  REFLEX = new THREE.CanvasTexture(c); REFLEX.colorSpace = THREE.SRGBColorSpace; return REFLEX;
}

/** Un comptador a la paret (centre de l'esfera a `x`, `y`; la paret, a z = 0.25). Torna l'agulla, que gira en z. */
export function comptador(scene: THREE.Object3D, x: number, y: number, r: number): THREE.Mesh {
  const g = new THREE.Group(); g.position.set(x, y, 0.25); scene.add(g);
  // la caixa: un plat de ferro amb el cantell arrodonit, i el bisell
  const caixa = new THREE.LatheGeometry([new THREE.Vector2(0, 0), new THREE.Vector2(r * 1.1, 0), new THREE.Vector2(r * 1.13, 0.02), new THREE.Vector2(r * 1.13, 0.075), new THREE.Vector2(r * 1.1, 0.09), new THREE.Vector2(0, 0.09)], 40);
  caixa.rotateX(Math.PI / 2); const m0 = new THREE.Mesh(caixa, FERRO_FOSC); m0.castShadow = m0.receiveShadow = true; g.add(m0);
  const bis = new THREE.Mesh(new THREE.TorusGeometry(r * 1.04, r * 0.065, 10, 48), BISELL); bis.position.z = 0.095; bis.castShadow = true; g.add(bis);
  const ncarg = r > 0.35 ? 8 : 6;
  for (let k = 0; k < ncarg; k++) { const a = ((k + 0.5) / ncarg) * Math.PI * 2, c = new THREE.Mesh(new THREE.SphereGeometry(r * 0.03 + 0.004, 8, 6), CARGOL); c.position.set(Math.cos(a) * r * 1.04, Math.sin(a) * r * 1.04, 0.095 + r * 0.06); g.add(c); }
  // l'esfera, una mica enfonsada dins del bisell
  const e = new THREE.Mesh(new THREE.CircleGeometry(r, 48), new THREE.MeshStandardNodeMaterial({ map: esfera(r > 0.35 ? 512 : 256), roughness: 0.75 })); e.position.z = 0.092; e.receiveShadow = true; g.add(e);
  // l'agulla: punxeguda, amb el contrapès rodó, i el botó del mig
  const s = new THREE.Shape(); const w = r * 0.045;
  s.moveTo(0, r * 0.86); s.lineTo(w, r * 0.1); s.lineTo(w * 0.8, -r * 0.1); s.absarc(0, -r * 0.2, w * 2.1, Math.PI * 0.35, Math.PI * 0.65, true); s.lineTo(-w * 0.8, -r * 0.1); s.lineTo(-w, r * 0.1); s.closePath();
  const ag = new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: 0.006, bevelEnabled: false }), AGULLA); ag.position.set(x, y, 0.25 + 0.1); ag.castShadow = true; scene.add(ag);
  const boto = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.07, r * 0.08, 0.02, 16).rotateX(Math.PI / 2), NEGRE); boto.position.z = 0.012; ag.add(boto);
  // el vidre, amb el reflex
  const v = new THREE.Mesh(new THREE.CircleGeometry(r * 1.0, 40), new THREE.MeshStandardNodeMaterial({ color: 0xe9f0ee, transparent: true, opacity: 0.1, roughness: 0.05, depthWrite: false })); v.position.z = 0.13; v.renderOrder = 2; g.add(v);
  const rf = new THREE.Mesh(new THREE.CircleGeometry(r * 0.98, 40), new THREE.MeshBasicNodeMaterial({ map: reflex(), transparent: true, opacity: 0.35, depthWrite: false })); rf.position.z = 0.131; rf.renderOrder = 3; g.add(rf);
  return ag;
}

/** Una palanca del banc: la base cargolada amb la guia en quart de cercle i l'eix, que no es mouen, i la barra amb el pom, que gira des de
 *  l'eix (rotation.x). `pal` i `base` per penjar-hi l'acabat (models/sales.py, palanca0… i palancaBase0…). */
export function palancaBanc(scene: THREE.Object3D, x: number, y: number, z: number, color: string): { pal: THREE.Group; base: THREE.Group } {
  const base = new THREE.Group(); base.position.set(x, y, z); scene.add(base);
  const FERRO_FOSC = mat('#2f3337', { rug: 0.55, metall: 0.55 }), BISELL = mat('#8c8a80', { rug: 0.35, metall: 0.75 });   // propis: l'acabat amaga les grises pel material
  const caixa = (sx: number, sy: number, sz: number, px: number, py: number, pz: number, m: THREE.Material, on: THREE.Object3D) => { const k = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), m); k.position.set(px, py, pz); k.castShadow = k.receiveShadow = true; on.add(k); return k; };
  caixa(0.16, 0.025, 0.36, 0, 0.0125, 0, FERRO_FOSC, base);
  for (const sx of [-1, 1]) caixa(0.012, 0.11, 0.26, sx * 0.032, 0.07, 0, FERRO_FOSC, base);
  const eix = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.09, 14).rotateZ(Math.PI / 2), BISELL); eix.position.set(0, 0.07, 0); base.add(eix);
  const pal = new THREE.Group(); pal.position.set(x, y + 0.07, z); scene.add(pal);
  const barra = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.018, 0.38, 12), BISELL); barra.position.y = 0.19; barra.castShadow = true; pal.add(barra);
  const pom = new THREE.Mesh(new THREE.SphereGeometry(0.04, 16, 12), mat(color, { rug: 0.4 })); pom.position.y = 0.39; pom.castShadow = true; pal.add(pom);
  return { pal, base };
}

/** El marcador del preu del litre, a la paret (`p`, girat `ry`): el títol, tres xifres de lamel·les i la coma, i tres llumetes. Torna la
 *  funció de cada fotograma (el preu i si puja). */
export function marcador(scene: THREE.Object3D, titol: string, p: THREE.Vector3, ry: number): (v: number, puja: boolean) => void {
  const g = new THREE.Group(); g.position.copy(p); g.rotation.y = ry; scene.add(g);
  const W = 1.5, H = 0.86;
  const caixa = (sx: number, sy: number, sz: number, px: number, py: number, pz: number, m: THREE.Material) => { const k = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), m); k.position.set(px, py, pz); k.castShadow = k.receiveShadow = true; g.add(k); return k; };
  caixa(W, H, 0.08, 0, 0, 0.04, mat('#25282b', { rug: 0.6, metall: 0.4 }));
  for (const [sx, sy, px, py] of [[W + 0.06, 0.05, 0, H / 2], [W + 0.06, 0.05, 0, -H / 2], [0.05, H, -W / 2, 0], [0.05, H, W / 2, 0]]) caixa(sx, sy, 0.1, px, py, 0.05, BISELL);
  for (const [px, py] of [[-W / 2, H / 2], [W / 2, H / 2], [-W / 2, -H / 2], [W / 2, -H / 2]]) { const c = new THREE.Mesh(new THREE.SphereGeometry(0.016, 8, 6), CARGOL); c.position.set(px, py, 0.1); g.add(c); }
  // el títol, en una placa esmaltada
  { const c = document.createElement('canvas'); c.width = 512; c.height = 80; const x = c.getContext('2d')!; x.fillStyle = '#d9cfb3'; x.fillRect(0, 0, 512, 80); x.fillStyle = '#2a2724'; x.font = '700 44px system-ui, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(titol, 256, 42);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; const m = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 0.17), new THREE.MeshStandardNodeMaterial({ map: t, roughness: 0.6, emissiveMap: t, emissive: 0xffffff, emissiveIntensity: 0.15 })); m.position.set(-0.08, 0.3, 0.082); g.add(m); }
  // les llumetes, a la dreta del títol
  const llums = [0, 1, 2].map((i) => { const m = new THREE.Mesh(new THREE.SphereGeometry(0.026, 12, 8), new THREE.MeshStandardNodeMaterial({ color: 0x5a3a1a, emissive: 0xff8a2a, emissiveIntensity: 0, roughness: 0.3 })); m.position.set(0.55 + i * 0.07, 0.3, 0.09); g.add(m); return m; });
  // les xifres: cada una una lamel·la (la xifra d'ara) i una tapa que cau (la meitat de dalt de l'anterior)
  const TW = 0.27, TH = 0.4, xs = [-0.42, -0.04, 0.27];
  const pinta = (ch: string) => {
    const c = document.createElement('canvas'); c.width = 128; c.height = 192; const x = c.getContext('2d')!;
    const gr = x.createLinearGradient(0, 0, 0, 192); gr.addColorStop(0, '#2a2c2e'); gr.addColorStop(0.49, '#1a1b1d'); gr.addColorStop(0.51, '#222426'); gr.addColorStop(1, '#151618'); x.fillStyle = gr; x.fillRect(0, 0, 128, 192);
    x.fillStyle = '#efe6cf'; x.font = "700 150px 'Courier New', monospace"; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(ch, 64, 104);
    x.fillStyle = '#050505'; x.fillRect(0, 94, 128, 4); x.fillStyle = '#6a6a66'; x.fillRect(2, 90, 6, 12); x.fillRect(120, 90, 6, 12);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
  };
  const texs = new Map<string, THREE.CanvasTexture>(); const tex = (ch: string) => { let t = texs.get(ch); if (!t) { t = pinta(ch); texs.set(ch, t); } return t; };
  const xifres = xs.map((px) => {
    caixa(TW + 0.04, TH + 0.04, 0.02, px, -0.1, 0.09, NEGRE);
    const fix = new THREE.Mesh(new THREE.PlaneGeometry(TW, TH), new THREE.MeshStandardNodeMaterial({ map: tex('0'), emissiveMap: tex('0'), emissive: 0xffffff, emissiveIntensity: 0.3, roughness: 0.5 })); fix.position.set(px, -0.1, 0.101); g.add(fix);
    const tg = new THREE.PlaneGeometry(TW, TH / 2); tg.translate(0, TH / 4, 0); { const uv = tg.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setY(i, 0.5 + uv.getY(i) * 0.5); }
    const tapa = new THREE.Mesh(tg, new THREE.MeshStandardNodeMaterial({ map: tex('0'), emissiveMap: tex('0'), emissive: 0xffffff, emissiveIntensity: 0.3, roughness: 0.5, side: THREE.DoubleSide })); tapa.position.set(px, -0.1, 0.103); tapa.visible = false; g.add(tapa);
    return { fix, tapa, ch: '', t: 1 };
  });
  { const coma = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.06, 0.01), mat('#efe6cf', { rug: 0.5 })); coma.position.set(-0.24, -0.27, 0.1); g.add(coma); }
  let abans = tempsJoc();
  return (v: number, puja: boolean) => {
    const ara = tempsJoc(), dt = Math.min(0.1, (ara - abans) / 1000); abans = ara;
    const txt = Math.min(9.99, Math.max(0, v)).toFixed(2).replace('.', '');
    xifres.forEach((x, i) => {
      const ch = txt[i];
      if (ch !== x.ch) {
        if (x.ch) { const m = x.tapa.material as THREE.MeshStandardNodeMaterial; m.map = m.emissiveMap = tex(x.ch); m.needsUpdate = true; x.tapa.visible = true; x.t = 0; x.tapa.rotation.x = 0; }
        const m = x.fix.material as THREE.MeshStandardNodeMaterial; m.map = m.emissiveMap = tex(ch); m.needsUpdate = true; x.ch = ch;
      }
      if (x.t < 1) { x.t = Math.min(1, x.t + dt / 0.14); x.tapa.rotation.x = x.t * Math.PI * 0.5; x.tapa.position.z = 0.103 + Math.sin(x.t * Math.PI * 0.5) * 0.01; if (x.t >= 1) x.tapa.visible = false; }
    });
    const k = ara / 1000;
    llums.forEach((l, i) => { (l.material as THREE.MeshStandardNodeMaterial).emissiveIntensity = puja ? (Math.sin(k * 7 - i * 1.3) > 0 ? 2.2 : 0.15) : 0; });
  };
}
