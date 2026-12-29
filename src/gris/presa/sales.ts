/**
 * Les sales de dins de la presa, en caixes grises (el plànol: _esbossos/lluna-grisa/presa/). x va al llarg de la presa (0, el mig), y és
 * l'alçada de la vall i z va del llac (0) al riu (6,2). Aquí hi ha el que no canvia, i les peces que el joc mou.
 */
import * as THREE from 'three/webgpu';
import { vesteix } from '../portes';
import { Palanca } from '../palanca';
import { abs, cameraPosition, clamp, float, fract, length, materialOpacity, max, mix, mx_noise_float, normalize, positionLocal, positionWorld, smoothstep, texture, time, uniform, uv, vec2, vec3 } from 'three/tsl';
import { silueta } from '../finestra';
import { tempsJoc } from '../temps';
import { T } from '../veus';
import type { Graons } from '../../bruna';
import { Caixes, type Solta } from '../caixes';
import { comptador, marcador, palancaBanc } from './comptadors';
import { DecalGeometry } from 'three/addons/geometries/DecalGeometry.js';
import { carregaGlb } from '../glb';
import { aiguaDins } from '../aigua-dins';
import { Corredissa, Tisora } from './reixes';

export const FONS = 6.2, PISOS = [2, 7, 12] as const;
/** On cau la gota de la resclosa (1830). */
export const GOTA = { x: 4.4, z: 0.5 };
const MUR = '#8d8a82', TERRA = '#6f6c66', SOSTRE = '#9a978f', FERRO = '#5b626a', FUSTA = '#a08a68', TOCA = '#c8452e';
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

/** Una escala recta que puja cap a -x. */
const escala = (x: number, y: number, z: number, n: number, alt: number, fons: number, costat: number): Graons =>
  ({ peu: V(x, y, z), dir: V(-1, 0, 0), n, alt, fons, barana: V(0, 0, costat) });
export const ESCALES: Graons[] = [
  escala(21.6, 2, 4.9, 27, 5 / 27, 6.1 / 27, 0.7),          // de les bombes a la passera
  escala(1, 12, 4.95, 24, 4.4 / 24, 0.25, 0.8),             // del menjador a les oficines
  escala(-6.2, 16.4, 1.3, 37, 6.8 / 37, 8.7 / 37, 0.78),    // de les oficines a la caseta
];

/** Un text pintat en una placa de xapa (1698): els cantells pelats, quatre cargols amb el regalim, i a la paret, l'ombra que hi fa. Les de `px` gros (un
 *  sol número) i les ajagudes a terra, sense cargols; les fosques són pantalles: llises. */
export function placa(scene: THREE.Object3D, text: string, p: THREE.Vector3, w: number, h: number, o: { rx?: number; ry?: number; fons?: string; tinta?: string; px?: number } = {}): THREE.Mesh {
  const c = document.createElement('canvas'), W = c.width = 768, H = c.height = Math.round(768 * h / w), E = W / 512, g = c.getContext('2d')!, fons = o.fons ?? '#e6dfcd', col = new THREE.Color(fons), xapa = Math.max(col.r, col.g, col.b) > 0.12, terra = Math.abs((o.rx ?? 0) + Math.PI / 2) < 0.1;
  g.fillStyle = fons; g.fillRect(0, 0, W, H); g.fillStyle = o.tinta ?? '#23211e'; g.textAlign = 'center'; g.textBaseline = 'middle';
  const mm = W / (w * 1000), mida = Math.min(w, h), cargols = xapa && !terra && mida >= 0.15 && w >= 0.4, marge = cargols ? Math.min(0.045, mida * 0.16) * 1000 * mm : 0, L = W * 0.92 - marge * 1.6;
  const ls = text.split('\n'); let px = (o.px ?? Math.min(H / E / (ls.length + 0.6), 70)) * E; g.font = `600 ${px}px system-ui, sans-serif`; const ample = Math.max(...ls.map((l) => g.measureText(l).width)); if (ample > L) { px *= L / ample; g.font = `600 ${px}px system-ui, sans-serif`; } ls.forEach((l, i) => g.fillText(l, W / 2, H / 2 + (i - (ls.length - 1) / 2) * px * 1.2));
  if (xapa) {
    let k = text.length * 7919 + Math.round(p.x * 131); const rnd = () => (k = (k * 16807 + 11) % 2147483647) / 2147483647;
    // la brutícia: núvols fluixos, i més als cantells
    for (let i = 0; i < 26; i++) { const x = rnd() * W, y = rnd() * H, r = (0.1 + rnd() * 0.3) * W, t = g.createRadialGradient(x, y, 0, x, y, r); t.addColorStop(0, `rgba(72,60,42,${0.03 + rnd() * 0.05})`); t.addColorStop(1, 'rgba(72,60,42,0)'); g.fillStyle = t; g.fillRect(x - r, y - r, 2 * r, 2 * r); }
    const v = Math.min(W, H) * 0.16; for (const [x0, y0, x1, y1] of [[0, 0, v, 0], [W, 0, W - v, 0], [0, 0, 0, v], [0, H, 0, H - v]]) { const t = g.createLinearGradient(x0, y0, x1, y1); t.addColorStop(0, 'rgba(40,33,24,0.3)'); t.addColorStop(1, 'rgba(40,33,24,0)'); g.fillStyle = t; g.fillRect(0, 0, W, H); }
    // la pintura que ha saltat dels cantells, i ratllades
    for (let i = 0; i < 34; i++) { const vert = rnd() < H / (W + H), r = (1.5 + rnd() * rnd() * 9) * mm, x = vert ? (rnd() < 0.5 ? 0 : W) : rnd() * W, y = vert ? rnd() * H : (rnd() < 0.5 ? 0 : H); g.fillStyle = rnd() < 0.6 ? '#5d5a54' : '#6b4630'; g.beginPath(); g.ellipse(x, y, vert ? r * 0.6 : r * 1.7, vert ? r * 1.7 : r * 0.6, 0, 0, 7); g.fill(); }
    g.lineWidth = Math.max(1, mm * 0.8); for (let i = 0; i < 9; i++) { const x = rnd() * W, y = rnd() * H, d = (rnd() - 0.5) * W * 0.2; g.strokeStyle = `rgba(255,250,235,${0.1 + rnd() * 0.16})`; g.beginPath(); g.moveTo(x, y); g.lineTo(x + d, y + (rnd() - 0.5) * H * 0.2); g.stroke(); }
    if (cargols) for (const x of [marge, W - marge]) for (const y of [marge, H - marge]) {
      const r = 6.5 * mm, t = g.createLinearGradient(0, y, 0, y + r * 9); t.addColorStop(0, 'rgba(105,62,34,0.42)'); t.addColorStop(1, 'rgba(105,62,34,0)'); g.fillStyle = t; g.fillRect(x - r * 0.7, y, r * 1.4, r * 9);
      g.fillStyle = 'rgba(20,16,12,0.55)'; g.beginPath(); g.arc(x + r * 0.12, y + r * 0.22, r * 1.22, 0, 7); g.fill(); const m = g.createRadialGradient(x - r * 0.35, y - r * 0.4, 0, x, y, r); m.addColorStop(0, '#c9c7c0'); m.addColorStop(1, '#6d6b66'); g.fillStyle = m; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
      const a = rnd() * 3; g.strokeStyle = '#2c2a27'; g.lineWidth = r * 0.3; g.beginPath(); g.moveTo(x - Math.cos(a) * r * 0.75, y - Math.sin(a) * r * 0.75); g.lineTo(x + Math.cos(a) * r * 0.75, y + Math.sin(a) * r * 0.75); g.stroke(); }
    // l'aresta: llum a dalt, ombra a baix
    g.fillStyle = 'rgba(255,252,240,0.4)'; g.fillRect(0, 0, W, 1.6 * mm); g.fillStyle = 'rgba(0,0,0,0.4)'; g.fillRect(0, H - 1.8 * mm, W, 1.8 * mm);
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardNodeMaterial({ map: t, roughness: xapa ? 0.62 : 0.9 })); m.position.copy(p); m.rotation.set(o.rx ?? 0, o.ry ?? 0, 0); scene.add(m);
  if (xapa && !terra) {      // l'ombra a la paret: mig centímetre enrere, cap avall
    const s = Math.min(0.035, mida * 0.12), l: any = positionLocal, q: any = max(abs(l.xy).sub(vec2(w / 2 - s, h / 2 - s)), 0), mo = new THREE.MeshBasicNodeMaterial({ color: '#000000', transparent: true, depthWrite: false }); mo.opacityNode = smoothstep(s * 2, 0, length(q)).mul(0.5) as any;
    const om = new THREE.Mesh(new THREE.PlaneGeometry(w + 2 * s, h + 2 * s), mo); om.position.set(0.003, -s * 0.45, -0.005); m.add(om);
  }
  return m;
}

/** Un text pintat directament (en un vidre, en una paret): sense placa al darrere. */
function rotul(scene: THREE.Object3D, text: string, p: THREE.Vector3, w: number, h: number, ry: number, tinta: string, opacitat = 0.85): THREE.Mesh {
  const c = document.createElement('canvas'); c.width = 1024; c.height = Math.round(1024 * h / w); const g = c.getContext('2d')!; g.fillStyle = tinta; g.textAlign = 'center'; g.textBaseline = 'middle';
  const ls = text.split('\n'); let px = c.height / (ls.length + 0.5); g.font = `700 ${px}px system-ui, sans-serif`; const ample = Math.max(...ls.map((l) => g.measureText(l).width)); if (ample > c.width * 0.95) { px *= c.width * 0.95 / ample; g.font = `700 ${px}px system-ui, sans-serif`; }
  ls.forEach((l, i) => g.fillText(l, c.width / 2, c.height / 2 + (i - (ls.length - 1) / 2) * px * 1.1));
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardNodeMaterial({ map: t, transparent: true, opacity: opacitat, roughness: 0.9, depthWrite: false })); m.position.copy(p); m.rotation.y = ry; m.renderOrder = 3; scene.add(m); return m;
}

/** La gent de la Kessel no es veu mai: només una ombra desenfocada. Dreta o asseguda. */
export function ombra(scene: THREE.Object3D, seu: boolean, esquena = false): THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicNodeMaterial> {
  if (typeof window !== 'undefined') return seu ? ombraSeu(scene, esquena) : ombraDreta(scene);
  const c = document.createElement('canvas'); c.width = 256; c.height = 384; const g = c.getContext('2d')!; g.filter = 'blur(9px)'; g.fillStyle = '#000';
  g.beginPath(); g.ellipse(128, 74, 34, 43, 0, 0, 7); g.fill(); g.fillRect(114, 100, 28, 40); g.beginPath(); g.roundRect(66, 128, 124, 250, 44); g.fill();
  const m = new THREE.Mesh(new THREE.PlaneGeometry(1.25, 1.88), new THREE.MeshBasicNodeMaterial({ map: new THREE.CanvasTexture(c), transparent: true, opacity: 0.72, depthWrite: false, side: THREE.DoubleSide })); m.renderOrder = 4; scene.add(m); return m;
}
let laminaSeu: THREE.Texture | undefined;
/** (1840) L'ombra de qui escriu assegut (models/silueta_seu.py): escriu, s'atura i aixeca el cap, o passa un full, sense ordre fix. `esquena`: sense taula ni auriculars. El centre
 *  del pla és a 0,79 m de terra. */
function ombraSeu(scene: THREE.Object3D, esquena: boolean): THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicNodeMaterial> {
  if (!laminaSeu) { laminaSeu = new THREE.TextureLoader().load('trastos/silueta-seu.webp'); laminaSeu.generateMipmaps = false; laminaSeu.minFilter = THREE.LinearFilter; }
  const on = uniform(new THREE.Vector3(0, 1, 0)), l = vec2(uv().x.clamp(0.006, 0.994), uv().y.clamp(0.005, 0.995)), mat = new THREE.MeshBasicNodeMaterial({ color: '#000000', transparent: true, opacity: 0.72, depthWrite: false, side: THREE.DoubleSide });
  const casella = (i: any): any => texture(laminaSeu!, vec2(i.mod(8).add(l.x).div(8), float(7).sub(i.div(8).floor()).add(l.y).div(8))).r; mat.opacityNode = mix(casella(on.x), casella(on.y), on.z).mul(smoothstep(0, 0.05, uv().x)).mul(smoothstep(1, 0.95, uv().x)).mul(materialOpacity) as any;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(1.28, 1.664), mat), b = esquena ? 32 : 0; m.renderOrder = 4; scene.add(m);
  // cada fase: la primera casella, quantes en té, quants segons dura cada una i si torna a començar
  const FASES = [[0, 16, 0.3], [16, 8, 0.42], [24, 8, 0.26]]; let f = 0, i = 0, voltes = 2, t0 = 0;
  m.onBeforeRender = () => {
    const t = tempsJoc() / 1000, dt = Math.min(0.1, t - t0); t0 = t; if (dt <= 0) return; i += dt / FASES[f][2]; if (i >= FASES[f][1]) { i -= FASES[f][1]; if (f || --voltes <= 0) { f = f ? 0 : Math.random() < 0.55 ? 1 : 2; voltes = 1 + Math.floor(Math.random() * 3); i = 0; } }
    const [c0, n] = FASES[f], k = Math.floor(i); on.value.set(b + c0 + k, b + (k + 1 < n ? c0 + k + 1 : f ? 0 : c0), i - k);
  };
  return m;
}
/** (1839) El fum d'un plat de sopa: dos fils prims que pugen tort, es desfan i no es repeteixen a la vista. Un pla que sempre mira la càmera. */
function fum(scene: THREE.Object3D, p: THREE.Vector3, llavor: number): THREE.Mesh {
  const m = new THREE.MeshBasicNodeMaterial({ color: 0xfff1dc, transparent: true, depthWrite: false }), x: any = uv().x.sub(0.5), y: any = uv().y, t: any = time.mul(0.16).add(llavor * 7.3);
  const fil = (k: number, de: number): any => {      // cada fil serpenteja més com més amunt, i s'eixampla
    const cx: any = mx_noise_float(vec2(y.mul(1.7).sub(t.mul(1.5)), t.mul(0.5).add(k))).mul(y.mul(0.42).add(0.03)).add(mx_noise_float(vec2(y.mul(5).sub(t.mul(3.2)), k + 3)).mul(y).mul(0.1)).add(de), w: any = y.mul(0.1).add(0.022);
    return smoothstep(w, w.mul(0.1), abs(x.sub(cx))).mul(mx_noise_float(vec2(y.mul(3.2).sub(t.mul(3.6)), k + 9)).mul(0.55).add(0.55).clamp(0, 1));
  };
  const ve: any = mx_noise_float(vec2(t.mul(0.9), 2)).mul(0.4).add(0.75);      // ara n'hi ha més, ara menys
  m.opacityNode = fil(1, -0.05).add(fil(5, 0.06).mul(0.8)).mul(smoothstep(0, 0.07, y)).mul(smoothstep(1, 0.25, y)).mul(smoothstep(0.5, 0.36, abs(x))).mul(ve).mul(0.3) as any;
  const o = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.62).translate(0, 0.31, 0), m); o.position.copy(p); o.renderOrder = 1; scene.add(o);
  o.onBeforeRender = (_r, _s, cam) => { o.rotation.y = Math.atan2(cam.position.x - p.x, cam.position.z - p.z); }; return o;
}
/** L'ombra d'algú dret o que passa: la silueta d'una persona de debò (models/silueta.py), que camina quan es mou i mira al voltant quan no (1706). */
function ombraDreta(scene: THREE.Object3D): THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicNodeMaterial> {
  const on = uniform(new THREE.Vector4(0, 0, 0, 1)), mat = new THREE.MeshBasicNodeMaterial({ color: '#000000', transparent: true, opacity: 0.72, depthWrite: false, side: THREE.DoubleSide }), l = vec2(uv().x.sub(0.5).mul(on.w).add(0.5).clamp(0.01, 0.99), uv().y.clamp(0.005, 0.995));
  const casella = (i: any): any => texture(silueta(), vec2(i.mod(8).add(l.x).div(8), float(3).sub(i.div(8).floor()).add(l.y).div(4))).r; mat.opacityNode = mix(casella(on.x), casella(on.y), on.z).mul(materialOpacity) as any;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 2).translate(0, 0.01, 0), mat), abans = new THREE.Vector3(1e9), ara = new THREE.Vector3(), q = new THREE.Vector3(); let t0 = 0, pas = 0, quieta = 0, anant = 0; m.renderOrder = 4; scene.add(m);
  m.onBeforeRender = () => {
    const t = tempsJoc() / 1000, dt = Math.min(0.1, t - t0); t0 = t; if (dt <= 0) return; m.getWorldPosition(ara); const d = q.copy(ara).sub(abans), v = d.length(); abans.copy(ara);
    if (v > 1e-4 && v < 0.5) { anant = 0.25; pas += (v / (1.45 * m.scale.y)) * 16; const costat = d.applyQuaternion(m.quaternion.clone().invert()).x; if (Math.abs(costat) > 1e-4) on.value.w = Math.sign(costat); } else anant -= dt;
    quieta += dt * 1.6; const i = anant > 0 ? pas : quieta, b = anant > 0 ? 16 : 0; on.value.x = b + (Math.floor(i) % 16); on.value.y = b + (Math.floor(i + 1) % 16); on.value.z = i % 1;
  };
  return m;
}

/** (1831) Quant s'inclina enrere el quadrant de la fletxa de les bombes, des de dret. */
const INCLINA = 0.87;
/** Una peça que canvia de color o de lloc, sense fer nosa. */
export function peca(scene: THREE.Object3D, geo: THREE.BufferGeometry, color: string, p: THREE.Vector3): THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardNodeMaterial> {
  const m = new THREE.Mesh(geo, new THREE.MeshStandardNodeMaterial({ color: new THREE.Color(color), roughness: 0.7 })); m.position.copy(p); m.castShadow = m.receiveShadow = true; scene.add(m); return m;
}
const roda = (scene: THREE.Object3D, p: THREE.Vector3, ry = 0) => { const g = new THREE.TorusGeometry(0.24, 0.035, 8, 24), m = peca(scene, g, TOCA, p); for (const a of [0, Math.PI / 2]) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.04, 0.04), m.material); b.rotation.z = a; m.add(b); } m.rotation.order = 'YXZ'; m.rotation.y = ry; return m; };
/** Un vidre glaçat i brut: el gra del vidre, regalims i la brutícia que s'acumula a baix i als cantells (era un pla blanc i llis; 1698). */
const vidre = (scene: THREE.Object3D, w: number, h: number, p: THREE.Vector3, ry: number, opacity: number, llum = 0) => {
  const mat = new THREE.MeshStandardNodeMaterial({ emissive: 0xffe2b0, emissiveIntensity: llum, transparent: true, side: THREE.DoubleSide, depthWrite: false }), q = positionLocal.xy;
  const gra = mx_noise_float(q.mul(38)).mul(0.5).add(0.5), nuvol = mx_noise_float(q.mul(1.3)).mul(0.5).add(0.5), rega = smoothstep(0.5, 0.85, mx_noise_float(q.mul(vec2(7, 0.35))).mul(0.5).add(0.5)), baix = smoothstep(0.45, 0, q.y.add(h / 2)), brut = clamp(baix.mul(0.6).add(rega.mul(0.35)).add(nuvol.mul(0.25)), 0, 1);
  mat.colorNode = mix(vec3(0.40, 0.44, 0.43), vec3(0.20, 0.18, 0.14), brut).mul(gra.mul(0.25).add(0.85)); mat.roughnessNode = gra.mul(0.3).add(0.3); mat.opacityNode = clamp(float(opacity).mul(brut.mul(0.5).add(gra.mul(0.18)).add(0.72)), 0, 1);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat); m.position.copy(p); m.rotation.y = ry; m.renderOrder = 2; scene.add(m); return m;
};
const cil = (r: number, l: number, eix: 'x' | 'y' | 'z') => { const g = new THREE.CylinderGeometry(r, r, l, 18); if (eix === 'x') g.rotateZ(Math.PI / 2); if (eix === 'z') g.rotateX(Math.PI / 2); return g; };

export type Sales = ReturnType<typeof feSales>;
export function feSales(scene: THREE.Scene, b: Caixes) {
  /** Una caixa pels seus límits. */
  const cx = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, c: string, solid = true) => { if (x1 > x0 && y1 > y0 && z1 > z0) b.posa((x0 + x1) / 2, y0, (z0 + z1) / 2, x1 - x0, y1 - y0, z1 - z0, c, { solid }); };
  const solta = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, c: string): Solta => b.solta((x0 + x1) / 2, y0, (z0 + z1) / 2, x1 - x0, y1 - y0, z1 - z0, c);
  const G = 0.3;
  /** Una paret que talla x (o z), amb un forat fins a `h` si cal. */
  /** Sota cada porta, un llindar invisible que passa el gruix de la paret: sense, hi quedava una ranura on la càpsula s'encallava (1475). */
  const llindar = (x0: number, x1: number, y: number, z0: number, z1: number) => { b.solta((x0 + x1) / 2, y - 0.2, (z0 + z1) / 2, x1 - x0, 0.2, z1 - z0, TERRA).mesh.visible = false; };
  /** (1828) `sol`: el terra que passa per sota, allà on cap de les dues sales no hi arriba (era una rasa de 30 cm). I els passadissos s'acaben a la paret de la sala,
   *  no a l'altra cara: dues cares al mateix pla fan pampallugues. */
  const pX = (x: number, y0: number, y1: number, z0: number, z1: number, f?: [number, number, number], sol = false) => { if (!f) return cx(x, x + G, y0, y1, z0, z1, MUR); if (sol) terra(x, x + G, y0, f[0], f[1]); llindar(x - 0.25, x + G + 0.25, y0, f[0], f[1]); cx(x, x + G, y0, y1, z0, f[0], MUR); cx(x, x + G, y0, y1, f[1], z1, MUR); cx(x, x + G, y0 + f[2], y1, f[0], f[1], MUR); };
  const pZ = (z: number, y0: number, y1: number, x0: number, x1: number, f?: [number, number, number]) => { if (!f) return cx(x0, x1, y0, y1, z, z + G, MUR); llindar(f[0], f[1], y0, z - 0.25, z + G + 0.25); cx(x0, f[0], y0, y1, z, z + G, MUR); cx(f[1], x1, y0, y1, z, z + G, MUR); cx(f[0], f[1], y0 + f[2], y1, z, z + G, MUR); };
  const terra = (x0: number, x1: number, y: number, z0 = 0, z1 = FONS) => cx(x0, x1, y - G, y, z0, z1, TERRA);
  const sostre = (x0: number, x1: number, y: number, z0 = 0, z1 = FONS) => cx(x0, x1, y, y + G, z0, z1, SOSTRE);
  /** Un pas entre dues sales. */
  const pas = (x0: number, x1: number, y: number, z0: number, z1: number, h = 2.4) => { terra(x0, x1, y, z0, z1); sostre(x0, x1, y + h, z0, z1); pZ(z0 - G, y, y + h, x0, x1); pZ(z1, y, y + h, x0, x1); };
  // (1575) el graó de dalt, sòlid: l'escala la deixa a sobre (Bruna.pasGraons, a 0,1 m del cim) i, si no, quedava amb el centre al buit, a la vora del replà,
  // i no en sortia
  const graons = (g: Graons, z0: number, z1: number) => { for (let i = 0; i < g.n; i++) cx(g.peu.x - (i + 1) * g.fons, g.peu.x - i * g.fons, g.peu.y + i * g.alt - 0.16, g.peu.y + (i + 1) * g.alt, z0, z1, FERRO, i === g.n - 1); };
  /** Una barana recta: dos tubs, i un cos que no deixa passar. */
  const baranes: THREE.Object3D[] = [];      // (1759) només amb les caixes grises: les de debò són a models/sales.py (BARANES, els mateixos punts)
  const barana = (a: THREE.Vector3, c: THREE.Vector3) => {
    const l = a.distanceTo(c), q = new THREE.Quaternion().setFromUnitVectors(V(1, 0, 0), c.clone().sub(a).normalize());
    for (const h of [0.5, 0.95]) { const m = peca(scene, cil(0.022, l, 'x'), '#3c4248', a.clone().lerp(c, 0.5).setY((a.y + c.y) / 2 + h)); m.quaternion.copy(q); baranes.push(m); }
    const n = Math.max(1, Math.round(l / 1.2)); for (let i = 0; i <= n; i++) { const o = a.clone().lerp(c, i / n), sota = a.y === c.y ? 0 : 0.2;      // (1741) a les escales, el muntant travessa el graó fins a la zanca: acabava a l'aire; al pla, una platina
      baranes.push(peca(scene, cil(0.018, 0.95 + sota, 'y'), '#3c4248', o.clone().add(V(0, (0.95 - sota) / 2, 0)))); if (!sota) baranes.push(peca(scene, cil(0.045, 0.014, 'y'), '#3c4248', o.add(V(0, 0.007, 0)))); }
    if (a.y === c.y) b.solta((a.x + c.x) / 2, a.y, (a.z + c.z) / 2, Math.abs(a.x - c.x) + 0.06, 1, Math.abs(a.z - c.z) + 0.06, FERRO).mesh.visible = false;
  };

  // ---- 1 · La resclosa: la porta de fora (cap al llac) és a la paret del fons ----
  terra(0.5, 10, 7); cx(2.8, 8.2, 6.7, 7, -6, 0, '#5c5546'); sostre(1, 10, 11.1); pX(0.7, 7, 11.1, 0, FONS); pX(10, 7, 11.1, 0, FONS, [3.3, 4.9, 2.3], true); pZ(-G, 7, 11.1, 1, 10, [2.8, 8.2, 3.6]); pZ(FONS, 7, 11.1, 1, 10);
  for (const [x0, x1] of [[2.3, 2.8], [8.2, 8.7]]) solta(x0, x1, 6.6, 11, -1.4, 0, MUR).mesh.visible = false;      // (1696) ni als costats de la porta, on es queia al buit
  const invisible = solta(2.8, 8.2, 7, 11, -1.4, -1.2, MUR); invisible.mesh.visible = false;                     // enfora no s'hi torna
  // per la porta de fora, la galeria que hi havia sota l'aigua: mullada, amb la marca de l'aigua i els llims a sota, i el llac buit al fons (1378)
  { const g = new THREE.Group(); scene.add(g);
    const mur = new THREE.MeshStandardNodeMaterial({ roughness: 0.85 });
    // (1483) a dalt de la ratlla, el formigó era gairebé blanc i llis: més fosc, amb regalims que baixen i els junts de l'encofrat cada 1,2 m
    const pw = positionWorld, regalims = mx_noise_float(pw.mul(vec3(3.5, 0.25, 3.5))).mul(0.5).add(0.5), junt = smoothstep(0.03, 0.0, pw.z.div(1.2).fract().sub(0.5).abs().sub(0.47));
    const dalt = mix(vec3(0.15, 0.145, 0.13), vec3(0.22, 0.215, 0.195), mx_noise_float(pw.mul(1.4)).mul(0.5).add(0.5)).mul(mix(float(1), float(0.72), smoothstep(0.55, 0.8, regalims))).mul(float(1).sub(junt.mul(0.35)));
    mur.colorNode = mix(mix(vec3(0.07, 0.085, 0.055), vec3(0.13, 0.13, 0.09), mx_noise_float(pw.mul(vec3(2.2, 5, 2.2))).mul(0.5).add(0.5)), dalt, smoothstep(0, 0.06, pw.y.sub(9.35).add(mx_noise_float(pw.mul(vec3(0.8, 0, 0.8))).mul(0.12))));
    // el terra: llot (clar on s'ha assecat, fosc i brillant on encara hi ha bassal), sense els tres bassals rodons d'abans
    const terraM = new THREE.MeshStandardNodeMaterial({ metalness: 0 }), bassal = smoothstep(0.25, 0.4, mx_noise_float(pw.mul(vec3(0.45, 0, 0.3))).add(mx_noise_float(pw.mul(2.1)).mul(0.25)));
    terraM.colorNode = mix(mix(vec3(0.075, 0.07, 0.055), vec3(0.12, 0.11, 0.085), mx_noise_float(pw.mul(3.3)).mul(0.5).add(0.5)), vec3(0.03, 0.035, 0.03), bassal);
    terraM.roughnessNode = mix(float(0.85), float(0.08), bassal);
    const caixa = (w: number, h: number, d: number, x: number, y: number, z: number, m: THREE.Material) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); o.receiveShadow = true; g.add(o); return o; };
    caixa(6.4, 0.2, 14, 5.5, 6.915, -7.02, terraM);      // (1,5 cm per sobre del llindar: a la mateixa alçada, pampalluguejaven, 1669)
    caixa(0.3, 4.4, 14, 2.25, 9.1, -7.02, mur); caixa(0.3, 4.4, 14, 8.75, 9.1, -7.02, mur); caixa(6.8, 0.3, 14, 5.5, 11.45, -7.02, mur);      // (darrere del pla de la sala: al mateix, pampalluguejaven)
    vesteix('metall', [-3, -7, -11].map((z) => { const o = new THREE.Group(); o.position.set(5.5, 11.27, z); o.rotation.y = Math.PI / 2; g.add(o); return { nom: 'barraLlum', pare: o, grisos: [] }; }), 'trastos');      // els llums de la galeria
    // (1483) la boca, cap al llac buit: el cel clar, la riba de l'altra banda, el fang del llac i un bri d'aigua que hi queda (abans, un pla gris), i la
    // claror de fora que entra per la galeria
    // (1697: ara és una captura de la vall mateixa, feta des de la porta)
    const tex = typeof window !== 'undefined' ? new THREE.TextureLoader().load('sales/vista-llac.webp') : new THREE.Texture(); tex.colorSpace = THREE.SRGBColorSpace;
    const fons = new THREE.Mesh(new THREE.PlaneGeometry(6.4, 4.4), new THREE.MeshBasicNodeMaterial({ map: tex })); fons.position.set(5.5, 9.1, -13.9); g.add(fons);
    const clar = new THREE.PointLight(0xdfe6e6, 22, 16, 1.4); clar.position.set(5.5, 10.2, -12.6); g.add(clar);
 }
  // (1483) la porta de dins gira sobre la frontissa (a z = 5) cap a la sala de bombes: corrent, passava pel davant del penjador
  const portaFora = solta(2.7, 8.3, 7, 10.7, 0.02, 0.16, '#a4553f'), portaDins = b.solta(10.09, 7, 4.1, 0.14, 2.35, 1.8, '#a4553f', { pivot: [0, 1.175, 0.9] });
  // (1827) seca: el llac és més d'un metre per sota del replà. Queda el terra moll i dos bassals, on fa clot; a la galeria, els del llot
  const mollM = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false });      // (sense llum: enfosqueix i prou; amb llum, els focus el tornaven gris)
  { const pw = positionWorld, n = mx_noise_float(pw.mul(vec3(0.7, 0, 0.7))).mul(0.5).add(0.5).add(mx_noise_float(pw.mul(3)).mul(0.12)).add(smoothstep(2.6, 0, pw.z).mul(0.28));      // (més, a prop de la porta de fora)
    mollM.colorNode = vec3(0.01, 0.012, 0.01); mollM.opacityNode = smoothstep(0.44, 0.62, n).mul(mix(float(0.36), float(0.6), smoothstep(0.7, 0.95, n))); }
  const terraMoll = new THREE.Mesh(new THREE.PlaneGeometry(9, FONS).rotateX(-Math.PI / 2), mollM); terraMoll.position.set(5.5, 7.03, FONS / 2); terraMoll.renderOrder = 1; scene.add(terraMoll);
  /** (1830) La gota que cau del marc de la porta de fora al bassal gros: quants segons fa que hi ha tocat. */
  const gotaT = uniform(99), gota = peca(scene, new THREE.SphereGeometry(0.011, 8, 6).scale(1, 2.2, 1), '#9fb4b4', V(GOTA.x, 10.6, GOTA.z)); gota.visible = false; gota.castShadow = false;
  { const pw = positionWorld, vora = mx_noise_float(pw.mul(vec3(1.9, 0, 1.9))).mul(0.34).add(mx_noise_float(pw.mul(vec3(6, 0, 6))).mul(0.07));
    const taca = (x: number, z: number, a: number, c: number) => smoothstep(1.03, 0.97, vec2(pw.x.sub(x).div(a), pw.z.sub(z).div(c)).length().add(vora));
    const m = aiguaDins({ x0: 1, x1: 10, z0: 0, z1: FONS, fons: 6.985, sostre: 11.1, llums: [[3.4, 3.1, 1.2, 0.22], [7.6, 3.1, 1.2, 0.22]], calma: 0.05, claror: 0.42, obert: ['x0', 'x1', 'z0', 'z1'], gota: { x: GOTA.x, z: GOTA.z, t: gotaT } });
    m.transparent = true; m.depthWrite = false; m.opacityNode = taca(GOTA.x + 0.15, GOTA.z + 0.35, 1.25, 0.8).max(taca(7.1, 4.55, 0.85, 0.6)).mul(0.86);
    const bassals = new THREE.Mesh(new THREE.PlaneGeometry(9, FONS).rotateX(-Math.PI / 2), m); bassals.position.set(5.5, 7.036, FONS / 2); bassals.renderOrder = 2; scene.add(bassals); }
  // la roda del desguàs: un cos que no deixa que l'Iri s'hi fiqui a dins quan la fa girar
  b.solta(1.25, 7, 2.5, 0.5, 1.4, 0.7, FERRO).mesh.visible = false;
  solta(9.72, 10, 7, 8.7, 0.4, 2.9, FUSTA).mesh.visible = false;      // (1696) els abrics del penjador
  cx(9.86, 9.98, 8.75, 8.85, 0.4, 2.9, FUSTA, false);
  for (let i = 0; i < 5; i++) { const z = 0.65 + i * 0.5; placa(scene, String(i + 1), V(9.84, 8.95, z), 0.16, 0.16, { ry: -Math.PI / 2, px: 380 }); peca(scene, cil(0.015, 0.12, 'x'), '#3c4248', V(9.82, 8.72, z)); if (i !== 1 && i !== 4) peca(scene, new THREE.BoxGeometry(0.16, 1.05, 0.4), '#3a4a63', V(9.82, 8.15, z)); }
  const rodaA = roda(scene, V(1.2, 8.1, 2.5), Math.PI / 2); cx(1, 1.12, 7, 8.1, 2.4, 2.6, FERRO, false);
  const palancaB = new Palanca(scene, V(8.9, 8.1, 6.0), Math.PI); cx(8.6, 9.2, 7.7, 8.7, 6.0, FONS, FERRO, false);
  pas(10.3, 11.7, 7, 3.3, 4.9);

  // ---- 2 · Les bombes: dos pisos i una passera ----
  terra(12, 33, 2); sostre(12, 33, 10.6); pX(11.7, 2, 10.6, 0, FONS, [3.3, 4.9, 99]); cx(11.7, 12, 2, 7, 3.3, 4.9, MUR); cx(11.7, 12, 9.4, 10.6, 3.3, 4.9, MUR); pX(33, 2, 10.6, 0, FONS, [2.4, 4.4, 2.4], true); pZ(-G, 2, 10.6, 12, 33); pZ(FONS, 2, 10.6, 12, 33);
  cx(12, 15.5, 6.8, 7, 0, FONS, FERRO);
  barana(V(15.45, 7, 0), V(15.45, 7, 4.1)); barana(V(15.45, 7, 5.7), V(15.45, 7, FONS)); graons(ESCALES[0], 4.2, 5.6); barana(V(21.5, 2.1, 4.2), V(15.5, 7, 4.2)); barana(V(21.5, 2.1, 5.6), V(15.5, 7, 5.6));
  { const s = solta(15.5, 20, 2, 5, 4.1, 5.7, MUR); s.mesh.visible = false; }                                   // sota l'escala no s'hi passa
  solta(15.6, 16.6, 2, 4, 0, 1.75, MUR).mesh.visible = false;                                                     // ni al racó de darrere del dipòsit, que cap càmera no veu (1621)
  for (const [x0, x1, z0, z1] of [[28.25, 30.35, 5.35, FONS], [31.35, 32.7, 4.6, 5.95]]) solta(x0, x1, 2, 2.95, z0, z1, MUR).mesh.visible = false;      // el banc de treball i els bidons (models/sales.py): l'Iri no s'hi fica (1552)
  for (const x of [17.5, 28.5]) { peca(scene, cil(1.15, 6.4, 'y'), '#6f9aa6', V(x, 5.2, 1.0)); cx(x - 1, x + 1, 2, 4, 0, 2, MUR); }
  cx(21.2, 24.6, 2, 2.5, 0.6, 3.1, FERRO); cx(21.6, 24.2, 2.5, 4.6, 0.9, 2.8, '#7c8a78'); peca(scene, cil(0.8, 0.5, 'z'), FERRO, V(22.9, 3.6, 2.95));
  const volant = roda(scene, V(22.9, 3.6, 3.25)); volant.scale.setScalar(2.4);
  const tub = (x0: number, x1: number) => peca(scene, cil(0.2, x1 - x0, 'x'), FERRO, V((x0 + x1) / 2, 3, 2));
  const tubs = { entra: tub(17.5, 19.5), bomba: tub(19.5, 21.7), surt: tub(24.1, 26.3), pes: tub(26.3, 31.9), puja: peca(scene, cil(0.2, 7.6, 'y'), FERRO, V(31.9, 6.8, 2)), fora: peca(scene, cil(0.2, 2, 'z'), FERRO, V(26.3, 3, 1)) };
  cx(17.5, 19.6, 2, 3.2, 1.8, 2.2, MUR); cx(24.4, 31.9, 2, 2.8, 1.85, 2.15, MUR);
  // (1696) les brides i les canonades que es travessaven, el volant i l'indicador del dipòsit
  for (const [x0, x1, h, z0, z1] of [[19.6, 21.25, 1.2, 1.7, 2.3], [26, 26.6, 1.3, 0, 1.85], [20.15, 20.65, 1.6, 0, 0.5], [22.2, 23.6, 2.4, 3, 3.3], [32.15, 32.55, 2.2, 0.2, 0.7]]) solta(x0, x1, 2, 2 + h, z0, z1, FERRO).mesh.visible = false;
  const rodaE = roda(scene, V(19.5, 3.35, 2.3)), palancaP = new Palanca(scene, V(30.3, 3.05, 2.45));
  cx(30.1, 30.5, 2, 3.2, 2.2, 2.45, FERRO);
  // (1831) la vàlvula de tres vies: la roda, cap a l'Iri, i la fletxa sobre un quadrant inclinat, que diu per quin tub surt (la caixa i el quadrant, a models/sales.py)
  const rodaF = roda(scene, V(26.3, 3.46, 2.38)); rodaF.scale.setScalar(0.92);
  const quadrant = new THREE.Group(), fletxa = new THREE.Group(); quadrant.position.set(26.3, 3.74, 1.98); quadrant.rotation.x = -INCLINA; scene.add(quadrant); quadrant.add(fletxa); fletxa.position.z = 0.02;
  { const m = new THREE.MeshStandardNodeMaterial({ color: new THREE.Color('#c9a43a') }), a = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.05, 0.012), m), p = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.12, 4).rotateZ(-Math.PI / 2).scale(1, 1, 0.1), m); a.position.x = -0.03; p.position.x = 0.12; fletxa.add(a, p); }
  placa(scene, T.retols.entrada, V(19.5, 3.95, 2.15), 0.9, 0.24); placa(scene, T.retols.aFora, V(24.85, 3.62, 0.02), 0.8, 0.24); placa(scene, T.retols.alPes, V(27.5, 3.33, 2.2), 1.5, 0.24); placa(scene, T.retols.bomba, V(30.3, 4.05, 2.3), 0.8, 0.24);
  cx(32.2, 32.5, 2, 4.2, 0.3, 0.6, '#23211e', false); const nivell = peca(scene, new THREE.BoxGeometry(0.2, 1, 0.06), '#4fb0c8', V(32.0, 3, 1)); nivell.position.set(32.35, 2.1, 0.64); placa(scene, T.retols.diposit, V(32.35, 4.35, 0.6), 0.6, 0.2);
  pas(33.3, 34.7, 2, 2.4, 4.4);

  // ---- El muntacàrregues: la gàbia, el cable i el dipòsit ----
  terra(34.7, 39.3, 1.2, 0.4, 5.6); sostre(34.7, 39.3, 18.6, 0.4, 5.6); pZ(0.3, 1.2, 18.6, 34.7, 39.3); pZ(5.4, 1.2, 18.6, 34.7, 39.3);
  const forats = (x: number, ys: number[], z0: number, z1: number) => { cx(x, x + G, 1.2, 18.6, 0.5, z0, MUR); cx(x, x + G, 1.2, 18.6, z1, 5.5, MUR); let y = 1.2; for (const f of [...ys, 18.6]) { cx(x, x + G, y, f, z0, z1, MUR); y = f + 2.4; } };
  forats(34.7, [2, 12], 2.4, 4.4); forats(39, [7], 3.5, 5.2); cx(37.6, 39, 6.8, 7, 3.4, 5.4, FERRO); barana(V(37.65, 7, 3.45), V(39, 7, 3.45));
  const gabia = new THREE.Group(); scene.add(gabia);
  { const f = new THREE.MeshStandardNodeMaterial({ color: new THREE.Color('#7b8087'), roughness: 0.6 }), t = (w: number, h: number, d: number, x: number, y: number, z: number) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), f); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; gabia.add(m); };
    t(2.4, 0.12, 4.3, 36.35, -0.06, 3.1); for (const x of [35.18, 37.52]) for (const z of [1, 5.2]) t(0.07, 2.7, 0.07, x, 1.35, z); for (const z of [1, 5.2]) t(2.4, 0.07, 0.07, 36.35, 2.7, z); for (const x of [35.18, 37.52]) t(0.07, 0.07, 4.2, x, 2.7, 3.1);
    for (const y of [0.5, 1]) for (const [z, d] of [[1.65, 1.25], [4.88, 0.65]]) t(0.04, 0.04, d, 35.18, y, z);      // (1834) la banda de l'esquerra, a cada costat de la reixa
    for (const y of [0.5, 1]) { t(2.4, 0.04, 0.04, 36.35, y, 1); t(2.4, 0.04, 0.04, 36.35, y, 5.2); t(0.04, 0.04, 2.4, 37.52, y, 2.2); } }
  const fre = new Palanca(gabia, V(37.49, 1.05, 1.7), -Math.PI / 2), cadena = peca(gabia, cil(0.02, 1.2, 'y'), TOCA, V(36.2, 1.9, 1.1)), bola = peca(gabia, new THREE.SphereGeometry(0.07), TOCA, V(36.2, 1.3, 1.1));
  vesteix('petites', [{ nom: 'tirador', pare: cadena, grisos: [cadena, bola] }], 'petites');      // (models/petites.py, 1634)
  placa(gabia, T.retols.fre, V(37.46, 1.7, 1.7), 0.4, 0.18, { ry: -Math.PI / 2 });
  // (1553) el que penja del sostre de la gàbia: el travesser d'una banda a l'altra i la politja de ganxo (galtes, gola i cargols), que tapa el dau del model
  vesteix('metall', [{ nom: 'travesser', pare: gabia, pos: V(36.35, 2.71, 2.1), grisos: [] }], 'trastos');      // (models/trastos.py, 1697)
  // (1553) el pou del contrapès, amb la seva reixa: el dipòsit corre darrere, i no pel costat de la gàbia
  { const g = new THREE.Group(); g.position.set(37.6, 0, 2.05); g.rotation.y = Math.PI / 2; scene.add(g); vesteix('metall', Array.from({ length: 15 }, (_, k) => ({ nom: 'reixaPou', pare: g, pos: V(0, 1.2 * k + 1.2 - (k === 14 ? 0.6 : 0), 0), grisos: [] })), 'trastos'); }
  const dip = new THREE.Group(); scene.add(dip); { const m = new THREE.MeshStandardNodeMaterial({ color: new THREE.Color('#56707a'), transparent: true, opacity: 0.42, depthWrite: false }), c = new THREE.Mesh(new THREE.BoxGeometry(1.2, 2, 1.9), m); c.position.set(38.3, 1, 2.1); dip.add(c); for (const y of [0, 2]) { const a = new THREE.Mesh(new THREE.BoxGeometry(1.28, 0.08, 1.98), new THREE.MeshStandardNodeMaterial({ color: 0x3c4248 })); a.position.set(38.3, y, 2.1); dip.add(a); } }
  const dipAigua = peca(dip, new THREE.BoxGeometry(1.1, 1, 1.8), '#3d8ba0', V(38.3, 0, 2.1));
  const cables = [peca(scene, cil(0.025, 1, 'y'), '#2a2d30', V(36.35, 0, 2.1)), peca(scene, cil(0.025, 1, 'y'), '#2a2d30', V(38.3, 0, 2.1))], politja = peca(scene, new THREE.TorusGeometry(0.95, 0.07, 8, 40), FERRO, V(37.32, 17.2, 2.1));
  const terraGabia = b.solta(36.35, 0, 3.1, 2.6, 0.2, 4.5, FERRO); terraGabia.mesh.visible = false;
  const limits = [solta(35.1, 35.2, 1, 19, 0.6, 2.4, MUR), solta(35.1, 35.2, 1, 19, 4.4, 5.4, MUR), solta(37.5, 37.6, 1, 19, 0.6, 3.5, MUR), solta(35.1, 37.6, 1, 19, 0.85, 1.06, MUR)]; for (const l of limits) l.mesh.visible = false;
  const reixa = (x: number, y: number, z0: number, z1: number, lluny: number) => { const s = solta(x, x + 0.06, y, y + 2.4, z0, z1, FERRO); s.mesh.visible = false; const g = new THREE.Group(); g.position.set(x + 0.03, y, (z0 + z1) / 2); g.rotation.y = Math.PI / 2; scene.add(g); vesteix('metall', [{ nom: z1 - z0 > 1.9 ? 'reixaPorta' : 'reixaPortaP', pare: g, grisos: [] }], 'trastos'); return { porta: new Corredissa(g, lluny), cos: s }; };
  const reixes = [reixa(34.85, 2, 2.4, 4.4, -2.05), reixa(37.62, 7, 3.5, 5.2, 1.75), reixa(34.85, 12, 2.4, 4.4, -2.05)];
  // les de la gàbia: l'esquerra (pisos de baix i de dalt) i la dreta (el del túnel); el cos, de dalt a baix del pou, com els altres límits
  const portes = [{ porta: new Tisora(gabia, 35.18, 2.35, 4.45), cos: solta(35.1, 35.2, 1, 19, 2.4, 4.4, MUR) }, { porta: new Tisora(gabia, 37.5, 3.47, 5.1), cos: solta(37.5, 37.6, 1, 19, 3.5, 5.4, MUR) }]; for (const p of portes) p.cos.mesh.visible = false;
  pas(33.3, 34.7, 12, 2.4, 4.4);

  // ---- 3 · Els comptadors, i l'armari per amagar-s'hi ----
  terra(20, 33, 12); sostre(20, 33, 15.4); pX(33, 12, 15.4, 0, FONS, [2.4, 4.4, 2.4], true); pX(19.7, 12, 15.4, 0, FONS, [4.1, 5.7, 2.3], true); pZ(-G, 12, 15.4, 20, 33); pZ(FONS, 12, 15.4, 20, 33);
  cx(21, 32.4, 12, 12.5, 0, 0.55, FERRO); cx(21, 32.4, 12.5, 15, 0, 0.25, '#55524c');
  for (const [x0, x1, h, z0, z1] of [[22, 23, 1.2, 2.2, 3.02], [22.3, 22.7, 0.5, 3.2, 3.6], [31.95, 32.5, 0.5, 5.25, 5.9]]) solta(x0, x1, 12, 12 + h, z0, z1, FUSTA).mesh.visible = false;      // (1696) l'escriptori, el tamboret i la paperera (models/sales.py)
  const agulles: { m: THREE.Mesh; v: number }[] = [];
  // (1594) comptadors de debò (comptadors.ts), i les agulles més lentes (l'AQUA anava a 4 rad/s)
  const rellotge = (x: number, y: number, r: number, nom: string, v: number) => { agulles.push({ m: comptador(scene, x, y, r), v: v * 0.28 }); placa(scene, nom, V(x, y - r * 1.13 - 0.12, 0.28), Math.max(0.7, r * 1.8), 0.17, { px: nom.length > 10 ? 52 : 80 }); return agulles.length - 1; };
  const iA = rellotge(24, 13.75, 0.3, T.retols.pouLessa, 1), iB = rellotge(26.5, 13.75, 0.3, T.retols.pouCanRos, 0.7), iC = rellotge(29.6, 14.05, 0.62, T.retols.aqua, 4);
  rellotge(22, 14.1, 0.5, T.retols.ferrum, 2.5); rellotge(31.6, 14.1, 0.4, T.retols.terra2, 2); for (let i = 0; i < 5; i++) rellotge([23.1, 25.2, 25.2, 27.8, 27.8][i], [14.6, 14.6, 13.4, 14.6, 13.4][i], 0.2, `${T.retols.pou} ${[11, 12, 14, 15, 16][i]}`, 0.4 + i * 0.2);
  // les palanques giren des de l'eix, a la base (abans, pel mig)
  const bancs = [24, 26.5, 29.6].map((x) => palancaBanc(scene, x, 12.5, 0.5, TOCA)), palanques = bancs.map((p) => p.pal), basesPalanca = bancs.map((p) => p.base);
  placa(scene, T.retols.avis, V(32.97, 14.3, 5.36), 1.5, 0.54, { ry: -Math.PI / 2 });      // (a la paret que mira la càmera; a la del costat quedava de biaix i no es llegia, 1670)
  // (1578) el preu del litre, a la paret del fons: puja quan s'atura un pou. I a sota, la regla de la casa
  const preu = marcador(scene, T.retols.preu, V(32.97, 14.0, 1.25), -Math.PI / 2);
  placa(scene, T.retols.val, V(32.97, 13.24, 1.25), 1.3, 0.36, { ry: -Math.PI / 2 });
  cx(28, 30.9, 12, 13.8, 4.35, 4.95, '#66707a'); cx(28, 28.55, 12, 13.8, 4.95, FONS, '#66707a');      // (1836) en L: el racó no es veu ni des del menjador ni des de la porta de la gàbia
  const timbre = peca(scene, new THREE.SphereGeometry(0.13), '#6b2a1e', V(20.1, 14.75, 4.9));
  const portaMenjador = solta(19.75, 19.9, 12, 14.35, 4.05, 5.75, '#a4553f'), ull = vidre(scene, 0.9, 0.8, V(20.02, 13.65, 4.9), Math.PI / 2, 0.95, 0.9), ombraPorta = ombra(scene, false); ombraPorta.position.set(20.04, 13.5, 4.9); ombraPorta.rotation.y = Math.PI / 2; ombraPorta.scale.set(0.5, 0.42, 1);
  const passen = [ombra(scene, false), ombra(scene, false)]; for (const o of passen) { o.rotation.y = Math.PI; o.scale.setScalar(1.45); o.visible = false; }
  pas(18.3, 19.7, 12, 4.1, 5.7, 2.4);

  // ---- 5 · El menjador, darrere d'un vidre glaçat ----
  terra(1, 18, 12); sostre(1, 18, 15.4); pX(18, 12, 15.4, 0, FONS, [4.1, 5.7, 2.3], true); pX(0.7, 12, 15.4, 0, FONS, [3.7, 6.2, 2.6], true); pZ(-G, 12, 15.4, 1, 18); pZ(FONS, 12, 15.4, 1, 18);
  for (const [x0, x1] of [[1, 9], [10.4, 18]]) { cx(x0, x1, 12, 12.9, 3.5, 3.6, FERRO); cx(x0, x1, 14.6, 15.4, 3.5, 3.6, FERRO); vidre(scene, x1 - x0, 1.7, V((x0 + x1) / 2, 13.75, 3.55), 0, 0.55, 0.08); const s = solta(x0, x1, 12.9, 14.6, 3.5, 3.6, FERRO); s.mesh.visible = false; }
  cx(9, 10.4, 14.4, 15.4, 3.5, 3.6, FERRO);
  // el vidre ja no és una placa blanca: perfils i bastiment (cuits amb la sala, models/sales.py; 1718), el nom pintat, i un cartell de la Kessel a dins (1378)
  rotul(scene, T.retols.menjador, V(14.4, 14.1, 3.6), 1.4, 0.22, 0, '#3b4a52', 0.8); rotul(scene, T.retols.menjador, V(14.4, 14.1, 3.5), 1.4, 0.22, Math.PI, '#3b4a52', 0.8);
  placa(scene, T.retols.nivellDiem, V(13.5, 13.9, FONS - 0.03), 1.1, 0.8, { ry: Math.PI, fons: '#d9cfb3', tinta: '#5a2a1e' });
  placa(scene, T.retols.torns, V(16.6, 13.7, FONS - 0.03), 0.8, 0.45, { ry: Math.PI });
  cx(1.2, 2.9, 12, 12.9, 0, 0.65, '#d2cdbf');                                                                  // la cuineta del menjador
  // (1838) els mobles nous (models/sales.py, `cantina`): el taulell, la nevera, la tauleta amb les dues cadires i les jaquetes
  for (const [x0, x1, h, z0, z1] of [[12, 14.8, 0.95, 0, 1.2], [17.1, 17.8, 1.4, 0, 0.95], [15.42, 16.08, 0.75, 1.87, 2.53], [15.02, 15.42, 0.9, 2.1, 2.5], [16.3, 16.7, 0.9, 1.68, 2.08], [17.62, 18, 1.8, 1.65, 2.75]]) solta(x0, x1, 12, 12 + h, z0, z1, FUSTA).mesh.visible = false;
  cx(4.6, 9.6, 12.7, 12.78, 1, 2.4, FUSTA); cx(4.8, 5, 12, 12.7, 1.2, 2.2, FUSTA); cx(9.2, 9.4, 12, 12.7, 1.2, 2.2, FUSTA);
  for (const [x, z] of [[7.4, 1.35], [8.5, 2.05]]) { fum(scene, V(x, 12.855, z), x); const plat = [peca(scene, new THREE.CylinderGeometry(0.15, 0.1, 0.07, 20), '#e9e4d8', V(x, 12.82, z)), peca(scene, cil(0.135, 0.01, 'y'), '#c07a35', V(x, 12.853, z))]; vesteix('petites', [{ nom: 'plat', pare: scene, pos: V(x, 12.781, z), grisos: plat }, { nom: 'coberts', pare: scene, pos: V(x + 0.3, 12.781, z), grisos: [peca(scene, new THREE.BoxGeometry(0.2, 0.01, 0.03), '#cfd3d6', V(x + 0.3, 12.79, z))] }], 'petites'); }
  for (const z of [0.42, 2.62]) cx(4.8, 9.3, 12, 12.45, z, z + 0.32, FUSTA);      // (1698) dos bancs, un a cada banda: hi mengen dotze persones

  // ---- L'escala, el replà i 6 · les oficines ----
  graons(ESCALES[1], 4.15, 5.75); pZ(FONS, 12, 20, -6.2, 1); pZ(3.5, 12, 16.1, -6.2, 0.7); barana(V(1, 12.1, 4.12), V(-5, 16.45, 4.12)); barana(V(1, 12.1, 5.8), V(-5, 16.45, 5.8));
  cx(-6.2, -5, 16.1, 16.4, 3.8, FONS, TERRA); cx(-6.2, 0, 16.1, 16.4, 0, 3.8, TERRA); cx(0, 24, 15.7, 16.4, 0, FONS, TERRA); barana(V(-4.95, 16.4, 3.75), V(-0.05, 16.4, 3.75)); barana(V(0.05, 16.4, 3.75), V(0.05, 16.4, FONS));
  sostre(-6.2, 24, 20); pZ(-G, 16.4, 20, -6.2, 24); pZ(FONS, 16.4, 20, 1, 24); pX(24, 16.4, 20, 0, FONS); cx(-6.5, -6.2, 12, 16.4, 0, FONS, MUR); pX(-6.5, 16.4, 20, 0, FONS, [0.5, 2.1, 2.3]);
  cx(7.9, 14.1, 16.4, 17.25, 1.9, 4.3, '#4b4f54'); const llum = new THREE.Mesh(new THREE.PlaneGeometry(6, 2.2).rotateX(-Math.PI / 2), new THREE.MeshBasicNodeMaterial({ color: 0xc9bd98 })); llum.position.set(11, 17.26, 3.1); scene.add(llum);
  const vidres = [0, 1, 2].map((i) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(4, 1.9).rotateX(-Math.PI / 2), new THREE.MeshBasicNodeMaterial({ map: planol(i), transparent: true, depthWrite: false })); m.position.set(11, 17.28 + i * 0.012, 3.1); m.renderOrder = 2 + i; scene.add(m); return m; });
  const mestra = new THREE.Mesh(new THREE.PlaneGeometry(4, 1.9).rotateX(-Math.PI / 2), new THREE.MeshBasicNodeMaterial({ map: senyalMestra(), transparent: true, opacity: 0, depthWrite: false })); mestra.position.set(11, 17.32, 3.1); mestra.renderOrder = 6; scene.add(mestra);
  const nanses = [9.4, 11, 12.6].map((x) => peca(scene, new THREE.BoxGeometry(0.3, 0.07, 0.07), TOCA, V(x, 17.3, 4.36))); vesteix('petites', nanses.map((n) => ({ nom: 'pinca', pare: n, grisos: [n] })), 'petites');
  cx(7.3, 15.7, 16.4, 17.45, 0, 0.45, '#7a6a52');                                                            // la calaixera de plànols, a tocar de la paret
  for (let i = 0; i < 2; i++) { cx(2.2 + i * 2.6, 4.2 + i * 2.6, 16.4, 17.3, 0.5, 1.7, FUSTA); cx(2.2 + i * 2.6, 4.2 + i * 2.6, 17.3, 17.34, 0.4, 1.8, '#e6dfcd', false); solta(2.95 + i * 2.6, 3.45 + i * 2.6, 16.4, 17.35, 1.75, 2.25, FUSTA).mesh.visible = false; }      // (1698) i la cadira de cadascun
  // al fons hi treballa algú, darrere d'una mampara glaçada
  vidre(scene, FONS, 2.6, V(16, 17.75, FONS / 2), Math.PI / 2, 0.86, 0.3); { const s = solta(15.9, 16.1, 16.4, 20, 0, FONS, FERRO); s.mesh.visible = false; } cx(15.95, 16.05, 16.4, 16.5, 0, FONS, FERRO, false); cx(15.95, 16.05, 19, 19.08, 0, FONS, FERRO, false);
  const escriu = ombra(scene, true); escriu.position.set(15.94, 17.2, 2.6); escriu.rotation.y = -Math.PI / 2;
  for (const [x0, x1, h, z0, z1] of [[1.2, 5.2, 2.2, 5.7, 6.2], [6.1, 6.6, 0.95, 5.3, 5.85]]) solta(x0, x1, 16.4, 16.4 + h, z0, z1, FERRO).mesh.visible = false;      // (1696) els arxivadors i la cadira
  const portaDalt = solta(-6.36, -6.24, 16.4, 18.75, 0.45, 2.15, '#a4553f');

  // ---- L'escala de dalt i 7 · la caseta ----
  graons(ESCALES[2], 0.5, 2.1); pZ(0.1, 16.4, 26.2, -14.6, -6.5); pZ(2.2, 16.4, 26.2, -14.6, -6.5); cx(-14.6, -6.5, 26.2, 26.5, 0, 2.5, SOSTRE); cx(-6.5, -6.2, 20, 26.2, 0, 2.5, MUR); barana(V(-6.4, 16.6, 2.08), V(-14.9, 23.2, 2.08));
  terra(-20.7, -14.9, 23.2); sostre(-20.7, -14.9, 26.2); pX(-14.9, 23.2, 26.2, 0, FONS, [0.5, 2.1, 2.6]); pX(-21, 23.2, 26.2, 0, FONS, [2.4, 4, 2.3], true); pZ(-G, 23.2, 26.2, -20.7, -14.9); pZ(FONS, 23.2, 26.2, -20.7, -14.9, [-18.8, -17.4, 99]); cx(-18.8, -17.4, 23.2, 24.2, FONS, FONS + G, MUR); cx(-18.8, -17.4, 25.3, 26.2, FONS, FONS + G, MUR);
  cx(-18.6, -18.1, 23.2, 23.65, 4.6, 5.1, FUSTA); cx(-16.6, -15.8, 23.2, 24.1, 4.9, 5.7, FERRO); const portaCaseta = solta(-20.86, -20.74, 23.2, 25.55, 2.35, 4.05, '#a4553f');
  // la caseta: la taula de la guàrdia amb la ràdio, la cadira i el full de guàrdia (1378)
  // (el que es veu és un model, models/caseta.py; això, amb la G)
  { const g = new THREE.Group(); scene.add(g); const t = (w: number, h: number, d: number, c: string, x: number, y: number, z: number) => peca(g, new THREE.BoxGeometry(w, h, d), c, V(x, y, z));
    t(1.5, 0.05, 0.7, FUSTA, -19.8, 23.95, 0.45); for (const [dx, dz] of [[-0.68, -0.28], [0.68, -0.28], [-0.68, 0.28], [0.68, 0.28]]) t(0.05, 0.75, 0.05, FERRO, -19.8 + dx, 23.57, 0.45 + dz);
    t(0.5, 0.26, 0.3, '#3e4640', -20.15, 24.11, 0.3); t(0.2, 0.12, 0.01, '#d8d0b4', -20.2, 24.13, 0.46); peca(g, cil(0.025, 0.04, 'z'), TOCA, V(-19.98, 24.1, 0.47)); peca(g, cil(0.006, 0.6, 'y'), FERRO, V(-19.95, 24.5, 0.2));      // la ràdio
    peca(g, new THREE.CylinderGeometry(0.045, 0.04, 0.1, 14), '#e9e4d8', V(-19.4, 24.03, 0.55)); t(0.3, 0.01, 0.22, '#e6dfcd', -19.3, 23.98, 0.35);       // una tassa i un full
    t(0.45, 0.05, 0.42, FERRO, -19.22, 23.68, 1.2); t(0.45, 0.5, 0.04, FERRO, -19.22, 23.95, 1.42); for (const [dx, dz] of [[-0.2, -0.18], [0.2, -0.18], [-0.2, 0.18], [0.2, 0.18]]) t(0.03, 0.46, 0.03, FERRO, -19.22 + dx, 23.43, 1.2 + dz);
    solta(-20.65, -19, 23.2, 24, 0, 0.8, FUSTA).mesh.visible = false; solta(-19.57, -18.87, 23.2, 24, 0.9, 1.5, FERRO).mesh.visible = false;      // (1696)
    vesteix('dins', [{ nom: 'caseta', pare: scene, pos: V(-20, 23.2, 0), grisos: [g] }], 'caseta');
    placa(scene, T.retols.guardia, V(-18.4, 24.9, 0.02), 0.45, 0.55, { fons: '#ece6d6' });
    rotul(scene, T.retols.cota90, V(-20.66, 25.3, 1.3), 0.9, 0.25, Math.PI / 2, '#2f2d29', 0.7); } barana(V(-15, 23.2, 2.3), V(-15.02, 23.2, 2.3));

  // ---- 4 · El túnel i la pista, que només es veu darrere d'un vidre ----
  pas(39.3, 99.7, 7, 3.5, 5.2, 2.8); terra(100, 108.3, 7, 0.5, 8.2); sostre(100, 108.3, 9.8, 0.5, 8.2); pZ(0.2, 7, 9.8, 100, 108.3); pZ(8.2, 7, 9.8, 100, 108.3); pX(99.7, 7, 9.8, 0.5, 8.2, [3.5, 5.2, 2.8], true); const llumsTunel: THREE.Object3D[] = []; for (let x = 42; x < 108; x += 6) { const m = peca(scene, new THREE.BoxGeometry(0.8, 0.05, 0.2), '#ffe9c0', V(x, 9.77, 4.35)); m.material.emissive.set(0xffd9a0); llumsTunel.push(m); }      // (1756) només amb les caixes grises: a l'acabat hi ha els de models/sales.py
  { const s = solta(107.9, 108, 7, 9.8, 0.5, 8.2, MUR); s.mesh.visible = false; } vidre(scene, 7.7, 2.8, V(107.95, 8.4, 4.35), Math.PI / 2, 0.1); cx(107.9, 108, 7, 7.8, 0.5, 8.2, FERRO, false);
  b.grup = 'pista';
  // l'hangar, tres metres més avall que el túnel (models/sales.py, pista(): les mateixes mides), amb un moll com els de Cabal (terminal/sales.ts)
  cx(108.3, 134, 3.7, 4, -11, 16, TERRA, false); cx(108.3, 134, 16, 16.3, -11, 16, SOSTRE, false); cx(134, 134.3, 4, 16, -11, 16, MUR, false); cx(108.3, 134, 4, 16, -11.3, -11, MUR, false); cx(108.3, 134, 4, 16, 16, 16.3, MUR, false);
  cx(114, 123, 4, 4.15, -4.5, 5, '#61666a', false);
  { const n = placa(scene, '3', V(112.9, 4.012, 0.4), 1.3, 1.3, { px: 420, rx: -Math.PI / 2, fons: '#c9a43a', tinta: '#23211e' }); n.rotation.z = -Math.PI / 2; }      // (dret, vist des del vidre)
  // la guarda de la Kessel (la de Vesper, models/guarda.glb), dreta sobre el moll, amb la passarel·la a l'escotilla: la de la part 3, que beu
  const draga = new THREE.Group(); draga.position.set(118.5, 4.15 + 2.88, 0); draga.rotation.y = -Math.PI / 2;
  scene.add(draga); { const l = new THREE.PointLight(0xffe2b8, 500, 60, 1.6); l.position.set(110.5, 13.5, 6); scene.add(l); }
  carregaGlb.loadAsync('models/guarda.glb').then((g) => { g.scene.traverse((o) => { if (o.name.includes('flama')) o.visible = false; if (o instanceof THREE.Mesh) o.castShadow = o.receiveShadow = true; }); draga.add(g.scene); pintaTres(draga); });
  // la mànega és a l'acabat (models/sales.py, manega()); aquí, el toll de la boca, que encara regalima: la vora irregular, i una ona que en surt de tant en tant
  { const q: any = positionWorld.xz.sub(vec2(114.78, 3.5)), r: any = length(q.mul(vec2(1.25, 0.85))).add(mx_noise_float(q.mul(1.9)).mul(0.2)).add(mx_noise_float(q.mul(6)).mul(0.04)), d: any = length(positionWorld.xz.sub(vec2(114.86, 3.18))), f: any = fract(time.mul(0.45)), ona: any = smoothstep(0.05, 0, d.sub(f.mul(0.6)).abs()).mul(float(1).sub(f));
    const m = new THREE.MeshStandardNodeMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }), mira: any = float(1).sub(normalize(cameraPosition.sub(positionWorld)).y), reflex: any = mira.pow(2).mul(mx_noise_float(q.mul(vec2(0.9, 2.2)).add(5)).mul(0.35).add(0.75));
    m.colorNode = vec3(0.012, 0.014, 0.014); m.roughnessNode = float(0.08); m.emissiveNode = vec3(0.1, 0.1, 0.09).mul(reflex).add(vec3(0.16, 0.15, 0.13).mul(ona)); m.opacityNode = smoothstep(0.56, 0.5, r).mul(0.9);
    const toll = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 2).rotateX(-Math.PI / 2), m); toll.position.set(114.78, 4.158, 3.5); toll.receiveShadow = true; scene.add(toll); }
  b.grup = 'tot';

  b.fes();
  for (const m of [invisible, portaFora, portaDins]) m.mesh.receiveShadow = true;
  return { baranes, llumsTunel, portaFora, portaDins, gota, gotaT, rodaA, palancaB, volant, tubs, rodaE, palancaP, fletxa, nivell, gabia, fre, cadena, dip, dipAigua, cables, politja, terraGabia, reixes, portes, rodaF,  agulles, iA, iB, iC, palanques, basesPalanca, preu, timbre, portaMenjador, ull, ombraPorta, passen, vidres, mestra, nanses, llum, escriu, portaDalt, portaCaseta, draga };
}

/** (1746) El 3 de la guarda, pintat a la panxa, de cara al vidre: el que l'Iri hi llegeix. */
function pintaTres(draga: THREE.Group): void {
  const buc = draga.getObjectByName('guarda') as THREE.Mesh | undefined; if (!buc?.isMesh) return; draga.updateMatrixWorld(true);
  const cap = V(0.5, 0.1, 0.86).normalize(), de = draga.localToWorld(cap.clone().multiplyScalar(4)), a = draga.localToWorld(V(0, 0, 0)), toc = new THREE.Raycaster(de, a.clone().sub(de).normalize()).intersectObject(buc)[0]; if (!toc) return;
  const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d')!; g.font = '800 250px ui-sans-serif, system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#d8d3c6'; g.fillText('3', 128, 140);
  g.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 260; i++) { const q = Math.sin(i * 12.9) * 43758.5, w = Math.sin(i * 78.2) * 12543.1; g.globalAlpha = 0.5; g.fillRect((q - Math.floor(q)) * 256, (w - Math.floor(w)) * 256, 1 + i % 4, 1 + i % 7); }      // (gastat)
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  const o = new THREE.Object3D(); o.position.copy(toc.point); o.lookAt(de);
  const m = new THREE.Mesh(new DecalGeometry(buc, toc.point, o.rotation, V(1.25, 1.25, 0.9)), new THREE.MeshStandardNodeMaterial({ map: t, transparent: true, depthWrite: false, roughness: 0.75, polygonOffset: true, polygonOffsetFactor: -4 })); m.receiveShadow = true; draga.attach(m);
}

/** Un dels tres vidres de la taula de llum: la panxa, la tromba (amb la vàlvula mestra), i les mides. Cada un sol no diu res. */
function planol(i: number): THREE.CanvasTexture {
  const c = document.createElement('canvas'); c.width = 2048; c.height = 972; const g = c.getContext('2d')!; g.lineWidth = 9; g.lineCap = g.lineJoin = 'round'; g.strokeStyle = g.fillStyle = ['#123a6b', '#96260f', '#1b1a18'][i]; g.font = '700 44px ui-monospace, monospace';
  const cami = (p: number[], tanca = false) => { g.beginPath(); g.moveTo(p[0], p[1]); for (let k = 2; k < p.length; k += 2) g.lineTo(p[k], p[k + 1]); if (tanca) g.closePath(); }, l = (...p: number[]) => { cami(p); g.stroke(); }, e = (x: number, y: number, a: number, b: number, d = 0, f = 7) => { g.beginPath(); g.ellipse(x, y, a, b, 0, d, f); g.stroke(); };
  const taca = (a: number, p: number[]) => { cami(p, true); const v = g.globalAlpha; g.globalAlpha = a; g.fill(); g.globalAlpha = v; }, rect = (x0: number, y0: number, x1: number, y1: number) => [x0, y0, x1, y0, x1, y1, x0, y1], fi = (f: () => void, w = 3, a = 0.6) => { g.save(); g.lineWidth = w; g.globalAlpha = a; f(); g.restore(); };
  g.globalAlpha = 0.45; g.strokeRect(12, 12, 2024, 948); g.globalAlpha = 1;
  // (1841) la Draga de Vesper vista de babord, a escala (vesper/models/blender/draga.py): `a`, metres cap a proa, i `h`, cap amunt; la proa, a l'esquerra
  const X = (a: number) => 340 + (261 - a) * 2.6, Y = (h: number) => 500 - h * 2.6, q = (...p: number[]) => p.map((v, k) => (k % 2 ? Y(v) : X(v)));
  const buc = [[-246, 21], [-232, 32], [-200, 38.7], [-120, 39.9], [120, 39.9], [160, 36], [190, 31], [204, 27]], alt = (a: number) => { const k = Math.max(1, buc.findIndex((v) => v[0] >= a)), [p, r] = [buc[k - 1], buc[k]]; return p[1] + (r[1] - p[1]) * (a - p[0]) / (r[0] - p[0]); }, DIP = [60, -10, -80, -150];
  if (i === 0) {
    const cos = q(...buc.flat(), ...buc.slice().reverse().flatMap(([a, h]) => [a, -h])), boca = q(204, 40, 222, 52, 244, 66, 261, 78, 261, -78, 244, -66, 222, -52, 204, -40), torre = q(-228, 39, -228, 108, -213, 108, -213, 118, -179, 118, -179, 102, -182, 102, -182, 39);
    taca(0.13, cos); cami(cos, true); g.stroke(); taca(0.3, boca); cami(boca, true); g.stroke(); taca(0.16, torre); cami(torre, true); g.stroke(); l(...q(-210, 118, -210, 156)); e(X(-210), Y(158), 5, 5);
    for (const [a, h] of [[-244, 18], [-244, -14]]) { const m = q(a, h + 12, a - 12, h + 16, a - 24, h + 19, a - 24, h - 19, a - 12, h - 16, a, h - 12); taca(0.22, m); cami(m, true); g.stroke(); }      // els motors
    for (const a of DIP) { g.save(); g.globalAlpha = 0.2; g.beginPath(); g.arc(X(a), Y(56), 62, 0, 7); g.fill(); g.restore(); e(X(a), Y(56), 62, 62); }                                                            // els dipòsits del llom
    const hangar = q(-70, 18, 50, 18, 50, -26, -70, -26); taca(0.12, hangar); g.lineWidth = 6; cami(hangar, true); g.stroke();
    fi(() => {
      for (let a = -224; a <= 190; a += 23) if (a < -72 || a > 52) l(...q(a, alt(a), a, -alt(a))); else { l(...q(a, 39.9, a, 18)); l(...q(a, -26, a, -39.9)); }      // les quadernes
      l(...q(-246, 0, -70, 0)); l(...q(50, 0, 204, 0)); for (const a of [-180, -110, 80, 150]) { taca(0.2, q(a - 3, alt(a), a + 3, alt(a), a + 3, -alt(a), a - 3, -alt(a))); }
      for (let a = -220; a < 190; a += 14) if (a < -76 || a > 56) l(...q(a - 2, 22, a + 2, 22));
      for (const a of DIP) { e(X(a), Y(56), 62, 9); e(X(a), Y(56), 9, 62); cami(q(a - 15, 40, a + 15, 40, a + 15, 46, a - 15, 46), true); g.stroke(); }
      for (const [a, r] of [[222, 52], [244, 66]]) l(...q(a, r, a, -r)); for (let k = -5; k <= 5; k++) l(...q(258, k * 13, 246, k * 13 * 0.92)); l(...q(-228, 74, -182, 74)); l(...q(-206, 39, -206, 108)); taca(0.35, q(-181, 113, -179, 113, -179, 108, -181, 108));
      for (const a of [20, 33, 46]) { cami(q(a - 5, -23, a + 5, -23, a + 3, -17, a - 3, -17), true); g.stroke(); }      // tres guardes, a l'hangar
    });
  }
  if (i === 1) {
    const [x, y] = MESTRA, col = Y(33);
    // dels vuit dipòsits, un tub cadascun fins al col·lector, i del col·lector a la mestra
    g.lineWidth = 7; for (const a of DIP) { l(X(a), Y(56) + 20, X(a), col); g.beginPath(); g.arc(X(a), Y(56) + 14, 8, 0, 7); g.fill(); } l(X(DIP[0]), col, X(DIP[3]), col); l(x, col, x, y - 56);
    fi(() => { l(...q(258, 0, 200, 0)); for (const h of [-46, -23, 23, 46]) l(...q(258, h, 204, h * 0.4)); l(...q(200, 0, 120, 0, 120, 45, 86, 45)); for (const a of [98, 20, -45, -115]) l(X(a) - 10, col - 9, X(a) + 3, col, X(a) - 10, col + 9); }, 4, 0.75);      // l'aire, de la boca als dipòsits
    // (1726) el que llença la Draga: d'aquí ve l'aire de la vall
    const ESQ = [x - 40, y + 58, x - 40, 640, x - 78, 720, x - 200, 800, x - 238, 884], DRE = [x + 40, y + 58, x + 40, 652, x - 4, 752, x - 118, 826, x - 150, 884]; taca(0.2, [...ESQ, ...DRE.slice().reverse().reduce<number[]>((r, v, k, s) => (k % 2 ? [...r, v, s[k - 1]] : r), [])]);
    g.lineWidth = 9; l(...ESQ); l(...DRE); e(x - 194, 886, 92, 24); g.lineWidth = 7; l(x - 40, 632, x + 40, 632); l(x - 186, 790, x - 104, 816);
    g.font = '600 38px ui-monospace, monospace'; g.textAlign = 'right'; T.retols.resta.forEach((s, k) => g.fillText(s, x - 316, 868 + k * 46));
    // la vàlvula mestra, al fons de l'hangar: els dos triangles de cara, amb el volant al costat
    g.lineWidth = 12; for (const s of [-1, 1]) { const v = [x, y, x - 50, y + s * 58, x + 50, y + s * 58]; taca(0.8, v); cami(v, true); g.stroke(); } l(x, y, x + 74, y); e(x + 84, y, 13, 46);
  }
  if (i === 2) {
    const cota = (x0: number, y0: number, x1: number, y1: number) => { const v = x0 === x1; l(x0, y0, x1, y1); for (const [x, y] of [[x0, y0], [x1, y1]]) l(x - 13, y + (v ? 7 : 13), x + 13, y - (v ? 7 : 13)); };
    g.textAlign = 'center'; g.lineWidth = 5; cota(X(261), 74, X(-268), 74); g.fillText('512 m', 1020, 58); g.textBaseline = 'middle';
    fi(() => { l(X(261), 60, X(261), 280); l(X(-268), 60, X(-268), 430); cota(1800, Y(118), 1800, Y(-39.9)); l(X(-179), Y(118), 1816, Y(118)); l(X(-100), Y(-39.9), 1816, Y(-39.9)); cota(276, Y(78), 276, Y(-78)); l(262, Y(78), X(261), Y(78)); l(262, Y(-78), X(261), Y(-78)); }, 4, 0.7);
    g.font = '600 34px ui-monospace, monospace'; g.save(); g.translate(1836, 390); g.rotate(-Math.PI / 2); g.fillText('152 m', 0, 0); g.restore(); g.save(); g.translate(240, 500); g.rotate(-Math.PI / 2); g.fillText('151 m', 0, 0); g.restore();
    g.font = '700 46px ui-monospace, monospace'; 'ABCD'.split('').forEach((k, n) => g.fillText(k, X(DIP[n]) - 14, Y(56) - 8)); g.font = '600 27px ui-monospace, monospace'; DIP.forEach((a) => g.fillText('×2', X(a) + 20, Y(56) - 4));
    g.font = '800 84px ui-monospace, monospace'; g.fillText(T.retols.draga, 590, 205);
    // el caixetí
    g.lineWidth = 4; g.strokeRect(1240, 800, 770, 134); l(1240, 868, 2010, 868); l(1560, 800, 1560, 868); g.font = '700 36px ui-monospace, monospace'; g.fillText(T.models.kessel, 1400, 836); g.font = '600 30px ui-monospace, monospace'; g.fillText(T.retols.babord, 1785, 836); g.font = '600 34px ui-monospace, monospace'; g.fillText(T.retols.projeccio, 1625, 903);
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
/** On és la vàlvula mestra al dibuix (px, de 2048 × 972), i el senyal que s'hi encén quan els tres vidres encaixen: el cercle, la ratlla i el nom (1660). */
const MESTRA = [1036, 512] as const;
function senyalMestra(): THREE.CanvasTexture {
  const c = document.createElement('canvas'); c.width = 2048; c.height = 972; const g = c.getContext('2d')!, [x, y] = MESTRA; g.strokeStyle = g.fillStyle = '#d3280a'; g.lineWidth = 15; g.lineCap = 'round';
  g.beginPath(); g.arc(x + 12, y, 122, 0, 7); g.stroke(); g.beginPath(); g.moveTo(x + 100, y + 88); g.lineTo(x + 170, y + 158); g.stroke();
  g.font = '800 66px ui-monospace, monospace'; g.textAlign = 'left'; g.fillText(T.retols.mestra, x + 120, y + 232);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
/** El mateix lloc, al món: damunt de la taula de llum. */
export const MESTRA_ON = new THREE.Vector3(9 + (MESTRA[0] / 2048) * 4, 17.3, 2.15 + (MESTRA[1] / 972) * 1.9);
