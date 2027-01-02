/**
 * El que passa: què es pot tocar, en quin estat és cada cosa i les converses amb la Vet. El guió és a _esbossos/lluna-grisa/guio.md; aquí hi ha
 * els actes 1 i 2. El raig aboca aigua robada al llac i ningú no ha de saber que l'Iri hi és: la Kessel només parla per al seu personal. El llac no
 * baixa fins a l'acte 3, quan ella obre el desguàs (desguas.ts) i entra a la presa per la porta de sota (presa/main.ts).
 *
 * La casa és una decisió, no un trencaclosques (pla-llarg.md, «Gir: menys trencaclosques, més decisions»): la vàlvula bona és a la bomba de la
 * cuina, l'última aigua de Lessa (la gota de la plaça s'atura), i per treure-la n'hi ha prou de tancar la clau de pas (a l'armari, seguint el tub
 * blau) i afluixar-la. La del ganxo és seca: la Vet avisa que la Llavor hi anirà coixa, però es pot muntar, i a l'acte 4 la nau tus (`coixa`).
 */
import * as THREE from 'three/webgpu';
import type { Atmosfera } from '../atmosfera';
import type { Bruna } from '../bruna';
import { ESCALA } from './escala';
import type { Racons } from './racons';
import { MALETA, MESURADOR, RECOLLIDA, CASA, NAU, POBLE, PRESA } from './mides';
import { GIR_PRESA, aPresa } from './zones';
import { DALT, ESCALA_AIGUA, MITGES, TOCA_DESGUAS, VEURE_PLACA, type Desguas } from './desguas';
import type { Buidatge } from './buidatge';
import { DARRERE_PILA } from './buidatge';
import { RIUADA, costatLlac } from './riuada';
import { CAMINS } from './cami';
/** On el camí arriba a la presa: per baixar-ne a l'acte 4 (cami.ts, el final de TRONC). */
/** El camí del poble a dalt de la presa, d'una tirada; els metres fins a cada punt; i on hi ha el turó. */
const RUTA = [...CAMINS[0], ...CAMINS[2].slice(1)], METRES = RUTA.reduce<number[]>((o, [x, z], i) => (o.push(i ? o[i - 1] + Math.hypot(x - RUTA[i - 1][0], z - RUTA[i - 1][1]) : 0), o), []), FI_TURO = CAMINS[0].length - 1;
/** (1818) D'on es mira la presa des de la nau: un lloc fix, de cara a la presa. Dels ulls de l'Iri, si era darrere de la Llavor, la nau ho tapava tot. */
const VEURE_PRESA = new THREE.Vector3(NAU.x + 5, 46, NAU.z - 16.4);
/** Les accions que surten encara que l'Iri les tingui a l'esquena: l'escotilla de la guarda, que s'obre mentre l'Iri mira la vàlvula (1605), i la corda,
 *  que en estirar-la l'Iri queda de cara a la barca i d'esquena a la xemeneia (1606). */
const ESQUENA = new Set(['n-entra', 'n-estira']);
import { aEscola as aEsc } from './escola';
import { TOCA, type Antena } from './antena';
import { fita } from './fites';
import type { Bici } from './bici';
import type { Moto } from './moto';
import { Persecucio, dePresa, rutaCaseta } from './persecucio';
import { BANCS } from './persecucio-regles';
import type { Barca } from './barca';
import { ES, GIR_ESCOLA, type Escola } from './escola';
import type { Lloc, Zona } from './lloc';
/** (1995) La finestra del mig de l'aula (models/escola.py, FIN): la de les caixes grises queda mig metre desplaçada. */
const FINESTRA_AULA = aEsc(2.6, 1.72, 4.02);
import type { So } from './so';
import { T, type Linia, type Tria, type Veus } from './veus';
import { VERSIO_PARTIDA, decideix, type Partida } from './desa';
import { MA, familia } from './sons-accions';
import RAPIER from '@dimforge/rapier3d-compat';
import { Negada } from './negada';
import { Mans } from './palanca';
import type { Estela } from './estela';
import { MUNTANYES, Passada, RIBA } from './passada';
import { Salt } from './salt';
import { Onada } from './onada';
import { Corda } from './corda';
import { targeta } from './targeta';
import { statsTram } from './estadistiques';
import { despres, tempsJoc } from './temps';

export interface Accio { id: string; nom: keyof typeof T.accions; on: THREE.Vector3; abast: number; zona: Zona; si: () => boolean; fes: () => void; caixa: Caixa; /** Des d'on es fa: primer hi camina (si són uns quants punts, un darrere l'altre). */ lloc?: () => THREE.Vector3 | THREE.Vector3[] | null; /** On va la mà, si no és a `on` (que és on s'ha de ser per fer-la). */ ma?: THREE.Vector3 | (() => THREE.Vector3); /** El gest ja el fa ella (la manovella de l'antena): de seguida. */ ja?: boolean }
/** (1798) Quants segons quieta, a la nau, perquè truqui la Vet: si té alguna cosa per dir-li, i si encara no ha tocat res. */
const QUIETA = 12, QUIETA_RES = 30;
/** El que s'ha de tornar vermell quan es demana una pista: centre, mitges mides i gir. */
export interface Caixa { c: THREE.Vector3; m: [number, number, number]; gir: number; /** El que es pinta de vermell és tot aquest objecte, i no la caixa. */ obj?: THREE.Object3D; /** No es pinta res. */ cega?: boolean }
/** On s'ha d'anar ara i què en pensa l'Iri. Sense `on`, no cal anar enlloc. */
/** `m`: els metres que falten de debò, si `on` només és el tros de camí següent (1926). */
export interface Pista { text: keyof typeof T.pistes; on: THREE.Vector3 | null; tub?: boolean; m?: number }
export type Tram = keyof typeof T.ui.trams;
/** `sense`: l'aire amb què a la cuina ja no hi sura gens de pols (cuina.ts); de moment només s'hi arriba amb ?dbg i la tecla [. */
export const AIRE = { inici: 0.85, sense: 0.4 };
/** Quant es veu el raig: sempre en baixa una mica, i quan descarrega, de ple. */
const RAIG = { sempre: 0.35, ple: 0.95 };
const espera = (s: number) => new Promise<void>((r) => despres(r, s * 1000));
/** El mig de la presa, al món. */
const PRESA_C = aPresa(0, 0, 0);
/** Per començar amb el llac a mig baixar (?inici=buida). */
/** A quants metres del mig de l'escola queda el de la Llavor quan toca la paret amb el motor. */
const ARRAN = 6.85;
/** La teulada de l'escola, on acaba l'Iri: el carener i cap on mira (a la plaça). */
const TEULADA = () => aEsc(0, 4.12, 0);      // (escola.py: H = 4,1, i el terrat a sobre)
/** La porta de la presa, de cara i centrada, des del llac: mentre surt de l'aigua, i quan ja és tota fora, amb l'escala. */
const PLA_PORTA = { surt: { pos: aPresa(5.5, 13.6, 21), a: aPresa(5.5, 13.7, 4), fov: 42 }, fora: { pos: aPresa(5.5, 10.6, 25), a: aPresa(5.5, 8.7, 4), fov: 42 } };
/** Quant ha baixat el llac (0–1) quan s'acaba el pla de la porta que surt. */
const SURT_PORTA = 0.55;
const D0 = (d: Desguas) => { d.omple = true; d.igual = 1; d.obre(); d.baixat = 0.02; };

/**
 * El guió del camí: el que se sent als trajectes llargs un cop la Vet el sent per l'antena. Les converses amb ella (1793) i els avisos dels altaveus van a la
 * mateixa llista, d'un en un, per ordre, amb silenci entremig (`pelViatge`). `si`: només quan el que diu és cert.
 */
const VIES: Record<string, { l: (v: Set<string>) => Linia[]; kessel?: true; si?: (g: { bici: boolean; llacPle: boolean; veuLlac: boolean }) => boolean }> = {
  'via1': { l: () => ['v-via1', 'i-via1', 'v-via2', 'i-via2', 'v-via3', 'i-via3'] },
  'via2': { l: (v) => ['i-via4', v.has('tauler') || v.has('rebut') ? 'v-via4' : 'v-via40', 'i-via5', 'v-via5', 'i-via6', 'v-via6'] },
  'via-bici': { l: () => ['vc-bici1', 'vc-bici2', 'vc-bici3', 'vc-bici4'], si: (g) => g.bici },
  'via-llac': { l: () => ['vc-llac1', 'vc-llac2', 'vc-llac3'], si: (g) => g.llacPle && g.veuLlac },
  'via-paper': { l: () => ['vc-paper1', 'vc-paper2', 'vc-paper3', 'vc-paper4'] },
  'via-menjar': { l: () => ['vc-menjar1', 'vc-menjar2', 'vc-menjar3', 'vc-menjar4'] },
  'via-veus': { l: () => ['vc-veus1', 'vc-veus2', 'vc-veus3', 'vc-veus4', 'vc-veus5'] },
  'via-nau': { l: () => ['vc-nau1', 'vc-nau2', 'vc-nau3', 'vc-nau4', 'vc-nau5'] },
  'via-preu': { l: () => ['vc-preu1', 'vc-preu2', 'vc-preu3', 'vc-preu4'] },
  'via-kessel': { l: () => ['vc-kessel1', 'vc-kessel2', 'vc-kessel3', 'vc-kessel4'] },
  'via-por': { l: () => ['vc-por1', 'vc-por2', 'vc-por3', 'vc-por4', 'vc-por5'] },
  'via-canco': { l: () => ['vc-canco1', 'vc-canco2', 'vc-canco3', 'vc-canco4'] },
  'k-ningu': { l: () => ['k-ningu'], kessel: true }, 'k-escas': { l: () => ['k-escas'], kessel: true }, 'k-nivell': { l: () => ['k-nivell'], kessel: true },
};
/** L'ordre: de l'antena fins que tapa el dipòsit, només la Vet; després (cap al desguàs i cap a la barca), cada avís de la Kessel porta al darrere una conversa que hi lliga. */
const CAMI_GOMA = ['via1', 'via-bici', 'via-llac', 'via-paper', 'via-menjar', 'via-veus', 'via-nau'];
const CAMI_DESGUAS = ['k-ningu', 'via2', 'via-menjar', 'k-escas', 'via-preu', 'via-veus', 'k-nivell', 'via-kessel', 'via1', 'via-bici', 'via-paper', 'via-nau', 'via-por', 'via-llac', 'via-canco'];
/** El silenci entre una cosa i l'altra (s): en bici, menys, que el camí s'acaba abans. */
const SILENCI = { peu: 25, bici: 12 };
/** Les fites del camí: el que hi diu l'Iri i, a l'acte 3, els altaveus. */
const FITES = ([['rec', 'i-rec'], ['mollo', 'i-mollo'], ['tanca', 'i-fita-tanca']] as const).map(([f, l]) => ({ id: 'fita-' + f, on: fita(f), l }));

/** (1870) Cada quant passa una ronda, més o menys (s); ?ronda=20, per provar-ho. */
const CADA = Number(new URLSearchParams(location.search).get('ronda')) || 300;

export class Guio {
  readonly accions: Accio[] = [];
  readonly sobre = new Set<keyof typeof T.coses>();
  readonly vist = new Set<string>();
  /** Si la Vet sent i es fa sentir. */
  radio = false;
  motor = 0;
  pressio = 1; pas = true; aixeta = false; private tos = 0;
  /** Si les decisions es marquen per a les parts següents (desa.ts, `decideix`): no a les proves (?inici, ?bot). */
  private readonly desa = (() => { const q = new URLSearchParams(location.search); return !q.get('inici') && !q.has('bot'); })();
  trams: Partial<Record<Tram, number>> = {};
  acabat = false;
  /** Quan és cert, la càmera mira la presa (el final). */
  finalT = -1; /** (2076) Quan la càmera deixa el raig i va cap a la presa (s, del `finalT`): quan ja no en parlen. */ finalBaixa = 9;
  /** Una altra càmera, mentre passa una cosa lluny: d'on i cap on mira. */
  vista: { pos: THREE.Vector3; a: THREE.Vector3; /** l'exposició: el darrere de la presa és a l'ombra */ llum?: number; /** l'obertura (per defecte, 50): petita per mirar lluny */ fov?: number; /** a cada fotograma, abans de mirar-hi: el que es mou s'ha de seguir aquí i no amb `espera`, que no va al pas dels fotogrames i fa tremolar la imatge */ cada?: () => void } | null = null;
  /** S'ha acabat la vall: la història continua dins de la presa. */
  aDins = false;
  /** La pantalla, en negre (entre el final d'un acte i el següent). */
  negre = false;
  /** El dipòsit perd (acte 2). */
  fuita = false;
  private fase: 'nau' | 'conversa' | 'treu' | 'poble' | 'tornada' | 'munta' | 'engega' | 'final' | 'acte2' | 'antena' | 'connecta' | 'goma' | 'fiActe2' | 'acte3' | 'porta' | 'acte4' | 'salt' | 'negada' = 'nau';
  private t = 0; private tTram = 0; private gotaT = 0; private gotaY = 0; private xop = 0; private reobre = 0; private provaSegona = false;
  private caixaBici!: Caixa;
  /** La de «La Puntual»: gira amb ella i comença per sobre de l'aigua, que si no el vermell també la pintava (1712). */
  private caixaBarca: Caixa = { c: new THREE.Vector3(), m: [0.8, 0.36, 2.15], gir: 0 };
  private converses = 0;
  /** (1798) A la nau la Vet no interromp: truca quan ja s'ha mirat tot, o quan fa una estona que no es toca res. `quieta`: segons sense moure's, tocar res ni
   *  moure la càmera (main.ts, activitat); `callada`: segons sense que parli ningú; `prou`: li ha dit «No ho sé», i ara només torna si s'està quieta. */
  private quieta = 0; private callada = 0; private prou = false;
  activitat(): void { this.quieta = 0; }
  /** La part 3 (negada.ts), si és la que es juga. */
  p3: Negada | null = null;
  /** Una càmera fixa que deixa caminar (la cambra de bombes de la part 3): d'on i cap on mira. */
  camFixa: { pos: THREE.Vector3; a: THREE.Vector3 } | null = null;
  /** No camina: té les mans en una cosa, o és a punt de canviar de lloc o de pla. */
  parada = false;
  /** Quanta llum hi ha (la nit de la part 3): multiplica l'exposició. */
  foscor = 1;
  /** L'escena i la física, per a la part 3: les posa main.ts. */
  escena: THREE.Scene | null = null; mon: RAPIER.World | null = null;
  /** La moto de la guàrdia (1844): la posa main.ts, i a l'acte 4 surt aparcada a la caseta. */
  moto: Moto | null = null;

  constructor(private l: Lloc, private veus: Veus, private so: So, private atm: Atmosfera, private bruna: Bruna, private ant: Antena, private bici: Bici, private barca: Barca, private esc: Escola, private rac: Racons, private des: Desguas, private bt: Buidatge, inici: string | null, partida: Partida | null = null) {
    this.feAccions();
    this.pintaSobre();
    if (partida) this.restaura(partida);
    else if (inici && ['poble', 'casa', 'cuina', 'entrada', 'escola', 'hort', 'presa', 'moll', 'congost', 'final', 'bici', 'vol'].includes(inici)) { this.fase = 'poble'; this.sobre.add('vella'); this.pintaSobre(); }
    else if (inici === 'tornada') { this.fase = 'poble'; this.sobre.add('vella'); this.agafaBona(true); }
    else if (inici === 'acte2') { this.alActe2(); void this.acte2(); }
    else if (inici === 'antena') { this.alActe2(); this.fase = 'antena'; }
    else if (inici === 'goma') { this.alActe2(); this.vist.add('connectada'); this.radio = true; this.fase = 'goma'; }
    else if (inici === 'acte4') { this.alActe2(); this.fuita = false; this.esc.goma = false; Object.assign(this.ant, { entra: true, purga: false, pressio: 1, corrent: true }); des.salta(); for (const v of ['ombra', 'des-fet']) this.vist.add(v); void this.acte4(); }
    // al costat de la nau, amb el vestit posat i l'aigua a dalt de tot: s'engega (E) i comença el salt de la Llavor (salt.ts)
    else if (inici === 'salt') { this.alActe2(); this.fuita = false; this.esc.goma = false; Object.assign(this.ant, { entra: true, purga: false, pressio: 1, corrent: true }); des.salta(); des.tanca(); for (const v of ['ombra', 'des-fet', 'a4-casc', 'pe-inici']) this.vist.add(v); this.fase = 'acte4'; this.nivell4 = RIUADA.fi; this.passatPoble = true; this.radio = true; this.l.raigForca.value = RAIG.ple; }
    else if (inici === 'desguas' || inici === 'porta' || inici === 'buida') { this.alActe2(); this.fuita = false; this.radio = true; this.fase = 'acte3'; this.esc.goma = false; Object.assign(this.ant, { entra: true, purga: false, pressio: 1, corrent: true }); if (inici === 'porta') { des.salta(); this.fase = 'porta'; for (const v of ['ombra', 'des-fet']) this.vist.add(v); } if (inici === 'buida') { D0(des); this.fase = 'porta'; } }
    else if (inici?.startsWith('negada')) { this.alActe2(); this.fuita = false; this.esc.goma = false; this.comencaP3(inici); }
    else void this.obertura();
    ant.assenta(); des.assenta();
    if (partida && (partida.fase === 'negada' || partida.fase === 'negada-inici')) { this.fuita = false; this.comencaP3(null, partida.fase === 'negada' ? partida.p3 : undefined); }
    if (inici || partida) this.l.nau.vestit.visible = true;
    if (this.vist.has('a4-casc') || this.fase === 'negada') { this.l.nau.casc.visible = false; this.l.nau.vestit.visible = false; void espera(0).then(() => this.vestit?.(true)); }      // (a l'acte 4 se l'ha endut i el porta posat: 1536)
  }
  /** (1788) La guarda que passa pel poble (passada.ts), quan l'Iri surt de la casa amb la vàlvula, i la que creua el llac a l'acte 2 (1814); i les rondes, fins que entra a la presa (1870). Es carrega abans de començar: a mig joc, estrebada. */
  private passada: Passada | null = null;
  async preparaPassada(): Promise<void> {
    if (!(this.acte === 'a1' || this.acte === 'a2' || this.acte === 'a3') || !this.escena || !this.mon) return;
    const P = new Passada(this.escena, this.mon); P.alcada = (x, z) => this.superficie(x, z); await P.carrega(); this.passada = P;
  }
  /** La persecució de l'acte 4. Aquí, quan comença i s'acaba i el que es diu; la resta, a persecucio.ts. */
  persec: Persecucio | null = null; private saltaOn = new THREE.Vector3();
  async preparaPersecucio(): Promise<void> {
    if (this.acte !== 'a4' || this.vist.has('pe-fet') || !this.escena || !this.mon) return; const P = new Persecucio(this.escena, this.mon, this.so); await P.carrega(); this.persec = P;
  }
  private pasPersecucio(dt: number, b: THREE.Vector3): void {
    const P = this.persec, m = this.moto, v = this.vist; if (P && this.fase === 'salt') { if (P.perill) P.r.marxa(); P.pas(dt, b, m, this.atm.aigua.value as number); }      // (1896: si no, durant el salt es quedava clavada al cel)
    if (!P || this.fase !== 'acte4') return; const un = (k: string, ...l: Linia[]) => { if (!v.has(k)) { v.add(k); void this.veus.diu(...l); } };
    if (!v.has('pe-inici')) {
      const lluny = Math.hypot(b.x - aPresa(-25.6, 0, 1.2).x, b.z - aPresa(-25.6, 0, 1.2).z), enMoto = !!m?.muntada; if (this.vista || this.negre || !(enMoto || lluny > 35)) return;
      v.add('pe-inici'); void this.avis(enMoto ? 'k-pe-moto' : 'k-pe-peu'); void espera(enMoto ? 1.6 : 3).then(() => P.comenca()); return;
    }
    if (v.has('pe-fet')) { P.pas(dt, b, m, this.atm.aigua.value as number); return; }
    const fet = P.pas(dt, b, m, this.atm.aigua.value as number), acaba = () => { v.add('pe-fet'); };
    if (fet === 'veu' || fet === 'retroba' && !v.has('pe-gira')) { if (m?.muntada) un('pe-gira', 'i-pe-gira', 'v-pe-gira'); else un('pe-gira', 'i-pe-gira0', 'v-pe-peu'); }
    else if (fet === 'perd') { const l = v.has('pe-perd') ? 'i-pe-perd2' as const : 'i-pe-perd' as const; if (!v.has(l)) { v.add(l); v.add('pe-perd'); void this.veus.comenta(l); } }
    else if (fet === 'retroba') un('pe-retroba', 'i-pe-retroba');
    else if (fet === 'confirma' && m) { m.crida = rutaCaseta(m.pos); this.so.to(300, 90, 0.7, 0.3); this.veus.talla(); void this.veus.diu('g-pe-conf', 'k-pe-crida', 'i-pe-crida', 'v-pe-crida'); }
    else if (fet === 'vista') this.enxampada();
    else if (fet === 'plega') { acaba(); void (async () => { await this.avis(v.has('pe-salta') ? 'k-pe-plega2' : 'k-pe-plega'); void this.veus.comenta('i-pe-plega'); })(); }
    if (P.r.estat === 'escorta' && m) {
      // no n'ha saltat i l'ha dut fins a la caseta: la guarda la veu baixar, i la moto es queda allà (sense moto, seria massa lluny de tot)
      const c = aPresa(-25.6, 0, 1.2);
      if (!m.muntada && !v.has('pe-salta') && Math.hypot(m.pos.x - c.x, m.pos.z - c.z) < 30) { P.r.marxa(); this.enxampada(); return; }
      // n'ha saltat: la moto continua sola, i el llum se'n va amb ella una estona
      if (!m.muntada && !v.has('pe-salta')) { v.add('pe-salta'); this.saltaOn.copy(b); P.r.t = 0; m.torna(aPresa(-25.6, 0, 1.2)); this.veus.talla(); void this.veus.comenta('i-pe-salta', 'v-pe-salta'); }
      if (v.has('pe-salta') && (P.r.escortat || !m.hiEs)) { P.r.busca(this.saltaOn); this.veus.talla(); void this.veus.diu('g-pe-cap'); }
    }
    // passat el poble, falda amunt, ja no la segueix: ve la descàrrega
    if (this.passatPoble && P.perill && P.r.estat !== 'escorta') { P.r.marxa(); acaba(); void this.avis(v.has('pe-salta') ? 'k-pe-plega2' : 'k-pe-plega'); }
  }
  /** La guarda ha vist que hi ha algú: l'aigua puja més de pressa, i a la part 3 la busquen més. */
  private enxampada(): void { this.vist.add('pe-fet'); this.veus.talla(); this.pressaAigua = 2.2; if (this.desa) decideix('vista'); void (async () => { await this.avis('k-pe-vista'); await this.veus.diu('v-pe-vista', 'i-pe-vista'); })(); }
  /** Quantes vegades més de pressa puja l'aigua a l'acte 4, si han vist que hi ha algú. */
  private pressaAigua = 1;
  /** El motor, i quan ja l'ha passada (se n'hi veu l'esquena), el pla per sobre de l'espatlla de l'Iri. Després, que no es giri. */
  private async veuGuarda(P: Passada, primer = true): Promise<void> {
    this.presenta = true; await this.presentaGuarda(P, primer); this.presenta = false;
  }
  private presenta = false;
  private async presentaGuarda(P: Passada, primer: boolean): Promise<void> {
    await this.veus.diu(primer ? 'i-pas1' : 'i-ron1'); const g = P.grup.position; for (let k = 0; k < 400 && P.activa && !(P.passat && g.distanceTo(this.bruna.pos) > 26); k++) await espera(0.02);
    if (!P.activa || this.escenaAra) return; if (this.bruna.estat !== 'terra' || this.bruna.aDins) { void this.veus.diu('i-pas2'); return; }
    const b = this.bruna.pos, d = new THREE.Vector3(b.x - g.x, 0, b.z - g.z).normalize(), t0 = this.t, avall = () => g.clone().setY(g.y - g.distanceTo(b) * 0.2);      // (una mica per sota de la guarda, que l'Iri també surti al quadre)
    // (1818) a la porta hi ha parets a tocar: la primera posició des d'on es veuen totes dues (si cal, més enrere i més amunt)
    this.vista = this.despejat(b, [[3.2, 0.9, 1.5], [3.2, -0.9, 1.5], [4.5, 1.1, 3], [4.5, -1.1, 3], [6.5, 1.3, 4], [6.5, -1.3, 4], [2.2, 0.9, 1.6], [2.2, -0.9, 1.6], [1.4, 0.8, 1.7], [1.4, -0.8, 1.7]].map(([l, c, y]) => ({ pos: b.clone().addScaledVector(d, l).add(new THREE.Vector3(-d.z * c, y, d.x * c)), a: avall(), fov: 42 })), g.clone()); void this.veus.diu('i-pas2');
    const v = this.vista; v.cada = () => { this.bruna.rumb = Math.atan2(g.x - b.x, g.z - b.z); v.a.copy(avall()); }; while (this.t - t0 < 2.8 && this.vista) await espera(0.02); this.vista = null; this.camaA = g.clone();
  }
  /** L'alçada del terreny o de l'aigua: la posa main.ts. */
  superficie: (x: number, z: number) => number = () => NaN;
  /** (1870) En deixar la Llavor, la primera guarda del joc: un punt arran de les muntanyes, i un pla de prop amb l'objectiu llarg. No cal amagar-se'n. */
  private async veuMuntanyes(P: Passada): Promise<void> {
    P.travessa(MUNTANYES); const b = this.bruna.pos.clone(), g = P.grup.position, t0 = this.t, d = new THREE.Vector3(g.x - b.x, 0, g.z - b.z).normalize();
    const cap = async (s: number) => { const t = this.t, v = this.vista; if (v) v.cada = () => { this.bruna.rumb = Math.atan2(g.x - b.x, g.z - b.z); v.a.copy(g); }; while (this.t - t < s && this.vista) await espera(0.02); };
    this.vista = this.despejat(b, [[-4.6, 1.7, 0.85], [-4.6, -1.7, 0.85], [-6, 2, 1], [-6, -2, 1]].map(([l, c, y]) => ({ pos: b.clone().addScaledVector(d, l).add(new THREE.Vector3(-d.z * c, y, d.x * c)), a: g.clone(), fov: 38 }))); void this.veus.diu('i-munt1');      // (de baix: la guarda és amunt, i més alta la càmera deixava l'Iri fora del quadre)
    await cap(2.6); if (this.vista) { this.vista = { pos: b.clone().addScaledVector(d, 1.2).setY(b.y + 3), a: g.clone(), fov: 2.4 }; await cap(4.6); }
    this.vista = null; void this.veus.diu('i-munt2'); this.rondaT = Math.max(this.rondaT, t0 + CADA);
  }
  /** (1870) Quan toca la ronda següent (`t`), quanta estona fa que l'Iri és a fora sense que passi res, i si d'aquesta ja n'ha dit alguna cosa. */
  private rondaT = -1; private foraT = 0; private rondaDita = false;
  private pasRondes(dt: number, P: Passada, b: THREE.Vector3, zona: Zona): void {
    if (this.rondaT < 0) this.rondaT = this.t + CADA * (0.7 + Math.random() * 0.3);      // (i en tornar a carregar una partida)
    const lliure = zona === 'fora' && this.veus.totCallat && !this.veus.triant.length && !this.escenaAra && (this.bruna.estat === 'terra' && !this.bruna.anant || this.bici.muntada && !this.bici.enfilant) && !this.esc.dins(b) && !this.rac.dalt(b);
    this.foraT = lliure ? this.foraT + dt : 0; const F = this.fase;
    if (this.t < this.rondaT || this.foraT < 4 || !(F === 'poble' || F === 'antena' || F === 'goma' || F === 'acte3') || this.onNo.some(([x, z, r]) => Math.hypot(b.x - x, b.z - z) < r + 15)) return;
    if (P.ronda(b, this.bruna.rumb, this.onNo)) { this.rondaDita = false; this.properaRonda(); } else this.rondaT = this.t + 5;
  }
  private properaRonda(): void { this.rondaT = this.t + CADA * (0.85 + Math.random() * 0.35); }
  /** On no van les rondes: a la Llavor (la trobarien) i a la presa (allà ja hi ha l'ombra, i feina). */
  private readonly onNo: [number, number, number][] = [[NAU.x, NAU.z, 80], [PRESA.x, PRESA.z, 85]];
  private get escenaAra(): boolean { return !!this.vista || this.negre || this.ombra || !!this.intro || this.finalT >= 0 || this.barca.muntada || !!this.moto?.muntada; }
  /** La ronda: el que en diu l'Iri quan la sent venir (un cop cada frase; la primera guarda que veu de prop, amb el pla). */
  private sentRonda(P: Passada, b: THREE.Vector3): void {
    if (this.rondaDita || this.vista || P.grup.position.distanceTo(b) > 165) return; this.rondaDita = true;
    if (!this.vist.has('passada') && !this.vist.has('ron-1a') && this.bruna.estat === 'terra') { this.vist.add('ron-1a'); void this.veuGuarda(P); return; }
    if (!this.vist.has('passada') && !this.vist.has('ron-1a')) { this.vist.add('ron-1a'); void this.veus.comenta('i-pas1'); return; }      // (1872) en bici, el primer motor que sent no és «un altre cop»
    const l = (['i-ron1', 'i-ron2', 'i-ron3'] as const).find((x) => !this.vist.has(x)); if (l) { this.vist.add(l); void this.veus.comenta(l); }
  }
  /** Un avís ben visible (T.ui.avisos, #avis): se'n va lluny, i el que li falta és allà d'on ve. Hi pot anar igualment; el rètol surt en allunyar-se,
   *  un altre cop si continua, i es torna a armar quan hi torna. */
  avis_: keyof typeof T.ui.avisos | null = null; private avisFins = 0; private readonly avisN: Partial<Record<keyof typeof T.ui.avisos, number>> = {};
  private pasAvis(b: THREE.Vector3): void {
    const f = this.fase, dN = Math.hypot(b.x - NAU.x, b.z - NAU.z), dP = Math.hypot(b.x - POBLE.x, b.z - POBLE.z), n = this.avisN;
    if (dN < 25) n.nau = n.munta = 0; if (dP < 45) n.valvula = n.goma = 0;
    const nau = f === 'munta' || f === 'engega' ? 'munta' as const : this.aviat && f !== 'treu' ? 'nau' as const : null;
    const cas = nau ?? (f === 'poble' && !this.sobre.has('bona') && !this.sobre.has('seca') && n.valvula !== undefined ? 'valvula' as const : f === 'goma' && this.fuita && this.esc.goma && dN < 200 ? 'goma' as const : null);
    const nivell = !cas ? 0 : nau ? (dN > 150 ? 2 : dN > 60 ? 1 : 0) : dP > 75 ? 1 : 0;
    if (this.avis_ && (this.avis_ !== cas || !nivell || this.t > this.avisFins)) this.avis_ = null;
    if (!cas || nivell <= (n[cas] ?? 0) || this.intro || this.vista || this.negre || this.veus.triant.length) return;
    n[cas] = nivell; this.avis_ = cas; this.avisFins = this.t + 9; this.so.to(520, 390, 0.35, 0.12);
    if (nau && nivell === 1) this.avis_ = null;      // (2086) amb la veu n'hi ha prou: el rètol, només si continua
    if (nau && nivell === 1) void this.veus.comenta(!this.converses ? 'i-lluny' : nau === 'munta' ? 'v-lluny-munta' : 'v-lluny');      // la Vet, per l'altaveu de la nau; si encara no han parlat, l'Iri mateixa
  }
  /** (1872) Un recordatori que ara no seria cert, o que parlaria del que encara no ha vist: un altre en lloc seu, o cap (null). */
  recordatori(id: string): string | null {
    const v = this.vist, E = this.esc, sap = v.has('portaAula') || v.has('escola') || E.roda || E.oberta;
    if (!this.converses && this.fase === 'nau' && id.endsWith('-v')) return null;      // (la Vet encara no sap que hi és)
    if (id === 'rc-nbarca-on-i') return this.p3?.vist.has('frega') ? id : null;
    if (id === 'rc-valvula-on-i') return v.has('gota') && this.pas && !v.has('valvula') ? id : 'rc-valvula-on0-i';
    if (id === 'rc-antena-on-i') return this.bici.muntada ? 'rc-antena-on0-i' : id;
    if (id === 'rc-desguas-on-v') return v.has('desGruny') || v.has('desAviat') ? null : id;
    if (id === 'rc-porta-on-v') return this.barca.estat === 'cavallets' ? id : null;
    if (id === 'rc-fuig-on-v') return this.nivell4 > 15.05 ? 'rc-fuig-on2-v' : id;
    if (id === 'rc-escola-on-i') return sap ? id : null;
    if (id === 'rc-escola-on-v') return sap ? null : id;
    if (id === 'rc-a2-q-i') return this.fuita ? id : 'rc-a1-q-i';
    if (id === 'rc-torna-on-i') return !this.bici.muntada && Math.hypot(this.bici.pos.x - this.bruna.pos.x, this.bici.pos.z - this.bruna.pos.z) < 60 ? id : 'rc-torna-on0-i';
    return id;
  }
  /** (1870) Si n'hi ha una a prop, per a la música (main.ts). */
  get perill(): boolean { if (this.persec?.perill) return true; const P = this.passada; return !!P?.activa && !P.lluny && P.grup.position.distanceTo(this.bruna.pos) < 130; }
  private amagT = 0;
  /** Quan se n'ha anat l'última que ha passat de lluny. */
  private llunyT = -1;
  /** Si des d'on és es veu un bon tros del llac, a l'alçada on passa la guarda. */
  private veuRiba(b: THREE.Vector3): boolean {
    return RIBA.slice(2, 6).filter(([x, y, z]) => { const d = new THREE.Vector3(x - b.x, y - b.y - 1.6, z - b.z), n = d.length(); d.divideScalar(n); return !this.mon?.castRay(new RAPIER.Ray({ x: b.x, y: b.y + 1.6, z: b.z }, d), n, true, RAPIER.QueryFilterFlags.EXCLUDE_KINEMATIC); }).length >= 3;
  }
  private pasPassada(dt: number, b: THREE.Vector3, zona: Zona): void {
    const P = this.passada; if (!P) return;
    if (!P.activa) {
      if (this.bruna.ajupida) this.bruna.ajupida = false;
      if (this.acte !== 'a1' && this.acte !== 'a2' && this.acte !== 'a3') { P.allibera(); this.passada = null; return; }
      // (1870) la primera, molt lluny, quan ja ha deixat la nau enrere
      if (this.fase === 'poble' && !this.vist.has('pas-munt')) { const n = Math.hypot(b.x - NAU.x, b.z - NAU.z); if (n > 150 || this.sobre.has('bona') || this.sobre.has('seca')) this.vist.add('pas-munt'); else if (n > 45 && zona === 'fora' && this.callada > 1 && !this.escenaAra && this.bruna.estat === 'terra' && !this.bruna.anant) { this.vist.add('pas-munt'); void this.veuMuntanyes(P); return; } }
      // la segona: quan fa una bona estona que no se'n sent cap, una de sola que ressegueix la riba del llac. Ningú no en diu res: se la sent, passa i torna el silenci
      if (this.fase === 'poble' && this.vist.has('pas-munt') && !this.vist.has('pas-riba')) {
        if (this.llunyT < 0) this.llunyT = this.t; const fa = this.t - this.llunyT, valvula = this.sobre.has('bona') || this.sobre.has('seca'), casa = this.l.casa.portaCasa.mesh.position;
        if (valvula || this.vist.has('ron-1a')) this.vist.add('pas-riba');
        else if (fa > 60 && zona === 'fora' && this.callada > (fa > 150 ? 4 : 12) && !this.escenaAra && !this.veus.triant.length && Math.hypot(b.x - casa.x, b.z - casa.z) > 25 && (fa > 150 || this.veuRiba(b))) { this.vist.add('pas-riba'); P.travessa(RIBA, 24); this.properaRonda(); return; }
      }
      // (1814) a l'acte 2, pel camí de la presa: una altra, lluny, que creua el llac
      if ((this.fase === 'antena' || this.fase === 'goma') && !this.vist.has('passada2') && zona === 'fora' && this.veus.totCallat && !this.veus.triant.length && !this.vista && !this.negre && b.x > 90 && b.x < 250 && b.z > -75 && b.z < 20) {
        this.vist.add('passada2'); P.travessa(); this.properaRonda(); this.guardaDiu = true; void espera(7.5).then(async () => { while (this.veus.parlant && P.lluny) await espera(0.3); this.guardaDiu = false; if (P.lluny) void this.veus.comenta('i-pas-lluny'); });      /* (1848) si no, tallava el que deia d'una fita del camí; i si quan calla ja ha passat, no diu res */ return;
      }
      if (this.vist.has('passada')) { this.pasRondes(dt, P, b, zona); return; }
      const porta = this.l.casa.portaCasa.mesh.position;
      if (zona !== 'fora' || this.fase !== 'poble' || !(this.sobre.has('bona') || this.sobre.has('seca')) || this.veus.parlant || this.vista || this.negre || Math.hypot(b.x - porta.x, b.z - porta.z) > 14) { this.pasRondes(dt, P, b, zona); return; }
      this.properaRonda(); P.comenca(porta.clone().add(new THREE.Vector3(0.55, 0, 2.5))); if (this.vist.has('ron-1a')) this.vist.add('i-ron1'); void this.veuGuarda(P, !this.vist.has('ron-1a')); return;
    }
    if (P.deRonda) { P.lenta = !!this.vista; this.sentRonda(P, b); if (this.escenaAra && !this.vista || this.veus.triant.length) P.deixa(); }
    const { deRonda, lluny } = P, r = P.pas(dt, b.clone().setY(b.y + 1.6), zona === 'fora', this.atm.aigua.value as number);
    if (lluny && this.fase === 'poble' && zona !== 'fora' && (this.sobre.has('bona') || this.sobre.has('seca'))) P.acaba();      // (és a dins i ja té la vàlvula: en sortir ha de trobar la de la plaça)
    if (lluny && (r === 'fi' || !P.activa)) { this.bruna.atenta = null; this.llunyT = this.t; return; }
    if (P.lluny) {      // (se la mira passar, si la té al davant)
      const g = P.grup.position, a = Math.atan2(g.x - b.x, g.z - b.z) - this.bruna.rumb; this.bruna.atenta = Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) < 1.5 && g.distanceTo(b) < 330 ? g : null; return;
    }
    if (P.deRonda && !this.vista) { const g = P.grup.position, a = Math.atan2(g.x - b.x, g.z - b.z) - this.bruna.rumb; this.bruna.atenta = Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) < 1.5 && g.distanceTo(b) < 160 ? g : null; }
    // que es noti que està amagada: quieta, tapada i amb la guarda a prop, s'arrauleix, i ho diu un cop
    const q = this.bruna, aprop = P.grup.position.distanceTo(b) < 55, bona = r === 'res' && P.tapada && aprop && !this.vista && !q.anant && q.estat === 'terra' && Math.hypot(q.vel.x, q.vel.z) < 0.15;
    this.amagT = bona ? this.amagT + dt : 0; q.ajupida = this.amagT > 0.5 && zona === 'fora';
    if (this.amagT > 0.8 && !this.presenta && !this.vist.has('pas-tapada') && this.veus.totCallat) { this.vist.add('pas-tapada'); void this.veus.comenta('i-pas-tapada'); }
    if (r === 'fi') { this.bruna.atenta = null; if (!deRonda) { this.vist.add('passada'); void this.veus.comenta(this.vist.has('pas-tapada') ? 'i-pas-ok' : 'i-pas-ok2'); } }
  }
  /** La part 3: la vall negada (negada.ts). */
  private comencaP3(inici: string | null, foto?: Partida['p3']) {
    this.fase = 'negada'; this.radio = false; this.des.tanca(); this.p3 = new Negada(this, this.l, this.veus, this.so, this.atm, this.bruna, this.barca, this.bici); void this.p3.inicia(inici, foto);
  }
  /** (1536) Acte 4: s'endu el vestit plegat (no només el casc) i se'l posa, amb un fos; el porta a la part 3 i a l'hangar. */
  private async posaVestit() {
    this.vist.add('a4-casc'); this.negre = true; await espera(0.7);
    this.l.nau.casc.visible = false; this.l.nau.vestit.visible = false; this.vestit?.(true); this.so.cop(900, 0.15, 0.2);
    await espera(0.4); this.negre = false; void this.veus.comenta('i-a4-casc');
  }
  /** (2026-12-24) La targeta de l'acte que comença (targeta.ts), amb la pantalla ja en negre: quan no parla ningú. */
  private targeta(k: keyof typeof T.ui.actes): Promise<void> { const [t, s] = T.ui.actes[k]; return targeta(t, s, () => !this.veus.parlant && !this.veus.triant.length); }
  /** (1844) La moto: les accions de pujar-hi i baixar-ne (l'id comença per «bici»: s'hi puja igual, sense acostar-s'hi abans). */
  posaMoto(mo: Moto): void {
    this.moto = mo; const D = this.motoDesada; if (D) mo.aparca(new THREE.Vector3(...D.pos), D.rumb); const caixa = { c: mo.centre, m: [0.45, 0.5, 1.1] as Caixa['m'], get gir() { return mo.rumb; }, obj: mo.grup };
    this.accions.push({ id: 'biciMoto', nom: 'motoPuja', on: mo.on, zona: 'fora', abast: 2.2, caixa, si: () => mo.hiEs && !mo.muntada && !mo.marxant && this.bruna.estat === 'terra', fes: () => { mo.puja(); if (!this.vist.has('moto')) { this.vist.add('moto'); void this.veus.comenta('i-moto'); } }, lloc: () => mo.lloc() });
    this.accions.push({ id: 'biciMotoBaixa', nom: 'motoBaixa', on: mo.on, zona: 'fora', abast: 3, caixa, si: () => mo.muntada, fes: () => mo.baixa() });
    this.accions.push({ id: 'biciMotoSalta', nom: 'motoSalta', on: mo.on, zona: 'fora', abast: 3, caixa, si: () => mo.muntada && !!mo.crida, fes: () => mo.baixa() });
  }
  /** On és el casc plegat al costat de la nau. */
  private cascOn(): THREE.Vector3 { const c = this.l.nau.casc; c.updateWorldMatrix(true, false); return c.getWorldPosition(new THREE.Vector3()); }
  /** A la nau, quan en baixa, se n'acomiada. La moto es queda on l'ha deixada (l'aigua no hi arriba); abans la Kessel la cridava, i semblava que desaparegués. */
  private motoT = 0;
  /** On era la moto a la partida desada (es restaura abans que la moto hi sigui: posaMoto). */
  private motoDesada: Partida['moto'] | null = null;
  private adeuMoto(dt: number, aLaNau: boolean) {
    const m = this.moto; if (!m?.hiEs || m.marxant || this.vist.has('moto-adeu') || !this.vist.has('moto') || this.fase !== 'acte4' || !aLaNau || Math.hypot(m.pos.x - NAU.x, m.pos.z - NAU.z) > 45) { this.motoT = 0; return; }
    this.motoT = m.muntada || this.callada < 0.6 || this.vista || this.negre || this.bruna.estat !== 'terra' ? 0 : this.motoT + dt; if (this.motoT < 0.8) return;
    this.vist.add('moto-adeu'); void this.veus.comenta('i-moto-adeu');
  }

  /** Salta al segon acte: el motor va, el dipòsit perd i la nau és a les fosques. */
  private alActe2() { this.fuita = true; this.agafaBona(true); this.sobre.clear(); this.pintaSobre(); }
  get onEs(): string { return this.fase; }
  // ---- Per als recordatoris (recordatori.ts) ----
  /** L'acte d'ara: 'a1'…'a4', o 'p3' a la vall negada (no al vol). */
  get acte(): string | null {
    const f = this.fase; if (f === 'negada') return this.p3 && this.p3.pas !== 'vol' ? 'p3' : null;
    return f === 'acte4' || f === 'salt' ? 'a4' : f === 'acte3' || f === 'porta' ? 'a3' : ['acte2', 'antena', 'connecta', 'goma', 'fiActe2'].includes(f) ? 'a2' : 'a1';
  }
  /** Si la Vet la sent (guio.md, «La ràdio de l'Iri»): la de la nau fins al primer tall i quan torna a la nau, i l'antena de la Kessel fins al final de l'acte 4. */
  /** (1986) La portella del registre de la Llavor: es tanca quan la vàlvula ja hi és (i a les partides d'abans, a partir de l'acte 2). */
  get registreTancat(): boolean { return this.vist.has('registre') || !['nau', 'conversa', 'treu', 'poble', 'tornada', 'munta', 'engega', 'final'].includes(this.fase); }
  get vetSent(): boolean { const f = this.fase; return ['nau', 'conversa', 'treu', 'tornada', 'munta', 'engega', 'final'].includes(f) || this.vist.has('connectada') && f !== 'salt' && f !== 'negada'; }
  /** Una empremta del que ha fet: si canvia, ha avançat (una cosa nova tocada o vista, un objecte, una roda girada, una fase). */
  get fita(): string {
    const E = this.esc, A = this.ant, D = this.des, P = this.p3;
    return [this.fase, this.sobre.size, this.vist.size - Object.keys(VIES).filter((x) => this.vist.has(x)).length, this.pas, this.aixeta, E.roda, E.comporta.carrer, E.comporta.horts, E.oberta, A.entra, A.purga, A.corrent, A.voltes, D.omple, D.obert, this.barca.muntada, P ? `${P.pas}${P.vist.size}${P.estirades}${P.ganxo}` : ''].join('|');
  }
  get aulaBuida(): boolean { return this.esc.aigua === 0; }
  /** Què toca fer ara (per a la prova automàtica). */
  get pistaId(): string | undefined { return this.pista('fora')?.text; }

  /** El començament: dins del casc (primera persona, amb els números de la visera), la Vet, el casc fora i el vestit, fora de càmera. */
  intro: 'visera' | 'casc' | 'ulls' | null = null;
  /** Per posar el vestit (true) o la caçadora: ho fa main.ts, amb l'Iri realista. */
  vestit: ((casc: boolean) => void) | null = null;
  private ambCasc = false;
  /** (1530) Que main.ts posi la càmera darrere l'Iri, mirant la nau (en acabar l'obertura). */
  camaNau = false;
  /** (1870) I que la posi darrere l'Iri, mirant cap aquí: la guarda que ve (si no, en acabar el pla quedava darrere la càmera). */
  camaA: THREE.Vector3 | null = null;
  private async obertura() {
    await espera(0);                                   // (main.ts encara ha de dir si hi ha vestit)
    if (!this.vestit) { this.l.nau.vestit.visible = true; this.negre = true; await this.targeta('nau'); this.negre = false; await espera(2.5); await this.veus.diu('i-desperta'); await espera(1.2); await this.veus.diu('i-crida'); return; }
    this.ambCasc = true; this.veus.casc = true; this.intro = 'visera'; this.vestit(true); await espera(3);
    await this.veus.diu('i-desperta'); await espera(1); await this.veus.diu('i-crida'); await espera(1.4); this.radio = true;
    await this.veus.diu('v-hola', 'i-hola', 'v-aterrat', 'i-respira', 'v-respira', 'i-respira2', 'v-casc');
    // es treu el casc: la càmera, de cara
    const b = this.bruna.pos, f = new THREE.Vector3(Math.sin(this.bruna.rumb), 0, Math.cos(this.bruna.rumb)), dr = new THREE.Vector3(-f.z, 0, f.x);
    this.intro = 'casc'; this.vista = { pos: b.clone().addScaledVector(f, 2.3).addScaledVector(dr, 0.7).setY(b.y + 1.0), a: b.clone().setY(b.y + 1.62) };      // de baix: al fons hi ha el cel i les muntanyes, no el llac fosc (1372)
    this.bruna.casc = 0; const t0 = this.t; while (this.t - t0 < 3.4) { this.bruna.casc = (this.t - t0) / 3.4; await espera(0.02); } this.bruna.casc = 1; this.veus.casc = false; this.so.cop(900, 0.15, 0.2);
    // (1801) la primera frase, de cara (ara mou els llavis: boca.ts); la conversa per ràdio, mirant la vall amb els seus ulls, del poble al raig
    await espera(1.3); await this.veus.diu('i-olor'); await espera(0.5); { const de = new THREE.Vector3(POBLE.x, this.l.poble.tauler.y + 8, POBLE.z), fins = new THREE.Vector3(-300, 140, -265), ull = b.clone().setY(b.y + 1.6), dDe = de.sub(ull).normalize(), dA = fins.sub(ull).normalize(), a = new THREE.Vector3(), t1 = this.t, parla = this.veus.diu('v-respires', 'i-respiro', 'v-perdre', 'i-perdre'); let dit = false; void parla.then(() => { dit = true; });
      this.intro = 'ulls'; this.vista = { pos: b.clone(), a };
      while (!dit) { const k = THREE.MathUtils.smootherstep(this.t - t1, 4, 16); a.copy(dDe).lerp(dA, k).normalize().multiplyScalar(300).add(ull); await espera(0.02); } } this.radio = false;
    // el vestit, fora de càmera: mentre es mira el raig
    // (des dels seus ulls, sense la visera: així no es veu el vestit de darrere; quan ja va de carrer, sí)
    this.intro = 'ulls'; this.vista = { pos: b.clone(), a: new THREE.Vector3(-300, 140, -265) }; await espera(1.2); await this.veus.diu('i-sola'); await espera(1.2);
    this.negre = true; await espera(0.8); this.vestit(false); this.bruna.casc = null; this.l.nau.vestit.visible = true;
    await this.targeta('nau');      // (2026-12-24) el pròleg del casc s'ha acabat: comença el joc
    this.intro = 'casc'; this.vista = { pos: b.clone().addScaledVector(f, -2.6).addScaledVector(dr, -0.8).setY(b.y + 1.7), a: b.clone().addScaledVector(f, 2).setY(b.y + 1.1) }; await espera(0.3); this.negre = false;
    // la foscor triga 3,4 s a marxar (index.html): el pla s'aguanta fins que es veu bé, i d'aquí la càmera recula sense tall fins a la del joc (main.ts, `recula`)
    await espera(4.6); this.vista = null; this.intro = null; this.reobre = this.t + 10; this.camaNau = true;      // (1530) el control, amb la càmera darrere mirant la nau
  }
  // ---- L'autosave (desa.ts) ----
  /** El que cal per tornar on era, o null si ara passa alguna cosa (una conversa, una escena, l'escala, la bici): llavors val la foto d'abans. */
  foto(): Partida | null {
    const p3 = this.p3?.foto(); if (this.p3 && !p3) return null;
    if (this.persec?.perill) return null;      // (a mitja persecució no es desa: si es torna a obrir, torna a sortir de la caseta)
    if (this.passada?.activa && !this.passada.lluny || this.intro || this.vista || this.negre || this.ombra || this.fase === 'salt' || this.finalT >= 0 || this.aDins || this.acabat || !this.veus.totCallat || this.tallant || this.a4Parla || this.cridant || this.perDir > 0 || this.veus.triant.length || this.barca.muntada || (this.moto?.muntada && (this.moto.enfilant || this.moto.aLAigua || !this.moto.baixada())) || (this.bici.muntada ? this.bici.enfilant : !this.moto?.muntada && this.bruna.estat !== 'terra') || this.xop > 0) return null;
    // (1599) en bici també es desa: la bici on és, i l'Iri a peu al seu costat (els trams en bici són llargs, i un F5 els perdia sencers)
    const iri = this.bici.muntada ? this.bici.costat() : this.moto?.muntada ? this.moto.baixada()! : this.bruna.pos;
    const v = (p: THREE.Vector3): [number, number, number] => [p.x, p.y, p.z], E = this.esc, A = this.ant, D = this.des;
    return {
      v: VERSIO_PARTIDA, fase: this.fase, sobre: [...this.sobre], vist: [...this.vist], radio: this.radio, pas: this.pas, aixeta: this.aixeta, pressio: this.pressio,
      trams: { ...this.trams } as Record<string, number>, t: this.t, tTram: this.tTram, converses: this.converses, provaSegona: this.provaSegona, ambCasc: this.ambCasc, fuita: this.fuita,
      iri: { pos: v(iri), rumb: this.bruna.rumb }, bici: { pos: v(this.bici.pos), rumb: this.bici.rumb }, barca: { estat: this.barca.estat, pos: v(this.barca.pos), rumb: this.barca.rumb },
      moto: this.moto?.hiEs && !this.moto.marxant ? { pos: v(this.moto.pos), rumb: this.moto.rumb } : undefined,
      escola: { aigua: E.aigua, alCarrer: E.alCarrer, alsHorts: E.alsHorts, roda: E.roda, comporta: { ...E.comporta }, oberta: E.oberta, goma: E.goma },
      antena: { entra: A.entra, purga: A.purga, pressio: A.pressio, corrent: A.corrent, voltes: A.voltes - (A.girant ? 1 : 0) },      // (la volta a mig fer no compta: si fos l'última, en carregar no la diria ningú)
      desguas: { omple: D.omple, igual: D.igual, obert: D.obert, baixat: D.baixat }, riuada: this.fase === 'acte4' ? this.nivell4 : undefined, p3: p3 ?? undefined,
    };
  }
  /** Torna a posar-ho tot com era. Les fases que són una conversa o una escena tornen a la d'abans (o la tornen a fer de cap). */
  private restaura(p: Partida) {
    const { casa } = this.l, E = this.esc, D = this.des;
    for (const s of p.sobre) this.sobre.add(s as keyof typeof T.coses); for (const s of p.vist) this.vist.add(s);
    if (!this.vist.has('pe-fet')) this.vist.delete('pe-inici');      // (la persecució, si es va tancar a mitges, torna a sortir)
    Object.assign(this, { pas: p.pas, aixeta: p.aixeta, pressio: p.pressio, trams: { ...p.trams }, t: p.t, tTram: p.tTram, converses: p.converses, provaSegona: p.provaSegona, ambCasc: p.ambCasc, fuita: p.fuita, radio: p.radio });
    this.reobre = this.t + 14;
    // la casa
    if (this.vist.has('portaOberta')) { casa.portaCasa.mesh.rotation.y = -1.9; casa.portaCasa.solida(false); }
    if (this.vist.has('trapa')) { casa.trapa.mesh.rotation.z = -1.75; casa.obreTrapa(); }
    if (this.vist.has('armari')) { casa.armari.mesh.rotation.y = -1.7; casa.clau.posa(true); }
    if (this.vist.has('seca')) casa.ganxo.posa(false); if (this.vist.has('maleta')) this.vist.add('maleta-dins');
    if (this.vist.has('valvula')) { casa.valvula.posa(false); this.l.poble.gota.visible = false; }
    casa.aixeta.mesh.rotation.y = this.aixeta ? 1.4 : 0; casa.clau.mesh.rotation.x = this.pas ? 0 : 2.4;
    // l'escola, l'antena i el desguàs
    Object.assign(E, { aigua: p.escola.aigua, alCarrer: p.escola.alCarrer, alsHorts: p.escola.alsHorts, roda: p.escola.roda, comporta: { ...p.escola.comporta }, goma: p.escola.goma }); if (p.escola.oberta) E.obre(); E.assenta();
    Object.assign(this.ant, p.antena);
    D.omple = p.desguas.omple; D.igual = p.desguas.igual; if (p.desguas.obert) { D.obre(); D.baixat = p.desguas.baixat; }
    // la fase
    const f = p.fase as typeof this.fase;
    if (f === 'conversa') { this.fase = 'nau'; this.radio = false; }
    else if (f === 'tornada' || f === 'poble') { this.fase = 'poble'; this.radio = false; }      // (desada mentre la Vet encara parlava de la vàlvula vella, la ràdio es quedava oberta i ja no trucava mai més)
    else if (f === 'final') { this.fase = this.sobre.has('bona') || this.sobre.has('seca') ? 'munta' : 'engega'; this.radio = false; }
    else if (f === 'acte2') void this.acte2();
    else if (f === 'connecta') void this.connecta();
    else if (f === 'fiActe2') void this.fiActe2();
    else if ((p.fase as string) === 'acte4-inici') void this.acte4();                                  // acaba de sortir de la presa (presa/main.ts)
    else if (f === 'acte4' || f === 'salt') { this.fase = 'acte4'; this.des.tanca(); this.nivell4 = Math.min(p.riuada ?? RIUADA.de, RIUADA.cami); this.radio = true; }      // (si ja havia passat el poble, l'aigua torna a pujar de seguida: 1549)
    else this.fase = f === 'porta' && !p.desguas.obert ? 'acte3' : f;      // (una partida desada mentre estirava la palanca: encara l'ha d'obrir)
    if (this.fase === 'acte3' || this.fase === 'porta') this.l.raigForca.value = 0.6;
    if (this.fase === 'acte4') this.l.raigForca.value = RAIG.ple;
    this.motoDesada = p.moto ?? null;
    this.pintaSobre();
  }

  /** (1615) Els temps d'ara a la partida desada: en passar a la presa ja no es desa (aDins), i en tornar-ne, la vall continuava amb els d'abans del desguàs. */
  posaTemps(f: Partida): void { f.trams = { ...this.trams } as Record<string, number>; f.t = this.t; f.tTram = this.tTram; }
  private acabaTram(n: Tram) { if (this.trams[n] === undefined) { statsTram('vall', n); this.trams[n] = this.t - this.tTram; this.tTram = this.t; } }
  private veu(id: string, ...l: Linia[]) { const nou = !this.vist.has(id); this.vist.add(id); this.quieta = this.callada = 0; if (nou) this.prou = false; if (!nou && this.veus.triant.length) return; void this.veus.comenta(...l);      // mentre es tria, el que ja s'ha vist no es torna a dir (1373)
    if (nou && this.fase === 'conversa') this.veus.retira(); }

  private feAccions() {
    const { nau, poble, casa } = this.l, N = 2.2, GN = 0.35, PN: Caixa['m'] = [0.28, 0.28, 0.28], FI: Caixa['m'] = [0.75, 0.55, 0.22];
    const a = (id: string, nom: Accio['nom'], on: THREE.Vector3, zona: Zona, si: () => boolean, fes: () => void, abast = 1.7, m: Caixa['m'] = [0.2, 0.2, 0.2], gir = 0, c = on) => this.accions.push({ id, nom, on, zona, si, fes, abast, caixa: { c, m, gir } });
    const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
    const alaNau = () => this.fase === 'nau' || this.fase === 'conversa';
    a('engega', 'engega', nau.engega, 'fora', () => alaNau() || this.fase === 'engega' || this.fase === 'acte4', () => {
      if (this.fase === 'engega') { void this.final(); return; }
      if (this.fase === 'acte4') { if (!this.vist.has('a4-casc')) void this.veus.comenta('i-a4-sensecasc'); else if (this.vist.has('coixa') && this.tos < 2) this.tus(); else void this.salt(); return; }
      this.so.to(60, 190, 1.2, 0.2); this.veu('gira', 'i-engega');
    }, N, [0.2, 0.2, 0.2], GN);
    // (1543) la cabina oberta: és el primer que es prova, i no s'hi engega res; ho diu, i on és el contacte
    a('cabina', 'cabina', nau.centre.clone().setY(nau.centre.y + 1.9), 'fora', () => alaNau() && !this.vist.has('gira'), () => this.veu('cabina', 'i-cabina'), 2.4, [0.6, 0.4, 0.6], GN); this.accions.at(-1)!.caixa.cega = true;      // (2029: la caixa és al sostre; de vermell, ja hi ha el contacte)
    // acte 4: abans del salt, el casc del vestit plegat. És l'única ràdio que li quedarà (la de la nau, sota l'aigua), i fora de la vall no s'hi respira (guio.md)
    a('casc', 'casc', this.cascOn(), 'fora', () => this.fase === 'acte4' && !this.vist.has('a4-casc'), () => void this.posaVestit(), 1.6, [0.25, 0.3, 0.25]);
    a('motor', 'motor', nau.motor, 'fora', alaNau, () => this.veu('cremat', 'i-motor'), N, [0.55, 0.5, 0.7], GN);
    a('tapa', 'tapa', nau.forat, 'fora', () => this.sobre.has('goma') && (this.fase === 'antena' || this.fase === 'goma'), () => void this.tapa(), 1.5, [0.2, 0.2, 0.2], GN);      // (1931: al forat d'on surt el raig, i no a tot el dipòsit)
    a('agulla', 'agulla', nau.agulla, 'fora', () => alaNau() && nau.a(this.bruna.pos).z < -0.28, () => this.veu('agulla', 'i-agulla'), N, PN, GN);      // (2030: de darrere la gòndola estant, l'agulla no es veu)
    a('diposit', 'diposit', nau.diposit, 'fora', alaNau, () => { this.so.to(150, 120, 0.5, 0.3); this.veu('diposit', 'i-diposit'); }, N + 0.3, [0.5, 0.5, 0.6], GN);
    if (nau.vermell) for (const k of ['motor', 'diposit', 'agulla'] as const) this.accions.find((x) => x.id === k)!.caixa.obj = nau.vermell[k];      // (2029)
    a('treu', 'treu', nau.agulla, 'fora', () => this.fase === 'treu', () => void this.trauVella(), N, PN, GN);
    a('munta', 'munta', nau.agulla, 'fora', () => this.fase === 'munta', () => void this.munta(), N, PN, GN);

    a('plats', 'plats', poble.plats, 'fora', () => true, () => this.veu('plats', 'i-plats'), 2, FI, poble.girs.plats);
    a('botiga', 'botiga', poble.botiga, 'fora', () => true, () => this.veu('botiga', 'i-botiga'), 2, [0.6, 1.1, 0.25], poble.girs.botiga);
    this.feEscola(a);
    a('tauler', 'tauler', poble.tauler, 'fora', () => this.bruna.pos.z > poble.tauler.z, () => this.veu('tauler', 'i-tauler'), 2, [1.15, 0.6, 0.25]);
    // (1576) la pintada de la botiga: la Vet només hi diu la seva si ja la sent (de l'antena endavant)
    a('pintada', 'pintada', poble.pintada.centre, 'fora', () => this.fase !== 'negada', () => this.veu('pintada', 'i-pintada', ...(this.vist.has('connectada') && this.radio ? ['v-pintada' as const] : [])), 3, [1.3, 0.55, 0.08], poble.girs.botiga);
    const goteja = () => this.pas && !this.vist.has('valvula');      // (1893: el que porta a sobre es buida en muntar la vàlvula; el que ha fet, no)
    a('gota', 'gota', poble.aixeta, 'fora', goteja, () => this.veu('gota', 'i-gota'), 2, [0.25, 0.3, 0.4]);
    this.fePresa(a); this.feDesguas(a); this.feAntena(a); this.feRacons(a);
    const bi = this.bici; a('bici', 'bici', bi.on, 'fora', () => !bi.muntada && this.bruna.estat === 'terra', () => { bi.puja(); if (this.desa) decideix('bici'); if (!this.vist.has('bici')) { this.vist.add('bici'); if (!this.veus.parlant) void this.veus.comenta('i-bici'); } }, 2.0, [0.3, 0.55, 0.95], 0, bi.centre); this.caixaBici = this.accions.at(-1)!.caixa; this.caixaBici.obj = bi.grup; this.caixaBarca.obj = this.barca.grup; this.accions.at(-1)!.lloc = () => bi.lloc();      // (abast 2: aparcada en un pendent, l'Iri, més avall, en queda més lluny; 1584)
    a('biciBaixa', 'biciBaixa', bi.on, 'fora', () => bi.muntada, () => bi.baixa(), 3);
    // «La Puntual» (barca.ts, 1395): s'avara (dels cavallets, o si l'aigua l'ha deixada en sec), s'hi puja i se'n baixa on hi ha terra a tocar
    const ba = this.barca, marcaBarca = () => { this.accions.at(-1)!.caixa = this.caixaBarca; };
    a('barcaAvara', 'barcaAvara', ba.on, 'fora', () => !ba.muntada && ba.estat !== 'aigua' && this.bruna.estat === 'terra' && !this.negre, () => void this.avara(), 2.8); marcaBarca();
    a('barcaPuja', 'barcaPuja', ba.on, 'fora', () => ba.esPotPujar && this.bruna.estat === 'terra', () => ba.puja(), 2.6); marcaBarca(); this.accions.at(-1)!.lloc = () => ba.llocPuja();
    a('barcaBaixa', 'barcaBaixa', ba.on, 'fora', () => !!(this.baixada = ba.baixada()), () => { if (this.baixada) ba.baixa(this.baixada); }, 3); marcaBarca();

    const p = casa.portaCasa.mesh.position.clone().add(new THREE.Vector3(0.55, 0, 0));
    a('portaFora', 'portaFora', p.clone().setY(CASA.y + 1.05), 'fora', () => !this.vist.has('portaOberta'), () => { this.so.cop(200, 0.15, 0.4); this.veu('porta', 'i-porta', 'i-porta2'); }, 2.0, [0.6, 1.1, 0.2]);      // (1868: el punt era 0,9 m davant de la porta; des del graó, l'Iri el tenia a l'esquena i s'hi girava)
    a('portaDins', 'portaDins', p, 'cuina', () => !this.vist.has('portaOberta'), () => {
      casa.portaCasa.solida(false);
      this.so.cop(300, 0.7, 0.4); this.veu('portaOberta', 'i-baldo');
    }, 1.7, [0.6, 1.1, 0.2], 0, p.clone().setY(CASA.y + 1.05)); this.accions.at(-1)!.ma = V(CASA.x + 0.185, CASA.y + 1.035, CASA.z + 3.26);      // (1885: el baldó; `on` és a la frontissa, arran de terra)
    // l'escala de mà: l'única manera de pujar al terrat
    const e = ESCALA, alTerrat = () => this.bruna.pos.y > e.dalt.y - 1;
    a('escalaPuja', 'puja', e.peu.clone().add(new THREE.Vector3(-0.3, 1.2, 0)), 'fora', () => !alTerrat() && this.bruna.estat === 'terra', () => this.bruna.puja(e, true), 1.6, [0.16, 2.15, 0.3], 0, V(e.peu.x - 0.3, e.peu.y + 2.28, e.peu.z));
    a('escalaBaixa', 'baixa', e.dalt.clone().add(new THREE.Vector3(0.7, 0.6, 0)), 'fora', () => alTerrat() && this.bruna.estat === 'terra', () => this.bruna.puja(e, false), 1.5, [0.45, 0.55, 0.3], 0, V(e.peu.x - 0.7, e.dalt.y + 0.5, e.peu.z));
    const obreTrapa = () => { casa.obreTrapa(); this.so.cop(160, 0.4, 0.5); };
    const trapa = casa.trapa.mesh.position.clone().add(new THREE.Vector3(-0.75, 0, 0));
    a('trapa', 'trapa', trapa, 'fora', () => alTerrat() && !this.vist.has('trapa') && !this.aviat,      // (1609) només dalt: des de terra, al peu de l'escala, es quedava la E i l'Iri no hi pujava
      () => { obreTrapa(); this.veu('trapa', 'i-trapa'); }, 2.6, [0.85, 0.2, 1.8]);
    // hi pot ser a sobre: primer en surt, al costat contrari de les frontisses, i l'aixeca per la vora
    { const z = () => THREE.MathUtils.clamp(this.bruna.pos.z, CASA.z - 2.4, CASA.z); Object.assign(this.accions.at(-1)!, { lloc: () => V(CASA.x + 2.9, CASA.y + 3.25, z()), ma: () => V(CASA.x + 3.34, CASA.y + 3.32, z()) }); }
    // (1872) abans de saber què li falta a la nau, no hi entra: a dins tot parla de la vàlvula vella i del que n'ha dit la Vet
    a('trapaAviat', 'trapa', trapa, 'fora', () => alTerrat() && !this.vist.has('trapa') && this.aviat, () => void this.veus.comenta('i-trapa0'), 2.6, [0.85, 0.2, 1.8]);
    a('trapaDins', 'trapa', trapa.clone().add(new THREE.Vector3(0, -1.2, 0.3)), 'taller', () => !this.vist.has('trapa') && this.bruna.pos.y > CASA.y + 0.8, () => { obreTrapa(); this.vist.add('trapa'); }, 1.9, [0.8, 0.15, 1.75], 0, trapa);      // des de l'escala, prou amunt per arribar-hi
    this.accions.at(-1)!.ma = () => V(this.bruna.pos.x, CASA.y + 3.22, this.bruna.pos.z - 0.2);      // (1885) just a sobre d'ella

    a('llibreta', 'llibreta', casa.llibreta, 'cuina', () => true, () => this.veu('llibreta', 'i-llibreta'), 1.7, [0.2, 0.04, 0.16], 0, casa.llibreta.clone().setY(CASA.y + 0.812));
    a('rebut', 'rebut', casa.rebut, 'cuina', () => true, () => this.veu('rebut', 'i-rebut', ...(goteja() && this.vist.has('gota') ? ['i-rebut2' as const] : []), ...(this.vist.has('connectada') && this.radio ? ['v-rebut' as const] : [])), 1.6, [0.14, 0.18, 0.03]);      // (1577)
    a('cadira', 'cadira', casa.cadira, 'cuina', () => true, () => this.veu('cadira', 'i-cadira'), 1.1, [0.28, 0.5, 0.28]);
    a('bomba', 'bomba', casa.valvula.mesh.position, 'cuina', () => !this.vist.has('bomba') && !this.vist.has('valvula'), () => this.veu('bomba', this.pas ? 'i-bomba' : 'i-bomba-quieta'));
    a('bombaTreu', 'bombaTreu', casa.valvula.mesh.position, 'cuina', () => this.fase === 'poble' && this.vist.has('bomba') && !this.vist.has('valvula'), () => this.afluixa());
    a('aixetaObre', 'aixetaObre', casa.aixetaOn, 'cuina', () => !this.aixeta, () => this.giraAixeta(true));
    a('aixetaTanca', 'aixetaTanca', casa.aixetaOn, 'cuina', () => this.aixeta, () => this.giraAixeta(false));
    a('capsa', 'capsa', casa.capsa.mesh.position, 'taller', () => true, () => this.veu('capsa', 'i-capsa'));
    a('ganxo', 'ganxo', casa.ganxo.mesh.position, 'taller', () => !this.vist.has('ganxo'), () => this.veu('ganxo', 'i-ganxo'));
    a('ganxoAgafa', 'ganxoAgafa', casa.ganxo.mesh.position, 'taller', () => this.fase === 'poble' && this.vist.has('ganxo') && !this.vist.has('seca'), () => { casa.ganxo.posa(false); this.sobre.add('seca'); this.pintaSobre(); this.veu('seca', 'i-ganxo-pren'); });
    Object.assign(this.accions.at(-1)!, { lloc: () => V(CASA.x + 1.14, CASA.y, CASA.z - 0.15), ma: casa.ganxo.mesh.position });      // (1885: el banc no la deixa acostar-s'hi de cara; pel cap del banc)
    a('armari', 'armari', casa.armari.mesh.position.clone().add(new THREE.Vector3(0, 0, 0.5)), 'taller', () => !this.vist.has('armari'), () => { casa.clau.posa(true); this.so.cop(500, 0.12, 0.3); this.veu('armari', 'i-armari'); }, 1.7, [0.1, 0.6, 0.52], 0, V(CASA.x + 3.36, CASA.y + 0.8, CASA.z - 1.75)); { const x = this.accions.at(-1)!; x.ma = V(CASA.x + 3.3, CASA.y + 0.8, CASA.z - 1.32); x.lloc = () => V(CASA.x + 2.72, CASA.y, CASA.z - 1.05); }      // (el pom; i a la seva banda, que la porta fa un metre i, en obrir-se, li passava per dins)
    a('clauTanca', 'clauTanca', casa.clau.mesh.position, 'taller', () => this.vist.has('armari') && this.pas, () => this.giraClau(false));
    a('clauObre', 'clauObre', casa.clau.mesh.position, 'taller', () => this.vist.has('armari') && !this.pas && !this.vist.has('valvula'), () => this.giraClau(true));
  }

  /** Els racons: no calen per acabar. El que hi diu canvia amb el llac: baix (acte 3), pujant (acte 4) i amb la vall negada (1764, 1765). */
  private feRacons(a: (id: string, nom: Accio['nom'], on: THREE.Vector3, zona: Zona, si: () => boolean, fes: () => void, abast: number, m: Caixa['m'], gir: number, c?: THREE.Vector3) => unknown) {
    const R = this.rac, e = R.escala, baix = () => (this.atm.aigua.value as number) < 9, puja = () => this.fase === 'acte4', negada = () => this.fase === 'negada', dalt = () => R.dalt(this.bruna.pos);
    a('pou', 'pou', R.a('pou', 0, 1, 0), 'fora', () => !this.pedra, () => void this.tiraPedra(R.a('pou', 0, 1, 0)).then((tirada) => {
      if (!tirada) { this.pedra = false; return; }
      const n = negada(), b = !n && !puja() && baix(), ja = this.vist.has('pou'); this.vist.add('pou');       // la pedra triga més com més avall és l'aigua
      despres(() => { this.so.gota(1); this.so.cop(b ? 420 : 620, 0.5, b ? 0.12 : 0.28); }, n ? 350 : b ? 3200 : 1500); despres(() => { this.pedra = false; void this.veus.comenta(n ? 'i-pou-ple' : puja() ? 'i-pou-puja' : b ? (ja ? 'i-pou-baix' : 'i-pou-baix0') : 'i-pou'); }, n ? 900 : b ? 3700 : 2000);
    }), 2.3, [0.95, 0.5, 0.95], 0, R.a('pou', 0, 0.5, 0));
    this.accions.at(-1)!.lloc = () => { if (this.bruna.estat !== 'terra') return null; const c = R.a('pou', 0, 0, 0); return this.bruna.pos.clone().sub(c).setY(0).setLength(1.38).add(c); };
    a('campana', 'campana', R.a('barca', 0, 1.6, 1.8), 'fora', () => this.barca.estat === 'cavallets', () => { this.barca.tocaCampana(); this.so.to(1180, 1172, 1.8, 0.16); this.so.to(2810, 2795, 0.9, 0.07); this.so.to(590, 588, 2.2, 0.06); this.veu('campana', puja() ? 'i-campana-puja' : baix() ? 'i-campana-baix' : 'i-campana'); }, 2, [0.14, 0.2, 0.14], 0, R.a('barca', 0, 1.68, 1.74)); this.accions.at(-1)!.ma = R.a('barca', 0, 1.22, 1.73);      // (la corda; s'hi arriba per la proa, que pel costat el buc no la deixa acostar)
    this.accions.at(-1)!.lloc = () => { const q = this.bruna.pos.clone().sub(R.a('barca', 0, 0, 0)).applyAxisAngle(new THREE.Vector3(0, 1, 0), -R.girBarca), s = q.x < 0 ? -1 : 1, on = R.a('barca', s * 0.3, 0, 2.45); return Math.abs(q.x) > 0.7 && q.z < 2.2 ? [R.a('barca', s * 1.2, 0, 2.4), on] : on; };
    a('retol', 'retol', R.a('retol', 0, 1.7, -4.2), 'fora', () => true, () => this.veu('retol', negada() ? 'i-retol-ple' : puja() ? 'i-retol-puja' : baix() ? 'i-retol-baix' : 'i-retol'), 3, [1.4, 0.72, 0.1], 0, R.a('retol', 0, 1.65, -4.55));
    a('trampoliPuja', 'puja', e.peu.clone().add(new THREE.Vector3(0, 1.2, 0.2)), 'fora', () => !dalt() && this.bruna.estat === 'terra', () => this.bruna.puja(e, true), 1.5, [0.24, 1.9, 0.14], 0, R.a('trampoli', 0, 1.9, -0.76));
    a('trampoliBaixa', 'baixa', R.a('trampoli', 0, 3.9, -0.5), 'fora', () => dalt() && this.bruna.estat === 'terra', () => { this.alTrampoli = false; this.bruna.puja(e, false); }, 1.2, [0.24, 0.5, 0.2], 0, R.a('trampoli', 0, 3.5, -0.5));
    a('trampoli', 'avall', R.a('trampoli', 0, 3.9, 3.2), 'fora', dalt, () => this.veu('trampoli', 'i-trampoli'), 1.5, [0.24, 0.04, 0.6], 0, R.a('trampoli', 0, 3.05, 3.0));
    // (1770) el mesurador de la Kessel: marca zero amb el molinet girant a dins del riu; amb un cop puja a la xifra de debò, s'hi està un moment i torna a zero
    const Q = R.mesurador; a('mesurador', 'mesurador', Q.esfera, 'fora', () => !Q.puja, () => {
      this.so.cop(520, 0.12, 0.35); this.so.to(310, 285, 0.5, 0.1); Q.cop(this.fase === 'acte3' || this.fase === 'porta' ? 0.95 : 0.62); despres(() => this.so.cop(2600, 0.03, 0.12), 160); despres(() => { this.so.cop(1500, 0.05, 0.2); this.so.to(900, 860, 0.25, 0.04); }, 3660);
      const l = !this.vist.has('mesura') ? 'i-mesura' : this.vist.has('caseta') ? 'i-mesura-full' : 'i-mesura2'; this.vist.add('mesura'); this.perDir++; despres(() => { this.perDir--; void this.veus.comenta(l); }, 2000);
    }, 1.9, [0.2, 0.25, 0.12], MESURADOR.gir);
    // (1694) la maleta de l'herba: s'obre, i el que hi ha a dins. Si la torna a mirar i ja ha vist el cartell del punt de recollida, lliga per què és aquí
    a('maleta', 'maleta', R.maleta.on, 'fora', () => this.fase !== 'negada' && !this.vist.has('maleta'), () => {
      this.so.cop(900, 0.05, 0.2); this.so.to(240, 330, 0.7, 0.03); this.vist.add('maleta'); this.perDir++; void (async () => {      // de prop, pel costat on no hi ha l'Iri: si no, ella mateixa ho tapava
        await espera(0.6); this.vista = R.maleta.vista(this.bruna.pos); await espera(0.7); this.vist.add('maleta-dins'); await this.veus.diu('i-maleta'); await espera(0.4); this.vista = null; this.perDir--;
      })();
    }, 1.8, [0.33, 0.14, 0.24], MALETA.gir);
    a('maletaMira', 'maletaMira', R.maleta.on, 'fora', () => this.fase !== 'negada' && this.vist.has('maleta-dins'), () => this.veu('maleta-altra', this.vist.has('una-maleta') ? 'i-maleta3' : 'i-maleta2'), 1.8, [0.33, 0.14, 0.24], MALETA.gir);
    a('eco', 'eco', R.eco, 'fora', () => !this.cridant, () => void this.crida(), 14, [0.3, 0.3, 0.3], 0);
  }
  /** (1884) Cull una pedra al costat del pou, i la hi tira. Des de la barca, ja la porta a la mà. Fals si se'n va abans de tirar-la. */
  private async tiraPedra(c: THREE.Vector3): Promise<boolean> {
    this.pedra = true; const b = this.bruna, aBarca = b.estat !== 'terra';
    const d = c.clone().sub(b.pos).setY(0).normalize(); if (!aBarca) { b.allarga(b.pos.clone().add(new THREE.Vector3(-d.z * 0.5, 0.04, d.x * 0.5)), 'agafa'); await espera(MA); }
    const m = new THREE.Mesh(new THREE.IcosahedronGeometry(0.03, 0), new THREE.MeshStandardNodeMaterial({ color: '#7d786c', roughness: 0.95 })); m.castShadow = true; this.escena!.add(m); const P = this.pedreta = { m, v: null as THREE.Vector3 | null, fons: c.y - 1 };
    await espera(aBarca ? 0.4 : 1); const hiEs = aBarca || Math.hypot(b.pos.x - c.x, b.pos.z - c.z) < 1.9 && b.estat === 'terra';
    if (hiEs && !aBarca) { b.allarga(c.clone().setY(b.pos.y + 1.15), 'agafa'); await espera(MA); }
    P.v = hiEs ? c.clone().sub(b.pos).setY(0).setLength(1.7).setY(0.9) : new THREE.Vector3(); return hiEs;      // (si se n'ha anat, li cau de la mà)
  }
  private pedreta: { m: THREE.Mesh; v: THREE.Vector3 | null; fons: number } | null = null;
  private pasPedreta(dt: number): void {
    const P = this.pedreta; if (!P) return; if (!P.v) { (this.bruna.os('R Finger2') ?? this.bruna.os('R Hand'))?.getWorldPosition(P.m.position); return; }
    P.v.y -= 9.8 * dt; P.m.position.addScaledVector(P.v, dt); if (P.m.position.y > P.fons) return; this.pedreta = null; P.m.removeFromParent(); P.m.geometry.dispose(); (P.m.material as THREE.Material).dispose();
  }
  /** (1769) L'eco de la paret de ponent: torna tres vegades, cada cop més fluix, i més tard si el llac és baix. Un sol cop, torna una cosa que ella no ha dit. */
  private cridant = false;
  private async crida() {
    this.cridant = true; const baixa = (this.atm.aigua.value as number) < 9, n = this.vist.has('eco2') ? 3 : this.vist.has('eco') ? 2 : 1, ona = async (k: number, l: Linia) => { this.so.crit(k, 0.55 + (0.5 - k) * 0.8); await this.veus.diu(l); };
    this.so.crit(1); await this.veus.diu('i-eco'); if (baixa) await espera(0.9); await ona(0.5, 'eco-1'); if (baixa) await espera(0.5); await ona(0.28, 'eco-2'); if (baixa) await espera(0.6); await ona(0.13, 'eco-3');
    if (n === 1) { this.vist.add('eco'); await espera(0.4); await this.veus.diu(this.radio && this.vetSent ? 'v-eco' : 'i-eco-fi'); }
    else if (n === 2) { this.vist.add('eco2'); await espera(2.6); this.so.to(420, 300, 0.7, 0.03); this.so.crit(0.1, 1); await this.veus.diu('eco-iri'); await espera(1.2); await this.veus.diu('i-eco-iri'); }
    this.cridant = false;
  }
  private perDirAula = false; private pedra = false; private alTrampoli = false; private baixada: THREE.Vector3 | null = null;
  /** La porta la barca a l'aigua, amb l'Iri a dins: un moment en negre, que és la feina d'arrossegar-la. */
  private async avara() {
    this.negre = true; await espera(0.7); const ok = this.barca.avara(); if (ok) this.rac.treuBarca(); await espera(0.3); this.negre = false;
    if (!ok) void this.veus.comenta('i-barca-sec'); else if (!this.vist.has('barca')) { this.vist.add('barca'); void this.veus.comenta('i-barca'); }
  }
  /** Amb el llac ple, des de la barca, a sobre de la porta de la presa: es veu el llindar sota l'aigua (1395). */
  private sotaPorta() {
    const b = this.bruna.pos, p = aPresa(5.5, 0, 9); if (!this.barca.muntada || this.vist.has('porta-sota') || (this.atm.aigua.value as number) < 9 || Math.hypot(b.x - p.x, b.z - p.z) > 9 || this.veus.parlant) return;
    this.vist.add('porta-sota'); void this.veus.comenta(this.veus.dites.includes('i-porta-llac') ? 'i-porta-sota' : 'i-porta-sota0');      // (si ja sap que hi ha una galeria, per la placa de la barana)
  }

  /** Acte 3: el desguàs, dalt de la presa, i la porta que surt quan baixa el llac. */
  private feDesguas(a: (id: string, nom: Accio['nom'], on: THREE.Vector3, zona: Zona, si: () => boolean, fes: () => void, abast: number, m: Caixa['m'], gir: number) => unknown) {
    const D = this.des, { roda, palanca, porta } = TOCA_DESGUAS, acte = () => this.fase === 'acte3' && !D.obert, mansRoda = () => this.posaMans(D.volant, roda.clone().setY(roda.y + 0.12), 1.4);
    a('desOmple', 'desOmple', roda, 'fora', () => acte() && !D.omple, () => { D.omple = true; mansRoda(); this.so.cop(700, 0.3, 0.2); this.veu('desOmple', 'i-des-omple'); }, 1.7, [0.24, 0.24, 0.14], GIR_PRESA);
    a('desTalla', 'desTalla', roda, 'fora', () => acte() && D.omple, () => { D.omple = false; mansRoda(); this.so.cop(500, 0.3, 0.2); }, 1.7, [0.24, 0.24, 0.14], GIR_PRESA);
    a('desObre', 'desObre', palanca, 'fora', () => this.fase !== 'porta' && !D.obert && !D.palanca.agafada, () => {
      if (this.fase === 'acte4') { void D.palanca.estira(this.bruna, 0.1, 0.4).then(() => this.veu('desTancat', 'i-des-tancat')); return; }      // (1872: ja l'ha obert una vegada)
      if (this.fase !== 'acte3') { void D.palanca.estira(this.bruna, 0.1, 0.4).then(() => this.veu('desAviat', 'i-des-aviat')); return; }
      if (D.equilibrat) { void this.buida(); return; }
      const omple = D.omple; void D.palanca.estira(this.bruna, 0.16, 0.5).then(() => { this.so.to(70, 52, 0.9, 0.25); this.veu('desGruny', 'i-des-gruny', omple ? 'i-des-espera' : 'i-des-gruny2'); });      // (1882: gruny quan l'ha estirada, no abans d'agafar-la)
    }, 1.7, [0.2, 0.5, 0.2], GIR_PRESA); this.accions.at(-1)!.lloc = () => D.palanca.lloc();
    // mentre baixa (1394): les marques de la paret, des de la barana, i el rètol del camí, al fang
    const nivell = () => this.atm.aigua.value as number;
    a('marques', 'marques', this.onMarques, 'fora', () => this.fase === 'porta' && nivell() < 10.5, () => void (async () => {
      if (this.vist.has('marques')) { this.veu('marques2', 'i-marques3'); return; }
      // (2094) de prou a prop per llegir-les, i pujant per la paret: les velles, la de fa quatre dies i, a dalt de tot, les dues de «previst»
      const alt = { ara: Math.max(6, nivell() + 1.5), fi: Math.max(6, nivell() + 1.5) }, a = aPresa(-0.9, alt.ara, 4), pos = aPresa(2, 9, 25); let t = this.t;
      this.vist.add('marques'); this.vista = { pos, a, fov: 30, cada: () => { const dt = Math.min(0.1, this.t - t); t = this.t; alt.ara += (alt.fi - alt.ara) * (1 - Math.exp(-dt * 1.4)); a.y = alt.ara; pos.y = 9 + (alt.ara - 9) * 0.5; } };
      await this.veus.diu('i-marques', 'v-marques'); alt.fi = 12; await this.veus.diu('i-marques2', 'v-marques2'); alt.fi = 15.6; await this.veus.diu('i-marques3', 'v-marques3'); this.vista = null; if (this.desa) { decideix('marques'); decideix('previst'); }
    })(), 2.2, [1.0, 0.5, 0.3], GIR_PRESA); this.accions.at(-1)!.caixa.cega = true;      // (1995: les marques són a la paret, i no a la barana)
    a('retolVell', 'retolVell', this.bt.retol, 'fora', () => nivell() < this.bt.surtRetol - 0.3,      /* (amb el llac a mitges, només hi arriba la barca) */ () => this.veu('retolVell', 'i-retol-vell'), 2.2, [0.7, 0.25, 0.1], GIR_PRESA + 2.3);
    a('portaPresa', 'portaPresa', porta, 'fora', () => this.fase === 'porta' && D.baixat > 0.9 && this.vist.has('des-fet') && this.bruna.pos.y > 5.5 && !this.negre, () => void this.entraPresa(), 3.4, [2.7, 2.05, 0.3], GIR_PRESA); Object.assign(this.accions.at(-1)!, { lloc: () => aPresa(5.3, MITGES, 3.72), ma: aPresa(4.97, 8.62, 3.2) });      // (2006: davant de la roda)
  }
  /** S'obre el desguàs: es veu com raja pel darrere i sonen els altaveus. Després el llac triga a baixar, i mentrestant es juga (1394, mentreBaixa). */
  private async buida() {
    const D = this.des; await D.palanca.estira(this.bruna, 1); this.fase = 'porta'; this.perDir++; D.obre(); this.so.to(60, 110, 2.5, 0.25); this.so.cop(120, 1.6, 0.5); await espera(0.9);
    this.vista = { pos: aPresa(-17, 9.5, -33), a: aPresa(0, 2.6, -9), llum: 2.4 }; await espera(4.5);
    // de cara a la porta: el llac baixa de pressa mentre dura el pla, i surten els dos llums, el rètol i mitja porta. Així ja se sap on s'ha d'anar
    this.vista = PLA_PORTA.surt; D.depressa = { fins: SURT_PORTA, segons: 12 }; await this.avis('k-perd', 'k-baixi');
    while (D.baixat < SURT_PORTA) await espera(0.1);
    await this.veus.diu('i-des-surt'); await espera(0.8); D.depressa = null; this.vista = null; this.perDir--;
  }
  /** Mentre el llac baixa: el camí que surt del fang, l'ombra de la caseta a mig buidar, i quan és gairebé buit, la Vet. */
  private ombra = false; private ombraT = -99;
  private mentreBaixa(zona: Zona) {
    const D = this.des, B = this.bt, b = this.bruna.pos, n = this.atm.aigua.value as number, lliure = this.veus.totCallat && !this.vista && !this.negre && !this.intro && zona === 'fora';
    if (!D.obert || this.vist.has('des-fet') && this.vist.has('ombra')) return;
    if (D.baixat > SURT_PORTA + 0.1 && !this.vist.has('ombra') && !this.ombra && lliure) { void this.ombraCaseta(); return; }
    if (lliure && !this.vist.has('cami') && n < B.surtCami && Math.hypot(b.x - PRESA_C.x, b.z - PRESA_C.z) < 130) { this.vist.add('cami'); void this.veus.comenta('i-cami'); return; }
    if (lliure && !this.ombra && this.t - this.ombraT > 6 && !this.barca.muntada && D.baixat > 0.86 && !this.vist.has('des-fet')) void this.queHasFet();
  }
  /** «El desguàs no s'obre sol»: s'encén la caseta i algú mira per la finestra. Si l'Iri és a la vista, l'ombra s'atura fins que s'amaga. */
  private async ombraCaseta() {
    const B = this.bt; this.ombra = true; await this.avis('k-mant'); B.encen(true); await espera(1.2);
    let avisat = false, quieta = 0;
    for (const z of [0.2, -0.5, 0.45, 2]) {
      B.fixa = false; B.ombraA(z); while (!B.ombraArribada) await espera(0.1);
      // a cada lloc mira una estona; si veu l'Iri, no se'n va fins que s'amaga
      for (let t = 0; t < (z > 1 ? 0 : 1.6) || (z < 1 && B.veu(this.bruna.pos)); t += 0.1) {
        B.fixa = B.veu(this.bruna.pos); if (B.fixa && !this.vista) {      /* (2142: mirant les marques, l'avís s'espera) */ quieta += 0.1; if (quieta > 1.5 && !avisat && this.veus.totCallat) { avisat = true; void this.veus.comenta('i-ajup', 'v-ajup', 'i-ajup2'); } } await espera(0.1);
      }
    }
    await espera(1.5); B.encen(false); await espera(1); await this.avis('k-avaria'); if (avisat) { void this.veus.comenta('i-perpoc'); if (this.desa) decideix('vista'); }      // (si l'ha vista, a la part 3 el focus la busca més)
    this.vist.add('ombra'); this.ombra = false; this.ombraT = this.t;
  }
  /** El «Què has fet?»: per la ràdio, allà on sigui l'Iri, sense moure-la (abans se l'enduia a la barana, i semblava que el joc s'hagués recarregat:
   *  2026-12-30). Quan parla de la porta, la càmera l'ensenya des del llac i torna. Si ja hi és (1728), no cal. */
  private preguntant = false;
  private async queHasFet() {
    if (this.preguntant) return; this.preguntant = true;
    const aLaPorta = () => this.bruna.pos.distanceTo(TOCA_DESGUAS.porta) < 9;
    await this.veus.diu('v-des', 'i-des', 'v-des2', 'i-des2');
    if (aLaPorta()) await this.veus.diu('i-des-porta');
    else {
      while (this.vista || this.negre) await espera(0.2);      // (2040: amb una altra escena a mig fer, el pla de la porta se saltava, i l'Iri en parlava mirant la banda seca)
      const pla = !this.barca.muntada ? PLA_PORTA.fora : null; if (pla) this.vista = pla;
      await this.veus.diu('i-des3', 'i-des4'); if (pla && this.vista === pla) this.vista = null;
    }
    this.vist.add('des-fet'); this.preguntant = false;
  }
  // ---- Acte 4: fugir (guio.md). L'aigua torna a pujar, entra al poble, i la Llavor salta al llac a omplir-se, que és el que deia la Vet a
  // l'acte 2. Però la descàrrega cau més que mai, i la Llavor s'enfonsa. L'Iri se'n surt per la teulada de l'escola. Fi de la primera part. ----
  /** Fins on ha pujat l'aigua a l'acte 4. */
  nivell4 = 0;
  /** L'Iri no es veu (és dins la Llavor, que vola). */
  amagada = false;
  /** Per posar terra on no n'hi ha (la teulada de l'escola): ho fa main.ts, que té la física. */
  solid: ((p: THREE.Vector3, m: [number, number, number], gir: number) => void) | null = null;
  /** (2162) Una paret que només atura la gent: la càmera hi passa. */
  paret: ((p: THREE.Vector3, m: [number, number, number], gir: number) => void) | null = null;
  /** Si l'aigua surt del llac (main.ts: el pla de la riuada, i no deixar passar l'Iri on és fondo). */
  get riuada(): boolean { return this.fase === 'acte4' || this.fase === 'salt' || this.fase === 'negada'; }
  /** Si un punt és dins del llac (main.ts, amb el terreny): l'aigua de l'acte 4 tampoc no hi passa dels genolls de l'Iri (1466). */
  dinsLlac: (x: number, z: number) => boolean = () => false;
  /** L'aigua de prop (la posa main.ts), i l'escena del salt de la Llavor mentre dura. */
  estela: Estela | null = null; salto: Salt | null = null; private pasVista: ((dt: number) => void) | null = null;
  /** On ha d'anar l'Iri tota sola (main.ts hi camina), en una escena. */
  passeig: THREE.Vector3 | null = null;
  /** Fins on puja l'aigua de pressa, al pla de fora de l'acte 4 (1481). */
  private pressa = 0;
  /** (1843) Mentre es veu la porta de fora estant, l'aigua no passa d'aquí: si no, amb frases llargues, arribava a la càmera. */
  private topePla = Infinity;
  /** L'Iri ja és més enllà del poble, terra amunt, a l'acte 4: l'aigua ja pot pujar fins al final (1549). */
  private passatPoble = false;
  private async acte4() {
    this.fase = 'acte4'; this.des.tanca(); this.nivell4 = RIUADA.de; this.l.raigForca.value = RAIG.ple; this.radio = true;
    this.negre = true; await this.targeta('fugida'); this.negre = false;      // (2026-12-24) acaba d'arribar de la presa, a negre
    this.moto?.aparca(aPresa(-25.2, this.bruna.pos.y, -4.05), GIR_PRESA - Math.PI / 2 + 0.13);      // (arran de la barana d'aigües avall, amb el morro una mica obert cap a la sortida: abans era al mig del pas)
    // (1481) acaba de sortir de la presa: des del llac, l'aigua tapa la porta per on havia entrat; i després, l'Iri surt de la caseta
    const iri = this.bruna.pos.clone();
    // (1586) l'aigua tapa les fulles de la porta (presa.py: del llindar, a 7, fins a 11,1) abans que l'Iri digui que ja no hi és
    this.amagada = true; this.vista = { pos: aPresa(-9, 12.5, 38), a: aPresa(4.5, 9.2, 3), fov: 42 }; this.pressa = this.topePla = 11.6;
    const t0 = tempsJoc(); await espera(0.8); while (this.nivell4 < 11.5 && tempsJoc() - t0 < 8000) await espera(0.1);
    await this.veus.diu('pr-final', 'pr-final2'); await espera(0.4); await this.veus.diu('pr-final3'); this.topePla = Infinity;
    // (la porta de la caseta és a la cara de ponent, al costat de la finestra: lloc.ts) surt per la porta i s'allunya un parell de passes
    this.bruna.teletransporta(aPresa(-21.15, iri.y, 1.5)); this.bruna.rumb = GIR_PRESA - Math.PI / 2; this.amagada = false; this.passeig = aPresa(-23.6, iri.y, 2.6);
    this.vista = { pos: aPresa(-28, iri.y + 2.1, 4.6), a: aPresa(-21, iri.y + 1.1, 1.0), fov: 45 }; await espera(3.4); this.vista = null; this.passeig = null; this.camaA = aPresa(-28, iri.y, -3.6);      // (cap a la moto i la sortida: si no, la moto li queda a l'esquena)
    this.a4Parla = true; await espera(1.5); if (this.persec) { for (const f of [660, 550, 440]) { this.so.to(f, f, 0.5, 0.22); await espera(0.32); } for (const l of ['k-a4', 'k-a4b', ...(this.vist.has('aqua-aturada') ? ['k-a4-aqua'] as const : []), 'i-pe-boira'] as const) if (!this.vist.has('pe-inici')) await this.veus.diu(l); }      // (si ja és a la moto, la Kessel passa a parlar de la moto)
    else await this.avis('k-a4', 'k-a4b', ...(this.vist.has('aqua-aturada') ? ['k-a4-aqua'] as const : []));      // (si va aturar Aqua a la presa, la Kessel ho ha notat: l'aigua torna més de pressa)
    await espera(0.8); for (const l of ['v-a4', 'i-a4', 'v-a4c'] as const) if (!this.vist.has('pe-inici')) await this.veus.diu(l);      // (si ja la persegueixen, la conversa no la destorba)
    this.a4Parla = false;
  }
  private a4Parla = false;
  /** Converses que han de venir després d'una pausa: mentre n'hi ha cap, no es desa. Si no, qui tancava durant la pausa se les perdia (1909). */
  private perDir = 0;
  /** Cada fotograma de l'acte 4: l'aigua puja, però si l'Iri hi és a dins, no li passa dels genolls (puja quan se'n va). I el que es diu pel camí. */
  private puja(dt: number, zona: Zona) {
    const b = this.bruna.pos, abans = this.nivell4;
    if (this.fase === 'acte4') {
      const aigua = zona === 'fora' && (costatLlac(b.x, b.z) || this.dinsLlac(b.x, b.z)) && b.y < this.nivell4 + 1.5, sostre = aigua ? b.y + RIUADA.peus : Infinity;
      // (1549) mentre no ha passat el poble, l'aigua no passa dels genolls al camí ni a la plaça (15): a peu i sense pressa, sempre s'arriba a la nau
      if (!this.passatPoble && b.y > RIUADA.passat && Math.hypot(b.x - NAU.x, b.z - NAU.z) < Math.hypot(POBLE.x - NAU.x, POBLE.z - NAU.z) - 40) this.passatPoble = true;
      const tope = this.passatPoble ? RIUADA.fi : RIUADA.cami;
      let n = this.nivell4 + dt * (RIUADA.fi - RIUADA.de) / (RIUADA.segons * (this.vist.has('aqua-aturada') ? 0.75 : 1) / this.pressaAigua); if (n > sostre) n = Math.max(this.nivell4, sostre); this.nivell4 = Math.max(Math.min(this.nivell4, RIUADA.fi), Math.min(n, tope));
    }
    // (1844) en moto s'arriba al poble abans que l'aigua: puja segons per on va, i la plaça sempre es nega mentre hi passa
    if (this.fase === 'acte4' && this.moto?.muntada && !this.vista) { const d = Math.hypot(b.x - POBLE.x, b.z - POBLE.z), vol = THREE.MathUtils.lerp(15.3, 12.6, THREE.MathUtils.smoothstep(d, 45, 290)); if (vol > this.nivell4) this.nivell4 = Math.min(vol, this.nivell4 + dt * 0.3); }
    if (this.pressa > this.nivell4) this.nivell4 = Math.min(this.pressa, this.nivell4 + dt * 1.5); else this.pressa = 0;
    this.nivell4 = Math.min(this.nivell4, this.topePla);
    this.atm.nivell = this.nivell4; this.atm.aigua.value = this.nivell4;
    if (this.fase !== 'acte4' || this.veus.parlant || this.vista) return;
    const passa = (h: number) => abans < h && this.nivell4 >= h, prop = (p: { x: number; z: number }, r: number) => Math.hypot(b.x - p.x, b.z - p.z) < r;
    if (this.nivell4 >= 12.1 && !this.a4Parla && !this.vist.has('k-nivell')) { this.vist.add('k-nivell'); void this.avis('k-nivell'); }      // (si l'aigua hi passa durant el pla de la porta, 1586, el diu després)
    if (passa(16.95)) void this.avis('k-a4-previst');
    if (this.nivell4 > 15.05 && !this.vist.has('a4-placa') && prop(POBLE, 70)) { this.vist.add('a4-placa'); void this.veus.comenta(this.vist.has('aqua-aturada') ? 'i-a4-placa-aqua' : 'i-a4-placa'); }
    else if (this.nivell4 > 15.3 && !this.vist.has('a4-escola') && prop(ES.centre, 30)) { this.vist.add('a4-escola'); void this.veus.comenta('i-a4-escola'); }
  }
  /** Els trajectes llargs (nau–poble, poble–presa): una frase a mig camí, un sol cop cada una (1474). */
  /**
   * (1793) El guió del camí (VIES), caminant o en bici pels trajectes llargs: de la presa al poble, del poble a la presa, o de la presa a la barca. Lluny de
   * tot el que es toca, amb una estona de silenci abans (i entre l'una i l'altra, prou camí). L'ordre és sempre el mateix, sigui quin sigui el trajecte.
   */
  private parlatT = 0; private viaT = -1e9; /** La guarda del llac ja passa, i l'Iri encara n'ha de dir alguna cosa. */ private guardaDiu = false;
  private pelViatge(b: THREE.Vector3) {
    if (this.veus.parlant || this.veus.triant.length) { this.parlatT = this.t; return; }
    const F = this.fase, bici = this.bici.muntada, rumb = bici ? this.bici.rumb : this.bruna.rumb, mira = (a: number, d: number) => this.dinsLlac?.(b.x + Math.sin(rumb + a) * d, b.z + Math.cos(rumb + a) * d),
      g = { bici, llacPle: !this.des.obert && !this.vist.has('des-fet'), veuLlac: [-0.5, -0.25, 0, 0.25, 0.5].filter((a) => [60, 110, 170, 240].some((d) => mira(a, d))).length >= 2 };      // (2092) «Miro el llac», només si el té al davant
    if (!this.radio || !(F === 'goma' || F === 'acte3' || F === 'porta' && this.vist.has('des-fet')) || this.barca.muntada || this.guardaDiu || this.passada?.activa && !this.passada.lluny || this.ombra || this.negre || this.finalT >= 0) return;
    const lluny = (x: number, z: number, d: number) => Math.hypot(b.x - x, b.z - z) > d, va = bici ? Math.abs(this.bici.v) > 1 : Math.hypot(this.bruna.vel.x, this.bruna.vel.z) > 1;
    if (!va || this.t - this.parlatT < (bici ? SILENCI.bici : SILENCI.peu) || !lluny(NAU.x, NAU.z, 40) || !lluny(POBLE.x, POBLE.z, 70) || !lluny(300, -215, 75)) return;
    const id = (F === 'goma' ? CAMI_GOMA : CAMI_DESGUAS).find((x) => !this.vist.has(x) && (VIES[x].si?.(g) ?? true)); if (!id) return;
    this.viaT = this.parlatT = this.t; const V = VIES[id], l = V.l(this.vist); if (V.kessel) { this.vist.add(id); void this.avis(...l); } else this.veu(id, ...l);
  }
  private pelCami(b: THREE.Vector3, zona: Zona) {
    if (zona === 'fora' && !this.vista) this.pelViatge(b);
    if (this.t - this.viaT < 25) return;      // (1793) entre línia i línia no parla ningú: una frase del camí hi entrava i tallava la conversa
    if (zona !== 'fora' || this.passada?.activa || !this.veus.totCallat || this.tallant || this.vista || this.bici.muntada && this.fase !== 'antena' && this.fase !== 'goma' && this.fase !== 'poble') return;
    const dN = Math.hypot(b.x - NAU.x, b.z - NAU.z), dP = Math.hypot(b.x - POBLE.x, b.z - POBLE.z), entre = dN > 30 && dP > 30 && dN + dP < Math.hypot(NAU.x - POBLE.x, NAU.z - POBLE.z) * 1.25;
    const torna = this.sobre.has('bona') || this.sobre.has('seca');
    if (entre && this.fase === 'poble' && !torna && !this.vist.has('cami1')) this.veu('cami1', 'i-cami1');
    else if (entre && this.fase === 'poble' && torna && !this.vist.has('cami2')) this.veu('cami2', 'i-cami2');
    else if ((this.fase === 'antena' || this.fase === 'goma') && dP > 120 && b.x > 90 && Math.hypot(b.x - 300, b.z + 215) > 90 && !this.vist.has('cami3') && (!this.radio || this.t - this.parlatT > SILENCI.bici)) this.veu('cami3', 'i-cami3');
  }
  /** Amb la vàlvula del ganxo, la Llavor no engega a la primera: dues vegades tus i s'apaga, mentre l'aigua puja. */
  private tus() {
    this.tos++; this.so.to(60, 120, 0.7, 0.22); despres(() => this.so.cop(70, 0.6, 0.4), 700);
    void this.veus.comenta(this.tos === 1 ? 'i-a4-tus' : 'i-a4-tus2');
  }
  /** A la nau: un salt fins al llac per omplir-se. La descàrrega cau més que mai, i la Llavor s'enfonsa davant de l'escola (salt.ts). */
  private async salt() {
    this.fase = 'salt'; const N = this.l.nau.obj, b = this.bruna, V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
    await this.veus.diu('i-a4-nau', 'v-a4-salt', 'i-a4-salt');
    this.negre = true; await espera(0.8);
    const nivell = () => this.nivell4, t = TEULADA(), paret = V(Math.sin(GIR_ESCOLA), 0, Math.cos(GIR_ESCOLA)), proa = V(paret.z, 0, -paret.x).multiplyScalar(paret.x < 0 ? -1 : 1), al = (p: number, q: number, y: number) => t.clone().addScaledVector(paret, p).addScaledVector(proa, q).setY(y);      // (davant de l'escola: enfora de la paret, i al llarg)
    const X = this.salto = new Salt(this.escena!, N, b, this.so, this.estela!, nivell, this.superficie), n0 = this.nivell4, r = V(-210, 0, -265);
    { const runa = (N.parent ?? N).getObjectByName('runa') as THREE.Mesh | undefined; if (runa) X.corda = Corda.de(runa, X.ganxo, this.escena!, this.superficie); }
    const O = new Onada(this.escena!, this.atm, r, t); O.posa(100, 0.021, 5);      // (que es compili ara, amb la pantalla en negre)
    this.vista = X.vista; await espera(0.6);
    // l'Iri tanca la bombolla, engega i s'arrenca del solc
    O.posa(0, 0, 0); this.negre = false; await X.tanca();
    // el vol, tot seguit: del turó al poble, voltant per llevant, i arriba planejant fins al costat de l'escola
    const de = X.pos.clone(), amarra = al(ARRAN + 1.6, 0.5, n0 + 0.35), cami = new THREE.CatmullRomCurve3([de, de.clone().add(V(-1.6, 3.2, -5)), de.clone().add(V(-4, 9, -30)), V(-26, 60, 150), V(24, 52, 84), V(60, 40, 34), al(ARRAN + 3.2, -46, n0 + 13), al(ARRAN + 2, -22, n0 + 5), al(ARRAN + 1.7, -8, n0 + 1.5), amarra], false, 'centripetal'); cami.arcLengthDivisions = 600;
    await X.arrenca(cami);
    // (1789) coixa, a mig vol la vàlvula del ganxo s'encalla: els motors callen, la Llavor cau i no tornen fins que l'Iri li dona un cop
    await X.vola(cami, 74, this.vist.has('coixa') ? { calla: () => { this.so.cop(70, 0.8, 0.5); this.so.to(170, 38, 1.6, 0.25); this.veus.talla(); void this.veus.diu('i-a4-cau'); despres(() => { this.veus.talla(); void this.veus.diu('v-a4-cau'); }, 1500); }, torna: () => { this.so.cop(320, 0.5, 0.6); this.so.to(45, 190, 1.2, 0.28); } } : null);
    const c = al(ARRAN + 10.5, 9, n0 + 1.9); await X.amara(cami, c);
    // la descàrrega cau més que mai, i en ve una onada que la clava contra la paret: tot en un sol pla, que volta la nau fins que té el raig al fons
    const fora = paret, volta = new THREE.CatmullRomCurve3([c.clone(), al(ARRAN + 13, 0, n0 + 2.1), al(ARRAN + 9.4, -8.6, n0 + 2.4)], false, 'centripetal'); let cop: Promise<unknown> | null = null;
    await X.onada(O, al(ARRAN, 0.5, 0), fora, proa, volta, (k) => { this.l.raigForca.value = THREE.MathUtils.lerp(RAIG.ple, 1.6, k); if (k > 0.05) cop ??= this.avis('k-a4-cop'); }, (k) => { this.nivell4 = THREE.MathUtils.lerp(n0, RIUADA.cop, k); });
    // l'Iri obre la bombolla i salta a la teulada, que li queda a tocar (no sap nedar); vista des de la teulada, de cara al morro
    this.solid?.(t, [6.8, 0.06, 3.8], GIR_ESCOLA); const v = X.vista, ull = al(0.6, 5.6, t.y + 2.5), mira1 = al(4.4, 0.7, t.y + 0.5), mira0 = V(0, 0, 0);
    v.pos.copy(ull); v.a.copy(mira1); v.fov = 50;
    // (a l'alçada justa del terrat, més els 3 cm del controlador: una mica més avall, els peus hi pujaven sols i es quedava amb els genolls doblegats)
    const cau = al(2.6, 0.9, t.y + 1.5), toc = this.mon?.castRay(new RAPIER.Ray(cau, { x: 0, y: -1, z: 0 }), 3, true, RAPIER.QueryFilterFlags.EXCLUDE_SENSORS); cau.y = Math.max(t.y + 0.06, toc ? cau.y - toc.timeOfImpact : -Infinity) + 0.03;
    const iri = X.fuig(cau); void X.clavada(8); await iri.salta;
    // i amb l'empenta del salt la Llavor se separa de la paret i s'enfonsa; la càmera es queda amb ella
    mira0.copy(X.pos).setY(this.nivell4 + 0.2); const lluny = al(ARRAN + 9, -14, this.nivell4 + 0.4), ull2 = al(0.2, 6.4, t.y + 2.9); let te = 0;
    { const seg = this.pasVista = (dt) => { te += dt; const e = THREE.MathUtils.smoothstep(te, 0.5, 2.6); v.a.lerpVectors(mira1, mira0, e); v.pos.lerpVectors(ull, ull2, e); }; await X.enfonsa(paret); if (this.pasVista === seg) this.pasVista = null; } X.amaga(); O.treu(); ull.copy(ull2);
    // queda l'aigua que bull, i l'Iri tota sola; a poc a poc, la mirada se'n va cap al llac
    void X.fes(26, (k) => { const e = THREE.MathUtils.smoothstep(k, 0.06, 0.5); v.a.lerpVectors(mira0, lluny, e); v.pos.copy(ull).add(V(0, 0.15 * e, 0)); });
    await cop; await iri.fet; await espera(2.2); await this.avis('k-a4-antena'); await this.veus.diu('i-a4-vet', 'v-a4-tall'); this.radio = false; this.so.cop(90, 0.4, 0.3);
    await espera(1.2); await this.veus.diu('i-a4-fi'); await espera(2);
    this.negre = true; this.acabaTram('acte4'); await espera(1); this.acabat = true;
  }
  /** La roda i la fulla de llevant de la porta de la presa (zones.ts). */
  portaP: { roda: THREE.Object3D; fulla: THREE.Object3D } | null = null;
  private async entraPresa() {
    // (2006) es veu girar la roda, amb les mans a sobre, i com la fulla comença a cedir; llavors, el fos
    const P = this.portaP, parla = this.veus.diu('i-porta-presa', 'v-porta-presa', 'i-porta-presa2'); this.perDir++;
    if (P) {
      const mou = async (dura: number, fes: (k: number) => void) => { const t0 = this.t; while (this.t - t0 < dura) { const k = (this.t - t0) / dura; fes(k * k * (3 - 2 * k)); await espera(0.016); } fes(1); };
      this.vista = { pos: aPresa(2.75, 9.55, 6.6), a: aPresa(5.6, 8.85, 3.2), fov: 48 }; this.posaMans(P.roda, aPresa(4.97, 8.62, 3.2), 2.7); this.so.cop(420, 0.5, 0.35);
      await mou(2.6, (k) => { P.roda.rotation.z = 1.45 * k; }); this.so.cop(180, 0.9, 0.4); this.so.to(70, 48, 1.6, 0.2);
      await mou(1.7, (k) => { P.fulla.rotation.y = -0.4 * k; }); await espera(0.3);
    }
    this.negre = true; await parla; this.perDir--; this.acabaTram('desguas'); await espera(0.6); this.aDins = true; this.acabat = true;
  }
  /** Dalt de la presa: no cal per acabar, però explica què s'hi feia. */
  private fePresa(a: (id: string, nom: Accio['nom'], on: THREE.Vector3, zona: Zona, si: () => boolean, fes: () => void, abast: number, m: Caixa['m'], gir: number, c?: THREE.Vector3) => unknown) {
    a('caseta', 'caseta', aPresa(-12.2, 24.9, -0.4), 'fora', () => !this.ombra, () => this.veu('caseta', 'i-caseta', 'i-caseta2'), 2.1, [0.25, 0.76, 1.31], GIR_PRESA, aPresa(-12.2, 25.45, -0.4));
    a('comporta', 'comporta', aPresa(-29, 23.8, 3.28), 'fora', () => true, () => { this.so.cop(220, 0.3, 0.4); this.veu('comporta', 'i-comporta', 'i-comporta2'); }, 2.2, [0.5, 0.5, 0.14], GIR_PRESA, aPresa(-29, 23.8, 3.3));
    a('vall', 'vall', aPresa(5.5, 24.3, 4.8), 'fora', () => true, () => this.veu('vall', ...(this.fase === 'acte4' ? ['i-vall-puja', 'i-vall-puja2'] as const : (this.atm.aigua.value as number) < 9 ? ['i-vall-baix', 'i-vall-baix2'] as const : ['i-vall', 'i-vall2', 'i-vall3', ...(this.vist.has('caseta') ? ['i-vall4' as const] : [])] as const)), 1.9, [1.15, 0.12, 0.2], GIR_PRESA, aPresa(5.5, 24.5, 4.95));
  }

  /** L'antena. Abans del segon acte només es mira: encara no se sap que faci falta. */
  private feAntena(a: (id: string, nom: Accio['nom'], on: THREE.Vector3, zona: Zona, si: () => boolean, fes: () => void, abast: number, m: Caixa['m'], gir: number, c?: THREE.Vector3) => unknown) {
    const A = this.ant, P = (k: keyof typeof TOCA) => { const [x, y, z] = TOCA[k]; return aPresa(x, y, z); }, ara = () => this.fase === 'antena', G = GIR_PRESA;
    a('antena', 'antena', aPresa(41.4, 24.2, -3.1), 'fora', () => !ara() && this.fase !== 'connecta', () => this.veu('antena', this.vist.has('connectada') || ['acte3', 'porta', 'acte4'].includes(this.fase) ? 'i-antena-feta' : 'i-antena'), 2.2, [0.72, 3.1, 0.72], G, aPresa(42.4, 26.3, -3.7));      // (2139: la torre sencera, i no mitja torre i mig quadre)
    const entra = (obre: boolean) => { A.entra = obre; this.posaMans(A.peca('roda'), aPresa(36.6, 24.47, -3.23), 1.3); this.so.cop(700, 0.5, 0.25); if (obre) void this.veus.comenta(A.purga ? 'i-entra-purga' : 'i-entra'); };
    a('rodaObre', 'rodaObre', P('roda'), 'fora', () => ara() && !A.entra, () => entra(true), 1.7, [0.28, 0.28, 0.12], G);
    a('rodaTanca', 'rodaTanca', P('roda'), 'fora', () => ara() && A.entra && !A.corrent, () => entra(false), 1.7, [0.28, 0.28, 0.12], G);
    const purga = (obre: boolean) => { A.purga = obre; this.posaMans(A.peca('purga'), aPresa(37.7, 24.22, -3.5), 0.6); this.so.cop(1300, 0.12, 0.3); if (!obre) void this.veus.comenta(A.entra ? 'i-purga-puja' : 'i-purga'); };
    a('purgaTanca', 'purgaTanca', P('purga'), 'fora', () => ara() && A.purga, () => purga(false), 1.6, [0.14, 0.2, 0.14], G);
    a('purgaObre', 'purgaObre', P('purga'), 'fora', () => ara() && !A.purga && !A.corrent, () => purga(true), 1.6, [0.14, 0.2, 0.14], G);
    a('palanca', 'palanca', P('palanca'), 'fora', () => ara() && !A.corrent && !A.empenyent, () => {
      // (1886) l'empeny amunt amb les dues mans, i el corrent ve quan és a dalt; sense pressió, cedeix una mica i torna
      const plena = A.plena; this.posaMans(A.peca('palanca'), aPresa(40.6, 24.17, -3.27), plena ? 0.75 : 0.45);
      void A.empeny(!plena).then(() => {
        if (!plena) { this.vist.add('senseCorrent'); this.so.cop(400, 0.1, 0.4); void this.veus.comenta(A.entra && !A.purga ? 'i-palanca-aviat' : 'i-palanca-no'); return; }
        A.corrent = true; this.so.cop(250, 0.25, 0.6); this.so.to(48, 96, 1.6, 0.2); void this.veus.comenta('i-corrent'); if (!A.falten) void this.connecta();
      });
    }, 1.7, [0.17, 0.26, 0.2], G);
    a('maneta', 'maneta', P('maneta'), 'fora', () => ara() && !A.girant, () => this.giraPlat(), 1.8, [0.2, 0.4, 0.2], G); Object.assign(this.accions.at(-1)!, { ja: true, lloc: () => A.davant });
  }
  /** L'escola. Es pot trobar i buidar quan es vulgui; la goma només s'arrenca quan se sap que cal (el dipòsit perd). */
  private feEscola(a: (id: string, nom: Accio['nom'], on: THREE.Vector3, zona: Zona, si: () => boolean, fes: () => void, abast: number, m: Caixa['m'], gir: number, c?: THREE.Vector3) => unknown) {
    const E = this.esc, G = GIR_ESCOLA, dins = () => E.dins(this.bruna.pos), fora = () => !dins(), P: Caixa['m'] = [0.65, 1.1, 0.12];
    a('escola', 'escola', FINESTRA_AULA, 'fora', () => fora() && !E.oberta, () => { if (E.aigua > 0.5) this.veu('escola', 'i-escola', 'i-escola2', 'i-escola3'); else this.veu('escola', 'i-escola'); }, 2, [0.85, 0.78, 0.2], G);
    a('portaAula', 'portaFora', ES.porta, 'fora', () => !E.oberta && fora(), () => {
      if (E.aigua > 0) { this.so.cop(120, 0.25, 0.5); const l = this.vist.has('escola') ? 'i-porta-aula0' as const : 'i-porta-aula' as const; if (this.fuita) this.veu('portaAula', l, 'i-porta-aula2'); else this.veu('portaAula0', l); return; }      // (1929: si ja ha mirat per la finestra, sap què l'empeny)
      E.obre(); this.so.cop(180, 0.6, 0.5); this.so.to(300, 180, 0.9, 0.08); this.veu('aulaOberta', 'i-aula');
    }, 1.8, P, G);
    a('gomaAula', 'gomaAula', ES.porta, 'fora', () => E.oberta && E.goma && this.fuita, () => {
      E.goma = false; this.sobre.add('goma'); this.pintaSobre(); this.so.cop(350, 0.7, 0.5); this.acabaTram('escola');
      if (this.vist.has('connectada')) void this.veus.diu('i-goma-aula', 'i-ells', 'v-serveix', 'i-aguantat'); else this.veu('gomaAula', 'i-goma-aula', 'i-aguantat');
    }, 1.8, P, G); this.accions.at(-1)!.ma = aEsc(-2.535, 1.2, 3.97);      // (1885: la goma és al marc, i no al buit de la porta)
    // (1885) entre la pica i el mur no s'hi pot acostar de qualsevol manera: per un cap o per l'altre, i si és a l'altra banda de la pica, voltant-la
    const local = (p: THREE.Vector3) => p.clone().sub(aEsc(0, 0, 0)).applyAxisAngle(new THREE.Vector3(0, 1, 0), -G), cap = () => (local(this.bruna.pos).z < 1.4 ? -1 : 1), llanta = () => aEsc(7.42, 1, 1.4 + cap() * 0.1);
    const llocRoda = () => { const q = local(this.bruna.pos), s = cap(), on = aEsc(7.34, 0, 1.4 + s * 0.83); return q.x > 8.3 && Math.abs(q.z - 1.4) < 0.95 ? [aEsc(9, 0, 1.4 + s * 1.05), on] : on; };
    // (2034) mentre la gira, des de l'altra banda de la pica: amb la càmera d'esquena i la paret al costat, no es veia ni la roda ni per on se'n va l'aigua
    const mira = async () => { const v = this.vista = { pos: aEsc(10.3, 2.15, 1.4 + cap() * 2.6), a: aEsc(7.9, 0.75, 1.5), fov: 50 }; this.perDir++; await espera(3.4); this.perDir--; if (this.vista === v) this.vista = null; };
    const roda = (obre: boolean) => { E.roda = obre; this.posaMans(E.peca('volant'), llanta(), 1.45); this.so.cop(650, 0.5, 0.3); void mira(); if (obre) this.parlaAigua(); };
    // (1601) la roda, alta damunt del canal: 2 m, que s'abasti també des del canal (abans només des de la banda de llevant)
    a('rodaAula', 'rodaAula', ES.volant, 'fora', () => fora() && !E.roda && E.aigua > 0, () => roda(true), 2.0, [0.24, 0.12, 0.24], G); Object.assign(this.accions.at(-1)!, { lloc: llocRoda, ma: llanta });
    a('rodaAulaT', 'rodaAulaT', ES.volant, 'fora', () => fora() && E.roda && E.aigua > 0, () => roda(false), 2.0, [0.24, 0.12, 0.24], G); Object.assign(this.accions.at(-1)!, { lloc: llocRoda, ma: llanta });
    for (const k of ['carrer', 'horts'] as const) for (const puja of [true, false])
      a(k + (puja ? 'Puja' : 'Baixa'), k === 'carrer' ? (puja ? 'compPuja' : 'compBaixa') : puja ? 'compPujaH' : 'compBaixaH', ES[k], 'fora', () => fora() && E.comporta[k] !== puja, () => { E.comporta[k] = puja; this.posaMans(E.peca(`comp_${k}`), ES[k].clone().setY(ES[k].y + (puja ? 0.03 : 0.33)), 0.6); this.so.cop(240, 0.35, 0.4); if (E.roda) this.parlaAigua(); else if (k === 'horts' && puja) this.veu('compHorts', 'i-comp-horts'); else if (k === 'carrer' && !puja) this.veu('compCarrer', 'i-comp-carrer'); }, 1.5, k === 'carrer' ? [0.3, 0.5, 0.1] : [0.1, 0.5, 0.3], G);
    a('planta', 'planta', ES.planta, 'fora', () => true, () => { if (this.desa) decideix('planta'); this.veu('planta', ...(E.alsHorts > 0.5 ? ['i-planta3'] as const : ['i-planta', 'i-planta2'] as const)); }, 1.9, [0.4, 0.6, 0.4], G);
    a('pissarra', 'pissarra', ES.pissarra, 'fora', dins, () => this.veu('pissarra', 'i-pissarra', 'i-pissarra2', 'i-pissarra3'), 2.9, [0.1, 0.75, 2.1], G);
    a('marcaAula', 'marcaAula', ES.marca, 'fora', dins, () => this.veu('marcaAula', 'i-marca', 'i-marca2', 'i-marca3'), 2.2, [1.7, 0.2, 0.06], G);
  }
  /** Cap on se'n va l'aigua de l'aula: es diu quan s'obre o quan canvia. */
  private parlaAigua() {
    const E = this.esc, { carrer, horts } = E.comporta; if (E.aigua <= 0) return;
    void this.veus.comenta(carrer && horts ? 'i-mig' : carrer ? 'i-carrer' : horts ? 'i-horts' : 'i-enlloc');
    if (this.desa) { decideix('horts', horts && !carrer); decideix('carrer', carrer && !horts); }      // (la decisió de l'escola: la part 3 i l'epíleg ho recorden)
  }
  /** (1545) Com arriba el senyal de la Vet, de 0 a 1, mentre l'Iri és a la manovella amb corrent (sense so també es veu quantes voltes falten); null si no. */
  get senyalPlat(): number | null {
    const A = this.ant, [x, y, z] = TOCA.maneta; if (this.fase !== 'antena' || !A.corrent || this.bruna.pos.distanceTo(aPresa(x, y, z)) > 4) return null;
    return (8 - A.falten) / 8;
  }
  private giraPlat() {
    const A = this.ant, volta = A.gira(this.bruna); for (let i = 0; i < 6; i++) despres(() => this.so.cop(1800, 0.03, 0.16), 450 + i * 200);      // (l'agafa i la gira)
    void volta.then(() => this.haGirat());      // (1882) el senyal i el que diu la Vet, quan la volta s'acaba
  }
  private haGirat() {
    const A = this.ant; if (this.fase !== 'antena') return;
    if (!A.corrent) { this.vist.add('senseCorrent'); void this.veus.comenta('i-maneta-res'); return; }
    if (!A.falten) void this.connecta(); else if (A.falten <= 3) void this.veus.comenta(({ 3: 'v-plat3', 2: 'v-plat2', 1: 'v-plat1' } as const)[A.falten as 1]); else void this.veus.comenta('i-plat-res');
  }

  // ---- Les pistes ----
  /** On s'ha d'anar ara. Una cosa cada vegada, i mai per endavant. */
  pista(zona: Zona): Pista | null {
    if (this.finalT >= 0 || this.acabat) return null;
    if (this.p3) return this.veus.triant.length ? { text: 'respon', on: null } : this.p3.pista();
    const { nau, poble, casa } = this.l, v = this.vist, p = this.bruna.pos, aLaNau = Math.hypot(p.x - NAU.x, p.z - NAU.z) < 16, sostre = nau.centre.clone().setY(nau.centre.y + 2);
    // de dins estant, per on s'ha de passar per arribar a l'altra habitació o a fora
    const passa = new THREE.Vector3(CASA.x + 0.8, CASA.y + 1.2, CASA.z + 0.9), porta = casa.portaCasa.mesh.position.clone().add(new THREE.Vector3(0.55, 1.1, 0));
    const a = (z: Zona, on: THREE.Vector3) => (zona === z || zona === 'fora' ? on : passa), surt = () => (zona === 'taller' ? passa : porta);
    if (this.veus.triant.length && !(this.fase === 'conversa' && this.veus.triant[0] === 'nose')) return { text: this.veus.triant.includes('motor-f') ? (v.has('bomba') ? 'responFletxa' : 'responFletxa0') : 'respon', on: null };      // (2002)
    if (this.passada?.deRonda && this.rondaDita && zona === 'fora' && this.passada.grup.position.distanceTo(this.bruna.pos) < 165) return { text: 'ronda', on: null };
    switch (this.fase) {
      case 'nau': case 'conversa': {
        const que = ([['gira', nau.engega], ['cremat', nau.motor], ['agulla', nau.agulla], ['diposit', nau.diposit]] as const).find(([k]) => !v.has(k));
        if (aLaNau && !que && !this.veus.totCallat) return { text: 'escolta', on: null };      // (2002: entre resposta i resposta)
        return aLaNau ? { text: que ? `toca-${que[0]}` : 'espera', on: que?.[1] ?? null } : { text: 'nau', on: sostre };      // què falta tocar, en concret (1379)
      }
      case 'treu': return { text: 'treu', on: nau.agulla };
      case 'munta': return { text: 'munta', on: nau.agulla };
      case 'engega': return { text: 'engega', on: nau.engega };
      case 'poble': if (this.passada?.activa && !this.passada.lluny && !this.passada.deRonda) { const obert = v.has('portaOberta'); return { text: zona !== 'fora' ? 'passadaDins' : obert ? 'passada' : 'passada0', on: zona === 'fora' && obert ? porta : null }; } break;      // (1895: amb el baldó posat, a dins no hi pot entrar)
      case 'goma': return this.pistaGoma(p, nau.forat);
      case 'antena': {
        if (this.sobre.has('goma') && aLaNau) return { text: 'tapa', on: nau.forat };
        if (p.distanceTo(ES.centre) < 26 && (this.esc.roda || this.vist.has('portaAula')) && this.fuita && this.esc.goma) return this.pistaGoma(p, nau.forat);
        const A = this.ant, P = (k: keyof typeof TOCA) => { const [x, y, z] = TOCA[k]; return aPresa(x, y, z); }, m = aPresa(40, 24.5, -3);
        if (Math.hypot(p.x - m.x, p.z - m.z) > 14 || p.y < 20) {
          if (this.valBici(p, m)) return { text: 'bici', on: this.bici.on };
          return { text: 'antena', ...this.ruta(p, 1, aPresa(42.4, 29.5, -3.7)) };
        }
        if (A.corrent) return { text: 'plat', on: P('maneta') };
        if (A.plena) return { text: 'palanca', on: P('palanca') };
        if (!A.entra) return v.has('senseCorrent') ? { text: 'entra', on: P('roda') } : { text: 'maneta', on: P('maneta') };      // (1928) primer l'antena: fins que no se sap que no té corrent, l'aigua no ve a tomb
        return A.purga ? { text: 'purga', on: P('purga') } : { text: 'omple', on: null };
      }
      case 'acte3': {
        const D = this.des, m = TOCA_DESGUAS.palanca; if (Math.hypot(p.x - m.x, p.z - m.z) > 14 || p.y < 20) return this.valBici(p, m) ? { text: 'bici', on: this.bici.on } : { text: 'desguasPresa', ...this.ruta(p, 1, m) };
        return D.equilibrat ? { text: 'desObre', on: m } : D.omple ? { text: 'omple', on: null } : this.vist.has('desGruny') ? { text: 'desIguala', on: TOCA_DESGUAS.roda } : { text: 'desPalanca', on: m };      // (de la comporta no en sap res fins que la palanca no gruny)
      }
      case 'acte4': if (this.persec?.perill) { const m = this.moto; if (m?.crida) return { text: 'peSalta', on: null };
        // (1945) dalt de la presa, per on se'n surt; al llac, cap a la boira que li queda al davant, i al final l'escola
        if (dePresa(p) && m?.hiEs && !m.muntada && Math.hypot(m.pos.x - p.x, m.pos.z - p.z) < 40) return { text: 'peAlaMoto', on: m.on };
        if (dePresa(p)) return { text: 'peSurt', on: this.ruta(p, -1, sostre).on };
        const boira = p.z < -120 ? BANCS.find(([x]) => x < p.x - 4) : undefined;
        // (2001) a peu: la moto, si és allà mateix; i de la paret, només se'n parla si n'hi ha (al poble)
        if (m?.hiEs && !m.muntada && !m.aLAigua && Math.hypot(m.pos.x - p.x, m.pos.z - p.z) < 40) return { text: 'peAlaMoto', on: m.on };
        return { text: m?.muntada ? 'peMoto' : Math.hypot(p.x - POBLE.x, p.z - POBLE.z) < 60 || aLaNau ? 'pePeu' : 'peCamp', ...(aLaNau ? { on: sostre } : m?.muntada && boira ? { on: new THREE.Vector3(boira[0], p.y + 1, boira[1]) } : Math.hypot(p.x - POBLE.x, p.z - POBLE.z) > 60 && p.z < -60 ? { on: ES.centre } : this.ruta(p, -1, sostre)) }; }
        { const m = this.moto; if (!aLaNau && m?.hiEs && !m.muntada && !m.aLAigua && Math.hypot(m.pos.x - p.x, m.pos.z - p.z) < 60 && Math.hypot(p.x - NAU.x, p.z - NAU.z) > 120) return { text: 'a4Moto', on: m.on }; }      // (2001)
        return !aLaNau ? { text: this.nivell4 > 15.05 ? 'a4Nau2' : 'a4Nau', ...this.ruta(p, -1, sostre) } : v.has('a4-casc') ? { text: 'a4Engega', on: nau.engega } : { text: 'a4Casc', on: this.cascOn() };
      case 'salt': return null;
      case 'porta': {
        if (this.vista) return null;
        if (this.ombra && this.bt.encesa && this.veus.dites.includes('i-ajup') && Math.hypot(p.x - 300, p.z + 215) < 90) return { text: 'amaga', on: aPresa(DARRERE_PILA.x, DALT + 0.1, DARRERE_PILA.z) };
        // (2000) les marques, mentre sigui dalt de la presa i no se n'hagi anat, encara que la Vet ja hagi preguntat
        if (!this.vist.has('marques') && (this.atm.aigua.value as number) < 10.5 && p.y > 21 && Math.hypot(p.x - 268, p.z + 242) < 62) return { text: 'marques', on: this.onMarques };
        if (!this.vist.has('des-fet')) return { text: 'baixa', on: null };
        // l'escala de la porta s'acaba dins l'aigua: cal la barca (1395)
        // (1603) ja baixada de la barca a l'escala (6,2), amunt; i dalt del replà (6,95), la roda: abans, al peu de l'escala encara deia «remo», i dalt, «amunt»
        if (!this.barca.muntada && p.y > MITGES - 0.3 && p.y < DALT - 3 && Math.hypot(p.x - TOCA_DESGUAS.porta.x, p.z - TOCA_DESGUAS.porta.z) < 14 && (p.y > 6.5 || p.distanceTo(ESCALA_AIGUA) < 4 || Math.hypot(this.barca.pos.x - ESCALA_AIGUA.x, this.barca.pos.z - ESCALA_AIGUA.z) < 6)) return { text: p.y > 6.75 ? 'portaRoda' : 'portaPresa', on: TOCA_DESGUAS.porta };      // (ja al replà: la roda, 1555)
        if (this.barca.muntada) return { text: 'barcaEscala', on: ESCALA_AIGUA };
        // (1991) de la presa a la barca, pel camí: de dret, passava per entre les roques de l'escullera
        return { text: this.barca.estat === 'aigua' ? 'barcaPuja' : this.barca.estat === 'sec' ? 'barcaSec' : v.has('puntual') ? 'barca' : 'barca0', ...this.rutaBarca(p) };
      }
      default: return { text: 'escolta', on: null };
    }
    // (1546) amb la vàlvula, la bici de la casa 7 és allà mateix: tornar-hi en bici, i així a l'acte 2 ja és a la nau
    if (this.sobre.has('bona') && zona === 'fora' && !this.bici.muntada && Math.hypot(p.x - NAU.x, p.z - NAU.z) > 120 && Math.hypot(this.bici.pos.x - p.x, this.bici.pos.z - p.z) < 40) return { text: 'biciTorna', on: this.bici.on };
    if (this.sobre.has('bona')) return zona === 'fora' ? { text: 'torna', on: sostre } : { text: 'surt', on: surt() };
    if (zona === 'fora') {
      if (v.has('portaOberta')) return { text: this.pas ? 'bomba' : 'bombaQuieta', on: porta };      // (1621) amb la clau tancada, la bomba no batega
      if ((p.y > CASA.y + 2.5 || this.bruna.estat === 'graons') && Math.abs(p.x - CASA.x) < 5.5 && Math.abs(p.z - CASA.z) < 4) return v.has('trapa') ? { text: 'trapaOberta', on: this.alGrao(p) } : { text: 'trapa', on: casa.trapa.mesh.position.clone().add(new THREE.Vector3(-0.75, 0, 0)) };
      if (v.has('porta') || v.has('trapa')) return { text: v.has('trapa') ? 'escalaOberta' : 'escala', on: new THREE.Vector3(ESCALA.peu.x - 0.36, ESCALA.peu.y + 1.5, ESCALA.peu.z) };
      if (v.has('gota') || !this.pas) return { text: 'casa', on: porta };
      return Math.hypot(p.x - POBLE.x, p.z - POBLE.z) > 45 ? { text: 'poble', on: poble.aixeta } : { text: 'gota', on: poble.aixeta };
    }
    if (!v.has('bomba')) return { text: this.pas ? 'bomba' : v.has('cuina') ? 'bombaQuieta' : 'bombaQuieta0', on: a('cuina', casa.valvula.mesh.position) };
    if (this.pas && !v.has('xop')) return { text: 'provaBomba', on: a('cuina', casa.valvula.mesh.position) };      // (1872) primer la prova: la pressió se la troba, no la sap
    if (this.pas) return v.has('armari') ? { text: 'clau', on: a('taller', casa.clau.mesh.position), tub: true } : { text: 'tub', on: a('taller', new THREE.Vector3(CASA.x + 3.36, CASA.y + 0.8, CASA.z - 1.75)), tub: true };
    if (this.pressio > 0.05) return { text: 'buida', on: null };
    return { text: zona === 'taller' ? 'afluixaT' : 'afluixa', on: a('cuina', casa.valvula.mesh.position) };      // (2002: l'agulla és a la cuina, i des del taller no es veu)
  }

  /**
   * Entre el poble i la dalt de la presa, la pista va pel camí (cami.ts), no en línia recta per sobre del llac (1542, 1549): un punt del camí uns 20 m més
   * enllà, cap a la presa (1) o cap al poble (-1), i els metres que falten fins al lloc de debò (`m`), pel camí (1926). Lluny del camí, el punt més
   * proper; i a l'altre cap, `desti`. (1927: fins a dalt de la coronació; abans s'acabava al turó, i la baixada d'entrada la feia tornar enrere.)
   */
  private marge = { baix: false, dalt: false, fi: false, nau: false };
  private ruta(p: THREE.Vector3, cap: 1 | -1, desti: THREE.Vector3): { on: THREE.Vector3; m?: number } {
    const R = RUTA, n = R.length, aLaPresa = Math.hypot(p.x - 300, p.z + 215) < 90, dret = { on: desti }, M = this.marge;
    let i = 0, m = Infinity; for (let k = 0; k < n; k++) { const d = Math.hypot(R[k][0] - p.x, R[k][1] - p.z); if (d < m) { m = d; i = k; } }
    // (1598) a baix, a la riba del llac sota la presa: primer, al capdamunt del turó. De dret, passava per l'escullera, entre roques on l'Iri s'encallava
    // (2138) amb marge: just al límit, la pista saltava d'una banda a l'altra (20 m i 115 m)
    if (cap > 0) { M.baix = aLaPresa && p.y < (M.baix ? 21 : 19.5) && m > (M.baix ? 6 : 10); M.dalt = aLaPresa && !M.baix && p.y > (M.dalt ? 20 : 21.5) && m > (M.dalt ? 6 : 10); M.fi = i >= n - (M.fi ? 7 : 4); } else M.nau = i < (M.nau ? 12 : 8);
    if (cap > 0 && M.baix) i = FI_TURO;
    const lluny = m > 25 || (cap > 0 && M.baix);
    if (cap > 0 ? !M.baix && M.fi || M.dalt : M.nau) return dret;      // (ja hi és; o dalt de la presa, més enllà de l'entrada)
    if (cap < 0 && m > 25 && Math.hypot(p.x - NAU.x, p.z - NAU.z) < Math.hypot(R[0][0] - NAU.x, R[0][1] - NAU.z)) return dret;      // (ja és més enllà del poble)
    const j = lluny ? i : THREE.MathUtils.clamp(i + cap * 8, 0, n - 1), on = new THREE.Vector3(R[j][0], p.y + 1, R[j][1]), fi = cap > 0 ? n - 1 : 0;
    return { on, m: Math.hypot(on.x - p.x, on.z - p.z) + Math.abs(METRES[fi] - METRES[j]) + Math.hypot(desti.x - R[fi][0], desti.z - R[fi][1]) };
  }
  /** (1991) De la presa (o de l'escullera) a la barca: fins al capdamunt del turó pel camí, i d'allà a la riba. */
  private rutaBarca(p: THREE.Vector3): { on: THREE.Vector3; m?: number } {
    const on = this.barca.on, [tx, tz] = RUTA[FI_TURO], aLaPresa = Math.hypot(p.x - 300, p.z + 215) < 90 && p.z < tz + 4;
    if (!aLaPresa || Math.hypot(p.x - tx, p.z - tz) < 9) return { on };
    // (2041) els metres, fins al turó pel camí i d'allà a la barca: `ruta` els compta fins al poble, i en sortien 800
    const r = this.ruta(p, -1, on), q = r.on; return { on: q, m: Math.hypot(q.x - p.x, q.z - p.z) + Math.hypot(tx - q.x, tz - q.z) + Math.hypot(on.x - tx, on.z - tz) };
  }
  /** (2028) Del terrat al primer graó, que és a la vora del nord del forat: per les altres vores hi ha la barana, i es volta per ponent. */
  private alGrao(p: THREE.Vector3): THREE.Vector3 {
    const u = p.x - CASA.x, v = p.z - CASA.z, [x, z] = v < -2.55 && u > 2.6 ? [4.05, -2.5] : u > 3 && v > 0.3 ? [2.7, 0.9] : [2.85, -3.1]; return new THREE.Vector3(CASA.x + x, CASA.y + 3.3, CASA.z + z);
  }
  /** Si la bicicleta ve de pas per anar a `m`, i és lluny. */
  private valBici(p: THREE.Vector3, m: THREE.Vector3): boolean { const c = this.bici.pos, lluny = Math.hypot(p.x - m.x, p.z - m.z); return !this.bici.muntada && lluny > 150 && Math.hypot(p.x - c.x, p.z - c.z) < lluny && Math.hypot(c.x - m.x, c.z - m.z) < lluny + 20; }
  /** (1601) Cap a la porta de l'aula, per on es pot passar: si és darrere l'escola (hi arriba qui ve de la presa), primer el cap de ponent i la façana.
   *  En línia recta, la pista la portava a la paret del darrere i al racó del filat dels horts, sense sortida. */
  private aPorta(p: THREE.Vector3): THREE.Vector3 {
    if (this.esc.dins(p)) return ES.porta;
    const l = p.clone().sub(aEsc(0, 0, 0)).setY(0).applyAxisAngle(new THREE.Vector3(0, 1, 0), -GIR_ESCOLA);
    if (l.z > 4.5 || l.z > 3.2 && l.x > -6.9 || Math.abs(l.x) > 40 || l.z < -40) return ES.porta;
    return l.x < -7.4 ? aEsc(-8, 1.1, 6.8) : aEsc(-9.8, 1.1, THREE.MathUtils.clamp(l.z, -5, 2));
  }
  private pistaGoma(p: THREE.Vector3, diposit: THREE.Vector3): Pista {
    const E = this.esc;
    if (!this.fuita) return { text: 'escolta', on: null };
    if (!E.goma) return { text: 'tapa', ...this.ruta(p, -1, diposit) };
    if (E.oberta) return { text: 'gomaAula', on: this.aPorta(p) };
    if (E.aigua <= 0) return { text: 'portaAula', on: this.aPorta(p) };
    if (E.corre) return { text: 'buidaAula', on: null };
    if (E.encallada) return { text: 'comportes2', on: ES.horts };
    if (this.vist.has('portaAula') && !this.vist.has('escola') && !E.roda) return { text: 'finestraAula', on: FINESTRA_AULA };
    if (this.vist.has('portaAula') || E.roda) return E.comporta.horts ? { text: 'desguas', on: ES.volant } : { text: 'comportes', on: ES.horts };
    return this.valBici(p, ES.centre) ? { text: 'biciEscola', on: this.bici.on } : { text: this.vist.has('escola') ? 'portaEscola2' : this.vist.has('portaAula0') ? 'portaEscola' : 'escola', ...(Math.hypot(p.x - ES.centre.x, p.z - ES.centre.z) > 60 ? this.ruta(p, -1, this.aPorta(p)) : { on: this.aPorta(p) }) };
  }

  // ---- La casa ----
  private giraClau(obre: boolean) {
    this.pas = obre; const c = this.l.casa.clau.mesh; this.posaMans(c, c.position.clone().add(new THREE.Vector3(-0.03, 0.1, 0)), 0.9); this.so.cop(700, 0.4, 0.2);
    void this.veus.comenta(obre ? 'i-obre-clau' : this.vist.has('cuina') ? 'i-tanca' : 'i-tanca0');      // (1611) i en obrir-la, també: es nota que s'ha desfet
  }
  /** L'agulla ha arribat a zero mentre l'Iri era en una altra sala: ho diu quan torna a la cuina. */
  private agulla0 = false;
  /** Encara no sap què li falta, a la nau (1872). */
  private get aviat(): boolean { return this.fase === 'nau' || this.fase === 'conversa' || this.fase === 'treu'; }
  /** Els segons que encara raja el que quedava a la canonada. */
  private goteja = 0;
  private giraAixeta(obre: boolean) {
    this.aixeta = obre; this.so.cop(1200, 0.1, 0.2);
    if (obre && this.pas) void this.veus.comenta('i-raja');
    else if (obre && this.pressio <= 0) { this.goteja = 0.5; this.so.to(210, 85, 0.7, 0.2); despres(() => this.so.to(150, 260, 0.45, 0.14), 500); for (const t of [750, 1250, 2100]) despres(() => this.so.gota(1), t); }      // (2090) la canonada és buida: sospira, treu el que hi queda i quatre gotes
  }
  private afluixa() {
    if (this.pressio > 0.05) { this.xop = 1.1; this.so.cop(2600, 0.9, 0.5); void this.veus.comenta(this.vist.has('xop') ? 'i-pressio2' : 'i-pressio'); this.vist.add('xop'); return; }
    this.agafaBona(false);
  }
  private agafaBona(muda: boolean) {
    this.l.casa.valvula.posa(false); this.vist.add('valvula'); this.sobre.add('bona'); this.pintaSobre(); this.pressio = 0; this.pas = false; this.l.poble.gota.visible = false;
    if (!muda) { this.acabaTram('casa'); void this.veus.diu('i-bona', 'i-bona2'); }
  }

  // ---- Les converses ----
  /** Les quatre coses de la nau que ha de mirar, i si ja les ha mirades totes. */
  private get nauMirada(): boolean { return (['gira', 'cremat', 'diposit', 'agulla'] as const).every((o) => this.vist.has(o)); }
  private penja(): void { this.radio = false; this.fase = 'nau'; this.reobre = this.t + 14; }
  private async primera() {
    this.fase = 'conversa'; this.radio = true; this.converses++;
    if (this.converses === 1 && !this.ambCasc) await this.veus.diu('v-hola', 'i-hola', 'v-aterrat', 'i-respira', 'v-respira', 'i-respira2', 'v-que-fa'); else await this.veus.diu((['v-torna-hi', 'v-torna-hi2', 'v-torna-hi3'] as const)[(this.converses - (this.ambCasc ? 1 : 2) + 3) % 3]);      // (que no soni a bucle: 1473)
    const dit = new Set<string>(); let noSap = false;
    while (!(this.vist.has('dit-gira') && this.vist.has('dit-goma'))) {
      const ops = (['gira', 'cremat', 'diposit', 'agulla'] as const).filter((o) => this.vist.has(o) && !dit.has(o) && !this.vist.has('dit-' + (o === 'cremat' ? 'goma' : o)));
      const jaDit = (['gira', 'goma', 'diposit', 'agulla'] as const).some((o) => this.vist.has('dit-' + o));
      const r = await this.veus.tria(...ops, ...(noSap || jaDit && ops.length ? [] : ['nose' as const]));      // (2088) després de dir-li una cosa concreta, «No ho sé» ja no hi pinta res
      if (!r) { if (this.nauMirada) continue; this.penja(); return; }      // ha mirat una cosa nova: si ja és l'última, torna a oferir les opcions; si no, la deixa fer (1798)
      // (2026-12-31) si ja ho ha tocat tot, no la torna a enviar a tocar coses: li ho torna a preguntar, sense el «No ho sé». Abans penjava i no tornava fins que l'Iri s'estava ben quieta
      if (r === 'nose' && this.nauMirada) { noSap = true; await this.veus.diu('v-no-se-tot'); continue; }
      if (r === 'nose') { await this.veus.diu('v-no-se'); this.penja(); this.prou = !this.nauMirada; return; }
      dit.add(r);
      if (r === 'cremat') {
        await this.veus.diu('v-cremat');
        let q: Tria | null = null; while (!q) q = await this.veus.tria('goma', 'cable');
        if (q === 'goma') { this.vist.add('dit-goma'); await this.veus.diu('v-goma'); } else { this.vist.add('dit-goma'); await this.veus.diu('v-cable', 'i-cable', 'v-goma'); }
      } else { this.vist.add('dit-' + r); await this.veus.diu(({ gira: this.vist.has('dit-diposit') ? 'v-diposit' : 'v-gira'  /* (2087) si ja li ha dit que és ple, no hi torna a dubtar */, diposit: this.vist.has('dit-gira') ? 'v-diposit' : 'v-diposit2', agulla: 'v-agulla' } as const)[r as 'gira']); }
      if (!(this.vist.has('dit-gira') && this.vist.has('dit-goma'))) { if (!this.nauMirada) { await this.veus.diu('v-acaba'); this.penja(); return; } await this.veus.diu('v-que-mes'); }      // (1798) si encara li queden coses per mirar, no insisteix
    }
    await this.veus.diu('v-diagnosi'); this.fase = 'treu';
  }
  /** Des que treu la vàlvula vella fins que s'acaba d'estranyar que s'hagi tallat: res del camí no s'hi fica. */
  private tallant = false;
  private async trauVella() {
    this.tallant = true; this.fase = 'poble'; this.sobre.add('vella'); this.pintaSobre(); this.so.cop(800, 0.2, 0.3);
    await this.veus.diu('i-treta', 'v-membrana', 'i-xiclet', 'i-poble', 'v-llac', 'i-llac', 'v-busca', 'v-poble');
    this.radio = false; this.acabaTram('nau');
    await this.veus.diu('i-tall'); await espera(1.5); await this.veus.diu('i-tall2'); this.tallant = false;
  }
  private async segona() {
    this.fase = 'tornada'; this.radio = true; this.acabaTram('tornada');
    await this.veus.diu('v-segona');
    // la tria: la del ganxo es pot muntar, però la Vet avisa que la Llavor hi anirà coixa; la de la cuina és l'aigua del poble
    let r: Tria | null;
    do { const ops: Tria[] = []; if (this.sobre.has('seca')) ops.push('seca'); if (this.sobre.has('bona')) ops.push('bona'); r = await this.veus.tria(...ops); } while (!r);
    if (r === 'seca') {
      await this.veus.diu('v-prem', 'i-cruix', 'v-coixa', 'v-coixa2');
      do r = await this.veus.tria('seca-si', this.sobre.has('bona') ? 'bona' : 'seca-no'); while (!r);
      if (r === 'seca-no') { await this.veus.diu('v-seca-no'); this.radio = false; this.fase = 'poble'; this.provaSegona = true; return; }
      if (r === 'seca-si') { this.vist.add('coixa'); if (this.desa) decideix('coixa'); await this.veus.diu('v-seca-si'); this.fase = 'munta'; return; }
    }
    this.vist.delete('coixa'); if (this.desa) decideix('coixa', false);      // (1925: l'altra vàlvula es queda a la butxaca fins que n'hi ha una de muntada)
    await this.veus.diu('i-cuina', 'v-gent', 'i-gent', 'v-serveixi'); this.fase = 'munta';
  }
  private async munta() {
    this.fase = 'final'; this.parada = true; let r: Tria | null;
    const posa = async () => { const b = this.bruna, on = this.l.nau.agulla; if (b.estat === 'terra' && Math.hypot(b.pos.x - on.x, b.pos.z - on.z) < 2.5) { b.allarga(on, 'munta'); await espera(MA); } };      // (1882) es munta quan la mà hi torna, no en triar-ho
    if (this.veus.callatFa(5000)) await this.veus.diu('v-cap-on');      // (2091) si entremig ha baixat de la bici i ha voltat la nau, la Vet li torna a fer la pregunta
    do { r = await this.veus.tria('diposit-f', 'motor-f'); if (r === 'diposit-f') { await posa(); this.so.cop(180, 0.5, 0.5); await this.veus.diu('i-enreres', 'v-reves', 'i-reves', 'v-cap-on'); } } while (r !== 'motor-f');
    await posa(); this.sobre.clear(); this.pintaSobre(); this.so.cop(800, 0.2, 0.3); await espera(0.9);
    await posa(); this.vist.add('registre'); await espera(0.65); this.so.cop(260, 0.18, 0.35); this.parada = false;      // (1986) i tanca la portella
    await this.veus.diu('v-engega'); this.fase = 'engega';
  }
  private async final() {
    this.fase = 'final'; this.so.to(60, 240, 2.2, 0.25); this.motor = 1;
    for (const m of this.l.nau.llums) m.visible = true;
    await this.veus.diu('i-encen'); if (this.vist.has('coixa')) { this.so.cop(70, 0.5, 0.35); await this.veus.diu('v-coixa3'); } this.finalBaixa = Infinity; this.finalT = 0;      // (la càmera ja va cap al raig mentre parla l'altaveu: 1472)
    await this.avis('k-informa', 'k-gracies');
    await this.veus.diu('i-cel', 'v-veus', 'i-vent', 'v-porta'); this.finalBaixa = this.finalT; await this.veus.diu('i-kessel', 'i-algu', 'v-llums');
    for (const m of this.l.nau.llums) m.visible = false; this.motor = 0; this.so.to(240, 50, 1.4, 0.2); await espera(1.2);
    await this.veus.diu('i-fosc'); await espera(1.2);
    this.acabaTram('final'); this.negre = true; await espera(1.2); this.finalT = -1; this.l.raigForca.value = RAIG.sempre; this.fuita = true; this.fase = 'acte2'; await espera(0.4); await this.targeta('antena'); this.negre = false;
    void this.acte2();
  }
  /** Els altaveus de la vall: tres notes i un avís per al personal. Sonen sols; a l'Iri no li parla ningú. */
  private async avis(...l: Linia[]) { for (const f of [660, 550, 440]) { this.so.to(f, f, 0.5, 0.22); await espera(0.32); } await espera(0.5); await this.veus.diu(...l); }
  /** Acte 2: el motor va, però en fer pressió el dipòsit s'ha obert. I a la Vet cada vegada se la sent menys estona. */
  private async acte2() {
    this.fase = 'acte2'; this.radio = true; await espera(1.6);
    await this.veus.diu('v-puja');
    // (2079) el pla, arran de la cua: es veu el forat i el que en raja mentre en parla
    { const F = this.l.nau.forat, u = F.clone().sub(new THREE.Vector3(NAU.x, F.y, NAU.z)).normalize(); this.vista = { pos: F.clone().addScaledVector(u, 4.6).add(new THREE.Vector3(u.z * 2.2, 0.55, -u.x * 2.2)), a: F.clone().add(new THREE.Vector3(0, -0.35, 0)), fov: 46 }; }
    await this.veus.diu('i-mullats', 'v-plou', 'i-fuita'); await espera(0.6); this.vista = null; await this.veus.diu(this.vist.has('dit-diposit') ? 'v-ple' : 'v-ple2', 'i-ple', 'v-obert', 'i-sense', 'v-goma2');
    this.radio = false; await espera(0.6); await this.veus.diu('i-tall3');
    // l'antena de la presa es veu des d'aquí, amb un objectiu llarg: la diu quan es veu, no abans
    this.vista = { pos: VEURE_PRESA, a: aPresa(41.4, 27, -3.3), fov: 5 }; await espera(1.2); await this.veus.diu('i-antena2'); await espera(0.8); this.vista = null; this.fase = 'antena';
  }
  /** Gira l'Iri, a poc a poc, cap a un rumb (durant una conversa, amb la càmera en un pla fix). */
  private async gira(rumb: number, durada: number) {
    const r0 = this.bruna.rumb, d = Math.atan2(Math.sin(rumb - r0), Math.cos(rumb - r0)), t0 = this.t;
    while (this.t - t0 < durada) { const k = (this.t - t0) / durada; this.bruna.rumb = r0 + d * k * k * (3 - 2 * k); await espera(0.02); }
    this.bruna.rumb = r0 + d;
  }
  /** (1812) El primer pla on res de l'antena ni de la presa no queda entre la càmera i l'Iri (`b`, els peus), ni enganxat a la càmera; si no n'hi ha cap, el que en té menys. */
  private despejat<P extends { pos: THREE.Vector3; a: THREE.Vector3; fov: number }>(b: THREE.Vector3, plans: P[], lluny?: THREE.Vector3): P {
    const rc = new THREE.Raycaster(), cam = new THREE.PerspectiveCamera(), v = new THREE.Vector3(); let millor = plans[0], menys = Infinity;
    const topa = (o: THREE.Vector3, d: THREE.Vector3, max: number): boolean => {
      if (this.mon?.castRay(new RAPIER.Ray(o, d), max, true, RAPIER.QueryFilterFlags.EXCLUDE_KINEMATIC)) return true;
      rc.set(o, d); rc.far = max; return !!rc.intersectObject(this.ant.grup, true)[0];
    };
    for (const p of plans) {
      cam.position.copy(p.pos); cam.fov = p.fov; cam.aspect = 16 / 9; cam.updateProjectionMatrix(); cam.lookAt(p.a); cam.updateMatrixWorld(true); let n = 0;
      for (const y of [0.9, 1.3, 1.6]) { v.copy(b).setY(b.y + y).sub(p.pos); const l = v.length(); if (topa(p.pos, v.divideScalar(l), l - 0.3)) n += 4; }
      if (lluny && topa(p.pos, v.copy(lluny).sub(p.pos).normalize().clone(), 60)) n += 5;      // (el que ve de lluny, i que una casa pot tapar)
      const prop = Math.min(3, p.pos.distanceTo(b) * 0.9);
      for (const x of [-0.85, -0.4, 0, 0.4, 0.85]) for (const y of [-0.7, 0, 0.7]) { if (n >= menys) break; if (topa(p.pos, v.set(x, y, 0.5).unproject(cam).sub(p.pos).normalize().clone(), prop)) n++; }
      if (n < menys) { menys = n; millor = p; } if (!n) break;
    }
    return millor;
  }
  /** Els tres plans de la conversa de l'antena: l'Iri de cara, per sobre l'espatlla cap al llac, i de lluny. */
  private plansAntena(b: THREE.Vector3, llac: THREE.Vector3, dr: THREE.Vector3) {
    // (1812) segons on és l'Iri, el quadre o la torre queden just davant de la càmera: de cada pla, el primer que no tapa res
    const des = (l: number, d: number, y: number) => b.clone().addScaledVector(llac, l).addScaledVector(dr, d).setY(b.y + y);
    const prop = this.despejat(b, [[1.7, 0.8], [1.7, -0.8], [1.5, 1.4], [1.5, -1.4], [2.4, 0.5], [2.4, -0.5]].map(([l, d]) => ({ pos: des(l, d, 1.45), a: des(0, d * 0.12, 1.42), fov: 40 })));
    // (de dalt: a l'alçada dels ulls, el mur de la presa tapa el llac)
    const espatlla = this.despejat(b, [[-2.8, 0.9, 3], [-2.8, -0.9, 3], [-2.2, 1.6, 3], [-2.2, -1.6, 3], [-3.6, 1.2, 3.6], [-3.6, -1.2, 3.6], [-1.4, 1.9, 2.9], [-1.4, -1.9, 2.9]].map(([l, d, y]) => ({ pos: des(l, d, y), a: des(30, d > 0 ? -5 : 5, -5.5), fov: 55 })));
    const lluny = this.despejat(b, [[3, -9, 2.6], [3, 9, 2.6], [6, -7, 2.6], [6, 7, 2.6], [8, -2, 3], [8, 2, 3]].map(([l, d, y]) => ({ pos: des(l, d, y), a: des(l > 4 ? 1 : 4, 0, 0.6), fov: 45 })));
    return { prop, espatlla, lluny };
  }
  private async connecta() {
    this.fase = 'connecta'; this.parada = true; await espera(1.1); this.radio = true;
    this.vist.add('connectada');
    await this.veus.diu('v-clara', 'i-clara');
    // la conversa és llarga: canvia de pla i l'Iri es gira cap al llac, s'hi repenja amb la mirada i torna a la ràdio (1377)
    const b = this.bruna.pos.clone(), llac = new THREE.Vector3(Math.sin(GIR_PRESA - 0.35), 0, Math.cos(GIR_PRESA - 0.35)), dr = new THREE.Vector3(-llac.z, 0, llac.x), caixa = aPresa(41.4, 24.2, -3.1), radio = Math.atan2(caixa.x - b.x, caixa.z - b.z);
    const { prop, espatlla, lluny } = this.plansAntena(b, llac, dr);
    this.vista = prop; this.parada = false; void this.gira(Math.atan2(llac.x, llac.z), 1.4); await this.veus.diu('v-seva', 'i-seva', 'v-que-hi-ha');
    // el full de la caseta, només si l'ha mirat; i la porta, perquè la placa de la barana es veu (no la porta, que és sota l'aigua)
    this.vista = espatlla; if (this.vist.has('caseta')) await this.veus.diu('i-full', 'v-full', 'i-full2', 'v-preu'); else await this.veus.diu(this.barca.estat !== 'cavallets' ? 'i-ple-dalt2' : this.vist.has('puntual') ? 'i-ple-dalt1' : 'i-ple-dalt');
    this.vista = lluny; await this.veus.diu('i-quanta', 'v-silenci');
    this.vista = { pos: VEURE_PLACA.des, a: VEURE_PLACA.a }; await this.veus.diu('i-porta-llac', 'v-porta-llac', 'i-porta-llac2');
    this.vista = prop; await this.gira(radio, 1.1); this.bruna.allarga(caixa);
    if (!this.esc.goma) await this.veus.diu('v-i-diposit', this.fuita ? 'i-ja-goma' : 'i-ja-tapat', 'i-ells', 'v-ells'); else await this.veus.diu('v-goma3', this.vist.has('portaAula') ? 'i-goma3b' : this.vist.has('escola') || this.esc.roda || this.esc.oberta ? 'i-goma3c' : this.vist.has('portaAula0') ? 'i-goma3d' : 'i-goma3');      // (1872: si ja ha vist l'aula plena, o la porta que no cedia, se'n recorda)
    await this.veus.diu('i-auricular', 'v-auricular');      // (1397) des d'ara la Vet la sent per tota la vall, per l'antena
    this.vista = lluny; await this.avis('k-veins', 'k-avisin'); this.vista = null; await this.veus.diu('i-megafon', 'v-surt', 'i-surt');
    this.acabaTram('antena'); if (!this.fuita) { void this.fiActe2(); return; }
    this.fase = 'goma';
  }
  private async tapa() {
    this.sobre.delete('goma'); this.pintaSobre(); this.fuita = false; this.so.cop(250, 0.5, 0.5); despres(() => this.so.cop(250, 0.4, 0.5), 450);
    if (this.vist.has('connectada')) { void this.fiActe2(); return; }
    void this.veus.comenta('i-tapat', 'i-tapat2');
  }
  /** Ja podria marxar: el dipòsit és tapat, i amb el que hi queda arriba al llac a omplir-lo. Però a sota l'aigua hi ha una porta. */
  private async fiActe2() {
    this.fase = 'fiActe2'; this.radio = true; const b = this.bruna.pos, aLaNau = Math.hypot(b.x - NAU.x, b.z - NAU.z) < 16; await espera(0.8);
    if (aLaNau) await this.veus.diu('i-tapat');
    await this.veus.diu('v-que-falta', 'i-dit', 'v-salt'); await this.avis('k-previst', 'k-queixes');
    this.finalBaixa = Infinity; if (aLaNau) this.finalT = 0; else this.l.raigForca.value = RAIG.ple;
    await this.veus.diu('i-don', 'v-iri', 'i-soroll'); this.finalBaixa = this.finalT; await this.veus.diu('v-no', this.vist.has('tauler') || this.vist.has('rebut') ? 'i-fora' : 'i-fora0', 'i-nomes'); while (aLaNau && this.finalT < this.finalBaixa + 6) await espera(0.2);
    await espera(1.5);
    this.acabaTram('tapar'); this.negre = true; await espera(1.2); this.finalT = -1; this.l.raigForca.value = 0.6; this.fase = 'acte3'; await espera(0.4); this.perDir++; await this.targeta('desguas'); this.negre = false;
    await espera(1.2); await this.veus.diu('v-sota', 'i-sota', 'v-sota2', 'i-sota2'); this.perDir--;
  }

  // ---- Cada fotograma ----
  /** (2000) Des d'on es miren les marques: el punt de la barana que l'Iri té més a prop, a tot el tram d'on es veuen. */
  private onMarques = aPresa(-2.1, DALT + 1.05, 4.7);
  private giraCaixes(): void { { const [x, z] = [this.bruna.pos.x - PRESA.x, this.bruna.pos.z - PRESA.z]; this.onMarques.copy(aPresa(THREE.MathUtils.clamp(x * Math.cos(GIR_PRESA) - z * Math.sin(GIR_PRESA), -10, 4.4), DALT + 1.05, 4.7)); }
    this.caixaBici.gir = this.bici.rumb; this.caixaBarca.gir = this.barca.rumb; this.caixaBarca.c.copy(this.barca.pos).y += 1.06; }
  pas_(dt: number, zona: Zona): void {
    this.t += dt; this.salto?.pas(dt); this.pasVista?.(dt); this.rac.mesurador.pas(dt); this.rac.maleta.pas(dt, this.vist.has('maleta')); this.mans.actualitza(dt); this.pasPedreta(dt); const b = this.bruna.pos, { casa, poble } = this.l;
    if (zona === 'fora' && Math.hypot(b.x - RECOLLIDA.x, b.z - RECOLLIDA.z) < 7) this.vist.add('una-maleta');      // ha passat pel cartell «una maleta per persona» (1694)
    if (zona === 'fora' && Math.hypot(b.x - this.barca.pos.x, b.z - this.barca.pos.z) < 22) this.vist.add('puntual');      // ha vist «La Puntual» (1895)
    if (this.p3) {
      this.p3.pas_(dt); this.giraCaixes(); this.l.poble.gota.visible = false; if (this.p3.pas === 'vol') return;      // (volant, el so el fa main.ts)
      this.so.ambient(dt, { vent: this.atm.vent.value as number, dins: false, bomba: 0, radio: this.radio ? 1 : 0, aigua: Math.max(0, ((this.l.raigForca.value as number) - RAIG.sempre) * 0.8), motor: this.p3.soMotor });
      return;
    }
    const aLaNau = Math.hypot(b.x - NAU.x, b.z - NAU.z) < 16;
    this.callada = this.veus.parlant || this.tallant || this.veus.triant.length ? 0 : this.callada + dt;
    this.quieta = !this.callada || this.intro || this.vista || this.bruna.estat !== 'terra' || Math.hypot(this.bruna.vel.x, this.bruna.vel.z) > 0.2 ? 0 : this.quieta + dt;
    // la ràdio: la primera passada, quan ja ha mirat tota la nau (o si fa estona que no fa res); la segona, quan torna amb alguna cosa
    // la Vet torna a trucar quan hi ha alguna cosa nova per dir-li (si no, la conversa només tindria «No ho sé», 1373)
    const perDir = (['gira', 'cremat', 'diposit', 'agulla'] as const).some((o) => this.vist.has(o) && !this.vist.has('dit-' + (o === 'cremat' ? 'goma' : o)));
    if (this.fase === 'nau' && !this.intro && aLaNau && this.t > this.reobre && this.callada > 1.5
      && (this.nauMirada && perDir && !this.prou || this.quieta > (perDir ? QUIETA : QUIETA_RES) && (perDir || !this.converses))) void this.primera();
    if (this.fase === 'poble' && aLaNau && !this.radio && (this.sobre.has('bona') || (this.sobre.has('seca') && !this.provaSegona))) void this.segona();
    this.adeuMoto(dt, aLaNau);
    if (this.provaSegona && !aLaNau) this.provaSegona = false;      // (si torna amb la del ganxo i prou, la Vet li ho torna a preguntar)
    this.pasAvis(b);
    // les fites del camí (1371): la primera vegada que hi passa, l'Iri en diu alguna cosa. Des de l'antena, amb la ràdio, el que se sent pel camí és a VIES
    if (zona === 'fora' && !this.radio && this.veus.totCallat && !this.vista && !this.intro && !this.ombra && this.finalT < 0) for (const f of FITES) {
      if (this.vist.has(f.id) || Math.hypot(b.x - f.on.x, b.z - f.on.z) > 8) continue;
      this.vist.add(f.id); void this.veus.comenta(f.l); break;
    }
    if (zona !== 'fora') this.acabaTram('cami');
    if (zona === 'fora' && this.sobre.has('bona') && this.veus.totCallat && !this.passada?.activa && !this.presenta && !this.vist.has('parada') && this.fase === 'poble' && this.trams.casa !== undefined && this.vist.has('gota') && Math.hypot(b.x - POBLE.x, b.z - POBLE.z) < 17) { this.vist.add('parada'); void this.veus.diu('i-parada', 'i-parada2'); }

    // si baixa del trampolí sense fer servir l'escala
    if (this.bruna.estat === 'terra') { if (this.rac.dalt(b)) this.alTrampoli = true; else if (this.alTrampoli) { this.alTrampoli = false; this.so.cop(180, 0.2, 0.4); this.veu('salt', 'i-salt'); } }

    // l'aigua de la casa
    const abans = this.pressio;
    if (this.pas) this.pressio = Math.min(1, this.pressio + dt); else this.pressio = Math.max(0, this.pressio - dt / (this.aixeta ? 2.5 : 4));      // (tancada la clau, la bomba s'acaba sola el que queda: l'aixeta només hi ajuda)
    // (1872) l'agulla és a la cuina i la clau al taller: només en parla quan la té al davant
    if (zona === 'cuina') { this.vist.add('cuina'); if (this.agulla0 && this.pressio === 0 && !this.sobre.has('bona')) void this.veus.comenta('i-agulla0'); this.agulla0 = false; }
    if (abans > 0 && this.pressio === 0 && !this.sobre.has('bona')) { if (zona === 'cuina') void this.veus.comenta('i-buida'); else this.agulla0 = this.vist.has('cuina'); }
    casa.agulla.mesh.rotation.z = THREE.MathUtils.lerp(2.1, -1.5, this.pressio) + (this.pas ? Math.sin(this.t * 9) * 0.06 : 0);
    this.xop = Math.max(0, this.xop - dt);
    // (1882) les portes, la trapa i l'aixeta es mouen; abans saltaven a l'angle final (en una partida desada ja hi són: restaura)
    const v = this.vist, cap = (o: THREE.Object3D, k: 'y' | 'z', a: number, w: number) => { const d = a - o.rotation[k]; if (d) o.rotation[k] = Math.abs(d) <= w * dt ? a : o.rotation[k] + Math.sign(d) * w * dt; };
    cap(casa.portaCasa.mesh, 'y', v.has('portaOberta') ? -1.9 : 0, 3); cap(casa.trapa.mesh, 'z', v.has('trapa') ? -1.75 : 0, 3.2); cap(casa.armari.mesh, 'y', v.has('armari') ? -1.7 : 0, 3); cap(casa.aixeta.mesh, 'y', this.aixeta ? 1.4 : 0, 4);
    if (this.goteja > 0 && casa.aixeta.mesh.rotation.y > 0.9) this.goteja -= dt;
    casa.raig.posa(casa.aixeta.mesh.rotation.y > 0.9 && (this.pressio > 0 || this.goteja > 0));
    const bat = this.pas ? Math.max(0, Math.sin(this.t * 7)) * 0.02 : 0;
    casa.valvula.mesh.scale.setScalar(1 + bat * 3);
    if (!this.pas) casa.clau.mesh.rotation.x = Math.min(2.4, casa.clau.mesh.rotation.x + dt * 3); else casa.clau.mesh.rotation.x = Math.max(0, casa.clau.mesh.rotation.x - dt * 3);

    // la gota de la plaça (s'atura quan s'atura la bomba)
    const g = poble.gota, viva = this.pas && !this.sobre.has('bona');
    this.gotaT += dt;
    if (this.gotaY > 0) { this.gotaY -= dt * (1.2 + (1 - this.gotaY) * 2.5); if (this.gotaY <= 0) { const d = g.position.distanceTo(b); this.so.gota(zona === 'fora' ? Math.max(0, 1 - d / 22) : 0); } }
    else if (this.gotaT > 1.8 && viva) { this.gotaT = 0; this.gotaY = 1; }
    g.visible = this.gotaY > 0; g.position.copy(poble.aixeta); g.position.y = poble.aixeta.y - (1 - this.gotaY) * 0.95;

    // el final de cada acte: el raig descarrega (la càmera se'l mira, i després, la presa)
    if (this.finalT >= 0) { this.finalT += dt; this.l.raigForca.value = THREE.MathUtils.lerp(RAIG.sempre, RAIG.ple, THREE.MathUtils.smoothstep(this.finalT, 1.5, 5)); }
    // l'escola
    const E = this.esc, hiHavia = E.aigua; E.actualitza(dt); if (hiHavia > 0 && E.aigua === 0) { this.so.cop(220, 0.8, 0.3); this.perDirAula = true; }
    // (1872) ho diu quan ho té al davant, no des de l'altra punta del poble
    if (this.perDirAula && zona === 'fora' && this.veus.totCallat && !this.vista && ES.centre.distanceTo(b) < 26) { this.perDirAula = false; void this.veus.comenta(...(E.alsHorts > 0.6 ? ['i-buida-horts', 'i-buida-horts2'] as const : [this.pas && !this.vist.has('valvula') ? 'i-buida-carrer0' : 'i-buida-carrer', 'i-buida-carrer2'] as const)); }
    const propE = zona === 'fora' && E.corre ? Math.max(0, 1 - ES.volant.distanceTo(b) / 16) : 0;
    // l'antena
    const A = this.ant, dA = aPresa(39, 24, -3.7).distanceTo(b), prop = zona === 'fora' ? Math.max(0, 1 - dA / 18) : 0, plat = A.corrent && this.fase === 'antena' ? prop * (1 - A.falten * 0.1) : 0;
    this.pasPassada(dt, b, zona); this.pasPersecucio(dt, b); A.actualitza(dt); const D = this.des; D.actualitza(dt, A.corrent); if (this.vista === PLA_PORTA.surt) { const n = this.atm.aigua.value as number; PLA_PORTA.surt.pos.y = Math.max(10.6, n + 1.3); PLA_PORTA.surt.a.y = n + 1.4; }      /* (la càmera baixa amb l'aigua) */ this.bt.actualitza(dt); if (this.fase === 'porta') this.mentreBaixa(zona); this.sotaPorta(); this.pelCami(b, zona); if (this.fase === 'acte4' || this.fase === 'salt') this.puja(dt, zona); const propD = zona !== 'fora' ? 0 : this.vista ? 1 : Math.max(D.omple && !D.equilibrat ? Math.max(0, 0.6 - TOCA_DESGUAS.roda.distanceTo(b) / 20) : 0, D.obert ? Math.max(0, 1 - aPresa(0, 4, -10).distanceTo(b) / 60) : 0);
    this.giraCaixes(); this.so.bici(dt, this.bici.muntada ? this.bici.v : 0, this.bici.pedala);
    this.so.ambient(dt, { vent: this.atm.vent.value as number, dins: zona !== 'fora', bomba: zona !== 'fora' && this.pas ? 1 : 0, radio: Math.max(this.radio ? 1 : 0, plat * 1.6), aigua: (this.aixeta && this.pressio > 0 && zona !== 'fora') || this.xop > 0 ? 1 : Math.max(A.raja ? prop : 0, propE, propD, zona === 'fora' ? ((this.l.raigForca.value as number) - RAIG.sempre) * 0.8 : 0), motor: Math.max((this.moto?.motor ?? 0) * (zona === 'fora' ? 1.6 : 0), this.passada?.so(b) ?? 0, this.persec?.so_(b) ?? 0, this.motor * (this.fase === 'final' || aLaNau ? 1 : 0), A.corrent ? prop * 0.7 : 0) });
  }
  /** L'esquitx de la bomba: quant (0–1) tapa la pantalla. */
  get esquitx(): number { return Math.min(1, this.xop); }

  /** El que es pot tocar ara: el més a prop de davant. */
  tria(zona: Zona): Accio | null {
    if (this.finalT >= 0 || this.vista || this.negre || this.intro) return null;
    if (this.bici.enfilant || this.barca.enfilant) return null;
    if (this.moto?.muntada) return this.moto.enfilant || !this.moto.baixada() ? null : this.accions.find((a) => a.id === (this.moto!.crida ? 'biciMotoSalta' : 'biciMotoBaixa'))!;
    if (this.bici.muntada) return this.accions.find((a) => a.id === 'biciBaixa')!;
    const p = this.bruna.pos, r = this.bruna.rumb; let millor: Accio | null = null, m = Infinity;
    const bici = [ES.porta, this.l.casa.portaCasa.mesh.position].some((q) => Math.hypot(p.x - q.x, p.z - q.z) < 2.6);      // (1994) en un portal, la porta passa davant de la bici
    // (1601) el que diu la pista (Q) passa una mica al davant: a la roda de l'escola, des del canal, la portella dels horts (més a prop) se la quedava
    const ara = this.p3 ? null : this.pista(zona)?.on ?? null;
    for (const a of this.accions) {
      if (a.zona !== zona || !a.si()) continue;
      if (this.p3 && !a.id.startsWith('n-') && !a.id.startsWith('barca') && a.id !== 'pou' && a.id !== 'retol') continue;      // a la part 3, només el seu (el poble és sota l'aigua) i els dos racons que treuen el cap (1765)
      const dx = a.on.x - p.x, dz = a.on.z - p.z, d = Math.hypot(dx, dz), dy = a.on.y - p.y;
      // (1390) l'abast es compta fins a la vora de l'element (la seva caixa), no fins al mig: un motor gros s'abasta per tots els costats
      const k = a.caixa, cg = Math.cos(-k.gir), sg = Math.sin(-k.gir), lx = (p.x - k.c.x) * cg + (p.z - k.c.z) * sg, lz = -(p.x - k.c.x) * sg + (p.z - k.c.z) * cg;
      const vora = Math.hypot(Math.max(0, Math.abs(lx) - k.m[0]), Math.max(0, Math.abs(lz) - k.m[2])), seva = !!ara && a.on.distanceToSquared(ara) < 0.01;      // (2037) i el que assenyala la pista s'abasta d'una mica més lluny: la bici, deixada al costat, es quedava la E
      if (Math.min(d, vora + 0.35) > a.abast + (seva ? 0.6 : 0) || dy < (a.id.startsWith('barca') ? -2.4 : -1.2) || dy > 2.6) continue;      // (a la barca s'hi baixa des de la teulada: 1500)
      const cara = d < 0.3 ? 1 : (dx * Math.sin(r) + dz * Math.cos(r)) / d;
      if (cara < -0.3 && d > 0.6 && !seva && !a.id.startsWith('bici') && !ESQUENA.has(a.id)) continue;      // (1390) el que té a l'esquena no: de cara a la bomba sortia «Mirar la cadira»
      const nota = d * 0.7 + (1 - cara) * 1.3 + (a.id === 'bici' ? (bici ? 2.4 : 0.6) : 0) - (a === this.triada ? 0.3 : 0) - (a.id === 'n-entra' ? 1.5 : 0) - (seva && cara > 0.5 ? 0.9 : 0);      // (l'escotilla, oberta 12 s, mana: 1498)      // (on mira compta més, la bici cedeix, i la d'ara aguanta: 1470)
      if (nota < m) { m = nota; millor = a; }
    }
    this.triada = millor; return millor;
  }
  private triada: Accio | null = null;
  // (1390) les accions de prop (no la bici ni la barca, ni les d'abast llarg, que es fan des de dalt o des de lluny) es fan sobre l'element: l'Iri s'hi acosta
  toca(a: Accio): void {
    this.bruna.ajupida = false; this.amagT = 0;      // (arraulida no podria anar fins a l'element)
    if (this.bruna.agafat && !a.ja || this.deGraons) return;      // (encara té les mans a una altra cosa)
    const f = familia(a.nom), ma = typeof a.ma === 'function' ? a.ma() : a.ma, fes = () => { if (!a.si()) return; this.so.accio(f); a.fes(); };
    const lloc = a.lloc?.(); if (lloc) {
      const per = [lloc].flat(), va = (i: number): void => this.bruna.vesI(per[i], () => {
        if (i < per.length - 1) va(i + 1); else if (ma) this.bruna.acosta(ma, fes, 9, f);      // (1885) des d'aquí ja hi arriba: el gest, i `fes` quan la mà hi és
        else if (a.si()) { this.so.accio(f, f === 'palanca' ? MA : 0); a.fes(); }
      }); va(0); return;
    }
    // (1882) a l'escala, el gest és del braç i prou, i no espera
    if (this.bruna.estat === 'graons') { this.deGraons = true; this.bruna.allarga(ma ?? a.on, f); despres(() => { this.deGraons = false; fes(); }, MA * 1000); return; }
    if (a.id.startsWith('bici') || a.id.startsWith('barca') || a.ja) { if (a.id === 'barcaAvara' || a.id === 'barcaPuja') this.bruna.allarga(a.on, familia(a.nom)); this.so.accio(familia(a.nom), a.id.startsWith('bici') ? 0 : MA); a.fes(); return; }
    // (1882) `fes` és quan la mà hi arriba, i (1883) també s'acosta a les d'abast llarg (la nau, la trapa, la porta de la presa)
    this.bruna.acosta(ma ?? a.on, fes, Math.min(0.75, a.abast * 0.5), f);
  }
  /** A mitja escala, amb la mà que ja va cap a la trapa. */
  private deGraons = false;
  /** (1886) Les mans, mentre una peça es mou: agafades al punt `des` de `o` (al món), que la segueix durant `dura` segons. */
  private mans = new Mans();
  private posaMans(o: THREE.Object3D, des: THREE.Vector3, dura: number): void { const l = o.worldToLocal(des.clone()); this.mans.agafa(this.bruna, () => o.localToWorld(l.clone()), dura); }

  private pintaSobre() { document.getElementById('sobre')!.innerHTML = [...this.sobre].map((s) => `<span>${T.coses[s]}</span>`).join(''); }
}
