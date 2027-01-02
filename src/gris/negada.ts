/**
 * La part 3, la vall negada (guió: _esbossos/lluna-grisa/guio-vall-negada.md), en caixes grises sobre la vall de la part 1 amb el llac a dalt
 * (RIUADA.cop). L'Iri, sola i sense ràdio: la nit a la teulada de l'escola, la llançadora de la Vet que passa (i ella s'amaga), la guarda que
 * beu; la corda de les banderoles per recuperar «La Puntual»; a rem fins a la presa, d'ombra en ombra perquè el focus no la vegi; a la boia,
 * la vàlvula a mitges perquè la guarda es purgui i obri la cambra de bombes; i, a dins, el viatge fins a Cabal, el precinte i la ràdio.
 *
 * Guio (guio.ts) la crea i li passa el que fa servir; main.ts no en sap res més que `guio.camFixa`, `guio.foscor` i la tecla L (el llum del casc).
 *   ?inici=negada         el pròleg (la nit)          ?inici=negada-barca   la corda (acte 1)
 *   ?inici=negada-rem     a la barca, a la plaça       ?inici=negada-boia    a la boia, amb la barca amarrada
 *   ?inici=negada-dins    a la cambra de bombes (acte 4)
 *   ?inici=negada-vol     la part 5, el vol (volta.ts): només l'escena, amb la barca amarrada a la boia, i el focus (escombraVol)
 */
import { statsTram } from './estadistiques';
import * as THREE from 'three/webgpu';
import RAPIER from '@dimforge/rapier3d-compat';
import { carregaGlb } from './glb';
import type { Atmosfera } from '../atmosfera';
import type { Bruna } from '../bruna';
import type { Barca } from './barca';
import { Manega } from './manega';
import { Motors } from './motors';
import type { Musica } from './musica';
import type { Bici } from './bici';
import type { Lloc } from './lloc';
import type { So } from './so';
import { T, type Veus, type Linia } from './veus';
import type { Accio, Caixa, Guio, Pista } from './guio';
import { RIUADA, costatLlac } from './riuada';
import { ES, GIR_ESCOLA, aEscola } from './escola';
import { GIR_PRESA, MODEL_BOIA, aPresa } from './zones';
import { dePresa } from './vall';
import { alCami } from './cisterna/cami6';
import { placa } from './presa/sales';
import { decideix, decidit } from './desa';
import { carregaPeces } from './peces';
import { placaGuarda } from './planols';
import { llancadora } from './llancadora';
import { abs, atan, cos, dot, exp, float, length, lights, max, mx_noise_float, normalView, positionView, positionViewDirection, positionWorld, pow, sin, smoothstep, time, uniform, uv, vec2, vec3 } from 'three/tsl';
import { despres } from './temps';
import { Volant } from './volant';

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const espera = (s: number) => new Promise<void>((r) => despres(r, s * 1000));
/** L'aigua de tota la part: on la va deixar la descàrrega del final de la part 1. */
export const NIVELL_P3 = RIUADA.cop;
/** Si l'ombra de la caseta va veure l'Iri a la part 1 (desa.ts): el focus va més de pressa. */
const VISTA = decidit('vista'), PROVA_BOT = new URLSearchParams(location.search).has('bot');
const N = NIVELL_P3;
/** La teulada de l'escola (escola.py: H = 4,1, i el terrat a sobre); z, cap a la plaça. */
export const TEULADA = aEscola(0, 4.12, 0), XEMENEIA = aEscola(-4.6, 4.12, -1.6), GANXO = aEscola(-1.2, 4.12, 3.55), CLARABOIA = aEscola(2.6, 4.2, -1.3);
/** Per on passa la corda quan penja del ganxo: la vora del terrat, un pèl enfora de la façana. */
const RAFEC = aEscola(-1.2, 4.29, 4.2);
/** «La Puntual», encallada contra una teulada a l'altra banda de la plaça, i on queda quan arriba a l'escola. */
const BARCA0 = aEscola(-1.2, 0, 15.5).setY(N), AMARRA = aEscola(-1.2, 0, 6.6).setY(N);      // (la popa, de cara a la façana, z = 4: 2,1 m del mig a la punta i mig d'aire; més lluny, des de la teulada no s'hi arriba d'un salt. Abans, a 5,15, hi entrava un metre: 1856)
/** D'on surt l'eix del rem fins a la boia (el focus i les ombres hi estan ajustats: no es mou amb l'amarra). */
const SURT_REM = aEscola(-1.2, 0, 5.15).setY(N);
/** La boia de recollida, davant de la presa, i on s'hi acobla la guarda (a l'altra banda de la boia que no pas la presa). */
export const BOIA = aPresa(-8, N, 24), BOIA_R = 1.9, DOC_DIR = aPresa(-8, 0, 30).sub(aPresa(-8, 0, 24)).normalize(), DOC = BOIA.clone().addScaledVector(DOC_DIR, BOIA_R + 3.45).setY(N + 2.5);      // (un metre més lluny: els motors es ficaven dins la boia, 1503)
/** On l'Iri deixa la barca, lligada a la boia (part 3), i on la troben a la part 5. */
export const BARCA_BOIA = BOIA.clone().addScaledVector(DOC_DIR, -BOIA_R - 1.2);
/** De costat a la boia (de punta, la proa travessava la barana). */
export const GIR_BARCA_BOIA = Math.atan2(DOC_DIR.x, DOC_DIR.z) + Math.PI / 2;
/** El rètol de la boia: al tram de barana del costat del pas (l'obertura de la barana, a dalt de l'escala, és just on s'amarra la barca). */
const RETOL_BOIA = BOIA.clone().addScaledVector(DOC_DIR.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), -Math.PI / 6), -BOIA_R + 0.3).setY(N + 0.95), GIR_RETOL_BOIA = Math.atan2(DOC_DIR.x, DOC_DIR.z) - Math.PI / 6;
/** La mànega quan la guarda beu: on s'acobla a la boia, i d'on surt i cap on, amb la guarda a `p`. */
export const ACOBLA = BOIA.clone().addScaledVector(DOC_DIR, BOIA_R - 0.4).setY(N + 0.8);
export const surtManega = (p: THREE.Vector3) => p.clone().addScaledVector(DOC_DIR, -1.7).setY(p.y - 1.3);
/** L'escotilla de la cambra de bombes, al costat de la guarda que mira la boia. */
const ESCOTILLA = DOC.clone().addScaledVector(DOC_DIR, -2.0).setY(N + 2.25);
/** (1891) La frontissa de la seva porta (el node «escotilla» del model), com a la terminal; i quant triguen a obrir-se-li i a posar-se o recollir-se la mànega (s). */
const EIX_ESC = V(0.158, 0.987, 0).normalize(), OBRE = 1.1, MANEGA = 1;
/** Què gira la roda de la boia de cada posició de la vàlvula a la següent (rad): tancar, com les agulles del rellotge. */
const PAS_V = -2.2;
/** La porta de la muntanya d'on surt la guarda, i cap on se'n va (a l'est, per sobre del congost). */
export const PORTA_G = aPresa(-118, 21.5, 8), EST = V(470, 95, -470);
/** El focus de la caseta de dalt de la presa. */
export const FOCUS = aPresa(-18, 27.6, 1.2);
/** On és el model i d'on surt la llum: damunt del terrat (1629). El que veu el focus es continua mirant des de FOCUS, que no canviïn els llocs on enxampa. */
const FOCUS_LLUM = aPresa(-18, 27.75 + 1.05, 1.2);
/** La força del focus (cd): de dia ha de fer una taca clara. Amb 90.000 cremava la riba i l'aigua, i semblava neu. */
const FOCUS_CD = 900;
/** Fins on escombra el focus a banda i banda de l'eix presa–escola (rad), i l'obertura del con: el que en queda fora, no ho veu mai (1568). */
export const ESCOMBRA = 0.16, CON_F = 0.075;
/** El tros a rem, d'ombra en ombra (1650, 1657): fins on va el focus a banda i banda del camí, i de quina a quina distància de la presa hi arriba (m). */
const ESCOMBRA_REM = 0.62, REM_DE = 44, REM_A = 212;
/** L'eix de l'escombrada: el punt del camí on és la barca, vist des del focus (a prop de la presa, la boia queda molt de costat). */
const eixRem = (p: THREE.Vector3) => { const u = BOIA.clone().sub(SURT_REM).setY(0), k = THREE.MathUtils.clamp(p.clone().sub(SURT_REM).setY(0).dot(u) / u.lengthSq(), 0, 1), q = SURT_REM.clone().addScaledVector(u, k); return Math.atan2(q.x - FOCUS.x, q.z - FOCUS.z); };
/** La runa que sura: a quants metres de l'escola, quant al costat del camí i quina peça. De l'una a l'altra s'hi arriba entre dues passades de llum. */
export const OMBRES = ([[70, -4, 'teulada'], [98, 8, 'diposit'], [126, -7, 'moll'], [153, 6, 'teulada'], [180, -7, 'diposit'], [208, 5, 'moll'], [236, -4, 'teulada']] as [number, number, string][]).map(([s, c, nom]) => {
  const u = BOIA.clone().sub(SURT_REM).setY(0).normalize(), p = SURT_REM.clone().addScaledVector(u, s).addScaledVector(V(-u.z, 0, u.x), c), x = p.x - FOCUS.x, z = p.z - FOCUS.z;
  const d = Math.hypot(x, z);      // (`fi`: fins on arriba l'ombra; a posta, més curta que la de debò: si no, les ombres es tocaven i es passava sense mirar)
  return { p, nom, d, fi: Math.max(d * 1.13, d + 14), az: Math.atan2(x, z), w: 4.2 };
});
const aOmbra = (o: { d: number; fi: number; az: number; w: number }, l: number, az: number) => l > o.d - 0.5 && l < o.fi && Math.abs(Math.atan2(Math.sin(az - o.az), Math.cos(az - o.az))) < o.w / o.d;
/** La cambra de bombes, a dins de la guarda: lluny de tot, a dalt del cel (és tancada i no es veu res de fora). */
const SALA = V(0, 420, 0), SALA_M = { x: 1.6, z: 1.25, h: 2.3 };
/** La marca de nivell nova, a la cara de la presa del costat del llac. */
const MARCA = aPresa(14, N + 3.4, 3.15);
/** La guarda: quant triga a sortir, quant beu, quant triga a marxar, i quant s'està fora. */
const RECOLLIDA = { surt: 12.5, beu: 32, marxa: 12, fora: 50, purga: 3.2, oberta: 18 };      // (oberta: 18 s, i l'Iri avisa, 1565)

export type PasP3 = 'nit' | 'barca' | 'rem' | 'dins' | 'vol' | 'fi';
export interface FotoP3 { pas: PasP3; ganxo: boolean; estirades: number; valvula: number; vist: string[]; t: number; tram: number; trams: Record<string, number> }
type Estat = 'fora' | 'surt' | 'beu' | 'marxa';

export class Negada {
  pas: PasP3 = 'nit';
  /** La corda de les banderoles: si passa pel ganxo de la canal, i quantes estirades ha fet anar la barca. */
  ganxo = false; estirades = 0;
  /** La vàlvula de l'acoblament de la boia: 0 oberta, 1 a mitges, 2 tancada. */
  valvula = 0;
  readonly vist = new Set<string>();
  private t = 0; private tram = 0; private trams: Record<string, number> = {};
  private escena!: THREE.Scene; private mon!: RAPIER.World;
  private guarda = new THREE.Group(); private model: THREE.Object3D | null = null; private motors: Motors | null = null;
  private estat: Estat = 'fora'; private estatT = 0; private esperaFora = 30; private purga: 'no' | 'avisa' | 'oberta' | 'feta' = 'no'; private purgaT = 0;
  private llumEsc = new THREE.PointLight(0xffa040, 0, 9, 1.4);
  private escotilla: THREE.Object3D | null = null; private escK = 0; private volant: Volant | null = null; private manega!: Manega; private llanterna!: THREE.SpotLight; private conLl!: THREE.Mesh; private llAngle = 0;
  private llibreta: THREE.Mesh | null = null;
  private capFocus = new THREE.Group(); private peuFocus = new THREE.Group(); private vidreFocus!: THREE.Mesh;
  private focus!: THREE.SpotLight; private conF!: THREE.Mesh; private focusAngle = 0; private vista_ = 0; private enxampada = 0;
  /** El tros a rem (1657): cap on mira el focus, a quina ombra és ara i des de quan, l'última on es va aturar, i quantes vegades l'ha vist. */
  private focusAz = 0; private franjaAz = uniform(0); private franja!: THREE.Mesh; private runa: THREE.Object3D[] = []; private ombraAra = -1; private ombraT = 0; private avisat = false; refugi = -1; vegades = 0;
  private corda!: THREE.Mesh; private corda2!: THREE.Mesh; private corda3!: THREE.Mesh; private ganxoK = 0; private cordaCau = 0; private cordaDe = V(0, 0, 0); private llumCasc!: THREE.SpotLight; private casc = false;
  private llancadora = new THREE.Group(); private fars = uniform(1); private aigua!: THREE.Mesh; private sala = new THREE.Group();
  private ocupat = false; private vel!: THREE.Mesh;
  /** Per a la prova automàtica: el darrer que ha vist el focus. */
  raig = { dins: false, dir: 0 };
  /** Per a la prova automàtica: el darrer que ha dit la guarda o la Kessel. */
  readonly avisos: string[] = [];

  constructor(private g: Guio, private l: Lloc, private veus: Veus, private so: So, private atm: Atmosfera, private bruna: Bruna, private barca: Barca, private bici: Bici) {
    // (1564) la barca no es fica sota el ràfec de l'escola (parets a ±6,9 i ±3,9; un metre de marge), i (1567) topa amb la boia en lloc de travessar-la
    l.poble.pintada.neta();      // (1576) l'aigua se n'ha endut el gris de la Kessel
    const o = aEscola(0, 0, 0), Y = V(0, 1, 0);
    barca.pas_ = { centre: BOIA, radi: BOIA_R, on: BARCA_BOIA, gir: GIR_BARCA_BOIA, dalt: BOIA.clone().addScaledVector(DOC_DIR, -1.4).setY(N + 0.4) };
    barca.vora = (x, z) => {
      const l = V(x - o.x, 0, z - o.z).applyAxisAngle(Y, -GIR_ESCOLA), px = 8.0 - Math.abs(l.x), pz = 5.0 - Math.abs(l.z);
      return Math.max(px > 0 && pz > 0 ? Math.min(px, pz) : 0, BOIA_R + 0.3 - Math.hypot(x - BOIA.x, z - BOIA.z));
    };
  }

  /** Comença (o torna on era). Espera que main.ts hagi posat `escena`, `mon` i `solid`. */
  async inicia(inici: string | null, foto?: FotoP3): Promise<void> {
    await espera(0);
    this.escena = this.g.escena!; this.mon = this.g.mon!;
    this.atm.nivell = N; this.atm.aigua.value = N; this.l.nau.obj.visible = false; this.l.nau.vestit.visible = false; this.l.nau.casc.visible = false;
    this.l.raigForca.value = 0.35;
    if (inici === 'negada-vol') this.pas = 'vol';
    this.fesEscena(); this.feAccions();
    // (1588) el terrat d'escola.py és a 4,25 (la llosa de xoc de zones.ts): el sòlid hi arriba just, i l'Iri hi va damunt; abans era a 4,18, i l'Iri, que hi
    // apareixia a 4,22, quedava ficada dins la llosa i s'encallava caminant (a 2,3 m de la xemeneia, o de seguida)
    this.g.solid?.(TEULADA.clone().setY(TEULADA.y + 0.07), [6.8, 0.06, 3.8], GIR_ESCOLA);
    if (inici === 'negada-vol') return;
    if (foto) { this.ganxo = foto.ganxo; this.estirades = foto.estirades; this.valvula = foto.valvula; for (const v of foto.vist) this.vist.add(v); this.ganxoK = this.ganxo ? 1 : 0; this.volant?.posa(this.valvula * PAS_V); this.t = foto.t; this.tram = foto.tram; this.trams = { ...foto.trams }; }
    const pas = foto?.pas ?? (inici === 'negada-barca' ? 'barca' : inici === 'negada-rem' || inici === 'negada-boia' ? 'rem' : inici === 'negada-dins' ? 'dins' : 'nit');
    if (pas === 'nit') { void this.nit(); return; }
    this.vist.add('alba'); this.casc = true; this.pas = pas;
    if (pas === 'barca') { this.posaBarca(); if (!foto) this.bruna.teletransporta(TEULADA.clone().setY(TEULADA.y + 0.23)); }
    if (pas === 'rem') {
      if (inici === 'negada-rem') { this.barca.posa('aigua', AMARRA, GIR_ESCOLA); this.bruna.teletransporta(aEscola(-1.2, 4.35, 3.2)); }
      if (inici === 'negada-boia') { this.barca.posa('aigua', BARCA_BOIA.clone(), GIR_BARCA_BOIA); this.bruna.teletransporta(BOIA.clone().setY(N + 0.45)); this.esperaFora = 6; }
      this.estirades = 3; this.ganxo = true; this.ganxoK = this.cordaCau = 1; this.vist.add('bondia');
    }
    if (pas === 'dins') void this.dins();
  }

  // ---- L'escena, en caixes grises ----
  private fesEscena() {
    const S = this.escena, gris = (c: string, e = 0) => new THREE.MeshStandardNodeMaterial({ color: new THREE.Color(c), roughness: 0.85, emissive: new THREE.Color(c), emissiveIntensity: e });
    // l'acabat, fet aquí mateix (sense coure): colors i rugositats de debò, i formes més que caixes; els cossos i els llocs no canvien
    const mat = (c: string, r = 0.7, m = 0) => new THREE.MeshStandardNodeMaterial({ color: new THREE.Color(c), roughness: r, metalness: m });
    const FERRO = mat('#4a5056', 0.55, 0.45), ROVELL = mat('#6a4a36', 0.85, 0.2), GROC = mat('#c9a43a', 0.5, 0.2), NEGRE = mat('#1d1e1f', 0.6);
    const peca = (g: THREE.BufferGeometry, m: THREE.Material, p: THREE.Vector3, pare: THREE.Object3D = S, r?: THREE.Euler) => { const o = new THREE.Mesh(g, m); o.position.copy(p); if (r) o.rotation.copy(r); o.castShadow = o.receiveShadow = true; pare.add(o); return o; };
    const roda = (r: number, m: THREE.Material, p: THREE.Vector3, pare: THREE.Object3D, ry = 0) => { const o = peca(new THREE.TorusGeometry(r, r * 0.13, 8, 24), m, p, pare, new THREE.Euler(0, ry, 0)); for (const a of [0, Math.PI / 2]) peca(new THREE.BoxGeometry(r * 2, r * 0.14, r * 0.14), m, V(0, 0, 0), o, new THREE.Euler(0, 0, a)); peca(new THREE.CylinderGeometry(r * 0.22, r * 0.22, r * 0.3, 12), m, V(0, 0, 0), o, new THREE.Euler(Math.PI / 2, 0, 0)); return o; };
    const caixa = (w: number, h: number, d: number, c: string, p: THREE.Vector3, gir = 0, pare: THREE.Object3D = S) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), gris(c)); m.position.copy(p); m.rotation.y = gir; m.castShadow = m.receiveShadow = true; pare.add(m); return m; };
    // la teulada: la xemeneia i el ganxo de la canal; la corda va de la xemeneia a la barca
    // (la xemeneia, la claraboia i la porta de la muntanya són de models/teulada.py, 1632)
    const grup = (p: THREE.Vector3, gir: number) => { const x = new THREE.Group(); x.position.copy(p); x.rotation.y = gir; S.add(x); return x; };
    const xem = grup(XEMENEIA, GIR_ESCOLA), lluerna = grup(CLARABOIA, GIR_ESCOLA), portal = grup(PORTA_G, GIR_PRESA + 0.4);
    void carregaPeces('teulada', 'dalt', ['xemeneia', 'lluerna', 'lluernaVidre']).then((p) => {
      p.lluernaVidre.material = new THREE.MeshStandardNodeMaterial({ color: new THREE.Color('#9fb8b4'), roughness: 0.05, metalness: 0.1, transparent: true, opacity: 0.45 }); p.lluernaVidre.castShadow = false;
      xem.add(p.xemeneia); lluerna.add(p.lluerna, p.lluernaVidre); });
    void carregaPeces('teulada', 'portal', ['portal']).then((p) => portal.add(p.portal));
    this.g.solid?.(XEMENEIA.clone().add(V(0.2, 0.65, 0).applyAxisAngle(V(0, 1, 0), GIR_ESCOLA)), [0.56, 0.65, 0.36], GIR_ESCOLA);
    { const x = new THREE.Group(); x.position.copy(GANXO); x.rotation.y = GIR_ESCOLA; S.add(x);
      peca(new THREE.BoxGeometry(0.16, 0.03, 0.22), ROVELL, V(0, 0.015, 0), x); peca(new THREE.CylinderGeometry(0.02, 0.02, 0.16, 8), ROVELL, V(0, 0.1, 0), x);
      peca(new THREE.TorusGeometry(0.07, 0.018, 8, 16, Math.PI * 1.3), ROVELL, V(0, 0.22, 0.04), x, new THREE.Euler(0, Math.PI / 2, -0.2)); }
    { const mc = mat('#c9ae6e', 0.9); mc.emissive = new THREE.Color('#3a2f18'); this.corda = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 1, 6), mc); this.corda2 = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 1, 6), mc); this.corda3 = this.corda2.clone(); this.corda.castShadow = this.corda2.castShadow = this.corda3.castShadow = true; S.add(this.corda, this.corda2, this.corda3); }      // (clara i una mica emissiva: que es vegi fins a la barca, 1502)
    // la claraboia de la teulada, amb el vidre trencat: per on es mira l'aula negada (1505)
    peca(new THREE.PlaneGeometry(1.06, 0.86).rotateX(-Math.PI / 2), new THREE.MeshStandardNodeMaterial({ color: new THREE.Color('#0d1b1d'), roughness: 0.2, emissive: new THREE.Color('#0f2a2a'), emissiveIntensity: 0.6 }), V(0, 0.06, 0), lluerna);      // el forat: a sota, l'aigua fosca
    this.g.solid?.(CLARABOIA.clone().setY(CLARABOIA.y + 0.3), [0.65, 0.3, 0.49], GIR_ESCOLA);
    // sota l'aigua (els plans de la culpa): un vel verd al voltant de la càmera, que no deixa veure el reflex de dalt
    { const m = new THREE.MeshBasicNodeMaterial({ color: new THREE.Color('#1c3a36'), transparent: true, opacity: 0.42, side: THREE.BackSide, depthTest: false, depthWrite: false, fog: false }); this.vel = new THREE.Mesh(new THREE.SphereGeometry(0.4, 16, 10), m); this.vel.renderOrder = 999; this.vel.frustumCulled = false; this.vel.visible = false; S.add(this.vel); }
    // la boia: una plataforma rodona que sura, l'acoblament, la vàlvula i el rètol. La de debò és de models/boia.py (+z cap a la guarda); el
    // llum del fanal és de three. Si no hi és (sense l'acabat), la d'abans, de peces de three
    const girBoia = Math.atan2(DOC_DIR.x, DOC_DIR.z), deBoia = (x: number, y: number, z: number) => V(x, y, z).applyAxisAngle(V(0, 1, 0), girBoia).add(BOIA);
    // (2162) la barana, tancada: se'n surt per la barca, i no caminant
    for (let k = 0; k < 24; k++) { const a = k / 24 * Math.PI * 2; this.g.paret?.(BOIA.clone().add(V(Math.sin(a) * 1.82, 1.0, Math.cos(a) * 1.82)), [0.245, 0.65, 0.03], a); }
    if (MODEL_BOIA.children.length) {
      MODEL_BOIA.position.copy(BOIA); MODEL_BOIA.rotation.y = girBoia; S.add(MODEL_BOIA);
      { const c = V(0, 0.82, BOIA_R - 0.95); this.volant = new Volant(MODEL_BOIA.children[0] as THREE.Mesh, { centre: c, eix: V(0, 1, 0), radi: 0.18, rosca: 0.008, dins: (p) => p.y > 0.78 && p.y < 0.9 && Math.hypot(p.x, p.z - c.z) < 0.22 }); }      // (1886) la roda de la vàlvula
      peca(new THREE.SphereGeometry(0.065, 12, 8), new THREE.MeshStandardNodeMaterial({ color: '#3a2a10', emissive: '#ffb347', emissiveIntensity: 1.4 }), deBoia(-1.15, 1.95, -0.75)).castShadow = false;
      this.g.solid?.(BOIA.clone().setY(N - 0.1), [BOIA_R * 0.72, 0.45, BOIA_R * 0.72], 0);
    } else {
      const boia = peca(new THREE.CylinderGeometry(BOIA_R, BOIA_R * 1.05, 0.9, 32), mat('#b5523c', 0.6, 0.15), BOIA.clone().setY(N - 0.1));
      peca(new THREE.CylinderGeometry(BOIA_R + 0.005, BOIA_R + 0.005, 0.16, 32, 1, true), mat('#e4e0d4', 0.6), V(0, 0.12, 0), boia);                              // la franja blanca
      peca(new THREE.CylinderGeometry(BOIA_R * 1.06, BOIA_R * 1.06, 0.12, 32), NEGRE, V(0, -0.32, 0), boia);                                                       // la defensa de goma
      peca(new THREE.CylinderGeometry(BOIA_R - 0.06, BOIA_R - 0.06, 0.03, 32), mat('#5b6066', 0.75, 0.3), V(0, 0.46, 0), boia);                                    // la coberta
      peca(new THREE.TorusGeometry(BOIA_R - 0.12, 0.025, 6, 48), FERRO, V(0, 1.45, 0), boia, new THREE.Euler(Math.PI / 2, 0, 0));                                // la barana
      for (let k = 0; k < 12; k++) { const a = k / 12 * Math.PI * 2; peca(new THREE.CylinderGeometry(0.022, 0.022, 1.0, 6), FERRO, V(Math.cos(a) * (BOIA_R - 0.12), 0.95, Math.sin(a) * (BOIA_R - 0.12)), boia); }
      peca(new THREE.CylinderGeometry(0.05, 0.05, 1.4, 8), FERRO, V(-0.6, 1.15, -0.6), boia); peca(new THREE.SphereGeometry(0.09, 12, 8), mat('#ffb347', 0.3), V(-0.6, 1.9, -0.6), boia);       // el llum de la boia
      this.g.solid?.(BOIA.clone().setY(N - 0.1), [BOIA_R * 0.72, 0.45, BOIA_R * 0.72], 0);
      { const p = BOIA.clone().addScaledVector(DOC_DIR, BOIA_R - 0.4).setY(N + 0.35); peca(new THREE.CylinderGeometry(0.22, 0.26, 0.6, 16), FERRO, p.clone().setY(p.y + 0.3));
        peca(new THREE.CylinderGeometry(0.32, 0.32, 0.06, 16), FERRO, p.clone().setY(p.y + 0.62)); peca(new THREE.CylinderGeometry(0.17, 0.17, 0.08, 16), NEGRE, p.clone().setY(p.y + 0.68)); }      // l'acoblament
      { const p = BOIA.clone().addScaledVector(DOC_DIR, BOIA_R - 0.95).setY(N + 0.4); peca(new THREE.CylinderGeometry(0.06, 0.06, 0.4, 8), FERRO, p.clone().setY(p.y + 0.2));
        roda(0.18, GROC, p.clone().setY(p.y + 0.42), S).rotation.x = -Math.PI / 2; }                                                                              // la vàlvula (la roda)
    }
    placa(S, T.retols.boia, RETOL_BOIA, 0.9, 0.5, { ry: GIR_RETOL_BOIA, fons: '#ece6d6', tinta: '#2a2c2e' });     // el rètol
    // la marca de nivell nova, pintada de fresc a la cara de la presa
    caixa(3.2, 0.12, 0.05, '#f2efe4', MARCA, GIR_PRESA); placa(S, '17,9', MARCA.clone().setY(MARCA.y + 0.32), 0.9, 0.42, { ry: GIR_PRESA, fons: '#f2efe4', tinta: '#2a2c2e' });
    // la guarda: el model de Vesper (models/guarda.glb), l'escotilla de la cambra de bombes, la mànega i la llanterna
    S.add(this.guarda); this.guarda.visible = false;
    void carregaGlb.loadAsync('models/guarda.glb').then((gl) => { this.model = gl.scene; this.motors = new Motors(gl.scene, false); gl.scene.traverse((o) => { if (o instanceof THREE.Mesh) o.castShadow = true; }); this.escotilla = gl.scene.getObjectByName('escotilla') ?? null; this.guarda.add(gl.scene); });
    // (1565) quan s'obre, un llum taronja que fa pampallugues a la boca de l'escotilla: es veu des de la boia i des de l'aigua
    this.llumEsc.position.copy(ESCOTILLA).addScaledVector(DOC_DIR, -0.6).setY(ESCOTILLA.y + 0.2); S.add(this.llumEsc);
    this.manega = new Manega(0.13); S.add(this.manega.grup);
    this.llanterna = new THREE.SpotLight(0xfff1d6, 0, 40, 0.42, 0.5, 1.2); S.add(this.llanterna, this.llanterna.target);
    this.conLl = this.con(0.42, 22, '#fff4dc'); this.conLl.visible = false;
    // el focus de la presa
    { const c = this.capFocus; c.position.copy(FOCUS_LLUM); c.rotation.order = 'YXZ'; c.rotation.y = GIR_PRESA; S.add(c, this.peuFocus); this.peuFocus.position.copy(FOCUS_LLUM); this.peuFocus.rotation.y = GIR_PRESA;
      this.vidreFocus = peca(new THREE.CircleGeometry(0.385, 32), new THREE.MeshBasicNodeMaterial({ color: new THREE.Color('#fff3da') }), V(0, 0, 0.395), c); this.vidreFocus.castShadow = this.vidreFocus.visible = false;
      void carregaPeces('caseta', 'fora', ['focus', 'focusPeu'], { costat: 1024 }).then(({ focus, focusPeu }) => { c.add(focus); this.peuFocus.add(focusPeu); }); }      // (models/caseta.py, 1629)
    this.focus = new THREE.SpotLight(0xfff4e0, 0, 420, 0.075, 0.35, 0.6); this.focus.position.copy(FOCUS_LLUM); S.add(this.focus, this.focus.target);
    this.conF = this.con(0.075, 260, '#fff6e2', 0.035, 3.2); this.conF.visible = false;      // (1507: de dia, amb 0,1, el con de 260 m feia un arc blanc al cel i una franja clara a la riba)
    // (1657) la franja de llum damunt de l'aigua, tallada per l'ombra de la runa: el que es veu és el que compta
    { const p: any = positionWorld.xz.sub(vec2(FOCUS.x, FOCUS.z)), l: any = length(p), az: any = atan(p.x, p.y), dif = (a: any): any => { const e: any = az.sub(a); return atan(sin(e), cos(e)); };
      let f: any = smoothstep(CON_F, CON_F * 0.72, abs(dif(this.franjaAz))).mul(smoothstep(REM_DE - 4, REM_DE + 4, l)).mul(smoothstep(REM_A + 4, REM_A - 14, l));
      for (const o of OMBRES) f = f.mul(float(1).sub(smoothstep(o.w / o.d + 0.006, o.w / o.d - 0.006, abs(dif(float(o.az)))).mul(smoothstep(o.d - 1, o.d + 0.5, l)).mul(smoothstep(o.fi + 3, o.fi - 1, l))));
      const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }); m.colorNode = vec3(1, 0.93, 0.76).mul(mx_noise_float(vec3(positionWorld.xz.mul(0.9), time.mul(0.5))).mul(0.25).add(0.8)); m.opacityNode = max(f, 0).mul(0.8);
      this.franja = new THREE.Mesh(new THREE.RingGeometry(REM_DE - 5, REM_A + 5, 96, 8).rotateX(-Math.PI / 2), m); this.franja.position.set(FOCUS.x, N + 0.12, FOCUS.z); this.franja.castShadow = this.franja.receiveShadow = this.franja.visible = false; S.add(this.franja); }
    // la runa (models/runa.py): surt amb la resta i sura una mica; el que topa és una caixa quieta
    if (this.pas !== 'vol') for (const o of OMBRES) this.g.solid?.(o.p.clone().setY(N + 0.9), [o.w, 1.6, 1.25], o.az);
    if (this.pas !== 'vol') void carregaPeces('runa', 'runa', ['teulada', 'diposit', 'moll']).then((p) => { for (const [k, o] of OMBRES.entries()) { const m = p[o.nom].clone(); m.position.copy(o.p); m.rotation.order = 'YXZ'; m.rotation.y = o.az + (k % 2 ? 0.06 : -0.08); m.castShadow = m.receiveShadow = true; this.runa.push(m); S.add(m); } });
    // el llum del casc
    this.llumCasc = new THREE.SpotLight(0xfff0dc, 0, 34, 0.45, 0.45, 1.2); S.add(this.llumCasc, this.llumCasc.target);
    // (2080) l'acabat cuit només rep el sol (acabat.ts): a l'escola, que és on s'encén, també el casc
    S.traverse((o) => { if (o instanceof THREE.Mesh && o.name === 'fora' && Math.hypot(o.getWorldPosition(V(0, 0, 0)).x - TEULADA.x, o.getWorldPosition(V(0, 0, 0)).z - TEULADA.z) < 15) { const m = o.material as THREE.MeshStandardNodeMaterial; m.lightsNode = lights([this.atm.sol, this.llumCasc]); m.needsUpdate = true; } });
    // la llançadora de la Vet (el pròleg)
    // la llançadora de la Vet (la 6, la de sempre), amb els motors encesos; el morro mira a +z (lookAt)
    { const L = this.llancadora, m = llancadora('6', true); m.position.y = -1.75; m.rotation.y = Math.PI / 2; L.add(m);
      for (const s of [-1, 1]) peca(new THREE.CircleGeometry(0.34, 20), new THREE.MeshBasicNodeMaterial({ color: new THREE.Color('#ffd2a0') }), V(s * 0.7, -0.15, -2.7), L, new THREE.Euler(0, Math.PI, 0)).castShadow = false;
      // els dos focus del nas: l'enlluernen quan la mira de cara, i de lluny és el que es veu primer
      const mf = new THREE.SpriteNodeMaterial({ transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending }), q = uv().sub(0.5).mul(2).length(); mf.colorNode = vec3(1, 0.93, 0.78).mul(exp(q.mul(q).mul(-60)).mul(4).add(exp(q.mul(-5.5)).mul(0.5))).mul(smoothstep(1, 0.6, q)).mul(this.fars);
      for (const s of [-1, 1]) { const o = new THREE.Sprite(mf); o.position.set(s * 0.48, -0.58, 3.2); o.scale.setScalar(2.2); o.name = 'far'; L.add(o); }
      L.visible = false; S.add(L); }
    // la cambra de bombes (acte 4): terra amb la reixa, la bomba, la placa amb el plànol, la vàlvula de purga i l'escotilla
    // (és un model, models/cambra.py; les caixes grises de sota són les que topen, i es veuen amb ?dbg i la G)
    const M = SALA_M, s = new THREE.Group(); this.sala.position.copy(SALA); this.sala.add(s); S.add(this.sala); this.sala.visible = false;
    void carregaPeces('cambra', 'negada', ['negada', 'roda3']).then(({ negada: sala, roda3: r }) => {
      const bo = new THREE.Group(); r.position.set(M.x - 0.1, 1.2, -0.5); r.rotation.y = -Math.PI / 2; bo.add(sala, r); this.sala.add(bo); s.visible = false; this.aigua.position.y = -0.09;
      if (new URLSearchParams(location.search).has('dbg')) window.addEventListener('keydown', (v) => { if (v.code === 'KeyG') { bo.visible = !bo.visible; s.visible = !bo.visible; } });
    });
    for (const [w, h, d, x, y, z] of [[M.x * 2, 0.1, M.z * 2, 0, -0.05, 0], [M.x * 2, 0.1, M.z * 2, 0, M.h + 0.05, 0], [0.1, M.h, M.z * 2, -M.x - 0.05, M.h / 2, 0], [0.1, M.h, M.z * 2, M.x + 0.05, M.h / 2, 0], [M.x * 2, M.h, 0.1, 0, M.h / 2, -M.z - 0.05], [M.x * 2, M.h, 0.1, 0, M.h / 2, M.z + 0.05]] as const) {
      (caixa(w, h, d, '#5b626a', V(x, y, z), 0, s).material as THREE.MeshStandardNodeMaterial).color.set(y < 0 ? '#4f544e' : y > M.h ? '#6f6c66' : '#625f58'); this.g.solid?.(SALA.clone().add(V(x, y, z)), [w / 2, h / 2, d / 2], 0);
    }
    caixa(1.2, 0.03, 0.9, '#23211e', V(0.4, 0.02, 0.1), 0, s);                                                                  // la reixa
    this.aigua = caixa(1.15, 0.02, 0.85, '#4a6b80', V(0.4, -0.02, 0.1), 0, this.sala); (this.aigua.material as THREE.MeshStandardNodeMaterial).emissiveIntensity = 0.2;
    const bomba = peca(new THREE.CylinderGeometry(0.45, 0.45, 1.3, 24), mat('#4f6a5a', 0.55, 0.3), V(-1.0, 0.65, -0.6), s);
    for (const y of [-0.6, 0, 0.6]) peca(new THREE.CylinderGeometry(0.5, 0.5, 0.06, 24), FERRO, V(0, y, 0), bomba); peca(new THREE.CylinderGeometry(0.12, 0.12, M.h - 1.3, 12), FERRO, V(0, 0.65 + (M.h - 1.3) / 2, 0), bomba); this.g.solid?.(SALA.clone().add(V(-1.0, 0.65, -0.6)), [0.45, 0.65, 0.45], 0);
    { const p = placaGuarda(); p.position.set(0.2, 1.5, -M.z + 0.03); this.sala.add(p); }     // la placa, amb el dibuix (1660)
    roda(0.16, GROC, V(M.x - 0.08, 1.2, -0.5), s, Math.PI / 2);                                                                     // la vàlvula de purga
    caixa(0.05, 1.5, 1.0, '#2d3136', V(M.x - 0.03, 0.85, 0.55), 0, s);                                                          // l'escotilla, per dins
    // (els dos llums són els de la cuina i el taller, que aquí no fan falta: si la cambra en tingués de propis, en entrar-hi es recompilava tot, 4 s aturat; encenSala)
    peca(new THREE.SphereGeometry(0.042, 14, 10), new THREE.MeshBasicNodeMaterial({ color: new THREE.Color('#ff5a38') }), V(-M.x + 0.12, M.h - 0.08, M.z - 0.12), this.sala).castShadow = false;
  }
  /** Un con de llum (només es veu), amb la punta a l'origen i mirant cap a -z. */
  private con(angle: number, llarg: number, color: string, forca = 0.1, corba = 1.6): THREE.Mesh {
    const g = new THREE.ConeGeometry(Math.tan(angle) * llarg, llarg, 24, 1, true).translate(0, -llarg / 2, 0).rotateX(-Math.PI / 2);
    // sense boira (additiu amb la boira, era una franja beix opaca: 1499), més fort a la sortida i esvaït a les vores i al lluny
    const mat = new THREE.MeshBasicNodeMaterial({ color: new THREE.Color(color), transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false });
    mat.opacityNode = float(forca).mul(pow(uv().y, corba)).mul(smoothstep(0.05, 0.6, abs(dot(normalView, positionViewDirection)))).mul(smoothstep(4, 16, positionView.length()));      // (i res a tocar de la càmera: era una cinta beix que travessava la guarda, 1570)
    const m = new THREE.Mesh(g, mat); this.escena.add(m); return m;
  }
  private posaBarca() {
    const k = Math.min(1, this.estirades / 3), p = BARCA0.clone().lerp(AMARRA, k); this.barca.posa('aigua', p, GIR_ESCOLA);
  }

  // ---- El que es pot tocar ----
  private feAccions() {
    const a = (id: string, nom: Accio['nom'], on: THREE.Vector3, si: () => boolean, fes: () => void, abast = 1.7, m: Caixa['m'] = [0.25, 0.25, 0.25], gir = 0, lloc?: Accio['lloc']) => this.g.accions.push({ id, nom, on, zona: 'fora', si, fes, abast, caixa: { c: on, m, gir }, lloc });
    const aqui = () => this.bruna.pos.clone();      // (des d'on és: el gest ja el fa l'escena)
    const enBarca = () => this.pas === 'barca' && !this.barca.muntada, lliure = () => !this.ocupat && (!this.veus.parlant || this.bruna.tocant);      // (una frase que comença amb la mà ja a punt no li treu l'acció)
    a('n-ganxo', 'nGanxo', GANXO.clone().setY(GANXO.y + 0.2), () => enBarca() && !this.ganxo && this.estirades < 3, () => { this.ganxo = true; this.so.cop(500, 0.1, 0.2); void this.veus.comenta('n-i-ganxo'); }, 1.6);
    a('n-estira', 'nEstira', XEMENEIA.clone().setY(XEMENEIA.y + 0.9), () => enBarca() && this.estirades < 3 && lliure(), () => void this.estira(), 1.7, [0.74, 1.0, 0.52], GIR_ESCOLA, aqui); this.g.accions.at(-1)!.caixa.c = XEMENEIA.clone().add(V(0.2, 0.95, 0).applyAxisAngle(V(0, 1, 0), GIR_ESCOLA));      // (2139: la xemeneia sencera)
    a('n-claraboia', 'nClaraboia', CLARABOIA.clone().setY(CLARABOIA.y + 0.35), () => (this.pas === 'barca' || this.pas === 'rem') && !this.barca.muntada && lliure() && !this.g.vista && this.bruna.pos.y > TEULADA.y - 0.3, () => void this.culpaPla('c-aula', ES.centre.clone()), 1.8, [0.65, 0.2, 0.5], GIR_ESCOLA);
    // la llibreta de la cuina de la bomba, que sura a la plaça: recollir-la vol dir remar on el focus mira (l'epíleg se'n recorda)
    { const on = this.l.poble.aixeta.clone().setY(N + 0.05), m = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.03, 0.22), new THREE.MeshStandardNodeMaterial({ color: new THREE.Color('#d9cfb8'), roughness: 0.9 }));
      m.position.copy(on); m.visible = !decidit('llibreta'); this.escena.add(m); this.llibreta = m;
      a('n-llibreta', 'nLlibreta', on, () => this.pas === 'rem' && m.visible && lliure(), () => void this.recullLlibreta(m), 2.4); }
    a('n-retol', 'nRetol', RETOL_BOIA.clone(), () => this.pas === 'rem' && !this.barca.muntada, () => { this.vist.add('retol'); void this.veus.comenta('n-retol'); }, 2.0, [0.45, 0.25, 0.05], GIR_RETOL_BOIA);
    a('n-valvula', 'nValvula', BOIA.clone().addScaledVector(DOC_DIR, BOIA_R - 0.95).setY(N + 0.75), () => this.pas === 'rem' && !this.barca.muntada && lliure() && this.purga !== 'oberta', () => void this.giraValvula(), 1.6);      // (1605) amb l'escotilla oberta, la E és per entrar
    a('n-entra', 'nEntra', ESCOTILLA.clone(), () => this.pas === 'rem' && this.purga === 'oberta' && !this.barca.muntada && !this.ocupat, () => void this.entra(), 3.4, [0.55, 0.6, 0.1], 0, aqui);
    // a dins de la cambra de bombes: el que hi ha (són les peces de la part 5)
    const s = (x: number, y: number, z: number) => SALA.clone().add(V(x, y, z)), dins = () => this.pas === 'dins' && lliure();
    a('n-placa', 'nPlaca', s(0.2, 1.5, -SALA_M.z + 0.1), dins, () => { this.vist.add('d-placa'); void this.veus.comenta('n-i-placa'); }, 1.6, [0.45, 0.3, 0.03]);
    a('n-purga', 'nPurga', s(SALA_M.x - 0.1, 1.2, -0.5), dins, () => { this.vist.add('d-purga'); void this.veus.comenta('n-i-purga'); }, 1.5);
    a('n-reixa', 'nReixa', s(0.4, 0, 0.1), dins, () => { this.vist.add('d-reixa'); void this.veus.comenta('n-i-reixa'); }, 1.4, [0.6, 0.045, 0.45]);      // (2029: més amunt, el vermell pintava les botes)
    a('n-escotilla', 'nEscotilla', s(SALA_M.x - 0.1, 0.9, 0.55), dins, () => { this.vist.add('d-escotilla'); this.so.cop(200, 0.3, 0.4); void this.veus.comenta('n-i-escotilla'); }, 1.5, [0.05, 0.75, 0.5]);
  }

  /** Estirar la corda des de la xemeneia: si passa pel ganxo, la barca s'acosta; si no, la corda frega la teulada i la barca no ve.
   * L'Iri estira de debò (mà sobre mà, el cos enrere) i la càmera, darrere seu, ensenya la barca que ve (1502). */
  private async estira() {
    // (1606) d'esquena a la xemeneia, a un metre: estirant, el cos va enrere i abans quedava mig ficada a dins. (1891) Hi va caminant, i si és a l'altra banda la volta
    this.ocupat = true; const b = this.bruna, u = (this.ganxo ? GANXO : this.barca.pos).clone().sub(XEMENEIA).setY(0).normalize(), lloc = XEMENEIA.clone().addScaledVector(u, 1.0).setY(b.pos.y);
    { const c = V(u.z, 0, -u.x), d = b.pos.clone().sub(XEMENEIA), s = Math.sign(d.dot(c)) || 1, per = [lloc]; if (d.dot(u) < 0.45) per.unshift(XEMENEIA.clone().addScaledVector(c, s * 1.35).addScaledVector(u, 0.5)); if (d.dot(u) < -0.3) per.unshift(XEMENEIA.clone().addScaledVector(c, s * 1.35).addScaledVector(u, -0.7));
      for (const p of per) for (let k = 0; k < 2 && Math.hypot(p.x - b.pos.x, p.z - b.pos.z) > 0.3; k++) await Promise.race([new Promise<void>((r) => b.vesI(p, r)), espera(4)]); }
    const cap = (this.ganxo ? GANXO : this.barca.pos).clone().sub(b.pos).setY(0).normalize(); b.giraCap(Math.atan2(cap.x, cap.z), 5); await espera(0.45);
    const c0 = XEMENEIA.clone().setY(XEMENEIA.y + 1.0), c1 = this.ganxo ? GANXO.clone().setY(GANXO.y + 0.15) : this.barca.on.clone().setY(N + 0.4), dirC = c1.clone().sub(c0).normalize();
    const mans = (k: number) => { const pit = b.pos.clone().setY(b.pos.y + 1.05), t = Math.max(0.3, pit.clone().sub(c0).dot(dirC)); return c0.clone().addScaledVector(dirC, t + 0.12 + k * 0.38); };      // k 1: braços estirats; 0: a tocar del pit
    const tira = async (s: number, mou: (u: number) => void) => {                         // dues estirades de mà sobre mà
      const t0 = this.t; b.tiba.w = 0;
      while (this.t - t0 < s) { const u = (this.t - t0) / s, f = (u * 2) % 1, ona = f < 0.35 ? THREE.MathUtils.smoothstep(f, 0, 0.35) : 1 - THREE.MathUtils.smoothstep(f, 0.35, 1);
        b.tiba.w = Math.min(1, (this.t - t0) * 4, (s - (this.t - t0)) * 4); b.tiba.on.copy(mans(ona)); b.tiba.enrere = 1 - ona; mou(u); await espera(0.02); }
      b.tiba.w = 0;
    };
    const de = this.barca.pos.clone(), darrere = b.pos.clone().addScaledVector(cap, -3.2).add(aEscola(1.4, 0, 0).sub(aEscola(0, 0, 0))).setY(b.pos.y + 2.6), mira = b.pos.clone().lerp(de, 0.5).setY(N + 0.8);
    this.g.vista = { pos: darrere, a: mira, fov: 52 };      // (també quan frega: es veu on, i mentre estira no pot marxar)
    if (!this.ganxo) { this.so.cop(250, 0.3, 0.3); await tira(1.2, () => {}); await espera(0.3); this.g.vista = null; this.ocupat = false; void this.veus.comenta(this.vist.has('frega') ? 'n-i-frega2' : 'n-i-frega'); this.vist.add('frega'); return; }
    this.estirades++; const a = BARCA0.clone().lerp(AMARRA, this.estirades / 3);
    this.so.to(140, 110, 1.0, 0.25);
    await tira(2.4, (u) => { const f = (u * 2) % 1, pas = Math.floor(u * 2) / 2 + (f < 0.35 ? 0 : THREE.MathUtils.smoothstep(f, 0.35, 1)) / 2; this.barca.posa('aigua', de.clone().lerp(a, pas), GIR_ESCOLA); mira.copy(b.pos).lerp(this.barca.pos, 0.55).setY(N + 0.8); });
    this.barca.posa('aigua', a, GIR_ESCOLA); await espera(0.4); this.g.vista = null; this.ocupat = false;
    if (this.estirades === 3) { this.so.cop(300, 0.3, 0.4); void this.veus.comenta('n-i-arriba', 'n-i-banderola'); }
  }
  /** La vàlvula de l'acoblament: oberta → a mitges → tancada → oberta. */
  private async giraValvula() {
    const v = (this.valvula + 1) % 3; if (this.volant) { this.ocupat = true; await this.volant.gira(this.bruna, v * PAS_V); this.ocupat = false; }      // (1886) la roda gira amb les mans, i el que en surt passa quan ja és a lloc
    this.valvula = v; this.so.cop(600 - this.valvula * 120, 0.15, 0.3);
    void this.veus.comenta((['n-i-oberta', 'n-i-mitges', 'n-i-tancada'] as const)[this.valvula]);
    if (this.estat === 'beu') this.reaccio();
  }
  /** (1891) La llibreta que sura: de la barca estant, l'acosta a la borda, hi allarga la mà i se la guarda. A peu, la mà ja hi ha arribat. */
  private async recullLlibreta(m: THREE.Mesh) {
    const b = this.bruna, A = b.abasta, S = THREE.MathUtils.smoothstep, ja = () => { this.so.cop(900, 0.1, 0.15); if (!PROVA_BOT) decideix('llibreta'); };
    if (b.estat === 'barca') {
      this.ocupat = true; const de = m.position.clone(), g0 = m.quaternion.clone(), eix = (x: number, z: number) => V(x, 0, z).applyQuaternion(b.grup.quaternion), maluc = () => b.os('Pelvis')!.getWorldPosition(V(0, 0, 0));
      const s = Math.sign(de.clone().sub(b.pos).dot(eix(1, 0))) || 1, fora = (y: number) => maluc().addScaledVector(eix(1, 0), s * 0.98).addScaledVector(eix(0, 1), 0.12).setY(y), va = async (dura: number, f: (k: number) => void) => { const t0 = this.t; while (this.t - t0 < dura) { f((this.t - t0) / dura); await espera(0.01); } f(1); };
      A.i = s > 0 ? 0 : 1; const canell = b.os(A.i ? 'R Hand' : 'L Hand')!, alaMa = () => canell.getWorldPosition(V(0, 0, 0)).addScaledVector(eix(0, 1), 0.06).add(V(0, -0.06, 0));
      await va(1.1, (k) => { m.position.lerpVectors(de, fora(N + 0.05), S(k, 0, 0.85)); A.on.copy(fora(N + 0.3)); A.w = S(k, 0.35, 1); });
      await va(0.25, (k) => { A.on.copy(fora(N + 0.3)); m.position.lerpVectors(fora(N + 0.05), alaMa(), k); }); ja();
      await va(0.8, (k) => { A.on.lerpVectors(fora(N + 0.3), maluc().addScaledVector(eix(1, 0), s * 0.1).addScaledVector(eix(0, 1), 0.3).add(V(0, 0.35, 0)), S(k, 0, 1)); m.position.copy(alaMa()); m.quaternion.slerpQuaternions(g0, b.grup.quaternion, S(k, 0, 0.6)); });
      m.visible = false; await va(0.4, (k) => { A.w = 1 - S(k, 0, 1); }); A.w = 0; this.ocupat = false;
    } else { m.visible = false; ja(); }
    void this.veus.comenta('n-i-llibreta', 'n-i-llibreta2');
  }

  // ---- El pròleg ----
  private async nit() {
    this.ocupat = true; this.posaBarca(); this.g.foscor = 0.1; this.bruna.teletransporta(aEscola(-0.5, 4.35, 0.5));      // (la barca, a lloc des del principi: la corda de les banderoles hi va)
    this.bruna.rumb = GIR_ESCOLA;
    await espera(3); await this.veus.diu('n-i-nit'); await espera(2.2); await this.veus.diu('n-i-ja'); await espera(0.8); await this.veus.diu('n-i-ja2'); await espera(1.5);
    // la decisió de l'escola (part 1): cap on va deixar anar l'aigua de l'aula
    if (decidit('horts')) { await this.veus.diu(decidit('planta') ? 'n-i-horts' : 'n-i-horts0'); await espera(1); } else if (decidit('carrer')) { await this.veus.diu('n-i-carrer'); await espera(1); }
    if (!this.casc) await this.veus.diu('n-i-fosc');
    this.ocupat = false;
    while (!this.casc) await espera(0.2);
    await espera(0.4); await this.veus.diu('n-i-llum'); await espera(4);
    // trenc d'alba: la descàrrega del matí, i la llançadora de la Vet que passa per sobre
    this.ocupat = true; const t0 = this.t; while (this.t - t0 < 16) { const k = (this.t - t0) / 16; this.g.foscor = THREE.MathUtils.lerp(0.1, 1, k * k); this.l.raigForca.value = THREE.MathUtils.lerp(0.35, 0.95, k); await espera(0.03); }
    this.g.foscor = 1; this.vist.add('alba');
    const ull = TEULADA.clone().setY(TEULADA.y + 1.4);
    // la Vet, que baixa a buscar-la: el mateix vol que al final de la part 2 (cisterna/vol6.ts), més curt. Ve del sud, frena arran de teulades amb el morro cap a ella, i torna a pujar cap a
    // la presa. (1979) La nau i la càmera, al pas dels fotogrames (`cada`) i no amb `espera`, que les feia tremolar
    const S = THREE.MathUtils.smoothstep, nau = this.llancadora, on = V(0, 0, 0), cap = V(0, 0, 0), morro = V(0, 0, 0), mira = V(0, 0, 0), peu = ull.clone(); let fets = 560, cara = 0, tA = this.t, ajup = 0;
    const vola = (dt: number) => {
      fets += THREE.MathUtils.lerp(34, 9.5, S(fets, 690, 790) * (1 - S(fets, 862, 930))) * dt; alCami(fets, on, cap); const baixa = S(fets, 600, 770) * (1 - S(fets, 858, 960)); on.y = THREE.MathUtils.lerp(on.y, N + 9.2, baixa); nau.position.copy(on);
      cara += ((fets < 850 ? S(-Math.hypot(on.x - ull.x, on.z - ull.z), -200, -80) : 0) - cara) * (1 - Math.exp(-1.3 * dt));
      morro.copy(ull).sub(on).setY(0).normalize().multiplyScalar(cara).addScaledVector(cap.setY(cap.y * 0.4 - 0.08 * baixa + 0.12 * S(fets, 850, 900) * (1 - S(fets, 960, 1020))).normalize(), 1 - cara); nau.lookAt(mira.copy(on).add(morro));
      { const d = on.distanceTo(ull), c = mira.copy(ull).sub(on).normalize().dot(morro.normalize()); this.fars.value = S(c, 0.3, 0.97) * (1 - 0.55 * S(-d, -60, -15)); for (const o of nau.children) if (o.name === 'far') o.scale.setScalar(Math.max(2.2, d * 0.05)); }
      // quan la té a sobre, s'ajup
      ajup += ((fets > 800 && fets < 905 ? 1 : 0) - ajup) * (1 - Math.exp(-4 * dt)); peu.y = ull.y - 0.62 * ajup;
    };
    vola(0); this.g.amagada = true; this.g.vista = { pos: peu, a: on.clone(), fov: 45 }; nau.visible = true; this.g.radio = true; document.getElementById('radio')!.textContent = T.noms.radio;      // (2016: encara no sap qui és)
    this.g.vista.cada = () => { const dt = Math.min(0.1, this.t - tA); tA = this.t; vola(dt); this.g.vista!.a.lerp(on, 1 - Math.exp(-7 * dt)); };
    void this.veus.diu('n-radio', 'n-i-kessel'); while (fets < 1060) { const k = S(-on.distanceTo(ull), -160, -12); this.so.to(70 - 8 * k, 80 - 6 * k, 0.1, 0.03 + 0.11 * k); await espera(0.03); }
    nau.visible = false; this.g.amagada = false; this.g.radio = false; document.getElementById('radio')!.textContent = T.noms.vet; this.l.raigForca.value = 0.35;
    while (this.veus.parlant) await espera(0.1);
    await espera(0.4); await this.veus.diu('n-i-baixa');
    // la guarda: surt de la muntanya, beu i se'n va (sense `ocupat`: la guarda no marxa mentre ho és, i s'esperaven l'una a l'altra, 1497;
    // mentre dura el pla, `g.vista` ja no deixa tocar res)
    this.ocupat = false; await espera(1.5); this.estat = 'surt'; this.estatT = 0; this.avis('n-k-recollida');
    // (1659: que no s'hagi de mirar tota la beguda, eren 37 s de mirar-la de lluny. 1876: però sí com se'n va, que és el que li dona la idea: aquesta primera vegada en beu poca)
    let dites = false; const t2 = this.t, a2 = this.guarda.position.clone(); this.g.vista = { pos: V(ull.x, N + 7.5, ull.z), a: a2, fov: 14, cada: () => { a2.copy(this.guarda.position).setY(this.guarda.position.y - 1.2); } };      // (2160: més amunt, per sobre de la runa que sura, i que es vegi la mànega)
    while (!dites && this.t - t2 < 40) { if ((this.estat as Estat) === 'beu' && !this.vist.has('n-veu-beure')) { this.vist.add('n-veu-beure'); void this.veus.diu('n-i-pista').then(() => espera(2)).then(async () => { this.estat = 'marxa'; this.estatT = 0; await espera(1.2); await this.veus.diu('n-i-sendu', 'n-i-amb'); dites = true; }); } await espera(0.03); }
    this.g.vista = null;
    this.acaba('nit'); this.pas = 'barca'; this.posaBarca(); this.ocupat = false;
  }

  // ---- Acte 4: a dins ----
  private async entra() {
    this.ocupat = true; this.bruna.giraCapA(ESCOTILLA, 5); const amarrada = this.barca.pos.distanceTo(BOIA) < 6;
    this.g.parada = true; if (amarrada) await this.veus.diu('n-i-puntual');
    this.g.negre = true; await espera(0.8); this.g.parada = false; this.acaba('guarda'); this.estat = 'marxa'; this.estatT = 0; this.purga = 'no'; void this.dins(true);
  }
  /** La llum de la cambra (1730): la mateixa penombra que a la part 5, una claror neutra i el vermell del llum d'emergència, només d'accent (que es vegi la cambra, no només el disc del casc: 1506). */
  private encenSala() {
    const { cuina, taller } = this.l.casa.llums, M = SALA_M, posa = (l: THREE.PointLight, c: number, i: number, d: number, k: number, p: THREE.Vector3) => { l.color.set(c); l.intensity = i; l.distance = d; l.decay = k; l.position.copy(SALA).add(p); };
    posa(cuina, 0xc8d4d0, 0.9, 6, 1.4, V(0.3, M.h - 0.25, 0.4)); posa(taller, 0xff4a2a, 1.5, 9, 1.2, V(-M.x + 0.2, M.h - 0.2, M.z - 0.2));
  }
  private async dins(acabaDentrar = false) {
    this.pas = 'dins'; this.ocupat = true; this.casc = true; this.sala.visible = true; this.encenSala(); this.g.foscor = 0.35; this.purga = 'feta';
    this.bruna.teletransporta(SALA.clone().add(V(0.6, 0.05, 0.3))); this.bruna.rumb = -Math.PI / 2;
    this.g.camFixa = { pos: SALA.clone().add(V(SALA_M.x - 0.25, SALA_M.h - 0.25, SALA_M.z - 0.2)), a: SALA.clone().add(V(-0.5, 0.6, -0.4)) };
    await espera(0.4); this.g.negre = false;
    if (acabaDentrar) { this.so.cop(200, 0.5, 0.5); await espera(0.6); await this.avis('n-g-purgafeta'); }
    this.so.to(60, 75, 3, 0.15); await espera(1.5); await this.veus.diu('n-i-dins'); this.ocupat = false;
    // el viatge: quan ja ha mirat la cambra (o al cap d'una estona), arriba
    const t0 = this.t; while (this.t - t0 < 45 && ['d-placa', 'd-purga', 'd-reixa', 'd-escotilla'].filter((v) => this.vist.has(v)).length < 3) await espera(0.3);
    while (this.veus.parlant) await espera(0.2);
    this.ocupat = true; this.so.cop(120, 1.2, 0.6); await espera(1.2);
    for (let k = 0; k < 3; k++) { this.so.to(520, 760, 0.6, 0.2); await espera(0.7); }
    await this.avis('n-c-hangar');
    // es descarrega: l'aigua passa per sota de la reixa, cap a la terminal
    const t1 = this.t; while (this.t - t1 < 4) { (this.aigua.material as THREE.MeshStandardNodeMaterial).emissiveIntensity = 0.2 + Math.sin((this.t - t1) * 6) * 0.15 + 0.3; this.so.to(200, 180, 0.2, 0.08); await espera(0.1); }
    await this.avis('n-g-precinte', 'n-c-precintada'); this.so.cop(160, 0.5, 0.7); await espera(0.8);
    await this.veus.diu('n-i-moltbe'); await espera(2.5);
    // la ràdio del casc troba algú: la Vet, a la mateixa terminal
    this.g.radio = true; this.so.to(70, 90, 1.2, 0.08); await espera(1.2);
    await this.veus.diu('n-i-r1', 'n-v-r1');   // la conversa sencera, a la part 4 (terminal/main.ts, primeraRadio)
    await espera(1.5); this.g.negre = true; this.acaba('cabal'); await espera(1); this.pas = 'fi'; this.g.acabat = true;
  }

  private recollides = 0;
  private async tons() { for (const f of [660, 550, 440]) { this.so.to(f, f, 0.5, 0.2); await espera(0.32); } }
  async avis(...l: Linia[]) { this.avisos.push(l[0] as string); await this.tons(); await espera(0.4); await this.veus.diu(...l); }
  private acaba(nom: string) { if (this.trams[nom] === undefined) { statsTram('negada', nom); this.trams[nom] = this.t - this.tram; this.tram = this.t; } }
  get tramsFets(): Record<string, number> { return this.trams; }

  /** (1685) De nit no hi ha res més a fer que encendre el llum: es diu amb un rètol, com la E, fins que és encès. */
  get demanaLlum(): boolean { return this.pas === 'nit' && !this.ocupat && !this.casc && this.g.foscor < 0.7; }
  /** La tecla L: el llum del casc. */
  tecla(): void { this.casc = !this.casc; this.so.cop(1400, 0.04, 0.15); }

  // ---- La guarda que beu ----
  /** Quan la guarda beu, el que fa amb la vàlvula de la boia. */
  private reaccio() {
    if (this.valvula === 2 && this.estat === 'beu') { this.vist.add('suspesa'); this.purga = 'no'; void this.avis('n-g-suspesa'); this.estat = 'marxa'; this.estatT = 0; return; }
    if (this.valvula === 1 && this.purga === 'no') { this.purga = 'avisa'; this.purgaT = 0; }
    if (this.valvula === 0 && this.purga === 'avisa') this.purga = 'no';
  }
  private recollida(dt: number) {
    this.llumEsc.intensity = this.purga === 'oberta' ? 30 * (0.7 + 0.3 * Math.sign(Math.sin(this.t * 7))) : 0;
    // (1891) la porta de l'escotilla s'obre i es tanca girant, i no apareix
    this.escK = this.estat === 'fora' ? 0 : THREE.MathUtils.clamp(this.escK + (this.purga === 'oberta' ? dt : -dt) / OBRE, 0, 1); this.escotilla?.quaternion.setFromAxisAngle(EIX_ESC, THREE.MathUtils.smoothstep(this.escK, 0, 1) * 1.75);
    this.estatT += dt; const G = this.guarda, R = RECOLLIDA, gir = Math.atan2(DOC_DIR.x, DOC_DIR.z) + Math.PI / 2;
    // la mànega, de la guarda a l'acoblament de la boia; `k` 0, encara recollida a sota la guarda
    const manega = (k: number) => { const s = surtManega(G.position), q = THREE.MathUtils.smoothstep(k, 0, 1); this.manega.posa(dt, s, DOC_DIR.clone().multiplyScalar(-0.9 * q).setY(-0.1 - 0.4 * q), s.clone().add(V(0, -0.4, 0)).lerp(ACOBLA, q), V(0, 0.1 + q, 0), 1); };
    // (1979) vola amb el morro cap on va; a la boia, de costat, amb l'escotilla a l'acoblament. Es gira a part, a uns metres de la barana: `doc`, quant hi és de posada (0–1), i `fora`, quant se n'aparta (0–1)
    const vol = (de: THREE.Vector3, a: THREE.Vector3, k: number, doc: number, fora: number, puja: number) => {
      const e = THREE.MathUtils.smootherstep(k, 0, 1), p = de.clone().lerp(a, e), v = Math.sin(Math.PI * e), rumb = Math.atan2(a.x - de.x, a.z - de.z) + Math.PI, d = gir - rumb; p.y += v * 14 + puja * fora * (1 - e); p.addScaledVector(DOC_DIR, 5 * fora * (de === DOC ? 1 - e : e));
      G.position.copy(p); G.rotation.set(-0.16 * v, rumb + Math.atan2(Math.sin(d), Math.cos(d)) * doc, 0, 'YXZ'); this.motors?.pas(dt, 0.35 + 0.5 * v); };
    if (this.estat === 'fora') {
      G.visible = false; this.manega.amaga(); this.llanterna.intensity = 0; this.conLl.visible = false;
      if (this.pas !== 'rem') return;
      // si l'Iri ja és a prop de la boia, no la fa esperar gaire
      if (this.bruna.pos.distanceTo(BOIA) < 40 && this.esperaFora - this.estatT > 12) this.esperaFora = this.estatT + 12;
      if (this.estatT > this.esperaFora && !this.ocupat) { this.estat = 'surt'; this.estatT = 0; if (this.recollides++ % 3 === 0) void this.avis('n-k-recollida'); else void this.tons(); }      // (la frase, un cop de cada tres; els tons, sempre)
      return;
    }
    G.visible = true; const S = THREE.MathUtils.smoothstep, T = this.estatT;
    if (this.estat === 'surt') { vol(PORTA_G.clone().setY(PORTA_G.y + 4.5), DOC, Math.min(1, T / 9), S(T, 6.6, 11), 1 - S(T, 10.6, R.surt), 0); if (this.estatT >= R.surt) { this.estat = 'beu'; this.estatT = 0; this.purga = 'no'; this.reaccio(); } }
    else if (this.estat === 'marxa') { this.llanterna.intensity = 0; this.conLl.visible = false; vol(DOC, EST, THREE.MathUtils.clamp((T - 3) / (R.marxa - 3), 0, 1), 1 - S(T, 1.4, 5), S(T, 0.5, 2.6), 6);      // (primer s'aparta de la boia i puja: no passa per sobre de l'Iri, 1503)
      if (this.estatT < MANEGA) manega(1 - this.estatT / MANEGA); else this.manega.amaga(); if (this.estatT >= R.marxa) { this.estat = 'fora'; this.estatT = 0; this.esperaFora = R.fora; } }
    else if (this.estat === 'beu') {
      G.position.copy(DOC).setY(DOC.y + Math.sin(this.t * 1.3) * 0.05); G.rotation.set(0, gir, 0); this.motors?.pas(dt, 0);
      manega(Math.min(1, this.estatT / MANEGA));
      // la llanterna fa voltes a frec d'aigua, al voltant de la boia
      this.llAngle += dt * (Math.PI * 2 / 8); const on = BOIA.clone().add(V(Math.sin(this.llAngle) * 7, 0, Math.cos(this.llAngle) * 7)).setY(N); const ull = DOC.clone().setY(DOC.y + 0.6);
      this.llanterna.intensity = 260; this.llanterna.position.copy(ull); this.llanterna.target.position.copy(on); this.conLl.visible = true; this.conLl.position.copy(ull); this.conLl.lookAt(on);
      // la purga: si l'aigua hi arriba a raig fluix, es creu embussada i obre l'escotilla de la cambra de bombes uns segons
      if (this.purga === 'avisa') { this.purgaT += dt; if (this.purgaT > R.purga) { this.purga = 'oberta'; this.purgaT = 0; void this.avis('n-g-purga').then(() => { if (this.purga === 'oberta' && !this.ocupat && this.bruna.pos.distanceTo(BOIA) < 14) void this.veus.comenta('n-i-escotilla-oberta'); }); } }
      if (this.purga === 'oberta') { this.purgaT += dt; if (this.purgaT > R.oberta && !this.ocupat) { this.purga = 'feta'; void this.avis('n-g-purgafeta'); } }
      if (this.estatT > R.beu * (this.valvula === 1 ? 1.6 : 1) && this.purga !== 'oberta' && this.purga !== 'avisa' && !this.ocupat) { this.estat = 'marxa'; this.estatT = 0; this.purga = 'no'; }
    }
  }
  /** Si la llanterna de la guarda mira cap a l'Iri. */
  get llanternaHiMira(): boolean {
    if (this.estat !== 'beu') return false; const d = this.bruna.pos.clone().sub(BOIA).setY(0); if (d.length() < 0.5) return false;
    const l = V(Math.sin(this.llAngle), 0, Math.cos(this.llAngle)); return d.normalize().dot(l) > Math.cos(0.55);
  }

  // ---- El focus de la presa ----
  private escombra(dt: number) {
    this.runa.forEach((m, k) => { m.position.y = N + Math.sin(this.t * 0.7 + k * 1.9) * 0.06; m.rotation.x = Math.sin(this.t * 0.55 + k * 2.3) * 0.018; m.rotation.z = Math.sin(this.t * 0.43 + k) * 0.014; });
    const on = this.pas === 'rem' && this.vist.has('bondia'); this.focus.intensity = on ? FOCUS_CD : 0; this.conF.visible = this.vidreFocus.visible = this.franja.visible = on; this.barca.corrent = on ? 2.3 : 1; if (!on) return;
    // (1657) va i ve a banda i banda del camí de l'escola a la boia, sempre al mateix pas: la franja de llum es veu venir, i darrere de la runa no hi arriba
    const b = this.bruna.pos, l = Math.hypot(b.x - FOCUS.x, b.z - FOCUS.z);
    this.focusAngle += dt * Math.PI * 2 / ((VISTA ? 17 : 20) * (1 + 0.2 * THREE.MathUtils.clamp(this.seguides - 2, 0, 4))); this.focusAz = eixRem(b) + Math.asin(Math.sin(this.focusAngle) * 0.97) / Math.asin(0.97) * ESCOMBRA_REM;
    const d = THREE.MathUtils.clamp(l, REM_DE, REM_A), t = V(FOCUS.x + Math.sin(this.focusAz) * d, N, FOCUS.z + Math.cos(this.focusAz) * d); this.focus.target.position.copy(t); this.miraFocus(t); this.franjaAz.value = this.focusAz;
    const az = Math.atan2(b.x - FOCUS.x, b.z - FOCUS.z), dif = Math.atan2(Math.sin(az - this.focusAz), Math.cos(az - this.focusAz)), ombra = OMBRES.findIndex((o) => aOmbra(o, l, az));
    const dins = this.barca.muntada && !this.ocupat && ombra < 0 && l > REM_DE && l < REM_A && Math.abs(dif) < CON_F && costatLlac(b.x, b.z);
    this.raig = { dins, dir: Math.cos(dif) }; this.enxampada = dins ? this.enxampada + dt : Math.max(0, this.enxampada - dt * 0.8);
    // l'última ombra on s'ha estat una estona: si l'enxampa, hi torna
    this.ombraT = ombra >= 0 && ombra === this.ombraAra ? this.ombraT + dt : 0; this.ombraAra = ombra; if (this.ombraT > 0.8) this.refugi = ombra;
    if (dins && this.enxampada > 0.15 && !this.avisat) { this.avisat = true; this.so.to(880, 660, 0.3, 0.2); } if (!dins && this.enxampada <= 0) this.avisat = false;
    if (this.enxampada > 0.95) void this.tornaOmbra();
  }
  /** Quantes vegades seguides l'ha vist sortint de la mateixa ombra: a partir de la tercera, el focus va més a poc a poc (que ningú no s'hi quedi encallat). */
  private seguides = 0; private refugiVist = -2;
  /** El focus l'ha vist: l'altaveu, el corrent, i altre cop a l'última ombra (o a l'amarra de l'escola), amb la llum tot just passada. */
  private async tornaOmbra() {
    this.ocupat = true; this.enxampada = 0; const k = ++this.vegades; this.seguides = this.refugi === this.refugiVist ? this.seguides + 1 : 1; this.refugiVist = this.refugi; this.so.cop(140, 0.5, 0.6); this.g.negre = true; await espera(0.6);
    const o = this.refugi >= 0 ? OMBRES[this.refugi] : null, p = o ? o.p.clone().add(V(o.p.x - FOCUS.x, 0, o.p.z - FOCUS.z).setLength(6.5)) : AMARRA.clone();
    this.barca.arrossega(p, Math.atan2(BOIA.x - p.x, BOIA.z - p.z)); this.focusAngle = 0.22; await espera(0.5); this.g.negre = false; this.ocupat = false;
    if (k > 4) return; const n = k === 1 ? '' : String(k);      // (les frases, una vegada cadascuna)
    await this.avis(('n-k-objecte' + n) as Linia); await this.veus.comenta(('n-i-fusta' + n) as Linia);
  }
  /** Encara el feix i el model: la forquilla gira i el cap s'inclina. */
  private miraFocus(t: THREE.Vector3): void {
    this.conF.position.copy(FOCUS_LLUM); this.conF.lookAt(t); const d = t.clone().sub(FOCUS_LLUM), y = Math.atan2(d.x, d.z);
    this.capFocus.rotation.set(Math.atan2(-d.y, Math.hypot(d.x, d.z)), y, 0); this.peuFocus.rotation.y = y;
  }
  /** El focus a la part 5 (volta.ts): va i ve sobre l'eix de la presa al poble, a l'alçada de la barca penjada (`p`), i diu si l'enxampa. Per la vora no hi arriba. Sense `p`, apagat. */
  escombraVol(dt: number, p: THREE.Vector3 | null): boolean {
    if (this.llibreta) this.llibreta.visible = false;      // (al vol de la part 5, la plaça ja no és cosa seva)
    this.focus.intensity = p ? FOCUS_CD : 0; this.conF.visible = this.vidreFocus.visible = !!p; if (!p) return false;
    this.focusAngle += dt * Math.PI * 2 / 12; const a = Math.atan2(ES.centre.x - FOCUS.x, ES.centre.z - FOCUS.z) + Math.sin(this.focusAngle) * ESCOMBRA, d = Math.max(20, Math.hypot(p.x - FOCUS.x, p.z - FOCUS.z));
    const t = V(FOCUS.x + Math.sin(a) * d, p.y - 1, FOCUS.z + Math.cos(a) * d); this.focus.target.position.copy(t); this.miraFocus(t);
    return p.clone().sub(FOCUS).normalize().dot(t.sub(FOCUS).normalize()) > Math.cos(CON_F);
  }
  private segona = false;
  /** (1688) La Guarda 2, que a la part 5 surt a buscar la 3 (volta.ts): on és, cap on va i on mira el llum (un cercle de `r` metres a l'aigua). Sense `p`, no hi és. */
  ronda(dt: number, p: THREE.Vector3 | null, rumb = 0, llum: THREE.Vector3 | null = null, r = 1): void {
    // (2186) és la Guarda 2: el model porta la matrícula de la 3
    if (this.model && !this.segona) { this.segona = true; const n = this.model.getObjectByName('numero'); if (n) n.visible = false; for (const s of [-1, 1]) placa(this.model, 'G2-0402', new THREE.Vector3(s * 0.575, -2.27, 0.2), 0.9, 0.17, { ry: s * Math.PI / 2, fons: '#4a1c17', tinta: '#d8d3c6' }); }
    const G = this.guarda, L = this.llanterna, C = this.conLl; G.visible = !!p; C.visible = !!p && !!llum; L.intensity = p && llum ? 2600 : 0; if (!p) return;
    G.position.copy(p).setY(p.y + Math.sin(this.t * 1.3) * 0.15); G.rotation.set(-0.08, rumb + Math.PI, 0, 'YXZ'); this.motors?.pas(dt, 0.6); if (!llum) return;
    const ull = p.clone().setY(p.y - 1.6), l = ull.distanceTo(llum); L.intensity = Math.min(2600, 2 * l * l);      // (1745) de prop, a tota potència, ho cremava tot de blanc
    L.angle = Math.atan(r / l); L.distance = 90; L.position.copy(ull); L.target.position.copy(llum);
    C.position.copy(ull); C.lookAt(llum); const k = r / l / Math.tan(0.42), z = l / 22; C.scale.set(k * z, k * z, z);
  }
  /** Si ara el focus la veu (per a la pista). */
  get alFocus(): boolean { return this.enxampada > 0.3; }

  // ---- El que ha fet: la plaça, l'aula i la bicicleta, sota l'aigua ----
  private culpaPunts(): { id: string; p: THREE.Vector3 }[] {
    const l = [{ id: 'c-placa', p: this.l.poble.aixeta.clone() }, { id: 'c-aula', p: ES.centre.clone() }];
    if (this.bici.pos.y < N - 0.3 && costatLlac(this.bici.pos.x, this.bici.pos.z)) l.push({ id: 'c-bici', p: this.bici.pos.clone() });
    return l;
  }
  /** Un pla del que ha negat, sota l'aigua (sense el reflex de dalt), amb una frase de l'Iri; l'aula, quan es mira per la claraboia (1505). */
  private async culpaPla(id: string, p: THREE.Vector3) {
    this.ocupat = true; this.vist.add(id); const b = this.bruna.pos, sota = N - 0.7;
    let pos: THREE.Vector3, a: THREE.Vector3, linia: Linia;
    if (id === 'c-aula') { pos = aEscola(-5.6, 1.5, -2.6); a = aEscola(5.5, 0.7, 0.6); linia = 'n-i-c-aula'; }
    else if (id === 'c-placa') { const d = V(b.x - p.x, 0, b.z - p.z).setLength(3.6); pos = p.clone().add(d).setY(Math.min(sota, p.y + 0.6)); a = p.clone().setY(p.y - 0.5); linia = 'n-i-c-placa'; }
    else if (id === 'c-pintada') { const n = V(0, 0, 1).applyAxisAngle(V(0, 1, 0), this.l.poble.girs.botiga); pos = p.clone().addScaledVector(n, 3.4).setY(sota); a = p.clone().setY(p.y - 0.25); linia = 'n-i-c-pintada'; }
    else {
      // (1818) la bici pot haver quedat contra una paret: la primera banda per on no hi ha res
      const d = V(b.x - p.x, 0, b.z - p.z).setLength(2.2), de = p.clone().setY(p.y + 1.2), gir = [0, 0.7, -0.7, 1.4, -1.4, 2.2, -2.2, Math.PI].find((g) => { const q = d.clone().applyAxisAngle(V(0, 1, 0), g).normalize(); return !this.mon.castRay(new RAPIER.Ray(de, q), 2.5, true, RAPIER.QueryFilterFlags.EXCLUDE_KINEMATIC); });
      d.applyAxisAngle(V(0, 1, 0), gir ?? 0); pos = p.clone().add(d).setY(Math.min(sota, p.y + 0.9)); a = p.clone().setY(p.y + 0.3); linia = decidit('bici') ? 'n-i-c-bici' : 'n-i-c-bici0'; }
    this.g.vista = { pos, a, fov: 55 }; this.vel.position.copy(pos); this.vel.visible = true;
    await Promise.all([espera(4.2), this.veus.diu(linia)]);
    this.g.vista = null; this.vel.visible = false; this.ocupat = false;
    if (id === 'c-pintada') return;      // (la pintada no és culpa seva: no compta per a «Ja t'ho explicaré»)
    if (this.culpaPunts().every((c) => this.vist.has(c.id)) && !this.vist.has('explicare')) { this.vist.add('explicare'); await this.veus.comenta('n-i-explicare'); }
  }
  private mira(dt: number) {
    if (this.veus.parlant || this.g.vista || this.ocupat) return;
    const b = this.bruna.pos;
    // la plaça i la bicicleta, des de la barca, a poc a poc (l'aula, per la claraboia: és una acció)
    for (const c of this.culpaPunts()) {
      if (c.id === 'c-aula' || this.vist.has(c.id) || Math.hypot(b.x - c.p.x, b.z - c.p.z) > 7 || !this.barca.muntada || Math.abs(this.barca.v) > 2.2) continue;
      void this.culpaPla(c.id, c.p); return;
    }
    // (1576) la pintada de la botiga, ara sense el gris: també a poc a poc, des de la barca
    { const p = this.l.poble.pintada.centre; if (!this.vist.has('c-pintada') && this.barca.muntada && Math.abs(this.barca.v) <= 2.2 && Math.hypot(b.x - p.x, b.z - p.z) < 7) { void this.culpaPla('c-pintada', p); return; } }
    if (this.pas !== 'rem') return;
    // les marques de la presa, i l'antena desconnectada
    const p = dePresa(b.x, b.z);
    if (!this.vist.has('marca') && p.llac < 18 && Math.abs(p.llarg - 14) < 25) { this.vist.add('marca'); void this.veus.comenta(decidit('previst') ? 'n-i-marca' : 'n-i-marca0'); }
    const ant = aPresa(37.7, 0, 8); if (!this.vist.has('antena') && Math.hypot(b.x - ant.x, b.z - ant.z) < 11) { this.vist.add('antena'); void this.veus.comenta('n-i-antena'); }
    void dt;
  }

  // ---- Cada fotograma ----
  pas_(dt: number): void {
    if (!this.llumCasc) return;      // (1581) inicia() espera un tic abans de fer l'escena: fins llavors, res
    this.t += dt; this.atm.nivell = N; this.atm.aigua.value = N; this.volant?.actualitza(dt);
    // el llum del casc
    const ull = this.bruna.ull(), alt = this.pas !== 'dins' && !this.barca.muntada, f = V(Math.sin(this.bruna.rumb), alt ? -0.62 : -0.25, Math.cos(this.bruna.rumb)).normalize(); this.llumCasc.angle = alt ? 0.62 : 0.45; this.llumCasc.penumbra = alt ? 0.9 : 0.45;      // (2080) dreta, el feix va a terra: més pla, passava per sobre de la teulada i no s'hi veia res
    this.llumCasc.intensity = this.casc && this.pas !== 'vol' ? (this.pas === 'dins' ? 12 : (alt ? 26 : 160) * THREE.MathUtils.clamp((1 - this.g.foscor) / 0.6, 0, 1)) : 0;      // (de dia s'apaga: feia una taca verda a l'aigua, 1507)
    this.llumCasc.position.copy(ull); this.llumCasc.target.position.copy(ull.clone().addScaledVector(f, 5));
    // la corda de les banderoles: de la xemeneia (o del ganxo) a la barca
    const c0 = XEMENEIA.clone().setY(XEMENEIA.y + 1.0), c1 = this.barca.on.clone().setY(N + 0.4), S = THREE.MathUtils.smoothstep; let mig: THREE.Vector3 | null = null;
    // (1891) la passa pel ganxo en mig segon: de la ratlla que feia cap al ganxo, aixecant-la
    if (this.ganxo) { this.ganxoK = Math.min(1, this.ganxoK + dt / 0.5); mig = GANXO.clone().setY(GANXO.y + 0.15); if (this.ganxoK < 1) { const q = new THREE.Line3(c0, c1).closestPointToPoint(mig, true, V(0, 0, 0)); mig.lerpVectors(q, mig.clone(), S(this.ganxoK, 0, 1)).y += 0.3 * Math.sin(Math.PI * this.ganxoK); } }
    const tram = (o: THREE.Mesh, a: THREE.Vector3, z: THREE.Vector3) => { o.position.copy(a).lerp(z, 0.5); o.scale.y = a.distanceTo(z); o.quaternion.setFromUnitVectors(V(0, 1, 0), z.clone().sub(a).normalize()); };
    const amb = this.pas === 'barca' || this.pas === 'nit'; this.corda.visible = amb || this.pas === 'rem'; this.corda2.visible = this.corda.visible && !!mig; this.corda3.visible = this.pas === 'rem' && !!mig; tram(this.corda, c0, mig ?? c1); if (mig && amb) tram(this.corda2, mig, c1);      // (i del ganxo a la barca, que abans no es veia)
    // (1891) quan puja a la barca, la deixa anar: la punta cau i queda penjada del ganxo, pel ràfec, fins a l'aigua
    if (mig && this.pas === 'rem') { if (this.cordaCau === 0) this.cordaDe.copy(c1); this.cordaCau = Math.min(1, this.cordaCau + dt / 0.9); const k = this.cordaCau ** 2, d = this.cordaDe, f = Math.min(1, 0.65 / Math.max(0.65, Math.hypot(d.x - mig.x, d.z - mig.z))); const vora = mig.clone().lerp(d, f).lerp(RAFEC, k); tram(this.corda2, mig, vora); tram(this.corda3, vora, d.clone().lerp(RAFEC.clone().setY(N - 0.2), k)); }
    if (this.pas === 'barca' && this.barca.muntada) { this.acaba('barca'); this.pas = 'rem'; void this.veus.diu('n-i-bondia', 'n-i-sota').then(() => { this.vist.add('bondia'); void (VISTA ? this.avis('n-k-vista') : Promise.resolve()).then(() => espera(8)).then(() => { if (this.pas === 'rem' && !this.alFocus && !this.veus.parlant) void this.veus.comenta('n-i-focus'); }); }); }      // (1876: que el focus va i ve, quan ja l'ha vist passar)      // (si l'ombra de la caseta la va veure a la part 1, la Kessel ho recorda i el focus va més de pressa)
    if (this.pas === 'vol') return; this.recollida(dt); this.escombra(dt); if (this.pas === 'rem' || this.pas === 'barca') this.mira(dt);
    // de la boia estant: si la llanterna la troba mentre l'escotilla és oberta
    if (this.purga === 'oberta' && !this.ocupat && this.llanternaHiMira && !this.barca.muntada && this.bruna.pos.distanceTo(BOIA) < 3 && !this.vist.has('ll-' + Math.floor(this.t / 9))) { this.vist.add('ll-' + Math.floor(this.t / 9)); void this.veus.comenta('n-i-llanterna'); }
    void this.vista_;
  }

  /** Què toca fer ara (la tecla Q). */
  pista(): Pista | null {
    const b = this.bruna.pos;
    switch (this.pas) {
      case 'nit': return this.casc || this.g.foscor >= 0.7 ? { text: this.g.foscor < 0.3 ? 'n-espera0' : 'n-espera', on: null } : { text: 'n-llum', on: null };
      case 'barca':
        if (this.estirades >= 3) return { text: 'n-puja', on: this.barca.on };
        return this.ganxo ? { text: 'n-estira', on: XEMENEIA.clone().setY(XEMENEIA.y + 0.9) } : this.vist.has('frega') ? { text: 'n-ganxo', on: GANXO } : { text: 'n-corda', on: XEMENEIA.clone().setY(XEMENEIA.y + 0.9) };
      case 'rem': {
        if (this.alFocus) return { text: 'n-amaga', on: null };
        if (this.barca.muntada) return { text: Math.hypot(b.x - BOIA.x, b.z - BOIA.z) < 8 ? 'n-baixa' : this.vist.has('bondia') ? 'n-rema' : 'n-rema0', on: BOIA.clone().setY(N + 1) };      // (1895) fins que no l'ha vist, del focus no en diu res
        if (b.distanceTo(BOIA) > 4) return { text: this.vist.has('bondia') ? 'n-rema' : 'n-rema0', on: BOIA.clone().setY(N + 1) };
        if (this.purga === 'oberta') return { text: this.llanternaHiMira ? 'n-llanterna' : 'n-entra', on: ESCOTILLA };
        if (this.valvula === 2 && !this.vist.has('suspesa')) return { text: 'n-espera-guarda', on: null };
        if (this.valvula === 2) return { text: 'n-tancada', on: BOIA.clone().addScaledVector(DOC_DIR, BOIA_R - 0.95).setY(N + 0.75) };      // (1605) tancada del tot, la guarda no hi beu
        if (this.estat === 'beu' && this.purga === 'feta' && this.valvula === 1) return { text: 'n-tornada', on: null };
        if (this.estat !== 'beu' || this.purga === 'feta') return { text: 'n-espera-guarda', on: null };
        if (this.purga === 'avisa') return { text: 'n-avisa', on: null };
        if (!this.vist.has('retol')) return { text: 'n-retol', on: RETOL_BOIA };      // (1876) d'on surt que es purga sola
        return { text: 'n-valvula', on: BOIA.clone().addScaledVector(DOC_DIR, BOIA_R - 0.95).setY(N + 0.75) };
      }
      case 'dins': return { text: ['d-placa', 'd-purga', 'd-reixa', 'd-escotilla'].filter((v) => this.vist.has(v)).length >= 3 ? 'n-dins2' : 'n-dins', on: null };      // (2114) ja ho ha mirat: només cal esperar
      default: return null;
    }
  }

  /** La foto per a l'autosave (desa.ts), o null si ara no es pot desar (es torna a la d'abans). */
  foto(): FotoP3 | null {
    if (this.ocupat || this.pas === 'fi' || this.pas === 'vol' || this.g.vista || this.g.negre || this.estat !== 'fora' && this.pas === 'rem') return null;
    return { pas: this.pas, ganxo: this.ganxo, estirades: this.estirades, valvula: this.valvula, vist: [...this.vist].filter((v) => !v.startsWith('enxampa-') && !v.startsWith('ll-')), t: this.t, tram: this.tram, trams: { ...this.trams } };
  }
  /** Per a la prova automàtica. */
  /** On és la guarda, si es veu (la càmera s'hi atura: main.ts, 1667). */
  get guardaOn(): THREE.Vector3 | null { return this.guarda.visible ? this.guarda.position : null; }
  /** (1915) La música de la nit negada: el poble a les fosques, el focus que la busca, la guarda que beu a la boia i la cambra on es tanca. */
  posaMusica(m: Musica): void {
    if (this.pas === 'vol') { m.posa('vall'); return m.tensio(0, 0); }
    if (this.pas === 'dins') { m.posa('dins', false); return m.tensio(0.3, 0, 0.5); }
    m.posa(this.pas === 'nit' ? 'poble' : 'presa'); if (this.pas !== 'rem') return m.tensio(0, 0);
    if (this.enxampada > 0.05) return m.tensio(0.42, 0.45, 0.4, 0.25);
    const g = this.estat === 'fora' ? 0 : THREE.MathUtils.clamp(1.25 - this.guarda.position.distanceTo(this.bruna.pos) / 110, 0, 1), base = this.vist.has('bondia') ? 0.16 : 0;
    m.tensio(Math.max(base, 0.36 * g), Math.max(base * 0.5, 0.32 * g), 1 - 0.4 * g, 0.8);
  }
  /** (1918) Els motors de la guarda, segons si és lluny: se sent que ve i que se'n va; mentre beu, només el ralentí. */
  get soMotor(): number { return this.guarda.visible && this.pas !== 'dins' ? THREE.MathUtils.clamp(1.15 - this.guarda.position.distanceTo(this.bruna.pos) / 170, 0, 1) * (this.estat === 'beu' ? 0.35 : 1) : 0; }
  get estatGuarda(): string { return `${this.estat} ${this.purga} ${this.estatT.toFixed(1)}`; }
  get punts() { return { TEULADA, XEMENEIA, GANXO, BARCA0, AMARRA, BOIA, DOC, ESCOTILLA, FOCUS, SALA }; }
}
