/**
 * L'holograma de la Draga, damunt de la taula de llum (1942): el model de models/draga.py com una maqueta de vidre amb les vores dibuixades. El buc, en blau clar;
 * el camí de l'aire, en vermell, i la vàlvula mestra, en groc (com la roda de «Vuit vàlvules», a Vesper), es veuen a través. La imatge és quieta i neta: res de
 * ratlles que passen ni de pampallugues.
 *
 * Quan encaixen els tres vidres, el dibuix pla s'aixeca de la taula i agafa gruix. Després passa per tres vistes, al pas de la conversa (main.ts, `ensenyaDraga`):
 * de front, de dalt i de babord, cadascuna amb les seves mides. S'hi pot tornar amb les pinces dels vidres.
 *
 * L'ordre del dibuix fa que s'entengui: les arestes que queden al darrere, molt fluixes; l'aire; les cares, com un vidre que es marca de costat; i les arestes del davant.
 */
import * as THREE from 'three/webgpu';
import { LineSegments2 } from 'three/addons/lines/webgpu/LineSegments2.js';
import { LineSegmentsGeometry } from 'three/addons/lines/LineSegmentsGeometry.js';
import { color, float, normalView, positionViewDirection, positionWorld, smoothstep, texture, uniform, uv } from 'three/tsl';
import { carregaGlb } from '../glb';
import { T } from '../veus';

const { damp, lerp, smoothstep: ss } = THREE.MathUtils, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), GRAUS = Math.PI / 180;
const BLAU = 0xa9d4f2, VERMELL = 0xff5230, GROC = 0xffc94a, PAPER = 0xf4ead2;
/** Metres de la sala per metre de la Draga: 529 m fan 2,3 m, i en girar no surt de la taula. */
export const ESCALA = 1 / 230;
/** On sura; i on és el dibuix pla de la taula (sales.ts, `planol`) i a quina escala: d'allà s'aixeca. */
const SURA = V(11, 18.42, 3.1), PLA = V(10.989, 17.33, 3.127), ESCALA_PLA = 2.6 * 4 / 2048, PUJA = 3.2;

export type Vista = 'front' | 'dalt' | 'babord';
export const VISTES: Vista[] = ['front', 'dalt', 'babord'];
/** Cap on mira a cada vista: la guinyada i la inclinació, en graus. De front i de dalt, una mica de biaix, que es noti que té volum. */
const GIR: Record<Vista, [number, number]> = { front: [193, 5], dalt: [90, 76], babord: [90, 3] };
/** La càmera de les vistes: molt lluny i amb el zoom tancat, com una projecció. Comença a pintar a PROP metres: la paret i l'Iri, que hi són pel mig, no hi surten. */
const LLUNY = 6.4, PROP = 5.2, ZOOM = { front: [13.4, 0.03, -0.06], dalt: [15.5, 0, 0.02], babord: [17.5, 0, -0.1], mestra: [8.4, 0.16, -0.07] } as const;
type U = { value: number };
const gir = (yaw: number, pitch: number) => new THREE.Quaternion().setFromAxisAngle(V(1), pitch * GRAUS).multiply(new THREE.Quaternion().setFromAxisAngle(V(0, 1), yaw * GRAUS));

export class Holograma {
  /** Quanta llum queda a la sala (AcabatSales.zones: les parets són cuites), només a les oficines i fins a la mampara: qui treballa al fons no perd el llum. */
  readonly zones: THREE.Node<'float'>;
  /** S'encén la vàlvula mestra, i la càmera s'hi acosta. */
  mestra = false; private anomenada = false;
  private grup = new THREE.Group(); private nau = new THREE.Group(); private claror = new THREE.PointLight(0x9fd0ff, 0, 5, 1.4); private ordre = 20;
  private llum = uniform(0); private entra = uniform(0.2); private surt = uniform(0.2); private roda = uniform(0.25); private nom = uniform(0); private sala = uniform(1); private mides: Record<Vista, U> = { front: uniform(0), dalt: uniform(0), babord: uniform(0) };
  private t = -1; private yaw = 90; private pitch = -90; private ara: Vista | null = null; private cam = { fov: 17, x: 0, y: 0 }; private vistes = new Set<Vista>();

  constructor(scene: THREE.Scene, private taula: { llum: THREE.Mesh }) {
    this.grup.add(this.nau); this.grup.visible = false; this.claror.position.copy(SURA).add(V(0, 0.1, 0.6)); scene.add(this.grup, this.claror);
    const p: any = positionWorld, dins: any = smoothstep(-0.5, 2, p.x).mul(smoothstep(15.95, 15.85, p.x)).mul(smoothstep(16.2, 16.3, p.y)); this.zones = float(1).sub(dins.mul(float(1).sub(this.sala))) as any;
  }

  // ---- El que passa ----
  /** S'aixeca de la taula. */
  obre(): void { this.t = 0; }
  /** Ja hi era (una partida desada). */
  salta(): void { this.t = PUJA; this.sala.value = 0.55; this.vistes = new Set(VISTES); this.anomenada = true; }
  /** Es posa de cara a una vista; null, gira a poc a poc. */
  posaVista(v: Vista | null): void { this.ara = v; if (v) this.vistes.add(v); }
  get vista(): Vista | null { return this.ara; }
  /** Quanta llum queda allà on és `p` (per als llums que segueixen l'Iri). */
  penombra(p: THREE.Vector3): number { return p.y > 16.2 && p.x < 15.9 ? lerp(1, this.sala.value as number, ss(p.x, -0.5, 2)) : 1; }

  /** `mirant`: hi ha la càmera a sobre (més fosc). */
  actualitza(dt: number, mirant: boolean): void {
    if (this.t < 0) return; this.t = Math.min(PUJA, this.t + dt); this.grup.visible = true;
    const k = ss(this.t, 0.5, PUJA), dret = ss(this.t, 0.9, PUJA), g = (u: U, a: number, v = 2.5) => { u.value = damp(u.value, a, v, dt); }, a = this.ara, tot = this.vistes.has('babord');
    this.llum.value = ss(this.t, 0, 0.9); g(this.sala, mirant ? 0.2 : 0.55, 1.6); this.claror.intensity = 5 * k * this.llum.value; (this.taula.llum.material as THREE.MeshBasicNodeMaterial).color.setHex(0xc9bd98).multiplyScalar(lerp(1, 0.13, ss(this.t, 0.2, 1.8)));
    g(this.entra, this.vistes.size ? 1 : 0.2); g(this.surt, tot ? 1 : 0.2); g(this.roda, this.mestra || tot && !a ? 1.15 : 0.3); if (this.mestra) this.anomenada = true; g(this.nom, this.mestra || this.anomenada && a === 'babord' && this.mides.babord.value > 0.5 ? 1 : 0, 3);
    // cap on mira: mentre s'aixeca, de la taula a dreta; després, la vista, pel camí curt
    if (this.t < PUJA) { this.pitch = lerp(-90, 6, dret); this.yaw = 90 + 14 * dret * dret; }
    else if (!a) { this.yaw += 9 * dt; this.pitch = damp(this.pitch, 6, 2, dt); }
    else { const [y, p] = GIR[a]; this.yaw = damp(this.yaw, y + 360 * Math.round((this.yaw - y) / 360), 2.8, dt); this.pitch = damp(this.pitch, p, 2.8, dt); }
    for (const v of VISTES) { const [y, p] = GIR[v], hi = a === v && Math.abs(((this.yaw - y) % 360 + 540) % 360 - 180) < 2 && Math.abs(this.pitch - p) < 2; g(this.mides[v], hi ? 1 : 0, hi ? 5 : 12); }
    this.nau.quaternion.copy(gir(this.yaw, this.pitch)); const e = lerp(ESCALA_PLA, ESCALA, k); this.nau.scale.set(e * lerp(0.004, 1, k), e, e); this.grup.position.lerpVectors(PLA, SURA, k);
  }

  /** La càmera de les vistes. `entra`, el primer fotograma (sense camí). */
  camera(c: THREE.PerspectiveCamera, dt: number, entra: boolean): void {
    const [fov, x, y] = ZOOM[this.mestra ? 'mestra' : this.ara ?? 'babord'], q = entra ? 99 : 2.4, f = fov * Math.max(1, 1.55 / c.aspect), m = this.cam; m.fov = damp(m.fov, f, q, entra ? 1 : dt); m.x = damp(m.x, x, q, entra ? 1 : dt); m.y = damp(m.y, y, q, entra ? 1 : dt);
    c.position.set(SURA.x + m.x, SURA.y + m.y, SURA.z + LLUNY); c.lookAt(SURA.x + m.x, SURA.y + m.y, SURA.z); c.fov = m.fov; c.near = PROP; c.updateProjectionMatrix();
  }

  // ---- Com es dibuixa ----
  async carrega(): Promise<void> {
    const g = (await carregaGlb.loadAsync('sales/draga.glb')).scene, geo = (n: string) => { const o = g.getObjectByName(n) as THREE.Mesh | undefined; if (!o?.geometry) throw new Error(`draga.glb: falta ${n}`); return o.geometry; };
    const lin = (n: string) => { const a = geo(n), p = a.attributes.position, i = a.index, v: number[] = []; for (let k = 0, m = i ? i.count : p.count; k < m; k++) { const q = i ? i.getX(k) : k; v.push(p.getX(q), p.getY(q), p.getZ(q)); } return new LineSegmentsGeometry().setPositions(v); };
    const fort = lin('l_fort'), fi = lin('l_fi'), casc = geo('casc');
    this.linies(fi, BLAU, 0.9, 0.04); this.linies(fort, BLAU, 1.1, 0.1);                                               // el que queda darrere, com si es veiés a través
    for (const [n, k] of [['entra', this.entra], ['surt', this.surt]] as const) { this.fons(geo(n)); this.cares(geo(n), VERMELL, 0.34, 0.5, k); this.linies(lin('l_' + n), VERMELL, 1.2, 0.5, k); }
    this.fons(geo('mestra')); this.cares(geo('mestra'), GROC, 0.75, 0.25, this.roda); this.linies(lin('l_mestra'), GROC, 1.6, 1, this.roda);
    this.cares(casc, BLAU, 0.004, 0.09); this.fons(casc); this.cares(casc, BLAU, 0.035, 0.4); this.linies(fi, BLAU, 1.1, 0.62); this.linies(fort, BLAU, 1.6, 0.95); this.cares(geo('rotol'), PAPER, 0.8, 0);
    this.posaMides();
  }
  private posa(o: THREE.Object3D, on: THREE.Object3D = this.nau): void { o.renderOrder = this.ordre++; o.frustumCulled = false; on.add(o); }
  /** Només la profunditat: el que es dibuixi després i quedi darrere no es veu. */
  private fons(g: THREE.BufferGeometry): void { this.posa(new THREE.Mesh(g, new THREE.MeshBasicNodeMaterial({ colorWrite: false, transparent: true, polygonOffset: true, polygonOffsetFactor: 1.5, polygonOffsetUnits: 2 }))); }
  /** Un vidre: gairebé res de cara, i més marcat com més de costat es veu. */
  private cares(g: THREE.BufferGeometry, c: number, cara: number, vora: number, k: any = float(1)): void {
    const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }), n: any = normalView, d: any = positionViewDirection;
    m.colorNode = color(c); m.opacityNode = float(1).sub(n.dot(d).abs()).pow(2.4).mul(vora).add(cara).mul(this.llum).mul(k) as any; this.posa(new THREE.Mesh(g, m));
  }
  private linies(g: LineSegmentsGeometry, c: number, px: number, opac: number, k: any = float(1), on?: THREE.Object3D): void {
    const m = new THREE.Line2NodeMaterial({ color: c, linewidth: px, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }); (m as any).opacityNode = this.llum.mul(opac).mul(k); this.posa(new LineSegments2(g, m), on);
  }
  /** Una ratlla de text, de cara (tots surten de text/ca.json: cap no és al model). `ancora`: 0, comença a `on`; 1, hi acaba. `cap`, l'amplada que té: si una traducció és més llarga, s'encongeix. */
  private lletra(s: string, on: THREE.Vector3, mida: number, k: any, c = PAPER, ancora = 0.5, dreta = false, cap = 9): void {
    const cv = document.createElement('canvas'), x = cv.getContext('2d')!, f = '600 96px ui-monospace, monospace'; x.font = f; cv.width = Math.ceil(x.measureText(s).width) + 24; cv.height = 128; x.font = f; x.fillStyle = '#fff'; x.textBaseline = 'middle'; x.fillText(s, 12, 66); mida *= Math.min(1, cap / (mida * cv.width / 96));
    const t = new THREE.CanvasTexture(cv), w = mida * cv.width / 96, m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending }), o = new THREE.Mesh(new THREE.PlaneGeometry(w, mida * 128 / 96), m); t.anisotropy = 8;
    m.colorNode = color(c); m.opacityNode = (texture(t, uv()) as any).a.mul(this.llum).mul(k); o.rotation.z = dreta ? Math.PI / 2 : 0; o.position.copy(on).add(dreta ? V(0, (0.5 - ancora) * w) : V((0.5 - ancora) * w)); this.posa(o, this.grup);
  }

  /** Les mides de cada vista: planes i de cara, posades als punts de la nau tal com queda quan s'ha aturat. */
  private posaMides(): void {
    const R = T.retols, M = R.dragaMides;
    for (const v of VISTES) {
      const q = gir(...GIR[v]), k = this.mides[v], seg: number[] = [], l = (...p: THREE.Vector3[]) => { for (let i = 1; i < p.length; i++) seg.push(...p[i - 1].toArray(), ...p[i].toArray()); };
      /** Un punt de la nau: `a`, metres cap a proa; `h`, cap amunt; `x`, cap a estribord (com a models/draga.py). */
      const p = (a: number, h: number, x = 0) => V(x, h, -a).applyQuaternion(q).multiplyScalar(ESCALA);
      /** Una cota de plànol entre dos punts. `on`: a quina alçada (o, si és dreta, a quina x) es posa la línia. */
      const cota = (a: THREE.Vector3, b: THREE.Vector3, on: number, s: string, dreta = false, mida = 0.066) => {
        const u = dreta ? 'x' : 'y', sg = Math.sign(on - a[u]), z = Math.max(a.z, b.z), A = a.clone().setZ(z), B = b.clone().setZ(z), n = V(); A[u] = B[u] = on; n[u] = sg; const t = B.clone().sub(A).normalize().add(n).multiplyScalar(0.014);
        for (const [e, E] of [[a, A], [b, B]]) { l(e.clone().setZ(z).addScaledVector(n, 0.025), E.clone().addScaledVector(n, 0.025)); l(E.clone().sub(t), E.clone().add(t)); } l(A, B); this.lletra(s, A.clone().add(B).multiplyScalar(0.5).addScaledVector(n, mida * 0.8), mida, k, PAPER, 0.5, dreta);
      };
      if (v === 'front') { const x = p(261, 0, -78).x + 0.09; cota(p(261, -78), p(261, 78), x, M.boca, true, 0.045); this.lletra(R.proa, V(x + 0.03, p(261, -78).y - 0.045), 0.03, k, PAPER, 1); }
      if (v === 'dalt') {
        const y = p(261, 0, 78).y; cota(p(261, 0, 78), p(-268, 0, 78), y + 0.13, M.eslora); cota(p(84, 57, -54), p(36, 57, -54), -0.5, M.diposit, false, 0.05); this.lletra(R.planta, p(-268, 0, 0).setY(-0.5), 0.045, k, PAPER, 1);
        [60, -10, -80, -150].forEach((a, i) => [30, -30].forEach((x, j) => this.lletra(String(j * 4 + i + 1), p(a, 81, x), 0.055, k)));
      }
      if (v === 'babord') {
        cota(p(261, 78), p(-268, 18), 0.72, M.eslora); cota(p(-205, -39.9), p(-205, 118), p(-268, 0).x + 0.13, M.alt, true, 0.055); const b = p(66, -152, -24); R.resta.forEach((s, i) => this.lletra(s, b.clone().add(V(-0.12, 0.02 - i * 0.056)), 0.04, k, VERMELL, 1));
        // el caixetí: la casa, la vista i on és l'original
        const x0 = 0.16, x1 = 1.16, y1 = -0.5, y0 = -0.68, m = (y0 + y1) / 2, xm = 0.5; l(V(x0, y0), V(x1, y0), V(x1, y1), V(x0, y1), V(x0, y0)); l(V(x0, m), V(x1, m)); l(V(xm, m), V(xm, y1));
        this.lletra(T.models.kessel, V((x0 + xm) / 2, (m + y1) / 2), 0.038, k, PAPER, 0.5, false, xm - x0 - 0.02); this.lletra(R.babord, V((xm + x1) / 2, (m + y1) / 2), 0.036, k, PAPER, 0.5, false, x1 - xm - 0.02); this.lletra(R.projeccio, V((x0 + x1) / 2, (y0 + m) / 2), 0.04, k, PAPER, 0.5, false, x1 - x0 - 0.04);
        // el nom de la mestra, que s'encén amb ella
        const w = p(-6, -9, -30).setZ(0.4), c = w.clone().add(V(0.17, -0.12)); this.linies(new LineSegmentsGeometry().setPositions([...w.clone().add(V(0.05, -0.035)).toArray(), ...c.toArray(), ...c.toArray(), ...c.clone().add(V(0.05)).toArray()]), GROC, 2, 1, this.nom, this.grup); this.lletra(R.mestra, c.clone().add(V(0.055)), 0.05, this.nom, GROC, 0);
      }
      this.linies(new LineSegmentsGeometry().setPositions(seg), PAPER, 1.1, 0.7, k, this.grup);
    }
  }
}
