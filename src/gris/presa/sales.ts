/**
 * Les sales de dins de la presa, en caixes grises (el plànol: _esbossos/lluna-grisa/presa/). x va al llarg de la presa (0, el mig), y és
 * l'alçada de la vall i z va del llac (0) al riu (6,2). Aquí hi ha el que no canvia, i les peces que el joc mou.
 */
import * as THREE from 'three/webgpu';
import { vesteix } from '../portes';
import { float, mix, mx_noise_float, normalize, positionWorld, smoothstep, time, transformNormalToView, uniform, vec2, vec3 } from 'three/tsl';
import { T } from '../veus';
import type { Graons } from '../../bruna';
import { Caixes, type Solta } from '../caixes';
import { comptador, marcador, palancaBanc } from './comptadors';
import { carregaGlb } from '../glb';

export const FONS = 6.2, PISOS = [2, 7, 12] as const;
const MUR = '#8d8a82', TERRA = '#6f6c66', SOSTRE = '#9a978f', FERRO = '#5b626a', FUSTA = '#a08a68', TOCA = '#c8452e';
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

/** Una escala recta que puja cap a -x. */
const escala = (x: number, y: number, z: number, n: number, alt: number, fons: number, costat: number): Graons =>
  ({ peu: V(x, y, z), dir: V(-1, 0, 0), n, alt, fons, barana: { cap: V(0, 0, costat), alt: 0.95, fi: n * fons } });
export const ESCALES: Graons[] = [
  escala(21.6, 2, 4.9, 27, 5 / 27, 6.1 / 27, 0.7),          // de les bombes a la passera
  escala(1, 12, 4.95, 24, 4.4 / 24, 0.25, 0.8),             // del menjador a les oficines
  escala(-6.2, 16.4, 1.3, 37, 6.8 / 37, 8.7 / 37, 0.75),    // de les oficines a la caseta
];

/** Un text pintat en una placa. */
export function placa(scene: THREE.Object3D, text: string, p: THREE.Vector3, w: number, h: number, o: { rx?: number; ry?: number; fons?: string; tinta?: string; px?: number } = {}): THREE.Mesh {
  const c = document.createElement('canvas'); c.width = 512; c.height = Math.round(512 * h / w); const g = c.getContext('2d')!;
  g.fillStyle = o.fons ?? '#e6dfcd'; g.fillRect(0, 0, c.width, c.height); g.fillStyle = o.tinta ?? '#23211e'; g.textAlign = 'center'; g.textBaseline = 'middle';
  const ls = text.split('\n'); let px = o.px ?? Math.min(c.height / (ls.length + 0.6), 70); g.font = `600 ${px}px system-ui, sans-serif`; const ample = Math.max(...ls.map((l) => g.measureText(l).width)); if (ample > c.width * 0.92) { px *= c.width * 0.92 / ample; g.font = `600 ${px}px system-ui, sans-serif`; } ls.forEach((l, i) => g.fillText(l, c.width / 2, c.height / 2 + (i - (ls.length - 1) / 2) * px * 1.2));
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardNodeMaterial({ map: t, roughness: 0.9 })); m.position.copy(p); m.rotation.set(o.rx ?? 0, o.ry ?? 0, 0); scene.add(m); return m;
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
export function ombra(scene: THREE.Object3D, seu: boolean): THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicNodeMaterial> {
  const c = document.createElement('canvas'); c.width = 256; c.height = 384; const g = c.getContext('2d')!; g.filter = 'blur(9px)'; g.fillStyle = '#000';
  g.beginPath(); g.ellipse(128, 74, 34, 43, 0, 0, 7); g.fill(); g.fillRect(114, 100, 28, 40); g.beginPath(); g.roundRect(66, 128, 124, seu ? 250 : 170, 44); g.fill();
  if (!seu) { g.fillRect(82, 260, 38, 124); g.fillRect(136, 260, 38, 124); }
  const m = new THREE.Mesh(new THREE.PlaneGeometry(1.25, 1.88), new THREE.MeshBasicNodeMaterial({ map: new THREE.CanvasTexture(c), transparent: true, opacity: 0.72, depthWrite: false, side: THREE.DoubleSide })); m.renderOrder = 4; scene.add(m); return m;
}

/** Algú darrere d'un vidre (el cap de torn): la mateixa ombra, tallada a la vora de baix de la finestra (fa 1,4 m d'alt), que si no li surten les cames per la paret (1662). */
export function ombraFinestra(scene: THREE.Object3D): ReturnType<typeof ombra> {
  const m = ombra(scene, true), alt = 1.34, tall = 1 - alt / 1.69; m.geometry.dispose(); m.geometry = new THREE.PlaneGeometry(1.12, alt);
  const uv = m.geometry.attributes.uv; for (let i = 0; i < uv.count; i++) if (uv.getY(i) === 0) uv.setY(i, tall); return m;
}

/** L'aigua: tèrbola, verdosa, amb onetes que es mouen (abans, llisa i blava, semblava un terra polit, 1378). */
export function aiguaMat(o: { to?: any; corre?: any; opacitat?: number } = {}): THREE.MeshStandardNodeMaterial {
  const m = new THREE.MeshStandardNodeMaterial({ color: 0x24403c, roughness: 0.16, transparent: true, opacity: o.opacitat ?? 0.8 });
  const h = (q: any) => mx_noise_float(vec3(q.x.mul(1.7), q.y.mul(1.7), time.mul(0.45))).add(mx_noise_float(vec3(q.x.mul(4.3).add(time.mul(0.3)), q.y.mul(4.3), time.mul(0.8))).mul(0.4));
  const w: any = positionWorld, p: any = o.corre ? vec2(w.x.sub(time.mul(o.corre)), w.z) : w.xz, e = 0.04, h0 = h(p), dx = h(p.add(vec2(e, 0))).sub(h0), dz = h(p.add(vec2(0, e))).sub(h0);
  m.normalNode = transformNormalToView(normalize(vec3(dx.mul(-3.2 / e * 0.04), 1, dz.mul(-3.2 / e * 0.04))));
  m.colorNode = mix(vec3(0.075, 0.12, 0.105), vec3(0.16, 0.2, 0.15), h0.mul(0.5).add(0.5));      // més clar on l'onada s'aixeca, com si hi hagués llot a sota
  if (o.to) m.colorNode = o.to.mul(mix(float(0.7), float(1.25), h0.mul(0.5).add(0.5)));      // (el canal de Cabal: el to canvia quan puja, 1670)
  return m;
}

/** Una peça que canvia de color o de lloc, sense fer nosa. */
export function peca(scene: THREE.Object3D, geo: THREE.BufferGeometry, color: string, p: THREE.Vector3): THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardNodeMaterial> {
  const m = new THREE.Mesh(geo, new THREE.MeshStandardNodeMaterial({ color: new THREE.Color(color), roughness: 0.7 })); m.position.copy(p); m.castShadow = m.receiveShadow = true; scene.add(m); return m;
}
const roda = (scene: THREE.Object3D, p: THREE.Vector3, ry = 0) => { const g = new THREE.TorusGeometry(0.24, 0.035, 8, 24), m = peca(scene, g, TOCA, p); for (const a of [0, Math.PI / 2]) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.04, 0.04), m.material); b.rotation.z = a; m.add(b); } m.rotation.order = 'YXZ'; m.rotation.y = ry; return m; };
const vidre = (scene: THREE.Object3D, w: number, h: number, p: THREE.Vector3, ry: number, opacity: number, llum = 0) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardNodeMaterial({ color: 0xdfe6e2, emissive: 0xffe2b0, emissiveIntensity: llum, transparent: true, opacity, side: THREE.DoubleSide, roughness: 0.35, depthWrite: false })); m.position.copy(p); m.rotation.y = ry; m.renderOrder = 2; scene.add(m); return m; };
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
  const pX = (x: number, y0: number, y1: number, z0: number, z1: number, f?: [number, number, number]) => { if (!f) return cx(x, x + G, y0, y1, z0, z1, MUR); llindar(x - 0.25, x + G + 0.25, y0, f[0], f[1]); cx(x, x + G, y0, y1, z0, f[0], MUR); cx(x, x + G, y0, y1, f[1], z1, MUR); cx(x, x + G, y0 + f[2], y1, f[0], f[1], MUR); };
  const pZ = (z: number, y0: number, y1: number, x0: number, x1: number, f?: [number, number, number]) => { if (!f) return cx(x0, x1, y0, y1, z, z + G, MUR); llindar(f[0], f[1], y0, z - 0.25, z + G + 0.25); cx(x0, f[0], y0, y1, z, z + G, MUR); cx(f[1], x1, y0, y1, z, z + G, MUR); cx(f[0], f[1], y0 + f[2], y1, z, z + G, MUR); };
  const terra = (x0: number, x1: number, y: number, z0 = 0, z1 = FONS) => cx(x0, x1, y - G, y, z0, z1, TERRA);
  const sostre = (x0: number, x1: number, y: number, z0 = 0, z1 = FONS) => cx(x0, x1, y, y + G, z0, z1, SOSTRE);
  /** Un pas entre dues sales. */
  const pas = (x0: number, x1: number, y: number, z0: number, z1: number, h = 2.4) => { terra(x0, x1, y, z0, z1); sostre(x0, x1, y + h, z0, z1); pZ(z0 - G, y, y + h, x0, x1); pZ(z1, y, y + h, x0, x1); };
  // (1575) el graó de dalt, sòlid: l'escala la deixa a sobre (Bruna.pasGraons, a 0,1 m del cim) i, si no, quedava amb el centre al buit, a la vora del replà,
  // i no en sortia
  const graons = (g: Graons, z0: number, z1: number) => { for (let i = 0; i < g.n; i++) cx(g.peu.x - (i + 1) * g.fons, g.peu.x - i * g.fons, g.peu.y + i * g.alt - 0.16, g.peu.y + (i + 1) * g.alt, z0, z1, FERRO, i === g.n - 1); };
  /** Una barana recta: dos tubs, i un cos que no deixa passar. */
  const barana = (a: THREE.Vector3, c: THREE.Vector3) => {
    const l = a.distanceTo(c), q = new THREE.Quaternion().setFromUnitVectors(V(1, 0, 0), c.clone().sub(a).normalize());
    for (const h of [0.5, 0.95]) { const m = peca(scene, cil(0.022, l, 'x'), '#3c4248', a.clone().lerp(c, 0.5).setY((a.y + c.y) / 2 + h)); m.quaternion.copy(q); }
    const n = Math.max(1, Math.round(l / 1.2)); for (let i = 0; i <= n; i++) peca(scene, cil(0.018, 0.95, 'y'), '#3c4248', a.clone().lerp(c, i / n).add(V(0, 0.475, 0)));
    if (a.y === c.y) b.solta((a.x + c.x) / 2, a.y, (a.z + c.z) / 2, Math.abs(a.x - c.x) + 0.06, 1, Math.abs(a.z - c.z) + 0.06, FERRO).mesh.visible = false;
  };
  const aigua = (x0: number, x1: number, z0: number, z1: number, y: number) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, z1 - z0).rotateX(-Math.PI / 2), aiguaMat()); m.position.set((x0 + x1) / 2, y, (z0 + z1) / 2); m.receiveShadow = true; scene.add(m); return m; };

  // ---- 1 · La resclosa: la porta de fora (cap al llac) és a la paret del fons ----
  terra(0.5, 10, 7); cx(2.8, 8.2, 6.7, 7, -6, 0, '#5c5546'); sostre(1, 10, 11.1); pX(0.7, 7, 11.1, 0, FONS); pX(10, 7, 11.1, 0, FONS, [3.3, 4.9, 2.3]); pZ(-G, 7, 11.1, 1, 10, [2.8, 8.2, 3.6]); pZ(FONS, 7, 11.1, 1, 10);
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
    caixa(0.3, 4.4, 14, 2.25, 9.1, -7, mur); caixa(0.3, 4.4, 14, 8.75, 9.1, -7, mur); caixa(6.8, 0.3, 14, 5.5, 11.45, -7, mur);
    for (let z = -2.5; z > -14; z -= 4) { const l = caixa(0.12, 0.08, 0.5, 2.45, 10.6, z, new THREE.MeshBasicNodeMaterial({ color: 0x6e6a5c })); l.rotation.z = 0.2; }       // els llums de la galeria, apagats
    // (1483) la boca, cap al llac buit: el cel clar, la riba de l'altra banda, el fang del llac i un bri d'aigua que hi queda (abans, un pla gris), i la
    // claror de fora que entra per la galeria
    const cv = document.createElement('canvas'); cv.width = 256; cv.height = 176; const c2 = cv.getContext('2d')!;
    const cel = c2.createLinearGradient(0, 0, 0, 100); cel.addColorStop(0, '#e4e8e4'); cel.addColorStop(1, '#c3cac6'); c2.fillStyle = cel; c2.fillRect(0, 0, 256, 100);
    c2.fillStyle = '#8a8c83'; c2.beginPath(); c2.moveTo(0, 100); for (let x = 0; x <= 256; x += 16) c2.lineTo(x, 84 + Math.sin(x * 0.05) * 6 + Math.sin(x * 0.13) * 3); c2.lineTo(256, 100); c2.fill();
    const fang = c2.createLinearGradient(0, 100, 0, 176); fang.addColorStop(0, '#6d6a5a'); fang.addColorStop(1, '#2e2c24'); c2.fillStyle = fang; c2.fillRect(0, 100, 256, 76);
    c2.fillStyle = 'rgba(190,204,204,0.75)'; c2.fillRect(0, 104, 256, 5); c2.fillStyle = 'rgba(160,176,178,0.5)'; for (let i = 0; i < 14; i++) c2.fillRect(Math.random() * 256, 112 + Math.random() * 40, 10 + Math.random() * 40, 2);
    const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
    const fons = new THREE.Mesh(new THREE.PlaneGeometry(6.4, 4.4), new THREE.MeshBasicNodeMaterial({ map: tex })); fons.position.set(5.5, 9.1, -13.9); g.add(fons);
    const clar = new THREE.PointLight(0xdfe6e6, 22, 16, 1.4); clar.position.set(5.5, 10.2, -12.6); g.add(clar);
 }
  // (1483) la porta de dins gira sobre la frontissa (a z = 5) cap a la sala de bombes: corrent, passava pel davant del penjador
  const portaFora = solta(2.7, 8.3, 7, 10.7, 0.02, 0.16, '#a4553f'), portaDins = b.solta(10.09, 7, 4.1, 0.14, 2.35, 1.8, '#a4553f', { pivot: [0, 1.175, 0.9] });
  const aigua1 = aigua(1, 10, 0, FONS, 7.45); aigua1.receiveShadow = false;      // (amb ombres, la paret del fons hi feia una franja fosca)
  // el terra mullat quan s'ha buidat: fosc i brillant, i s'asseca a poc a poc; on fa clot, el bassal s'hi queda més
  const moll = uniform(0), mollM = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false });      // (sense llum: enfosqueix i prou; amb llum, els focus el tornaven gris)
  { const pw = positionWorld, n = mx_noise_float(pw.mul(vec3(0.7, 0, 0.7))).mul(0.5).add(0.5).add(mx_noise_float(pw.mul(3)).mul(0.12));
    const quant = smoothstep(float(1).sub(moll).sub(0.08), float(1).sub(moll).add(0.08), n);
    mollM.colorNode = vec3(0.01, 0.012, 0.01); mollM.opacityNode = quant.mul(mix(float(0.4), float(0.6), smoothstep(0.7, 0.95, n))); }
  const terraMoll = new THREE.Mesh(new THREE.PlaneGeometry(9, FONS).rotateX(-Math.PI / 2), mollM); terraMoll.position.set(5.5, 7.03, FONS / 2); terraMoll.renderOrder = 1; scene.add(terraMoll);
  // la roda del desguàs: un cos que no deixa que l'Iri s'hi fiqui a dins quan la fa girar
  b.solta(1.25, 7, 2.5, 0.5, 1.4, 0.7, FERRO).mesh.visible = false;
  solta(9.72, 10, 7, 8.7, 0.4, 2.9, FUSTA).mesh.visible = false;      // (1696) els abrics del penjador
  cx(9.86, 9.98, 8.75, 8.85, 0.4, 2.9, FUSTA, false);
  for (let i = 0; i < 5; i++) { const z = 0.65 + i * 0.5; placa(scene, String(i + 1), V(9.84, 8.95, z), 0.16, 0.16, { ry: -Math.PI / 2, px: 380 }); peca(scene, cil(0.015, 0.12, 'x'), '#3c4248', V(9.82, 8.72, z)); if (i !== 1 && i !== 4) peca(scene, new THREE.BoxGeometry(0.16, 1.05, 0.4), '#3a4a63', V(9.82, 8.15, z)); }
  const rodaA = roda(scene, V(1.2, 8.1, 2.5), Math.PI / 2); cx(1, 1.12, 7, 8.1, 2.4, 2.6, FERRO, false);
  const palancaB = peca(scene, new THREE.BoxGeometry(0.06, 0.5, 0.06), TOCA, V(8.9, 8.2, 5.9)); cx(8.6, 9.2, 7.7, 8.7, 6.0, FONS, FERRO, false);
  pas(10.3, 12, 7, 3.3, 4.9);

  // ---- 2 · Les bombes: dos pisos i una passera ----
  terra(12, 33, 2); sostre(12, 33, 10.6); pX(11.7, 2, 10.6, 0, FONS, [3.3, 4.9, 99]); cx(11.7, 12, 2, 7, 3.3, 4.9, MUR); cx(11.7, 12, 9.4, 10.6, 3.3, 4.9, MUR); pX(33, 2, 10.6, 0, FONS, [2.4, 4.4, 2.4]); pZ(-G, 2, 10.6, 12, 33); pZ(FONS, 2, 10.6, 12, 33);
  cx(11.7, 15.5, 6.8, 7, 0, FONS, FERRO);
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
  const rodaE = roda(scene, V(19.5, 3.35, 2.3)), palancaP = peca(scene, new THREE.BoxGeometry(0.07, 0.6, 0.07), TOCA, V(30.3, 3.4, 2.4));
  cx(30.1, 30.5, 2, 3.2, 2.2, 2.45, FERRO);
  const fletxa = new THREE.Group(); fletxa.position.set(26.3, 3.35, 2.25); scene.add(fletxa); { const m = new THREE.MeshStandardNodeMaterial({ color: new THREE.Color(TOCA) }), a = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.1, 0.06), m), p = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.26, 4).rotateZ(-Math.PI / 2), m); p.position.x = 0.4; fletxa.add(a, p); }
  placa(scene, T.retols.entrada, V(19.5, 3.95, 2.15), 0.9, 0.24); placa(scene, T.retols.aFora, V(26.3, 4.1, 2.15), 2.2, 0.26, { px: 34 }); placa(scene, T.retols.bomba, V(30.3, 4.05, 2.3), 0.8, 0.24);
  cx(32.2, 32.5, 2, 4.2, 0.3, 0.6, '#23211e', false); const nivell = peca(scene, new THREE.BoxGeometry(0.2, 1, 0.06), '#4fb0c8', V(32.0, 3, 1)); nivell.position.set(32.35, 2.1, 0.64); placa(scene, T.retols.diposit, V(32.35, 4.35, 0.6), 0.6, 0.2);
  pas(33.3, 35, 2, 2.4, 4.4);

  // ---- El muntacàrregues: la gàbia, el cable i el dipòsit ----
  terra(34.7, 39.3, 1.2, 0.4, 5.6); sostre(34.7, 39.3, 18.6, 0.4, 5.6); pZ(0.3, 1.2, 18.6, 34.7, 39.3); pZ(5.4, 1.2, 18.6, 34.7, 39.3);
  const forats = (x: number, ys: number[], z0: number, z1: number) => { cx(x, x + G, 1.2, 18.6, 0.5, z0, MUR); cx(x, x + G, 1.2, 18.6, z1, 5.5, MUR); let y = 1.2; for (const f of [...ys, 18.6]) { cx(x, x + G, y, f, z0, z1, MUR); y = f + 2.4; } };
  forats(34.7, [2, 12], 2.4, 4.4); forats(39, [7], 3.5, 5.2); cx(37.6, 39, 6.8, 7, 3.4, 5.4, FERRO); barana(V(37.65, 7, 3.45), V(39, 7, 3.45));
  const gabia = new THREE.Group(); scene.add(gabia);
  { const f = new THREE.MeshStandardNodeMaterial({ color: new THREE.Color('#7b8087'), roughness: 0.6 }), t = (w: number, h: number, d: number, x: number, y: number, z: number) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), f); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; gabia.add(m); };
    t(2.4, 0.12, 4.3, 36.35, -0.06, 3.1); for (const x of [35.18, 37.52]) for (const z of [1, 5.2]) t(0.07, 2.7, 0.07, x, 1.35, z); for (const z of [1, 5.2]) t(2.4, 0.07, 0.07, 36.35, 2.7, z); for (const x of [35.18, 37.52]) t(0.07, 0.07, 4.2, x, 2.7, 3.1);
    for (const y of [0.5, 1]) { t(2.4, 0.04, 0.04, 36.35, y, 1); t(2.4, 0.04, 0.04, 36.35, y, 5.2); t(0.04, 0.04, 2.4, 37.52, y, 2.2); } }
  const fre = peca(gabia, new THREE.BoxGeometry(0.06, 0.55, 0.06), TOCA, V(37.3, 1.15, 1.7)), cadena = peca(gabia, cil(0.02, 1.2, 'y'), TOCA, V(36.2, 1.9, 1.1)), bola = peca(gabia, new THREE.SphereGeometry(0.07), TOCA, V(36.2, 1.3, 1.1));
  vesteix('petites', [{ nom: 'tirador', pare: cadena, grisos: [cadena, bola] }], 'petites');      // (models/petites.py, 1634)
  placa(gabia, T.retols.fre, V(37.46, 1.7, 1.7), 0.4, 0.18, { ry: -Math.PI / 2 });
  // (1553) el que penja del sostre de la gàbia: el travesser d'una banda a l'altra i la politja de ganxo (galtes, gola i cargols), que tapa el dau del model
  { const ferro = new THREE.MeshStandardNodeMaterial({ color: new THREE.Color('#4a5056'), roughness: 0.45, metalness: 0.7 }), groc = new THREE.MeshStandardNodeMaterial({ color: new THREE.Color('#b48e2f'), roughness: 0.5, metalness: 0.3 });
    const m = (g: THREE.BufferGeometry, mt: THREE.Material, x: number, y: number, z: number) => { const o = new THREE.Mesh(g, mt); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; gabia.add(o); return o; };
    m(new THREE.BoxGeometry(2.34, 0.1, 0.12), ferro, 36.35, 2.71, 2.1);
    m(cil(0.215, 0.3, 'z'), groc, 36.35, 2.83, 2.1); for (const z of [1.93, 2.27]) m(cil(0.235, 0.025, 'z'), ferro, 36.35, 2.83, z);
    m(new THREE.TorusGeometry(0.2, 0.025, 6, 28), ferro, 36.35, 2.83, 2.1);
    for (let k = 0; k < 6; k++) { const a = (k / 6) * Math.PI * 2; for (const z of [1.91, 2.29]) m(cil(0.022, 0.03, 'z'), ferro, 36.35 + Math.cos(a) * 0.17, 2.83 + Math.sin(a) * 0.17, z); }
    m(cil(0.045, 0.42, 'z'), ferro, 36.35, 2.83, 2.1); }
  // (1553) el pou del contrapès, amb la seva reixa: el dipòsit corre darrere, i no pel costat de la gàbia
  { const g = new THREE.Group(); scene.add(g); const mt = new THREE.MeshStandardNodeMaterial({ color: new THREE.Color('#3c4248'), roughness: 0.5, metalness: 0.6 });
    for (let z = 0.75; z <= 3.3; z += 0.18) { const b = new THREE.Mesh(cil(0.012, 17.4, 'y'), mt); b.position.set(37.6, 1.2 + 8.7, z); g.add(b); }
    for (let y = 1.4; y < 18.6; y += 1.2) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.05, 2.7), mt); b.position.set(37.6, y, 2.05); g.add(b); } }
  const dip = new THREE.Group(); scene.add(dip); { const m = new THREE.MeshStandardNodeMaterial({ color: new THREE.Color('#56707a'), transparent: true, opacity: 0.42, depthWrite: false }), c = new THREE.Mesh(new THREE.BoxGeometry(1.2, 2, 1.9), m); c.position.set(38.3, 1, 2.1); dip.add(c); for (const y of [0, 2]) { const a = new THREE.Mesh(new THREE.BoxGeometry(1.28, 0.08, 1.98), new THREE.MeshStandardNodeMaterial({ color: 0x3c4248 })); a.position.set(38.3, y, 2.1); dip.add(a); } }
  const dipAigua = peca(dip, new THREE.BoxGeometry(1.1, 1, 1.8), '#3d8ba0', V(38.3, 0, 2.1));
  const cables = [peca(scene, cil(0.025, 1, 'y'), '#2a2d30', V(36.35, 0, 2.1)), peca(scene, cil(0.025, 1, 'y'), '#2a2d30', V(38.3, 0, 2.1))], politja = peca(scene, new THREE.TorusGeometry(0.95, 0.07, 8, 40), FERRO, V(37.32, 17.2, 2.1));
  const terraGabia = b.solta(36.35, 0, 3.1, 2.6, 0.2, 4.5, FERRO); terraGabia.mesh.visible = false;
  const limits = [solta(35.1, 35.2, 1, 19, 0.6, 2.4, MUR), solta(35.1, 35.2, 1, 19, 4.4, 5.4, MUR), solta(37.5, 37.6, 1, 19, 0.6, 3.5, MUR), solta(35.1, 37.6, 1, 19, 0.85, 1.06, MUR)]; for (const l of limits) l.mesh.visible = false;
  const reixa = (x: number, y: number, z0: number, z1: number) => { const s = solta(x, x + 0.06, y, y + 2.4, z0, z1, FERRO); s.mesh.visible = false; const g = new THREE.Group(); for (let z = z0; z <= z1 + 0.01; z += 0.2) peca(g, cil(0.016, 2.3, 'y'), '#3c4248', V(x, y + 1.15, z)); scene.add(g); return { posa: (si: boolean) => { s.solida(si); g.visible = si; } }; };
  const reixes = [reixa(34.85, 2, 2.4, 4.4), reixa(37.62, 7, 3.5, 5.2), reixa(34.85, 12, 2.4, 4.4)];
  pas(33.3, 35, 12, 2.4, 4.4);

  // ---- 3 · Els comptadors, i l'armari per amagar-s'hi ----
  terra(20, 33, 12); sostre(20, 33, 15.4); pX(33, 12, 15.4, 0, FONS, [2.4, 4.4, 2.4]); pX(19.7, 12, 15.4, 0, FONS, [4.1, 5.7, 2.3]); pZ(-G, 12, 15.4, 20, 33); pZ(FONS, 12, 15.4, 20, 33);
  cx(21, 32.4, 12, 12.5, 0, 0.55, FERRO); cx(21, 32.4, 12.5, 15, 0, 0.25, '#55524c');
  for (const [x0, x1, h, z0, z1] of [[22, 23, 1.2, 2.2, 3.02], [22.3, 22.7, 0.5, 3.2, 3.6], [31.95, 32.5, 0.5, 5.25, 5.9]]) solta(x0, x1, 12, 12 + h, z0, z1, FUSTA).mesh.visible = false;      // (1696) l'escriptori, el tamboret i la paperera (models/sales.py)
  const agulles: { m: THREE.Mesh; v: number }[] = [];
  // (1594) comptadors de debò (comptadors.ts), i les agulles més lentes (l'AQUA anava a 4 rad/s)
  const rellotge = (x: number, y: number, r: number, nom: string, v: number) => { agulles.push({ m: comptador(scene, x, y, r), v: v * 0.28 }); placa(scene, nom, V(x, y - r * 1.13 - 0.12, 0.28), Math.max(0.7, r * 1.8), 0.17, { px: nom.length > 10 ? 52 : 80 }); return agulles.length - 1; };
  const iA = rellotge(24, 13.75, 0.3, T.retols.pouQuimeta, 1), iB = rellotge(26.5, 13.75, 0.3, T.retols.pouCanRos, 0.7), iC = rellotge(29.6, 14.05, 0.62, T.retols.aqua, 4);
  rellotge(22, 14.1, 0.5, T.retols.ferrum, 2.5); rellotge(31.6, 14.1, 0.4, T.retols.terra2, 2); for (let i = 0; i < 5; i++) rellotge([23.1, 25.2, 25.2, 27.8, 27.8][i], [14.6, 14.6, 13.4, 14.6, 13.4][i], 0.2, `${T.retols.pou} ${[11, 12, 14, 15, 16][i]}`, 0.4 + i * 0.2);
  // les palanques giren des de l'eix, a la base (abans, pel mig)
  const bancs = [24, 26.5, 29.6].map((x) => palancaBanc(scene, x, 12.5, 0.5, TOCA)), palanques = bancs.map((p) => p.pal), basesPalanca = bancs.map((p) => p.base);
  placa(scene, T.retols.avis, V(32.97, 14.3, 5.36), 1.5, 0.54, { ry: -Math.PI / 2 });      // (a la paret que mira la càmera; a la del costat quedava de biaix i no es llegia, 1670)
  // (1578) el preu del litre, a la paret del fons: puja quan s'atura un pou. I a sota, la regla de la casa
  const preu = marcador(scene, T.retols.preu, V(32.97, 14.0, 1.25), -Math.PI / 2);
  placa(scene, T.retols.val, V(32.97, 13.24, 1.25), 1.3, 0.36, { ry: -Math.PI / 2 });
  cx(28, 30.4, 12, 13.8, 4.35, 4.95, '#66707a'); const timbre = peca(scene, new THREE.SphereGeometry(0.13), '#6b2a1e', V(20.1, 14.75, 4.9));
  const portaMenjador = solta(19.75, 19.9, 12, 14.35, 4.05, 5.75, '#a4553f'), ull = vidre(scene, 0.9, 0.8, V(20.02, 13.65, 4.9), Math.PI / 2, 0.95, 0.9), ombraPorta = ombra(scene, false); ombraPorta.position.set(20.04, 13.5, 4.9); ombraPorta.rotation.y = Math.PI / 2; ombraPorta.scale.set(0.5, 0.42, 1);
  const passen = [ombra(scene, false), ombra(scene, false)]; for (const o of passen) { o.rotation.y = Math.PI; o.scale.setScalar(1.45); o.visible = false; }
  pas(18.3, 19.7, 12, 4.1, 5.7, 2.4);

  // ---- 5 · El menjador, darrere d'un vidre glaçat ----
  terra(1, 18, 12); sostre(1, 18, 15.4); pX(18, 12, 15.4, 0, FONS, [4.1, 5.7, 2.3]); pX(0.7, 12, 15.4, 0, FONS, [3.7, 6.2, 2.6]); pZ(-G, 12, 15.4, 1, 18); pZ(FONS, 12, 15.4, 1, 18);
  for (const [x0, x1] of [[1, 9], [10.4, 18]]) { cx(x0, x1, 12, 12.9, 3.5, 3.6, FERRO); cx(x0, x1, 14.6, 15.4, 3.5, 3.6, FERRO); vidre(scene, x1 - x0, 1.7, V((x0 + x1) / 2, 13.75, 3.55), 0, 0.55, 0.08); for (let x = x0 + 1.6; x < x1 - 0.5; x += 1.6) peca(scene, new THREE.BoxGeometry(0.05, 1.7, 0.06), FERRO, V(x, 13.75, 3.55)); const s = solta(x0, x1, 12.9, 14.6, 3.5, 3.6, FERRO); s.mesh.visible = false; }
  cx(9, 10.4, 14.4, 15.4, 3.5, 3.6, FERRO);
  // el vidre ja no és una placa blanca: perfils, el nom pintat, i un cartell de la Kessel a dins (1378)
  rotul(scene, T.retols.menjador, V(14.4, 14.1, 3.6), 1.4, 0.22, 0, '#3b4a52', 0.8); rotul(scene, T.retols.menjador, V(14.4, 14.1, 3.5), 1.4, 0.22, Math.PI, '#3b4a52', 0.8);
  placa(scene, T.retols.nivellDiem, V(13.5, 13.9, FONS - 0.03), 1.1, 0.8, { ry: Math.PI, fons: '#d9cfb3', tinta: '#5a2a1e' });
  placa(scene, T.retols.torns, V(16.6, 13.7, FONS - 0.03), 0.8, 0.45, { ry: Math.PI });
  cx(1.2, 2.9, 12, 12.9, 0, 0.65, '#d2cdbf');                                                                  // la cuineta del menjador
  cx(4.6, 9.6, 12.7, 12.78, 1, 2.4, FUSTA); cx(4.8, 5, 12, 12.7, 1.2, 2.2, FUSTA); cx(9.2, 9.4, 12, 12.7, 1.2, 2.2, FUSTA);
  for (const [x, z] of [[7.4, 1.35], [8.5, 2.05]]) { const plat = [peca(scene, new THREE.CylinderGeometry(0.15, 0.1, 0.07, 20), '#e9e4d8', V(x, 12.82, z)), peca(scene, cil(0.135, 0.01, 'y'), '#c07a35', V(x, 12.853, z))]; vesteix('petites', [{ nom: 'plat', pare: scene, pos: V(x, 12.781, z), grisos: plat }, { nom: 'coberts', pare: scene, pos: V(x + 0.3, 12.781, z), grisos: [peca(scene, new THREE.BoxGeometry(0.2, 0.01, 0.03), '#cfd3d6', V(x + 0.3, 12.79, z))] }], 'petites'); cx(x - 0.2, x + 0.2, 12, 12.45, z < 1.7 ? 0.35 : 2.6, z < 1.7 ? 0.75 : 3.0, FUSTA); }

  // ---- L'escala, el replà i 6 · les oficines ----
  graons(ESCALES[1], 4.15, 5.75); pZ(FONS, 12, 20, -6.2, 1); pZ(3.5, 12, 16.4, -6.2, 0.7); barana(V(1, 12.1, 4.12), V(-5, 16.45, 4.12)); barana(V(1, 12.1, 5.8), V(-5, 16.45, 5.8));
  cx(-6.2, -5, 16.1, 16.4, 3.5, FONS, TERRA); cx(-6.2, 0, 16.1, 16.4, 0, 3.8, TERRA); cx(0, 24, 15.7, 16.4, 0, FONS, TERRA); barana(V(-4.95, 16.4, 3.75), V(-0.05, 16.4, 3.75)); barana(V(0.05, 16.4, 3.75), V(0.05, 16.4, FONS));
  sostre(-6.2, 24, 20); pZ(-G, 16.4, 20, -6.2, 24); pZ(FONS, 16.4, 20, 1, 24); pX(24, 16.4, 20, 0, FONS); cx(-6.5, -6.2, 12, 16.4, 0, FONS, MUR); pX(-6.5, 16.4, 20, 0, FONS, [0.5, 2.1, 2.3]);
  cx(7.9, 14.1, 16.4, 17.25, 1.9, 4.3, '#4b4f54'); const llum = new THREE.Mesh(new THREE.PlaneGeometry(6, 2.2).rotateX(-Math.PI / 2), new THREE.MeshBasicNodeMaterial({ color: 0xc9bd98 })); llum.position.set(11, 17.26, 3.1); scene.add(llum);
  const vidres = [0, 1, 2].map((i) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(4, 1.9).rotateX(-Math.PI / 2), new THREE.MeshBasicNodeMaterial({ map: planol(i), transparent: true, depthWrite: false })); m.position.set(11, 17.28 + i * 0.012, 3.1); m.renderOrder = 2 + i; scene.add(m); return m; });
  const mestra = new THREE.Mesh(new THREE.PlaneGeometry(4, 1.9).rotateX(-Math.PI / 2), new THREE.MeshBasicNodeMaterial({ map: senyalMestra(), transparent: true, opacity: 0, depthWrite: false })); mestra.position.set(11, 17.32, 3.1); mestra.renderOrder = 6; scene.add(mestra);
  const nanses = [9.4, 11, 12.6].map((x) => peca(scene, new THREE.BoxGeometry(0.3, 0.07, 0.07), TOCA, V(x, 17.3, 4.36))); vesteix('petites', nanses.map((n) => ({ nom: 'pinca', pare: n, grisos: [n] })), 'petites');
  cx(7.3, 15.7, 16.4, 17.45, 0, 0.45, '#7a6a52');                                                            // la calaixera de plànols, a tocar de la paret
  for (let i = 0; i < 2; i++) { cx(2.2 + i * 2.6, 4.2 + i * 2.6, 16.4, 17.3, 0.5, 1.7, FUSTA); cx(2.2 + i * 2.6, 4.2 + i * 2.6, 17.3, 17.34, 0.4, 1.8, '#e6dfcd', false); }
  // al fons hi treballa algú, darrere d'una mampara glaçada
  vidre(scene, FONS, 2.6, V(16, 17.75, FONS / 2), Math.PI / 2, 0.86, 0.3); { const s = solta(15.9, 16.1, 16.4, 20, 0, FONS, FERRO); s.mesh.visible = false; } cx(15.95, 16.05, 16.4, 16.5, 0, FONS, FERRO, false); cx(15.95, 16.05, 19, 19.08, 0, FONS, FERRO, false);
  const escriu = ombra(scene, true); escriu.position.set(15.94, 17.35, 2.6); escriu.rotation.y = -Math.PI / 2;
  for (const [x0, x1, h, z0, z1] of [[1.2, 5.2, 2.2, 5.7, 6.2], [6.1, 6.6, 0.95, 5.3, 5.85]]) solta(x0, x1, 16.4, 16.4 + h, z0, z1, FERRO).mesh.visible = false;      // (1696) els arxivadors i la cadira
  const portaDalt = solta(-6.36, -6.24, 16.4, 18.75, 0.45, 2.15, '#a4553f');

  // ---- L'escala de dalt i 7 · la caseta ----
  graons(ESCALES[2], 0.5, 2.1); pZ(0.1, 16.4, 26.2, -14.9, -6.5); pZ(2.2, 16.4, 26.2, -14.9, -6.5); cx(-15, -6.5, 26.2, 26.5, 0, 2.5, SOSTRE); cx(-6.5, -6.2, 20, 26.2, 0, 2.5, MUR); barana(V(-6.4, 16.6, 2.08), V(-14.9, 23.2, 2.08));
  terra(-20.7, -14.9, 23.2); sostre(-20.7, -14.9, 26.2); pX(-14.9, 23.2, 26.2, 0, FONS, [0.5, 2.1, 2.6]); pX(-21, 23.2, 26.2, 0, FONS, [2.4, 4, 2.3]); pZ(-G, 23.2, 26.2, -20.7, -14.9); pZ(FONS, 23.2, 26.2, -20.7, -14.9, [-18.8, -17.4, 99]); cx(-18.8, -17.4, 23.2, 24.2, FONS, FONS + G, MUR); cx(-18.8, -17.4, 25.3, 26.2, FONS, FONS + G, MUR);
  cx(-18.6, -18.1, 23.2, 23.65, 4.6, 5.1, FUSTA); cx(-16.6, -15.8, 23.2, 24.1, 4.9, 5.7, FERRO); const portaCaseta = solta(-20.86, -20.74, 23.2, 25.55, 2.35, 4.05, '#a4553f');
  // la caseta: la taula de la guàrdia amb la ràdio, la cadira i el full de guàrdia (1378)
  // (el que es veu és un model, models/caseta.py; això, amb la G)
  { const g = new THREE.Group(); scene.add(g); const t = (w: number, h: number, d: number, c: string, x: number, y: number, z: number) => peca(g, new THREE.BoxGeometry(w, h, d), c, V(x, y, z));
    t(1.5, 0.05, 0.7, FUSTA, -19.8, 23.95, 0.45); for (const [dx, dz] of [[-0.68, -0.28], [0.68, -0.28], [-0.68, 0.28], [0.68, 0.28]]) t(0.05, 0.75, 0.05, FERRO, -19.8 + dx, 23.57, 0.45 + dz);
    t(0.5, 0.26, 0.3, '#3e4640', -20.15, 24.11, 0.3); t(0.2, 0.12, 0.01, '#d8d0b4', -20.2, 24.13, 0.46); peca(g, cil(0.025, 0.04, 'z'), TOCA, V(-19.98, 24.1, 0.47)); peca(g, cil(0.006, 0.6, 'y'), FERRO, V(-19.95, 24.5, 0.2));      // la ràdio
    peca(g, new THREE.CylinderGeometry(0.045, 0.04, 0.1, 14), '#e9e4d8', V(-19.4, 24.03, 0.55)); t(0.3, 0.01, 0.22, '#e6dfcd', -19.3, 23.98, 0.35);       // una tassa i un full
    t(0.45, 0.05, 0.42, FERRO, -19.7, 23.68, 1.2); t(0.45, 0.5, 0.04, FERRO, -19.7, 23.95, 1.42); for (const [dx, dz] of [[-0.2, -0.18], [0.2, -0.18], [-0.2, 0.18], [0.2, 0.18]]) t(0.03, 0.46, 0.03, FERRO, -19.7 + dx, 23.43, 1.2 + dz);
    solta(-20.65, -19, 23.2, 24, 0, 0.8, FUSTA).mesh.visible = false; solta(-20.05, -19.35, 23.2, 24, 0.9, 1.5, FERRO).mesh.visible = false;      // (1696)
    vesteix('dins', [{ nom: 'caseta', pare: scene, pos: V(-20, 23.2, 0), grisos: [g] }], 'caseta');
    placa(scene, T.retols.guardia, V(-18.4, 24.9, 0.02), 0.45, 0.55, { fons: '#ece6d6' });
    rotul(scene, T.retols.cota90, V(-20.66, 25.3, 1.3), 0.9, 0.25, Math.PI / 2, '#2f2d29', 0.7); } barana(V(-15, 23.2, 2.3), V(-15.02, 23.2, 2.3));

  // ---- 4 · El túnel i la pista, que només es veu darrere d'un vidre ----
  pas(39.3, 100, 7, 3.5, 5.2, 2.8); terra(100, 108.3, 7, 0.5, 8.2); sostre(100, 108.3, 9.8, 0.5, 8.2); pZ(0.2, 7, 9.8, 100, 108.3); pZ(8.2, 7, 9.8, 100, 108.3); pX(99.7, 7, 9.8, 0.5, 8.2, [3.5, 5.2, 2.8]); for (let x = 42; x < 108; x += 6) peca(scene, new THREE.BoxGeometry(0.8, 0.05, 0.2), '#ffe9c0', V(x, 9.77, 4.35)).material.emissive.set(0xffd9a0);
  { const s = solta(107.9, 108, 7, 9.8, 0.5, 8.2, MUR); s.mesh.visible = false; } vidre(scene, 7.7, 2.8, V(107.95, 8.4, 4.35), Math.PI / 2, 0.1); cx(107.9, 108, 7, 7.8, 0.5, 8.2, FERRO, false);
  b.grup = 'pista';
  cx(108.3, 160, 1.7, 2, -20, 28, TERRA, false); cx(108.3, 160, 22, 22.3, -20, 28, SOSTRE, false); cx(160, 160.3, 2, 22, -20, 28, MUR, false); cx(108.3, 160, 2, 22, -20.3, -20, MUR, false); cx(108.3, 160, 2, 22, 28, 28.3, MUR, false);
  // la guarda de la Kessel (la de Vesper, models/guarda.glb), aparcada a dalt d'una plataforma, i la mànega plegada al costat: la de la part 3, que beu
  const draga = new THREE.Group(); draga.position.set(117, 8.6, 4); draga.rotation.y = Math.PI / 2 + 0.5; scene.add(draga); { const l = new THREE.PointLight(0xffe2b8, 900, 70, 1.6); l.position.set(124, 20, 10); scene.add(l); }
  carregaGlb.loadAsync('models/guarda.glb').then((g) => { g.scene.traverse((o) => { if (o.name.includes('flama')) o.visible = false; if (o instanceof THREE.Mesh) o.castShadow = o.receiveShadow = true; }); draga.add(g.scene); });
  for (const z of [-0.8, 0.8]) peca(draga, new THREE.BoxGeometry(2.4, 1.05, 0.4), '#434b54', V(0, -2.275, z));
  peca(draga, new THREE.BoxGeometry(6.4, 0.3, 9), '#434b54', V(0, -2.95, 0.9));
  for (const x of [-2.6, 2.6]) for (const z of [-3, 4.8]) peca(draga, new THREE.BoxGeometry(0.4, 3.5, 0.4), '#434b54', V(x, -4.85, z));
  for (const y of [-2.68, -2.44, -2.2]) peca(draga, new THREE.TorusGeometry(1.1, 0.12, 10, 36).rotateX(Math.PI / 2), '#33383e', V(0, y, 3.9));
  peca(draga, new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V(0, -1.2, 1.7), V(0, -1.8, 2.4), V(0.3, -2.1, 2.95), V(1.0, -2.15, 3.5)]), 24, 0.12, 10), '#33383e', V(0, 0, 0));
  b.grup = 'tot';

  b.fes();
  for (const m of [invisible, portaFora, portaDins]) m.mesh.receiveShadow = true;
  return { portaFora, portaDins, aigua1, moll, terraMoll, rodaA, palancaB, volant, tubs, rodaE, palancaP, fletxa, nivell, gabia, fre, cadena, dip, dipAigua, cables, politja, terraGabia, reixes, agulles, iA, iB, iC, palanques, basesPalanca, preu, timbre, portaMenjador, ull, ombraPorta, passen, vidres, mestra, nanses, llum, escriu, portaDalt, portaCaseta, draga };
}

/** Un dels tres vidres de la taula de llum: la panxa, la tromba (amb la vàlvula mestra), i les mides. Cada un sol no diu res. */
function planol(i: number): THREE.CanvasTexture {
  const c = document.createElement('canvas'); c.width = 2048; c.height = 972; const g = c.getContext('2d')!; g.lineWidth = 11; g.lineCap = g.lineJoin = 'round'; g.strokeStyle = g.fillStyle = ['#123a6b', '#96260f', '#1b1a18'][i]; g.font = '700 44px ui-monospace, monospace';
  const l = (...p: number[]) => { g.beginPath(); g.moveTo(p[0], p[1]); for (let k = 2; k < p.length; k += 2) g.lineTo(p[k], p[k + 1]); g.stroke(); }, e = (x: number, y: number, a: number, b: number, d = 0, f = 7) => { g.beginPath(); g.ellipse(x, y, a, b, 0, d, f); g.stroke(); };
  const taca = (a: number, fes: () => void) => { g.globalAlpha = a; g.beginPath(); fes(); g.fill(); g.globalAlpha = 1; };
  g.globalAlpha = 0.45; g.strokeRect(12, 12, 2024, 948); g.globalAlpha = 1;
  if (i === 0) { taca(0.16, () => g.ellipse(1180, 430, 620, 210, 0, 0, 7)); e(1180, 430, 620, 210); g.lineWidth = 6; e(1180, 430, 540, 160, Math.PI, 2 * Math.PI); g.lineWidth = 11; l(1500, 260, 1620, 120, 1780, 120, 1720, 330); for (const x of [900, 1060, 1220, 1380]) { taca(0.22, () => g.arc(x, 440, 58, 0, 7)); e(x, 440, 58, 58); } }
  if (i === 1) {
    taca(0.2, () => { g.moveTo(575, 390); for (const [x, y] of [[420, 400], [330, 480], [310, 620], [250, 880], [370, 880], [395, 640], [415, 530], [470, 480], [580, 480]]) g.lineTo(x, y); });
    l(575, 390, 420, 400, 330, 480, 310, 620, 250, 880); l(580, 480, 470, 480, 415, 530, 395, 640, 370, 880); e(310, 885, 110, 28); for (const y of [660, 760]) l(305 - (y - 560) * 0.18, y, 400 - (y - 560) * 0.1, y); l(720, 435, 838, 440); l(1442, 440, 1700, 430);
    // la vàlvula mestra: els dos triangles de cara, amb el volant a sobre, on la panxa s'aboca a la tromba
    const [x, y] = MESTRA; g.lineWidth = 13; for (const s of [-1, 1]) { taca(0.75, () => { g.moveTo(x, y); g.lineTo(x + s * 78, y - 56); g.lineTo(x + s * 78, y + 56); }); g.beginPath(); g.moveTo(x, y); g.lineTo(x + s * 78, y - 56); g.lineTo(x + s * 78, y + 56); g.closePath(); g.stroke(); } l(x, y, x, y - 92); e(x, y - 104, 62, 15);
  }
  if (i === 2) { g.lineWidth = 6; l(250, 74, 1800, 74); l(250, 50, 250, 98); l(1800, 50, 1800, 98); g.textAlign = 'center'; g.fillText('512 m', 1020, 50); l(1900, 220, 1900, 900); g.textBaseline = 'middle'; 'ABCD'.split('').forEach((k, n) => g.fillText(k, 900 + n * 160, 442)); g.font = '800 84px ui-monospace, monospace'; g.fillText(T.retols.draga, 1180, 730); g.font = '600 38px ui-monospace, monospace'; g.fillText(T.retols.projeccio, 1400, 910); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
/** On és la vàlvula mestra al dibuix (px, de 2048 × 972), i el senyal que s'hi encén quan els tres vidres encaixen: el cercle, la ratlla i el nom (1660). */
const MESTRA = [642, 435] as const;
function senyalMestra(): THREE.CanvasTexture {
  const c = document.createElement('canvas'); c.width = 2048; c.height = 972; const g = c.getContext('2d')!, [x, y] = MESTRA; g.strokeStyle = g.fillStyle = '#d3280a'; g.lineWidth = 16; g.lineCap = 'round';
  g.beginPath(); g.arc(x, y - 20, 138, 0, 7); g.stroke(); g.beginPath(); g.moveTo(x + 12, y + 120); g.lineTo(x + 30, y + 255); g.stroke();
  g.font = '800 66px ui-monospace, monospace'; g.textAlign = 'center'; g.fillText(T.retols.mestra, x + 60, y + 330);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
/** El mateix lloc, al món: damunt de la taula de llum. */
export const MESTRA_ON = new THREE.Vector3(9 + (MESTRA[0] / 2048) * 4, 17.3, 2.15 + (MESTRA[1] / 972) * 1.9);
