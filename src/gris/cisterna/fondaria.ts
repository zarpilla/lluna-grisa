/**
 * La fondària de l'acoblament i els vestidors de Nimbus (1672), com la dels comptadors de Cabal: poques coses al mig de la sala, separades de la paret i
 * girades, que es poden voltar; una mànega per terra, i la llum per zones (més suau que a Cabal: Nimbus és blanc i net).
 *   Acoblament: les bombones, amb la mànega que ve de la paret, i una mànega enrotllada al racó
 *   Vestidors: un banc amb roba plegada i unes botes, i el carret de la bugaderia
 */
import * as THREE from 'three/webgpu';
import type RAPIER from '@dimforge/rapier3d-compat';
import { exp, float, max, mix, positionWorld, smoothstep } from 'three/tsl';
import { fesCoses } from '../coses';
import { carregaPeces } from '../peces';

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

export async function fondaria(scene: THREE.Object3D, mon: RAPIER.World): Promise<void> {
  const { posa, tub } = fesCoses(scene, mon, (p) => llumProper(p).x), goma = new THREE.MeshStandardNodeMaterial({ color: '#202326', roughness: 0.75 });
  // (1697) els models, de Blender (models/trastos.py)
  const p = await carregaPeces('trastos', 'nimbus', ['bombones', 'bombonaTerra', 'clauParet', 'manegaRotlle', 'seient', 'carret', 'embornal']);
  // l'acoblament: tres bombones en un palet i una d'ajaguda; la mànega, de la presa de la paret a la bombona del mig, passant per terra; i la de recanvi, al racó
  posa(p.bombones, 85.2, 3.75, 0.38, 1.2, 1.5, 0.75); posa(p.bombonaTerra, 86.75, 4.35, -0.35, 1.5, 0.32, 0.34);
  p.clauParet.position.set(84.55, 0.72, 0.012); scene.add(p.clauParet);
  tub([V(84.55, 0.61, 0.087), V(84.555, 0.45, 0.092), V(84.56, 0.27, 0.14), V(84.65, 0.03, 0.4), V(85.4, 0.03, 1.1), V(85.0, 0.03, 1.8), V(84.2, 0.03, 2.3), V(84.35, 0.03, 2.95), V(84.75, 0.05, 3.2), V(84.95, 0.5, 3.36), V(85.1, 1.25, 3.5), V(85.2, 1.56, 3.64)], 0.022, goma);
  posa(p.manegaRotlle, 89.15, 0.85, 0.4, 0.95, 0.4, 0.95);
  // els vestidors: el banc amb la roba plegada i les botes, el carret de la bugaderia, i el desguàs de la rentadora, per terra
  posa(p.seient, 97.0, 3.65, -0.3, 1.95, 0.48, 0.6); posa(p.carret, 93.9, 2.95, 0.45, 1.1, 0.95, 0.68);
  tub([V(97.82, 0.35, 0.5), V(98.05, 0.2, 0.55), V(98.2, 0.028, 1.0), V(97.7, 0.028, 1.7), V(98.3, 0.028, 2.2), V(98.9, 0.028, 1.9), V(99.45, 0.03, 2.25), V(99.62, 0.0, 2.31)], 0.022, goma);
  p.embornal.position.set(99.65, 0.004, 2.32); scene.add(p.embornal);
}
/** Una partida desada d'abans podia ser on ara hi ha una d'aquestes coses: al costat, si és el cas. */
export function fora(p: { x: number; z: number }): boolean {
  if (Math.hypot(p.x - 85.4, p.z - 3.8) < 1.3 || Math.hypot(p.x - 86.75, p.z - 4.35) < 1.2 || Math.hypot(p.x - 97, p.z - 3.65) < 1.4 || Math.hypot(p.x - 93.9, p.z - 2.95) < 1) { p.z = 1.6; return true; } return false;
}
