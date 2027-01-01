/**
 * Les zones soltes de la vall amb l'acabat definitiu: la Llavor clavada a la falda, amb el solc (models/nau.py), la presa
 * (models/presa.py), l'entrada i els patis del poble (models/poble.py) i l'embarcador (models/moll.py). Substitueixen les caixes de lloc.ts (tecla G).
 */
import * as THREE from 'three/webgpu';
import RAPIER from '@dimforge/rapier3d-compat';
import { carregaGlb } from './glb';
import { abs, attribute, cos, max, mix, mx_noise_float, positionWorld, sin, smoothstep, sub, texture, uv, vec2 } from 'three/tsl';
import type { Acabat } from './acabat';
import type { Lloc } from './lloc';
import { CASA, MOLL, NAU, PILA, PRESA, SOLC } from './mides';
import { GIR_PRESA } from './vall';
import { Antena } from './antena';
import type { Bici, Peca } from './bici';
import type { Moto, PecaMoto } from './moto';
import { Escola, PECES_ESCOLA, GIR_ESCOLA, aEscola, type PecaEscola } from './escola';
import type { Barca } from './barca';
import { Maleta } from './maleta';
import { Mesurador } from './mesurador';
import { Racons, type Raco } from './racons';
import { fesFites } from './fites';
import type { Atmosfera } from '../atmosfera';
import { carregaPeces } from './peces';
import { Registre } from './registre';
import { POSE } from './salt';
import { textures } from './textures';

/** On és el contacte de la Llavor (coordenades de nau.py): al casc, entre el nom i la cabina, a l'alçada del pit. Abans el punt era al ventre, sense res dibuixat, i l'Iri s'ajupia per engegar. */
export const CONTACTE = new THREE.Vector3(-0.83, 0.603, -1.74);
/** El botó taronja d'engegar, amb la placa i l'anella: penja de la nau (i se'n va amb ella a l'acte 4), amb la mateixa POSE que nau.py. */
function contacte(): THREE.Group {
  const g = new THREE.Group(), V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z), n = V(-0.753, 0.658, 0), pose = new THREE.Matrix4().compose(V(0, 0.75, 0), new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.16, 0.35, 0.12, 'YXZ')), V(1, 1, 1));
  const mat = (color: string, roughness: number, metalness = 0) => new THREE.MeshStandardNodeMaterial({ color, roughness, metalness }), fosc = mat('#2c2e30', 0.62), acer = mat('#85898b', 0.42, 0.7), taronja = mat('#c8501e', 0.45);
  const posa = (geo: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; g.add(o); }, disc = (r0: number, r1: number, h: number, k = 24) => new THREE.CylinderGeometry(r1, r0, h, k).rotateX(Math.PI / 2);
  posa(new THREE.BoxGeometry(0.21, 0.17, 0.05), fosc, 0, 0, 0); posa(disc(0.066, 0.060, 0.03), acer, 0, 0, 0.035); posa(disc(0.044, 0.042, 0.04), taronja, 0, 0, 0.055); posa(new THREE.SphereGeometry(0.042, 24, 8, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.35, 1).rotateX(Math.PI / 2), taronja, 0, 0, 0.075);
  for (const x of [-1, 1]) for (const y of [-1, 1]) posa(disc(0.009, 0.007, 0.01, 6), acer, x * 0.088, y * 0.068, 0.028);
  g.matrixAutoUpdate = false; g.matrix.copy(pose).multiply(new THREE.Matrix4().makeBasis(V(0, 0, 1), V(0.658, 0.753, 0), n).setPosition(CONTACTE)); return g;
}

/** D'un punt de la presa (com a presa.py: x al llarg, z cap al llac) al món. */
export const aPresa = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z).applyAxisAngle(new THREE.Vector3(0, 1, 0), GIR_PRESA).add(new THREE.Vector3(PRESA.x, 0, PRESA.z));
export { GIR_PRESA };
type Alcada = (x: number, z: number) => number;
/** La boia de la vall negada (models/boia.py): la carrega Zones i la posa negada.ts. Buida si encara no hi és (llavors, la de three). */
export const MODEL_BOIA = new THREE.Group();

/** Treu d'una malla els triangles que tenen els tres vèrtexs a `dins` (al sistema de la malla), i els torna en una malla a part, al mateix lloc. */
function separa(o: THREE.Mesh, dins: (q: THREE.Vector3) => boolean): THREE.Mesh {
  const g = o.geometry, p = g.attributes.position, ix = g.index!, q = new THREE.Vector3(), hi = Uint8Array.from({ length: p.count }, (_, i) => +dins(q.fromBufferAttribute(p, i))), seus: number[] = [], resta: number[] = [];
  for (let i = 0; i < ix.count; i += 3) { const t = [ix.getX(i), ix.getX(i + 1), ix.getX(i + 2)]; (t.every((k) => hi[k]) ? seus : resta).push(...t); }
  // la part petita, amb els seus vèrtexs i prou; la gran es queda els que tenia
  const us = [...new Set(seus)], de = new Map(us.map((k, i) => [k, i])), n = new THREE.BufferGeometry();
  for (const [k, a] of Object.entries(g.attributes)) { const s = a.itemSize, b = new THREE.BufferAttribute(new Float32Array(us.length * s), s); us.forEach((v, i) => { for (let c = 0; c < s; c++) b.setComponent(i, c, a.getComponent(v, c)); }); n.setAttribute(k, b); }
  n.setIndex(seus.map((k) => de.get(k)!)); g.setIndex(resta); const m = new THREE.Mesh(n, o.material); m.castShadow = o.castShadow; m.receiveShadow = o.receiveShadow; m.position.copy(o.position); m.quaternion.copy(o.quaternion); m.scale.copy(o.scale); return m;
}

export class Zones {
  /** (1986) */ registre!: Registre; /** (2006) */ portaP!: { roda: THREE.Object3D; fulla: THREE.Object3D };
  readonly nau = new THREE.Group(); /** La Llavor sola (la nau i el vidre), sense el solc ni la runa: el que s'enlaira a l'acte 4. */ readonly llavor = new THREE.Group(); readonly presa = new THREE.Group(); readonly poble = new THREE.Group(); readonly moll = new THREE.Group(); readonly antena = new Antena(); readonly escola: Escola; readonly racons = new Racons();
  /** Per a la versió dibuixada (dibuix.ts). */
  readonly peces: { mat: THREE.MeshStandardNodeMaterial; dibuix: string; llum: THREE.Texture }[] = [];

  constructor(private fora: THREE.Object3D, private ac: Acabat, private lloc: Lloc, private mon: RAPIER.World, private renderer: THREE.WebGPURenderer, private atm: Atmosfera) { this.escola = new Escola(atm, mon); }

  /** `terra`: el color del terreny a cada punt del món (terreny.ts), per fondre-hi les vores. */
  async inicia(alcada: Alcada, terra: any, cami: { baixa: (xz: any) => any }): Promise<void> { await Promise.all([this.feNau(alcada), this.fePresa(alcada, terra, cami), this.fePoble(), this.feMoll(), this.feAntena(), this.feEscola(), this.feRacons(alcada), this.feBoia()]); }

  private async carrega(zona: string, atles: string[]) {
    const aniso = Math.min(8, this.renderer.getMaxAnisotropy());
    const tex = async (n: string, srgb = false) => { const t = await textures.carrega(`${zona}/${n}.webp`, srgb); t.anisotropy = aniso; return t; };
    const [glb, ...mats] = await Promise.all([carregaGlb.loadAsync(`${zona}/${zona}.glb`), ...atles.map(async (n) => {
      const [c, no, r, l] = await Promise.all([tex(n, true), tex(n + '_n'), tex(n + '_r'), tex(n + '_l')]), mat = this.ac.material(c, l, no, texture(r, uv()).r, 1);
      this.peces.push({ mat, dibuix: `${zona}/${n}_d`, llum: l }); return mat;
    })]);
    const peça = (n: string, m: THREE.Material, ombra = true) => { const o = glb.scene.getObjectByName(n) as THREE.Mesh; o.material = m; o.castShadow = ombra; o.receiveShadow = true; return o; };
    return { peça, mats };
  }

  private async feNau(alcada: Alcada): Promise<void> {
    const { peça, mats: [mn, mr, ms, mg] } = await this.carrega('nau', ['nau', 'runa', 'solc', 'gra']), y0 = alcada(NAU.x, NAU.z);
    this.nau.position.set(NAU.x, y0, NAU.z); this.fora.add(this.nau);
    const solc = peça('solc', ms, false), runa = peça('runa', mr), gra = peça('gra', mg), vidre = peça('vidre', this.ac.vidre(new THREE.Color(0.10, 0.30, 0.27), 0.24), false);
    vidre.renderOrder = 3; vidre.receiveShadow = false; this.llavor.add(peça('nau', mn), vidre); this.llavor.getObjectByName('nau')!.add(contacte()); this.registre = new Registre(this.llavor.getObjectByName('nau') as THREE.Mesh);
    // (2029) el que la pista pinta de vermell, a part: el motor cremat, la boca del dipòsit i el manòmetre (nau.py). Amb una caixa, també pintava la paret del voltant
    { const n = this.llavor.getObjectByName('nau') as THREE.Mesh, inv = POSE.clone().invert(), tros = (d: (p: THREE.Vector3) => boolean) => { const m = separa(n, (p) => d(p.applyMatrix4(inv))); n.add(m); return m; };
      this.lloc.nau.vermell = { motor: tros((p) => p.x > 1.42 && p.z > -0.5 && Math.hypot(p.x - 2.03, p.y - 0.07) < 1.3), diposit: tros((p) => p.z > 1.77 && Math.hypot(p.x - 0.4, p.y - 0.03) < 0.24), agulla: tros((p) => p.x < -0.95 && p.x > -1.12 && Math.hypot(p.y - 0.3, p.z + 0.5) < 0.09) }; }
    this.nau.add(this.llavor, runa, gra, solc);
    // el terra i la runa són plans: segueixen el terreny
    this.mon.createCollider(RAPIER.ColliderDesc.cuboid(0.55, 1.1, 0.75).setTranslation(NAU.x + 1.5, y0 + 0.9, NAU.z + 1.05));      // (1998) entre la tovera i el buc hi ha una osca on l'Iri entrava i no en sabia sortir
    const xocRuna = trossosQueTopen(runa.geometry);
    for (const o of [solc, runa, gra]) {
      const p = o.geometry.attributes.position;
      if (o === solc) o.geometry.setAttribute('alt', new THREE.BufferAttribute(Float32Array.from({ length: p.count }, (_, i) => p.getY(i)), 1));      // el que s'aixeca del terreny (la terra apilada)
      for (let i = 0; i < p.count; i++) p.setY(i, p.getY(i) + alcada(NAU.x + p.getX(i), NAU.z + p.getZ(i)) - y0);
      o.geometry.computeBoundingSphere(); o.geometry.computeBoundingBox();
      if (o !== gra) this.mon.createCollider(RAPIER.ColliderDesc.trimesh(new Float32Array(p.array), o === runa ? xocRuna : new Uint32Array(o.geometry.index!.array)).setTranslation(NAU.x, y0, NAU.z).setFriction(0.8));
    }
    // el vestit que deixa l'Iri al costat, sobre la terra apilada (1628: quedava mig enterrat)
    { this.nau.updateMatrixWorld(true); const o = this.lloc.nau.vestit, v = o.position, rc = new THREE.Raycaster(), avall = new THREE.Vector3(0, -1, 0);
      const terra = (dx: number, dz: number) => { rc.set(new THREE.Vector3(v.x + dx, y0 + 20, v.z + dz), avall); return rc.intersectObject(solc, false)[0]?.point ?? new THREE.Vector3(v.x + dx, alcada(v.x + dx, v.z + dz), v.z + dz); };
      const [a, b, d, e] = [terra(-0.45, 0), terra(0.45, 0), terra(0, -0.4), terra(0, 0.4)], normal = e.sub(d).cross(b.clone().sub(a)).normalize();
      v.y = Math.max(terra(0, 0).y, (a.y + b.y) / 2) - 0.015; o.quaternion.premultiply(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), normal)); }
    // la vora del solc es fon amb el prat
    const q = positionWorld.xz.sub(vec2(NAU.x, NAU.z)), s = Math.sin(SOLC.gir), c = Math.cos(SOLC.gir), lat = abs(q.x.mul(c).sub(q.y.mul(s))), llarg = q.x.mul(s).add(q.y.mul(c));
    const dins = max(lat.sub(SOLC.ample), abs(llarg.sub((SOLC.a + SOLC.de) / 2)).sub((SOLC.a - SOLC.de) / 2)).negate();
    ms.transparent = true; ms.polygonOffset = true; ms.polygonOffsetFactor = -1; ms.polygonOffsetUnits = -4; solc.renderOrder = 1;
    // (només el terra pla: la terra apilada davant la proa, opaca, que si no es veia la nau a través)
    ms.opacityNode = max(smoothstep(0.3, 3.4, dins.add(mx_noise_float(positionWorld.xz.mul(0.6)).mul(1.1)).add(mx_noise_float(positionWorld.xz.mul(2.6)).mul(0.6))), smoothstep(0.08, 0.4, attribute('alt', 'float')));
  }

  private async fePresa(alcada: Alcada, terra: any, cami: { baixa: (xz: any) => any }): Promise<void> {
    const { peça, mats: [mm, mt] } = await this.carrega('presa', ['mur', 'talus']), talus = peça('talus', mt);
    const mur = peça('mur', mm); this.presa.position.set(PRESA.x, 0, PRESA.z); this.presa.add(mur, talus); this.fora.add(this.presa);      // (ja ve girada)
    // (2006) la roda de la porta i la fulla de llevant són dins la malla del mur: a part, perquè es puguin moure (les mides, de presa.py, porta())
    { const pivot = (x: number, y: number, z: number, dins: (x: number, y: number, z: number) => boolean) => {
        const o = separa(mur, (q) => { q.applyAxisAngle(new THREE.Vector3(0, 1, 0), -GIR_PRESA); return dins(q.x - 5.5, q.y - 8.9, q.z); }), eix = new THREE.Group(), g = new THREE.Group();
        eix.position.set(x, y, z).applyAxisAngle(new THREE.Vector3(0, 1, 0), GIR_PRESA); eix.rotation.y = GIR_PRESA; eix.add(g); this.presa.add(eix, o); this.presa.updateMatrixWorld(true); g.attach(o); return g; };
      this.portaP = { roda: pivot(5.5, 8.9, 3.15, (x, y, z) => { const r = Math.hypot(x, y); return r < 0.72 && z > 2.96 && z < 3.4 || r < 0.2 && z > 2.78 && z < 3.4; }), fulla: pivot(8.15, 8.9, 2.55, (x, y, z) => x > 0 && x < 2.725 && Math.abs(y - 0.15) < 2.3 && z > 2.4 && z < 2.97 && !(x < 0.075 && z > 2.77)) };
      const fosc = new THREE.Mesh(new THREE.PlaneGeometry(5.4, 4.2), new THREE.MeshBasicNodeMaterial({ color: '#050607' })); fosc.position.set(5.5, 9, 1.5).applyAxisAngle(new THREE.Vector3(0, 1, 0), GIR_PRESA); fosc.rotation.y = GIR_PRESA; this.presa.add(fosc); }
    this.mon.createCollider(RAPIER.ColliderDesc.trimesh(new Float32Array(talus.geometry.attributes.position.array), new Uint32Array(talus.geometry.index!.array)).setTranslation(PRESA.x, 0, PRESA.z).setFriction(0.8));
    // (1708) la terra i l'herba pugen pel peu del talús: si no, s'acabava en una ratlla recta damunt del prat
    { const p = talus.geometry.attributes.position; talus.geometry.setAttribute('alt', new THREE.BufferAttribute(Float32Array.from({ length: p.count }, (_, i) => p.getY(i) - alcada(PRESA.x + p.getX(i), PRESA.z + p.getZ(i))), 1));
      const q = positionWorld.xz, vora = mx_noise_float(q.mul(0.35)).mul(0.9).add(mx_noise_float(q.mul(1.7)).mul(0.45)).add(mx_noise_float(q.mul(7)).mul(0.18));
      this.ac.retinta(mt, (base) => mix(terra, base, smoothstep(0.55, 1.25, attribute('alt', 'float').sub(vora)).mul(cami.baixa(q).mul(-0.9).add(1)))); /* (1817) i el camí hi puja pel llom */ }
    // i pel darrere: els contraforts, el desguàs i la solera
    const avall = (x: number, y0: number, z: number, w: number, y1: number, d: number) => { const p = aPresa(x, (y0 + y1) / 2, z); this.mon.createCollider(RAPIER.ColliderDesc.cuboid(w / 2, (y1 - y0) / 2, d / 2).setTranslation(p.x, p.y, p.z).setRotation(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), GIR_PRESA)).setFriction(0.8)); };
    for (let k = -4; k <= 4; k++) if (k) { avall(k * 11, -2, -5.3, 2.2, 8, 2.6); avall(k * 11, 8, -4.5, 1.6, 23, 1.6); }
    avall(0, -2, -4.9, 9, 6.7, 2); avall(0, -2, -10, 9, 0.5, 9); for (const s of [-1, 1]) avall(s * 5, -2, -10, 1.1, 3.2, 10);
    // dalt s'hi passeja: la coronació, l'ampit i la barana, la caseta, els cargols de les comportes, els fanals i la grua (mides de presa.py)
    const gir = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), GIR_PRESA), T = 23.2;
    const solid = (x: number, y: number, z: number, w: number, h: number, d: number) => { const p = aPresa(x, y + h / 2, z); this.mon.createCollider(RAPIER.ColliderDesc.cuboid(w / 2, h / 2, d / 2).setTranslation(p.x, p.y, p.z).setRotation(gir).setFriction(0.8)); };
    solid(0, T - 0.55, 0, 97, 0.55, 10.6); solid(0, T, 4.95, 97, 1.35, 0.35); solid(0, T, -4.95, 97, 1.4, 0.3);      // (1612: la d'avall, més gruixuda i alta, que la bici no la salti)
    solid(-16.5, T, -0.4, 8.5, 4.2, 5.2); solid(-16.5, T + 4.2, -0.4, 9.7, 0.35, 6.6);
    for (const x of [-27.5, -16.5]) solid(x, T, 4.2, 3.9, 1.1, 1.5);
    solid(PILA.x, T, PILA.z, PILA.w, PILA.h, PILA.d);
    for (const x of [-44, -33, 0, 22, 33, 44]) solid(x, T, 4.4, 0.16, 4.6, 0.16);
    for (const x of [24.2, 30.8]) { for (const z of [-3.2, 3.2]) solid(x, T, z, 0.3, 5, 0.3); solid(x, T, -2.4, 0.3, 1.9, 1.7); }
    // (1550) on el terraplè s'ajunta amb la presa, aigües avall hi ha un estimball de 15 m fins al peu de la presa: una paret (invisible, a tocar de
    // l'ampit) que no deixa baixar pel talús cap al forat
    // (1612) i fins a tocar la barana d'aigües avall: entre totes dues quedava un pas de 34 cm per on la bici, de biaix, sortia de la coronació
    for (const k of [-1, 1]) solid(k * 48.3, 0, -11.35, 0.4, T + 2.2, 13.1);
  }

  /** L'entrada del poble i els patis (models/poble.py). `xoc`: les caixes que fan nosa. */
  private async fePoble(): Promise<void> {
    const { peça, mats: [m] } = await this.carrega('poble', ['poble']), xoc = peça('xoc', m);
    const mp = peça('poble', m); this.poble.position.set(CASA.x, CASA.y, CASA.z); this.poble.add(mp); this.fora.add(this.poble);
    separa(mp, (q) => q.y > 1.6 && q.y < 2.02 && q.z > 74.3 && q.z < 74.85 && Math.abs(Math.abs(q.x + 9.8) - 3.1) < 0.2);      // (2031) les dues boles de ferro dels pilars de l'entrada: no s'entenia què eren (a poble.py ja no hi són; en tornar-lo a coure, aquesta línia sobra)
    this.mon.createCollider(RAPIER.ColliderDesc.trimesh(new Float32Array(xoc.geometry.attributes.position.array), new Uint32Array(xoc.geometry.index!.array)).setTranslation(CASA.x, CASA.y, CASA.z).setFriction(0.8));
    // (1547) els pilars de la portalada (poble.py: W(10,2 ± 3,1, 12), amb la duna de sorra al peu): rodons i una mica més grossos que la caixa, perquè qui hi
    // va de biaix (o contra el cap de la tàpia) hi rellisqui cap al pas, en lloc de quedar-se enganxat a la cantonada
    for (const s of [-1, 1]) this.mon.createCollider(RAPIER.ColliderDesc.cylinder(1.4, 0.72).setTranslation(CASA.x - 9.8 + s * 3.1, CASA.y + 1.3, CASA.z + 74).setFriction(0));
    // (1600) els trams caiguts de les dues tàpies (poble.py, tapia(..., trenca)) són un pas de debò, però estret (1,3 m a la de llevant): qui hi anava de
    // biaix topava amb el cap de la paret i lliscava enfora. Com als pilars, un cap rodó i sense fregament a cada banda, que la fa lliscar cap al pas
    for (const [x0, z0, x1, z1, on, ample] of [[13.8, 12, 26.7, 13.2, 10.2, 1.1], [6.6, 12, -7.3, 14.2, 7.5, 1.6]]) {
      const l = Math.hypot(x1 - x0, z1 - z0), ux = (x1 - x0) / l, uz = (z1 - z0) / l, R = 0.4;
      for (const s of [-1, 1]) { const d = on + s * (ample * 0.6 + R); this.mon.createCollider(RAPIER.ColliderDesc.cylinder(0.6, R).setTranslation(x0 + ux * d, CASA.y + 0.5, z0 + uz * d).setFriction(0)); }
    }
  }

  /** L'embarcador (models/moll.py). */
  private async feBoia(): Promise<void> {
    const { peça, mats: [m] } = await this.carrega('boia', ['boia']); MODEL_BOIA.add(peça('boia', m));
  }

  private async feMoll(): Promise<void> {
    const { peça, mats: [m] } = await this.carrega('moll', ['moll']), xoc = peça('xoc', m);
    this.moll.position.set(MOLL.x, 0, MOLL.z); this.moll.add(peça('moll', m)); this.fora.add(this.moll);
    this.mon.createCollider(RAPIER.ColliderDesc.trimesh(new Float32Array(xoc.geometry.attributes.position.array), new Uint32Array(xoc.geometry.index!.array)).setTranslation(MOLL.x, 0, MOLL.z).setFriction(0.8));
  }

  /** L'antena de dalt de la presa (models/antena.py i antena.ts). */
  private async feAntena(): Promise<void> {
    const { peça, mats: [m] } = await this.carrega('antena', ['antena']), g = this.antena.grup, p = (n: string) => peça(n, m);
    g.position.set(PRESA.x, 0, PRESA.z); this.antena.munta(p('antena'), { roda: p('roda'), purga: p('purga'), agulla: p('agulla'), palanca: p('palanca'), cap: p('cap'), maneta: p('maneta') }); this.fora.add(g);
    const gir = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), GIR_PRESA);
    for (const [x, w, h, d] of [[37.0, 3.2, 1.4, 0.5], [39.55, 1.6, 1.8, 1.4], [40.6, 0.8, 2, 0.5], [42.4, 1.3, 2.2, 1.3]]) { const q = aPresa(x, 23.2 + h / 2, -3.7); this.mon.createCollider(RAPIER.ColliderDesc.cuboid(w / 2, h / 2, d / 2).setTranslation(q.x, q.y, q.z).setRotation(gir).setFriction(0.8)); }
  }

  /** L'escola, el desguàs i l'hort (models/escola.py i escola.ts). */
  private async feEscola(): Promise<void> {
    const { peça, mats: [mf, ma, mh, mm] } = await this.carrega('escola', ['fora', 'aula', 'hort', 'mob']), xoc = peça('xoc', mf), e = this.escola;
    // (la llosa del terrat, on es veu: a 4,25. Al model cuit encara és a 4,3, i l'Iri hi flotava 5 cm; escola.py ja ho té bé per quan es torni a coure)
    { const p = xoc.geometry.attributes.position; for (let i = 0; i < p.count; i++) if (p.getY(i) > 4.25) p.setY(i, 4.25); }
    this.mon.createCollider(RAPIER.ColliderDesc.trimesh(new Float32Array(xoc.geometry.attributes.position.array), new Uint32Array(xoc.geometry.index!.array)).setTranslation(CASA.x, CASA.y, CASA.z).setFriction(0.8));
    // (1548) el racó entre l'espantaocells i la cantonada del filat (escola.py: l'espantaocells a 19, -1,2; el filat a x 19,8 i z -2,8): tancat, que no s'hi encalli
    { const c = aEscola(19.47, 0, -2.07); this.mon.createCollider(RAPIER.ColliderDesc.cuboid(0.38, 0.6, 0.78).setTranslation(c.x, CASA.y + 0.5, c.z).setRotation(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), GIR_ESCOLA)).setFriction(0.8)); }
    e.submergeix(ma); e.rega(mh); e.aclareix(mm); e.munta([peça('fora', mf), peça('aula', ma), peça('hort', mh)], Object.fromEntries(PECES_ESCOLA.map((n) => [n, peça(n, mm)])) as Record<PecaEscola, THREE.Mesh>, this.ac.vidre()); this.fora.add(e.grup);
  }

  /** Els racons, fora de la història (models/racons.py i racons.ts). */
  private async feRacons(alcada: Alcada): Promise<void> {
    const { peça, mats: [m] } = await this.carrega('racons', ['racons']); this.racons.munta(Object.fromEntries((['pou', 'barca', 'retol', 'trampoli'] as Raco[]).map((n) => [n, peça(n === 'barca' ? 'cavallets' : n, m)])) as Record<Raco, THREE.Mesh>, alcada, this.mon); this.fora.add(this.racons.grup);
    this.puntual = { casc: peça('barca', m), rem: peça('rem', m) };      // la barca, a part dels cavallets: se'n va a l'aigua (barca.ts)
    const w = await carregaPeces('mesurador', 'mesurador', ['peu', 'agulla', 'molinet']); this.racons.mesurador = new Mesurador(w as Record<'peu' | 'agulla' | 'molinet', THREE.Mesh>, alcada, this.mon); this.fora.add(this.racons.mesurador.grup);      // (1770)
    this.racons.maleta = new Maleta(await carregaPeces('troballes', 'maleta', ['maleta', 'tapa']) as Record<'maleta' | 'tapa', THREE.Mesh>, alcada, this.mon); this.fora.add(this.racons.maleta.grup);      // (1694)
    this.fora.add(fesFites(alcada, this.mon, this.atm));      // el rec, el molló i la tanca del camí (1371)
  }

  /** «La Puntual» i el rem, per a barca.ts. */
  puntual!: { casc: THREE.Mesh; rem: THREE.Mesh };
  feBarca(barca: Barca): void { barca.munta(this.puntual.casc, this.puntual.rem, this.racons.girBarca, 20, this.racons.llocBarca); this.racons.grup.add(barca.grup); }

  async feBici(bici: Bici): Promise<void> {
    const { peça, mats: [m] } = await this.carrega('bici', ['bici']); bici.munta(Object.fromEntries((['quadre', 'direccio', 'roda_d', 'roda_t', 'bieles', 'pedal_e', 'pedal_d', 'peu'] as Peca[]).map((n) => [n, peça(n, m)])) as Record<Peca, THREE.Mesh>); this.fora.add(bici.grup);
  }

  /** La moto de la Kessel (1844): la calor, el far i la llum de darrere tenen el seu material (moto.ts). */
  async feMoto(moto: Moto): Promise<void> {
    const { peça, mats: [m] } = await this.carrega('moto', ['moto']); moto.munta(Object.fromEntries((['cos', 'direccio', 'helix_d', 'helix_t', 'calor_d', 'calor_t', 'far', 'cua'] as PecaMoto[]).map((n) => [n, peça(n, m)])) as Record<PecaMoto, THREE.Mesh>);
  }

  actualitza(bo: boolean): void {
    this.nau.visible = this.presa.visible = this.poble.visible = this.moll.visible = this.antena.grup.visible = this.escola.grup.visible = this.racons.grup.visible = bo;
    for (const n of ['nau', 'presa']) { const m = this.lloc.caixes.malles.get(n); if (m) m.visible = !bo; }
    for (const m of this.lloc.nau.velles) m.visible = !bo;
  }
}

/**
 * Els triangles de la runa que fan de paret: només els trossos grans. Les pedretes (més baixes que PEDRA i més estretes que PLACA)
 * no topen: la càpsula s'hi aguantava a sobre o s'hi encallava, i a la vora del solc no se'n podia sortir (al costat de la boia, darrere la nau).
 * L'autostep no hi pot pujar perquè són rodones i no tenen prou pla a dalt. Les plaques amples continuen topant: s'hi puja de graó.
 */
const PEDRA = 0.3, PLACA = 0.6;
function trossosQueTopen(geo: THREE.BufferGeometry): Uint32Array {
  const p = geo.attributes.position, idx = geo.index!.array, n = p.count, pare = new Int32Array(n).map((_, i) => i);
  const arrel = (i: number) => { while (pare[i] !== i) { pare[i] = pare[pare[i]]; i = pare[i]; } return i; };
  for (let t = 0; t < idx.length; t += 3) { const a = arrel(idx[t]); pare[arrel(idx[t + 1])] = a; pare[arrel(idx[t + 2])] = a; }
  const caixa = new Map<number, number[]>();      // [x0, x1, y0, y1, z0, z1]
  for (let i = 0; i < n; i++) {
    const r = arrel(i), x = p.getX(i), y = p.getY(i), z = p.getZ(i); let c = caixa.get(r);
    if (!c) caixa.set(r, (c = [x, x, y, y, z, z]));
    c[0] = Math.min(c[0], x); c[1] = Math.max(c[1], x); c[2] = Math.min(c[2], y); c[3] = Math.max(c[3], y); c[4] = Math.min(c[4], z); c[5] = Math.max(c[5], z);
  }
  const topa = (i: number) => { const c = caixa.get(arrel(i))!; return c[3] - c[2] >= PEDRA || Math.max(c[1] - c[0], c[5] - c[4]) >= PLACA; };
  const fora: number[] = [];
  for (let t = 0; t < idx.length; t += 3) if (topa(idx[t])) fora.push(idx[t], idx[t + 1], idx[t + 2]);
  return new Uint32Array(fora);
}
