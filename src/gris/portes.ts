/**
 * L'acabat de les peces que es mouen a Nimbus i a Cabal (models/portes.py): les portes corredisses, la comporta de l'hangar, el pal de nivell de la 6 i les
 * comportes i rodes del canal (1626, 1631). El joc continua movent els objectes de three; el model hi penja, i la G ensenya les formes grises.
 */
import * as THREE from 'three/webgpu';
import { carregaPeces } from './peces';

/** Quina peça, de quin objecte penja (i on), i les formes grises que substitueix (elles i tot el que en penja). */
export interface Vestit { nom: string; pare: THREE.Object3D; pos?: THREE.Vector3; grisos: THREE.Object3D[] }

const bones: THREE.Object3D[] = [], grises = new Map<THREE.Mesh, THREE.Material | THREE.Material[]>();
const res = new THREE.MeshBasicMaterial(); res.visible = false;
let bo = !new URLSearchParams(location.search).has('gris');
// (les grises no s'amaguen amb `visible`, que és el que fa servir el joc per treure una porta: se'ls canvia el material)
const posa = (): void => { for (const o of bones) o.visible = bo; for (const [m, mat] of grises) m.material = bo ? res : mat; };
if (typeof window !== 'undefined') window.addEventListener('keydown', (v) => { if (v.code === 'KeyG' && !v.repeat) { bo = !bo; posa(); } });

export function vesteix(atles: 'porta' | 'hangar' | 'canal', llista: Vestit[]): void {
  void carregaPeces('portes', atles, [...new Set(llista.map((v) => v.nom))]).then((p) => {
    for (const { nom, pare, pos, grisos } of llista) {
      for (const g of grisos) g.traverse((o) => { if (o instanceof THREE.Mesh) grises.set(o, o.material); });
      const o = p[nom].clone(); if (pos) o.position.copy(pos); pare.add(o); bones.push(o);
    }
    posa();
  });
}
