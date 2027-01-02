/**
 * La part 5, el vol (guió: _esbossos/lluna-grisa/guio-hangar.md, acte 4), en caixes grises: la prova de vol amb la Guarda 3, de Cabal fins al raig.
 * La Vet pilota (vol.ts) i l'Iri fa anar la mànega (E). Pel congost i per sobre de la presa fins a la boia; beure i agafar «La Puntual»; dur-la
 * penjada fins a la teulada de l'escola sense que el focus la vegi; amagar-se de la Guarda 2, que surt a buscar la 3 (1688), i amunt, arran del raig.
 * Al congost hi ha dos camins (1688): la ruta revisada, amb semàfors, o l'esquerda, on s'ha de treure l'estabilitzador i passar a mà.
 *   ?inici=negada-vol          des de Cabal, pel congost sencer (1637)
 *   &tros=vall                 el congost ja fet, a la sortida          &tros=porta | amaga | raig  amb la barca ja penjada; ja deixada, i la Guarda 2 que surt; al raig
 *   &tros=epileg               el pla de després dels crèdits (epileg/main.ts): la barca a la teulada, el raig, i «Fi»
 * L'escena (la boia, el focus, la teulada, el llac a dalt) és la de la part 3 (negada.ts, pas 'vol'). main.ts la crea i li passa cada fotograma.
 */
import * as THREE from 'three/webgpu';
import type { Musica } from './musica';
import type { Barca } from './barca';
import type { Guio } from './guio';
import type { Lloc } from './lloc';
import type { So } from './so';
import { T, type Veus, type Linia, type Tria } from './veus';
import { passaA, taulaTemps } from './part';
import { type Balisa, type ProvaVol } from './vol';
import { Manega } from './manega';
import { ACOBLA, BARCA_BOIA, BOIA, CON_F, DOC, DOC_DIR, ESCOMBRA, FOCUS, GIR_BARCA_BOIA, NIVELL_P3 as N, PORTA_G, TEULADA, surtManega } from './negada';
import { ES, GIR_ESCOLA, aEscola } from './escola';
import { POBLE } from './mides';
import { aPresa } from './zones';
import { RUTA_CONGOST, type Congost } from './congost';
import { GOLA, alEsquerda, trams } from './vall';
import { decideix, decidit, desaTemps, desaVol, posaZona } from './desa';
import { Credits } from './credits';
import { despres } from './temps';
import { carregaPeces } from './peces';
import { length, mx_noise_float, positionLocal, positionWorld, smoothstep, time, uniform, vec3 } from 'three/tsl';
import { alliberaRatoli } from './pausa';

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z), Y = V(0, 1, 0);
const espera = (s: number) => new Promise<void>((r) => despres(r, s * 1000));
/** El peu del raig de la Draga (lloc.ts), i on queda la barca a la teulada: al costat de la xemeneia, al llarg del terrat. */
// (la pose «cavallets» té el buc 0,4 m enlaire, a l'alçada dels cavallets: aquí reposa a la teulada; 1519)
const RAIG = V(-338, 0, -265), LLIT = aEscola(1.2, 4.2, 0.3).setY(TEULADA.y - 0.38), GIR_LLIT = GIR_ESCOLA + Math.PI / 2;
/** Quant penja la quilla per sota del centre de la guarda, i quant més amunt ha d'anar perquè no toqui res. */
const PENJA = 8, SOBRA = 3.5;
const plana = (p: THREE.Vector3) => ({ x: p.x, z: p.z });
/** La sortida, i la ruta: les que tenen `atura` no passen soles, s'hi ha de fer una cosa. */
/** (1568) La balisa de la riba: fora del tros que escombra el focus (l'eix presa–escola ± ESCOMBRA, més el con), prou lluny que d'allà al poble
 *  ja no s'hi entri: anant per les balises, el focus no l'enxampa. VORA_COSTAT: la banda de la boia (la riba nord, la del camí). */
const VORA_COSTAT = 1, EIX_F = Math.atan2(ES.centre.x - FOCUS.x, ES.centre.z - FOCUS.z), VORA_A = EIX_F + VORA_COSTAT * (ESCOMBRA + CON_F + 0.3);
export const VORA = V(FOCUS.x + Math.sin(VORA_A) * 225, 0, FOCUS.z + Math.cos(VORA_A) * 225);
export const INICI_VOLTA: [number, number, number] = [372, -412, 2.59];
/** (1688) On s'amaguen de la Guarda 2, a l'aigua i amb els motors apagats: entre les teulades del poble i, al llac, al costat de la runa que sura. */
const AMAGATALLS = [V(-10, N, -70), V(8, N, -178), V(-85, N, -225), V(-175, N, -262)];
/** La runa de cada amagatall del llac: quant al costat i quant endavant del camí (m), quina peça i com va girada. */
const RUNA: [number, number, string, number][][] = [[], [[9, -1, 'diposit', 0.4], [-8, 5, 'teulada', 1.9]], [[-9, 0, 'teulada', 0.9], [8, -6, 'moll', 2.4]], [[8.5, 2, 'teulada', 2.2], [-9, -3, 'diposit', 1.2], [-3, 12, 'moll', 0.3]]];
/** La ronda de la Guarda 2: va i ve damunt del tros que han de fer. L'alçada, fins on arriba a banda i banda del mig (m), quant triga (s) i el radi del llum a l'aigua. */
const RONDA = { alt: 24, llarg: 140, volta: 40, llum: 17 };
/** Com sura: el centre de la guarda, per sobre de l'aigua. */
const SURA = 1.7;
const NC = RUTA_CONGOST.length;
export const RUTA_VOLTA: Balisa[] = [
  ...RUTA_CONGOST,
  { x: 318, z: -330, alt: 20 }, { ...plana(aPresa(4, 0, 0)), alt: 38 }, { ...plana(BOIA), alt: 9, atura: true }, { ...plana(VORA), alt: 14 },
  { x: POBLE.x + 14, z: POBLE.z + 2, alt: 16 }, { ...plana(TEULADA), alt: 0, y: TEULADA.y + 11, atura: true },
  ...AMAGATALLS.map((p) => ({ ...plana(p), alt: 0, y: N + 8, atura: true })),
  { x: RAIG.x + 95, z: RAIG.z + 60, alt: 22 }, { x: RAIG.x + 42, z: RAIG.z + 22, alt: 55 }, { x: RAIG.x + 30, z: RAIG.z - 28, alt: 98 },
];
const B = { vall: NC, boia: NC + 2, vora: NC + 3, placa: NC + 4, escola: NC + 5, amaga: NC + 6, raig: NC + 6 + AMAGATALLS.length };
/** Quant la fa tornar enrere el focus, des del segon cop (m). */
const ENRERE = 40;
/** (1688) La bifurcació del congost: les balises amb dos camins (RUTA_CONGOST), i quant dura el vermell de cada semàfor un cop s'hi espera (s). */
const FORCA = RUTA_VOLTA.findIndex((b) => b.altra), VERMELL = [9, 24];
type Fase = 'va' | 'beu' | 'agafa' | 'porta' | 'deixa' | 'amaga' | 'raig' | 'fi';

export class Volta {
  fase: Fase = 'va';
  /** Quantes vegades l'ha enxampada el focus. */
  enxampades = 0;
  /** El pla final, després de l'epíleg: sense guarda, la càmera quieta a la teulada. */
  private epileg = false;
  /** (1572) Els crèdits, per sobre del pla final de l'epíleg. */
  readonly credits = new Credits();
  private t = 0; private fiCredits: number | undefined; private vist = new Set<string>(); private alFocus = 0; private enrere = false; private lliureT = 0; private pistaFi = 0; private fiT = -1;
  /** El balanceig de la barca penjada, i la velocitat de la guarda d'abans. */
  private o = V(0, 0, 0); private ov = V(0, 0, 0); private abans = V(0, 0, 0); private barcaP = BARCA_BOIA.clone(); private barcaR = GIR_BARCA_BOIA;
  private mou: { de: THREE.Vector3; r0: number; t: number } | null = null;
  /** La mànega: on és lligada, des de quan (0–1), i on era el cap, des de la guarda, quan ha canviat. */
  private manega = new Manega(0.13); private lligada: 'boia' | 'barca' | null = null; private canvi = 1; private capDe = V(0, -2.6, 0); private cap = V(0, 0, 0);

  /** De l'acoblament de la mànega a la borda: quatre cordes, que la mànega sola no aguantaria la barca pel mig. On es lliguen, al model de la barca. */
  private cordes: THREE.Mesh[] = []; /** Quant en baixen (0–1). */ private corda = 0; private static readonly NUSOS = [V(0.68, 1.09, 1.15), V(-0.68, 1.09, 1.15), V(0.68, 1.09, -1.15), V(-0.68, 1.09, -1.15)]; private static readonly GANXO = V(0, 2.9, 0);

  constructor(escena: THREE.Object3D, private g: Guio, private vol: ProvaVol, private barca: Barca, private l: Lloc, private veus: Veus, private so: So, tros: string | null, private desa = false, private congost: Congost | null = null) {
    vol.noms = [T.vol.revisada, T.vol.esquerda]; vol.guarda.onCop = () => this.cop();
    escena.add(this.manega.grup); this.faAmaga(escena);
    { const m = new THREE.MeshStandardNodeMaterial({ color: '#a08a5c', roughness: 0.95 }); for (let i = 0; i < 4; i++) { const c = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 1, 7), m); c.castShadow = true; c.visible = false; escena.add(c); this.cordes.push(c); } } barca.posa('aigua', BARCA_BOIA.clone(), GIR_BARCA_BOIA); vol.guarda.aigua = N;
    // la Llavor, enfonsada a la plaça, amb la cua amunt
    const nau = l.nau.obj; nau.visible = true; nau.parent!.updateWorldMatrix(true, false); nau.position.copy(nau.parent!.worldToLocal(V(POBLE.x + 14, N - 2.1, POBLE.z + 2))); nau.rotation.x += 0.45;
    const G = vol.guarda;
    if (tros === null) this.infraccions = 0;      // (el congost torna a començar: els semàfors, també)
    if (tros === 'vall') vol.salta(B.vall);
    else if (tros === 'porta') { vol.salta(B.vora); this.fase = 'porta'; G.sobra = SOBRA; this.lliureT = 6; G.pos.copy(BOIA).setY(N + 14); this.barcaP.copy(G.pos).setY(G.pos.y - PENJA); }
    else if (tros === 'amaga') { G.pos.copy(TEULADA).setY(TEULADA.y + 14); this.barcaP.copy(LLIT); this.barcaR = GIR_LLIT; this.comencaAmaga(); }
    else if (tros === 'raig') { vol.salta(B.raig); this.fase = 'raig'; G.pos.copy(TEULADA).setY(TEULADA.y + 14); this.barcaP.copy(LLIT); this.barcaR = GIR_LLIT; void this.descarrega(); }
    else if (tros === 'epileg') {
      this.epileg = true; vol.salta(RUTA_VOLTA.length); vol.amagaAjuda(); this.fase = 'fi'; this.fiT = 0; G.pos.copy(TEULADA).setY(TEULADA.y + 60); G.fixa = G.pos.clone(); G.grup.visible = false;
      this.barcaP.copy(LLIT); this.barcaR = GIR_LLIT; l.raigForca.value = 1.25; for (const id of ['vol', 'volMarca', 'volAvis', 'accio']) document.getElementById(id)?.classList.remove('hi');
    }
    else void (async () => { await espera(1.5); while (!document.getElementById('foscor')?.classList.contains('fora')) await espera(0.2); await espera(0.6); await veus.diu('vo-g1', 'vo-v1'); })();      // (2125) quan ja es veu el congost
  }

  // ---- El que fa l'Iri (E) ----
  private aprop(p: THREE.Vector3, r: number): boolean { const G = this.vol.guarda; return Math.hypot(G.pos.x - p.x, G.pos.z - p.z) < r && G.pos.y - p.y < 26 && G.vel.length() < 12; }
  /** L'acció d'ara (el text de l'acció), o null. */
  get accio(): keyof typeof T.accions | null {
    if (this.fase === 'va' && this.vol.seguent === B.boia && this.aprop(BOIA, 12)) return 'voManega';
    if (this.gola === 'espera') return 'voTreu';
    if (this.fase === 'agafa') return 'voBarca';
    if (this.fase === 'porta' && this.vol.seguent === B.escola && this.aprop(TEULADA, 9)) return 'voDeixa';
    if (this.fase === 'amaga' && !this.lligades && !this.xerren) { if (this.vol.guarda.apagada) return 'voEngega'; const p = AMAGATALLS[this.vol.seguent - B.amaga]; if (p && !this.vol.guarda.fixa && this.aprop(p, 12)) return 'voApaga'; }
    return null;
  }
  toca(): boolean {
    const a = this.accio; if (!a) return false;
    if (a === 'voTreu') void this.treu(); else if (a === 'voManega') void this.beu(); else if (a === 'voBarca') this.agafa(); else if (a === 'voDeixa') void this.deixa(); else if (a === 'voApaga') void this.apaga(this.vol.seguent - B.amaga); else void this.engega();
    return true;
  }
  // ---- El congost, amb dos camins (1688) ----
  /** La gola de l'esquerda: la guarda s'hi atura sola; se li treu l'estabilitzador (E) i es passa a mà. */
  private gola: 'no' | 'para' | 'espera' | 'treu' | 'ma' | 'feta' = 'no';
  /** El camí que van triar, i els semàfors passats en vermell. */
  private perEsquerda = decidit('esquerda'); private infraccions = decidit('semafor') ? 1 : 0; /** (1876) els d'aquesta vegada: en tornar a començar el congost, el primer no és «ha tornat a passar» */ private vermells = 0; private sem = [{ t: 0, fet: false }, { t: 0, fet: false }];
  private pasCongost(dt: number) {
    const v = this.vol, G = v.guarda, s = v.seguent; if (this.fase !== 'va' || s >= B.vall) return;
    if (s >= FORCA - 2 && !this.vist.has('forca')) { this.vist.add('forca'); void this.veus.diu('vo-c1', 'vo-c2', 'vo-c3').then(() => { if (!v.branca && this.vol.seguent < FORCA + 2) void this.veus.diu('vo-c4'); }); }
    if (s >= FORCA && s < FORCA + 3) {
      const t = trams(G.pos.x, G.pos.z); if (t.eE < t.eC && t.esquerda < 7.4) v.branca = 2; else if (t.eC < t.eE && t.congost < 17.75) v.branca = 1; else if (s === FORCA && t.congost > 17.75) v.branca = 0;
      if (v.branca === 2) this.pasGola(t.esquerda);
    }
    if (v.branca === 1 || s >= FORCA) this.pasSemafors(dt);
    if (s === FORCA + 3 && !this.vist.has('triat')) { this.vist.add('triat'); this.perEsquerda = v.branca === 2; if (this.perEsquerda) this.infraccions = 0; if (this.desa) { decideix('esquerda', this.perEsquerda); decideix('semafor', this.infraccions > 0); } }
  }
  private pasGola(i: number) {
    const G = this.vol.guarda, cap = (k: number) => { const p = alEsquerda(k); return V(p.x, p.y + 12, p.z); };
    if (this.gola === 'no' && i < GOLA.de + 0.35 && i > GOLA.a) {
      this.gola = 'para'; G.fixa = cap(GOLA.de + 0.1); G.lenta = 1.1; this.so.to(880, 660, 0.3, 0.2);
      void this.veus.diu('vo-e1', 'vo-e2', 'vo-e3').then(() => { this.gola = 'espera'; });
    }
    if (this.gola !== 'ma') return;
    if (i > GOLA.de + 0.25) { const e = cap(GOLA.de - 0.3).sub(G.pos).setY(0).normalize(); if (G.vel.dot(e) < 0) G.vel.addScaledVector(e, -G.vel.dot(e) + 1.5); }      // (enrere no: ja no hi ha estabilitzador)
    if (i < GOLA.a) { this.gola = 'feta'; G.ma = false; this.so.to(130, 260, 0.6, 0.2); void this.veus.diu('vo-e5', ...(G.cops ? ['vo-e6', 'vo-e7'] as const : ['vo-e8', 'vo-e9'] as const)); }
  }
  private async treu() {
    const G = this.vol.guarda; this.gola = 'treu'; this.so.cop(300, 0.2, 0.5); this.so.to(260, 90, 0.7, 0.2); await espera(0.7);
    G.fixa = null; G.lenta = 1.6; G.vel.set(0, 0, 0); G.ma = true; G.cops = 0; this.gola = 'ma'; this.pistaFi = this.t + 7; await this.veus.comenta('vo-e4');
  }
  private cop() { this.so.cop(140, 0.35, 0.8); this.so.cop(2400, 0.3, 0.25); if (this.vol.guarda.cops === 1) void this.veus.comenta('vo-x1', 'vo-x2'); }
  private pasSemafors(dt: number) {
    this.congost?.semafors.forEach((x, k) => {
      const q = this.sem[k], f = x.falta(this.vol.guarda.pos); if (q.fet || f === null || this.vol.branca === 2) return;
      // (2180) fins que no se l'ha passat uns metres, encara s'hi espera: la càmera va darrere, i el llum encara es veu al davant
      if (f > -6 && f < 75) {
        // s'hi espera: el vermell compta només quan la guarda és a prop i gairebé quieta
        if (!this.vist.has('sem' + k)) { this.vist.add('sem' + k); if (!k) void this.veus.comenta('vo-s1'); }
        if (!x.verd && this.vol.guarda.vel.length() < 9) q.t += dt;
        // (1738) la conversa de l'espera, només si s'hi esperen: qui se'l salta sent la infracció, i no «Paciència»
        if (q.t > 0.8 && !this.vist.has('espera' + k)) { this.vist.add('espera' + k); void (k ? this.veus.comenta('vo-s4', 'vo-s5') : this.veus.comenta('vo-s2', 'vo-s3')); }
        if (k && q.t > 13 && !this.vist.has('sem-avaria')) { this.vist.add('sem-avaria'); void this.veus.diu('vo-s6', 'vo-s7', 'vo-s8'); }
        if (!x.verd && q.t > VERMELL[k]) { x.posa(true); this.so.to(660, 990, 0.35, 0.2); if (k) void this.veus.comenta('vo-s9'); }
      } else if (f <= -6) {
        q.fet = true; if (x.verd) return;
        this.infraccions++; this.vermells++; if (this.desa) decideix('semafor'); this.so.to(880, 440, 0.5, 0.25); void this.veus.comenta(...(this.vermells === 1 ? ['vo-si1', 'vo-si2'] as const : ['vo-si3'] as const));
      }
    });
  }

  /** (2027) Mentre en parlen i fins que l'agafen, la càmera mira la barca: la boia i la guarda la tapaven. */
  miraBarca = false;
  private async beu() {
    this.fase = 'beu'; this.vol.guarda.fixa = DOC.clone(); await espera(1.1); this.so.cop(300, 0.3, 0.4); await this.g.p3!.avis('n-k-recollida'); this.so.to(60, 75, 4, 0.2);
    this.miraBarca = true; await this.veus.diu('vo-b1', 'vo-b2', 'vo-b3', 'vo-b4'); this.fase = 'agafa';
  }
  private agafa() {
    this.fase = 'porta'; this.miraBarca = false; this.vol.avanca(); const G = this.vol.guarda; G.fixa = null; G.sobra = SOBRA; this.lliureT = this.t + 9;
    this.mou = { de: this.barca.pos.clone(), r0: this.barcaR, t: -0.3 }; void espera(1).then(() => { this.so.cop(220, 0.4, 0.5); void this.veus.diu('vo-b5', 'vo-f0'); });      /* (1882: quan la mànega hi arriba) */ if (this.desa) desaVol('porta');
  }
  private async deixa() {
    this.fase = 'deixa'; const G = this.vol.guarda; G.fixa = LLIT.clone().setY(G.pos.y); this.mou = { de: this.barcaP.clone(), r0: this.barcaR, t: 0 };
    while (this.mou) await espera(0.05); this.so.cop(180, 0.4, 0.5); this.vol.salta(B.amaga); await this.veus.diu('vo-t1', 'vo-t2', 'vo-t3'); this.comencaAmaga();
  }

  // ---- La Guarda 2 (1688) ----
  /** Surt una altra guarda a buscar la 3. Es passa d'amagatall en amagatall: a l'aigua i amb els motors apagats, el seu llum no hi veu res més que un objecte que sura;
   *  volant, si l'enxampa, les fa tornar a l'últim amagatall. */
  private aviat = false; private dit: Promise<unknown> = Promise.resolve();
  private comencaAmaga() {
    const G = this.vol.guarda; G.fixa = G.pos.clone(); G.sobra = 0; this.fase = 'amaga'; this.vol.salta(B.amaga); if (this.desa) desaVol('amaga');
    this.so.to(520, 390, 0.5, 0.2); void (this.aviat ? this.dit.then(() => this.veus.diu('vo-h2d', 'vo-h3', 'vo-h4')) : this.g.p3!.avis(this.perEsquerda ? 'vo-h1e' : this.infraccions ? 'vo-h1s' : 'vo-h1').then(() => this.veus.diu('vo-h2', 'vo-h3', 'vo-h4'))).then(() => { G.fixa = null; });
  }
  /** Una conversa sencera: fins que no s'acaba, la E només passa el text (si no, entre línia i línia engegava els motors). */
  private async parlen(...ids: Linia[]) { this.xerren++; await this.veus.diu(...ids); this.xerren--; }
  private async apaga(i: number) {
    const G = this.vol.guarda, p = AMAGATALLS[i], nou = i > this.on; this.on = i; G.fixa = p.clone().setY(N + SURA); G.lenta = 1.9; G.apagada = true; this.so.to(150, 45, 1.6, 0.2); void espera(1.1).then(() => this.so.gota(1));
    if (!nou) return;
    if (i === 0) { this.cerca.mode = 'ronda'; this.cerca.t = -5; this.xerren++; await this.parlen('vo-ha1', 'vo-ha2'); }
    else if (i === 1) await this.parlen('vo-hb1', 'vo-hb2', 'vo-hb3', 'vo-hb4', 'vo-hb5', 'vo-hb6');
    else if (i === 2) await this.parlen('vo-hc1', 'vo-hc2', 'vo-hc3', 'vo-hc4');
    else await this.identifica();
  }
  private async engega() {
    const G = this.vol.guarda; this.lligades = true; G.apagada = false; this.so.to(50, 130, 1.0, 0.2); G.fixa = AMAGATALLS[this.on].clone().setY(N + 8); if (this.vol.seguent === B.amaga + this.on) this.vol.avanca();
    await espera(1.1); this.lligades = false; if (this.fase === 'amaga' && !G.apagada) { G.fixa = null; G.lenta = 1.6; }
  }
  /** L'ha vista volant: a l'últim amagatall, i a esperar que se'n torni a anar. */
  private async enxampa() {
    const G = this.vol.guarda, n = ++this.enxampades2; this.lligades = true; this.so.to(880, 660, 0.3, 0.2); G.fixa = G.pos.clone(); await this.veus.diu(n === 1 ? 'vo-hx1' : 'vo-hx3');
    G.fixa = AMAGATALLS[this.on].clone().setY(N + 9); G.lenta = 0.9; for (let t = 0; t < 8 && Math.hypot(G.pos.x - G.fixa.x, G.pos.z - G.fixa.z) > 3; t += 0.1) await espera(0.1);
    await this.apaga(this.on); this.lligades = false; if (n === 1) void this.parlen('vo-hx2'); else this.pistaFi = this.t + 9;
  }
  /** L'últim amagatall: la Guarda 2 s'hi atura a sobre i pregunta. Una guarda sempre dona les gràcies: les altres respostes no van enlloc, però tampoc no fan perdre res. */
  private acomiada = false;      // (2054) ja se n'ha anat: fins que no engeguen, res a dir
  private respostes = 0;      // (les que no han servit: amb una, la pista ja diu com parlen)
  private async identifica() {
    this.lligades = true; this.cerca.mode = 'sobre'; for (let t = 0; t < 14 && this.cerca.p.distanceTo(this.cercaVol()) > 5; t += 0.1) await espera(0.1);
    this.so.to(520, 390, 0.5, 0.2); await this.veus.diu('vo-hd1', 'vo-hd2'); let ops: Tria[] = ['vo-t-ningu', 'vo-t-g3', 'vo-t-objecte'];
    for (;;) { const r = await this.veus.tria(...ops); if (!r || r === 'vo-t-objecte') break; this.respostes++; ops = ops.filter((o) => o !== r); await this.veus.diu(r === 'vo-t-ningu' ? 'vo-hd-ningu' : 'vo-hd-g3'); }
    this.acomiada = true; this.pistaFi = 0; await this.veus.diu('vo-hd3', 'vo-hd4'); this.cerca.mode = 'marxa'; await this.veus.diu('vo-hd5', 'vo-hd6');
    const G = this.vol.guarda; G.apagada = false; this.so.to(50, 130, 1.0, 0.2); G.fixa = AMAGATALLS[this.on].clone().setY(N + 9); void this.descarrega(); await espera(1.2); G.fixa = null; G.lenta = 1.6; this.lligades = false; this.vol.salta(B.raig); this.fase = 'raig'; this.acomiada = false; if (this.desa) desaVol('raig');
  }
  /** L'amagatall on són (-1, encara cap); si ara no poden fer res; i quantes vegades les ha vistes la Guarda 2. */
  private on = -1; private lligades = false; private xerren = 0; enxampades2 = 0; private alLlum = 0;
  private tacaForca = uniform(0.5);
  private cerca = { mode: 'no' as 'no' | 'ronda' | 'sobre' | 'marxa', t: 0, p: PORTA_G.clone().setY(PORTA_G.y + 5), v: V(0, 0, 0), rumb: 0, llum: V(0, N, 0), mig: V(0, 0, 0), dir: V(1, 0, 0) };
  private taca!: THREE.Mesh;
  /** On vol ser ara la Guarda 2. */
  private cercaVol(): THREE.Vector3 {
    const c = this.cerca; if (c.mode === 'marxa') return PORTA_G.clone().setY(PORTA_G.y + 5);
    if (c.mode === 'sobre') return AMAGATALLS[this.on].clone().addScaledVector(c.dir, 15).setY(N + 15);
    // va i ve sobre el tros que ara han de fer; després de tres ensopegades, més a poc a poc i més lluny
    // (i a qui ha passat pel congost com mana la Kessel, el busca amb menys pressa, 1688)
    const k = this.enxampades2 >= 3 ? 1.3 : this.infraccions ? 0.9 : this.perEsquerda ? 1 : 1.12; return c.mig.clone().addScaledVector(c.dir, -Math.cos(Math.max(0, c.t) / (RONDA.volta * k) * Math.PI * 2) * RONDA.llarg * k).setY(N + RONDA.alt);
  }
  private pasCerca(dt: number) {
    const c = this.cerca, P3 = this.g.p3!, G = this.vol.guarda; if (c.mode === 'no') { P3.ronda(dt, null); this.taca.visible = false; return; }
    const i = Math.min(Math.max(0, this.on), AMAGATALLS.length - 2), a = AMAGATALLS[i], b = AMAGATALLS[i + 1], d = b.clone().sub(a).setY(0).normalize(), m = a.clone().lerp(b, 0.5), q = c.mig.lengthSq() ? 1 - Math.exp(-dt * 0.5) : 1;
    c.mig.lerp(m, q); c.dir.lerp(d, q).normalize(); c.t += dt;
    if (this.on < 0 && c.mode === 'ronda') c.t = -5;      // (1791) ha vingut abans d'hora: s'espera al fons fins que són al primer amagatall
    const v = this.cercaVol().sub(c.p).multiplyScalar(1.4).clampLength(0, 32); c.v.lerp(v, 1 - Math.exp(-dt * 2.2)); c.p.addScaledVector(c.v, dt);
    const h = Math.hypot(c.v.x, c.v.z), r = c.mode === 'sobre' ? Math.atan2(G.pos.x - c.p.x, G.pos.z - c.p.z) : h > 2 ? Math.atan2(c.v.x, c.v.z) : c.rumb; c.rumb += Math.atan2(Math.sin(r - c.rumb), Math.cos(r - c.rumb)) * (1 - Math.exp(-dt * 2));
    const on = c.mode === 'sobre' ? G.pos.clone().setY(N) : c.p.clone().add(V(Math.sin(c.rumb), 0, Math.cos(c.rumb)).multiplyScalar(9)).setY(N); c.llum.lerp(on, 1 - Math.exp(-dt * 4)); if (c.llum.distanceTo(on) > 60) c.llum.copy(on);
    const encesa = c.mode !== 'marxa', radi = c.mode === 'sobre' ? 9 : RONDA.llum; P3.ronda(dt, c.mode === 'marxa' && c.p.distanceTo(PORTA_G) < 9 ? null : c.p, c.rumb, encesa ? c.llum : null, radi); if (c.mode === 'marxa' && c.p.distanceTo(PORTA_G) < 9) c.mode = 'no';
    this.taca.visible = encesa; this.taca.position.copy(c.llum).setY(N + 0.14); this.taca.scale.setScalar(radi); this.tacaForca.value = c.mode === 'sobre' ? 0.22 : 0.5;      // (1745) aturada a sobre, més fluixa: l'aigua es tornava blanca
    const l = Math.hypot(G.pos.x - c.llum.x, G.pos.z - c.llum.z);
    if (c.mode !== 'ronda' || this.fase !== 'amaga' || this.on < 0) return;
    // el primer cop s'esperen que els passi per sobre, i quan ja s'allunya la Vet diu què s'ha de fer (fins llavors, no es poden engegar els motors)
    if (this.on === 0 && G.apagada && l < 24 && !this.vist.has('ha-llum')) { this.vist.add('ha-llum'); void this.parlen('vo-ha3', 'vo-ha4').then(async () => { while (Math.hypot(G.pos.x - c.llum.x, G.pos.z - c.llum.z) < 32) await espera(0.1); this.xerren--; void this.parlen('vo-ha5'); }); }
    const veu = l < RONDA.llum && !G.apagada && !this.lligades; this.alLlum = veu ? this.alLlum + dt : 0; if (this.alLlum > 0.7) { this.alLlum = 0; void this.enxampa(); }
  }
  /** La taca de llum a l'aigua, i la runa dels amagatalls. */
  private faAmaga(escena: THREE.Object3D) {
    const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }), r: any = length(positionLocal.xz);
    m.colorNode = vec3(1, 0.93, 0.76).mul(mx_noise_float(vec3(positionWorld.xz.mul(0.9), time.mul(0.5))).mul(0.25).add(0.8)) as any; m.opacityNode = smoothstep(1, 0.86, r).mul(this.tacaForca) as any;
    this.taca = new THREE.Mesh(new THREE.CircleGeometry(1, 48).rotateX(-Math.PI / 2), m); this.taca.visible = false; escena.add(this.taca);
    void carregaPeces('runa', 'runa', ['teulada', 'diposit', 'moll']).then((p) => RUNA.forEach((l, i) => { if (!i) return; const o = AMAGATALLS[i], d = o.clone().sub(AMAGATALLS[i - 1]).normalize();
      for (const [costat, davant, nom, gir] of l) { const x = p[nom].clone(); x.position.copy(o).addScaledVector(d, davant).addScaledVector(V(-d.z, 0, d.x), costat); x.rotation.y = gir; escena.add(x); } }));
  }
  /**
   * (1794) El final de la història, abans dels crèdits: un temps després, obren la vàlvula mestra i el raig de la Draga s'apaga. És el que passa a
   * Vesper («Vuit vàlvules»), aquí vist des de la vall i sencer, perquè no calgui jugar-hi per saber com acaba.
   */
  private apagant = false; private apagat = false;
  private async apagaRaig(): Promise<void> {
    // (2187, 2188) «Un temps després» és sobre el negre, mentre la vall es carrega (main.ts): quan ja s'hi veu, se'n va
    const F = this.l.raigForca, r = document.getElementById('passaTemps'); await espera(1.6); r?.classList.remove('hi'); await espera(1.5); r?.remove();
    await this.veus.diu('vo-r1'); await espera(1.5); await this.veus.diu('ep-z1', 'ep-z2'); await espera(0.8);
    // gira la roda: el raig fa figa tres cops i s'aprima fins que no en baixa gens
    this.so.to(90, 38, 5, 0.22); for (const [a, s] of [[0.5, 0.35], [1.1, 0.5], [0.35, 0.3], [0.9, 0.6], [0.45, 0.8], [0, 2.6]] as const) { const de = F.value as number; for (let t = 0; t < s; t += 0.03) { F.value = THREE.MathUtils.lerp(de, a, THREE.MathUtils.smoothstep(t / s, 0, 1)); await espera(0.03); } F.value = a; }
    await espera(3); await this.veus.diu('ep-z3'); await espera(1.4); await this.veus.diu('ep-z3b', 'ep-z3c'); await espera(2); await this.veus.diu('ep-z4', 'ep-z5'); await espera(1.4); await this.veus.diu('ep-z6', 'ep-z7'); await espera(3);
    this.apagat = true;
  }
  private async descarrega() { this.l.raigForca.value = 1.25; await this.g.p3!.avis('vo-r1'); }

  // ---- Les pistes (Q): el text i prou, sense el gravat ----
  demanaPista(): void { if (this.fase !== 'fi' && !this.acomiada) this.pistaFi = this.t < this.pistaFi ? 0 : this.t + 7; }
  private get pista(): keyof typeof T.pistes {
    if (this.gola === 'espera' || this.gola === 'para') return 'vo-gola'; if (this.gola === 'ma') return 'vo-gola2';
    if (this.fase === 'va' && this.vol.branca !== 2 && this.vol.seguent >= FORCA - 1 && this.vol.seguent < FORCA + 3) return this.vol.branca ? 'vo-semafor' : 'vo-forca';
    if (this.fase === 'va' && this.vol.branca === 1 && this.vol.seguent >= FORCA + 3 && this.vol.seguent < B.vall && !this.sem[1].fet) return 'vo-semafor';      // (el segon, que és on ja compta la balisa)
    if (this.fase === 'va') return this.vol.seguent < B.vall || !this.vist.has('beure') ? 'vo-congost' : 'vo-boia';
    if (this.fase === 'beu' || this.fase === 'agafa') return 'vo-barca';
    if (this.fase === 'amaga') return this.on === AMAGATALLS.length - 1 ? (this.veus.triant.length ? 'vo-amaga3' : this.respostes ? 'vo-amaga4' : 'vo-amaga5') : this.vol.guarda.apagada ? 'vo-amaga2' : 'vo-amaga';
    return this.fase === 'porta' || this.fase === 'deixa' ? (this.vol.seguent === B.vora ? 'vo-vora' : this.vol.seguent === B.placa ? (this.enxampades >= 2 ? 'vo-focus2' : 'vo-focus') : 'vo-teulada') : 'vo-raig';
  }

  /** Quant pot córrer: amb la barca penjada, a poc a poc; amagant-se, sense fer gaire soroll. */
  get lenta(): number { return this.fase === 'porta' ? 0.5 : this.fase === 'amaga' ? 0.75 : 1; }
  /** La càmera del final (s'atura i mira com se'n va), o null. */
  camera(c: THREE.PerspectiveCamera): void {
    this.vol.amagaMarques();
    if (this.epileg) { const d = LLIT.clone().sub(RAIG).setY(0).normalize(); c.position.copy(LLIT).addScaledVector(d, 9).add(V(0, 3.2, 0)); c.lookAt(LLIT.clone().add(V(0, 1.6, 0))); return; }
    if (this.fase === 'fi') c.lookAt(this.vol.guarda.pos);
    if (this.miraBarca) { const d = DOC_DIR, c_ = V(d.z, 0, -d.x); c.position.copy(BARCA_BOIA).addScaledVector(d, -5.2).addScaledVector(c_, 4.6).add(V(0, 2.9, 0)); c.lookAt(BOIA.clone().addScaledVector(d, -0.6).add(V(0, 1.1, 0))); }
    // deixar La Puntual: de costat i una mica alt, la teulada, la barca que baixa i la guarda a sobre (1520)
    if (this.fase === 'deixa') { const d = LLIT.clone().sub(RAIG).setY(0).normalize(); c.position.copy(LLIT).addScaledVector(d, 13).add(V(0, 5, 0)); c.lookAt(LLIT.clone().add(V(0, 3, 0))); }
  }

  private placaDiu = false;
  /** (1915) La música del vol: la del pròleg, a mig gas, pel congost; la vall, amb la barca; només la nota greu, amagades de la Guarda 2; i arran del raig, la del pròleg que creix fins a dalt. */
  posaMusica(m: Musica): void {
    const c = this.cerca, f = this.fase, clamp = THREE.MathUtils.clamp;
    if (f === 'va' && this.vol.seguent < B.vall) { m.posa('vol'); m.forca(0.22 + 0.2 * clamp(this.vol.seguent / B.vall, 0, 1)); return m.tensio(0, 0); }
    if (f === 'amaga') { m.posa(null); return c.mode === 'sobre' || this.alLlum > 0 ? m.tensio(0.45, 0.42, 1, 0.4) : m.tensio(0.36, 0); }
    if (f === 'raig' || f === 'fi' && !this.epileg) { m.posa('vol'); m.forca(f === 'fi' ? 1 : 0.35 + 0.65 * clamp((this.vol.guarda.pos.y - N - 15) / 85, 0, 1)); return m.tensio(0, 0); }
    m.posa('vall'); if (f === 'fi') { if (m.descans[0] > 6) { m.descans = [6, 0]; m.aviat(1); } return m.tensio(0, 0); }      // (els crèdits: el tema de la vall, sense silencis llargs)
    if (f === 'porta' && this.alFocus > 0) m.tensio(0.4, 0.4, 0.5, 0.3); else if (f === 'porta' && this.vol.seguent >= B.vora && this.vol.seguent <= B.placa) m.tensio(0.16, 0.06); else m.tensio(0, 0);
  }
  /** Cada fotograma, després de moure la guarda. */
  pas(dt: number): void {
    this.t += dt; const G = this.vol.guarda; this.pasCongost(dt);
    if (this.fase === 'va' && this.vol.seguent >= B.vall && !this.vist.has('vall')) { this.vist.add('vall'); if (this.desa) desaVol('vall'); }
    if (this.fase === 'va' && this.vol.seguent >= B.vall && !this.vist.has('beure') && this.veus.totCallat) { this.vist.add('beure'); void this.veus.diu('vo-a1', 'vo-a2'); }      // (2128) que han de parar a la boia, i per què
    if (this.fase === 'porta' && this.vol.seguent > B.placa && !this.vist.has('placa')) { this.vist.add('placa'); this.placaDiu = true; void this.veus.diu('vo-k-nau', 'vo-p1').then(() => { this.placaDiu = false; }); }
    // (1791) qui va passar en vermell: la Guarda 2 ja surt mentre encara porten la barca, i no quan l'han deixada
    if (this.fase === 'porta' && this.infraccions && !this.aviat && this.vist.has('placa') && this.vol.seguent === B.escola && !this.placaDiu && !this.veus.parlant) { this.aviat = true; this.cerca.mode = 'ronda'; this.so.to(520, 390, 0.5, 0.2); this.dit = this.g.p3!.avis('vo-h1s').then(() => (this.fase === 'porta' ? this.veus.diu('vo-h2b', 'vo-h2c') : undefined)); }
    // el focus va i ve sobre el mig del llac: per la vora no hi arriba mai, i recte sempre l’enxampa un cop o dos (48 fases calculades); si la troba amb la barca, la guarda s’atura fins que passa.
    // El primer cop, només s'atura (i la Vet avisa); des del segon, la Kessel la fa tornar 40 m enrere, cap a la boia: anar pel mig ja no surt a compte (1524)
    const veu = this.g.p3!.escombraVol(dt, this.fase === 'porta' ? this.barcaP : null) && (this.vol.seguent === B.vora || this.vol.seguent === B.placa) && this.t > this.lliureT && Math.hypot(this.barcaP.x - POBLE.x, this.barcaP.z - POBLE.z) > 110;      // (entre les teulades ja no l'enxampa)
    if (veu && !this.alFocus) this.so.to(880, 660, 0.3, 0.2); this.alFocus = veu ? this.alFocus + dt : 0;
    if (this.alFocus > 0.8 && this.fase === 'porta' && !this.enrere) {
      this.alFocus = 0; this.enxampades++; const primer = this.enxampades === 1, p = G.pos.clone(); G.fixa = p; this.lliureT = this.t + (primer ? 10 : 18);
      const linies: Linia[] = primer ? ['vo-f1', 'vo-f2', 'vo-f4'] : ['vo-f3']; void this.g.p3!.avis(...linies);
      void espera(primer ? 3 : 2).then(async () => {
        if (this.fase !== 'porta' || G.fixa !== p) return;
        if (primer) { G.fixa = null; return; }
        // (1568) des del segon cop: torna a la balisa de la riba, i la pista diu per on (sense haver de prémer Q)
        if (this.vol.seguent === B.placa) this.vol.salta(B.vora); this.pistaFi = this.t + 9;
        // enrere: la guarda hi va sola, a poc a poc (la barca balla), i després torna a ser de la Vet
        const d = V(BOIA.x - p.x, 0, BOIA.z - p.z), l = d.length(), cap = p.clone().addScaledVector(d.divideScalar(Math.max(l, 1e-3)), Math.min(ENRERE, Math.max(0, l - 15)));
        this.enrere = true; G.fixa = cap; G.lenta = 0.35; await espera(6.5); this.enrere = false; G.lenta = 1.6;
        if (this.fase === 'porta' && G.fixa === cap) { G.fixa = null; void this.veus.comenta('vo-f5'); }
      });
    }
    this.pasCerca(dt); this.pintaBarca(dt);
    // el final: amunt, i la càmera es queda a baix
    if (this.vol.acabada && this.fase === 'raig') { this.fase = 'fi'; this.fiT = 0; for (const id of ['vol', 'volMarca', 'volAvis', 'accio']) document.getElementById(id)?.classList.remove('hi'); G.fixa = G.pos.clone().setY(G.pos.y + 420); G.lenta = 0.35; void this.veus.diu('vo-r2'); }
    if (this.fiT >= 0 && this.epileg) {
      // l'epíleg: el pla, i al cap d'uns segons els crèdits per sobre; quan «Gràcies per jugar» és al mig, encara una estona, i «Fi»
      this.fiT += dt; if (!this.apagant) { this.apagant = true; void this.apagaRaig(); } if (this.apagat && !this.credits.comencat) this.credits.comenca(); this.credits.pas();
      if (this.credits.acabat) { this.fiCredits ??= this.fiT; if (this.fiT > this.fiCredits + 5) this.g.negre = true; if (this.fiT > this.fiCredits + 6.5) { this.fiT = -Infinity; this.credits.treu(); this.mostraFi(); } }
    } else if (this.fiT >= 0) { this.fiT += dt; if (this.fiT > 7) this.g.negre = true; if (this.fiT > 8.5) { this.fiT = -Infinity; this.mostraFi(); } }
    const e = document.getElementById('pista')!; const hi = this.t < this.pistaFi && this.fase !== 'fi'; if (hi) e.textContent = T.pistes[this.pista]; e.classList.toggle('hi', hi);
  }

  private pintaBarca(dt: number) {
    const G = this.vol.guarda, M = THREE.MathUtils, penjada = this.fase === 'porta' || this.fase === 'deixa' && !!this.mou;
    // un pèndol: l'estira cap avall el pes, i enrere, l'acceleració de la guarda
    const ac = G.vel.clone().sub(this.abans).divideScalar(Math.max(dt, 1e-3)).setY(0).clampLength(0, 9); this.abans.copy(G.vel);
    if (this.fase === 'porta') { this.ov.addScaledVector(this.o, -2.2 * dt).addScaledVector(ac, -0.8 * dt).multiplyScalar(Math.exp(-dt * 0.55)); this.o.addScaledVector(this.ov, dt).clampLength(0, 2.6); }
    const sota = G.pos.clone().add(this.o).setY(G.pos.y - PENJA + this.o.lengthSq() * 0.1);
    let recta = 1;          // quant penja recta sota la guarda (mentre s'aixeca, encara no)
    // amarrada a la boia: sura (i mentre la mànega hi arriba, també)
    if (this.fase === 'va' || this.fase === 'beu' || this.fase === 'agafa' || this.fase === 'porta' && this.mou && this.mou.t < 0) {
      this.barca.pas(dt, null, 0); if (this.mou) { this.mou.t += dt / 3.4; this.mou.de.copy(this.barca.pos); }
    } else {
      if (this.mou) {
        const agafa = this.fase !== 'deixa'; this.mou.t = Math.min(1, this.mou.t + dt / (agafa ? 3.4 : 2.6)); const k = M.smootherstep(this.mou.t, 0, 1), cap = agafa ? sota : LLIT, r = agafa ? G.rumb : GIR_LLIT;
        this.barcaP.copy(this.mou.de).lerp(cap, k); this.barcaR = this.mou.r0 + Math.atan2(Math.sin(r - this.mou.r0), Math.cos(r - this.mou.r0)) * k;
        // agafant-la: primer surt de l'aigua recta amunt, i després, per sobre de la boia, va a sota de la guarda
        if (agafa) { const lloc = M.smootherstep(this.mou.t, 0.3, 1), y = M.smootherstep(this.mou.t, 0, 0.6); this.barcaP.set(M.lerp(this.mou.de.x, cap.x, lloc), M.lerp(this.mou.de.y, Math.max(cap.y, this.mou.de.y), y) + Math.sin(Math.PI * k) * 2, M.lerp(this.mou.de.z, cap.z, lloc)); recta = lloc; }
        if (this.mou.t >= 1) this.mou = null;
      } else if (this.fase === 'porta') { this.barcaP.copy(sota); this.barcaR += Math.atan2(Math.sin(G.rumb - this.barcaR), Math.cos(G.rumb - this.barcaR)) * (1 - Math.exp(-dt * 1.2)); }
      this.barca.posa('cavallets', this.barcaP, this.barcaR);
      if (this.fase === 'porta') { const u = Y.clone().lerp(G.pos.clone().sub(this.barcaP).normalize(), recta * recta).normalize(); this.barca.grup.quaternion.setFromUnitVectors(Y, u).multiply(new THREE.Quaternion().setFromAxisAngle(Y, this.barcaR)); }
    }
    // la mànega: a la boia, a la barca, o recollida; quan canvia, el cap hi va des d'on era
    const on = penjada ? 'barca' : this.fase === 'beu' || this.fase === 'agafa' ? 'boia' : null, panxa = G.pos.clone().setY(G.pos.y - 2.5);
    if (on !== this.lligada) { this.capDe.copy(this.lligada ? this.cap : panxa).sub(G.pos); this.lligada = on; this.canvi = 0; }
    this.canvi = Math.min(1, this.canvi + dt / 1.1); const u = M.smootherstep(this.canvi, 0, 1); this.corda = THREE.MathUtils.clamp(this.corda + (on === 'barca' && u > 0.6 ? dt : -dt) / 0.5, 0, 1); if (!this.corda) for (const c of this.cordes) c.visible = false; if (!on && this.canvi >= 1) { this.manega.amaga(); return; }
    this.barca.grup.updateMatrixWorld(true); const cap = on === 'barca' ? Volta.GANXO.clone().applyMatrix4(this.barca.grup.matrixWorld) : on === 'boia' ? ACOBLA : panxa;
    // (surt del costat de la boia quan beu, i de la panxa quan porta la barca)
    const deBoia = on === 'boia' ? 1 : on === 'barca' ? 1 - u : 0, a = panxa.lerp(surtManega(G.pos), deBoia); this.cap.copy(this.capDe).add(G.pos).lerp(cap, u);
    // (les cordes baixen de l'acoblament fins a la borda, i en deixar la barca s'hi recullen: ni surten ni desapareixen de cop)
    if (this.corda) this.cordes.forEach((c, i) => { const q = this.cap.clone().lerp(Volta.NUSOS[i].clone().applyMatrix4(this.barca.grup.matrixWorld), THREE.MathUtils.smoothstep(this.corda, 0, 1)), d = this.cap.clone().sub(q); c.visible = d.length() > 0.02; c.position.copy(q).addScaledVector(d, 0.5); c.scale.y = d.length(); c.quaternion.setFromUnitVectors(Y, d.normalize()); });
    const l = a.distanceTo(this.cap), ta = DOC_DIR.clone().multiplyScalar(-0.9 * deBoia).setY(-0.5 - 0.3 * l * (1 - deBoia)), arriba = on === 'barca' ? V(0, 1, 0).applyQuaternion(this.barca.grup.quaternion).multiplyScalar(0.3 * l * u + 0.3) : V(0, 1.1 * u + 0.1, 0);
    this.manega.posa(dt, a, ta, this.cap, arriba, on === 'barca' && !this.mou ? 0.5 : 1);
  }

  /** El final del vol: sense cartell (2026-12-24), es desa el temps i es passa sol a l'epíleg. I després dels crèdits de l'epíleg, «Fi» i la taula de
   *  temps de tot el joc (part.ts, taulaTemps). */
  private mostraFi() {
    alliberaRatoli(); const e = document.getElementById('fi')!;
    if (this.epileg) { e.innerHTML = `<h1>${T.vol.fiEpileg}</h1>${taulaTemps()}<button onclick="location.reload()">${T.ui.torna}</button>`; e.classList.add('hi'); return; }
    if (this.desa) { desaTemps('vol', { vol: this.t }); desaVol(''); posaZona('epileg'); passaA('epileg', location.pathname); } else passaA('epileg', location.pathname + '?inici=epileg');
  }

}
