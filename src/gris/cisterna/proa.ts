/**
 * La cabina de la Cantimplora, a la proa: una sala ovalada amb finestres tot al voltant i la consola en ferradura. El que es veu és de Blender
 * (models/proa.py: la mateixa planta i les mateixes mides); aquí hi ha el que topa, les peces que es toquen, el que es veu a fora i el que és viu de la
 * consola (i del quadre de la sala de la bomba, models/buc.py): els botons que s'encenen i s'apaguen i les pantalletes. On va cada un ho escriu proa.py a public/cisterna/llumets.json.
 */
import * as THREE from 'three/webgpu';
import { Fn, abs, atan, attribute, exp, float, floor, fract, length, max, mix, normalWorld, select, sin, smoothstep, step, time, uniform, uv, vec2, vec3 } from 'three/tsl';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Caixes } from '../caixes';
import { placa } from '../presa/sales';
import { pintaLluna } from '../lluna';
import { T } from '../veus';
import { fitxer } from '../../fitxers';

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

// ---- La planta (models/proa.py): s, metres de paret des de la porta cap a la proa; y, amunt ----
const X0 = -44, LL = 11.85, UC = 5.2, A = 5.2, EXP = 2.2, C = 3.08, Z0 = 3.1, YC = 1.2, YB = 2;
const sg = (v: number, e: number) => Math.sign(v) * Math.abs(v) ** e;
const PLANTA: [number, number, number][] = [], ACUM = [0];
for (let k = 0; k < Math.round((LL - UC) / 0.05); k++) PLANTA.push([LL - k * 0.05, 0, C]);
for (let k = 0; k <= 600; k++) { const f = Math.PI * k / 600; PLANTA.push([UC, A * sg(Math.sin(f), 2 / EXP), C * sg(Math.cos(f), 2 / EXP)]); }
for (let k = 1; k <= Math.round((LL - UC) / 0.05); k++) PLANTA.push([UC + k * 0.05, 0, -C]);
for (let i = 1; i < PLANTA.length; i++) { const [u, du, dz] = PLANTA[i], [v, dv, dw] = PLANTA[i - 1]; ACUM.push(ACUM[i - 1] + Math.hypot(v - dv - u + du, dw - dz)); }
const amplada = (y: number) => Math.max(0, 1 - Math.abs((y - YC) / YB) ** 2.6) ** (1 / 2.6);
/** El punt (s, y) de la paret. */
export function paret(s: number, y: number): THREE.Vector3 {
  s = THREE.MathUtils.clamp(s, 0, ACUM[ACUM.length - 1] - 1e-6); let i = 0; while (i < PLANTA.length - 2 && ACUM[i + 1] <= s) i++;
  const t = (s - ACUM[i]) / Math.max(1e-9, ACUM[i + 1] - ACUM[i]), [u, du, dz] = PLANTA[i].map((p, k) => p + (PLANTA[i + 1][k] - p) * t), k = amplada(y);
  return V(X0 + u - du * k, y, Z0 - dz * k);
}
/** A `s`, cap a la dreta de qui mira la paret i cap endins, en planta. */
function eixos(s: number): { dreta: THREE.Vector3; dins: THREE.Vector3 } { const dreta = paret(s - 0.02, YC).sub(paret(s + 0.02, YC)).setY(0).normalize(); return { dreta, dins: V(-dreta.z, 0, dreta.x) }; }
/** Una escena davant de la paret, a `s`: x a la dreta de qui mira cap a fora, y amunt i z cap endins. */
export function marc(s: number): THREE.Matrix4 { const { dreta, dins } = eixos(s); return new THREE.Matrix4().makeBasis(dreta, V(0, 1, 0), dins).setPosition(davant(s, 0, 0)); }
/** El punt a `d` metres de la paret, a l'alçada `y`. */
export function davant(s: number, d: number, y: number): THREE.Vector3 { return paret(s, 0.95).addScaledVector(eixos(s).dins, d).setY(y); }

/** On comença i on acaba la consola, i què en surt de la paret. */
const S0 = 2.75, S1 = 16.9, SURT = 1.0;
/** La cara de la ràdio i, a la cara, els tres selectors del filtre i l'agulla. */
const CARA = 0.479, FILTRES = [-37.52, -37.2, -36.88], FY = 1.55, AGULLA = [-36.5, 1.585];
const BUTAQUES: [number, number][] = [[-41.75, 2.2], [-41.9, 4.05]];

/** L'interruptor dels llums del sostre: a la consola, al costat del tros llis on l'epíleg posa la cosa de la Vet. */
const LLUM_S = 8.015;
/** Els llocs de la cabina que fan servir les parts: on posar-se per a la ràdio i la ruta, i on va la mà. */
export const LLOCS = { radio: V(-36.9, 1.2, 0.95), maRadio: V(-36.5, 1.4, 0.57), ruta: V(-35.5, 1.2, 0.95), llum: davant(LLUM_S, 0.98, 1.1), maLlum: davant(LLUM_S, 0.72, 1.0) };

/** Una partida desada de quan la cabina era una altra: si és on ara hi ha la consola o una butaca, al mig de la sala. */
export function foraConsola(p: { x: number; z: number }): boolean {
  if (p.x > -32.2) return false;
  const nas = X0 + UC - p.x, dins = nas > 0 ? (nas / (A - 1.35)) ** EXP + (Math.abs(p.z - Z0) / (C - 1.35)) ** EXP > 1 && (p.z < Z0 + 1.7 || nas > 1.5) : p.x < -34.6 && p.z < 1.35;
  if (!dins && !BUTAQUES.some(([x, z]) => Math.hypot(p.x - x, p.z - z) < 0.65)) return false;
  p.x = -38; p.z = 3.6; return true;
}

export type Proa = ReturnType<typeof feProa>;
export function feProa(scene: THREE.Scene, b: Caixes, peca: (scene: THREE.Object3D, geo: THREE.BufferGeometry, c: string, p: THREE.Vector3) => THREE.Mesh, toca: string) {
  // ---- El que topa: la consola, la paret de la banda de la càmera i les butaques ----
  const tram = (s0: number, s1: number, d0: number, d1: number, h: number, color: string) => {
    const a = davant(s0, d1, 0), q = davant(s1, d1, 0), m = davant((s0 + s1) / 2, (d0 + d1) / 2, 0), dreta = a.clone().sub(q);
    b.posa(m.x, 0, m.z, Math.max(dreta.length(), paret(s0, 0.95).distanceTo(paret(s1, 0.95))) + 0.02, h, d1 - d0, color, { gir: Math.atan2(-dreta.z, dreta.x) });
  };
  for (let s = S0, n = Math.round((S1 - S0) / 0.7), p = (S1 - S0) / n; s < S1 - 0.01; s += p) tram(s, s + p, 0, SURT, 1.0, '#5b626a');
  for (let s = S1; s < 21; s += 0.7) tram(s, s + 0.7, -0.3, 0.02, 3, '#7d8a78');
  for (const [x, z] of BUTAQUES) b.solta(x, 0, z, 0.6, 1.2, 0.6, '#5b626a').mesh.visible = false;

  // ---- La ràdio: els tres selectors, amb l'adhesiu de cap on ha de mirar la pota (la posició bona, FILTRE a main.ts), i l'agulla del soroll ----
  const filtre = FILTRES.map((x) => peca(scene, new THREE.BoxGeometry(0.16, 0.22, 0.05), toca, V(x, FY, CARA + 0.03)));
  ['↘', '↑', '↙'].forEach((f, i) => placa(scene, f, V(FILTRES[i], FY + 0.238, CARA + 0.003), 0.13, 0.105, { fons: '#b5a271', px: 290 }));
  const agullaSoroll = peca(scene, new THREE.BoxGeometry(0.02, 0.14, 0.01), '#f2e7c9', V(AGULLA[0], AGULLA[1], CARA + 0.015)); agullaSoroll.geometry.translate(0, 0.07, 0);
  const llumRadio = new THREE.PointLight(0x7dffb0, 0, 6, 1.6); llumRadio.position.set(-36.6, 1.4, 1.0); scene.add(llumRadio);

  // ---- L'interruptor dels llums (main.ts): una placa fosca i la tecla, que bascula ----
  const placaLlum = peca(scene, new THREE.BoxGeometry(0.115, 0.014, 0.19), '#2a2723', V(0, 0, 0)), tecla = peca(scene, new THREE.BoxGeometry(0.072, 0.036, 0.13), toca, V(0, 0, 0));
  { const g = new THREE.Group(); g.applyMatrix4(new THREE.Matrix4().multiplyMatrices(marc(LLUM_S), new THREE.Matrix4().makeRotationX(0.228)).setPosition(davant(LLUM_S, 0.7, 0.867))); scene.add(g); tecla.position.y = 0.012; g.add(placaLlum, tecla); }

  // ---- La pantalla de la ruta: la Grisa, Nimbus, i el punt que puja i baixa (les llançadores de la Kessel) ----
  const pantalla = new THREE.Mesh(new THREE.PlaneGeometry(1.28, 0.64), new THREE.MeshBasicNodeMaterial({ map: pintaRuta() })); pantalla.position.set(-35.5, 1.74, 0.468); pantalla.rotation.x = -0.12; scene.add(pantalla);
  const punt = new THREE.Mesh(new THREE.CircleGeometry(0.0095, 20), new THREE.MeshBasicNodeMaterial({ color: '#ff9632' })); pantalla.add(punt);

  // ---- A fora: les estrelles i, davant de la proa, la Grisa amb el raig de la Draga ----
  const fora = new THREE.Group(); fora.position.set(X0 + UC, 0, Z0); scene.add(fora);
  const volta = (r: number, h: number, y: number, t0: number, tl: number, map: THREE.Texture | null) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 64, 1, true, t0, tl), new THREE.MeshBasicNodeMaterial({ color: '#04060a', side: THREE.BackSide })); if (map) (m.material as THREE.MeshBasicNodeMaterial).setValues({ color: '#ffffff', map }); m.position.y = y; fora.add(m); };
  if (typeof window !== 'undefined') {
    const cel = pintaEstrelles(); cel.wrapS = THREE.RepeatWrapping; cel.repeat.x = 3; volta(62, 62, 0, 0, Math.PI * 2, cel);
    const lluna = pintaLluna(); lluna.wrapS = THREE.RepeatWrapping; lluna.repeat.x = -1; volta(60, 25, 0, 3.63 - 0.415, 0.83, lluna);      // (per dins, la textura surt del revés)
  }
  /** A quina alçada es veu el capdamunt de la Grisa: depèn de si es mira des de dalt (la càmera de la sala) o des dels ulls (l'epíleg). */
  const llunaA = (y: number) => { fora.position.y = y - 3; }; llunaA(0.6); fora.rotation.y = 0.16;

  // ---- El que és viu de la consola ----
  const ences = uniform(1); const viu = new THREE.Group(); scene.add(viu);
  /** Els botons i les pantalles (es carrega amb l'acabat). */
  const carrega = async () => { const d = await fetch(fitxer('cisterna/llumets.json')).then((r) => r.json()) as Dades; viu.add(...botons(d.botons, ences), ...pantalles(d.pantalles)); };
  /** Cada fotograma. `sostre`: quanta llum fan els llums del sostre (els botons apagats només es veuen amb aquesta). */
  const pas = (sostre: number) => { ences.value = sostre; const t = performance.now() / 1000; punt.position.set(-0.085, -0.052 + 0.075 * Math.sin(t * 0.55), 0.003); };
  return { filtre, agullaSoroll, llumRadio, tecla, pantalla, fora, llunaA, viu, carrega, pas };
}

function pintaRuta(): THREE.CanvasTexture {
  const c = document.createElement('canvas'), W = c.width = 1024, H = c.height = 512, g = c.getContext('2d')!; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; if (typeof window === 'undefined') return t;
  g.fillStyle = '#06140f'; g.fillRect(0, 0, W, H); g.strokeStyle = '#0d2b21'; g.lineWidth = 1.5;
  for (let x = 0; x < W; x += 40) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, H); g.stroke(); } for (let y = 0; y < H; y += 40) { g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); }
  const cx = 270, cy = 262, cercle = (r: number) => { g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); };
  g.shadowColor = '#5ad7a0'; g.shadowBlur = 8; g.strokeStyle = '#3a8f6b'; g.lineWidth = 2.5; for (const r of [96, 158, 214]) { cercle(r); g.stroke(); }
  g.fillStyle = '#2c6f55'; cercle(56); g.fill(); g.fillStyle = 'rgba(6,20,15,.45)'; for (const [x, y, r] of [[-18, -20, 11], [16, 8, 15], [-22, 24, 8], [24, -26, 7]]) { g.beginPath(); g.arc(cx + x, cy + y, r, 0, Math.PI * 2); g.fill(); }
  // la ruta: les quatre parades, i Nimbus, on som, al costat de la Grisa
  const P = [[2.65, 214], [1.75, 214], [1.0, 158], [-0.35, 158]].map(([a, r]) => [cx + r * Math.cos(a), cy + r * Math.sin(a)]);
  g.shadowColor = '#ff9632'; g.strokeStyle = g.fillStyle = '#ff9632'; g.lineWidth = 5; g.lineJoin = 'round'; g.beginPath(); P.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke();
  for (const [x, y] of P) { g.beginPath(); g.arc(x, y, 9, 0, Math.PI * 2); g.fill(); } g.lineWidth = 4; g.beginPath(); g.arc(P[3][0], P[3][1], 20, 0, Math.PI * 2); g.stroke();
  // el nom de la parada (text/ca.json)
  const [nom, ...mes] = T.retols.cisterna.pantalla.split('\n').map((l) => l.replace(/\s*·\s*$/, '')); g.shadowColor = '#5ad7a0'; g.textBaseline = 'alphabetic';
  const escriu = (s: string, y: number, px: number, pes: number, col: string) => { g.fillStyle = col; g.font = `${pes} ${px}px system-ui, sans-serif`; const w = g.measureText(s).width; if (w > 440) g.font = `${pes} ${px * 440 / w}px system-ui, sans-serif`; g.fillText(s, 545, y); };
  escriu(nom, 205, 104, 700, '#beffdc'); escriu(mes.join(' '), 282, 60, 500, '#5ad7a0');
  g.shadowBlur = 0; for (let k = 0; k < 9; k++) { g.fillStyle = k < 6 ? '#ff9632' : '#40260d'; g.fillRect(547 + k * 47, 330, 36, 26); } g.fillStyle = '#2c6b50'; [330, 210, 270].forEach((w, k) => g.fillRect(547, 388 + k * 26, w, 10));
  return t;
}

export function pintaEstrelles(): THREE.CanvasTexture {
  const c = document.createElement('canvas'), W = c.width = 2048, H = c.height = 1024, g = c.getContext('2d')!; let llavor = 11; const rnd = () => { llavor = (llavor * 16807) % 2147483647; return (llavor - 1) / 2147483646; };
  g.fillStyle = '#04060a'; g.fillRect(0, 0, W, H);
  for (let i = 0; i < 1500; i++) { const m = rnd() < 0.08 ? 1.7 : 0.8 + rnd() * 0.5; g.fillStyle = `rgba(${220 + rnd() * 35},${225 + rnd() * 30},255,${0.2 + rnd() * 0.7})`; g.fillRect(rnd() * W, rnd() * H, m, m); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}

interface Boto { m: number[]; c: string; w: number; h: number; rodo: boolean; r: 'fix' | 'apagat' | 'lent' | 'rapid'; f: number }
interface Pantalleta { m: number[]; w: number; h: number; img: 'ona' | 'barres' | 'radar' | 'files' }
interface Dades { botons: Boto[]; pantalles: Pantalleta[] }
/** De x, y, z i l'origen (proa.py) a una matriu. */
const matriu = (m: number[]) => new THREE.Matrix4().set(m[0], m[3], m[6], m[9], m[1], m[4], m[7], m[10], m[2], m[5], m[8], m[11], 0, 0, 0, 1);
const COLORS: Record<string, string> = { v: '#ff3b22', t: '#ff8a1e', g: '#ffd23d', r: '#4dff7c', b: '#3fa8ff', c: '#fff0d2' }, RITME = { apagat: 0, fix: 1, lent: 2, rapid: 3 };

/** Tots els botons en una malla, i les lluïssors en una altra: cada un porta el color, el ritme i la fase, i el material diu si ara és encès. */
function botons(bs: Boto[], sostre: THREE.UniformNode<'float', number>): THREE.Mesh[] {
  const amb = (g: THREE.BufferGeometry, k: Boto) => {
    const n = g.attributes.position.count, c = new THREE.Color(COLORS[k.c]), col = new Float32Array(n * 3), fase = new Float32Array(n * 2);
    for (let i = 0; i < n; i++) { c.toArray(col, i * 3); fase[i * 2] = RITME[k.r]; fase[i * 2 + 1] = k.f; }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setAttribute('fase', new THREE.BufferAttribute(fase, 2)); return g.applyMatrix4(matriu(k.m));
  };
  const cos = bs.map((k) => {
    const g = k.rodo ? new THREE.CylinderGeometry(k.w * 0.42, k.w * 0.5, 0.018, 14).rotateX(Math.PI / 2) : new THREE.BoxGeometry(k.w, k.h, 0.024), alt = k.rodo ? 0.018 : 0.024;
    if (!k.rodo) { const p = g.attributes.position; for (let i = 0; i < p.count; i++) if (p.getZ(i) > 0) p.setXY(i, p.getX(i) * 0.84, p.getY(i) * 0.82); }
    g.translate(0, 0, alt / 2); g.computeVertexNormals(); return amb(g, k);
  });
  const halo = bs.filter((k) => k.r !== 'apagat').map((k) => amb(new THREE.PlaneGeometry(Math.max(0.07, k.w * 3.4), Math.max(0.07, k.h * 3.8)).translate(0, 0, 0.027), k));
  const f: any = attribute('fase', 'vec2'), c: any = attribute('color', 'vec3');
  const ences: any = Fn(() => { const lent = step(0.5, fract((time as any).mul(0.31).add(f.y.div(12)))), rapid = step(0.5, fract((time as any).mul(1.15).add(f.y.div(4)))); return select(f.x.lessThan(0.5), float(0), select(f.x.lessThan(1.5), float(1), select(f.x.lessThan(2.5), lent, rapid))); })();
  const m = new THREE.MeshBasicNodeMaterial(), ombra: any = (normalWorld as any).y.mul(0.35).add(0.65), apagat: any = c.mul(0.17).add(0.015).mul((sostre as any).mul(0.9).add(0.1)).mul(ombra);
  m.colorNode = mix(apagat, c.mul(1.15).add(0.22).mul(ombra.mul(0.4).add(0.6)), ences);
  const h = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }), d: any = length((uv() as any).sub(0.5).mul(2));
  h.colorNode = c.mul(ences).mul(exp(d.mul(d).mul(-3.6)).mul(smoothstep(1, 0.7, d))).mul(0.42);
  return [new THREE.Mesh(mergeGeometries(cos), m), new THREE.Mesh(mergeGeometries(halo), h)];
}

/** Les pantalletes: l'ona de la ràdio, les barres, el radar i les files, dibuixades al material i sempre en marxa. */
function pantalles(ps: Pantalleta[]): THREE.Mesh[] {
  const u: any = uv(), t: any = time, fila = (x: any, k: number) => fract(sin(x.mul(12.9898).add(k)).mul(43758.5453));
  const tipus: Record<Pantalleta['img'], () => any> = {
    ona: () => {
      const g: any = max(smoothstep(0.47, 0.5, abs(fract(u.x.mul(12)).sub(0.5))), smoothstep(0.45, 0.5, abs(fract(u.y.mul(7)).sub(0.5)))), linia = (y: any, w: number) => smoothstep(w, w * 0.25, abs(u.y.sub(y)));
      const a = sin(u.x.mul(31).add(t.mul(2.1))).mul(sin(u.x.mul(7).sub(t.mul(0.7)))).mul(0.17).add(0.64), b = sin(u.x.mul(68).sub(t.mul(3.2))).mul(sin(u.x.mul(5).add(t.mul(0.4)))).mul(0.08).add(0.25);
      return vec3(0.004, 0.02, 0.014).add(vec3(0.01, 0.055, 0.04).mul(g)).add(vec3(0.16, 1.0, 0.52).mul(linia(a, 0.03))).add(vec3(1.0, 0.4, 0.05).mul(linia(b, 0.025)));
    },
    barres: () => {
      const cx = floor(u.x.mul(12)), nivell = fila(cx, 0).mul(0.45).add(0.25).add(sin(t.mul(fila(cx, 3).mul(1.6).add(0.5)).add(cx)).mul(0.2)), y = floor(u.y.mul(11)).div(11), dins = step(abs(fract(u.x.mul(12)).sub(0.5)), 0.36).mul(step(abs(fract(u.y.mul(11)).sub(0.5)), 0.34));
      const col = select(y.greaterThan(0.8), vec3(1, 0.1, 0.03), select(y.greaterThan(0.6), vec3(1, 0.45, 0.05), vec3(0.1, 0.55, 0.85)));
      return vec3(0.003, 0.012, 0.025).add(col.mul(dins).mul(mix(float(0.08), float(1), step(y, nivell))));
    },
    radar: () => {
      const p = u.sub(0.5).mul(2.1), r = length(p), a = atan(p.y, p.x).div(Math.PI * 2), cua = fract(a.add(t.mul(0.16))), rastre = exp(cua.mul(-9)).mul(step(r, 0.96));
      const cercles = [0.32, 0.64, 0.96].map((k) => smoothstep(0.018, 0.006, abs(r.sub(k)))).reduce((x: any, y: any) => max(x, y)), creu = max(smoothstep(0.012, 0.004, abs(p.x)), smoothstep(0.012, 0.004, abs(p.y))).mul(step(r, 0.96));
      const eco = (x: number, y: number) => { const f0 = Math.atan2(y, x) / (Math.PI * 2); return smoothstep(0.07, 0.03, length(p.sub(vec2(x, y)))).mul(exp(fract(float(f0).add(t.mul(0.16))).mul(-3.2))); };
      return vec3(0.022, 0.007, 0.001).add(vec3(0.85, 0.27, 0.03).mul(cercles.mul(0.5).add(creu.mul(0.22)).add(rastre.mul(0.85)))).add(vec3(1, 0.62, 0.2).mul(eco(0.35, 0.42).add(eco(-0.5, -0.2)).add(eco(0.15, -0.62))));
    },
    files: () => {
      const y = floor(u.y.mul(5)), alt = step(abs(fract(u.y.mul(5)).sub(0.5)), 0.2), marca = step(0.06, u.x).mul(step(u.x, 0.12)).mul(alt), llarg = fila(y, 7).mul(0.45).add(0.3).add(sin(t.mul(0.35).add(y.mul(2.1))).mul(0.12)), barra = step(0.18, u.x).mul(step(u.x, llarg.add(0.18))).mul(alt), tacs = step(abs(fract(u.x.mul(26)).sub(0.5)), 0.4);
      return vec3(0.003, 0.012, 0.018).add(vec3(0.08, 0.5, 0.6).mul(barra).mul(tacs)).add(select(y.equal(2), vec3(1, 0.42, 0.05), vec3(0.25, 1, 0.55)).mul(marca));
    },
  };
  const mats = Object.fromEntries((Object.keys(tipus) as Pantalleta['img'][]).map((k) => { const m = new THREE.MeshBasicNodeMaterial(), vora: any = smoothstep(0, 0.03, u.x).mul(smoothstep(1, 0.97, u.x)).mul(smoothstep(0, 0.05, u.y)).mul(smoothstep(1, 0.95, u.y)); m.colorNode = tipus[k]().mul(vora.mul(0.7).add(0.3)); return [k, m]; }));
  return ps.map((p) => { const o = new THREE.Mesh(new THREE.PlaneGeometry(p.w, p.h), mats[p.img]); o.applyMatrix4(matriu(p.m)); return o; });
}
