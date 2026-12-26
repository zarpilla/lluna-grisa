/** Els llocs que es recorden del congost, de Cabal a la presa (1637): la boca de Cabal, el pont vell, la canonada, l'arc i la roca encallada del pas
 *  estret. Els models són a models/congost.py, i el terreny, a vall.ts. Els cossos són caixes senzilles amb les mateixes mides: l'estabilitzador de la
 *  guarda (vol.ts) els veu i els esquiva. ?congost=caixes: es veuen els cossos en lloc dels models. */
import * as THREE from 'three/webgpu';
import RAPIER from '@dimforge/rapier3d-compat';
import { carregaGlb } from './glb';
import { textures } from './textures';
import { alCongost, alEsquerda, CABAL } from './vall';
import { carregaPeces } from './peces';
import type { Balisa } from './vol';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
/** On és cada cosa, en trams del riu. */
export const LLOCS_CONGOST = { boca: CABAL + 0.5, pont: 20.05, canonada: 18, arc: 17, estret: 15 };
/** (1688) Els semàfors de la Kessel, a la ruta revisada: penjats de l'arc i de la roca encallada. I les roques encallades de l'esquerda: el tram, l'alçada i la mida. */
export const SEMAFORS = [LLOCS_CONGOST.arc, LLOCS_CONGOST.estret];
const FALQUES: [number, number, number, number][] = [[6.55, 34, 0.85, 0.3], [4.75, 31, 0.72, 2.6], [1.3, 35, 0.9, 1.2]];
/** De metres del lloc (x de banda a banda, y des del fons, z riu amunt, cap a la presa) a la vall. */
export const alLloc = (i: number, p = alCongost(i)): THREE.Matrix4 => { const z = V(-p.ux, 0, -p.uz), y = V(0, 1, 0); return new THREE.Matrix4().makeBasis(V().crossVectors(y, z), y, z).setPosition(p.x, p.y, p.z); };

/** La sortida de Cabal, i les balises: on toca girar, i als llocs que es recorden. */
const sortida = alCongost(CABAL); export const SURT_CABAL = { x: sortida.x, z: sortida.z, gir: Math.atan2(-sortida.ux, -sortida.uz) + Math.PI };
const ALTRES: Record<number, Balisa['altra']> = Object.fromEntries([[17, 6], [16, 3], [15, 1.1]].map(([i, e]) => { const p = alEsquerda(e); return [i, { x: p.x, z: p.z, alt: 12 }]; }));
export const RUTA_CONGOST: Balisa[] = [21, 20.05, 19, 18, 17, 16, 15, 14, 13, 12, 10.9, 9.8].map((i) => { const p = alCongost(i); return { x: p.x, z: p.z, alt: i === 15 ? 15 : 12, llarg: true, altra: ALTRES[i] }; });

/** Un semàfor de la Kessel (models/semafor.py): el llum vermell i el verd, i el seu halo. */
export class Semafor {
  verd = false; private llums: THREE.MeshBasicNodeMaterial[]; private halo: THREE.Sprite; readonly pos = V(); readonly cap = V();
  constructor(grup: THREE.Object3D, readonly tram: number) {
    const M = alLloc(tram); this.cap.setFromMatrixColumn(M, 2); this.pos.setFromMatrixPosition(M); this.llums = ['#ff2a14', '#35ff7a'].map((c) => new THREE.MeshBasicNodeMaterial({ color: c, fog: false }));
    const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d')!, r = x.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, '#fff'); r.addColorStop(0.25, '#fff8'); r.addColorStop(1, '#0000'); x.fillStyle = r; x.fillRect(0, 0, 64, 64);
    this.halo = new THREE.Sprite(new THREE.SpriteNodeMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, opacity: 0.7 })); this.halo.scale.setScalar(9); this.halo.renderOrder = 6; grup.add(this.halo);
    void carregaPeces('semafor', 'semafor', ['semafor', 'vermell', 'verd']).then((p) => { for (const n of ['semafor', 'vermell', 'verd']) { const o = p[n]; if (n !== 'semafor') { o.material = this.llums[n === 'verd' ? 1 : 0]; o.castShadow = false; } o.applyMatrix4(M); grup.add(o); } });
    this.posa(false);
  }
  posa(verd: boolean): void {
    this.verd = verd; this.llums[0].color.set('#ff2a14').multiplyScalar(verd ? 0.03 : 1.5); this.llums[1].color.set('#35ff7a').multiplyScalar(verd ? 1.4 : 0.02);
    (this.halo.material as THREE.SpriteNodeMaterial).color.set(verd ? '#35ff7a' : '#ff2a14'); this.halo.position.copy(this.pos).addScaledVector(this.cap, -1.8).setY(this.pos.y + (verd ? 25.2 : 28.4));
  }
  /** Quant falta per arribar-hi (negatiu, ja s'hi ha passat), o null si s'és en un altre lloc del congost. */
  falta(p: THREE.Vector3): number | null { const d = p.clone().sub(this.pos).setY(0), s = -d.dot(this.cap); return d.length() < 170 && Math.abs(d.x * this.cap.z - d.z * this.cap.x) < 45 + Math.max(0, s) * 0.6 ? s : null; }
}

export class Congost {
  semafors: Semafor[] = [];
  readonly grup = new THREE.Group(); private mat = new THREE.MeshStandardNodeMaterial({ color: '#8b8f92', roughness: 0.9 });
  constructor(fora: THREE.Object3D, private mon: RAPIER.World) { fora.add(this.grup); }
  /** Els models, cadascun al seu lloc. `roca`: el material del terreny, per a l'arc i la roca encallada. */
  async acaba(roca: THREE.Material): Promise<void> {
    this.grup.clear(); const L = LLOCS_CONGOST, glb = await carregaGlb.loadAsync('congost/congost.glb');
    const mat = async (a: string) => { const [map, normalMap, roughnessMap, aoMap] = await Promise.all([textures.carrega(`congost/${a}.webp`, true), ...['n', 'r', 'o'].map((k) => textures.carrega(`congost/${a}_${k}.webp`, false))]); for (const t of [map, normalMap]) t.anisotropy = 8; return new THREE.MeshStandardNodeMaterial({ map, normalMap, roughnessMap, aoMap, metalness: 0.05 }); };
    const llum = new THREE.MeshBasicNodeMaterial({ color: new THREE.Color(1.5, 1.35, 1.05) }), boca = await mat('boca');
    for (const [n, i, m] of [['pont', L.pont, await mat('pont')], ['canonada', L.canonada, await mat('canonada')], ['boca', L.boca, boca], ['llums_boca', L.boca, llum], ['arc', L.arc, roca], ['falca', L.estret, roca]] as const) {
      const o = glb.scene.getObjectByName(n) as THREE.Mesh; o.removeFromParent(); o.material = m; o.applyMatrix4(alLloc(i)); if (n === 'falca') o.applyMatrix4(new THREE.Matrix4().makeTranslation(0, 41, 0));
      o.castShadow = o.receiveShadow = m !== llum; this.grup.add(o);
      if (n === 'falca') for (const f of FALQUES) { const q = o.clone(); q.matrix.copy(this.falca(f)); q.matrix.decompose(q.position, q.quaternion, q.scale); this.grup.add(q); }
    }
    this.semafors = SEMAFORS.map((i) => new Semafor(this.grup, i));
  }
  private falca([i, y, k, gir]: (typeof FALQUES)[number]): THREE.Matrix4 { return alLloc(i, alEsquerda(i)).multiply(new THREE.Matrix4().makeTranslation(0, y, 0)).multiply(new THREE.Matrix4().makeRotationY(gir > 1 ? Math.PI + gir * 0.1 : gir)).multiply(new THREE.Matrix4().makeScale(k, k, k)); }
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
    for (const i of SEMAFORS) this.caixa(i, [0, 27, 0], [3.6, 7.5, 2]);
    for (const [i, y, k] of FALQUES) this.caixa(i, [0, y, 0], [34 * k, 15 * k, 16 * k], 0, alLloc(i, alEsquerda(i)));
    // l'arc de roca
    for (let k = 0; k < 9; k++) { const a = Math.PI * (k + 0.5) / 9; this.caixa(arc, [Math.cos(a) * 36, 6 + Math.sin(a) * 34, 0], [17, 13, 13], a + Math.PI / 2); }
  }
  private caixa(i: number, c: number[], m: number[], gir = 0, on = alLloc(i)): void {
    const M = on.multiply(new THREE.Matrix4().makeTranslation(c[0], c[1], c[2])).multiply(new THREE.Matrix4().makeRotationZ(gir)), o = new THREE.Mesh(new THREE.BoxGeometry(m[0], m[1], m[2]), this.mat);
    o.applyMatrix4(M); o.castShadow = o.receiveShadow = true; this.grup.add(o);
    this.mon.createCollider(RAPIER.ColliderDesc.cuboid(m[0] / 2, m[1] / 2, m[2] / 2).setTranslation(o.position.x, o.position.y, o.position.z).setRotation(o.quaternion));
  }
}
