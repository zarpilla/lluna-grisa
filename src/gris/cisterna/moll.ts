/**
 * El moll de Nimbus (2132), la primera sala: tres portes rodones per a tres naus, i només la nostra, la del túnel (tunel.ts), ocupada. El que es veu és de
 * models/sales_nimbus.py, amb les mateixes mides; aquí hi ha el que topa i el que es veu a fora pels ulls de bou: la Cantimplora al final del túnel i els dos
 * túnels que ningú no fa servir, plegats.
 */
import { color, normalWorld } from 'three/tsl';
import * as THREE from 'three/webgpu';
import type { Caixes } from '../caixes';
import { feCantimplora } from '../cantimplora';
import { TUNEL, ULLS_MOLL } from './tunel';

/** Fins on arriba la sala (de z = 0 a z1), l'alçada, el centre de les portes i els ulls de bou. */
export const MOLL = { x0: 80, x1: 90, z1: 16, h: 4.6, portes: [3.1, 8, 12.9], ulls: ULLS_MOLL, ullY: 1.55, ullR: 0.36 } as const;
/** El passadís de Nimbus (2133), més estret i més baix que les sales. */
export const PAS = { z0: 1.35, z1: 5.05, h: 2.75 } as const;

export function feMoll(scene: THREE.Scene, b: Caixes, mur: string, ferro: string): void {
  const X0 = 79.85, X1 = 80.15, cx = (z0: number, z1: number, y0: number, y1: number) => { if (z1 > z0) b.posa(80, y0, (z0 + z1) / 2, X1 - X0, y1 - y0, z1 - z0, mur); };
  const cos = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number) => { b.solta((x0 + x1) / 2, y0, (z0 + z1) / 2, x1 - x0, y1 - y0, z1 - z0, ferro).mesh.visible = false; };
  // la paret de les portes, amb els forats de les tres portes i dels dos ulls de bou
  const forats = [...MOLL.portes.map((z) => ({ z, m: 1.5, y0: 0, y1: 2.65 })), ...MOLL.ulls.map((z) => ({ z, m: 0.45, y0: MOLL.ullY - 0.45, y1: MOLL.ullY + 0.45 }))].sort((a, c) => a.z - c.z); let z = 0;
  for (const f of forats) { cx(z, f.z - f.m, 0, MOLL.h); if (f.y0) cx(f.z - f.m, f.z + f.m, 0, f.y0); cx(f.z - f.m, f.z + f.m, f.y1, MOLL.h); z = f.z + f.m; }
  cx(z, MOLL.z1, 0, MOLL.h);
  for (const q of MOLL.portes.slice(1)) cos(79.9, 80.1, 0, 2.65, q - 1.5, q + 1.5); for (const q of MOLL.ulls) cos(79.95, 80.1, 1, 2.1, q - 0.45, q + 0.45);
  // la mànega i la canonada de sota els comptadors, els baixants, el carret (girat), les mànegues penjades i el banc
  cos(80.15, 80.78, 0, 0.6, 0, 2.1); cos(82.3, 89.85, 0, 0.9, 0, 0.42); for (const q of MOLL.portes) cos(80.15, 80.4, 0, 2.9, q - 1.66, q - 1.5); for (const q of MOLL.portes.slice(1)) cos(80.15, 80.45, 0, 0.65, q - 1.35, q - 0.9);
  b.prisma([[-0.62, -1], [0.62, -1], [0.75, 1.25], [-0.62, 0.75]], 86.9, 0, 9.5, 1.35, 0.42);
  cos(89.35, 89.85, 0, 1.9, 6.85, 9.2); cos(85.5, 87.7, 0, 0.5, 15.35, 16);
  // (la càmera és lliure: que no travessi la corba de dalt)
  for (const [d, y] of [[0.35, 3.75], [0.8, 4.05], [1.4, 4.35]]) { cos(80.15, 80.15 + d, y, MOLL.h, 0, MOLL.z1); cos(89.85 - d, 89.85, y, MOLL.h, 0, MOLL.z1); }
}

/** El que es veu a fora. La nau arriba tard (és gran i només es veu pels vidres): no s'espera. */
export function foraMoll(scene: THREE.Scene): THREE.Group {
  const g = new THREE.Group(); scene.add(g);
  // els túnels: el nostre, per fora, i els dos plegats com un acordió, amb el cèrcol de la punta
  // (sense llum d'escena: el sol ve de dalt, i per sota només hi arriba la claror de la Grisa)
  const mat = (c: string) => { const m = new THREE.MeshBasicNodeMaterial(); m.colorNode = color(c).mul(normalWorld.y.mul(0.5).add(0.5).pow(1.6).mul(0.85).add(0.1)); return m; };
  const lona = mat('#5f523d'), fosca = mat('#3b3326'), cercol = mat('#4a4e52');
  const anell = (x: number, z: number, r: number, l: number, m: THREE.Material) => { const o = new THREE.Mesh(new THREE.CylinderGeometry(r, r, l, 40, 1, true).rotateZ(Math.PI / 2), m); o.position.set(x, TUNEL.y, z); g.add(o); };
  anell(60, TUNEL.z, 1.66, 39.2, lona); for (let x = 41.5; x < 79; x += 2.5) anell(x, TUNEL.z, 1.74, 0.2, cercol);
  for (const z of MOLL.portes.slice(1)) { for (let k = 0; k < 7; k++) { anell(79.35 - k * 0.3, z, 1.72, 0.16, lona); anell(79.2 - k * 0.3, z, 1.58, 0.16, fosca); } const t = new THREE.Mesh(new THREE.CircleGeometry(1.74, 40).rotateY(-Math.PI / 2), cercol); t.position.set(77.1, TUNEL.y, z); g.add(t); }
  // els vidres
  const vidre = new THREE.MeshBasicNodeMaterial({ color: '#9fb4ba', transparent: true, opacity: 0.03, depthWrite: false });
  for (const z of MOLL.ulls) { const o = new THREE.Mesh(new THREE.CircleGeometry(MOLL.ullR, 40).rotateY(Math.PI / 2), vidre); o.position.set(80, MOLL.ullY, z); g.add(o); }
  void feCantimplora(1024).then(({ grup }) => { grup.position.set(32.7, TUNEL.y, TUNEL.z + 5.5); grup.rotation.y = Math.PI; g.add(grup); });
  return g;
}
