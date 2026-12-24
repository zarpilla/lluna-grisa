/** Els llocs que es recorden del congost, de Cabal a la presa (1637): la boca de Cabal, el pont vell, la canonada, l'arc i la roca encallada del pas
 *  estret. Els models són a models/congost.py, i el terreny, a vall.ts. Els cossos són caixes senzilles amb les mateixes mides: l'estabilitzador de la
 *  guarda (vol.ts) els veu i els esquiva. ?congost=caixes: es veuen els cossos en lloc dels models. */
import * as THREE from 'three/webgpu';
import RAPIER from '@dimforge/rapier3d-compat';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { textures } from './textures';
import { alCongost, CABAL } from './vall';
import type { Balisa } from './vol';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
/** On és cada cosa, en trams del riu. */
export const LLOCS_CONGOST = { boca: CABAL + 0.5, pont: 20.05, canonada: 18, arc: 17, estret: 15 };
/** De metres del lloc (x de banda a banda, y des del fons, z riu amunt, cap a la presa) a la vall. */
export const alLloc = (i: number): THREE.Matrix4 => { const p = alCongost(i), z = V(-p.ux, 0, -p.uz), y = V(0, 1, 0); return new THREE.Matrix4().makeBasis(V().crossVectors(y, z), y, z).setPosition(p.x, p.y, p.z); };

/** La sortida de Cabal, i les balises: on toca girar, i als llocs que es recorden. */
const sortida = alCongost(CABAL); export const SURT_CABAL = { x: sortida.x, z: sortida.z, gir: Math.atan2(-sortida.ux, -sortida.uz) + Math.PI };
export const RUTA_CONGOST: Balisa[] = [21, 20.05, 19, 18, 17, 16, 15, 14, 13, 12, 10.9, 9.8].map((i) => { const p = alCongost(i); return { x: p.x, z: p.z, alt: i === 15 ? 15 : 12, llarg: true }; });

export class Congost {
  readonly grup = new THREE.Group(); private mat = new THREE.MeshStandardNodeMaterial({ color: '#8b8f92', roughness: 0.9 });
  constructor(fora: THREE.Object3D, private mon: RAPIER.World) { fora.add(this.grup); }
  /** Els models, cadascun al seu lloc. `roca`: el material del terreny, per a l'arc i la roca encallada. */
  async acaba(roca: THREE.Material): Promise<void> {
    this.grup.clear(); const L = LLOCS_CONGOST, glb = await new GLTFLoader().loadAsync('congost/congost.glb');
    const mat = async (a: string) => { const [map, normalMap, roughnessMap, aoMap] = await Promise.all([textures.carrega(`congost/${a}.webp`, true), ...['n', 'r', 'o'].map((k) => textures.carrega(`congost/${a}_${k}.webp`, false))]); for (const t of [map, normalMap]) t.anisotropy = 8; return new THREE.MeshStandardNodeMaterial({ map, normalMap, roughnessMap, aoMap, metalness: 0.05 }); };
    const llum = new THREE.MeshBasicNodeMaterial({ color: new THREE.Color(1.5, 1.35, 1.05) }), boca = await mat('boca');
    for (const [n, i, m] of [['pont', L.pont, await mat('pont')], ['canonada', L.canonada, await mat('canonada')], ['boca', L.boca, boca], ['llums_boca', L.boca, llum], ['arc', L.arc, roca], ['falca', L.estret, roca]] as const) {
      const o = glb.scene.getObjectByName(n) as THREE.Mesh; o.removeFromParent(); o.material = m; o.applyMatrix4(alLloc(i)); if (n === 'falca') o.applyMatrix4(new THREE.Matrix4().makeTranslation(0, 41, 0));
      o.castShadow = o.receiveShadow = m !== llum; this.grup.add(o);
    }
  }
  /** Els cossos (i les caixes grises). */
  async carrega(): Promise<void> {
    const { boca, pont, canonada, arc } = LLOCS_CONGOST;
    // la boca de Cabal: el mur, amb la porta gran oberta al mig
    for (const s of [-1, 1]) this.caixa(boca, [s * 44, 22, -4], [52, 60, 6]); this.caixa(boca, [0, 40, -4], [38, 24, 6]);
    // el pont vell: el tauler, les baranes i les piles (l'arcada del mig, prou ampla)
    this.caixa(pont, [0, 33, 0], [110, 2.2, 6]); for (const s of [-1, 1]) { this.caixa(pont, [0, 35, s * 2.8], [110, 1.2, 0.3]); this.caixa(pont, [s * 20, 14, 0], [4.5, 38, 5]); }
    // la canonada de la Confraria, que travessa baixa: s'hi passa per sobre o per sota
    this.caixa(canonada, [0, 25, 0], [100, 2.4, 2.4]); for (const s of [-1, 1]) this.caixa(canonada, [s * 17, 11, 0], [1.6, 28, 1.6]);
    this.caixa(LLOCS_CONGOST.estret, [0, 41, 0], [34, 15, 16]);
    // l'arc de roca
    for (let k = 0; k < 9; k++) { const a = Math.PI * (k + 0.5) / 9; this.caixa(arc, [Math.cos(a) * 36, 6 + Math.sin(a) * 34, 0], [17, 13, 13], a + Math.PI / 2); }
  }
  private caixa(i: number, c: number[], m: number[], gir = 0): void {
    const M = alLloc(i).multiply(new THREE.Matrix4().makeTranslation(c[0], c[1], c[2])).multiply(new THREE.Matrix4().makeRotationZ(gir)), o = new THREE.Mesh(new THREE.BoxGeometry(m[0], m[1], m[2]), this.mat);
    o.applyMatrix4(M); o.castShadow = o.receiveShadow = true; this.grup.add(o);
    this.mon.createCollider(RAPIER.ColliderDesc.cuboid(m[0] / 2, m[1] / 2, m[2] / 2).setTranslation(o.position.x, o.position.y, o.position.z).setRotation(o.quaternion));
  }
}
