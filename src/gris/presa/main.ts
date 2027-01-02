/**
 * Dins de la presa (la carrega joc.ts, amb ?presa o amb un ?inici de la presa): les set sales, sense la vall.
 * Des del gir del 2026-12-23 (pla-llarg.md, «Gir: menys trencaclosques, més decisions»), cap sala no és un trencaclosques: la resclosa i les
 * bombes es fan amb una acció, i els vidres de la taula de llum, amb un toc cadascun. El que pesa és una decisió, als comptadors: aturar Aqua
 * perquè surtin els del menjador (i la Kessel ho nota: a l'acte 4 l'aigua torna abans, `aqua-aturada`) o esperar amagada el canvi de torn.
 * `?inici=` resclosa · bombes · gabia · comptadors · menjador · tunel · oficines · caseta. El plànol: _esbossos/lluna-grisa/presa/presa.md.
 * Sense ?inici, es desa sola com la vall (../desa.ts): un F5 torna on era. ?nou comença de zero.
 */
import { Continua } from '../continua';
import { Radio, type Emissora } from './radio';
import * as THREE from 'three/webgpu';
import RAPIER from '@dimforge/rapier3d-compat';
import { uniform } from 'three/tsl';
import { Bruna, type Entrada, type Graons } from '../../bruna';
import { creaRenderer } from '../../motor';
import { Caixes } from '../caixes';
import { Mans, type Palanca } from '../palanca';
import { IriReal } from '../iri-real';
import { VetReal } from '../vet-real';
import { So } from '../so';
import { MA, familia } from '../sons-accions';
import { Musica } from '../musica';
import { T, Veus } from '../veus';
import { esperaTitol, partSeguent, vesA } from '../part';
import { ESCALES, feSales } from './sales';
import { Holograma, VISTES } from './holograma';
import { AcabatSales } from './acabat';
import { LlumFalla, Extractor } from './viu';
import { Claror } from './claror';
import { decideix, decidit, desa, desaPresa, desaTemps, esborraPresa, llegeix, llegeixPresa, posaZona } from '../desa';
import { statsTram } from '../estadistiques';
import { Mirada } from '../mirada';
import { despres, tempsJoc } from '../temps';
import { escalfa } from '../escalfa';
import { Quadre, Resolucio } from '../quadre';

const Q = new URLSearchParams(location.search), el = (id: string) => document.getElementById(id)!, V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const { clamp, lerp, damp, smoothstep: ss } = THREE.MathUtils;
interface Accio { id: string; nom: () => keyof typeof T.accions; on: THREE.Vector3; abast: number; si: () => boolean; fes: () => void; /** (1885) On va la mà, si no és a `on`: la maneta d'una porta. */ ma?: () => THREE.Vector3; /** Una palanca: primer camina fins al davant, i l'agafa ella (sense el gest genèric). */ palanca?: Palanca }
type Zona = 'resclosa' | 'bombes' | 'pas' | 'gabia' | 'tunel' | 'vidre' | 'comptadors' | 'amagada' | 'menjador' | 'sopa' | 'sopa2' | 'escala' | 'replà' | 'oficines' | 'taula' | 'escala2' | 'caseta';

const { renderer, confia } = await creaRenderer(T.ui.grafica);
await RAPIER.init();
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(57, innerWidth / innerHeight, 0.1, 400); scene.background = new THREE.Color('#050403');      // (2146: entre els esglaons i per les juntes es veia gris)
const quadreGrafic = new Quadre(renderer, scene, camera, Q.get('vores')), qualitat = new Resolucio(renderer, quadreGrafic, [scene]);      // (1724) el detall s'adapta a la gràfica
const mon = new RAPIER.World({ x: 0, y: -9.81, z: 0 }), caixes = new Caixes(scene, mon), s = feSales(scene, caixes), veus = new Veus(), so = new So(), musica = new Musica();
const engega = () => { so.engega(); if (!new URLSearchParams(location.search).has('sensemusica')) musica.engega(); };

// ---- La llum: un focus al sostre que la segueix, i una mica d'ambient ----
// (2044) cau poc amb la distància (0,5): amb 1,6, el cap, a 1,8 m del focus, rebia el triple que els peus, i els cabells i la cara quedaven blancs
const ambient = new THREE.HemisphereLight(0xdfe4ea, 0x5a5148, 0.85), focus = new THREE.SpotLight(0xffe6c4, 14, 16, 1.05, 0.85, 0.5), omple = new THREE.PointLight(0xc9dcf0, 14, 18, 1.5);
// ---- L'acabat definitiu (models/sales.py); ?gris, les caixes; la tecla G canvia ----
const art = new AcabatSales(scene, caixes), llumFalla = new LlumFalla(), holo = new Holograma(scene, s); art.zones = (llumFalla.zones as any).mul(holo.zones); art.zonesDif = (llumFalla.zonesDif as any).mul((holo.zones as any).pow(3)); art.factor = (x) => llumFalla.factor(x);
await Promise.all([holo.carrega(), Q.has('gris') ? null : art.inicia(renderer, s)]);
focus.castShadow = true; focus.shadow.mapSize.set(1024, 1024); focus.shadow.bias = -0.0006; focus.shadow.normalBias = 0.02; focus.shadow.camera.near = 0.3; scene.add(ambient, focus, focus.target, omple);
const claror = new Claror(scene);      // el que es veu per la porta de la caseta

const VET = Q.get('qui') === 'vet', bruna = new Bruna(mon, VET ? 'vet' : 'iri-real');
const INICIS: Record<string, [number, number, number]> = { resclosa: [5.5, 7, 1], bombes: [13.5, 7, 4], gabia: [36.2, 2, 3.4], comptadors: [32, 12, 3.4], menjador: [17, 12, 4.9], tunel: [90, 7, 4.35], oficines: [-3, 16.4, 2], caseta: [-16, 23.2, 2] };
/** L'autosave: només sense ?inici (les proves no el toquen). */
const DESA = !Q.has('inici'); if (Q.has('nou')) esborraPresa(); if (DESA) posaZona('presa'); const PARTIDA = DESA ? llegeixPresa() : null;
const INICI = Q.get('inici') && INICIS[Q.get('inici')!] ? Q.get('inici')! : 'resclosa', ORDRE = ['resclosa', 'bombes', 'gabia', 'comptadors', 'menjador', 'oficines', 'caseta'], ja = (n: string) => ORDRE.indexOf(INICI === 'tunel' ? 'gabia' : INICI) >= ORDRE.indexOf(n);
await bruna.inicia(scene, PARTIDA ? V(...PARTIDA.iri.pos).add(V(0, 0.05, 0)) : V(...INICIS[INICI])); bruna.aDins = true; if (PARTIDA) bruna.rumb = PARTIDA.iri.rumb;
{ const p = bruna.pos; if (p.y > 11.5 && p.y < 14 && p.z > 4 && (p.x > 27.7 && p.x < 28.85 || p.x > 30.1 && p.x < 31.2 && p.z < 5.25)) bruna.teletransporta(V(29.2, 12.05, 5.5)); }      // (1836) desada on ara hi ha l'armari
{ const real = VET ? new VetReal() : new IriReal(); await real.inicia(bruna, { solDir: uniform(V(0.2, 0.9, 0.4).normalize()), solColor: uniform(new THREE.Color(1, 0.9, 0.75)), horitzo: uniform(new THREE.Color('#8d98a0')), zenit: uniform(new THREE.Color('#3c4248')) } as never, renderer); if (real instanceof IriReal) real.enfosqueix(0.6, 0.36); }

// ---- L'estat ----
const e = {
  fora: ja('bombes') ? 1 : 0, foraObj: ja('bombes') ? 1 : 0, dins: ja('bombes') ? 1 : 0,            // la resclosa: 1, la porta de fora tancada
  entrada: !ja('gabia'), fletxa: ja('gabia'), bomba: !ja('gabia'), ple: ja('gabia') ? 1 : 0,                                                                  // les bombes
  y: ja('caseta') ? 12 : ja('menjador') ? 2 : ja('comptadors') ? 12 : INICI === 'tunel' ? 7 : 2, desti: null as number | null, buida: false,                                                             // la gàbia
  pou: [false, false], preu: 1.84, preuObj: 1.84, gent: (ja('menjador') ? 'fora' : 'sopen') as 'sopen' | 'avisats' | 'passen' | 'fora', gentT: 0, porta: ja('menjador') ? 1 : 0,
  vidres: ja('caseta') ? [0, 0, 0] : [1, -1, 1], planol: ja('caseta'), dalt: ja('caseta') ? 1 : 0, final: -1,
  t: 0,         // els segons de joc dins de la presa (la taula de temps del final: part.ts)
  radio: 0 as Emissora,      // (1842) la de la caseta
  torn: 0,      // els segons que fa que l'Iri és als comptadors sense tocar Aqua: al cap de TORN, el canvi de torn els fa sortir igualment
};
// la partida desada: l'estat tal com era (la gàbia on era, i si baixava buida, que acabi de baixar; si ja s'havia resolt la taula, amunt com queda després)
if (PARTIDA) { Object.assign(e, PARTIDA.e, { gentT: 0 }); if (e.planol) Object.assign(e, { y: 12, ple: 1, desti: null }); else if (e.gent === 'fora' && e.desti === null && e.y > 2.01) e.desti = 2; }
if (PARTIDA && !e.fletxa && !e.ple) e.bomba = true;      // (1873: a les partides d'abans, la bomba era aturada fins que es girava la fletxa)
const fet = new Set<string>(PARTIDA?.fet ?? []), un = (id: string, f: () => void) => { if (!fet.has(id)) { fet.add(id); f(); } }, L = (...ids: Parameters<Veus['diu']>) => void veus.diu(...ids), C = (...ids: Parameters<Veus['diu']>) => void veus.comenta(...ids);
const quieta = () => e.desti === null, aGabia = (p = bruna.pos) => p.x > 35.15 && p.x < 37.55 && Math.abs(p.y - e.y) < 0.6, aprop = (a: number, b: number) => Math.abs(a - b) < 0.01;

const radio = new Radio(scene, e.radio), extractor = new Extractor(scene); let radioParla = false, radioDiu = false, preuDiu = false; const espera = (t: number) => new Promise<void>((r) => despres(r, t * 1000));
/** (1842) El que es diu per la ràdio: mentre dura (també als silencis), no s'hi pot parlar a sobre. */
const parlen = (f: () => Promise<void>): void => { radioDiu = true; void f().finally(() => { radioDiu = false; }); };
/** El rètol «COTA 90» de la paret, al costat de la ràdio (sales.ts): l'Iri el mira quan en senten els números. */
const COTA = V(-20.66, 25.9, 1.25);
const MICRO = V(-19.8, 24, 0.58), clic = () => so.cop(2400, 0.018, 0.22);
/** (1873) La porta de fora baixa: «Tancada.», quan és a baix del tot. */
let tancant = false;
/** (1886) Les mans, mentre fa girar una roda o mou una palanca, i els poms de les tres palanques dels comptadors, on són ara. */
const mans = new Mans(), poms = s.palanques.map(() => V(0, 0, 0)), posaPoms = () => s.palanques.forEach((p, i) => p.localToWorld(poms[i].set(0, 0.39, 0)));
posaPoms();
/** Cap on van les tres palanques; el que fan (l'agulla, el preu, el timbre) ve quan ja són avall, `BAIXA` ms després. */
const avall = [e.pou[0], e.pou[1], fet.has('aqua-aturada')], BAIXA = 600;
/** (1886) La cadena: les mans la baixen un pam, el dipòsit s'obre quan és a baix, i torna amunt sola. -1, quieta. */
let tibada = -1;
function tibaCadena(dt: number): void {
  if (tibada < 0) return; const abans = tibada; tibada += dt; s.cadena.position.y = 1.9 - 0.15 * (ss(tibada, 0.25, 0.65) - ss(tibada, 0.95, 1.5));
  if (abans < 0.65 && tibada >= 0.65) { e.buida = true; C('pr-cadena'); } if (tibada > 1.5) tibada = -1;
}
const accions: Accio[] = [
  { id: 'penjadors', nom: () => 'prPenjadors', on: V(9.8, 8.6, 1.6), abast: 1.5, si: () => true, fes: () => L('pr-penjadors', 'pr-penjadors2', 'pr-penjadors3') },
  { id: 'portaFora', nom: () => (e.foraObj ? 'prObre' : 'prTanca'), on: V(8.9, 8.2, 5.9), abast: 1.3, palanca: s.palancaB, si: () => e.dins < 0.5 && !s.palancaB.agafada,
    fes: () => { const a = 1 - e.foraObj; void s.palancaB.estira(bruna, a).then(() => { e.foraObj = a; so.cop(180, 0.9, 0.4); tancant = !!a; }); } },      // la porta es mou quan la palanca ja ha fet tot el recorregut
  // (1934) la roda de tocar la porta i la palanca de la bomba: no hi fan res, però es proven; l'Iri diu què són i, de la porta, on és la palanca
  { id: 'rodaFora', nom: () => 'prRoda', on: V(1.2, 8.1, 2.5), abast: 1.5, si: () => e.dins < 0.5, fes: () => { mans.agafa(bruna, () => s.rodaA.localToWorld(V(0, 0.24, 0)), 0.9); so.cop(420, 0.2, 0.4); C(e.foraObj ? 'pr-roda1' : 'pr-roda0'); if (!e.foraObj) { bruna.atenta = V(8.9, 8.2, 5.9); despres(() => { bruna.atenta = null; }, 2600); } } },
  { id: 'palancaBomba', nom: () => 'prPalanca', on: V(30.3, 3.3, 2.45), abast: 1.3, si: () => true, fes: () => { so.cop(420, 0.12, 0.3); C(e.bomba ? 'pr-palanca-va' : 'pr-palanca-no'); } },
  { id: 'portaDins', nom: () => 'prPorta', on: V(10, 8, 4.1), ma: maneta(10.02, 10.16, 8.13, 3.38), abast: 1.2, si: () => e.dins < 0.5, fes: () => { if (!e.foraObj) return C('pr-dins'); e.dins = 1; so.cop(260, 0.6, 0.4); } },      // (1827) amb la de fora oberta, no vol: que no es noti

  // (gir del 2026-12-23) la bomba ja va i l'entrada és oberta: només cal girar la fletxa cap al muntacàrregues
  { id: 'fletxa', nom: () => 'prFletxa', on: V(26.3, 3.46, 2.38), abast: 1.4, si: () => valvula.t === (e.fletxa ? 0 : 1), fes: () => { e.fletxa = !e.fletxa; e.entrada = true; if (e.ple < 0.95) e.bomba = true; valvula.diu = true; mans.agafa(bruna, () => s.rodaF.localToWorld(V(0, 0.24, 0)), 1.6); } },

  { id: 'fre', nom: () => 'prFre', on: V(37.3, 0, 1.7), abast: 1.5, palanca: s.fre, si: () => aGabia() && quieta() && !s.fre.agafada, fes: () => {
    const puja = e.ple > 0.95 && !e.buida, baixa = e.ple < 0.05 || e.buida, va = puja ? !aprop(e.y, 12) : baixa && !aprop(e.y, 2); const tirat = s.fre.estira(bruna, va ? 1 : 0.16, va ? 0.75 : 0.5);
    void tirat.then(() => {      // (1727, 1882) sona, arrenca o en diu alguna cosa quan la palanca ja és avall
      so.cop(500, 0.15, 0.4); if (!puja && !baixa || baixa && aprop(e.y, 2)) C('pr-fre-no'); else if (puja && aprop(e.y, 12)) C('pr-fre-dalt');
      else if (aGabia() && quieta()) e.desti = puja ? (e.y < 6.9 ? 7 : 12) : e.y > 7.1 ? 7 : 2;
    });
  } },
  { id: 'cadena', nom: () => 'prCadena', on: V(36.2, 0, 1.2), abast: 1.1, si: () => aGabia() && quieta() && !e.buida && tibada < 0 && e.ple > 0.95 && e.y > 2.1, fes: () => { tibada = 0; mans.agafa(bruna, () => s.cadena.localToWorld(V(0, -0.54, 0)), 1.1); } },

  ...[0, 1].map((i): Accio => ({ id: 'pou' + i, nom: () => (['prPouA', 'prPouB', 'prPouAe', 'prPouBe'] as const)[i + (e.pou[i] ? 2 : 0)], on: poms[i], abast: 1.3, si: () => avall[i] === e.pou[i], fes: () => { mans.agafa(bruna, () => poms[i], 0.85); avall[i] = !e.pou[i]; despres(() => { e.pou[i] = avall[i]; e.preuObj += e.pou[i] ? 0.12 : -0.08; if (!e.pou[i]) C('pr-pou2'); else if (fet.has('preu')) C('pr-pou'); else un('preu', () => { preuDiu = true; void veus.diu('pr-pou').then(() => new Promise((r) => despres(r, 1400))).then(() => (e.gent === 'sopen' ? veus.diu('pr-preu', 'pr-preu2') : undefined)).then(() => new Promise((r) => despres(r, 3500))).then(() => { if (e.gent === 'sopen' && e.pou[i]) L('pr-pou-ningu'); }).finally(() => { preuDiu = false; }); }); }, BAIXA); } })),      // (1578) el preu puja, i quan torna a rajar, no baixa del tot
  { id: 'preu', nom: () => 'prPreu', on: V(32.9, 13.8, 1.25), abast: 1.6, si: () => bruna.pos.x < 32.35,      /* (2007: des del portal de la gàbia no es veu) */
    fes: () => (fet.has('preu') ? L('pr-val', 'pr-val2', 'pr-val3', 'pr-val4') : C('pr-val0')) },      // (1873) que val més com menys en surt, quan ho ha vist
  { id: 'aqua', nom: () => 'prAqua', on: poms[2], abast: 1.3, si: () => e.gent === 'sopen' && !avall[2], fes: () => { mans.agafa(bruna, () => poms[2], 0.85); avall[2] = true; despres(() => { fet.add('aqua-aturada'); if (DESA) decideix('aqua-aturada'); if (e.gent === 'sopen') { e.gent = 'avisats'; e.gentT = 0; veus.talla(); L('pr-timbre', 'pr-timbre2', 'pr-timbre3'); } }, BAIXA); } },
  { id: 'llibre', nom: () => 'prLlibre', on: V(22.5, 12.95, 2.6), abast: 1.5, si: () => !preuDiu, fes: () => (fet.has('llibre') ? C('pr-llibre3') : un('llibre', () => L('pr-llibre', 'pr-llibre2'))) },      // (2099)
  { id: 'portaMenjador', nom: () => 'prPorta', on: V(19.68, 13, 4.9), ma: maneta(19.75, 19.9, 13.13, 4.23), abast: 1.4, si: () => e.porta < 0.5, fes: () => { if (e.gent === 'fora' && !e.planol) { e.porta = 1; so.cop(700, 0.2, 0.3); } else C('pr-ara-no'); } },
  { id: 'sopa', nom: () => 'prSopa', on: V(8, 12.8, 1.9), abast: 1.9, si: () => true, fes: () => C('pr-sopa4') },

  { id: 'draga', nom: () => 'prVidre', on: V(107.9, 8.4, 4.35), abast: 2.2, si: () => true, fes: () => void miraGuarda(...(fet.has('draga') ? ['pr-draga4'] as const : ['pr-draga', 'pr-draga2', 'pr-draga3'] as const)) },      // (de prop, una cosa nova: 1478)

  ...[0, 1, 2].map((i): Accio => ({ id: 'vidre' + i, nom: () => (['prVidreA', 'prVidreB', 'prVidreC'] as const)[i], on: s.nanses[i].position, abast: 1.15, si: () => !e.planol && e.vidres[i] !== 0, fes: () => {
    if (fet.has('vidres') && veus.comentant_) veus.avanca();      // (1621) el comentari del primer vidre passa: si no, en córrer el segon semblava que es repetia
    e.vidres[i] = 0; mans.agafa(bruna, () => s.nanses[i].position, 1, true); so.cop(2600, 0.12, 0.14); un('vidres', () => C('pr-vidres'));      // (gir del 2026-12-23: cada vidre va al seu lloc d'un toc; el que compta és què s'hi veu)
    if (e.vidres.every((v) => v === 0)) { e.planol = mostrant = true; despres(() => void ensenyaDraga(), 900); }      // (només encaixa al mig, damunt la taula: 1480)
  } })),
  // (1942) després, les pinces dels vidres tornen a cada vista de la Draga
  ...VISTES.map((v, i): Accio => ({ id: 'vista-' + v, nom: () => (['prVistaA', 'prVistaB', 'prVistaC'] as const)[i], on: s.nanses[i].position, abast: 1.15, si: () => e.planol && !mostrant && cine !== 'holo', fes: () => { cine = 'holo'; holo.posaVista(v); so.cop(2600, 0.05, 0.12); } })),
  { id: 'portaDalt', nom: () => 'prPuja', on: V(-6.45, 17.4, 1.3), ma: maneta(-6.36, -6.24, 17.53, 0.63), abast: 1.4, si: () => e.dalt < 0.5, fes: () => { if (e.planol) { e.dalt = 1; so.cop(700, 0.2, 0.3); } else C('pr-encara'); } },
  // (1842) la ràdio de la guàrdia: la Kessel, i si es mou el dial, algú que diu on és l'aigua
  { id: 'radio', nom: () => (!e.radio ? 'prRadio' : e.radio === 1 && !fet.has('radio-veu') ? 'prDial' : 'prRadioTreu'), on: radio.on, abast: 2, si: () => !radio.busca && !radioDiu, fes: () => {
    if (!e.radio) { e.radio = fet.has('radio-veu') ? 2 : 1; so.cop(3000, 0.02, 0.25); if (e.radio === 1) un('radio', () => parlen(async () => { await espera(1.4); await veus.diu('pr-ra-k'); await espera(2.6); await veus.diu('pr-ra-k2'); await espera(0.7); await veus.diu('pr-ra-iri'); })); }
    else if (e.radio === 1 && !fet.has('radio-veu')) { e.radio = 2; mans.agafa(bruna, () => radio.on, 1.8, true); fet.add('radio-veu'); if (DESA) decideix('radio-nivells'); so.to(1900, 420, 1.1, 0.02); parlen(async () => { await espera(0.9); so.to(500, 1300, 0.7, 0.012); await espera(1.9); await veus.diu('pr-ra-n', 'pr-ra-n2'); await espera(0.6); bruna.atenta = COTA; await veus.diu('pr-ra-iri2'); await espera(0.5); bruna.atenta = null; await veus.diu('pr-ra-vet', 'pr-ra-iri3', 'pr-ra-vet2', 'pr-ra-iri4'); }); }
    else { e.radio = 0; so.cop(2600, 0.02, 0.25); }
  } },
  // (1847) i s'hi pot parlar, un cop a cada emissora: la Kessel no escolta; la dona de Lessa contesta amb dos clics, i a Cabal se'n recorda (barri/main.ts)
  { id: 'micro', nom: () => 'prMicro', on: MICRO, abast: 1.8, si: () => !!e.radio && !radio.busca && !radioDiu && !fet.has('micro' + e.radio), fes: () => {
    const k = e.radio; fet.add('micro' + k); if (k === 2 && DESA) decideix('radio-resposta');
    let parla = true; mans.agafa(bruna, () => MICRO, 60, true, () => parla);      // (la mà, al botó mentre hi parla)
    parlen(async () => {
      clic(); await espera(0.3); await veus.diu(k === 2 ? 'pr-mi-n' : 'pr-mi-k'); clic(); parla = false; await espera(k === 2 ? 2.4 : 1.3);
      if (k === 1) { await veus.diu('pr-mi-k2'); await espera(0.5); await veus.diu('pr-mi-vet', 'pr-mi-iri'); }
      else { clic(); await espera(0.45); clic(); await espera(1.4); await veus.diu('pr-mi-n2', 'pr-mi-vet2', 'pr-mi-n3'); }
    });
  } },
  { id: 'baldo', nom: () => 'prBaldo', on: V(-20.92, 24.2, 3.2), ma: maneta(-20.86, -20.74, 24.33, 2.53), abast: 1.4, si: () => e.final < 0 && !radioDiu, fes: () => { e.final = 0; so.cop(1400, 0.1, 0.4); } },
];

/** Des que encaixa el dibuix fins que n'han parlat: ni es desa (l'explicació es perdria) ni hi ha pista. */
let mostrant = false;
function pista(): keyof typeof T.pistes | null {
  const p = bruna.pos; if (mostrant) return null;
  // (1590) a la resclosa, la primera només posa en camí; després, el pas que toca ara (no tota la solució d'una vegada)
  if (e.dins < 0.5) return !e.foraObj ? 'pr-resclosa-fora' : 'pr-resclosa-dins'; if (!fet.has('bombes') && p.x < 22 && p.y > 4) return 'pr-endavant';      // (1873) la bomba encara no l'ha vista
  if (e.planol) return p.x > -6.4 ? 'pr-surt0' : p.x > -14.9 ? 'pr-surt' : e.radio === 2 || fet.has('radio-veu') ? 'pr-surt2' : !fet.has('radio') ? 'pr-radio' : e.radio ? 'pr-radio2' : 'pr-surt2';      // (1895: a la caseta ja és a dalt; i del dial, només amb la ràdio engegada)
  if (p.x < 1.2 && p.y > 13 || p.y > 16) return fet.has('oficina') ? (fet.has('vidres') || zona(p) === 'taula' ? 'pr-oficines' : 'pr-oficines0') : p.y > 16 ? 'pr-amunt2' : 'pr-amunt';      // (1939: a dalt, ja no diu de pujar)
  if (e.gent === 'fora') return p.x < 18 ? 'pr-puja' : 'pr-menjador';
  if (e.gent === 'avisats' || e.gent === 'passen') return 'pr-amaga';
  // (2038) a dalt, des de la gàbia encara no se'n veu cap, de comptador; i del menjador i del torn, només quan ja n'han parlat
  if (p.y > 11.5 && p.x > 33 && e.desti === null) return 'pr-endavant';
  if (p.y > 11.5) return fet.has('comptadors') && (veus.dites.includes('pr-comptadors4') || veus.totCallat) ? 'pr-comptadors' : 'pr-comptadors0';
  if (e.desti !== null) return 'pr-gabia-va';      // (1602) el fre ja és deixat anar
  const vista = fet.has('gabia');      // (1871) si encara no ha vist la gàbia, les pistes no parlen del dipòsit ni del pes
  if (e.ple > 0.95) return vista ? (e.y > 6.5 ? 'pr-fre7' : 'pr-fre') : 'pr-fre0';      // (1935: al pis del mig, encara pot pujar)
  if (e.fletxa && !e.buida && e.ple < 0.05 && e.y > 2.1) return 'pr-gabia-baixa';      // (1613) a dalt i buida no s'omple: només beu a baix
  if (e.buida) return null;      // (es buida: que no digui que s'omple)
  if (e.fletxa) return vista ? 'pr-omple' : 'pr-omple0';
  return vista ? 'pr-bombes' : fet.has('fletxa-vista') ? 'pr-bombes-f' : 'pr-bombes0';
}

// ---- On és, i d'on es mira ----
/** (1836) Al racó de la L. Des de la porta de la gàbia (33; 3,4), la vista passa arran de la punta de l'armari (30,9; 4,95): darrere la punta (30,4) ja no es veu (2043). */
const raco = (p: THREE.Vector3) => p.y > 11.5 && p.y < 15 && p.x > 28.3 && p.x < 31.9 && p.z > 4.9, amagada = (p: THREE.Vector3) => raco(p) && p.x < 30.4;
function zona(p: THREE.Vector3, abans?: Zona): Zona {
  if (p.x < -14.9) return 'caseta'; if (p.x < -6.9) return 'escala2';
  if (p.y > (abans === 'escala' ? 16.45 : 15.9)) return p.x < -0.5 ? 'replà' : p.x > 7.6 && p.x < 14.4 && p.z > 4 ? 'taula' : 'oficines';
  if ((p.x < 1 || p.x < 1.6 && p.z > 3.6) && p.y > 11.5) return 'escala';
  if (p.x > 39) return p.x > 101.5 || p.x > 100 && (p.z < 3.5 || p.z > 5.2) ? 'vidre' : 'tunel';      // (1936: al racó de davant de la porta, encara a la sala)
  if (p.x > 34.9) return 'gabia';
  if (p.x > 33.05 && (p.y < 10 || p.y > 11.5)) return 'pas';
  if (p.y > 11.5) return p.x < 18 && p.z < 3.4 ? p.x > 10.8 ? 'sopa2' : 'sopa' : p.x < 19.6 ? 'menjador' : raco(p) || p.x > 30.9 && p.z > 3.7 ? 'amagada' : 'comptadors';
  return p.x < 11 ? 'resclosa' : 'bombes';
}
/** La càmera de cada sala: fixa, o que llisca pel sostre a les llargues. `q`: quant mira cap al lloc fix (1) o cap a l'Iri (0). */
const CAMERES: Record<Zona, (p: THREE.Vector3) => { pos: THREE.Vector3; mira: THREE.Vector3; q: number; fov?: number }> = {
  // (1621) llisca pel sostre cap a la porta amb l'Iri: fixa a l'esquerra, girada cap a la porta, la paret de la dreta tapava un quart de la imatge
  resclosa: (p) => ({ pos: V(clamp(p.x - 4, 1.45, 4.6), 10.4, 5.75), mira: V(clamp(p.x + 1, 6.6, 8.6), 8, 2.2), q: 0.6, fov: 64 }),
  // (1476) davant de la bomba, la càmera s'enfila perquè la bomba i el volant no tapin l'Iri al volant de l'entrada; al fons, en lloc de quedar-li a
  // sobre, la càmera es desplaça per la paret del fons fins a la cantonada del llac, alta, i mira cap al riu: el racó i la porta de la gàbia es veuen
  bombes: (p) => {
    const s = ss(p.x, 25, 31.5), alt = 2.4 * (1 - ss(p.x, 22.5, 25)) * (1 - ss(p.y, 2.6, 4.2));
    // (1552) al fons, la càmera ja no va a la cantonada del llac (el dipòsit i el tub li tapaven l'Iri): passa a la paret del darrere, per sobre del
    // banc, i mira cap a la palanca de la bomba i el pas de la gàbia; gairebé a plom de l'Iri, perquè el tub vertical (x 31.8, z 2.2) no li quedi al davant
    const pos = V(lerp(clamp(p.x + 8, 21.5, 32.5), clamp(p.x - 0.9, 26.5, 31.9), s), p.y + 3.1 + alt + 1.9 * s, lerp(5.75, 5.95, s));
    // (1621) a baix, a sota i al costat de l'escala, l'escala i el dipòsit la tapaven: la càmera passa a la banda de la sala, a prop i alta
    pos.lerp(V(clamp(p.x + 2.5, 16, 21), 6.3, 3.75), (1 - ss(p.x, 19.4, 21.2)) * (1 - ss(p.y, 2.6, 3.6)) * (1 - ss(p.z, 4, 4.5)));
    return { pos, mira: V(p.x + 1.6 * s, p.y + 0.8, lerp(2.6, 2.6, s)), q: lerp(0.75, 0.45, s) };
  },
  // el pas de les bombes (i el dels comptadors) a la gàbia: des de la sala, per sobre de l'Iri i mirant cap a la gàbia, la mateixa banda que la gàbia
  pas: (p) => { const b = p.y > 11 ? 12 : 2; return { pos: V(31.2, b + 2.5, 3.0), mira: V(p.x + 2.5, b + 0.9, 3.4), q: 0.5 }; },
  // a la cantonada del costat del llac i alta: no queda a sobre de l'Iri en entrar, i es veuen el fre, la cadena i la sortida del túnel
  // (2098) al costat del fre, la biga del mig la tapava: la càmera passa a l'altra banda de la gàbia
  gabia: (p) => { const k = ss(p.x, 36.3, 36.9) * (1 - ss(p.z, 2.5, 3.3)); return { pos: V(35.45, p.y + 3.3, lerp(0.85, 4.9, k)), mira: V(lerp(36.6, 37.2, k), p.y + 0.9, lerp(3.6, 1.7, k)), q: 0.45, fov: 70 }; },
  // per darrere de l'Iri, com la pista: anant cap a la pista es va endavant, sense girs; al final, la càmera passa la porta i entra a la sala
  tunel: (p) => ({ pos: V(Math.max(p.x - 4.5, 38.2) + 3.3 * ss(p.x, 99, 101.5), 9 + 0.3 * ss(p.x, 43.5, 45), 4.75), mira: V(p.x + 2, 8, 4.35), q: 0.5 }),
  vidre: (p) => ({ pos: V(100.4, 9.55, 7.85), mira: V(114, 8, 3.5), q: lerp(0.1, 0.55, ss(p.x, 101, 103.5)), fov: 66 }),
  // per la banda del menjador (mirant cap a la gàbia, com el pas i el menjador); a la punta de l'avís, des de la paret dels rellotges; a la punta de la
  // gàbia, abans de l'armari, perquè no la tapi
  comptadors: (p) => {
    // (1766) a les dues cantonades de l'entrada quedava tallada, a tocar de la càmera: a la del fons, la càmera passa a l'altra banda; a la del vidre, mira més cap a ella
    const fons = (1 - ss(p.x, 21.2, 22.6)) * (1 - ss(p.z, 1.6, 2.8)), prop = (1 - ss(p.x, 24, 25.5)) * ss(p.z, 4.8, 5.6);
    const pos = V(Math.max(p.x - 5, 20.4), 15.05, p.x < 27 ? lerp(0.9, 5.85, ss(p.x, 21, 24.5)) : lerp(5.85, 3.9, ss(p.x, 29.5, 31.5))).lerp(V(22.6, 15.05, 4.4), fons).lerp(V(20.4, 15.05, 2.2), prop * ss(p.x, 21, 22));
    return { pos, mira: V(p.x + 1, 13.1, 1.6), q: lerp(0.65, 0.2, Math.max(fons, prop)) };
  },
  // (2043) també a la volta de la punta de l'armari, que abans la tapava: des d'allà es mira la punta, i gira amb ella cap al racó
  amagada: (p) => { const k = ss(p.x, 29.8, 31.2); return { pos: V(30.3, 15.25, 3.5), mira: V(lerp(29.4, 31.3, k), 13.0, lerp(6.1, 5, k)), q: 0.75, fov: 66 }; },
  // al final del passadís, la càmera no arriba a la porta de l'escala i mira més cap a l'Iri: les cames no queden fora
  menjador: (p) => ({ pos: V(clamp(p.x - 5.5, 2.6, 10), 15.0, 5.6), mira: V(p.x + 1, 13.1, 3), q: lerp(0.3, 0.6, ss(p.x, 3, 6)), fov: 62 }),
  sopa: () => ({ pos: V(12.6, 14.5, 2.9), mira: V(7.6, 12.9, 1.6), q: 0.75, fov: 50 }),
  // (1766) l'altra meitat de la sala, girada: la de la sopa li quedava d'esquena i l'Iri no es veia
  sopa2: (p) => ({ pos: V(clamp(p.x - 4.6, 7.6, 11.2), 14.6, 2.9), mira: V(p.x + 1, 12.9, 1.5), q: 0.5, fov: 56 }),
  escala: () => ({ pos: V(-5.8, 19.2, 5.8), mira: V(-1, 14.4, 4.9), q: 0.4, fov: 62 }),
  replà: () => ({ pos: V(1.6, 19.3, 5.7), mira: V(-5.5, 17.2, 1.8), q: 0.6, fov: 62 }),
  oficines: (p) => ({ pos: V(clamp(p.x - 5, -5.6, 8), 19.1, 5.7), mira: V(p.x + 1.5, 17.3, 2.6), q: 0.6 }),
  // la de prop de la taula segueix l'Iri de costat (sense, a les puntes quedava tallada)
  taula: (p) => ({ pos: V(11 + (p.x - 11) * 0.6, 19.75, 5.9), mira: V(11 + (p.x - 11) * 0.3, e.planol ? 17.85 : 17.2, 3.15), q: 0.8, fov: 66 }),
  // per darrere i per sobre de l'Iri, mirant escala amunt: dalt es veu la porta de la caseta (abans, de cara i al final a sobre del cap)
  escala2: (p) => ({ pos: V(Math.min(p.x + 3.4, -6.7), Math.min(p.y + 2.4, 25.6), 1.3), mira: V(p.x - 2.5, p.y + 1, 1.3), q: 0.35, fov: 64 }),
  // (1766) al racó de sota la càmera, la càmera corre per la paret cap a la porta i se la mira
  caseta: (p) => { const k = ss(p.x, -17.4, -16.4) * ss(p.z, 3.6, 4.8); return { pos: V(-15.15, 25.8, lerp(5.8, 2.5, k)), mira: V(-19.4, 24.1, 2.4), q: lerp(0.6, 0.15, k), fov: 64 }; },
};

// ---- Les tecles ----
const tecles = new Set<string>(); let bloqMaj = false, accio: Accio | null = null, pistaFi = 0;
// (1390) amb la E, l'Iri primer s'acosta a l'element (Bruna.acosta); les proves (amb `id`), de seguida
/** (1885) La maneta d'una porta (models/sales.py, porta): `x0`–`x1`, el gruix; la de la cara on és l'Iri. */
function maneta(x0: number, x1: number, y: number, z: number): () => THREE.Vector3 { return () => V(bruna.pos.x > (x0 + x1) / 2 ? x1 + 0.06 : x0 - 0.06, y, z); }
const toca = (id?: string): boolean => {
  const a = id ? accions.find((x) => x.id === id && potTocar(x)) : accio; if (!a) return false; const on = a.ma ? a.ma() : a.on.y ? a.on : V(a.on.x, e.y + 1.2, a.on.z), f = familia(a.nom()), fes = () => { if (!potTocar(a, true)) return; so.accio(f, a.palanca ? MA : 0); a.fes(); }; veus.tocat = a.id + ':' + a.nom();
  if (a.palanca) { if (id) fes(); else bruna.vesI(a.palanca.lloc(), fes); return true; }
  bruna.acosta(on, fes, id ? 9 : Math.min(0.7, a.abast * 0.5), f); return true;      // (1882) `fes`, quan la mà hi arriba
};
/** `ja`: la mà ja hi és; una frase que hagi començat pel camí no li treu l'acció. */
const potTocar = (a: Accio, ja = false) => a.si() && (ja || !(veus.parlant && !veus.comentant_)) && e.final < 0      /* (1621) durant una conversa, la E passa el text: sense rètol, que no sembli que la porta respon */ && e.gent !== 'passen' && (quieta() || !aGabia()) && (ja || !s.fre.agafada && !s.palancaB.agafada && !mans.ocupades) && Math.hypot(a.on.x - bruna.pos.x, a.on.z - bruna.pos.z) < a.abast && (!a.on.y || Math.abs(a.on.y - bruna.pos.y - 1) < 1.6);
for (const n of ['keydown', 'keyup', 'mousemove'] as const) window.addEventListener(n, (v) => { bloqMaj = v.getModifierState('CapsLock'); });
window.addEventListener('keydown', (v) => {
  engega(); tecles.add(v.code); if (v.repeat) return;
  if (cine === 'holo' && !mostrant && v.code !== 'KeyQ') {      // (1942) mirant-se una vista: A i D, les altres; la E o caminar, deixar-ho
    const d = v.code === 'KeyD' || v.code === 'ArrowRight' ? 1 : v.code === 'KeyA' || v.code === 'ArrowLeft' ? -1 : 0;
    if (d) { holo.posaVista(VISTES[(VISTES.indexOf(holo.vista!) + d + 3) % 3]); so.cop(2600, 0.05, 0.12); return; } if (['KeyE', 'KeyW', 'KeyS', 'ArrowUp', 'ArrowDown', 'Enter'].includes(v.code)) { deixaVista(); return; }
  }
  if (v.code === 'KeyG' && Q.has('dbg')) art.canvia();
  if (v.code === 'KeyE' && !(veus.retoca(accio ? accio.id + ':' + accio.nom() : null) && toca()) && !veus.avanca()) toca();      /* (1563) durant un comentari, la E torna a tocar */ if (v.code === 'Enter') veus.avanca();      // (si algú parla, la E passa el text i prou, com a la vall: 1477)
  if (v.code === 'Escape') pistaFi = 0;
  if (v.code === 'KeyQ') { const p = pista(); if (tempsJoc() < pistaFi) pistaFi = 0; else if (p) { el('pista').textContent = T.pistes[p]; pistaFi = tempsJoc() + 7000; } }
});
window.addEventListener('keyup', (v) => tecles.delete(v.code)); window.addEventListener('blur', () => tecles.clear());
renderer.domElement.addEventListener('mousedown', () => { engega(); veus.avanca(); });
window.addEventListener('resize', () => { camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); renderer.setSize(innerWidth, innerHeight); });

/** En una escala de graons: cap on va (1 amunt, -1 avall, 0 quieta), o null si no n'hi ha cap a tocar. */
let escalaAra: Graons | null = null; const premuda = { tecla: '', sentit: 0 as -1 | 0 | 1, t: -9 }; const continua = new Continua();
function graons(n: Entrada, yaw: number): -1 | 0 | 1 | null {
  const len = Math.hypot(n.x, n.z), dx = len ? (-Math.sin(yaw) * n.z + Math.cos(yaw) * n.x) / len : 0, amunt = -dx, hi = bruna.estat === 'graons' && !!escalaAra;
  if (!hi) {
    escalaAra = ESCALES.find((g) => {
      const d = bruna.llarg(g), L = g.n * g.fons, y = g.peu.y + g.alt * clamp(d / g.fons, 0, g.n);
      if (Math.abs(bruna.pos.z - g.peu.z) > (g === ESCALES[1] ? 1.3 : 0.6) || d < -0.2 || d > L + 0.1 || Math.abs(bruna.pos.y - y) > 0.7) return false;
      return d < 0.2 ? amunt > 0.3 : d > L - 0.3 ? amunt < -0.3 : true;
    }) ?? null;
    if (!escalaAra) return null;
  }
  const sentit = amunt > 0.25 ? 1 : amunt < -0.25 ? -1 : 0, tecla = `${n.x},${n.z}`;
  // (2045) la mateixa tecla, deixada un moment i tornada a prémer, continua cap on anava, encara que la càmera hagi canviat de banda
  if (!len) return 0; if (tecla !== premuda.tecla || ara - premuda.t > 1.5) { premuda.tecla = tecla; premuda.sentit = sentit; } premuda.t = ara;
  return premuda.sentit;
}

// ---- El món, a cada fotograma ----
const color = (m: THREE.Mesh, c: string) => (m.material as THREE.MeshStandardNodeMaterial).color.set(c), SEC = '#5b626a', AMB = '#3f93aa';
/** (1830) A la resclosa, de tant en tant, una gota cau del marc de la porta de fora al bassal. Mai a compàs. */
let gotaEspera = 3;
function goteja(dt: number): void {
  (s.gotaT.value as number) += dt; const g = s.gota, prop = 1 - bruna.pos.distanceTo(g.position) / 13; if (bruna.pos.x > 11 || bruna.pos.y > 9) { g.visible = false; return; }
  if (!g.visible) { gotaEspera -= dt; if (gotaEspera <= 0) { g.visible = true; g.position.y = 10.6; g.userData.v = 0; } return; }
  g.userData.v += 7 * dt; g.position.y -= g.userData.v * dt; if (g.position.y > 7.04) return;
  g.visible = false; s.gotaT.value = 0; so.gota(Math.max(0, prop) * 0.55); gotaEspera = Math.random() < 0.2 ? 0.5 + Math.random() * 0.6 : 2.4 + Math.random() * 6;
}
/** (1831) La vàlvula de tres vies: 0, cap al muntacàrregues; 1, cap enfora. La roda i la fletxa van juntes, a poc a poc, quan les mans ja hi són. */
const valvula = { t: e.fletxa ? 0 : 1, diu: false };
function giraValvula(dt: number): void {
  if (mans.venen) return; const v = e.fletxa ? 0 : 1; if (valvula.t !== v) valvula.t = clamp(valvula.t + Math.sign(v - valvula.t) * dt / 1.3, 0, 1);
  else if (valvula.diu) { valvula.diu = false; C(!e.fletxa ? 'pr-fletxa-riu' : fet.has('gabia') ? 'pr-fletxa-pes' : 'pr-fletxa-pes0'); }      // (1873) quan la fletxa ja hi és
  const k = ss(valvula.t, 0, 1); s.fletxa.rotation.z = k * Math.PI / 2; s.rodaF.rotation.z = -k * Math.PI * 1.5;
}
/** (1834) Les reixes de la gàbia i les dels pisos: es tanquen abans d'arrencar, i en arribar només s'obre la del costat on hi ha pis. */
let trinca = 0;
function reixes(dt: number): void {
  const a = (y: number) => quieta() && aprop(e.y, y), obre = [a(2) || a(12), a(7)]; let corre = false;
  s.portes.forEach((r, i) => { const abans = r.porta.t; if (frame < 2) r.porta.salta(!obre[i]); else if (r.porta.mou(dt, !obre[i])) corre = true; if (abans !== r.porta.t && r.porta.quieta) so.cop(420, 0.09, 0.3 * propGabia()); r.cos.solida(!obre[i] || r.porta.t > 0.45); });
  s.reixes.forEach((r, i) => { const o = a([2, 7, 12][i]); if (frame < 2) r.porta.salta(!o); else r.porta.mou(dt, !o); r.cos.solida(!o || r.porta.t > 0.45); });
  if (corre && (trinca -= dt) < 0) { trinca = 0.045 + Math.random() * 0.03; so.cop(1900 + Math.random() * 1500, 0.035, 0.16 * propGabia()); }
}
/** (1940) Una corredissa que entra a la paret s'aprima una mica en entrar-hi: si no, la nansa en sortia. `d`, quant ha corregut (m). */
const prima = (d: number) => 1 - 0.42 * ss(d, 0.02, 0.35); let obertura = 0;
const propGabia = () => clamp(1.15 - Math.hypot(bruna.pos.x - 36.3, bruna.pos.y - e.y) / 12, 0, 1);
function mou(dt: number): void {
  // la resclosa
  e.fora = damp(e.fora, e.foraObj, 1.6, dt); s.fulles.forEach((f, i) => { f.rotation.y = (i ? -1 : 1) * (1 - e.fora) * 1.53; }); s.portaFora.solida(e.foraObj > 0); if (tancant && e.fora > 0.97) { tancant = false; C('pr-tancada'); }
  s.palancaB.actualitza(dt, e.foraObj); goteja(dt); llumFalla.actualitza(dt, bruna.pos.x, zonaAra === 'tunel', (v) => so.cop(2700, 0.012, 0.13 * v)); if (bruna.pos.x < -14) extractor.actualitza(dt, ara); radio.emissora = e.radio; radio.actualitza(mans.venen ? 0 : dt, ara); radioParla = veus.parlant;
  s.portaDins.solida(e.dins < 0.5); s.portaDins.mesh.rotation.y = damp(s.portaDins.mesh.rotation.y, -e.dins * 1.55, 2, dt);
  // les bombes
  const passa = e.entrada && e.bomba, alPes = passa && !valvula.t && e.fletxa && e.y < 2.1 && !e.buida;      // (1894) l'aigua hi va quan la roda ja ha fet tota la volta
  if (alPes && e.ple < 1) { e.ple = Math.min(1, e.ple + dt / 8); if (e.ple === 1) { e.bomba = false; if (bruna.pos.y < 10) L(fet.has('gabia') ? 'pr-ple' : 'pr-ple0'); } }
  if (e.buida) { e.ple = Math.max(0, e.ple - dt / 3); if (!e.ple) { e.buida = false; if (e.entrada) e.bomba = true; } }      // (1602) buidat amb la cadena, la bomba torna a engegar: a baix es torna a omplir sol
  color(s.tubs.entra, AMB); color(s.tubs.bomba, e.entrada ? AMB : SEC); color(s.tubs.surt, e.entrada ? AMB : SEC); color(s.tubs.fora, e.entrada && valvula.t > 0.5 ? AMB : SEC); for (const t of [s.tubs.pes, s.tubs.puja]) color(t, alPes || e.entrada && valvula.t < 0.5 ? AMB : SEC);
  s.volant.rotation.z -= dt * (e.bomba ? (e.entrada ? 3 : 8) : 0); s.rodaE.rotation.z = damp(s.rodaE.rotation.z, e.entrada ? 0 : 4, 3, dt); giraValvula(dt); s.palancaP.actualitza(dt, e.bomba ? 1 : 0); s.fre.actualitza(dt, e.desti !== null ? 1 : 0); tibaCadena(dt);
  s.nivell.scale.y = Math.max(0.01, e.ple * 2); s.nivell.position.y = 2.1 + e.ple;
  // la gàbia i el contrapès: l'una puja el que l'altre baixa
  reixes(dt);
  if (e.desti !== null && s.portes.every((r) => r.porta.t === 1)) { const d = e.desti - e.y, v = clamp(Math.abs(d) * 1.6, 0.12, 1.5); if (Math.abs(d) <= v * dt) { e.y = e.desti; e.desti = null; so.cop(160, 0.4, 0.5); } else e.y += Math.sign(d) * v * dt; }
  s.gabia.position.y = e.y; s.dip.position.y = 14 - e.y; s.terraGabia.mesh.position.y = e.y - 0.1; cosGabia.setTranslation({ x: 36.3, y: e.y - 0.1, z: 3.1 });
  s.dipAigua.visible = e.ple > 0.01; s.dipAigua.scale.y = Math.max(0.01, e.ple * 1.85); s.dipAigua.position.y = 0.05 + e.ple * 0.92;
  for (const [c, y] of [[s.cables[0], e.y + 2.7], [s.cables[1], 16 - e.y]] as const) { c.scale.y = Math.max(0.1, 17.2 - y); c.position.y = (17.2 + y) / 2; } s.politja.rotation.z = -e.y / 0.95;
  // els comptadors
  { const d = e.preuObj - e.preu; e.preu += Math.sign(d) * Math.min(Math.abs(d), dt * 0.06); s.preu(e.preu, d > 0.004); }
  s.agulles.forEach((a, i) => { const parat = i === s.iA && e.pou[0] || i === s.iB && e.pou[1] || i === s.iC && fet.has('aqua-aturada'); if (!parat) a.m.rotation.z -= dt * a.v; });
  // (1894) la d'Aqua, avall només si l'ha baixada l'Iri, i s'hi queda; si se'n van pel canvi de torn, el que es veu és el timbre
  if (!mans.venen) s.palanques.forEach((p, i) => { const r = avall[i] ? 0.7 : -0.3; p.rotation.x = frame < 2 ? r : damp(p.rotation.x, r, 6, dt); }); posaPoms(); mans.actualitza(dt);
  const toc = e.gent === 'avisats' && Math.sin(ara * 9) > 0; (s.timbre.material as THREE.MeshStandardNodeMaterial).emissive.set(toc ? 0xff5030 : 0); if (toc && !tocAbans) so.to(1150, 1140, 0.16, 0.05); tocAbans = toc;
  if (e.gent === 'sopen' && fet.has('comptadors') && veus.totCallat && bruna.pos.y > 11.5) { e.torn += dt; if (e.torn > TORN) { e.gent = 'avisats'; e.gentT = 0; fet.add('torn'); L('pr-torn', amagada(bruna.pos) ? 'pr-torn3' : 'pr-torn2'); } }
  gent(dt);
  s.portaMenjador.solida(e.porta < 0.5); s.portaMenjador.mesh.position.z = damp(s.portaMenjador.mesh.position.z, 4.9 - e.porta * 1.8, 3, dt); s.portaMenjador.mesh.scale.x = prima(4.9 - s.portaMenjador.mesh.position.z); s.ull.position.z = s.portaMenjador.mesh.position.z;      // (1890) el vidre corre amb la porta i entra a la paret amb ella
  // la taula de llum
  if (!mans.venen) s.vidres.forEach((m, i) => { m.position.x = damp(m.position.x, 11 + e.vidres[i] * 0.85, 7, dt); s.nanses[i].position.x = [9.4, 11, 12.6][i] + (m.position.x - 11) * 0.5; });
  holo.actualitza(dt, cine === 'puja' || cine === 'holo');
  if (e.planol && e.porta < 0.5 && !mostrant && bruna.pos.y > 11.5 && bruna.pos.y < 15.5 && ara > murmuri) { murmuri = ara + 7 + Math.random() * 5; so.gent(clamp(1.1 - Math.abs(bruna.pos.x - 21) / 16, 0.2, 1)); }      // (els que han pujat, rere la porta del menjador)
  s.portaDalt.solida(e.dalt < 0.5); s.portaDalt.mesh.position.z = damp(s.portaDalt.mesh.position.z, 1.3 + e.dalt * 1.75, 3, dt); s.portaDalt.mesh.scale.x = prima(s.portaDalt.mesh.position.z - 1.3);
  // (1944) la de la caseta s'obre enfora, sobre la frontissa de la banda del llac, com des de la coronació
  if (e.final >= 0) { obertura = damp(obertura, 1, 3.4, dt); const a = obertura * 1.8, m = s.portaCaseta.mesh; m.rotation.y = a; m.position.x = -20.8 - 0.85 * Math.sin(a); m.position.z = 4.05 - 0.85 * Math.cos(a); }
  claror.actualitza(e.final, 3.2 + 1.7 * obertura, bruna.pos);
}
/** Els plans d'escena: `puja`, l'holograma que s'aixeca de la taula, per sobre de l'espatlla de l'Iri; `holo`, les vistes (holograma.ts); `guarda`, la guarda del túnel. null, la càmera de sempre. */
type Cine = 'puja' | 'holo' | 'guarda' | null; let cine: Cine = null, cineAbans: Cine = null, murmuri = 0; const pla = { x: 0 }; if (e.planol) holo.salta();
/** (1942) El descobriment: la Draga s'aixeca de la taula i passa per les tres vistes, cadascuna amb el seu tros de conversa. L'Iri vol l'original, i només marxa perquè sent gent. */
async function ensenyaDraga(): Promise<void> {
  cine = 'puja'; holo.obre(); so.cop(2100, 0.05, 0.2); so.to(95, 190, 2.8, 0.09); so.to(380, 760, 2.4, 0.02); await espera(2.9); await veus.diu('pr-planol', 'pr-planol-gran', 'pr-planol-mida');
  cine = 'holo'; holo.posaVista('front'); await espera(0.4); await veus.diu('pr-planol-boca');
  holo.posaVista('dalt'); await veus.diu('pr-planol-llom');
  holo.posaVista('babord'); await veus.diu('pr-planol-v', 'pr-planol-v2'); holo.mestra = true; await veus.diu('pr-planol-mestra', 'pr-planol-mestra2', 'pr-planol-mestra3'); holo.mestra = false; await veus.diu('pr-planol2', 'pr-planol3');
  cine = null; holo.posaVista(null); await veus.diu('pr-planol4', 'pr-planol5', 'pr-planol6', 'pr-planol7');
  // el muntacàrregues torna a pujar, amb la gent de la Kessel: se senten els cables i les veus, i després en parla
  e.y = 2; e.ple = 1; e.desti = 12; e.porta = 0; await espera(1.7); so.gent(0.8); await espera(2.1); await veus.diu('pr-cables', 'pr-cables2', 'pr-cables3', 'pr-cables4'); mostrant = false; murmuri = ara + 4;
}
const deixaVista = () => { cine = null; holo.posaVista(null); };
/** Quants segons triga el canvi de torn, si l'Iri no atura Aqua. */
const TORN = 70;
/** (1837) La tensió dels comptadors: entra quan se senten les culleres, puja amb les palanques i el timbre, calla mentre passen i se'n va amb la gàbia. */
function tensio(z: Zona): void {
  if (e.gent === 'fora' || z !== 'comptadors' && z !== 'amagada') return musica.tensio(0, 0);
  if (e.gent === 'passen') return musica.tensio(0.3, 0, 0.12, 0.5);
  if (e.gent === 'avisats') return musica.tensio(0.42, 0.5, 0.6, 0.35);
  const tocat = e.pou[0] || e.pou[1] || fet.has('preu'); musica.tensio(tocat ? 0.27 : 0.16, tocat ? 0.22 : 0.09);
}
/** Les dues ombres: s'alcen, surten del menjador, passen per davant de l'armari i s'enduen la gàbia. No surten fins que l'Iri s'ha amagat. */
let tocAbans = false, recorda = 0, crits = 0;
function gent(dt: number): void {
  e.gentT += dt; const p = s.ombraPorta; p.visible = e.gent === 'sopen' || e.gent === 'avisats' || e.planol && e.porta < 0.5; { const c = ara % 16, on = e.gent === 'avisats' || c < 5 || c >= 8 && c < 13 ? 4.9 : c < 8 ? 6.1 : 3.7, d = on - p.position.z; p.position.z += Math.sign(d) * Math.min(Math.abs(d), dt * 0.8); }      // s'atura darrere del vidre, se'n va cap a un costat i torna; avisats, s'hi queda
  if (e.gent === 'avisats') {
    if (amagada(bruna.pos) && veus.totCallat && e.gentT > 2) { e.gent = 'passen'; e.gentT = 0; e.porta = 1; if (fet.has('torn')) L('pr-veuT1', 'pr-veuT2'); else L('pr-veu1', 'pr-veu2', 'pr-veu3'); }
    else if (!amagada(bruna.pos) && bruna.pos.y > 11.5 && bruna.pos.x > 26 && bruna.pos.z > 3.6 && veus.totCallat && ara > encara && encaraN < 2) { encara = ara + 12; encaraN++; C('pr-encara-amaga'); }      // (a prop però no prou: 1554)
    else if (e.gentT > 14 && ara > recorda) { const l = (['pr-espera', 'pr-espera2', 'pr-espera3'] as const)[crits++]; recorda = ara + 14; if (l) L(l); }      // (2008) una vegada cada cosa, i després callen
  }
  if (e.gent !== 'passen') return;
  const t = e.gentT; s.passen.forEach((o, i) => { const tt = t - 1.2 - i * 1.5, para = i ? 5.6 : 99, x = 22 + (tt < para ? tt : Math.max(para, tt - PARA)) * 1.15, quiet = tt > para && tt < para + PARA; o.visible = x > 22 && x < 32.8; o.position.set(x, 13.24 + (quiet ? 0 : Math.abs(Math.sin(t * 5.2 + i)) * 0.05), 6.17); o.material.opacity = 0.5 * clamp(Math.min(x - 22, 32.8 - x), 0, 1); });
  const pas = Math.floor(t * 3.4); if (pas !== passaAbans && t > 1 && t < 12 + PARA) { passaAbans = pas; so.cop(300, 0.08, 0.16 * clamp(1.2 - Math.abs(t - 6.5) / 6, 0.2, 1)); }
  if (t > 12.5 + PARA && !fet.has('baixen')) { fet.add('baixen'); e.ple = 0; if (e.y > 2.01) e.desti = 2; e.porta = 0; }      // se l'enduen: baixa buida, amb els cables, i a dalt queda el forat (1479)
  if (t > 15 + PARA) { e.gent = 'fora'; for (const o of s.passen) o.visible = false; L('pr-passat', 'pr-passat2', 'pr-passat3', ...(fet.has('aqua-aturada') ? ['pr-aqua-nota'] as const : [])); }
}
let passaAbans = 0, encara = 0, encaraN = 0;      // (2144: només dos cops)
/** (1836) La segona ombra s'atura un moment a l'alçada del racó. */
const PARA = 1.4;

/** (1746) Pel vidre del túnel, la guarda sencera, mentre en parlen: des del pla de sempre, el sostre la tallava. */
const GUARDA = { pos: V(108.1, 8.5, 4.4), mira: V(117.2, 6.1, 0.9) };
async function miraGuarda(...ids: Parameters<Veus['diu']>): Promise<void> { un('draga', () => {}); cine = 'guarda'; await veus.diu(...ids); if (cine === 'guarda') cine = null; }

/** Els comentaris en arribar a cada lloc. */
function arriba(z: Zona): void {
  if (z === 'resclosa' && INICI === 'resclosa') un('entra', () => L('pr-entra', 'pr-entra2'));
  // (1871, 1873) la bomba, quan la càmera ja l'ensenya, a mitja escala; la fletxa, a baix i a prop. I del dipòsit i del pes, res fins que ha vist la gàbia
  if (z === 'bombes' && bruna.pos.y < 4.2) un('bombes', () => L('pr-bombes'));
  if (z === 'bombes' && bruna.pos.y < 2.6 && bruna.pos.x > 23.5 && !e.fletxa) un('fletxa-vista', () => L('pr-bombes2', 'pr-bombes3'));
  if (z === 'gabia') un('gabia', () => e.ple > 0.95 ? L('pr-gabia', 'pr-ple') : L('pr-gabia'));
  if (z === 'comptadors' && e.gent === 'sopen' && bruna.pos.x < 33) un('comptadors', () => L('pr-comptadors', 'pr-comptadors2', 'pr-comptadors3', 'pr-comptadors3b', 'pr-comptadors4'));
  if (z === 'menjador' && bruna.pos.x < 10.6 && bruna.pos.y < 12.5) un('sopa', () => L('pr-sopa', 'pr-sopa2', 'pr-sopa3'));
  if (z === 'vidre') un('draga', () => void miraGuarda('pr-draga', 'pr-draga2', 'pr-draga3'));
  if (z === 'oficines' && bruna.pos.x > 1) un('oficina', () => L('pr-oficina', 'pr-oficina2', 'pr-oficina3'));
  if (z === 'oficines' && bruna.pos.x > 15.3) un('fins', () => C('pr-fins-aqui'));
  if (z === 'caseta') un('caseta', () => L(decidit('vista') ? 'pr-caseta' : 'pr-caseta0'));
}

// la gàbia es mou: el seu terra també (la resta de caixes estan quietes)
// (1833) el terra de la gàbia, físic, arriba 5 cm sota el del passadís: amb una ranura al mig, l'Iri s'hi aturava com a la vora d'un forat
s.terraGabia.solida(false); const cosGabia = mon.createCollider(RAPIER.ColliderDesc.cuboid(1.35, 0.1, 2.25).setTranslation(36.3, e.y - 0.1, 3.1));

const cap = new THREE.Vector3(), mirada = new Mirada(renderer.domElement);
let ara = 0, frame = 0, zonaAra: Zona = zona(bruna.pos), yawFix = 0, yaw = 0, acabat = false, fov = 0; const rellotge = new THREE.Timer(), prova = { va: null as THREE.Vector3 | null, corre: true };
// ---- L'autosave: cada 2 s i en sortir, només quan no passa res (cap conversa, gàbia en marxa, ombres ni final) ----
let desatT = 0;
function desaAra(): void {
  if (!DESA || acabat || e.final >= 0 || !quieta() && aGabia() || e.gent === 'passen' || mostrant || radioDiu || preuDiu || !veus.totCallat || veus.triant.length || bruna.estat !== 'terra') return;
  const b = bruna.pos; desaPresa({ v: 1, e: { ...e, pou: [...e.pou], vidres: [...e.vidres] }, fet: [...fet], iri: { pos: [b.x, b.y, b.z], rumb: bruna.rumb } });
}
addEventListener('pagehide', desaAra); document.addEventListener('visibilitychange', () => { if (document.hidden) desaAra(); });
(window as any).__presa = { llumFalla, e, bruna, veus, toca, prova, camera, scene, s, caixes, accions, holo, cine: () => cine, zona: () => zonaAra, fi: () => acabat };
el('ajuda').innerHTML = T.ui.ajudaPresa;
// si s'hi arriba des de la vall, entra de dret; si s'obre el joc i la partida era aquí, primer la portada (1368)
let deLaVall = Q.has('inici'); try { deLaVall ||= sessionStorage.getItem('lluna-grisa-de-la-vall') === '1'; sessionStorage.removeItem('lluna-grisa-de-la-vall'); } catch { /* res */ }
if (!Q.has('gris')) art.quiets(focus, (o) => o === s.draga);      // el focus, només per a l'Iri i la gent
await escalfa(renderer, scene, () => quadreGrafic.prepara(), () => quadreGrafic.pinta());
if (!deLaVall) { el('estat').textContent = T.ui.clicaPresa; await new Promise<void>((r) => addEventListener('pointerdown', () => { engega(); r(); }, { once: true })); }
else { engega(); await esperaTitol(); }      // (2026-12-24) de la vall, sense clic: la targeta «La presa · l'Iri» es queda una estona a la vista
el('portada').remove(); if (Q.has('inici')) el('foscor').style.transition = 'opacity .8s'; el('foscor').classList.add('fora');      // (el fos llarg, només quan s'hi arriba des de la vall)

await renderer.setAnimationLoop(() => {
  rellotge.update(); const dt = Math.min(rellotge.getDelta(), 0.05); ara += dt; if (!acabat) e.t += dt; if (++frame === 120) confia();
  if (e.final >= 0) { e.final += dt; if (final()) { qualitat.pinta(frame < 60); return; } }
  mou(dt);
  const t = (...c: string[]) => (c.some((x) => tecles.has(x)) ? 1 : 0);
  let n: Entrada = { z: t('KeyW', 'ArrowUp') - t('KeyS', 'ArrowDown'), x: t('KeyD', 'ArrowRight') - t('KeyA', 'ArrowLeft'), esprint: false, camina: bloqMaj === !!t('ShiftLeft', 'ShiftRight') };
  const puja = !quieta() && aGabia();
  if (puja || e.gent === 'passen' || e.final >= 0 || cine === 'puja' || cine === 'holo' || s.palancaB.agafada || s.fre.agafada || mans.ocupades) n = { x: 0, z: 0, esprint: false, camina: true };
  if (continua.renova(n)) yaw = yawFix;
  let y = yaw; if (prova.va && !puja && e.gent !== 'passen' && e.final < 0) { const d = prova.va.clone().sub(bruna.pos).setY(0); if (d.length() > 0.12) { y = Math.atan2(-d.x, -d.z); n = { x: 0, z: 1, esprint: false, camina: !prova.corre }; } }
  n.maxim = zonaAra === 'tunel' ? 4.2 : 2.6;
  bruna.ajupida = e.gent === 'passen' && amagada(bruna.pos);      // (2083) dreta, el cap li sobresortia de l'armari
  bruna.quietaFixa = veus.parlant || veus.triant.length > 0;
  const g = graons(n, y); if (g !== null && escalaAra) bruna.pasGraons(dt, escalaAra, g, !n.camina); else { if (puja) bruna.teletransporta(bruna.pos.clone().setY(e.y + 0.03)); bruna.pas(dt, n, y); }
  mon.timestep = Math.max(dt, 1e-3); mon.step();

  const z = zona(bruna.pos, zonaAra), k = CAMERES[z](bruna.pos), mira = V(bruna.pos.x, bruna.pos.y + 1, bruna.pos.z).lerp(k.mira, k.q);
  const talla = cineAbans !== cine && cineAbans !== 'guarda' && cine !== 'guarda'; if (cine !== 'holo') camera.near = 0.1;
  if (z !== zonaAra || frame < 3 || talla) { camera.position.copy(k.pos); cap.copy(mira); } else { camera.position.lerp(k.pos, 1 - Math.exp(-dt * 5)); if (z === 'gabia') camera.position.copy(k.pos); cap.lerp(mira, z === 'gabia' ? 1 : 1 - Math.exp(-dt * 7)); }
  if (z !== zonaAra) continua.talla(); zonaAra = z; arriba(z); if (z !== 'sopa2' && !fet.has('st-' + z)) { fet.add('st-' + z); statsTram('presa', z); } if (frame % 15 === 0) { musica.posa(['menjador', 'sopa', 'sopa2', 'caseta', 'escala2'].includes(z) ? 'dins' : 'kessel'); tensio(z); } musica.actualitza(false); camera.lookAt(cap); const f = k.fov ?? 57; if (f !== fov) { camera.fov = fov = f; camera.updateProjectionMatrix(); }
  mirada.aplica(camera, dt, V(bruna.pos.x, bruna.pos.y + 1.1, bruna.pos.z), !cine && e.final < 0);
  yawFix = Math.atan2(k.pos.x - mira.x, k.pos.z - mira.z);
  if (cine === 'guarda' && z !== 'vidre') cine = null;      // (si se'n va a mitja conversa)
  if (cine === 'guarda') { camera.position.copy(GUARDA.pos); camera.lookAt(GUARDA.mira); pla.x = 0; }
  // per sobre de l'espatlla, amb l'Iri a la banda on és i la nau a l'altra
  else if (cine === 'puja') { pla.x += dt; const c = bruna.pos.x < 11 ? 1 : -1, l = ss(pla.x, 0, 8); camera.position.set(bruna.pos.x + c * lerp(0.85, 0.66, l), lerp(19.1, 18.85, l), 5.98); camera.lookAt(lerp(11, bruna.pos.x + c * 1.6, 0.35), lerp(17.55, 18.2, ss(pla.x, 0.4, 3)), 3.1); }
  else if (cine === 'holo') { holo.camera(camera, dt, talla); fov = -1; pla.x = 0; } else pla.x = 0;
  cineAbans = cine;
  // la llum: a prop del sostre de la sala on és
  art.peus.value.copy(bruna.pos); art.segueix(bruna.pos);
  const p = bruna.pos, alt = p.x > 39 ? 2.6 : z === 'pas' ? 2.2 : z === 'bombes' && p.x > 15.5 ? 5.5 : 3.1; focus.position.lerp(V(p.x + (p.x > 39 ? 0.6 : 1.1), p.y + alt, clamp(p.z - 0.5, 1, 5)), frame < 3 ? 1 : 1 - Math.exp(-dt * 4)); focus.target.position.set(p.x - 0.3, p.y, clamp(p.z - 0.4, 0.8, 5)); const llumSala = holo.penombra(p); focus.intensity = (alt > 4 ? 19 : 14) * llumSala; ambient.intensity = 0.85 * llumSala; omple.intensity = 14 * llumSala; omple.position.copy(cine === 'holo' ? cap : camera.position);

  if (DESA && ara - desatT > 2) { desatT = ara; desaAra(); }
  { const fx = p.x + Math.sin(bruna.rumb) * 0.55, fz = p.z + Math.cos(bruna.rumb) * 0.55, d = (a: Accio) => Math.hypot(a.on.x - fx, a.on.z - fz) - (a.id === 'micro' ? 0.1 : 0); accio = accions.filter((a) => potTocar(a)).sort((a, b) => d(a) - d(b))[0] ?? null; }      // (el micròfon és a un pam del dial: davant de tots dos, primer parlar-hi; un pas a l'esquerra, el dial)      // (1563) el que té al davant, no el que té més a prop
  { const mira = cine === 'holo' && !mostrant; el('accio').classList.toggle('baix', mira); el('accio').classList.toggle('hi', mira || !!accio && !veus.tapaAccio); if (mira) el('accio').innerHTML = `<kbd>A</kbd> <kbd>D</kbd> ${T.accions.prVistaAltra} &nbsp; <kbd>E</kbd> ${T.accions.prVistaTorna}`; else if (accio) el('accio').innerHTML = `<kbd>E</kbd> ${T.accions[accio.nom()]}`; } if (e.final > 0.6) pistaFi = 0; el('pista').classList.toggle('hi', tempsJoc() < pistaFi);
  so.ambient(dt, { vent: e.final > 0 ? 0.5 : 0, dins: true, bomba: p.x < 34 && p.y < 10 ? (e.bomba ? 1.4 : 0.25) : 0, radio: p.x < -14 ? radio.soroll(radioParla) * clamp(1.4 - p.distanceTo(radio.on) / 6, 0.25, 1) : 0, aigua: (e.entrada && e.bomba ? 0.5 : 0) + (e.buida ? 0.8 : 0), motor: quieta() ? 0 : 0.8 });
  so.camina(bruna, z === 'gabia' || z === 'pas' ? 'metall' : 'pedra'); so.sala(e.final > 0 ? 'cap' : z === 'tunel' || z === 'escala' || z === 'escala2' || z === 'pas' || z === 'gabia' ? 'passadis' : z === 'oficines' || z === 'replà' || z === 'taula' || z === 'caseta' ? 'petita' : 'formigo');
  qualitat.pinta(frame < 60);
});

/** El final: es veu un moment la claror de fora (claror.ts), es fon a negre i torna a la vall, on el pla de fora (la presa de debò, el llac que tapa la porta, l'Iri que surt de la caseta) és a guio.ts, acte4() (1481). */
function final(): boolean {
  if (e.final < 2.3) { if (e.final > 1.2) el('foscor').className = 'negre'; return false; }
  if (!acabat) {
    acabat = true; if (DESA) esborraPresa(); for (const id of ['accio', 'pista']) el(id).classList.remove('hi');
    if (DESA) desaTemps('presa', { presa: e.t });
    partSeguent('surt'); const p = DESA ? llegeix() : null; if (p) { p.fase = 'acte4-inici'; if (fet.has('aqua-aturada') && !p.vist.includes('aqua-aturada')) p.vist.push('aqua-aturada'); desa(p); posaZona('vall'); vesA(location.pathname); } else { posaZona('vall'); location.assign(location.pathname + '?inici=acte4'); }
  }
  return true;
}
