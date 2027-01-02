/**
 * La part 2, la cisterna: la Vet, sola, a la Cantimplora, pel túnel d'acoblament i a Nimbus, fins que baixa a la Gris amb la llançadora 6.
 * En caixes grises, per jugar-la (el guió: _esbossos/lluna-grisa/guio-cisterna.md). La carrega joc.ts, amb ?cisterna o amb un ?inici de la cisterna:
 *   cabina · maquines · manega · nimbus · vestidors · magatzem · comptadors6 · hangar · revisio · baixar (i torna2, de tornada de la primera sortida)
 * Dues vegades se surt a fora, a volar al voltant de l'estació (nimbus/main.ts): surtFora.
 * Sense ?inici es desa sola (../desa.ts), com la presa. ?nou comença de zero.
 */
import * as THREE from 'three/webgpu';
import RAPIER from '@dimforge/rapier3d-compat';
import { uniform } from 'three/tsl';
import { Bruna, type Entrada, type Muntada } from '../../bruna';
import { creaRenderer } from '../../motor';
import { Caixes } from '../caixes';
import { AcabatSales } from '../presa/acabat';
import { VetReal } from '../vet-real';
import { So } from '../so';
import { MA, familia } from '../sons-accions';
import { Mans } from '../palanca';
import { Musica } from '../musica';
import { T, Veus, type Linia, type Tria } from '../veus';
import { esperaTitol, passaA, segueixProva } from '../part';
import { Recordatori, grupDe } from '../recordatori';
import { placa } from '../presa/sales';
import { quadreTorns } from '../quadre-torns';
import { MOLL, PAS, foraMoll } from './moll';
import { CARGOL, CONTROL, FONS, HANGAR, HANGAR_X, INTERFON_Z, NAUS, RESCLOSES, acabatPeces, feSales, type Pla } from './sales';
import { LLOCS, foraConsola } from './proa';
import { ENTRADA, LLOCS_T, TUNEL } from './tunel';
import { Vol6 } from './vol6';
import { bassals, fondaria, fora, llumProper } from './fondaria';
import { decideix, desa, desaCisterna, desaFora, desaTemps, esborraCisterna, llegeix, llegeixCisterna, posaZona } from '../desa';
import { statsTram } from '../estadistiques';
import { Mirada } from '../mirada';
import { CameraLliure } from '../camera-lliure';
import { Continua } from '../continua';
import { posaControls } from '../pausa';
import { despres, tempsJoc } from '../temps';
import { escalfa } from '../escalfa';
import { Quadre, Resolucio } from '../quadre';

const Q = new URLSearchParams(location.search), el = (id: string) => document.getElementById(id)!, V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const { clamp, damp } = THREE.MathUtils;
const espera = (s: number) => new Promise<void>((r) => despres(r, s * 1000));
interface Accio { id: string; nom: () => keyof typeof T.accions; on: THREE.Vector3; abast: number; si: () => boolean; fes: () => void }
type Zona = 'cabina' | 'passadis' | 'bodega' | 'maquines' | 'manega' | 'acoblament' | 'vestidors' | 'passadisN' | 'magatzem' | 'comptadors' | 'hangar' | 'cabina6';
type Tram = keyof typeof T.ui.tramsCisterna;

const { renderer, confia } = await creaRenderer(T.ui.grafica);
await RAPIER.init();
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(62, innerWidth / innerHeight, 0.1, 400); scene.background = new THREE.Color('#0b0d10');
const quadreGrafic = new Quadre(renderer, scene, camera, Q.get('vores')), qualitat = new Resolucio(renderer, quadreGrafic, [scene]);      // (1724) el detall s'adapta a la gràfica
const mon = new RAPIER.World({ x: 0, y: -9.81, z: 0 }), caixes = new Caixes(scene, mon), s = feSales(scene, caixes), veus = new Veus(), so = new So(), musica = new Musica(), tunel = s.tunel;
const engega = () => { so.engega(); if (!Q.has('sensemusica')) musica.engega(); };

// ---- La llum: un focus al sostre que la segueix, i una mica d'ambient (al pròleg, només la ràdio) ----
const ambient = new THREE.HemisphereLight(0xdfe4ea, 0x5a5148, 0.85), focus = new THREE.SpotLight(0xffe6c4, 14, 16, 1.05, 0.85, 0.5), omple = new THREE.PointLight(0xc9dcf0, 14, 18, 1.5);      // (2044) cau poc amb la distància: si no, cremava els cabells i la cara
focus.castShadow = true; focus.shadow.mapSize.set(1024, 1024); focus.shadow.bias = -0.0006; focus.shadow.normalBias = 0.02; focus.shadow.camera.near = 0.3; scene.add(ambient, focus, focus.target, omple);
// (2026-12-26) un focus a sobre de cada nau de l'hangar, com els cuits (models/cisterna.py): sense ombra, que la del terra ja és cuita
const focusNaus = NAUS.map(([x, z]) => { const l = new THREE.SpotLight(0xf0f2ea, 170, 14, 0.62, 0.7, 1.6); l.position.set(x, 8.3, z); l.target.position.set(x, 0, z); scene.add(l, l.target); return l; });
// ---- L'acabat definitiu (models/cisterna.py): la Cantimplora i el túnel amb llum càlida, Nimbus amb la freda de la Kessel; ?gris, les caixes; la tecla G canvia ----
const art = new AcabatSales(scene, caixes, 'cisterna', ['proa', 'cantimplora', 'manega', 'nimbus', 'hangar'], { nimbus: new THREE.Color(0.92, 0.95, 1), hangar: new THREE.Color(0.95, 0.95, 0.93), cabina6: new THREE.Color(0.93, 0.96, 1) }); const FONDARIA = !Q.has('gris'); if (FONDARIA) { art.zones = bassals(); await art.inicia(renderer); await acabatPeces(art, s); await fondaria(art.grup, mon); }      // (1672) les coses del mig de l'acoblament i els vestidors

const bruna = new Bruna(mon, 'vet');
const INICIS: Record<string, [number, number, number]> = { cabina: [-38, 0.05, 3.6], maquines: [-6, 0.05, 4.2], manega: [ENTRADA, 0.05, TUNEL.z], nimbus: [82.6, 0.05, 3.4], vestidors: [96, 0.05, 1.6], magatzem: [117, 0.05, 3.6], torna2: [RESCLOSES.magatzem, 0.05, PAS.z0 + 0.8], comptadors6: [125.5, 0.05, 3.6], hangar: [160, 0.05, 9], revisio: [166.5, 0.05, 1.1], baixar: [166.5, 0.05, 1.1] };
const ORDRE = Object.keys(INICIS);
/** L'autosave: només sense ?inici (les proves no el toquen). */
const DESA = !Q.has('inici'); if (Q.has('nou')) esborraCisterna(); if (DESA) posaZona('cisterna'); const PARTIDA = DESA ? llegeixCisterna() : null;
// (les partides d'abans del 2026-12-30, amb la mànega de vàlvules en lloc del túnel: al començament del túnel; i si eren a l'acoblament, passada la porta)
if (PARTIDA?.e.fase === 'manega' && (PARTIDA.e as { unio?: number }).unio === undefined) PARTIDA.iri.pos = [ENTRADA, 0.05, TUNEL.z];
if (PARTIDA && PARTIDA.iri.pos[0] > 79 && PARTIDA.iri.pos[0] < 82.4 && PARTIDA.iri.pos[2] < 1) PARTIDA.iri.pos[2] = 1.4;
// (les partides d'abans del 2026-12-26: l'hangar era més petit, i on era ara hi pot haver una nau)
if (PARTIDA && PARTIDA.iri.pos[0] > 134.5 && !PARTIDA.fet.includes('hangar37')) PARTIDA.iri.pos = [...INICIS.hangar];
if (PARTIDA?.e.fase === 'nimbus' && PARTIDA.iri.pos[0] > 40 && PARTIDA.iri.pos[0] < 82) PARTIDA.iri.pos = [82.6, 0.05, 3.4];      // (una partida desada al túnel amb la porta ja tancada: a l'altra banda)
if (PARTIDA) { const [x, , z] = PARTIDA.iri.pos, q = { x, z }; if (fora(q)) PARTIDA.iri.pos[2] = q.z; if (foraConsola(q)) PARTIDA.iri.pos = [q.x, 0.05, q.z]; }
// (2133: el passadís és més estret: qui era arran de paret, a dins)
if (PARTIDA && PARTIDA.iri.pos[0] > 102 && PARTIDA.iri.pos[0] < 112) PARTIDA.iri.pos[2] = clamp(PARTIDA.iri.pos[2], PAS.z0 + 0.5, PAS.z1 - 0.5);
const INICI = Q.get('inici') && INICIS[Q.get('inici')!] ? Q.get('inici')! : 'cabina', ja = (n: string) => ORDRE.indexOf(INICI) >= ORDRE.indexOf(n);
await bruna.inicia(scene, PARTIDA ? V(...PARTIDA.iri.pos).add(V(0, 0.05, 0)) : V(...INICIS[INICI])); bruna.aDins = true; if (PARTIDA) bruna.rumb = PARTIDA.iri.rumb;
const vetReal = new VetReal(); await vetReal.inicia(bruna, { solDir: uniform(V(0.2, 0.9, 0.4).normalize()), solColor: uniform(new THREE.Color(1, 0.9, 0.75)), horitzo: uniform(new THREE.Color('#8d98a0')), zenit: uniform(new THREE.Color('#3c4248')) } as never, renderer);

const elsMolls = FONDARIA ? foraMoll(scene) : null;      // (2132) la Cantimplora, pels ulls de bou

// ---- L'estat ----
/** El filtre de la ràdio: la posició bona de cada peça (de 0 a 2). */
const FILTRE = [2, 0, 1];
/** Els tres cables de l'adaptador: de quina pota de la vella surt cada pota de la 6 (la vella: massa, senyal, encebar; la 6 vol encebar, massa, senyal). */
const POTES_VELLA = T.retols.cisterna.cables, ADAPTADOR = [2, 0, 1];
const e = {
  fase: (ja('baixar') ? 'final' : ja('nimbus') ? 'nimbus' : ja('manega') ? 'manega' : ja('maquines') ? 'cantimplora' : 'proleg') as 'proleg' | 'cantimplora' | 'manega' | 'nimbus' | 'final',
  filtre: ja('maquines') ? [...FILTRE] : [0, 1, 2], gravacio: ja('maquines'), moll: ja('maquines'), ruta: ja('maquines'),
  bomba: { acoblament: true, rodet: !ja('manega'), filtre: true }, tornada: ja('manega'),
  /** El túnel: la unió (0; 1, ajuntada; 2, amb la mànega connectada), si la Kessel ja l'ha cridada, si ha dit el motiu, si ja és a dins i si ha signat. */
  unio: ja('nimbus') ? 2 : 0, crida: ja('nimbus'), motiu: ja('nimbus'), entrat: ja('nimbus'), signat: ja('nimbus'),
  granota: ja('magatzem'), caixa: ja('magatzem'), porta1: ja('magatzem'),
  cap: ja('hangar'), disset: ja('hangar'), quadre: ja('hangar'),
  valvula: (ja('revisio') ? 'muntada' : ja('hangar') ? 'adaptada' : ja('torna2') ? 'vella' : 'no') as 'no' | 'vella' | 'adaptada' | 'muntada', cables: [0, 1, 2],
  aigua6: ja('hangar') ? 1 : 0, aiguaFet: ja('hangar'), fora: [] as string[],      // (fora: el que ja ha vist volant, que la segona sortida no ho torni a dir)
  /** Quantes voltes ha afluixat el comptador de la mànega (0, 1 o 2). */
  comptador: 0,
  tNimbus: 0, trams: {} as Partial<Record<Tram, number>>, t: 0, tTram: 0,
};
if (PARTIDA) { Object.assign(e, PARTIDA.e); if (e.fase === 'final') e.fase = 'nimbus'; }
tunel.posa({ unio: e.fase === 'nimbus' ? 2 : e.unio, porta2: e.fase === 'nimbus' || e.crida, porta3: e.motiu && !e.entrat, porta0: e.fase === 'nimbus' || e.fase === 'final', dins: e.fase === 'manega' && e.entrat ? 1 : 0 });
const fet = new Set<string>(PARTIDA?.fet ?? []), un = (id: string, f: () => void) => { if (!fet.has(id)) { fet.add(id); f(); } };
fet.add('hangar37'); if (e.valvula !== 'no' || e.quadre || e.aiguaFet) fet.add('la6');
/** (1874) Ja ha vist la 6 i sap què li falta: fins llavors, ni la vàlvula, ni l'aigua, ni el quadre no li diuen res. */
const la6 = () => fet.has('la6');
if (DESA) decideix('comptador', !!e.comptador);      // (1983) a l'hangar de Cabal, la factura ha de dir el mateix; aquí, per si es torna a una partida desada abans d'afluixar-lo
const L = (...ids: Linia[]) => void veus.diu(...ids), C = (...ids: Linia[]) => void veus.comenta(...ids);
/** Mentre passa una cosa que no es pot interrompre (una conversa d'interfon, una escena): ni es toca res ni es desa. */
let armariObert = -1, ocupada = false, girant = 0, amagada = false, negre = false, acabat = false;
/** (1890) Mentre fa una cosa amb les mans (signar, l'armari), no camina. */
let clavada = false;
/** El que té la mà a punt de tocar: una frase que hagi començat pel camí no li treu l'acció. */
let tocant = '';
const mans = new Mans();
/** La mà va a `p` amb el gest de la família `fam`; torna quan hi ha arribat. */
const allarga = async (p: THREE.Vector3, fam: string): Promise<void> => { bruna.allarga(p, fam); await espera(MA + 0.05); };
/** El supervisor que ve quan la tapadora es nota: d'on ha vingut i quanta estona fa. Fins a `calma`, aquell interfon no torna a preguntar. */
const sup = { t: -1, zona: '' as Zona | '', calma: 0 };
// (gir del 2026-12-23) espatllar-la és una decisió: sense el rodet, raig fluix (la Confraria paga hores de mànega); sense el filtre, Nimbus para a netejar (i a la Draga beuen aigua tèrbola)
const bombaBona = () => e.bomba.acoblament && e.bomba.rodet !== e.bomba.filtre, cabal = () => (!e.bomba.acoblament ? 0 : e.bomba.rodet ? 1 : 0.5);
const llesta = () => e.valvula === 'muntada' && e.aiguaFet && e.quadre;
const acabaTram = (n: Tram) => { if (e.trams[n] === undefined) { statsTram('cisterna', n); e.trams[n] = e.t - e.tTram; e.tTram = e.t; } };

// ---- Una pregunta d'interfon: la diu, espera la resposta i torna si era la bona ----
/** La pregunta que hi ha oberta: la Q parla d'això, i no del que ve després (1958). */
let preguntant: Linia | null = null;
/** (1979) La bona, cada vegada en un lloc diferent: abans era sempre l'última, i al control, sempre la primera. */
async function pregunta(linia: Linia, ops: Tria[], bona: Tria): Promise<boolean> {
  preguntant = linia; await veus.diu(linia); const r = await veus.tria(...ops); preguntant = null; return r === bona;
}
/** La tapadora s'ha notat: ve el supervisor. Cal sortir de la sala o amagar-se a l'armari dels vestidors (guio-cisterna.md: res de «game over»). */
/** (2150) On la pot enxampar: si ve al passadís, també als vestidors, que és per on arriba; allà s'ha d'amagar a l'armari. */
const aProp = (): boolean => zonaAra === sup.zona || sup.zona === 'passadisN' && zonaAra === 'vestidors';
function supervisor(): void { sup.t = 0; sup.zona = zonaAra; fet.delete(zonaAra === 'comptadors' ? 'sent-cap' : 'sent-porta'); const cop1 = !fet.has('sup'); fet.add('sup');
  fet.delete('sup-ve'); L(zonaAra === 'comptadors' ? 'ci-sup-cap' : 'ci-sup', cop1 ? 'ci-sup2' : 'ci-sup3'); if (cop1) { el('pista').textContent = T.pistes['ci-sup']; pistaFi = tempsJoc() + 8000; } }

const accions: Accio[] = [];
const a = (id: string, nom: Accio['nom'], on: THREE.Vector3, si: () => boolean, fes: () => void, abast = 1.4) => accions.push({ id, nom, on, abast, si, fes });

// ================= Acte 1 · La Cantimplora =================
const fils = ['ciFiltreA', 'ciFiltreB', 'ciFiltreC'] as const;
/** (2009) Quan una peça ja és a lloc, la E no salta a la del costat: s'espera que la Vet es mogui o que passi una estona. */
const filtreFet = { t: -1e9, x: 0, z: 0 }, filtreLliure = () => tempsJoc() - filtreFet.t > 1800 || Math.hypot(bruna.pos.x - filtreFet.x, bruna.pos.z - filtreFet.z) > 0.25;
s.filtre.forEach((m, i) => a('filtre' + i, () => fils[i], m.position, () => !e.gravacio && e.fase !== 'proleg' && e.filtre[i] !== FILTRE[i] && filtreLliure(), () => {
  e.filtre[i] = FILTRE[i]; Object.assign(filtreFet, { t: tempsJoc(), x: bruna.pos.x, z: bruna.pos.z }); mans.agafa(bruna, () => m.position, 0.8, true); so.cop(1800, 0.06, 0.12); un('filtre', () => C('ci-f-1'));      // (gir del 2026-12-23: cada peça, al seu lloc d'un toc)
  const bones = e.filtre.filter((f, k) => f === FILTRE[k]).length;
  if (bones === 3) void gravacio(); else if (bones === 2) un('filtre-quasi', () => C('ci-f-quasi'));
}, 1.45));
async function gravacio(): Promise<void> {
  ocupada = true; await veus.diu('ci-f-bo'); await espera(0.6);
  await veus.diu('k-a4-cop', 'i-a4-vet'); so.cop(160, 1.2, 0.5); so.gota(1); await espera(1.6);
  await veus.diu('i-a4-fi'); await espera(0.8); await veus.diu('ci-viva1', 'ci-viva2'); e.gravacio = true; ocupada = false;
}
a('moll', () => 'ciMoll', LLOCS.radio, () => e.gravacio && !e.moll, () => { ocupada = true; void veus.diu('ci-m1', 'ci-m2', 'ci-m3', 'ci-m4', 'ci-m5', 'ci-m6', 'ci-m7', 'ci-m8', 'ci-m9').then(() => { e.moll = true; ocupada = false; }); }, 1.6);
a('ruta', () => 'ciRuta', LLOCS.ruta, () => e.fase === 'cantimplora' && e.moll && !e.ruta, () => { ocupada = true; void veus.diu('ci-r1', 'ci-r2', 'ci-r3', 'ci-r4').then(() => { e.ruta = true; ocupada = false; }); }, 1.6);
a('tornada', () => 'ciTornada', LLOCS.ruta, () => e.ruta && !e.tornada, () => { ocupada = true; void veus.diu('ci-t1', 'ci-t2', 'ci-t3').then(() => { e.tornada = true; ocupada = false; void arribaNimbus(); }); }, 1.6);
/** (2026-12-30) L'interruptor de la consola: a les fosques, la cabina es veu amb la llum dels botons i de la Grisa. La Vet sempre la torna a encendre. `fosc`, de 0 a 1; `apagat`, cap on va. */
const llum = { apagat: false, fosc: 0, quieta: false };
a('llum', () => 'ciLlum', LLOCS.llum, () => e.fase !== 'proleg', () => { void apagaLlum(); }, 1.3);
async function apagaLlum(): Promise<void> {
  // (la mà ja hi va, des de `toca`: la llum no canvia fins que és a la tecla, tant en apagar com en encendre)
  const arriba = MA + 0.05; ocupada = llum.quieta = true;
  llum.apagat = true; so.cop(900, 0.05, 0.2); so.cop(120, 0.5, 0.25); await espera(4.5);
  await veus.diu('ci-llum'); bruna.allarga(LLOCS.maLlum, 'boto'); await espera(arriba);
  // els tubs, en encendre's, fan una pampalluga
  so.cop(900, 0.05, 0.2); for (const [on, t] of [[1, 0.07], [0, 0.16], [1, 0.05], [0, 0.1]]) { llum.apagat = !on; llum.fosc = on ? 0.35 : 1; so.cop(2100, 0.03, 0.05); await espera(t); }
  llum.apagat = false; ocupada = llum.quieta = false;
}
a('bodega', () => 'ciBodega', V(-18, 1, 3.3), () => e.fase !== 'proleg', () => C('ci-bodega'), 2.5);
/** On deixa cada peça que en treu: a la vora de la bancada, a la dreta del seu lloc. */
type Peca = keyof typeof s.PECES_BOMBA; const LLOC_P: Record<Peca, THREE.Vector3> = s.PECES_BOMBA, DEIXA: Record<Peca, THREE.Vector3> = { acoblament: V(-5.6, 0.23, 1.45), rodet: V(-4.6, 0.25, 1.45), filtre: V(-3.36, 0.28, 1.45) };
/** En treu una peça i la deixa a la bancada, o la'n recull i la torna a lloc: sempre a les mans, i s'ajup per deixar-la. */
async function mouPeca(k: Peca): Promise<void> {
  const m = s.peces[k], t = bruna.tiba, treu = e.bomba[k], de = m.position.clone(), a = (treu ? DEIXA : LLOC_P)[k], p0 = V(0, 0, 0), f = V(0, 0, 0), q = (d: THREE.Vector3) => { f.set(Math.sin(bruna.rumb), 0, Math.cos(bruna.rumb)); m.position.copy(d); t.on.copy(d).addScaledVector(f, -0.05); };
  const va = async (dura: number, fes: (u: number) => void) => { const t0 = tempsJoc(); for (let x = 0; x < dura; x = (tempsJoc() - t0) / 1000) { fes(THREE.MathUtils.smoothstep(x / dura, 0, 1)); await espera(0.01); } fes(1); }, pit = () => { const h = bruna.os('R UpperArm')?.getWorldPosition(V(0, 0, 0)).y ?? 9; return bruna.pos.clone().add(V(Math.sin(bruna.rumb) * 0.4, 0, Math.cos(bruna.rumb) * 0.4)).setY(Math.min(bruna.pos.y + 1.02, h - 0.35)); };      // (si encara s'aixeca, més avall)
  ocupada = clavada = true; t.on.copy(de); t.enrere = 0; if (!treu) bruna.ajupida = true; await va(0.2, (u) => { t.w = u; }); if (treu) { e.bomba[k] = false; so.cop(420, 0.15, 0.3); }
  bruna.ajupida = false; await va(0.55, (u) => q(p0.lerpVectors(de, pit(), u)));
  bruna.giraCapA(a, 5); if (treu) bruna.ajupida = true; await va(0.6, (u) => q(p0.lerpVectors(pit(), a, u))); if (!treu) e.bomba[k] = true; so.cop(treu ? 260 : 420, 0.15, 0.3);
  await va(0.3, (u) => { t.w = 1 - u; }); bruna.ajupida = false; MANS['bomba-' + k].copy(m.position); ocupada = clavada = false;
}
for (const k of ['acoblament', 'rodet', 'filtre'] as const) {
  const noms = { acoblament: ['ciAcoblament', 'ciAcoblamentP'], rodet: ['ciRodet', 'ciRodetP'], filtre: ['ciFiltre', 'ciFiltreP'] } as const;
  a('bomba-' + k, () => noms[k][e.bomba[k] ? 0 : 1], s.PECES_BOMBA[k].clone(), () => e.fase === 'cantimplora' && e.ruta, () => {      // (1874) espatllar-la, quan ja sap que necessita hores
    const diu = () => { if (!e.bomba.acoblament) C('ci-b-acob'); else if (!e.bomba.rodet && !e.bomba.filtre) C('ci-b-tots');
    else if (bombaBona()) { const q = e.bomba.rodet ? 'ci-b-filtre' : 'ci-b-fet'; if (fet.has('bomba')) C(q); else { fet.add('bomba'); C(q, 'ci-b-fet2'); } } else if (e.bomba.rodet && e.bomba.acoblament && e.bomba.filtre) C('ci-b-ple'); };
    void mouPeca(k).then(() => { diu(); void arribaNimbus(); });
  }, k === 'acoblament' ? 1.5 : 1.2);      // (1595) l'acoblament és entre el motor i el reductor, més endins
}
a('trapa', () => 'ciTrapa', V(-0.6, 1, 3.2), () => e.fase === 'cantimplora', () => {
  // (1874) només el que falta, i del pla, res fins que en té un
  if (!e.gravacio) C('ci-trapa-iri'); else if (!e.moll) C('ci-trapa-moll'); else if (!e.ruta) C('ci-trapa-ruta');
  else if (!bombaBona()) C(e.tornada ? 'ci-trapa-bomba' : 'ci-trapa-no'); else if (!e.tornada) C('ci-trapa-torna'); else if (!fet.has('arribada')) void arribaNimbus(); else void alTunel();
}, 1.6);
/** (1950) Amb la bomba a punt i la tornada programada, la Cantimplora arriba a Nimbus: els motors callen, el cop de l'acoblament sacseja la nau, i ho diuen per la megafonia. */
let sotrac = 0;
async function arribaNimbus(): Promise<void> {
  if (fet.has('arribada') || e.fase !== 'cantimplora' || !e.tornada || !bombaBona()) return; fet.add('arribada'); ocupada = true;
  while (!veus.totCallat || veus.parlant) await espera(0.1);
  so.to(150, 60, 2.2, 0.16); sotrac = 0.35; await espera(2.2); so.cop(70, 1.6, 0.8); so.cop(190, 0.5, 0.5); sotrac = 1; await espera(0.7); so.cop(120, 0.4, 0.45); sotrac = Math.max(sotrac, 0.5); await espera(0.7); so.cop(900, 0.12, 0.25);
  await veus.diu('ci-ar1', 'ci-ar2'); ocupada = false;
}
async function alTunel(): Promise<void> {
  ocupada = true; so.cop(200, 0.8, 0.4); acabaTram('cantimplora'); negre = true; await espera(0.8);
  if (DESA) { decideix('bomba-rodet', !e.bomba.rodet); decideix('bomba-filtre', !e.bomba.filtre); }      // (l'epíleg ho recorda: el Moll 7)
  so.cop(90, 1.4, 0.5); e.fase = 'manega'; bruna.teletransporta(V(ENTRADA, 0.05, TUNEL.z)); bruna.rumb = Math.PI / 2; await espera(0.6); negre = false; ocupada = false;
  L('ci-tu1');
}

// ================= Acte 2 · El túnel d'acoblament (tunel.ts) =================
// la unió: la roda ajunta els dos trossos, i la mànega s'hi connecta
a('roda', () => 'ciUnio', LLOCS_T.roda, () => e.fase === 'manega' && !e.unio, () => {
  girant = 1.9; e.unio = 1; mans.agafa(bruna, () => tunel.roda.localToWorld(V(0, 0.2, 0)), 1.8);      // (1886) la roda gira quan ja hi té les mans
  despres(() => { tunel.unio.tanca = true; so.to(220, 150, 1.4, 0.12); }, 250); despres(() => { so.cop(110, 0.5, 0.45); C('ci-tu-roda'); }, 1800);
}, 1.3);
a('racord', () => 'ciRacord', LLOCS_T.racord, () => e.fase === 'manega' && e.unio === 1, () => { e.unio = 2; tunel.unio.connecta = true; so.cop(700, 0.12, 0.3); despres(() => so.cop(160, 0.7, 0.35), 350); }, 1.2);
/** La mànega és connectada i comença a passar l'aigua: la Kessel diu que no surtin i, al cap d'un moment, que hi vagi algú, i obre la porta de la unió. */
async function crida(): Promise<void> {
  ocupada = true; await espera(1.2); await veus.diu('ci-acob', 'ci-acob2', e.bomba.filtre ? 'ci-mg2' : 'ci-mg2b'); await espera(1.6); await veus.diu('ci-tu-crida');
  e.crida = true; tunel.porta2.obre = true; so.cop(150, 0.9, 0.4); ocupada = false; C('ci-tu-crida2');      // (2058) comentari, no conversa: la E de l'interfon ja surt mentre ho diu
}
// la porta de Nimbus: el primer cop que parla amb la Kessel. No s'expliquen les coses: el motiu ja l'han dit ells
a('interfonT', () => 'ciInterfon', LLOCS_T.interfon, () => e.fase === 'manega' && e.crida && !e.motiu, () => void (async () => {
  ocupada = clavada = true; const ok = await pregunta('ci-tu-motiu', ['ci-t-tu-bomba', 'ci-t-tu-firma', 'ci-t-tu-obrin'], 'ci-t-tu-firma');
  await veus.diu(ok ? 'ci-tu-passi' : 'ci-tu-no'); ocupada = clavada = false; if (ok) { e.motiu = true; tunel.porta3.obre = true; so.cop(150, 0.9, 0.4); } else { fet.add('motiu-no'); C('ci-tu-no2'); }
})(), 1.4);
// a l'altra banda: es signa a la finestreta. Qui compta les visites és la porta, i la dels vestidors no s'obre mentre n'hi ha
a('firma', () => 'ciFirma', LLOCS_T.firma, () => e.fase === 'manega' && e.entrat && !e.signat, () => void (async () => {
  ocupada = clavada = true; await veus.diu('ci-tu-f1'); await allarga(LLOCS_T.maFirma, 'paper'); so.cop(2400, 0.05, 0.08); await espera(0.7); clavada = false; await veus.diu('ci-tu-f2', 'ci-tu-f3'); e.signat = true; ocupada = false; C('ci-tu-f4');
})(), 1.2);
a('porta0', () => 'ciPorta0', LLOCS_T.porta0, () => e.fase === 'manega' && e.entrat, () => C(e.signat ? 'ci-tu-tancada2' : 'ci-tu-tancada'), 1.5);
/** L'ombra de la finestreta: mira cap aquí 4,5 s i s'aparta 3,5. */
const ombraGirada = () => ara % 8 > 4.5;
let ombraEra = false;
/** (2103) Comptada la sortida, el de la finestreta se'n va: si es quedés, la veuria. */
let buida = false;
function finestraBuida(dt: number): void { const f = tunel.finestra.figura; tunel.finestra.viva = false; f.gir += (1 - f.gir) * 0.08; f.x = Math.min(3.2, f.x + dt * 0.95); }
a('porta3', () => 'ciObreTanca', LLOCS_T.porta3, () => e.fase === 'manega' && e.signat, () => {
  if (!ombraGirada()) { fet.add('arano'); C('ci-mg-arano'); return; }
  void (async () => {
    ocupada = clavada = true; so.cop(150, 0.9, 0.35); tunel.porta3.obre = true; await espera(1.4); tunel.porta3.obre = false; so.cop(130, 0.7, 0.4); await espera(1.2); tunel.compta(0); so.to(660, 440, 0.25, 0.1); await espera(0.5);
    buida = true; await veus.diu('ci-tu-zero'); acabaTram('manega'); e.fase = 'nimbus'; tunel.obre0(); so.cop(240, 0.4, 0.3); ocupada = clavada = false; L('ci-tu-fora', 'ci-n2');
  })();
}, 1.4);

// ================= Acte 3 · Nimbus =================
// els vestidors
a('granotes', () => 'ciGranotes', V(92.8, 1.1, 0.6), () => !e.granota, () => C('ci-v-compta'), 1.5);
// (2057) la roba del carret i la del banc són acabades de rentar: també les ha comptades la màquina
a('netes', () => 'ciGranotes', V(93.9, 0.9, 2.95), () => !e.granota, () => C('ci-v-netes'), 1.3);
a('plegades', () => 'ciGranotes', V(97.0, 0.6, 3.65), () => !e.granota, () => C('ci-v-netes'), 1.3);
a('bruta', () => 'ciBruta', V(98.95, 0.8, 0.7), () => !e.granota, () => { void (async () => { ocupada = true; negre = true; so.cop(500, 0.3, 0.2); await espera(1.0); e.granota = true; negre = false; await veus.diu('ci-v-bruta', 'ci-v-granota'); ocupada = false; })(); }, 1.3);
a('caixa', () => 'ciCaixa', s.caixa.position, () => !e.caixa, () => { e.caixa = true; caixaT = 0; C('ci-v-caixa'); }, 1.3);
a('armari', () => (amagada ? 'ciArmariSurt' : 'ciArmari'), V(101, 1, 1.5), () => e.fase === 'nimbus', () => void ambArmari(), 1.3);
/** (1890) Primer s'obre la porta; llavors hi entra o en surt, i es torna a tancar. */
async function ambArmari(): Promise<void> {
  const entra = !amagada; ocupada = clavada = true; armariObert = ara + 1.3; so.cop(260, 0.3, 0.3); if (entra && sup.t > 9.5) sup.t = 9.5;      // (si ja és a la porta, el supervisor no l'enxampa a mig entrar)
  await espera(0.35); negre = true; await espera(0.9); amagada = entra; bruna.grup.visible = !entra; negre = false; ocupada = clavada = false; if (entra && sup.t >= 0) C('ci-sup-armari');
}
// la porta del passadís: el primer interfon
a('interfon1', () => 'ciInterfon', V(106.45, 1.3, INTERFON_Z), () => !e.porta1 && sup.t < 0 && ara > sup.calma && (!e.granota || !e.caixa || (fet.has('sent-porta') && (veus.totCallat || tocant === 'interfon1'))), () => {
  if (!e.granota || !e.caixa) { C(e.granota ? 'ci-d-no2' : 'ci-d-no'); return; }
  void (async () => { ocupada = clavada = true; const ok = await pregunta('ci-d1', ['ci-t-bon', 'ci-t-41', 'ci-t-toca'], 'ci-t-41'); ocupada = clavada = false;
    if (ok) { await veus.diu('ci-d-ok'); e.porta1 = true; so.cop(700, 0.2, 0.3); } else supervisor(); })();
}, 1.2);
// el magatzem: la vàlvula vella i l'adaptador
a('vella', () => 'ciPrestatge', V(114.2, 1.36, 0.45), () => e.valvula === 'no', () => { if (!la6()) { fet.add('vella0'); C('ci-mz-fora'); return; } fet.add('vella'); C('ci-mz-fora', 'ci-mz-fora2'); }, 1.2);
/**
 * Per fora (nimbus/main.ts), amb el vestit de la Kessel: la primera sortida, amb sol, per la resclosa dels vestidors, a buscar la vàlvula a la 4, i entra
 * per la del magatzem; la segona, de nit, per la del magatzem, a buscar gel per a la 6, i entra a l'hangar. Es desa la cisterna ja al lloc on tornarà; amb ?inici, per l'URL.
 */
async function surtFora(f: 'anada' | 'gel'): Promise<void> {
  ocupada = clavada = true; so.cop(200, 0.8, 0.5); negre = true; await espera(1); if (!fet.has('vestit')) { fet.add('vestit'); await veus.diu('ci-rs-vestit'); } while (!veus.totCallat) await espera(0.1); acabat = true;
  if (!DESA) { passaA(f === 'anada' ? 'nimbusFora' : 'surt', segueixProva(`vestit=${f === 'gel' ? 'nit' : ''}&part`)); return; }
  desaCisterna({ v: 1, e: JSON.parse(JSON.stringify(e)), fet: [...fet], iri: f === 'anada' ? { pos: INICIS.torna2, rumb: 0 } : { pos: [165.5, 0.05, 7], rumb: Math.PI } });
  desaFora('nimbus', { v: 1, e: { fase: f }, fet: f === 'gel' ? e.fora : [] }); posaZona('nimbus'); passaA(f === 'anada' ? 'nimbusFora' : 'surt', location.pathname);
}
const calVestidors = () => e.valvula === 'no' && fet.has('vella'), calGel = () => e.valvula !== 'no' && !e.aiguaFet && fet.has('panell');
a('resclosaV', () => 'ciResclosa', V(RESCLOSES.vestidors, 1, PAS.z0 + 0.5), () => e.fase === 'nimbus' && e.granota && sup.t < 0, () => { if (calVestidors()) void surtFora('anada'); else C(calGel() ? 'ci-rs-mag' : 'ci-rs-no'); }, 1.5);
a('resclosaM', () => 'ciResclosa', V(RESCLOSES.magatzem, 1, PAS.z0 + 0.5), () => e.fase === 'nimbus' && sup.t < 0, () => { if (calGel()) void surtFora('gel'); else C(calVestidors() ? 'ci-rs-ves' : e.valvula === 'no' && fet.has('panell') ? 'ci-rs-abans' : 'ci-rs-no'); }, 1.5);
/** (2013) Les dues etiquetes, a la vista damunt del banc. Fins que no les ha llegides, passen al davant dels cables; i quan la vàlvula ja és adaptada, no hi són. */
const deixaAlBanc = async (on: THREE.Vector3, f: string) => { if (fet.has('al-banc')) return; ocupada = clavada = true; fet.add('al-banc'); await espera(0.55); await allarga(on, f); ocupada = clavada = false; };      // (primer deixa la vàlvula al banc)
const perLlegir = (id: string) => (id === 'etiqueta4' && !fet.has('e4')) || (id === 'etiqueta6' && !fet.has('e6'));
a('etiqueta4', () => 'ciEtiqueta4', V(120.75, 1, 0.7), () => e.valvula === 'vella' && !fet.has('e4'), () => { fet.add('e4'); void deixaAlBanc(ETIQUETA4, 'paper').then(() => C('ci-mz-e4')); }, 1.3);
a('etiqueta6', () => 'ciEtiqueta6', V(119.85, 1, 0.7), () => e.valvula === 'vella' && fet.has('al-banc') && !fet.has('e6'), () => { fet.add('e6'); C('ci-mz-e6'); }, 2.0);
const nomsCables = ['ciSlotA', 'ciSlotB', 'ciSlotC'] as const;
s.cables.forEach((m, i) => a('cable' + i, () => nomsCables[i], m.position, () => e.valvula === 'vella' && e.cables[i] !== ADAPTADOR[i], () => void (async () => {
    await deixaAlBanc(m.position, familia(nomsCables[i]));      // (llavors, el cable)
    const on = e.cables.indexOf(ADAPTADOR[i]); if (on >= 0) e.cables[on] = e.cables[i]; e.cables[i] = ADAPTADOR[i]; so.cop(2200, 0.05, 0.12); pintaCables();
  })(), 1.15));      // (1608) a 0,6 calia enganxar-se al banc: el que es mira el tria el punt de davant (més avall)      // (gir del 2026-12-23: cada cable, al seu lloc d'un toc; les etiquetes diuen per què)
a('adaptador', () => 'ciAdaptador', V(121.35, 1, 0.9), () => e.valvula === 'vella', () => {
  if (e.cables.every((c, k) => c === ADAPTADOR[k])) { e.valvula = 'adaptada'; so.to(500, 900, 0.4, 0.15); C('ci-mz-fet'); ocupada = clavada = alaBombeta = true; void espera(2.2).then(() => { ocupada = clavada = alaBombeta = false; }); } else { so.cop(140, 0.2, 0.3); C('ci-mz-mal'); }
}, 1.0);
/** (2013) Un moment més amb el pla del banc, que es vegi encendre's la bombeta. */
let alaBombeta = false;
/** Els tres cables: cada placa diu de quina pota de la vella surt. */
let plaquesCables = s.cables;
/** (1965) Els cables, de les potes de la vàlvula als borns: cadascun del seu color, i es veuen creuats fins que són a lloc. */
const filsV = ['#b8412e', '#2f2d2a', '#d2a93a'].map((c) => { const m = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshStandardNodeMaterial({ color: c, roughness: 0.55 })); m.castShadow = true; m.visible = false; scene.add(m); return m; });
function connecta(): void {
  filsV.forEach((m, pota) => { const b = e.cables.indexOf(pota), a = V(120.62 + pota * 0.13, 0.96, 0.6), z = b < 0 ? V(120.42 + pota * 0.1, 0.925, 0.74) : V(120 + b * 0.5, 0.95, 0.93), mig = a.clone().lerp(z, 0.5).setY(1.0 + pota * 0.025);
    m.geometry.dispose(); m.geometry = new THREE.TubeGeometry(new THREE.CatmullRomCurve3([a, a.clone().add(V(0, 0.03, 0.06)), mig, z.clone().add(V(0, 0.05, -0.04)), z]), 28, 0.0085, 8); });
}
function pintaCables(): void { connecta(); plaquesCables = plaquesCables.map((m, i) => { const p = m.position.clone(); scene.remove(m); return placa(scene, POTES_VELLA[e.cables[i]], p, 0.36, 0.15, { rx: -0.8, fons: '#2a2c2e', tinta: '#e8e2c0' }); }); }
// comptadors: el quadre de torns i el panell de la purga
a('quadre', () => (la6() ? 'ciQuadre' : 'ciQuadreMira'), V(124.5, 1.3, 0.4), () => e.cap && !e.quadre, () => {
  if (!la6()) { C('ci-q-mira'); return; }
  if (!e.disset) { fet.add('quadre-vist'); C('ci-q-no'); return; }
  void (async () => { ocupada = clavada = true; preguntant = 'ci-q-qui'; await veus.diu('ci-q-qui'); const r = await veus.tria('ci-t-n41', 'ci-t-n17', 'ci-t-n7', 'ci-t-n71'); preguntant = null;
    if (r === 'ci-t-n17') { await allarga(MANS.quadre, 'paper'); so.cop(2400, 0.05, 0.08); }      // (1890) ho escriu
    ocupada = clavada = false; if (r === 'ci-t-n17') { e.quadre = true; pintaQuadre(); L('ci-q-fet', 'ci-q-fet2'); } else if (r === 'ci-t-n41') C('ci-q-41'); else if (r) C('ci-q-mal'); })();
}, 1.8);
let plaquaQuadre = s.quadreTorns;
function pintaQuadre(): void { const p = plaquaQuadre.position.clone(); scene.remove(plaquaQuadre); scene.add(plaquaQuadre = quadreTorns(['blava', 'blava', 'taronja'], p)); }
a('panell', () => 'ciPanell', V(129, 1.2, 0.4), () => e.cap, () => { const k = la6() ? 'panell' : 'panell0'; if (fet.has(k)) C('ci-a1'); else { fet.add(k); C('ci-a1', la6() ? 'ci-a2' : 'ci-a0'); } }, 1.6);
// (2026-12-31) el comptador de la mànega: opcional, i cap pista no en parla. Afluixat, compta menys de la meitat, i la Kessel li cobra el que diu (baixar)
a('comptador', () => 'ciComptador', V(CARGOL.x, 1.29, 0.35), () => e.fase === 'nimbus' && e.cap && !e.comptador, () => void (async () => {
  ocupada = clavada = true; e.comptador = 1; so.cop(1500, 0.05, 0.14); await espera(0.55);      // (dues voltes, i amb una sola mà: a l'altra hi porta la caixa)
  await allarga(MANS.comptador, 'dial'); e.comptador = 2; if (DESA) decideix('comptador'); so.cop(1250, 0.05, 0.14); await espera(0.7); clavada = false; await veus.diu('ci-cm'); ocupada = false;
})(), 1.3);
// l'hangar
for (const [x, z, n] of NAUS.slice(0, 2)) a('llanc' + n, () => 'ciLlancadora', V(x - 1.2, 1, z + 1.5), () => true, () => C(la6() && e.valvula === 'no' ? 'ci-ll' : 'ci-ll0'), 2.2);
a('la6', () => 'ciLa6', V(165.5, 1, 5.7), () => true, () => { if (llesta()) C('ci-6-llesta'); else if (!fet.has('la6')) { fet.add('la6'); const sap: Linia[] = [];      // (1957, 1963) el que ja ha llegit abans de saber que li caldria
    if (fet.has('vella0')) { fet.add('vella'); sap.push('ci-6-fora'); } if (fet.has('panell0')) { fet.add('panell'); sap.push('ci-6-purga'); } C('ci-h-r0', 'ci-h-r', 'ci-6-falta', ...sap); }
  else C(...([e.valvula !== 'muntada' && (e.valvula === 'vella' ? 'ci-6-f-model' : e.valvula === 'adaptada' ? 'ci-6-f-morro' : fet.has('vella') ? 'ci-6-fora' : 'ci-6-f-valvula'), !e.aiguaFet && 'ci-6-f-aigua', !e.quadre && 'ci-6-f-quadre'].filter(Boolean) as Linia[])); }, 1.8);      // (només el que falta: 1489)
a('posaValvula', () => 'ciPosaValvula', V(162.7, 1, 3.4), () => e.valvula === 'adaptada', () => { e.valvula = 'muntada'; so.cop(900, 0.1, 0.3); C(llesta() ? 'ci-6-llesta' : 'ci-6-v'); }, 1.9);
a('control', () => 'ciControl', V(166.5, 1.2, 0.8), () => e.fase === 'nimbus', () => {
  if (!llesta()) { C('ci-ctl-no'); return; }
  void revisio();
}, 1.6);

// ================= Acte 4 · Baixar =================
/** (2112) Després d'un «no», la càmera lliure torna mirant la finestra, i no el terra d'entre la 6 i la paret. */
let alaFinestra = false;
async function revisio(): Promise<void> {
  ocupada = clavada = true; await espera(0.9);      // (1888) el pla canvia quan la mà ja ha tornat del botó
  // (1729) un pla amb la finestra del control i la 6 al fons: qui pregunta és allà dalt, i abans no es veia mai
  bruna.teletransporta(V(169.95, 0.05, 1.0)); bruna.rumb = Math.PI + 1.1; bruna.atenta = V(166.5, 4.4, 0); escena = { pos: V(171, 1.2, 2.9), mira: V(168.4, 2.3, 0.5) }; clavada = false;
  // (gir del 2026-12-23) el motiu no té resposta bona: el que digui aquí és el que haurà de repetir a Cabal (part 4)
  const motiu = async (): Promise<boolean> => {
    preguntant = 'ci-rv2'; await veus.diu('ci-rv2'); const r = await veus.tria('ci-t-rvprova', 'ci-t-rvarreglo', 'ci-t-rvcap'); preguntant = null; if (!r) return false;
    if (DESA) { decideix('motiu-arreglo', r === 'ci-t-rvarreglo'); decideix('motiu-cap', r === 'ci-t-rvcap'); }
    if (r !== 'ci-t-rvprova') await veus.diu(r === 'ci-t-rvarreglo' ? 'ci-rv-arreglo' : 'ci-rv-cap'); return true;
  };
  const ok = await pregunta('ci-rv1', ['ci-t-rvbon', 'ci-t-rvjo', 'ci-t-rv41'], 'ci-t-rv41') && await motiu() && await pregunta('ci-rv3', ['ci-t-rvara', 'ci-t-rvdarrere', 'ci-t-rvdigui'], 'ci-t-rvdarrere');
  if (!ok) { await veus.diu('ci-rv-mal'); fet.add('rv-mal'); escena = null; bruna.atenta = null; bruna.teletransporta(V(167.7, 0.05, 1.15)); bruna.rumb = -Math.PI / 2 - 0.25; saltaCam = alaFinestra = true; ocupada = false; return; }      // (2014: torna a ser davant del control, amb l'acció a mà)
  await veus.diu('ci-rv-ok'); bruna.atenta = null; acabaTram('nimbus'); await baixar();
}
async function baixar(): Promise<void> {
  ocupada = true; e.fase = 'final'; negre = true; await espera(1);
  // la Vet als comandaments, vista de darrere i de costat; per la finestra, el que hi ha a fora (1492)
  bruna.teletransporta(V(s.cabina.seient.x, 0.05, 2.1)); bruna.rumb = Math.PI; bruna.grup.visible = true; asseguda = true;
  escena = { pos: V(200.7, 1.46, 2.72), mira: V(202.15, 1.02, 1.0) };      // (de darrere a l'esquerra: el seient buit queda a l'altra banda i no tapa)
  vol6 = await Promise.race([preparaVol(), new Promise<null>((r) => setTimeout(() => r(null), 20000))]);      // (gairebé sempre ja hi és, de quan ha entrat a l'hangar)
  if (vol6) {      // (1979) de l'hangar a la vall es pilota, i els núvols fan el canvi de lloc en lloc del negre
    const v = vol6; so.cop(180, 0.5, 0.35); so.to(38, 60, 3, 0.16); await espera(0.05); v.escalfa(camera); escena = { pos: VOL_CAM.pos, mira: VOL_CAM.mira }; v.surt(); await espera(0.3); negre = false; so.to(60, 190, 2.4, 0.25); await espera(4);
    el('ajuda').style.animation = 'none'; el('ajuda').innerHTML = T.ui.ajudaVol6; despres(() => { el('ajuda').innerHTML = ''; }, 14000); await fins(() => !v.alHangar); await espera(3);
    await veus.diu(...(e.comptador ? ['ci-f1c', 'ci-f1c2'] as const : ['ci-f1'] as const)); await espera(2.5); await veus.diu('ci-f2'); await fins(() => v.dins); await espera(2.6);
    // la vall: surt dels núvols per damunt de la carena, i la Vet baixa a buscar l'Iri contra el pilot automàtic (1979; fins al 2027-01-01 es triava, 1620)
    v.entraVall(); await espera(3.2); await veus.diu('ci-f3'); await fins(() => v.fet > 240); const llac = veus.diu('ci-f4'); await espera(1.8); v.baixada.oberta = true;      // (qui no empeny el volant, al cap d'uns segons ho fa la Vet sola)
    await fins(() => v.baixada.feta); await llac;
    // la Kessel no avisa fins que ja té l'Iri al vidre: és el que la fa marxar
    await fins(() => v.fet > 765); await veus.diu('ci-f-veu', 'ci-f-desvia'); await fins(() => v.amagada); await veus.diu('ci-f-torna'); v.baixada.baixa = false;
    await veus.diu('ci-f-pla'); await fins(() => v.alCongost); v.boira = 1; await espera(1.4); await veus.diu('ci-f5'); await espera(1.2);
    acabaTram('baixar'); negre = true; await espera(1); acabat = true; mostraFi(); return;
  }
  // si el vol no s'ha pogut carregar, les quatre imatges d'abans
  const pla = async (p: Pla, s0 = 0.8) => { negre = true; await espera(0.5); s.vista6.pinta(p); negre = false; await espera(s0); };
  await pla('hangar'); so.to(60, 190, 2, 0.25); await espera(1.5);
  await pla('raig'); await veus.diu(...(e.comptador ? ['ci-f1c', 'ci-f1c2', 'ci-f2'] as const : ['ci-f1', 'ci-f2'] as const));
  await pla('vall', 1.2); await veus.diu('ci-f3'); await espera(1.5); await veus.diu('ci-f4');
  // la llançadora s'enfonsa cap a la vall fins que la Kessel la fa tornar: a la part 3 l'Iri la veu baixar (negada.ts)
  await espera(0.6); so.to(190, 90, 1.6, 0.25); await pla('vall', 0.6); await veus.diu('ci-f-desvia', 'ci-f-torna'); so.to(90, 190, 1.6, 0.2);
  await veus.diu('ci-f-pla'); await pla('cabal', 1); await veus.diu('ci-f5'); await espera(1.5);
  acabaTram('baixar'); negre = true; await espera(1); acabat = true; mostraFi();
}
const tecles = new Set<string>(); let escena: { pos: THREE.Vector3; mira: THREE.Vector3 } | null = null;
/** Al final, asseguda a la cabina de la 6: les mans a la palanca i els peus al reposapeus (Bruna.animaBici). */
let asseguda = false;
const muntada: Muntada = { seient: s.cabina.seient, mans: s.cabina.mans, pedals: s.cabina.peus, gir: new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI), w: 1, peu: 0, terra: V(0, 0, 0), talo: [0.35, 0.35], punys: true };
/** (1979) El vol de la 6. La càmera, de darrere i més al mig que la de les imatges: s'ha de veure cap on es va. */
let vol6: Vol6 | null = null, volFet: Promise<Vol6 | null> | null = null; const VOL_CAM = { pos: V(202.02, 1.40, 2.72), mira: V(201.98, 1.27, 0) };
/** El carrega en entrar a l'hangar, i no en obrir la part, que trigaria més per a tothom. Torna null si no pot ser (o amb ?vol=no): llavors hi ha les quatre imatges. */
const preparaVol = (): Promise<Vol6 | null> => volFet ??= (async () => {
  if (!FONDARIA || Q.get('vol') === 'no') return null;
  try {
    const v = new Vol6(renderer, s, muntada, tecles);
    // l'hangar, vist des de la 6, sense el que no s'hi ha de veure: ella mateixa, la cabina i la Vet. (Els llums no es poden canviar entre les dues imatges d'un fotograma: els posa el món, a sota)
    const amaga = [scene.getObjectByName('llancadora-6')!, s.vista6.m, s.cabina.grup, bruna.grup, ...['proa', 'cantimplora', 'manega', 'cabina6'].map((n) => art.malles[n]?.malla ?? art.grup.getObjectByName(n)!)].filter(Boolean), eren: boolean[] = [];
    v.hangar = { scene, porta: s.portaHangar.mesh,
      abans: () => { amaga.forEach((o, i) => { eren[i] = o.visible; o.visible = false; }); },
      despres: () => { amaga.forEach((o, i) => { o.visible = eren[i]; }); } };
    v.onPorta = (oberta) => { if (oberta) so.cop(55, 0.9, 0.35); else so.to(44, 58, 5.4, 0.14); };
    v.onSotrac = (k) => { so.cop(70 + Math.random() * 60, 0.25, Math.min(0.7, 0.5 * k)); };
    await v.carrega(art.grup.getObjectByName('cabina6')); return v;
  } catch (err) { console.warn('El vol de la 6 no s\'ha pogut carregar:', err); return null; }
})();
const MIG_HANGAR = V(158, 0, 10);      // (les coses de l'hangar, mentre en surt, amb els llums d'allà)
const fins = async (f: () => boolean) => { while (!f()) await espera(0.05); };

// ---- El pròleg: el final de la part 1, des de dalt. Ja es pot caminar ----
async function proleg(): Promise<void> {
  await espera(1.2); await veus.diu('i-a4-vet', 'ci-p2'); so.cop(110, 1.2, 0.35); await espera(1.3); await veus.diu('ci-p3');
  await espera(1.8); await veus.diu('ci-p4'); await espera(1); e.fase = 'cantimplora'; await veus.diu('ci-p5');
}

// ---- Les pistes (Q) ----
/** (1621) El que encara li falta a la 6, i on: la Q no diu «tres coses» quan ja n'hi ha de fetes. */
function falta(): keyof typeof T.pistes {
  const v = e.valvula !== 'muntada', a = !e.aiguaFet, p = !e.quadre;
  const purga = fet.has('panell');      // (1895) ja sap que l'aigua és a fora, i no als comptadors
  return v && a && p ? 'ci-tres' : v && a ? (purga ? 'ci-falta-va2' : 'ci-falta-va') : v && p ? 'ci-falta-vp' : a && p ? (purga ? 'ci-falta-ap2' : 'ci-falta-ap') : v ? 'ci-falta-v' : a ? 'ci-falta-a' : 'ci-falta-p';
}
function pista(): keyof typeof T.pistes | null {
  if (sup.t >= 0) return 'ci-sup'; if (preguntant === 'ci-c1' || preguntant === 'ci-c2') return 'ci-cap';
  if (preguntant === 'ci-rv1') return 'ci-rv-num'; if (preguntant === 'ci-rv2') return 'ci-rv-motiu'; if (preguntant === 'ci-rv3') return 'ci-rv-quan'; if (preguntant === 'ci-q-qui') return 'ci-q-signa';      // (2077)
  switch (e.fase) {
    case 'proleg': return null;
    case 'cantimplora': return ocupada ? null : !e.gravacio ? (      /* (2054) mentre ja ho fa, res */ fet.has('filtre') ? 'ci-filtre2' : 'ci-filtre') : !e.moll ? 'ci-moll' : !e.ruta ? 'ci-ruta' : !e.tornada ? 'ci-tornada' : bombaBona() ? 'ci-trapa' : !e.bomba.acoblament ? 'ci-bomba-acob' : e.bomba.rodet ? 'ci-bomba' : 'ci-bomba-tots';
    case 'manega': return !e.unio ? 'ci-manega' : e.unio === 1 ? 'ci-racord' : !e.crida || ocupada ? null      // (1895: s'esperen que els cridin; i del motiu, res fins que és a l'interfon)
      : !e.motiu ? (fet.has('motiu-no') || bruna.pos.x > 76.4 ? 'ci-motiu' : 'ci-motiu0') : !e.signat ? 'ci-firma' : fet.has('arano') || fet.has('ombra-q') ? 'ci-ombra2' : 'ci-ombra';
    case 'nimbus':
      if (!e.granota) return fet.has('vestidors') || bruna.pos.x > 90 ? 'ci-uniforme' : 'ci-uniforme0'; if (!e.caixa) return 'ci-caixa'; if (!e.porta1) return !fet.has('sent-porta') ? 'ci-porta' : !veus.totCallat && preguntant !== 'ci-d1' ? 'ci-porta-e' : 'ci-porta2';      // (2058) mentre hi parla un altre, no es pot tocar: que no digui que hi vagi
      if (!la6()) return bruna.pos.x > 134 ? 'ci-hangar2' : 'ci-hangar';
      if (llesta()) return fet.has('rv-mal') ? 'ci-control2' : 'ci-control';
      if (e.valvula === 'vella') return e.cables.every((c, k) => c === ADAPTADOR[k]) ? 'ci-adaptador2' : alBanc(bruna.pos) || fet.has('al-banc') ? 'ci-adaptador' : bruna.pos.x > 112 && bruna.pos.x < 122 ? 'ci-vella' : 'ci-vella0'; if (e.valvula === 'adaptada') return calGel() && bruna.pos.x > 102 && bruna.pos.x < 122 ? 'ci-gel' : bruna.pos.x > 134 ? 'ci-posa2' : 'ci-posa';
      if (calVestidors()) return 'ci-resclosa'; if (calGel() && (e.quadre || bruna.pos.x < 122)) return 'ci-gel';
      if (e.cap && !e.disset && fet.has('quadre-vist') && bruna.pos.x > 122 && bruna.pos.x < 134) return 'ci-escolta';
      if (e.disset && !e.quadre) return 'ci-quadre';
      if (e.cap && !e.aiguaFet && !fet.has('panell') && bruna.pos.x > 122 && bruna.pos.x < 134) return 'ci-aigua';
      return falta();
    default: return null;
  }
}

// ---- On és, i d'on es mira ----
function zona(p: THREE.Vector3): Zona {
  if (p.x > 199) return 'cabina6';
  if (p.x < -32) return 'cabina'; if (p.x < -26) return 'passadis'; if (p.x < -10) return 'bodega'; if (p.x < 2) return 'maquines'; if (p.x < TUNEL.x1) return 'manega';
  if (p.x < 90) return 'acoblament'; if (p.x < 102) return 'vestidors'; if (p.x < 112) return 'passadisN'; if (p.x < 122) return 'magatzem'; if (p.x < 134) return 'comptadors';
  return 'hangar';
}
/** Una càmera: on és, on mira (`q`: quant mira allà i no a la Vet) i, si dins d'una zona n'hi ha més d'una, quina és (`tall`: quan canvia, salta, no llisca). */
interface Cam { pos: THREE.Vector3; mira: THREE.Vector3; q: number; fov?: number; tall?: string }
/** De quin costat de la Vet s'aparta la càmera (deCostat), i el tall d'ara; es tornen a triar a cada zona. */
let costat = 0, tall = '';
/** Cap on va la Vet pel túnel (+1 endavant, -1 enrere): només canvia si fa una estona que hi camina (1558). */
let dirM = 1, dirT = 0, dirX = 0;
/** Que una càmera arran de la paret de davant no quedi mai a sobre de la Vet ni a menys de `d` d'ella (en planta): s'aparta de costat al llarg
 *  de la paret, sempre cap al mateix costat mentre li cal, i només canvia de costat si topa amb la paret del final (1484). */
function deCostat(p: THREE.Vector3, cx: number, cz: number, d: number, x0: number, x1: number): number {
  const dz = Math.abs(cz - p.z);
  if (Math.hypot(cx - p.x, dz) >= d) { costat = 0; return cx; }
  const o = Math.sqrt(d * d - dz * dz);
  if (!costat) costat = Math.abs(cx - p.x) > 0.05 ? Math.sign(cx - p.x) : p.x < (x0 + x1) / 2 ? 1 : -1;
  if (p.x + costat * o > x1 || p.x + costat * o < x0) costat = -costat;
  return clamp(p.x + costat * o, x0, x1);
}
/** Una sala: la càmera, a prop del sostre i de la paret de davant, la segueix al llarg; quan la Vet és arran d'aquesta paret, s'aparta de costat. */
const sala = (x0: number, x1: number) => (p: THREE.Vector3): Cam => {
  const cz = FONS - 0.35; return { pos: V(deCostat(p, clamp(p.x + 0.5, x0 + 3.2, x1 - 3.2), cz, 2.6, x0 + 0.5, x1 - 0.5), 2.75, cz), mira: V(p.x, 0.6, 1.9), q: 0.35, fov: 64 };
};
/** El passadís, i l'entrada de la bodega des del passadís: darrere seu, mirant cap a la bodega (la mateixa càmera a les dues zones: no gira en passar la porta). */
const passadis = (p: THREE.Vector3): Cam => ({ pos: V(p.x - 2.8, 2.15, 3), mira: V(p.x + 1.5, 1, 3), q: 0.6, fov: 66, tall: 'passadis' });
/** Els llocs grans, amb la càmera lliure (1692). */
type Gran = 'hangar' | 'bodega' | 'acoblament'; const gran = (z: Zona): z is Gran => z === 'hangar' || z === 'bodega' || z === 'acoblament';
/** (1965) Davant del banc del magatzem. */
const alBanc = (p: THREE.Vector3) => { const m = tall === 'banc' ? 0.25 : 0; return p.x > 119.2 - m && p.x < 121.9 + m && p.z < 2.15 + m; };
const CAMERES: Record<Exclude<Zona, Gran>, (p: THREE.Vector3) => Cam> = {
  // la cabina: de biaix cap a la proa, i més com més endins és la Vet; davant de la ràdio i la ruta, gairebé de cara
  // (mentre no ha resolt el filtre, si s'acosta a la ràdio, de prop i per damunt de l'espatlla: que es llegeixin les fletxes)
  cabina: (p) => { if (e.fase === 'cantimplora' && !e.gravacio && Math.hypot(p.x - LLOCS.radio.x, p.z - LLOCS.radio.z) < 1.25) return { pos: V(-35.75, 2.15, 2.75), mira: V(-37.0, 1.42, 0.5), q: 0.25, fov: 52 };
    const k = clamp((-35.5 - p.x) / 4, 0, 1), cz = 5.45; return { pos: V(deCostat(p, clamp(p.x + 1.3 + 1.5 * k, -39.6, -33.2), cz, 2.4, -39.6, -33.2), 2.3, cz), mira: V(p.x - 0.5 * k, 0.95, 1.6), q: 0.4, fov: 62 }; },
  passadis,
  // les màquines: en entrar per la porta, encara darrere seu (des de la bodega); a dins, arran de la paret de davant i una mica enrere
  maquines: (p) => {
    const porta = tall === 'maquines-porta' ? p.x < -6.1 && p.z > 3.2 && p.z < 4.6 : p.x < -6.5 && p.z > 3.35 && p.z < 4.5;
    if (porta) { const z = clamp(p.z, 3.4, 4.3); return { pos: V(p.x - 3, 2.2, z), mira: V(p.x + 1.5, 1, z), q: 0.5, fov: 66, tall: 'maquines-porta' }; }
    const cz = FONS - 0.55;      // (per sota de la corba del sostre)
    return { pos: V(deCostat(p, clamp(p.x - 3, -9.6, -0.9), cz, 2.0, -9.6, -0.9), 2.55, cz), mira: V(p.x + 0.8, 0.8, Math.min(p.z, 2.5)), q: 0.3, fov: 66, tall: 'maquines' };
  },
  // el túnel: darrere seu; si torna enrere, la càmera passa a l'altra banda: sempre mirant cap on va (1558)
  // davant d'una porta tancada, quieta: si reculava un pas, la càmera passava a l'altra banda de la porta
  manega: (p) => (p.x > 57 && !e.crida ? { pos: V(56.8, 1.95, TUNEL.z), mira: V(60.6, 0.95, TUNEL.z), q: 0.75, fov: 70, tall: 'manega' }
    : p.x > 76.4 && !e.motiu ? { pos: V(76, 1.95, TUNEL.z + 0.3), mira: V(79.8, 1.05, TUNEL.z - 0.2), q: 0.75, fov: 70, tall: 'manega' }
    : { pos: V(clamp(p.x - 3 * dirM, TUNEL.x0 + 0.35, TUNEL.x1 - 0.5), 1.7, TUNEL.z), mira: V(p.x + 2 * dirM, 0.95, TUNEL.z), q: 0.7, fov: 70, tall: dirM > 0 ? 'manega' : 'manega-enrere' }),
  vestidors: sala(90, 102),
  // (1965) al banc, mentre adapta la vàlvula: de prop i des de dalt, que es llegeixin les tres plaques i es vegi què hi ha connectat
  magatzem: (p) => (alaBombeta || e.valvula === 'vella' && alBanc(p) ? { pos: V(120.62, 2.3, 1.42), mira: V(120.62, 0.92, 0.78), q: 1, fov: 58, tall: 'banc' } : { ...sala(112, 122)(p), tall: 'magatzem' }), comptadors: sala(122, 134),
  // (2133) estret i baix: darrere seu, mirant cap al magatzem (en entrar-hi, a través del pas). Quan ve el supervisor, que arriba pels vestidors, al revés: que se'l vegi venir
  passadisN: (p) => { const z = clamp(p.z, 2.75, 3.65);
    // (2149) al racó de darrere la paret dels vestidors, des de darrere no se la veu: des de la porta del fons, mirant cap a ella
    { const m = tall === 'passadisN-raco' ? 0.3 : 0; if (sup.t < 0 && p.x < 104.1 + m && (p.z < 2.5 + m || p.z > 3.9 - m)) return { pos: V(105.9, 2.2, p.z < 3.2 ? 4.3 : 2.1), mira: V(102.6, 0.9, p.z), q: 0.4, fov: 66, tall: 'passadisN-raco' }; }
    if (sup.t >= 0) {
      // (arran de la porta no hi cap, darrere seu: llavors, des del racó de l'altra banda, amb ella a prop i el pas dels vestidors al fons)
      const fons = p.x < 107 ? 106.55 : 111.6, x = Math.min(p.x + 2.9, fons), k = clamp((p.x + 2.9 - fons) / 1.6, 0, 1), cz = THREE.MathUtils.lerp(z, p.z > 2.6 ? 1.75 : 4.65, k);
      const ella = Math.atan2(p.z - cz, p.x - x), pas = Math.atan2(3.2 - cz, -4.6), dif = Math.atan2(Math.sin(ella - pas), Math.cos(ella - pas)), g = pas + dif * 0.5 * k;
      return { pos: V(x, 2.15, cz), mira: V(x + Math.cos(g) * 3.6, 1.15, cz + Math.sin(g) * 3.6), q: 0.6, fov: 66 + 6 * k, tall: 'passadisN-sup' };
    }
    return { pos: V(e.porta1 || p.x < 107 ? p.x - 2.9 : Math.max(107.5, p.x - 2.9), 2.1, z), mira: V(p.x + 1.5, 1, 3.2), q: 0.6, fov: 66, tall: 'passadisN' }; },
  cabina6: () => ({ pos: V(202, 1.35, 2.6), mira: V(202, 1.35, 0), q: 1, fov: 55 }),
};

/** Quan ha començat a sentir la conversa de comptadors (les frases encara no han arrencat). */
let sentT = 0;
/** (1979) Quan torna a xiular el pilot automàtic, si la Vet li porta la contrària. */
let protesta = 0;
/** Els comentaris en arribar a cada lloc, i la primera trobada amb el cap de torn (a comptadors). */
function arriba(z: Zona): void {
  if (z === 'bodega' && e.fase !== 'proleg') un('bodega', () => C('ci-bodega0'));
  if (z === 'vestidors') un('vestidors', () => C('ci-v1'));
  if (z === 'magatzem' && !(la6() && (fet.has('vella') || e.valvula !== 'no'))) un(la6() ? 'magatzem6' : 'magatzem', () => C(la6() ? 'ci-mz1' : 'ci-mz0'));
  if (z === 'hangar' && !e.cap && fet.has('sent-cap') && !veus.totCallat) { veus.talla(); fet.delete('sent-cap'); }      // (la conversa de comptadors no la segueix fins aquí: la sentirà quan hi torni)
  if (z === 'hangar') { un('hangar', () => C('ci-h1')); void preparaVol(); }
  if (z === 'comptadors' && !e.cap && !ocupada && sup.t < 0 && ara > sup.calma && bruna.pos.x > 123 && fet.has('sent-cap') && ara > sentT + 1 && veus.totCallat) {
    void (async () => {
      ocupada = clavada = true; const p = bruna.pos; { const u = V(133.25 - p.x, 0, 0.1 - p.z).normalize(), c = V(-u.z, 0, u.x); escena = { pos: V(clamp(p.x - u.x * 1.5 + c.x * 0.75, 122.6, 133), 1.95, clamp(p.z - u.z * 1.5 + c.z * 0.75, 0.9, 5.3)), mira: V(THREE.MathUtils.lerp(p.x, 133.25, 0.8), 1.3, THREE.MathUtils.lerp(p.z, 0.1, 0.8)) }; } bruna.atenta = V(133.25, 1.5, 0.1);      // (2151: per sobre de l'espatlla, cap al vidre)
           // (2105) qui pregunta és darrere el vidre de l'altra punta
      const ok = await pregunta('ci-c1', ['ci-t-arreglo', 'ci-t-mirava', 'ci-t-manteniment'], 'ci-t-manteniment') && await pregunta('ci-c2', ['ci-t-exist', 'ci-t-saps', 'ci-t-quehiha'], 'ci-t-exist');
      escena = bruna.atenta = null; saltaCam = true; ocupada = clavada = false; if (ok) { e.cap = true; portaCap = Infinity; await veus.diu('ci-c3'); portaCap = ara + 6; } else supervisor();
    })();
  }
}
/** Què s'ha de dir a cada porta ho aprèn sentint com hi contesta un altre, just abans que li toqui a ella (2026-12-30: abans ho deien uns cartells). Si s'equivoca, ho torna a sentir. */
function escolta(): void {
  if (ocupada || !veus.totCallat || veus.triant.length || sup.t >= 0 || ara < sup.calma) return;
  if (zonaAra === 'vestidors' && e.granota && !e.porta1) un('sent-salut', () => L('ci-k-salut', 'ci-r-salut'));
  else if (zonaAra === 'passadisN' && e.granota && e.caixa && !e.porta1) un('sent-porta', () => { passaT = ara; L('ci-s-n1', 'ci-s-n2', 'ci-s-n3', 'ci-s-n4'); });
  else if (((zonaAra === 'magatzem' && bruna.pos.x > 114) || zonaAra === 'comptadors') && !e.cap) un('sent-cap', () => { sentT = ara; L('ci-s-c1', 'ci-s-c2', 'ci-s-c3', 'ci-s-c4', 'ci-s-c5'); });
}
/** Des de quan compta l'ombra que passa pel fons del passadís. */
let passaT = 0, passaX = 103, supX = 0;
/** La porta de l'interfon: 0 tancada, 1 oberta. */
let porta1K = +e.porta1;
/** Quan el cap de torn contesta una porta, diu el seu número (així s'aprèn). */
let portaCap = 0, resDit = false;
function capDeTorn(): void {
  if (!e.cap || zonaAra !== 'comptadors' || ocupada || veus.parlant || ara < portaCap) return;
  if (e.disset && e.quadre) return;      // (2111) el número, ja no cal
  portaCap = ara + (e.disset ? 90 : 18); void veus.diu(...(e.disset ? ['ci-c-porta2'] as const : ['ci-c-porta1', 'ci-c-porta2'] as const))      // (un cop après el disset, ja no cal sentir-ho tan sovint: 1487)
     .then(() => { if (!e.disset) { e.disset = true; portaCap = ara + 60; C('ci-c-disset'); } });
}

// ---- Les tecles ----
// (1622) els recordatoris (recordatori.ts): si fa estona que no avança i és lluny del que diu la Q, la Vet es recorda el pla en veu alta
const PANELL = V(129, 1.2, 0.4);
const ON_PISTA: Partial<Record<keyof typeof T.pistes, () => THREE.Vector3>> = {
  'ci-filtre': () => s.filtre[0].position, 'ci-filtre2': () => s.filtre[0].position, 'ci-bomba': () => s.PECES_BOMBA.rodet, 'ci-bomba-acob': () => s.PECES_BOMBA.acoblament, 'ci-bomba-tots': () => s.PECES_BOMBA.rodet, 'ci-moll': () => LLOCS.radio, 'ci-ruta': () => LLOCS.ruta, 'ci-tornada': () => LLOCS.ruta,
  'ci-trapa': () => V(-0.6, 1, 3.2), 'ci-manega': () => LLOCS_T.roda, 'ci-racord': () => LLOCS_T.racord, 'ci-motiu': () => LLOCS_T.interfon, 'ci-motiu0': () => LLOCS_T.interfon, 'ci-firma': () => LLOCS_T.firma, 'ci-ombra': () => LLOCS_T.porta3, 'ci-ombra2': () => LLOCS_T.porta3, 'ci-uniforme': () => V(98.95, 0.8, 0.7), 'ci-uniforme0': () => V(92.8, 1.1, 0.6), 'ci-caixa': () => s.caixa.position,
  'ci-porta': () => V(106.6, 1.3, INTERFON_Z), 'ci-porta2': () => V(106.6, 1.3, INTERFON_Z), 'ci-hangar': () => V(165.5, 1, 5.7), 'ci-hangar2': () => V(165.5, 1, 5.7), 'ci-tres': () => s.vella.position, 'ci-falta-va': () => s.vella.position, 'ci-falta-va2': () => s.vella.position, 'ci-falta-vp': () => s.vella.position, 'ci-falta-v': () => s.vella.position,
  'ci-falta-ap': () => PANELL, 'ci-falta-ap2': () => V(124.5, 1.3, 0.4), 'ci-falta-a': () => PANELL, 'ci-falta-p': () => V(124.5, 1.3, 0.4), 'ci-adaptador': () => V(121.35, 1, 0.9), 'ci-adaptador2': () => V(121.35, 1, 0.9), 'ci-posa': () => V(162.7, 1, 3.4), 'ci-posa2': () => V(162.7, 1, 3.4), 'ci-vella': () => V(120.5, 1, 1.2), 'ci-vella0': () => V(120.5, 1, 1.2), 'ci-aigua': () => PANELL, 'ci-resclosa': () => V(RESCLOSES.vestidors, 1, PAS.z0 + 0.5), 'ci-gel': () => V(RESCLOSES.magatzem, 1, PAS.z0 + 0.5),
  'ci-escolta': () => V(124.5, 1.3, 0.4), 'ci-quadre': () => V(124.5, 1.3, 0.4), 'ci-control': () => V(166.5, 1.2, 0.8), 'ci-control2': () => V(166.5, 1.2, 0.8),
};
const recorda = Q.has('bot') ? null : new Recordatori({
  acte: () => (e.fase === 'proleg' || e.fase === 'final' ? null : grupDe(pista())), fita: () => `${e.fase}|${pista()}|${fet.size}|${e.valvula}`, pos: () => bruna.pos, vet: () => true, versio: (id) => ((id === 'rc-ccant-on-v' || id === 'rc-ccant-que-v') && pista() === 'ci-trapa' || (id === 'rc-cnimbus-que-v' || id === 'rc-cnimbus-on-v') && llesta() ? null : id),      // (ni la bomba ni la vàlvula, quan ja ho té fet)
 
  objectiu: () => { const p = pista(); return p ? { text: p, on: ON_PISTA[p]?.() ?? null } : null; },
  ocupat: () => ocupada || negre || acabat || !!escena || asseguda || sup.t >= 0 || tempsJoc() < pistaFi || document.body.classList.contains('targeta'),
}, veus, DESA);
let bloqMaj = false, accio: Accio | null = null, pistaFi = 0;
const potTocar = (x: Accio) => x.si() && !ocupada && !negre && girant <= 0 && e.fase !== 'final' && (!amagada || x.id === 'armari') && Math.hypot(x.on.x - bruna.pos.x, x.on.z - bruna.pos.z) < x.abast && Math.abs(x.on.y - bruna.pos.y - 1) < 1.6;
/** (2026-12-30) On va la mà, quan la cosa no és al punt de l'acció (que és on posar-se per fer-la): sense això, tocava l'aire a mig metre. És 9 cm davant de la superfície: el canell hi va i els dits hi arriben. */
const MANS: Record<string, THREE.Vector3> = {
  moll: LLOCS.maRadio, tornada: V(-35.5, 1.03, 0.78), trapa: V(-0.49, 1, 3.2), roda: LLOCS_T.maRoda, racord: LLOCS_T.maRacord, interfonT: LLOCS_T.maInterfon, firma: LLOCS_T.maFirma, porta3: LLOCS_T.maPorta3, porta0: LLOCS_T.maPorta0, armari: V(101, 1, 1.25), interfon1: V(106.66, 1.3, INTERFON_Z), posaValvula: s.la6.valvula,
  llum: LLOCS.maLlum, resclosaV: V(RESCLOSES.vestidors, 1.05, PAS.z0 + 0.2), resclosaM: V(RESCLOSES.magatzem, 1.05, PAS.z0 + 0.2), quadre: V(124.5, 1.4, 0.22), comptador: V(CARGOL.x - 0.12, CARGOL.y, CARGOL.z + 0.07), la6: V(165.5, 1.12, 5.13), control: V(CONTROL.x, CONTROL.y - 0.1, CONTROL.z + 0.05),
  ...Object.fromEntries((['acoblament', 'rodet', 'filtre'] as const).map((k) => ['bomba-' + k, LLOC_P[k].clone()])),      // (on és ara: a la bomba o a la bancada)
  ...Object.fromEntries(NAUS.slice(0, 2).map(([x, z, n]) => ['llanc' + n, V(x - 1.02, 1, z + 1.29)])),
};
const toca = (id?: string): boolean => {      // (1390) amb la E, la Vet primer s'acosta a l'element (Bruna.acosta); les proves (amb `id`), de seguida
  const x = id ? accions.find((k) => k.id === id && potTocar(k)) : accio; if (!x) return false; const f = familia(x.nom()), fes = () => { tocant = x.id; const pot = potTocar(x); tocant = ''; if (!pot) return; so.accio(f); x.fes(); }; veus.tocat = x.id + ':' + x.nom();
  bruna.acosta((x.id.startsWith('cable') || x.id === 'etiqueta4') && !fet.has('al-banc') ? BANC : MANS[x.id] ?? x.on, fes, id ? 9 : Math.min(0.7, x.abast * 0.5), f); return true;      // (1882) `fes`, quan la mà hi arriba
};
for (const n of ['keydown', 'keyup', 'mousemove'] as const) window.addEventListener(n, (v) => { bloqMaj = v.getModifierState('CapsLock'); });
window.addEventListener('keydown', (v) => {
  engega(); tecles.add(v.code); if (v.repeat) return;
  if (v.code === 'KeyE' && !filtreLliure()) filtreFet.t = tempsJoc();      // (qui va prement la E sense moure's no passa a la peça del costat)
  const altra = !!accio && veus.comentant_ && accio.id !== veus.tocat.split(':')[0];      // (2009) si el rètol ja ofereix una altra cosa, la E la fa: abans es gastava passant el comentari
  if (v.code === 'KeyE' && !((altra || veus.retoca(accio ? accio.id + ':' + accio.nom() : null)) && toca()) && !veus.avanca()) toca();      /* (1563) durant un comentari, la E torna a tocar */ if (v.code === 'Enter') veus.avanca();
  const n = /^(?:Digit|Numpad)([1-9])$/.exec(v.code); if (n) veus.numero(Number(n[1]));
  if (v.code === 'Escape') pistaFi = 0;
  if (v.code === 'KeyG' && Q.has('dbg')) art.canvia();
  if (v.code === 'KeyQ') { recorda?.activitat(); const p = pista(); if (tempsJoc() < pistaFi) pistaFi = 0; else if (p) { el('pista').textContent = T.pistes[p]; pistaFi = tempsJoc() + 7000; if (p === 'ci-ombra') fet.add('ombra-q'); } }
});
window.addEventListener('keyup', (v) => tecles.delete(v.code)); window.addEventListener('blur', () => tecles.clear());
renderer.domElement.addEventListener('mousedown', () => { engega(); veus.avanca(); });
window.addEventListener('resize', () => { camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); renderer.setSize(innerWidth, innerHeight); });

// ---- El que porta a les mans ----
/** (1890) La caixa d'eines, a l'esquerra (la dreta és la que toca les coses), i la vàlvula vella, a la dreta: de la 4 al banc del magatzem, i del banc a la 6.
 *  D'un lloc a l'altre hi van a poc a poc; en obrir una partida, ja hi són. `gir`, cap on miren. */
interface Duita { o: THREE.Object3D; lloc: string; t: number; de: THREE.Vector3; gir: number }
const duita = (o: THREE.Object3D): Duita => ({ o, lloc: '', t: 1, de: o.position.clone(), gir: 0 }), caixaD = duita(s.caixa), vellaD = duita(s.vella), CAIXA = s.caixa.position.clone();
s.vella.rotation.set(0, 0, Math.PI / 2, 'YXZ');      // (dreta, giri com giri)
function duu(d: Duita, lloc: string, on: THREE.Vector3, gir: number, dt: number): void {
  if (d.lloc !== lloc) { if (d.lloc) { d.de.copy(d.o.position); d.gir = d.o.rotation.y; d.t = 0; } d.lloc = lloc; }
  d.t = Math.min(1, d.t + dt / 0.45); const k = d.t * d.t * (3 - 2 * d.t), g = d.gir - gir; d.o.position.lerpVectors(d.de, on, k); d.o.rotation.y = gir + Math.atan2(Math.sin(g), Math.cos(g)) * (1 - k);
}
/** La caixa: l'aixeca del banc amb les dues mans, per davant, i llavors se la queda a l'esquerra. `caixaT`, quant fa que l'ha tocada. */
let caixaT = 1e9, bones = e.filtre.filter((f, k) => f === FILTRE[k]).length;
function onCaixa(dt: number): THREE.Vector3 {
  caixaT += dt; const t = bruna.tiba, S = THREE.MathUtils.smoothstep; if (caixaT > 1.4) return puny('L', 0.2);
  const puja = S(caixaT, 0.1, 0.45), ve = S(caixaT, 0.25, 0.75), passa = S(caixaT, 0.8, 1.3), davant = bruna.pos.clone().add(V(Math.sin(bruna.rumb) * 0.45, 0.72, Math.cos(bruna.rumb) * 0.45));
  const p = CAIXA.clone().lerp(davant, ve).setY(THREE.MathUtils.lerp(CAIXA.y, davant.y, puja)).lerp(puny('L', 0.2), passa);
  t.enrere = 0; t.w = S(caixaT, 0, 0.12) * (1 - S(caixaT, 0.85, 1.25)); t.on.copy(p).setY(p.y + 0.2); if (caixaT > 1.3) t.w = 0; return p;
}
/** On és una cosa que penja del puny per la nansa, que li queda `nansa` metres per sobre. */
function puny(c: 'L' | 'R', nansa: number): THREE.Vector3 {
  const ma = bruna.os(`${c} Hand`), dit = bruna.os(`${c} Finger2`) ?? ma, r = bruna.rumb, k = c === 'L' ? 0.045 : -0.045; if (!ma || !dit) return bruna.pos.clone();
  return ma.getWorldPosition(V(0, 0, 0)).lerp(dit.getWorldPosition(V(0, 0, 0)), 0.6).add(V(Math.cos(r) * k, -nansa, -Math.sin(r) * k));
}
function porta(dt: number): void {
  const r = bruna.rumb - Math.PI / 2, esVeu = bruna.grup.visible && !asseguda, v = e.valvula, lloc = v === 'muntada' ? 'la6' : alaBombeta || v === 'vella' && fet.has('al-banc') ? 'banc' : 'ma';
  duu(caixaD, e.caixa ? 'ma' : 'banc', e.caixa ? onCaixa(dt) : CAIXA, e.caixa ? r : 0, dt); s.caixa.visible = !e.caixa || esVeu;
  if (v !== 'no') duu(vellaD, lloc, lloc === 'ma' ? puny('R', 0.215) : lloc === 'banc' ? BANC : s.la6.valvula, lloc === 'ma' ? r : lloc === 'banc' ? 0 : -Math.PI / 2, dt);
  for (const m of filsV) m.visible = lloc === 'banc' && vellaD.t > 0.9; s.vella.visible = v !== 'no' && (lloc !== 'ma' || esVeu); bruna.mansPlenes = e.caixa || v !== 'no' && lloc === 'ma';
}
/** On deixa la vàlvula mentre canvia els cables: al fons del banc, darrere d'on passen, a l'abast dels tres i de l'adaptador. */
const BANC = V(120.75, 0.91, 0.48), ETIQUETA4 = V(121.1, 0.95, 0.36);

// ---- El món, a cada fotograma ----
/** A quina velocitat gira l'agulla del comptador de la mànega (rad/s). */
let marxa = e.comptador ? 0.15 : 0.4;
function mou(dt: number): void {
  e.t += dt; girant = Math.max(0, girant - dt);
  // la ràdio, el filtre, la bomba
  s.llumRadio.intensity = 0.8 + llum.fosc * (2.2 + Math.sin(ara * 7) * 0.6);
  s.proa.tecla.rotation.x = damp(s.proa.tecla.rotation.x, llum.apagat ? 0.16 : -0.16, 25, dt); llum.fosc = damp(llum.fosc, llum.apagat ? 1 : 0, llum.apagat ? 14 : 9, dt);
  if (!mans.venen) s.filtre.forEach((m, i) => { m.rotation.z = damp(m.rotation.z, e.filtre[i] * (Math.PI * 2 / 3), 10, dt); });
  if (!mans.venen) bones = e.filtre.filter((f, k) => f === FILTRE[k]).length; s.agullaSoroll.rotation.z = damp(s.agullaSoroll.rotation.z, -1.1 + (e.gravacio ? 3 : bones) * 0.75 + (e.gravacio ? 0 : Math.sin(ara * 23) * 0.06), 6, dt);
  const cb = e.fase === 'cantimplora' || e.fase === 'proleg' ? cabal() : 0.5; s.agullaBomba.rotation.z = damp(s.agullaBomba.rotation.z, 1.1 - cb * 2.2, 4, dt);
  // el túnel: la unió, les dues portes i la finestreta
  tunel.pas(dt); mans.actualitza(dt);
  if (e.fase === 'manega') {
    const x = bruna.pos.x; if ((x > 57 && !e.crida) || (x > 76.4 && !e.motiu)) dirM = 1;
    { const v = (x - dirX) / Math.max(dt, 1e-3); dirX = x; if (Math.abs(v) > 0.6 && Math.sign(v) !== dirM) { dirT += dt; if (dirT > 0.5) { dirM = Math.sign(v); dirT = 0; } } else dirT = 0; }
    if (x > 45 && !ocupada) un('vista', () => C('ci-tu-vista'));
    if (e.unio === 2 && !e.crida && !ocupada) void crida();
    // passada la porta, es tanca al seu darrere i compta una visita
    if (e.motiu && !e.entrat && x > 81.5 && !ocupada) { e.entrat = true; tunel.porta3.obre = false; so.cop(130, 0.7, 0.4); despres(() => { tunel.compta(1); so.to(440, 660, 0.25, 0.1); C('ci-tu-compta'); }, 1100); }
    // l'ombra: fins que ha signat, hi és; després s'aparta de tant en tant (s'aprima, s'allunya del vidre, i se senten les passes)
    const gir = e.signat && ombraGirada(), F = tunel.finestra; F.viva = e.entrat && !e.signat; if (buida) finestraBuida(dt); else if (!F.viva) { F.figura.gir += ((gir ? 1 : 0) - F.figura.gir) * 0.08; F.figura.x += ((gir ? 0.95 : 0) - F.figura.x) * 0.04; }
    if (e.signat && gir !== ombraEra) so.cop(gir ? 140 : 180, 0.12, 0.25); ombraEra = gir;
  }
  // Nimbus: el comptador gran és el de la mànega: va sempre igual (la purga surt a fora, i no hi passa), fins que la Vet l'afluixa
  if (e.fase === 'nimbus') {
    finestraBuida(dt); e.tNimbus += dt; s.cargol.rotation.z = damp(s.cargol.rotation.z, e.comptador * 1.9, 8, dt); marxa = damp(marxa, e.comptador === 2 ? 0.15 : 0.4, 1.5, dt); s.agullaGran.rotation.z -= dt * marxa;
    s.diposit6.scale.y = Math.max(0.02, e.aigua6 * 1.9); s.diposit6.position.y = e.aigua6 * 0.95;
    (s.llumAdaptador.material as THREE.MeshStandardNodeMaterial).emissive.set(e.valvula === 'adaptada' || e.valvula === 'muntada' ? 0xffc060 : 0);
    s.armari.porta.rotation.y = damp(s.armari.porta.rotation.y, ara < armariObert ? -1.6 : 0, 7, dt);
    porta1K = clamp(porta1K + (e.porta1 ? dt : -dt) / 1.1, 0, 1); s.porta1.mesh.position.z = 3.2 + THREE.MathUtils.smoothstep(porta1K, 0, 1) * 1.96; s.porta1.solida(porta1K < 0.7);      // (1890) corre cap a dins de la paret
    // el rellotge (suau: només els altaveus)
    // (1562) mai enmig d'una conversa o d'una pregunta: s'esperen que s'acabi
    if (!ocupada && veus.totCallat && !veus.triant.length) { if (e.tNimbus > 120) un('dura', () => L('ci-k-dura', 'ci-k-dura2')); if (e.tNimbus > 240) un('nau', () => L('ci-k-nau', 'ci-k-nau2')); if (e.tNimbus > 420) un('dura2', () => L('ci-k-dura')); }
    // una ombra que passa pel fons del passadís, a contrallum. (1890) Per la banda on és la Vet, que al mig hi ha la paret de la porta, i es fon als dos caps
    const tp = (ara - passaT) % 26; if (!s.passa.visible) passaX = bruna.pos.x < 107 ? Math.min(104.6, bruna.pos.x + 1.2) : Math.min(109.6, bruna.pos.x + 1.2);
    s.passa.visible = tp < 2.6 && zonaAra === 'passadisN'; s.passa.position.x = passaX + tp * 0.7; s.passa.position.z = zonaAra === 'passadisN' ? 4 : 0.5; s.passa.rotation.y = zonaAra === 'passadisN' ? -Math.PI / 2 : 0; s.passa.material.opacity = 0.72 * clamp(Math.min(tp, 2.6 - tp) / 0.6, 0, 1);
    // (2104) el supervisor: la seva ombra, per la paret, cada cop més a prop
    if (sup.t > 6.5 && !amagada && aProp()) { if (!s.passa.visible || sup.t < 6.6) supX = Math.max(zonaAra === 'comptadors' ? 122.6 : bruna.pos.x < 107 ? 99 : 103, bruna.pos.x - 5); if (zonaAra === 'passadisN') { s.passa.position.z = 3.2; s.passa.rotation.y = Math.PI / 2; } const k = clamp((sup.t - 6.5) / 4.5, 0, 1); s.passa.visible = true; s.passa.position.x = supX + (bruna.pos.x - 1.1 - supX) * k; s.passa.material.opacity = 0.8 * clamp(k * 5, 0, 1); }
    escolta(); capDeTorn();
  }
  // el supervisor: s'acosta; si encara hi és quan arriba, ho torna a provar més tard des dels vestidors
  if (sup.t >= 0) {
    sup.t += dt; if (Math.floor(sup.t * 2) !== Math.floor((sup.t - dt) * 2)) so.cop(300, 0.08, clamp(sup.t / 10, 0.05, 0.3) * (sup.t > 5 ? 1.5 : 1)); if (sup.t > 6.2 && !amagada && !ocupada && !fet.has('sup-ve') && veus.totCallat) { fet.add('sup-ve'); C('ci-sup-ve'); }
    if (amagada && sup.t > 6) { sup.t = -1; sup.calma = ara + 15; L('ci-sup-passa'); }
    else if (!amagada && !aProp() && sup.t > 1.5) { sup.t = -1; sup.calma = ara + 20; C('ci-sup-lluny'); }
    else if (sup.t > 11) { sup.t = -1; sup.calma = ara + 20; void (async () => { ocupada = true; negre = true; veus.talla(); const dit = veus.diu('ci-sup-agafa0'); await espera(1); bruna.teletransporta(V(96, 0.05, 1.6)); await dit; negre = false; ocupada = false; C('ci-sup-agafa'); })(); }      // (que quedi clar que l'ha enxampat: 1486)
  }
}
/** El final de la part 2: sense cartell (2026-12-24), es desen els temps per a la taula del final del joc i es passa sola a la part 3 (negada.ts), a la vall: main.ts la comença pel senyal de sessionStorage. */
function mostraFi(): void {
  for (const id of ['accio', 'pista']) el(id).classList.remove('hi');
  if (DESA) { desaTemps('cisterna', e.trams as Record<string, number>); const p = llegeix(); if (p) { p.fase = 'negada-inici'; delete p.p3; desa(p); } esborraCisterna(); }      // (a la partida de la vall ja hi ha que ve la part 3: el senyal de sessionStorage es perd si es tanca mentre carrega) (fins aquí no: si es tanca a mig final, es torna a la revisió)
  try { sessionStorage.setItem('lluna-grisa-negada', '1'); } catch { /* res */ } posaZona('vall'); passaA('negada', location.pathname);
}

// ---- L'autosave: cada 2 s i en sortir, només quan no passa res ----
let desatT = 0;
function desaAra(): void {
  if (!DESA || acabat || ocupada || negre || amagada || sup.t >= 0 || e.fase === 'proleg' || e.fase === 'final' || !veus.totCallat || veus.triant.length || bruna.estat !== 'terra') return;
  const b = bruna.pos;
  desaCisterna({ v: 1, e: JSON.parse(JSON.stringify(e)), fet: [...fet], iri: { pos: [b.x, b.y, b.z], rumb: bruna.rumb } });
}
addEventListener('pagehide', desaAra); document.addEventListener('visibilitychange', () => { if (document.hidden) desaAra(); });

const cap = new THREE.Vector3(), lliure = new CameraLliure(renderer.domElement, mon), mirada = new Mirada(renderer.domElement); let saltaCam = false;
let ara = 0, frame = 0, zonaAra: Zona = zona(bruna.pos), yawFix = 0, yaw = 0, fov = 0; const rellotge = new THREE.Timer(), prova = { va: null as THREE.Vector3 | null, corre: true }; const continua = new Continua();
(window as any).__cisterna = { lliure, mirada, e, bruna, veus, toca, prova, camera, scene, s, accions, sup, zona: () => zonaAra, pista, fi: () => acabat, ocupada: () => ocupada, escena: (pos: THREE.Vector3 | null, mira?: THREE.Vector3) => { escena = pos && mira ? { pos, mira } : null; } };
el('ajuda').innerHTML = T.ui.ajudaCisterna; posaControls(() => (vol6?.viu ? 'vol6' : lliure.activa ? 'hangar' : 'sales'));
if (e.filtre.some((f, i) => f !== FILTRE[i])) for (const m of s.filtre) m.rotation.z = 0; for (const k of ['acoblament', 'rodet', 'filtre'] as const) { s.peces[k].position.copy(e.bomba[k] ? LLOC_P[k] : DEIXA[k]); MANS['bomba-' + k].copy(s.peces[k].position); }
pintaCables(); if (e.quadre) pintaQuadre();
// (1619) d'una altra part, com totes: sense clic, la targeta una estona a la vista (el so arrenca amb la primera tecla o clic); obrint la pàgina, la portada
// el focus que segueix la Vet, només per a ella i la gent: les portes i els mobles tenen els llums de la seva sala
if (FONDARIA) {
  const N = new THREE.Color(0.92, 0.95, 1), H = new THREE.Color(0.95, 0.95, 0.93);
  art.sales = [[-45, -32], [-32, -26], [-26, -10], [-10, 2], [2, 80], [80, 90, N], [90, 102, N], [102, 112, N], [112, 122, N], [122, 134, N], [134, 180, H], [199, 206]]; art.quiets(focus);
}
await escalfa(renderer, scene, () => quadreGrafic.prepara(), () => quadreGrafic.pinta());
if (document.documentElement.dataset.part) { engega(); await esperaTitol(); }
else { el('estat').textContent = T.ui.clicaCisterna; await new Promise<void>((r) => addEventListener('pointerdown', () => { engega(); r(); }, { once: true })); }
el('portada').remove(); el('foscor').style.transition = 'opacity .8s'; el('foscor').classList.add('fora');
if (e.fase === 'proleg') void proleg(); if (e.fase === 'final') void baixar();

await renderer.setAnimationLoop(() => {
  rellotge.update(); const dt = Math.min(rellotge.getDelta(), 0.05); ara += dt; if (++frame === 120) confia();
  mou(dt); vetReal.posaGrisa(e.granota); recorda?.pas(dt);      // (el disfressa, que es vegi: 1485)
  const t = (...c: string[]) => (c.some((x) => tecles.has(x)) ? 1 : 0);
  let n: Entrada = { z: t('KeyW', 'ArrowUp') - t('KeyS', 'ArrowDown'), x: t('KeyD', 'ArrowRight') - t('KeyA', 'ArrowLeft'), esprint: false, camina: bloqMaj === !!t('ShiftLeft', 'ShiftRight') };
  const quieta = negre || amagada || clavada || llum.quieta || girant > 0 || e.fase === 'final' || !!escena;
  if (quieta) n = { x: 0, z: 0, esprint: false, camina: true };
  { const nou = continua.renova(n); if (lliure.activa) yaw = lliure.rumb(n); else if (nou) yaw = yawFix; }
  let y = yaw; if (prova.va && !quieta) { const d = prova.va.clone().sub(bruna.pos).setY(0); if (d.length() > 0.12) { y = Math.atan2(-d.x, -d.z); n = { x: 0, z: 1, esprint: false, camina: !prova.corre }; } }
  n.maxim = zonaAra === 'manega' ? 2.2 : zonaAra === 'hangar' ? 3.6 : 2.6;      // (a l'hangar, gran, corre de debò; a les sales, amb la càmera composta, un trot)
  bruna.quietaFixa = veus.parlant || veus.triant.length > 0;
  if (asseguda) { bruna.animaBici(dt, muntada, -0.7); s.vista6.pas(); } else bruna.pas(dt, n, y);
  mon.timestep = Math.max(dt, 1e-3); mon.step();

  let z = zona(bruna.pos); const eraLliure = lliure.activa; if (z === 'comptadors' && zonaAra === 'hangar' && bruna.pos.x > 133.2) z = 'hangar';      // (2066) el llindar té gruix
  if (z !== zonaAra) { costat = 0; continua.talla(); }
  if (gran(z) && !escena) {      // (1692) la càmera lliure, com a l'hangar de les guardes
    if (!eraLliure) lliure.entra(z === 'hangar' && bruna.pos.x < 137 ? Math.PI / 2 : bruna.rumb, frame > 3 && !saltaCam ? yaw : undefined);
    if (alaFinestra) { alaFinestra = false; lliure.pitch = 0.3; }
    zonaAra = z; arriba(z); bruna.grup.visible = lliure.pas(dt, camera, bruna.pos, []); fov = camera.fov; saltaCam = true;
  } else {
  if (eraLliure) { lliure.surt(); bruna.grup.visible = true; }
  const k: Cam = escena ? { pos: escena.pos, mira: escena.mira, q: 1, fov: 55 } : CAMERES[z as Exclude<Zona, Gran>](bruna.pos), mira = V(bruna.pos.x, bruna.pos.y + 1, bruna.pos.z).lerp(k.mira, k.q);
  const talla = (k.tall ?? z) !== tall; tall = k.tall ?? z; if (talla) costat = 0;
  if (z !== zonaAra || talla || frame < 3 || escena || saltaCam) { saltaCam = false; camera.position.copy(k.pos); cap.copy(mira); } else { camera.position.lerp(k.pos, 1 - Math.exp(-dt * 5)); cap.lerp(mira, 1 - Math.exp(-dt * 7)); }
  if (z !== zonaAra) { if (amagada && z !== 'vestidors') { amagada = false; bruna.grup.visible = true; } }
  zonaAra = z; arriba(z); camera.lookAt(cap); const f = k.fov ?? 62; if (f !== fov) { camera.fov = fov = f; camera.updateProjectionMatrix(); }
  mirada.aplica(camera, dt, V(bruna.pos.x, bruna.pos.y + 1.1, bruna.pos.z), !escena);
  if (sotrac > 0.01) { sotrac *= Math.exp(-dt * 2.4); camera.position.add(V(Math.sin(ara * 47), Math.sin(ara * 61 + 1), Math.sin(ara * 53 + 2)).multiplyScalar(sotrac * 0.035)); }
  yawFix = Math.atan2(k.pos.x - mira.x, k.pos.z - mira.z);
  }
  if (vol6 && asseguda) { vol6.pas(dt, camera); so.nau(vol6.gas, vol6.tremolor * 0.5, negre ? 0 : 0.8); if (vol6.baixada.k > 0.05 && !vol6.baixada.feta && ara > protesta) { protesta = ara + 0.55; so.to(720, 540, 0.16, 0.06); } }
  porta(dt);
  if (frame % 15 === 0) { if (z === 'cabina' || z === 'passadis' || z === 'bodega' || z === 'maquines' || z === 'manega') musica.posa('dins'); else musica.posa('kessel', z !== 'acoblament' && z !== 'vestidors' && z !== 'passadisN'); musica.supervisor(sup.t); } musica.actualitza(false);      // (1915) on no hi ha perill, la Kessel sense el tema
  // la llum: el focus la segueix; al túnel, més baix; amb els llums de la cabina apagats, gairebé res
  const p = bruna.pos, alt = z === 'manega' ? 2.2 : z === 'hangar' ? 4.8 : z === 'acoblament' ? 3.9 : z === 'passadisN' ? 2.6 : 2.9, fosc = z === 'cabina' ? llum.fosc : 0, amb = (ences: number, apagat: number) => ences + (apagat - ences) * fosc;
  focus.position.lerp(V(p.x + 1.1, p.y + alt, clamp(p.z - 0.5, 1, z === 'hangar' ? HANGAR - 1 : z === 'acoblament' ? MOLL.z1 - 1 : 5)), frame < 3 ? 1 : 1 - Math.exp(-dt * 4)); focus.target.position.set(p.x - 0.3, p.y, clamp(p.z - 0.4, 0.8, z === 'hangar' ? HANGAR : z === 'acoblament' ? MOLL.z1 : 5));
  focus.intensity = amb(alt > 4 ? 20 : z === 'manega' ? 8 : 14, 1.1); ambient.intensity = amb(z === 'hangar' ? 0.6 : 0.85, 0.08); for (const l of focusNaus) l.intensity = z === 'hangar' || vol6?.alHangar ? 170 : 0; art.forca.value = amb(z === 'manega' ? 1.25 : 1, 0.12); art.consola.value = amb(1, 1.8); art.tubs.value = amb(1, 0.12); s.proa.fora.visible = z === 'cabina' || z === 'passadis'; s.proa.viu.visible = p.x < 3; tunel.fora.visible = z === 'manega' || z === 'acoblament'; if (elsMolls) elsMolls.visible = tunel.fora.visible; s.proa.pas(art.forca.value);
  art.peus.value.copy(p); art.segueix(vol6?.alHangar ? MIG_HANGAR : p); omple.intensity = amb(14 * lliure.llum, 0); omple.color.set(e.granota ? 0xeae4d8 : 0xc9dcf0);      // (1953: amb la llum blava, la granota grisa es veia blava a l'ombra)
  omple.position.copy(camera.position);
  // (1672) als vestidors, la llum ve del llum de sostre més pròxim, i entremig n'hi ha menys
  if (FONDARIA && !fosc && z === 'vestidors') { const l = llumProper(p); focus.position.lerp(V(l.x, 3.4, 3.1), 1 - Math.exp(-dt * 6)); focus.intensity = 17 * l.k; omple.intensity = 7; ambient.intensity = 0.6; }
  el('foscor').classList.toggle('negre', negre); el('foscor').classList.toggle('fora', !negre);

  if (DESA && ara - desatT > 2) { desatT = ara; desaAra(); }
  { const fx = p.x + Math.sin(bruna.rumb) * 0.55, fz = p.z + Math.cos(bruna.rumb) * 0.55; const lluny = (x: Accio) => Math.hypot(x.on.x - fx, x.on.z - fz) - (perLlegir(x.id) ? 5 : 0); accio = accions.filter(potTocar).sort((x, w) => lluny(x) - lluny(w))[0] ?? null; }      // (1563) el que té al davant, no el que té més a prop
  el('accio').classList.toggle('banc', tall === 'banc');      // (que no tapi les plaques, 2013)
  el('accio').classList.toggle('hi', !!accio && !acabat && !veus.tapaAccio); if (accio) el('accio').innerHTML = `<kbd>E</kbd> ${T.accions[accio.nom()]}${accio.id.startsWith('cable') ? ` · ${T.ui.araHiHa} <i>${POTES_VELLA[e.cables[+accio.id.slice(5)]]}</i>` : ''}`;      // (quin hi ha ara, que la plaqueta no es llegeix: 1488; «ara hi ha», que no sembli el que hi ha d'anar: 1621)
  if (vol6?.baixada.oberta) { const n = Math.round(vol6.baixada.k * 8), t = `<kbd>W</kbd> ${T.accions.ciVolBaixa} ${'▮'.repeat(n)}${'▯'.repeat(8 - n)}`; if (el('accio').innerHTML !== t) el('accio').innerHTML = t; el('accio').classList.add('hi'); }
  if (negre || escena && !preguntant) pistaFi = 0; el('pista').classList.toggle('hi', tempsJoc() < pistaFi);      // (a la seva línia: dins del comentari de dalt, la Q no ensenyava res, 1653)
  const aigua = z === 'manega' && e.unio === 2 ? (e.bomba.rodet ? 0.4 : 0.22) : 0;      // (la mànega, a la paret del túnel)
  so.ambient(dt, { vent: 0, dins: true, bomba: z === 'maquines' ? cabal() * 1.2 : 0, radio: e.fase === 'proleg' || z === 'cabina' ? 0.4 : 0, aigua, motor: girant > 0 ? 0.5 : 0 });
  so.camina(bruna, 'metall'); so.sala(z === 'hangar' || z === 'magatzem' || z === 'acoblament' ? 'gran' : z === 'passadis' || z === 'passadisN' || z === 'manega' ? 'passadis' : 'petita');
  qualitat.pinta(negre || frame < 60);
});
