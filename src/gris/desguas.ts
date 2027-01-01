/**
 * El desguàs de fons de la presa (acte 3). La comporta té el llac a una banda i el tub buit a l'altra, i així no hi ha motor que la mogui: primer
 * s'ha d'omplir el tub amb la roda petita, fins que les dues agulles marquin igual. Llavors s'obre, el llac baixa i surten el replà i la porta.
 */
import * as THREE from 'three/webgpu';
import RAPIER from '@dimforge/rapier3d-compat';
import type { Atmosfera } from '../atmosfera';
import type { Graons } from '../bruna';
import { feFil } from '../aigua';
import { PRESA } from './mides';
import { GIR_PRESA, RIEROL } from './vall';
import { aPresa } from './zones';
import { T } from './veus';
import { Palanca } from './palanca';
import { vesteix } from './portes';
import { mix, mx_noise_float, positionWorld, smoothstep, vec3 } from 'three/tsl';

const D = 23.2, K = -4.35, L = 4;
/** Dalt de la carena de la presa. */
export const DALT = D;
/** Fins on baixa: a mitges (1395). El replà de la porta (6,95) queda a l'aire, però l'escala s'acaba dins l'aigua i el fons és massa fondo per anar-hi a
 *  peu: s'hi arriba amb «La Puntual» (barca.ts). Surten el camí de la riba (1394) i el rètol vell, aquest just arran d'aigua. */
export const MITGES = 5.8;
const BUIT = MITGES;
/** Quants segons triga a buidar-se: prou perquè passin coses mentrestant (1394, guio.ts mentreBaixa). */
const BAIXA = 150;
/** La placa de la galeria (a la barana del costat del llac), en coordenades de la presa des de dalt de la carena. */
const PLACA = { x: 5.5, y: 0.8, z: 4.0 };
export const VEURE_PLACA = { a: aPresa(PLACA.x, D + PLACA.y, PLACA.z), des: aPresa(PLACA.x - 1.2, D + 1.65, PLACA.z - 2.2) };
/** L'escala de la porta (presa.py): puja cap a la presa (-x), 19 graons i el replà; l'eix de pujada, a prop de la barana. */
export const ESCALA_PORTA: Graons = { peu: aPresa(16.68, 1.55, 7.2), dir: aPresa(-1, 0, 0).sub(aPresa(0, 0, 0)), n: 20, alt: 0.27, fons: 0.42, barana: aPresa(0, 0, 0.6).sub(aPresa(0, 0, 0)) };
/** On s'arriba amb la barca a l'escala de la porta, amb el llac a mitges: el graó que fa d'embarcador, a fora de la barana. */
export const ESCALA_AIGUA = aPresa(10.2, MITGES + 0.4, 8.6);
/** (2005) Les baranes que per la física són un pla sencer, però s'hi veu a través: la càmera hi passa. */
export const REIXES = new Set<number>();
export const TOCA_DESGUAS = { roda: aPresa(L - 1, D + 1.05, K + 0.3), palanca: aPresa(L + 1, D + 1.05, K + 0.4), porta: aPresa(5.5, 8.9, 3.2) };

export class Desguas {
  readonly grup = new THREE.Group(); private raja = new THREE.Group();
  /** La roda petita: omple el tub. */
  omple = false; igual = 0; obert = false; baixat = 0;
  /** Mentre es veu sortir la porta de l'aigua (guio.ts, buida), el llac baixa de pressa: en `segons`, fins que `baixat` arriba a `fins`. */
  depressa: { fins: number; segons: number } | null = null;
  private ple = 0; private t = 0; private roda = new THREE.Group(); readonly palanca: Palanca; private agulles: THREE.Object3D[] = []; private pilot: THREE.Mesh;

  constructor(fora: THREE.Object3D, mon: RAPIER.World, private atm: Atmosfera) {
    const m = (c: string, metalness = 0.3, roughness = 0.6) => new THREE.MeshStandardNodeMaterial({ color: new THREE.Color(c), metalness, roughness }), verd = pintura(), fosc = m('#2f3335', 0.6), vermell = m('#8e3524'), clar = m('#cfc8b4', 0, 0.8);
    const posa = (g: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number, z: number, pare: THREE.Object3D = this.grup) => { const o = new THREE.Mesh(g, mat); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; pare.add(o); return o; }, cil = (r: number, h: number) => new THREE.CylinderGeometry(r, r, h, 20);
    this.grup.position.set(PRESA.x, D, PRESA.z); this.grup.rotation.y = GIR_PRESA; fora.add(this.grup);
    // el quadre, amb el sòcol i la visera
    const socol = posa(new THREE.BoxGeometry(3.1, 0.16, 0.8), m('#8b877d', 0, 0.95), L, 0.08, K);
    vesteix('desguas', [{ nom: 'socol', pare: this.grup, pos: new THREE.Vector3(L, 0, K), grisos: [socol] }, { nom: 'omplir', pare: this.grup, pos: new THREE.Vector3(L - 1, 0.62, K), grisos: [] }], 'quadres');      // (1760, models/trastos.py)
    posa(new THREE.BoxGeometry(1.2, 1.5, 0.42), verd, L, 0.9, K); posa(new THREE.BoxGeometry(1.36, 0.06, 0.62), fosc, L, 1.68, K + 0.06);
    // la porta, amb la junta, les frontisses i el pany, i les reixetes dels costats: no una caixa llisa (1385)
    posa(new THREE.BoxGeometry(1.1, 1.38, 0.01), fosc, L, 0.9, K + 0.212); posa(new THREE.BoxGeometry(1.07, 1.35, 0.014), verd, L, 0.9, K + 0.218);
    const llauto = m('#8f7a4a', 0.75, 0.45);
    for (const y of [0.4, 1.4]) posa(cil(0.022, 0.13), fosc, L - 0.555, y, K + 0.225);
    posa(new THREE.BoxGeometry(0.05, 0.13, 0.02), llauto, L + 0.47, 0.95, K + 0.232); posa(cil(0.016, 0.03).rotateX(Math.PI / 2), fosc, L + 0.47, 0.99, K + 0.245);
    for (const sx of [-1, 1]) for (let k = 0; k < 5; k++) posa(new THREE.BoxGeometry(0.02, 0.022, 0.26), fosc, L + sx * 0.605, 1.18 + k * 0.06, K);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) posa(cil(0.018, 0.02), fosc, L + sx * 0.62, 1.715, K + 0.06 + sz * 0.26);
    // dues agulles en una sola esfera: el llac i el tub
    posa(cil(0.31, 0.06).rotateX(Math.PI / 2), clar, L, 1.2, K + 0.23); posa(new THREE.TorusGeometry(0.31, 0.025, 10, 36), fosc, L, 1.2, K + 0.26);
    for (const [c, w] of [[vermell, 0.035], [fosc, 0.022]] as const) { const p = new THREE.Group(); p.position.set(L, 1.2, K + 0.275 + w * 0.3); const g = new THREE.BoxGeometry(w, 0.25, 0.008); g.translate(0, 0.1, 0); posa(g, c, 0, 0, 0, p); this.grup.add(p); this.agulles.push(p); }
    this.grup.add(text(T.retols.desguas, L, 0.62, K + 0.227, 0.95, 0.3));
    // la roda que omple el tub, amb la seva canonada, i la palanca del motor
    posa(cil(0.09, 1.0), verd, L - 1, 0.6, K); posa(cil(0.13, 0.2).rotateX(Math.PI / 2), fosc, L - 1, 1.05, K + 0.08); this.roda.position.set(L - 1, 1.05, K + 0.24); this.grup.add(this.roda);
    posa(new THREE.TorusGeometry(0.2, 0.024, 10, 30), vermell, 0, 0, 0, this.roda); for (const a of [0, 1, 2]) posa(new THREE.BoxGeometry(0.38, 0.026, 0.026), vermell, 0, 0, 0, this.roda).rotation.z = a * Math.PI / 3; this.grup.add(text(T.retols.omplir, L - 1, 0.62, K + 0.1195, 0.5, 0.075));
    posa(new THREE.BoxGeometry(0.34, 1.1, 0.3), verd, L + 1, 0.65, K); this.palanca = new Palanca(this.grup, new THREE.Vector3(L + 1, 1.02, K + 0.158));
    // la tapa, la junta de la portella i els cargols: no una caixa llisa (1727)
    posa(new THREE.BoxGeometry(0.4, 0.035, 0.36), fosc, L + 1, 1.217, K); posa(new THREE.BoxGeometry(0.3, 1.0, 0.006), fosc, L + 1, 0.66, K + 0.151); posa(new THREE.BoxGeometry(0.285, 0.985, 0.008), verd, L + 1, 0.66, K + 0.154); for (const sx of [-1, 1]) for (const y of [0.2, 1.12]) posa(cil(0.011, 0.012).rotateX(Math.PI / 2), llauto, L + 1 + sx * 0.122, y, K + 0.162);
    // a la barana del costat del llac, just a sobre de la porta: és com l'Iri sap que n'hi ha una, sota l'aigua
    { const pl = text(T.retols.galeria, PLACA.x, PLACA.y, PLACA.z, 0.62, 0.26); pl.rotation.y = Math.PI; this.grup.add(pl); posa(new THREE.BoxGeometry(0.66, 0.3, 0.02), fosc, PLACA.x, PLACA.y, PLACA.z + 0.012); }
    this.pilot = new THREE.Mesh(new THREE.SphereGeometry(0.035, 12, 8), new THREE.MeshBasicNodeMaterial({ color: '#3a1512' })); this.pilot.position.set(L, 1.56, K + 0.22); this.grup.add(this.pilot);
    // el cable del corrent, que ve de l'antena arran de la barana
    const cable = new THREE.CatmullRomCurve3([[L + 0.6, 0.35, K], [L + 2, 0.07, K - 0.2], [12, 0.06, K - 0.2], [21, 0.06, K - 0.15], [31, 0.06, K - 0.2], [38.6, 0.07, K], [39.4, 0.5, K + 0.4]].map(([x, y, z]) => new THREE.Vector3(x, y, z))); posa(new THREE.TubeGeometry(cable, 120, 0.028, 6), m('#1d1f21', 0, 0.7), 0, 0, 0);
    const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), GIR_PRESA), solid = (x: number, y: number, z: number, w: number, h: number, d: number, gz = 0) => { const p = aPresa(x, y, z), c = RAPIER.ColliderDesc.cuboid(w / 2, h / 2, d / 2).setTranslation(p.x, p.y, p.z).setFriction(0.8).setRotation(q.clone().multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), gz))); return mon.createCollider(c); };
    solid(L, D + 0.85, K, 3.1, 1.7, 0.7);
    // a baix, el replà de la porta i la seva escala (mides de presa.py): 19 graons de 27 cm, cadascun ple fins a terra (sense rampa: els peus hi van un a un)
    solid(5.5, 6.7, 6.6, 6.4, 0.5, 2.6); REIXES.add(solid(2.4, 7.4, 7.0, 0.1, 1.2, 1.9).handle); REIXES.add(solid(5.5, 7.5, 7.8, 6.2, 1.2, 0.1).handle);
    for (const s of [-1, 1]) solid(5.5 + s * 3.35, 9.4, 4.6, 1.3, 5, 1.6); solid(5.5, 6.7, 4.6, 5.4, 0.5, 1.6);             // els muntants i el llindar
    for (let k = 0; k < 19; k++) { const dalt = 6.95 - 0.27 * (k + 1); solid(8.91 + k * 0.42, (dalt + 0.8) / 2, 6.7, 0.44, dalt - 0.8, 1.9); }
    REIXES.add(solid(12.6, 4.75, 7.72, 7.8, 6.5, 0.08).handle);                                                                                     // la barana
    // el que raja pel darrere, i el riu que en fa
    for (const x of [-2.5, 0, 2.5]) this.raja.add(feFil([[6.1, 2.9], [7.4, 2.95], [9, 2.75], [10.8, 2.2], [12.4, 1.4], [13.6, 0.5], [14.2, -0.1]].map(([d, y], i) => { const p = aPresa(x, y, -d); return { x: p.x, y: p.y + 0.3, z: p.z, w: 0.6 + i * 0.14 }; }), atm, 0.12));
    this.raja.add(feFil(RIEROL.map((p) => ({ ...p, y: p.y + 0.75, w: p.w * 1.7 + 1 })), atm)); this.raja.visible = false; fora.add(this.raja);
    this.actualitza(0, false);
  }

  /** Les dues agulles marquen igual. */
  get equilibrat(): boolean { return this.igual > 0.97; }
  obre(): void { this.obert = true; this.ple = this.atm.aigua.value as number; this.raja.visible = true; }
  /** Acte 4: el tanquen des de dins. Deixa de rajar, i el nivell del llac el mana el guió (la riuada). */
  tanca(): void { this.obert = false; this.raja.visible = false; }
  /** Torna el llac al seu lloc o el deixa buit del tot (per començar a mitges). */
  salta(): void { this.omple = true; this.igual = 1; this.obre(); this.baixat = 1; }
  /** La roda, per posar-hi les mans (guio.ts, posaMans). */
  get volant(): THREE.Object3D { return this.roda; }
  /** Una partida desada: la roda i la palanca ja al seu lloc, sense tornar a girar. */
  assenta(): void { this.roda.rotation.z = this.omple ? -Math.PI * 3 : 0; this.palanca.actualitza(9, this.obert ? 1 : 0); }

  actualitza(dt: number, corrent: boolean): void {
    this.t += dt; this.igual = THREE.MathUtils.clamp(this.igual + (this.omple ? dt / 6 : -dt / 2.5), 0, 1);
    if (this.obert) { const r = this.depressa; this.baixat = Math.min(1, this.baixat + (r && this.baixat < r.fins ? dt * r.fins / r.segons : dt / BAIXA)); const n = THREE.MathUtils.lerp(this.ple, BUIT, THREE.MathUtils.smootherstep(this.baixat, 0, 1)); this.atm.nivell = n; this.atm.aigua.value = n; }
    const cap = (o: THREE.Object3D, k: 'x' | 'z', a: number, v: number) => { const d = a - o.rotation[k]; o.rotation[k] += Math.sign(d) * Math.min(Math.abs(d), v * dt); };
    cap(this.roda, 'z', this.omple ? -Math.PI * 3 : 0, 7); this.palanca.actualitza(dt, this.obert ? 1 : 0);
    const g = (k: number) => 2.2 - k * 4.1, llac = this.obert ? 1 - 0.85 * this.baixat : 0.86; this.agulles[0].rotation.z = g(llac); this.agulles[1].rotation.z = g(this.igual * llac) + (this.omple && !this.equilibrat ? Math.sin(this.t * 21) * 0.03 : 0);
    (this.pilot.material as THREE.MeshBasicNodeMaterial).color.set(!corrent ? '#3a1512' : this.equilibrat ? '#8dff9a' : '#ffb347').multiplyScalar(corrent ? 1.8 : 1);
  }
}

/** Ferro pintat de verd, que s'escrostona i rovella, i més brut a baix (la pluja que esquitxa del terra): com el quadre de l'antena (1385). */
function pintura(): THREE.MeshStandardNodeMaterial {
  const m = new THREE.MeshStandardNodeMaterial({ metalness: 0.2 }), p = positionWorld, alt = p.y.sub(D);
  const taca = mx_noise_float(p.mul(vec3(7, 3, 7))).mul(0.6).add(mx_noise_float(p.mul(34)).mul(0.3)), r = smoothstep(0.2, 0.34, taca.add(smoothstep(0.6, 0.15, alt).mul(0.25)));
  const verd = mix(vec3(0.07, 0.115, 0.105), vec3(0.095, 0.15, 0.135), mx_noise_float(p.mul(vec3(2, 40, 2))).mul(0.5).add(0.5));
  const rovell = mix(vec3(0.12, 0.05, 0.022), vec3(0.24, 0.11, 0.045), mx_noise_float(p.mul(110)).mul(0.5).add(0.5));
  m.colorNode = mix(mix(verd, rovell, r), vec3(0.06, 0.055, 0.05), smoothstep(0.5, 0.05, alt).mul(0.55)); m.roughnessNode = mix(0.5, 0.9, r) as any;
  return m;
}

function text(ls: string[], x: number, y: number, z: number, w: number, h: number): THREE.Mesh {
  const c = document.createElement('canvas'); c.width = 512; c.height = Math.round(512 * h / w); const g = c.getContext('2d')!; g.fillStyle = '#d8d0ba'; g.fillRect(0, 0, c.width, c.height); g.fillStyle = '#2a2723'; g.textAlign = 'center'; g.textBaseline = 'middle';
  ls.forEach((l, i) => { let p = c.height / (ls.length + 0.5) * (i ? 0.66 : 0.9); g.font = `600 ${p}px system-ui, sans-serif`; const a = g.measureText(l).width; if (a > 470) { p *= 470 / a; g.font = `600 ${p}px system-ui, sans-serif`; } g.fillText(l, 256, c.height * (i + 0.5) / ls.length); });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; const o = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardNodeMaterial({ map: t, roughness: 0.85 })); o.position.set(x, y, z); o.receiveShadow = true; return o;
}
