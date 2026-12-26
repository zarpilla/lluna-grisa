/**
 * La fondària de l'acoblament i els vestidors de Nimbus (1672), com la dels comptadors de Cabal: poques coses al mig de la sala, separades de la paret i
 * girades, que es poden voltar; una mànega per terra, i la llum per zones (més suau que a Cabal: Nimbus és blanc i net).
 *   Acoblament: les bombones, amb la mànega que ve de la paret, i una mànega enrotllada al racó
 *   Vestidors: un banc amb roba plegada i unes botes, i el carret de la bugaderia
 */
import * as THREE from 'three/webgpu';
import type RAPIER from '@dimforge/rapier3d-compat';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { exp, float, max, mix, mx_noise_float, positionLocal, positionWorld, smoothstep, vec3 } from 'three/tsl';
import { fesCoses } from '../coses';
import { banc } from './mobles';

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
/** Els llums del sostre de les dues sales (models/cisterna.py; public/cisterna/llum.json). */
const LLUMS = [83, 87.5, 93, 96.5, 100], LLUM_Z = 3.1;

/** Quanta llum arriba a cada punt: un bassal sota cada llum i penombra als racons. Fora d'aquestes dues sales, 1. */
export const bassals = () => {
  const p = positionWorld, dz = p.z.sub(LLUM_Z).mul(0.55); let k: any = float(0);
  for (const x of LLUMS) { const dx = p.x.sub(x); k = max(k, exp(dx.mul(dx).add(dz.mul(dz)).div(-3.2))); }
  return mix(float(1), k.mul(0.72).add(0.38), smoothstep(79.9, 80, p.x).mul(smoothstep(102.1, 102, p.x)));
};
/** El mateix, per al focus que il·lumina la Vet i els objectes: el llum més pròxim i quant en fa. */
export function llumProper(p: THREE.Vector3): { x: number; k: number } {
  const x = LLUMS.reduce((a, b) => (Math.abs(b - p.x) < Math.abs(a - p.x) ? b : a)), dx = p.x - x, dz = (p.z - LLUM_Z) * 0.55; return { x, k: 0.6 + 0.5 * Math.exp((dx * dx + dz * dz) / -3.2) };
}

export function fondaria(scene: THREE.Object3D, mon: RAPIER.World): void {
  const { posa, tub } = fesCoses(scene, mon, (p) => llumProper(p).x);
  const peca = (g: THREE.Object3D, geo: THREE.BufferGeometry, m: THREE.Material, p: THREE.Vector3, r?: THREE.Euler) => { const o = new THREE.Mesh(geo, m); o.position.copy(p); if (r) o.rotation.copy(r); o.castShadow = o.receiveShadow = true; g.add(o); return o; };
  const mat = (c: string, roughness: number, metalness = 0) => new THREE.MeshStandardNodeMaterial({ color: c, roughness, metalness });
  /** Pintura gastada: el color, i a clapes, el metall de sota. */
  const pintura = (c: string) => { const m = mat(c, 0.5, 0.15), a = new THREE.Color(c), b = new THREE.Color('#5b5049'), n: any = mx_noise_float(positionLocal.mul(vec3(9, 5, 9))).add(mx_noise_float(positionLocal.mul(34)).mul(0.5)); m.colorNode = mix(vec3(a.r, a.g, a.b).mul(n.mul(0.1).add(0.95)), vec3(b.r, b.g, b.b), smoothstep(0.42, 0.52, n)) as any; return m; };
  const ferro = mat('#4a5056', 0.5, 0.5), llauto = mat('#a8803c', 0.35, 0.8), goma = mat('#202326', 0.75), fusta = mat('#5f4c36', 0.85);

  // ---- L'acoblament ----
  // les bombones: tres de dretes en un palet, lligades amb una cadena, i una d'ajaguda al davant
  const perfil = [[0, 0.02], [0.13, 0], [0.155, 0.03], [0.155, 1.12], [0.145, 1.2], [0.11, 1.27], [0.055, 1.32], [0.045, 1.38], [0, 1.38]].map(([r, y]) => new THREE.Vector2(r, y));
  const cos = new THREE.LatheGeometry(perfil, 32), franja = new THREE.CylinderGeometry(0.157, 0.157, 0.12, 32, 1, true);
  const bombona = (color: string, banda: string) => {
    const g = new THREE.Group(); peca(g, cos, pintura(color), V(0, 0, 0)); peca(g, franja, mat(banda, 0.55), V(0, 0.98, 0));
    peca(g, new THREE.CylinderGeometry(0.03, 0.035, 0.12, 12), llauto, V(0, 1.43, 0)); peca(g, new THREE.CylinderGeometry(0.018, 0.018, 0.09, 10), llauto, V(0.05, 1.43, 0), new THREE.Euler(0, 0, Math.PI / 2));
    peca(g, new THREE.TorusGeometry(0.05, 0.011, 8, 20), ferro, V(0, 1.51, 0), new THREE.Euler(Math.PI / 2, 0, 0)); peca(g, new THREE.BoxGeometry(0.1, 0.012, 0.014), ferro, V(0, 1.51, 0)); return g;
  };
  const palet = new THREE.Group();
  for (let k = 0; k < 5; k++) peca(palet, new RoundedBoxGeometry(1.15, 0.025, 0.12, 1, 0.006), fusta, V(0, 0.125, -0.3 + k * 0.15)); for (const x of [-0.5, 0, 0.5]) peca(palet, new THREE.BoxGeometry(0.09, 0.11, 0.72), fusta, V(x, 0.056, 0));
  ([['#7f8788', '#a8873a', -0.35, 0.03], ['#48616b', '#e6dfcd', 0.0, -0.09], ['#7f8788', '#a8873a', 0.34, 0.06]] as const).forEach(([c, b, x, z], i) => { const o = bombona(c, b); o.position.set(x, 0.138, z); o.rotation.y = i * 1.9; palet.add(o); });
  { const p = [V(-0.52, 0.95, 0.03), V(-0.36, 0.93, 0.2), V(0, 0.88, 0.13), V(0.35, 0.93, 0.23), V(0.51, 0.95, 0.06), V(0.3, 0.95, -0.16), V(0, 0.95, -0.26), V(-0.35, 0.95, -0.15)]; peca(palet, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(p, true), 80, 0.011, 6, true), ferro, V(0, 0, 0)); }
  posa(palet, 85.2, 3.75, 0.38, 1.2, 1.5, 0.75);
  const sola = new THREE.Group(), aj = bombona('#48616b', '#e6dfcd'); aj.rotation.z = Math.PI / 2; aj.position.set(0.7, 0.157, 0); sola.add(aj); for (const x of [-0.35, 0.35]) peca(sola, new THREE.BoxGeometry(0.1, 0.06, 0.09), fusta, V(x, 0.03, 0.17));
  posa(sola, 86.75, 4.35, -0.35, 1.5, 0.32, 0.34);
  // la mànega, de la clau de la paret a la bombona del mig, passant per terra
  peca(scene, new THREE.CylinderGeometry(0.05, 0.05, 0.05, 16), llauto, V(84.55, 0.62, 0.06), new THREE.Euler(Math.PI / 2, 0, 0)); peca(scene, new THREE.TorusGeometry(0.06, 0.012, 8, 20), mat('#a5432f', 0.5), V(84.55, 0.62, 0.13));
  tub([V(84.55, 0.58, 0.1), V(84.56, 0.3, 0.14), V(84.65, 0.035, 0.4), V(85.4, 0.035, 1.1), V(85.0, 0.035, 1.8), V(84.2, 0.035, 2.3), V(84.35, 0.035, 2.95), V(84.75, 0.05, 3.2), V(84.95, 0.5, 3.36), V(85.1, 1.25, 3.5), V(85.2, 1.57, 3.64)], 0.026, goma);
  // la mànega de recanvi, enrotllada al racó, amb un cap que s'escapa
  const rotlles = new THREE.Group();
  { const ps: THREE.Vector3[] = []; for (let k = 0; k <= 200; k++) { const a = k / 200 * Math.PI * 2 * 11, t = k / 200, r = 0.33 + 0.05 * Math.sin(a * 0.37) + 0.025 * Math.sin(a * 1.13); ps.push(V(Math.cos(a) * r + 0.03 * Math.sin(a * 0.21), 0.03 + t * 0.3 + 0.012 * Math.sin(a * 2.3), Math.sin(a) * r)); } ps.unshift(V(-0.75, 0.03, 0.75), V(-0.3, 0.03, 0.72), V(0.2, 0.03, 0.45)); peca(rotlles, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(ps), 700, 0.026, 7), mat('#4a4132', 0.8), V(0, 0, 0)); }
  posa(rotlles, 89.15, 0.85, 0.4, 0.8, 0.4, 0.8);

  // ---- Els vestidors ----
  const tela = (c: string) => { const m = mat(c, 0.95), a = new THREE.Color(c), n: any = mx_noise_float(positionLocal.mul(vec3(14, 30, 14))); m.colorNode = vec3(a.r, a.g, a.b).mul(n.mul(0.14).add(0.95)) as any; return m; }, gris = tela('#5f6362'), clar = tela('#74776f');
  const seient = new THREE.Group(); banc(seient as unknown as THREE.Scene, -0.95, 0.95, -0.27, 0.27, 0.45);
  // roba plegada, i les botes de qui la va deixar
  for (const [y, w, d, r, m] of [[0.485, 0.46, 0.36, 0.04, gris], [0.55, 0.44, 0.34, -0.05, gris], [0.605, 0.4, 0.33, 0.1, clar]] as const) peca(seient, new RoundedBoxGeometry(w, 0.075, d, 3, 0.034), m, V(-0.45, y, 0), new THREE.Euler(0, r, 0));
  const bota = (x: number, z: number, gir: number, cau = 0) => { const g = new THREE.Group(), m = mat('#2b2825', 0.6); peca(g, new THREE.CylinderGeometry(0.062, 0.052, 0.27, 18, 1, true), m, V(0, 0.19, -0.05)).material = Object.assign(m.clone(), { side: THREE.DoubleSide }); peca(g, new RoundedBoxGeometry(0.105, 0.09, 0.27, 4, 0.042), m, V(0, 0.062, 0.03)); peca(g, new RoundedBoxGeometry(0.11, 0.022, 0.28, 2, 0.01), goma, V(0, 0.011, 0.03)); g.position.set(x, cau ? 0.055 : 0, z); g.rotation.set(0, gir, cau); seient.add(g); };
  bota(0.35, 0.42, 0.2); bota(0.6, 0.46, 0.9, Math.PI / 2);
  posa(seient, 97.0, 3.65, -0.3, 1.95, 0.48, 0.6);
  // el carret de la bugaderia: el marc de tub, la bossa de lona i la roba que en surt
  const carret = new THREE.Group(), lona = tela('#8c846f'), M = 0.46, D = 0.3, ALT = 0.8;
  for (const x of [-M, M]) for (const z of [-D, D]) { peca(carret, new THREE.CylinderGeometry(0.014, 0.014, ALT - 0.1, 10), ferro, V(x, 0.1 + (ALT - 0.1) / 2, z)); peca(carret, new THREE.CylinderGeometry(0.045, 0.045, 0.028, 16), goma, V(x, 0.045, z), new THREE.Euler(0, 0, Math.PI / 2)); }
  for (const y of [0.12, ALT]) { for (const z of [-D, D]) peca(carret, new THREE.CylinderGeometry(0.014, 0.014, M * 2, 10), ferro, V(0, y, z), new THREE.Euler(0, 0, Math.PI / 2)); for (const x of [-M, M]) peca(carret, new THREE.CylinderGeometry(0.014, 0.014, D * 2, 10), ferro, V(x, y, 0), new THREE.Euler(Math.PI / 2, 0, 0)); }
  { const b = new RoundedBoxGeometry(M * 2 - 0.03, 0.56, D * 2 - 0.03, 5, 0.07), p = b.attributes.position; for (let i = 0; i < p.count; i++) { const k = 1 - 0.1 * Math.max(0, 0.28 - p.getY(i)) / 0.56 * 2; p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); } b.computeVertexNormals(); peca(carret, b, lona, V(0, 0.5, 0)); }
  ([[-0.22, 0.06, 0.24, gris], [0.12, -0.05, 0.27, clar], [0.26, 0.09, 0.19, gris], [-0.05, 0.1, 0.18, clar]] as const).forEach(([x, z, r, m], i) => { const g = new THREE.IcosahedronGeometry(r, 5), p = g.attributes.position; for (let k = 0; k < p.count; k++) { const q = V(p.getX(k), p.getY(k), p.getZ(k)), s = 1 + 0.1 * Math.sin(q.x * 31 + i) * Math.sin(q.z * 27 + i * 2) + 0.05 * Math.sin(q.y * 50 + q.x * 22); p.setXYZ(k, q.x * s, q.y * s * 0.5, q.z * s * 0.85); } g.computeVertexNormals(); peca(carret, g, m, V(x, 0.8, z)); });
  peca(carret, new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V(0.2, 0.86, 0.1), V(0.24, 0.84, 0.29), V(0.25, 0.7, 0.35), V(0.23, 0.42, 0.35)]), 20, 0.045, 10), gris, V(0, 0, 0));
  posa(carret, 93.9, 2.95, 0.45, 1.0, 0.85, 0.68);
  // el desguàs de la rentadora, per terra
  tub([V(98.02, 0.35, 0.5), V(98.18, 0.2, 0.55), V(98.2, 0.03, 1.0), V(97.7, 0.03, 1.7), V(98.3, 0.03, 2.2), V(98.9, 0.03, 1.9), V(99.6, 0.03, 2.3)], 0.024, goma);
  peca(scene, new THREE.CylinderGeometry(0.13, 0.13, 0.012, 24), ferro, V(99.65, 0.008, 2.32));
}
/** Una partida desada d'abans podia ser on ara hi ha una d'aquestes coses: al costat, si és el cas. */
export function fora(p: { x: number; z: number }): boolean {
  if (Math.hypot(p.x - 85.4, p.z - 3.8) < 1.3 || Math.hypot(p.x - 86.75, p.z - 4.35) < 1.2 || Math.hypot(p.x - 97, p.z - 3.65) < 1.4 || Math.hypot(p.x - 93.9, p.z - 2.95) < 1) { p.z = 1.6; return true; } return false;
}
