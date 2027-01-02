/**
 * La part 4, la terminal Cabal: la Vet, amb la granota del 41, busca l'Iri, precintada a la cambra de bombes de la Guarda 3. L'Iri només hi
 * sent: la Vet fa soroll (sirenes, comportes) i li pregunta, des d'un racó, com ho ha sentit. En caixes grises, per jugar-la
 * (el guió: _esbossos/lluna-grisa/guio-terminal.md). La carrega joc.ts, amb ?terminal o amb un ?inici de la terminal:
 *   cabal · serveis · escolta · torna4 (de tornada del vent) · signa · canal4 · moll3
 * Entre sala i sala se surt a fora, a Cabal (cabal/main.ts): surtFora.
 * Sense ?inici es desa sola (../desa.ts), com la cisterna. ?nou comença de zero.
 */
import * as THREE from 'three/webgpu';
import RAPIER from '@dimforge/rapier3d-compat';
import { uniform } from 'three/tsl';
import { Bruna, type Entrada } from '../../bruna';
import { creaRenderer } from '../../motor';
import { Caixes } from '../caixes';
import { Llanterna } from './llanterna';
import { posaControls } from '../pausa';
import { aProp, bassals, difusors, fondaria, fora, llumProper } from './fondaria';
import { AcabatSales } from '../presa/acabat';
import { VetReal } from '../vet-real';
import { So } from '../so';
import { MA, familia } from '../sons-accions';
import { Musica } from '../musica';
import { T, Veus, type Linia, type Tria } from '../veus';
import { esperaTitol, passaA, segueixProva } from '../part';
import { IriReal } from '../iri-real';
import { carregaPeces } from '../peces';
import { Persona, carregaDona } from '../barri/persona';
import { doblega } from '../dos-ossos';
import { placaGuarda } from '../planols';
import { placa } from '../presa/sales';
import { Recordatori, grupDe } from '../recordatori';
import { quadreTorns } from '../quadre-torns';
import { CameraLliure } from '../camera-lliure';
import { Continua } from '../continua';
import { FONS, GUARDA_Y, HANGAR, MOLLS, MOLL_IRI, TALLER, cosGuarda, numMoll, alcaMoll, cosGuarda3, feSales, foraGuarda } from './sales';
import { decidit, desaFora, desaTemps, desaTerminal, esborraHangar, esborraTerminal, llegeixTerminal, posaZona } from '../desa';
import { statsTram } from '../estadistiques';
import { Mirada } from '../mirada';
import { despres, tempsJoc } from '../temps';
import { ALaMa } from '../eines-ma';
import { feTargeta } from '../targeta-hangar';
import { escalfa } from '../escalfa';
import { Quadre, Resolucio } from '../quadre';

const Q = new URLSearchParams(location.search), el = (id: string) => document.getElementById(id)!, V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const { clamp, damp } = THREE.MathUtils;
const espera = (s: number) => new Promise<void>((r) => despres(r, s * 1000));
interface Accio { id: string; nom: () => keyof typeof T.accions; on: THREE.Vector3; abast: number; si: () => boolean; fes: () => void }
type Zona = 'taller' | 'lavabo' | 'passadis' | 'comptadors' | 'canal' | 'hangar';
type Tram = keyof typeof T.ui.tramsTerminal;
/** On la Vet pot parlar amb l'Iri sense que la vegin (guió: «la ràdio només als racons»). */
const RACONS: Zona[] = ['lavabo', 'canal'];

const { renderer, confia } = await creaRenderer(T.ui.grafica);
await RAPIER.init();
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(62, innerWidth / innerHeight, 0.1, 400); scene.background = new THREE.Color('#0b0d10');
const quadreGrafic = new Quadre(renderer, scene, camera, Q.get('vores')), qualitat = new Resolucio(renderer, quadreGrafic, [scene]);      // (1724) el detall s'adapta a la gràfica
const mon = new RAPIER.World({ x: 0, y: -9.81, z: 0 }), caixes = new Caixes(scene, mon), s = feSales(scene, caixes), veus = new Veus(), so = new So(), musica = new Musica();
cosGuarda3(mon);      // (1607, 1618) sota la Guarda 3 no s'hi pot ficar, i el que topa és el que es veu
for (const i of [0, 1, 4]) cosGuarda(mon, i);
const lliure = new CameraLliure(renderer.domElement, mon);      // (1692) a l'hangar
const engega = () => { so.engega(); if (!Q.has('sensemusica')) musica.engega(); };

// ---- La llum: com a la cisterna, un focus que la segueix i ambient ----
const ambient = new THREE.HemisphereLight(0xdfe4ea, 0x5a5148, 0.85), focus = new THREE.SpotLight(0xffe6c4, 14, 22, 1.05, 0.85, 0.5), omple = new THREE.PointLight(0xc9dcf0, 14, 18, 1.5);      // (2044) cau poc amb la distància: si no, cremava els cabells i la cara
focus.castShadow = true; focus.shadow.mapSize.set(1024, 1024); focus.shadow.bias = -0.0006; focus.shadow.normalBias = 0.02; focus.shadow.camera.near = 0.3; scene.add(ambient, focus, focus.target, omple);
// ---- L'acabat definitiu (models/terminal.py): llum freda de la Kessel; ?gris, les caixes; la tecla G canvia ----
const art = new AcabatSales(scene, caixes, 'terminal', ['taller', 'serveis', 'canal', 'hangar'], { taller: new THREE.Color(0.95, 0.96, 1), serveis: new THREE.Color(0.92, 0.95, 1), canal: new THREE.Color(0.85, 0.95, 0.95), hangar: new THREE.Color(0.92, 0.95, 1) }); const FONDARIA = !Q.has('gris'); if (FONDARIA) { art.zones = bassals(); art.zonesDif = difusors(); await art.inicia(renderer); art.nomesGris(s.roda, s.piques); }      // (1596) la roda groga és a l'acabat

if (FONDARIA) await fondaria(art.grup, mon);      // (1672) les coses del mig dels comptadors
const llanterna = FONDARIA ? new Llanterna(scene, art.malles.serveis?.malla, art.malles.serveis?.color) : null;      // (1674)

const bruna = new Bruna(mon, 'vet');
const INICIS: Record<string, [number, number, number]> = { cabal: [14, 0.05, 2.2], serveis: [30, 0.05, 4.6], escolta: [26, 0.05, 1.6], torna4: [57.8, 0.05, 4.6], signa: [54.5, 0.05, 2.6], canal4: [62, 0.05, 5], moll3: [95, 0.05, 5] };
const ORDRE = Object.keys(INICIS);
const DESA = !Q.has('inici'); if (Q.has('nou')) esborraTerminal(); if (DESA) posaZona('terminal'); const PARTIDA = DESA ? llegeixTerminal() : null;
const INICI = Q.get('inici') && INICIS[Q.get('inici')!] ? Q.get('inici')! : 'cabal', ja = (n: string) => ORDRE.indexOf(INICI) >= ORDRE.indexOf(n);
await bruna.inicia(scene, PARTIDA ? foraGuarda(fora(V(...PARTIDA.iri.pos))).add(V(0, 0.05, 0)) : V(...INICIS[INICI])); bruna.aDins = true; if (PARTIDA) bruna.rumb = PARTIDA.iri.rumb; else if (INICI === 'cabal') bruna.rumb = -2;      // (2063) de cara a l'interfon: d'esquena, no es veia i la pista semblava que parlés d'una altra paret
const vetReal = new VetReal(); vetReal.posaGrisa(true); await vetReal.inicia(bruna, { solDir: uniform(V(0.2, 0.9, 0.4).normalize()), solColor: uniform(new THREE.Color(1, 0.9, 0.75)), horitzo: uniform(new THREE.Color('#8d98a0')), zenit: uniform(new THREE.Color('#3c4248')) } as never, renderer);

// ---- L'estat ----
const e = {
  fase: (ja('canal4') ? 'moll' : ja('escolta') ? 'escolta' : ja('serveis') ? 'serveis' : 'taller') as 'taller' | 'serveis' | 'escolta' | 'revisio' | 'moll' | 'final',
  taller: ja('serveis'), radio: ja('escolta'),
  regOk: ja('signa'), sirena: ja('torna4'), aigua: ja('torna4'), registre: ja('signa'),      // (sirena i aigua: les diu l'Iri a fora)
  revisio: ja('canal4'), pinca: ja('canal4'), targeta: ja('canal4'), porta: ja('moll3'), nivells: false, moll: false, errades: 0, xerra: 0, llum: true, pila: false,      // (llum i pila: el que Cabal recorda d'una travessa a l'altra)
  trams: {} as Partial<Record<Tram, number>>, t: 0, tTram: 0,
};
if (PARTIDA) { Object.assign(e, PARTIDA.e); if (e.fase === 'final') e.fase = 'moll'; if (e.fase === 'escolta' && bruna.pos.x > 60) bruna.teletransporta(V(...INICIS.torna4)); }      // (una partida d'abans, al canal: ara la porta és tancada)
const fet = new Set<string>(PARTIDA?.fet ?? []), un = (id: string, f: () => void) => { if (!fet.has(id)) { fet.add(id); f(); } };
const L = (...ids: Linia[]) => void veus.diu(...ids), C = (...ids: Linia[]) => void veus.comenta(...ids);
let ocupada = false, negre = false, acabat = false;
/** Fins que `ocupada` s'acaba, tampoc no camina (signa, contesta al quadre, passa la grua). */
let clavada = false;
/** La targeta de l'hangar, a la mà mentre la passa pel lector. */
const targetaMa = (() => { const t = feTargeta(); t.scale.setScalar(0.56); return new ALaMa(scene, t, 0.04, -Math.PI / 2); })();
placa(scene, T.retols.hangar.nivell.replace('{n}', '40'), V(MOLLS[MOLL_IRI] + 4.42, 1.5, 11.53), 1.1, 0.72, { fons: '#20262a', tinta: '#d8e6c8' });      // (2022) el quadre del moll 4, com a la part següent
const sup = { t: -1, zona: '' as Zona | '', calma: 0 }; let ajupT = 0;
const acabaTram = (n: Tram) => { if (e.trams[n] === undefined) { statsTram('terminal', n); e.trams[n] = e.t - e.tTram; e.tTram = e.t; } };
const sabTot = () => e.sirena && e.aigua && e.registre;

// ---- Les tecles ----
// (1622) els recordatoris (recordatori.ts): si fa estona que no avança i és lluny del que diu la Q, la Vet es recorda el pla (la ràdio, només als racons)
const ON_PISTA: Partial<Record<keyof typeof T.pistes, () => THREE.Vector3>> = {
  'te-interfon': () => s.INTERFON_T, 'te-surt': () => V(23, 1, 3), 'te-lavabo': () => V(26, 1, 3), 'te-sirena': () => V(59.4, 1, 5.05), 'te-sirena0': () => V(34.5, 1.45, 0.25), 'te-canal': () => V(59.4, 1, 5.05), 'te-registre': () => s.REGISTRE,
  'te-quadre': () => V(54.5, 1.3, 0.5), 'te-quadre2': () => V(54.5, 1.3, 0.5), 'te-targeta': () => V(49.9, 1, 1.6), 'te-existencies': () => V(59.4, 1, 5.05), 'te-existencies0': () => V(59.4, 1, 5.05), 'te-moll3': () => s.LECTOR, 'te-moll4': () => s.ESCOTILLA, 'te-moll4b': () => s.ESCOTILLA,
};
const recorda = Q.has('bot') ? null : new Recordatori({
  acte: () => (e.fase === 'final' ? null : grupDe(pista())), fita: () => `${e.fase}|${pista()}|${fet.size}`, pos: () => bruna.pos, vet: () => true, versio: (id) => (id !== 'rc-tmoll-on-v' ? id : e.targeta ? (zonaAra === 'hangar' ? null : 'rc-tmoll-on3-v') : e.pinca ? 'rc-tmoll-on2-v' : id),
  objectiu: () => { const p = pista(); return p ? { text: p, on: ON_PISTA[p]?.() ?? null } : null; },
  ocupat: () => ocupada || negre || acabat || sup.t >= 0 || tempsJoc() < pistaFi || document.body.classList.contains('targeta'),
}, veus, DESA);
const tecles = new Set<string>(); let bloqMaj = false, accio: Accio | null = null, pistaFi = 0;
const potTocar = (x: Accio) => x.si() && !bruna.ajupida && !ocupada && !negre && e.fase !== 'final' && Math.hypot(x.on.x - bruna.pos.x, x.on.z - bruna.pos.z) < x.abast && Math.abs(x.on.y - bruna.pos.y - 1) < 1.6;
/** (1593) L'última cosa tocada i d'on: mentre la Vet no es mou d'allà, la ràdio («Parlar amb l'Iri») passa al davant (si no, la E tornava a girar la comporta). */
let tocada: { id: string; on: THREE.Vector3 } | null = null;
/** (2026-12-30) On va la mà, quan la cosa no és al punt de l'acció (que és on posar-se per fer-la): sense això, tocava l'aire a mig metre. És 9 cm davant de la superfície: el canell hi va i els dits hi arriben. */
const MANS: Record<string, THREE.Vector3> = {
  interfonT: V(12.4, 1.37, 0.21), la6: V(8, 1, 3.16), roda: V(20.5, 1.2, 1.38), pinca: V(49.98, 0.83, 0.86), registre: V(50.8, 0.84, 0.9), quadre: V(54.5, 1.4, 0.21),
  foraT: V(23.84, 1.05, 3.2), foraC: V(59.84, 1.05, 5.05), sirenes: V(34.5, 1.45, 0.36), lector: V(91, 1.32, 4.14), pica: s.ESCOTILLA.clone().setZ(9.63),
};
const toca = (id?: string): boolean => {      // (1390) amb la E, la Vet primer s'acosta a l'element (Bruna.acosta); les proves (amb `id`), de seguida
  const x = id ? accions.find((k) => k.id === id && potTocar(k)) : accio; if (!x) return false; const f = familia(x.nom()), fes = () => { if (!potTocar(x)) return; if (x.id === 'lector' && e.targeta) targetaMa.ensenya(0.9); so.accio(f); x.fes(); tocada = { id: x.id, on: bruna.pos.clone() }; }; veus.tocat = x.id + ':' + x.nom(); if (x.id === 'lector' && e.targeta) targetaMa.ensenya(3, true);      // (la treu abans d'arribar-hi)
 
  bruna.acosta(MANS[x.id] ?? x.on, fes, id ? 9 : Math.min(0.7, x.abast * 0.5), f); return true;      // (1882) `fes`, quan la mà hi arriba
};
for (const n of ['keydown', 'keyup', 'mousemove'] as const) window.addEventListener(n, (v) => { bloqMaj = v.getModifierState('CapsLock'); });
window.addEventListener('keydown', (v) => {
  engega(); tecles.add(v.code); if (v.repeat) return;
  if (v.code === 'KeyE' && !(veus.retoca(accio ? accio.id + ':' + accio.nom() : null) && toca()) && !veus.avanca()) toca();      /* (1563) durant un comentari, la E torna a tocar */ if (v.code === 'Enter') veus.avanca();
  const n = /^(?:Digit|Numpad)([1-9])$/.exec(v.code); if (n) veus.numero(Number(n[1]));
  if (v.code === 'Escape') pistaFi = 0;
  if (v.code === 'KeyG' && Q.has('dbg')) art.canvia();
  if (v.code === 'KeyQ') { recorda?.activitat(); const p = pista(); if (tempsJoc() < pistaFi) pistaFi = 0; else if (p) { el('pista').textContent = T.pistes[p]; pistaFi = tempsJoc() + 7000; } }
});
window.addEventListener('keyup', (v) => tecles.delete(v.code)); window.addEventListener('blur', () => tecles.clear());
renderer.domElement.addEventListener('mousedown', () => { engega(); veus.avanca(); });
window.addEventListener('resize', () => { camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); renderer.setSize(innerWidth, innerHeight); });

// ---- Una pregunta d'interfon; si es falla, el supervisor: cal sortir de la sala abans que arribi o, als comptadors, amagar-se de la llanterna (1674) ----
async function pregunta(linia: Linia, ops: Tria[], bona: Tria): Promise<boolean> { await veus.diu(linia); const r = await veus.tria(...ops); return r === bona; }
/** `avisat`: ja s'ha dit que ve (la megafonia, 1792). */
function supervisor(avisat = false): void { sup.t = 0; sup.zona = zonaAra;
  if (!llanterna) { L('te-sup'); return; }
  if (fet.has('sup')) L(...(avisat ? [] : ['te-sup'] as const), 'te-sup-v2'); else { fet.add('sup'); if (avisat) L('te-sup-v'); else L('te-sup', 'te-sup-v'); }
  el('pista').textContent = T.pistes['te-sup']; pistaFi = tempsJoc() + 8000;      // (2017: cada cop, que si no es quedava la pista vella)
}
const COS = ['Head', 'Spine1', 'L UpperArm', 'R UpperArm'];
/** Els punts de la Vet que la llanterna pot tocar: el cap, el pit i les espatlles, allà on són de debò (dreta o ajupida). */
const cosVet = () => COS.flatMap((n) => { const o = bruna.os(n); return o ? [o.getWorldPosition(new THREE.Vector3())] : []; });

/** Les dues notes de la megafonia. */
const crida = () => { so.to(520, 520, 0.3, 0.09); despres(() => so.to(390, 390, 0.45, 0.09), 320); };
const accions: Accio[] = [];
const a = (id: string, nom: Accio['nom'], on: THREE.Vector3, si: () => boolean, fes: () => void, abast = 1.4) => accions.push({ id, nom, on, abast, si, fes });

// ================= Pròleg · El taller =================
a('interfonT', () => 'teInterfon', s.INTERFON_T, () => !e.taller, () => void revisio6(), 1.4);
async function revisio6(): Promise<void> {
  ocupada = clavada = true;      // (no s'aparta de l'interfon: la grua deixa la 6 al fons del taller, i la podia agafar a sota)
  // (1783) aquí ja no pregunten res (era el mateix tràmit de Nimbus): Nimbus hi ha enviat el motiu que va dir la Vet (part 2)
  await veus.diu(DECISIO('motiu-arreglo') ? 'te-t-arreglo' : DECISIO('motiu-cap') ? 'te-t-cap' : 'te-t1', 'te-t-v');
  await veus.diu('te-t-ok'); e.taller = true; e.fase = 'serveis'; acabaTram('taller');
  // la grua s'endú la 6 al fons del taller
  grua = true; so.to(90, 70, 6, 0.12); const t0 = ara; while (ara - t0 < 6) { const k = THREE.MathUtils.smootherstep((ara - t0) / 6, 0, 1); s.la6.position.set(8 - k * 5, Math.sin(Math.PI * k) * 0.9, 4.8); s.carro.position.x = s.la6.position.x; penja(); await espera(0.03); }
  grua = false;
  posa6();
  // (2064) se n'acomiada mirant-la, i es veuen totes dues
  bruna.rumb = Math.atan2(3.5 - bruna.pos.x, 4.2 - bruna.pos.z); bruna.giraCapA(V(4, 1.8, 4.4), 4);
  cine = { pos: V(bruna.pos.x + 2.3, 1.75, bruna.pos.z + 0.35), mira: V(5, 1.35, 3.2), fov: 50 }; await espera(0.5); await veus.diu('te-p3'); cine = null; saltaCam = true; ocupada = false;
}
/** Els cables de la grua, del carro a les anelles de la 6 (només mentre la porta). */
function penja(): void { for (const c of s.cables) { c.visible = grua; c.position.set(s.carro.position.x + c.userData.dx, 4.85, 4.8); c.scale.y = Math.max(0.1, 4.85 - (s.la6.position.y + 3.5)); } }
let grua = false;
function posa6(): void { if (!e.taller) return; s.la6.position.set(3, 0, 4.8); s.carro.position.x = 3; s.cos6.posa(false); s.cos6b.solida(true); penja(); }
a('la6', () => 'te6', V(8, 1, 2.6), () => !e.taller, () => C('te-6'), 2.0);
a('roda', () => 'teRoda', s.RODA, () => true, () => { if (fet.has('roda')) C('te-roda'); else { fet.add('roda'); C('te-roda', 'te-roda2'); } }, 1.8);
/** (1773) Camí de la porta, la Vet s'atura davant de la roda: l'epíleg («I jo, com es mou») surt d'aquí, i no pot dependre de tocar-la. */
async function miraRoda(): Promise<void> {
  fet.add('roda'); ocupada = true; bruna.giraCapA(s.RODA, 3);
  cine = { pos: V(17.2, 1.9, 6.6), mira: V(20.3, 1.75, 1.2), fov: 50 }; await veus.diu('te-roda', 'te-roda2'); cine = null; saltaCam = true; ocupada = false;
}
// (1691) a la taula només hi ha la pinça: la targeta la té la dona de Lessa, que ja ha plegat, i la Vet la segueix pel barri (barri/main.ts)
a('pinca', () => 'tePinca', V(49.9, 1, 1.6), () => e.revisio && !e.pinca && !e.targeta && s.pinca.visible, () => { e.pinca = true; s.pinca.visible = false; C('te-pinca', e.nivells ? 'te-pinca-ella' : 'te-pinca-guix'); }, 1.4);

// ================= Acte 1 · La ràdio, i els racons =================
/** L'Iri, a l'altra punta de la ràdio (1658): la cambra de bombes de la Guarda 3, lluny de tot, i ella a dins. Només si encara s'han de parlar. */
const CAMBRA = V(-60, 0, 0), llumI = new THREE.SpotLight(0xffe2c0, 0, 9, 0.8, 0.8, 1.4), vermella = new THREE.PointLight(0xff4a2a, 0, 8, 1.2);
let iri: Bruna | null = null;
if (!e.radio && !Q.has('gris')) {
  const { negada: sala3, roda3 } = await carregaPeces('cambra', 'negada', ['negada', 'roda3']); sala3.position.copy(CAMBRA); roda3.position.copy(CAMBRA).add(V(1.5, 1.2, -0.5)); roda3.rotation.y = -Math.PI / 2; const pl = placaGuarda(); pl.position.copy(CAMBRA).add(V(0.2, 1.5, -1.22)); scene.add(sala3, roda3, pl);
  mon.createCollider(RAPIER.ColliderDesc.cuboid(2, 0.1, 2).setTranslation(CAMBRA.x, -0.1, CAMBRA.z));
  iri = new Bruna(mon, 'iri-real'); await iri.inicia(scene, CAMBRA.clone().add(V(0.25, 0.05, -0.35))); iri.aDins = true; iri.rumb = 0.5;
  const r = new IriReal(); r.casc = true; await r.inicia(iri, { solDir: uniform(V(0.2, 0.9, 0.4).normalize()), solColor: uniform(new THREE.Color(1, 0.9, 0.75)), horitzo: uniform(new THREE.Color('#8d98a0')), zenit: uniform(new THREE.Color('#3c4248')) } as never, renderer);
  llumI.position.copy(CAMBRA).add(V(1.3, 2.1, 1.0)); llumI.target.position.copy(CAMBRA).add(V(0.2, 1.3, -0.4)); vermella.position.copy(CAMBRA).add(V(-1.4, 2.1, 1.05)); scene.add(llumI, llumI.target, vermella);
}
/** El pla curt de qui parla, mentre dura la ràdio; null, la càmera de sempre. */
let cine: { pos: THREE.Vector3; mira: THREE.Vector3; fov: number } | null = null;
/** Diu les línies d'una en una, amb la cara de qui parla: la Vet al mirall del lavabo, l'Iri a la cambra. */
async function plans(...ids: Linia[]): Promise<void> {
  for (const id of ids) {
    const v = bruna.pos;
    if (iri) { const i = T.linies[id][0] === 'iri'; llumI.intensity = i ? 5 : 0; vermella.intensity = i ? 1.6 : 0;
      cine = i ? { pos: CAMBRA.clone().add(V(0.95, 1.5, 0.95)), mira: CAMBRA.clone().add(V(0.12, 1.42, -0.4)), fov: 46 } : { pos: V(v.x + 0.45, 1.58, v.z - 1.25), mira: V(v.x - 0.12, 1.44, v.z), fov: 42 }; }
    await veus.diu(id);
  }
}
/** Una decisió d'abans (desa.ts); per a les proves, ?decisio=. */
const DECISIO = (d: Parameters<typeof decidit>[0]): boolean => decidit(d) || Q.getAll('decisio').includes(d);
async function primeraRadio(): Promise<void> {
  ocupada = clavada = true; await veus.diu('te-lavabo'); await espera(0.4);
  bruna.teletransporta(V(26, 0.05, 1.9)); bruna.rumb = Math.PI;
  await plans('te-r1', 'te-r2', 'te-r3', 'te-r4', 'te-r5', 'te-r5b', 'te-r6', 'te-r7', 'te-r8', 'te-r9'); await espera(0.4);
  await plans('te-r10', 'te-r10b', 'te-r11', 'te-r12', 'te-r13', 'te-poble-v', 'te-poble-i', 'te-poble-v2', 'te-poble-i2', 'te-r14', 'te-r15'); cine = null; saltaCam = true; llumI.intensity = vermella.intensity = 0; ambient.intensity = 0.85; e.radio = true; e.fase = 'escolta'; ocupada = false;
}
/** Als racons: la Vet pregunta i l'Iri diu el que ha sentit des de l'última vegada (o el que li passa pel cap). */
const XERRA: Linia[][] = [['te-i-bomba'], ['te-i-fred'], ['te-i-gana']];      // (1772, 1778) el poble i l'aigua que puja ja no són aquí: es diuen sempre, al lavabo i en tornar de fora
a('radio', () => 'teRadio', bruna.pos, () => e.radio && RACONS.includes(zonaAra), () => void parla(), 0.5);
async function parla(): Promise<void> {
  ocupada = true; if (e.xerra < XERRA.length) await veus.diu(...XERRA[e.xerra++]); else await veus.diu(fet.has('dos') ? 'te-r-res2' : 'te-r-res'); ocupada = false;
}

/**
 * Per fora (cabal/main.ts): la part 4 són tres travesses del camp de dipòsits, i entremig, aquestes sales. Es desa la terminal ja al lloc on tornarà a
 * entrar, i se'n va a l'altra pàgina; amb ?inici no es desa res i es passa per l'URL. El títol del camp, només el primer cop.
 *   barri      (1691) del fons de comptadors al barri del personal, a buscar la targeta; d'allà se'n va directament a la tempesta (barri/main.ts)
 *   calma      del taller al passadís      vent   del fons de comptadors, i torna al mateix lloc      tempesta   del fons de comptadors al canal
 */
type Travessa = 'calma' | 'vent' | 'barri' | 'tempesta';
const TORNA: Record<Travessa, [number, number, number]> = { calma: INICIS.serveis, vent: INICIS.torna4, barri: INICIS.torna4, tempesta: INICIS.canal4 }, TITOL: Record<Travessa, 'cabal' | 'barri' | 'surt'> = { calma: 'surt', vent: 'cabal',      /* (1987) la targeta del camp de dipòsits, a la segona sortida: la primera és tres minuts després de «La terminal» */ barri: 'barri', tempesta: 'surt' };
async function surtFora(f: Travessa): Promise<void> {
  ocupada = true; so.cop(200, 0.8, 0.5); negre = true; await espera(1); while (!veus.totCallat) await espera(0.1); acabat = true;
  if (!DESA) { passaA(TITOL[f], segueixProva(f === 'barri' ? 'barri&part' : `cabalfora=${f}&part`)); return; }
  desaTerminal({ v: 1, e: JSON.parse(JSON.stringify(e)), fet: [...fet], iri: { pos: TORNA[f], rumb: f === 'vent' ? -Math.PI / 2 : Math.PI / 2 } });
  if (f === 'barri') { desaFora('barri', { v: 1, e: {}, fet: [] }); posaZona('barri'); passaA('barri', location.pathname); return; }
  desaFora('cabal', { v: 1, e: { fase: f, llum: e.llum }, fet: e.pila ? ['pila'] : [], ...(f === 'tempesta' ? { on: { pos: [-15.7, 0.05, -3.9], rumb: Math.PI / 2 } } : {}) }); posaZona('cabal'); passaA(TITOL[f], location.pathname);      // (la tempesta des d'aquí: només una partida d'abans del barri, amb la targeta ja agafada)
}
a('foraT', () => 'teFora', V(23.4, 1, 3.2), () => e.fase === 'serveis' && zonaAra === 'taller', () => void (fet.has('roda') ? surtFora('calma') : miraRoda()), 1.5);      // (la roda s'ha de veure abans de sortir)
a('foraC', () => 'teFora', V(59.4, 1, 5.05), () => zonaAra === 'comptadors' && (e.targeta || e.pinca || e.fase === 'escolta' && !(e.sirena && e.aigua)), () => sup.t >= 0 ? C('te-fora-sup') : void surtFora(e.targeta ? 'tempesta' : e.pinca ? 'barri' : 'vent'), 1.6);

// ================= Acte 2 · Escoltar =================
// (2026-12-24) les sirenes i les comportes es manen des de fora (cabal/main.ts): el quadre d'aquí no fa res
const deFora = () => C('te-fora2');      // (1877) no diu que s'obrin des de fora: a l'hangar les obre a mà
a('sirenes', () => 'teSirena', V(34.5, 1.45, 0.25), () => e.radio, () => { fet.add('fora-r'); C('te-fora'); }, 1.6);
s.comportes.forEach((c, i) => a('comporta' + i, () => 'teComporta', c.roda.position, () => true, () => deFora(), 0.9));
a('sortida', () => 'teComporta', s.sortida.roda.position, () => true, () => C('te-fora3'), 0.9);      // (2173)
// comptadors: el registre, l'ombra d'existències i el quadre de torns
const calma = () => { if (ara >= sup.calma) return false; C('te-calma'); return true; };      // (1895) acaba de passar el supervisor: abans no responien res
a('registre', () => 'teRegistre', s.REGISTRE, () => e.radio && sup.t < 0, () => {
  if (e.regOk) { C('te-reg'); return; }
  if (calma()) return;
  void (async () => { ocupada = clavada = true; // (1710) amb la fórmula de sempre va bé; si calla, contesta per ella l'ombra d'existències
    await veus.diu('te-reg-q'); const r = await veus.tria('te-t-callar', 'te-t-registre', 'te-t-busco'); if (r === 'te-t-callar') { await espera(1.6); await veus.diu('te-reg-n', 'te-reg-n2'); } else if (r === 'te-t-registre') await veus.diu('te-reg-ok'); ocupada = false;
    if (r === 'te-t-busco' || !r) { supervisor(); return; } e.regOk = true; e.registre = true; await veus.diu('te-reg', 'te-reg-v'); })();
}, 1.3);
a('nivells', () => 'teOmbra', s.NIVELLS, () => e.radio && !e.nivells && !e.revisio && sup.t < 0, () => { e.nivells = true; void (async () => { ocupada = true; await veus.diu(DECISIO('radio-nivells') ? 'te-o-paper' : 'te-o-paper2'); parlaElla = true; await espera(0.5); await veus.diu('te-o1', 'te-o2', 'te-o3', 'te-o4'); ocupada = parlaElla = false; })(); }, 2.3);
const ELLA = V(44.28, 0, 4.36);
/** (1972) La d'existències: el mateix cos que al barri, dreta darrere la taula, amb el cap baix i el guix que se sent. Quan l'altra li parla, la mira. */
const ella = e.revisio ? null : new Persona(await carregaDona(), { guix: true, ma: new THREE.Object3D(), llum: scene }), xocElla = mon.createCollider(RAPIER.ColliderDesc.cuboid(0.22, 0.9, 0.18).setTranslation(ELLA.x, 0.9, ELLA.z)); let parlaElla = false, guixT = 0;
if (ella) { ella.g.position.copy(ELLA); scene.add(ella.g); } else xocElla.setEnabled(false);
/** (2084) Escriu: el cos una mica endavant, la mà damunt del full i el guix entre els dits. Resseguint les ratlles, d'esquerra a dreta. */
const guix = new THREE.Mesh(new THREE.CylinderGeometry(0.0055, 0.0065, 0.062, 10), new THREE.MeshStandardNodeMaterial({ color: '#ece7da', roughness: 1 })); guix.castShadow = true; guix.visible = false; scene.add(guix);
let escriuK = 1, ratlla = 0;
function escriu(dt: number): void {
  const o = (n: string) => ella!.os(n), a = o('R_UpperArm'), b = o('R_Forearm'), c = o('R_Hand'), d = o('R_Finger2'), t = o('Spine1'); guix.visible = !!d && ella!.g.visible; if (!a || !b || !c || !d) return;
  t?.rotateZ(0.14 + 0.16 * escriuK); ella!.g.updateMatrixWorld(true); ratlla = (ratlla + dt * 0.045 * escriuK) % 0.2;
  const punta = V(s.paper.position.x + 0.1 - ratlla, s.paper.position.y + 0.012 + 0.012 * escriuK * Math.max(0, Math.sin(ara * 2.1)), s.paper.position.z - 0.02 + 0.009 * escriuK * Math.sin(ara * 13));
  doblega(a, b, c, punta.clone().add(V(-0.035, 0.085, -0.1)), V(-0.8, -0.5, -0.3), 1);
  const a2 = o('L_UpperArm'), b2 = o('L_Forearm'), c2 = o('L_Hand'); if (a2 && b2 && c2) doblega(a2, b2, c2, s.paper.position.clone().add(V(0.3, 0.07, -0.12)), V(0.8, -0.5, -0.3), 1);      // (l'altra, a la taula)
  const q = d.getWorldPosition(V(0, 0, 0)), dir = V(0.25, -1, 0.35).normalize(); guix.position.copy(q).addScaledVector(dir, 0.035); guix.quaternion.setFromUnitVectors(V(0, -1, 0), dir);
}
function pasElla(dt: number): void {
  if (!ella?.g.visible || zonaAra !== 'comptadors' && zonaAra !== 'passadis') return; const cap = parlaElla ? bruna.os('Head') : undefined; ella.fes(parlaElla ? 'parla' : 'dreta'); ella.mirada.on = cap ? cap.getWorldPosition(V(0, 0, 0)).add(V(0, 0.08, 0)) : null;
  ella.amunt = damp(ella.amunt, parlaElla ? 0 : -0.5 - 0.07 * Math.sin(ara * 0.9), 4, dt); escriuK = damp(escriuK, parlaElla ? 0 : 1, 5, dt); ella.mou(dt, 0, parlaElla ? clamp(Math.atan2(bruna.pos.x - ELLA.x, bruna.pos.z - ELLA.z), -0.9, 0.9) : 0, 4); ella.pinta(dt); escriu(dt);
  if (!parlaElla && (guixT -= dt) < 0) { guixT = Math.random() < 0.2 ? 1.1 + Math.random() * 1.2 : 0.17 + Math.random() * 0.2; so.cop(2300 + Math.random() * 900, 0.035, 0.05 * clamp(1.3 - Math.hypot(bruna.pos.x - ELLA.x, bruna.pos.z - ELLA.z) / 11, 0.1, 1)); }
}
a('quadre', () => 'teQuadre', V(54.5, 1.3, 0.5), () => e.radio && !e.revisio && sup.t < 0, () => {
  if (!sabTot()) { C(e.sirena && e.aigua ? 'te-q-no2' : 'te-q-no'); return; }
  if (calma()) return;
  void (async () => { ocupada = clavada = true;
    // (1790) si la cisterna carregava brut (part 2), Manteniment és a Nimbus i no li pregunten res; si anava a raig fluix, abans ha passat el supervisor
    const brut = DECISIO('bomba-filtre') && !DECISIO('bomba-rodet'); if (brut && !fet.has('brut')) { fet.add('brut'); await veus.diu('te-b-filtre', 'te-b-filtre-v'); }
    // (1783) el moll no l'ha dit ningú: surt de creuar els tres sons de fora. Si s'ha errat dos cops, la Vet hi torna a pensar en veu alta
    if (!e.moll) { if (e.errades >= 2) await veus.diu('te-q1-v'); await veus.diu('te-q1'); const m = await veus.tria('te-t-moll0', 'te-t-moll2', 'te-t-moll3', 'te-t-moll4', 'te-t-moll5', 'te-t-moll6');
      if (!m || m === 'te-t-moll0') { await veus.diu('te-q1-res'); ocupada = false; return; }
      if (m !== `te-t-moll${numMoll(MOLL_IRI)}`) { e.errades++; await veus.diu('te-q1-mal'); ocupada = false; supervisor(); return; } e.moll = true; }
    const ok = brut || await pregunta('te-q2', ['te-t-precinte', 'te-t-toca', 'te-t-perdo2'], 'te-t-precinte');
    ocupada = false; if (!ok) { supervisor(); return; }
    ocupada = true; await veus.diu('te-q-ok', 'te-q-ok2', 'te-q-ok3', 'te-q-ok4'); e.revisio = true; e.fase = 'revisio'; acabaTram('escolta'); bruna.allarga(MANS.quadre, 'paper'); await espera(MA); so.accio('paper'); pintaQuadre(); plega();
    crida(); await veus.diu('te-mg3', 'te-mg3-v'); ocupada = false; supervisor(true); })();      // (1792) la megafonia que busca la 41 ja és a la sala
}, 1.8);
/** (1691) Mentre la Vet signava, la dona de Lessa ha plegat: al banc ja no hi ha ningú. */
function plega(): void { s.paper.visible = guix.visible = false; if (ella) ella.g.visible = false; xocElla.setEnabled(false); }
let plaquaQuadre = s.quadre;
function pintaQuadre(): void { const p = plaquaQuadre.position.clone(); scene.remove(plaquaQuadre); scene.add(plaquaQuadre = quadreTorns(['taronja', null, null], p)); }

// ================= Acte 4 · El moll 4 (el de la Guarda 3) =================
a('lector', () => 'tePorta', s.LECTOR, () => !e.porta, () => { if (!e.targeta) { C('te-h-porta'); return; } e.porta = true; s.lector.obre(true); so.cop(700, 0.2, 0.3); so.to(70, 55, 2, 0.1); void (async () => { const y0 = s.porta.mesh.position.y; for (let k = 0; k < 1; k += 0.03 / 1.8) { s.porta.mesh.position.y = y0 + 2.7 * THREE.MathUtils.smoothstep(k, 0, 1); await espera(0.03); } s.porta.posa(false); s.porta.mesh.position.y = y0; })(); }, 1.3);
MOLLS.forEach((x, i) => { if (i !== MOLL_IRI && i !== 3) a('guarda' + i, () => 'teGuarda', V(x, 1, 13.2), () => true, () => C('te-guarda'), 2.4); });
a('pica', () => 'tePica', s.ESCOTILLA, () => e.targeta && e.fase === 'moll', () => void final(), 1.6);
async function final(): Promise<void> {
  ocupada = true; e.fase = 'final'; const xe = s.ESCOTILLA.x; cine = { pos: V(xe + 2.1, 3.0, 11.4), mira: V(xe, 2.75, 10.3), fov: 50 };      // (2174) de costat: l'escotilla i la cara de la Vet
  // tres cops, amb la mà (1513): el primer, quan hi arriba (1882); els altres dos, cadascun amb el seu gest sencer (0,9 s)
  so.cop(260, 0.15, 0.45); await espera(0.6); for (let i = 0; i < 2; i++) { bruna.allarga(MANS.pica); await espera(MA); so.cop(260, 0.15, 0.45); await espera(0.55); } await espera(1.2);
  for (let i = 0; i < 3; i++) { so.cop(230, 0.15, 0.25); await espera(0.45); } await espera(0.8);
  await veus.diu('te-f1', 'te-f2', 'te-f3', 'te-f4'); await espera(0.6); crida(); await veus.diu('te-mg6', 'te-mg6-i', 'te-mg6-v', 'te-mg6-i2'); await espera(0.6);
  void veus.diu('te-f-recollida'); so.to(60, 160, 4, 0.2); const g = s.guardes[1]; const t0 = ara; while (ara - t0 < 4) { if (g) g.position.y = GUARDA_Y + 0.6 * THREE.MathUtils.smootherstep((ara - t0) / 4, 0, 1); await espera(0.03); }
  while (veus.parlant) await espera(0.1); await veus.diu('te-f5', 'te-f6'); await espera(1.2);
  acabaTram('moll'); negre = true; await espera(1); acabat = true; mostraFi();
}

// ---- Les pistes (Q) ----
function pista(): keyof typeof T.pistes | null {
  if (sup.t >= 0) return 'te-sup';
  switch (e.fase) {
    case 'taller': return 'te-interfon';
    case 'serveis': return zonaAra === 'taller' ? 'te-surt' : 'te-lavabo';
    case 'escolta': return !(e.sirena && e.aigua) ? (e.sirena || e.aigua || fet.has('fora-r') ? 'te-sirena' : 'te-sirena0') : !e.registre ? 'te-registre' : e.moll ? 'te-quadre2' : 'te-quadre';
    case 'revisio': return e.pinca ? (e.nivells ? 'te-existencies' : 'te-existencies0') : 'te-targeta';
    case 'moll': return bruna.pos.x < 60 ? 'te-canal' : e.porta && bruna.pos.x > 90 ? (Math.abs(bruna.pos.x - s.ESCOTILLA.x) < 6.5 ? 'te-moll4b' : 'te-moll4') : 'te-moll3';      // (2049) un cop dins de l'hangar, cap a la guarda
    default: return null;
  }
}

// ---- On és, i d'on es mira ----
function zona(p: THREE.Vector3): Zona {
  if (p.x < 24) return 'taller'; if (p.x < 28) return 'lavabo'; if (p.x < 40) return 'passadis'; if (p.x < 60) return 'comptadors'; if (p.x < 91) return 'canal';
  return 'hangar';
}
const sala = (x0: number, x1: number, alt = 2.75, fons = FONS) => (p: THREE.Vector3) => ({ pos: V(clamp(p.x + 0.5, x0 + 3.2, x1 - 3.2), alt, fons - 0.35), mira: V(p.x, 1.0, 1.9), q: 0.35, fov: 64 });
const CAMERES: Record<Exclude<Zona, 'hangar'>, (p: THREE.Vector3) => { pos: THREE.Vector3; mira: THREE.Vector3; q: number; fov?: number }> = {
  taller: sala(0, 24, 4.6, TALLER), lavabo: () => ({ pos: V(27.4, 2.8, 5.6), mira: V(25.6, 0.9, 1.4), q: 0.4, fov: 66 }), passadis: sala(28, 40), comptadors: (p) => { const c = sala(40, 60, 3.1)(p), k = THREE.MathUtils.smoothstep(p.z, 3.4, 5); c.pos.x = THREE.MathUtils.lerp(c.pos.x, clamp(p.x + (p.x < 50 ? 3.4 : -3.4), 41.5, 58.5), k); c.mira.z = THREE.MathUtils.lerp(c.mira.z, p.z - 0.6, k); return c; },      // (1936: a tocar de la paret de la càmera, de costat; si no, quedava sota el quadre)
  canal: (p) => ({ pos: V(clamp(p.x + 0.5, 63, 87), 2.5, FONS - 0.3), mira: V(p.x, 0.4, 2.2), q: 0.35, fov: 66 }),
};
let saltaCam = false;
/** Els comentaris en arribar a cada lloc, i la primera ràdio (al passadís, el soroll; al lavabo, la conversa). */
function arriba(z: Zona): void {
  if (e.fase === 'serveis' && z === 'passadis') un('soroll', () => { crida(); void veus.comenta('te-mg1', 'te-mg1-v').then(() => { if (zonaAra === 'passadis' && !ocupada) C('te-soroll'); }); });      // (1792) la busquen: aquí, amb vent, a comptadors, al barri, a la tempesta i al moll
  if (e.fase === 'serveis' && z === 'lavabo' && !ocupada) un('primera', () => void primeraRadio());
  if (z === 'canal' && e.radio) un('canal', () => C('te-c1', 'te-c-raco'));
  if (z === 'comptadors' && e.sirena && e.aigua && !e.revisio && !ocupada && sup.t < 0 && veus.totCallat) un('dos', () => void (async () => { ocupada = true; await veus.diu('te-dos', 'te-i-puja', e.registre ? 'te-v-puja' : 'te-v-puja0'); if (DECISIO('bomba-rodet') && llanterna) { await veus.diu('te-b-rodet', 'te-b-rodet-v'); ocupada = false; supervisor(); } ocupada = false; })());      // (1778) l'aigua que puja, abans que la Vet tingui pressa
  if (z === 'taller' && e.taller && !ocupada && !veus.parlant && !fet.has('roda') && bruna.pos.x > 18.2) void miraRoda();
  if (z === 'comptadors' && llanterna && e.radio && !e.revisio && bruna.pos.x > 43.5 && !ocupada && sup.t < 0 && veus.totCallat) un('amaga', () => C('te-amaga'));      // (1674) abans que li faci falta
  if (z === 'hangar' && e.porta && bruna.pos.x > 94.6 && (lliure.dist > 3 || bruna.pos.x > 99)) un('hangar', () => { lliure.pitch = Math.max(lliure.pitch, -0.14); C('te-h1'); });      // (2120) arran de la porta, la càmera és a dalt de tot i no es veien
}

let supVe = false, passaT = 0;
function mou(dt: number): void {
  e.t += dt;
  // els rellotges: el de Lessa corre quan una guarda es descarrega
  s.agulles.forEach((g, i) => { g.rotation.z -= dt * (i === 3 ? 0.9 : 0.25); });
  // una ombra que passa pel fons del passadís: surt de darrere de l'envà i es perd darrere de la paret del fons (1890). Compta des que la Vet hi entra
  passaT = zonaAra === 'passadis' ? passaT + dt : 14; const tp = passaT % 24; s.passa.visible = zonaAra === 'passadis' && tp < 5.15; s.passa.position.x = 27.4 + tp * 2.6;
  // el supervisor: cal sortir de la sala o que la llanterna no la trobi; si no, la fan tornar al lavabo
  if (e.revisio && !e.pinca && !e.targeta && !ocupada && (sup.t < 0 || sup.t > 7.5)) s.pinca.visible = true;      // (l'hi deixen mentre passa el supervisor, a les fosques: abans sortia de cop damunt la taula)
  if (sup.t >= 0) {
    sup.t += dt; if (Math.floor(sup.t * 2) !== Math.floor((sup.t - dt) * 2)) so.cop(300, 0.08, clamp(sup.t / 10, 0.05, 0.3) * (sup.t > 4 ? 1.5 : 1));
    if (zonaAra !== sup.zona && sup.t > 1.5) { sup.t = -1; sup.calma = ara + 15; llanterna?.para(); C('te-sup-lluny'); }
    else if (llanterna && sup.t > 7.5 && !supVe) { supVe = true; llanterna.comenca(); }
    else if (llanterna && supVe && !llanterna.activa) { sup.t = -1; sup.calma = ara + 3; C('te-sup-passa', 'te-sup-buf'); }
    else if (llanterna ? llanterna.enxampa(dt, mon, cosVet()) : sup.t > 11) { sup.t = -1; sup.calma = ara + 15; llanterna?.para(); void (async () => { ocupada = true; negre = true; veus.talla(); const dit = veus.diu('te-sup-agafa0'); await espera(1); bruna.teletransporta(V(26, 0.05, 4.6)); await dit;  negre = false; ocupada = false; const cop1 = !fet.has('agafada'); fet.add('agafada'); if (e.revisio && !fet.has('agafada41')) { fet.add('agafada41'); C('te-sup-agafa41'); } else if (!cop1) C('te-sup-agafa3'); else if (llanterna) C('te-sup-agafa', 'te-sup-agafa2'); else C('te-sup-agafa'); })(); }
  } else supVe = false;
}
/** El final de la part 4: sense cartell (2026-12-24), es desen els temps per a la taula del final del joc i es passa sola a l'hangar. */
function mostraFi(): void {
  for (const id of ['accio', 'pista']) el(id).classList.remove('hi');
  if (DESA) { desaTemps('terminal', e.trams as Record<string, number>); esborraTerminal(); }
  esborraHangar(); posaZona('hangar'); passaA('hangar', location.pathname);
}

// ---- L'autosave ----
let desatT = 0;
function desaAra(): void {
  if (!DESA || acabat || ocupada || negre || sup.t >= 0 || e.fase === 'final' || !veus.totCallat || veus.triant.length || bruna.estat !== 'terra') return;
  const b = bruna.pos; desaTerminal({ v: 1, e: JSON.parse(JSON.stringify(e)), fet: [...fet], iri: { pos: [b.x, b.y, b.z], rumb: bruna.rumb } });
}
addEventListener('pagehide', desaAra); document.addEventListener('visibilitychange', () => { if (document.hidden) desaAra(); });

const cap = new THREE.Vector3(), mirada = new Mirada(renderer.domElement);
let ara = 0, frame = 0, zonaAra: Zona = zona(bruna.pos), yawFix = 0, yaw = 0, fov = 0; const rellotge = new THREE.Timer(), prova = { va: null as THREE.Vector3 | null, corre: true }; const continua = new Continua();
(window as any).__terminal = { lliure, mon, e, bruna, veus, toca, prova, camera, scene, s, accions, sup, zona: () => zonaAra, llanterna, pista, fi: () => acabat, ocupada: () => ocupada, grua: (v: boolean) => { grua = v; } };
el('ajuda').innerHTML = T.ui.ajudaTerminal; posaControls(() => (lliure.activa ? 'hangar' : 'terminal'));
// (2074) les comportes dels molls 3, 4 i 6 són obertes: les ha obertes ella, amb la roda de fora
for (const i of [1, MOLL_IRI, 4]) s.comportes[i].porta.position.y = 1.3; s.sortida.porta.position.y = 1.3; s.corrent.color.set('#3a5f58');
posa6(); if (e.revisio) { pintaQuadre(); plega(); } s.pinca.visible = e.revisio && !e.pinca && !e.targeta; if (e.porta) { s.porta.posa(false); s.lector.obre(true); }
// el focus que segueix la Vet, només per a ella i la gent: les portes i els mobles tenen els llums de la seva sala (als comptadors, els que no ha apagat el supervisor)
if (FONDARIA) {
  const T1 = new THREE.Color(0.95, 0.96, 1), S1 = new THREE.Color(0.92, 0.95, 1), C1_ = new THREE.Color(0.85, 0.95, 0.95);
  art.sales = [[0, 24, T1], [24, 28, S1], [28, 40, S1], [40, 60, S1], [60, 91, C1_], [91, 153, S1]];
  art.factor = (x) => (x > 40 && x < 60 ? Llanterna.claror(x) : 1); art.quiets(focus);
}
await escalfa(renderer, scene, () => quadreGrafic.prepara(), () => quadreGrafic.pinta());
engega(); await esperaTitol();      // (1619) la targeta de la part, una estona a la vista, com a les altres
el('portada').remove(); el('foscor').style.transition = 'opacity .8s'; el('foscor').classList.add('fora');
if (e.fase === 'taller' && !PARTIDA) void (async () => { ocupada = true; await espera(1.2); await veus.diu('te-p1', 'te-p2'); ocupada = false; })();

await renderer.setAnimationLoop(() => {
  rellotge.update(); const dt = Math.min(rellotge.getDelta(), 0.05); ara += dt; if (++frame === 120) confia();
  mou(dt); targetaMa.pas(dt, bruna); recorda?.pas(dt);
  const t = (...c: string[]) => (c.some((x) => tecles.has(x)) ? 1 : 0);
  let n: Entrada = { z: t('KeyW', 'ArrowUp') - t('KeyS', 'ArrowDown'), x: t('KeyD', 'ArrowRight') - t('KeyA', 'ArrowLeft'), esprint: false, camina: bloqMaj === !!t('ShiftLeft', 'ShiftRight') };
  const quieta = negre || e.fase === 'final' || !!cine || clavada && ocupada; if (!ocupada) clavada = false;      // (1888) mentre la càmera la mira de prop, no camina
  if (quieta) n = { x: 0, z: 0, esprint: false, camina: true };
  { const nou = continua.renova(n); if (lliure.activa) yaw = lliure.rumb(n); else if (nou) yaw = yawFix; }
  let y = yaw; if (prova.va && !quieta) { const d = prova.va.clone().sub(bruna.pos).setY(0); if (d.length() > 0.12) { y = Math.atan2(-d.x, -d.z); n = { x: 0, z: 1, esprint: false, camina: !prova.corre }; } }
  n.maxim = 3.6;
  // (1674) la C, mantinguda: ajupida i quieta
  bruna.ajupida = !!llanterna && tecles.has('KeyC') && !quieta && !ocupada && bruna.estat === 'terra'; if (bruna.ajupida) { n.x = n.z = 0; ajupT += dt; if (ajupT > 0.5) fet.add('ajup');
    // s'hi gira de cara: el gest s'inclina endavant i, de costat, el cap li sortia de darrere de l'objecte
    const o = aProp(bruna.pos); if (o) { const d = Math.atan2(o.x - bruna.pos.x, o.z - bruna.pos.z) - bruna.rumb; bruna.rumb += Math.atan2(Math.sin(d), Math.cos(d)) * (1 - Math.exp(-dt * 9)); } } else ajupT = 0;
  bruna.quietaFixa = veus.parlant || veus.triant.length > 0;
  pasElla(dt); bruna.pas(dt, n, y); bruna.grup.position.y += alcaMoll(bruna.pos); if (iri && cine) iri.pas(dt, { x: 0, z: 0, esprint: false, camina: true }, 0); mon.timestep = Math.max(dt, 1e-3); mon.step();

  let z = zona(bruna.pos); const eraLliure = lliure.activa; if (z === 'canal' && zonaAra === 'hangar' && bruna.pos.x > 90.1) z = 'hangar';      // (2066) el llindar té gruix: a sobre, la càmera no va i ve
  if (z !== zonaAra) continua.talla();
  if ((z === 'hangar' || z === 'taller' && !grua) && !cine) {      // (1692) la càmera lliure
    if (!eraLliure) { lliure.entra(z === 'hangar' && bruna.pos.x < 94 ? Math.PI / 2 : bruna.rumb, frame > 3 && !saltaCam ? yaw : undefined);      /* (2065) entrant-hi, de cara a les guardes */ }
    zonaAra = z; arriba(z); bruna.grup.visible = lliure.pas(dt, camera, bruna.pos, s.guardes); fov = camera.fov; saltaCam = true;
  } else {
  if (eraLliure) { lliure.surt(); bruna.grup.visible = true; }
  const k = grua ? { pos: V(14, 4.2, TALLER - 1.4), mira: V(5, 1.6, 4.2), q: 1, fov: 66 } : (z === 'hangar' ? CAMERES.canal : CAMERES[z])(bruna.pos), mira = V(bruna.pos.x, bruna.pos.y + 1, bruna.pos.z).lerp(k.mira, k.q);
  if (z !== zonaAra || frame < 3 || saltaCam) { camera.position.copy(k.pos); cap.copy(mira); saltaCam = false; } else { camera.position.lerp(k.pos, 1 - Math.exp(-dt * 5)); cap.lerp(mira, 1 - Math.exp(-dt * 7)); }
  zonaAra = z; arriba(z); camera.lookAt(cap); const f = k.fov ?? 62; if (f !== fov) { camera.fov = fov = f; camera.updateProjectionMatrix(); }
  if (cine) { camera.position.copy(cine.pos); camera.lookAt(cine.mira); if (fov !== cine.fov) { camera.fov = fov = cine.fov; camera.updateProjectionMatrix(); } }
  mirada.aplica(camera, dt, V(bruna.pos.x, bruna.pos.y + 1.1, bruna.pos.z), !cine);
  yawFix = Math.atan2(k.pos.x - mira.x, k.pos.z - mira.z);
  }
  if (frame % 15 === 0) { musica.posa('kessel', !RACONS.includes(z)); musica.supervisor(sup.t); } musica.actualitza(false);      // (1915)
  const p = bruna.pos, alt = z === 'hangar' ? 7 : z === 'taller' ? 4.5 : 2.9;
  focus.position.lerp(V(p.x + 1.1, p.y + alt, clamp(p.z - 0.5, 1, z === 'hangar' ? 14 : z === 'taller' ? 8 : 5)), frame < 3 ? 1 : 1 - Math.exp(-dt * 4)); focus.target.position.set(p.x - 0.3, p.y, clamp(p.z - 0.4, 0.8, z === 'hangar' ? 14 : z === 'taller' ? 8.4 : 5));
  focus.intensity = alt > 4 ? 22 : z === 'canal' ? 8 : 14; omple.position.copy(camera.position); omple.intensity = 14 * lliure.llum; ambient.intensity = 0.85;
  // (1672) als comptadors, la llum ve del llum de sostre més pròxim, i entremig hi ha penombra
  if (FONDARIA && z === 'comptadors') { const l = llumProper(p); focus.position.lerp(V(l.x, 3.45, 3.1), frame < 3 ? 1 : 1 - Math.exp(-dt * 6)); const q = llanterna ? Llanterna.claror(p.x) : 1; focus.intensity = 23 * l.k * q; omple.intensity = 1.6 + 3.4 * q; ambient.intensity = 0.2 + 0.3 * q; }
  // (1730, 1740) als plans curts: la cambra, fosca com a la part 5; i la cara de la Vet, sense cremar
  if (cine) { const i = llumI.intensity > 0; focus.intensity = i ? 0 : 6; omple.intensity = i ? 0.5 : 2.5; ambient.intensity = i ? 0.14 : 0.6; }
  llanterna?.pas(dt);
  art.segueix(p); art.peus.value.copy(p).y += alcaMoll(p);
  el('foscor').classList.toggle('negre', negre); el('foscor').classList.toggle('fora', !negre);

  if (DESA && ara - desatT > 2) { desatT = ara; desaAra(); }
  const fx = p.x + Math.sin(bruna.rumb) * 0.55, fz = p.z + Math.cos(bruna.rumb) * 0.55;
  if (tocada && Math.hypot(tocada.on.x - p.x, tocada.on.z - p.z) > 0.35) tocada = null;
  const enrere = (x: Accio) => (x.id === 'radio' ? 1 : 0) + (tocada && x.id === tocada.id && x.id !== 'radio' ? 2 : 0);
  accio = accions.filter(potTocar).sort((x, w) => enrere(x) - enrere(w) || Math.hypot(x.on.x - fx, x.on.z - fz) - Math.hypot(w.on.x - fx, w.on.z - fz))[0] ?? null;      // (1563) el que té al davant, no el que té més a prop
  // (1674) la C es diu a tocar dels bidons o del carro fins que l'ha provada, i sempre que ve el supervisor
  const diuC = !!llanterna && z === 'comptadors' && !bruna.ajupida && !ocupada && (sup.t >= 0 || !accio && fet.has('amaga') && !fet.has('ajup') && !e.revisio) && !!aProp(p) && llanterna.tapa(mon, p);      // (2018) només on de debò tapen: la llum ve de la porta del passadís
  el('accio').classList.toggle('hi', (!!accio || diuC) && !acabat); if (diuC) el('accio').innerHTML = `<kbd>C</kbd> ${T.accions.teAjup}`; else if (accio) el('accio').innerHTML = `<kbd>E</kbd> ${T.accions[accio.nom()]}`; if (negre || cine) pistaFi = 0; el('pista').classList.toggle('hi', tempsJoc() < pistaFi);
  so.ambient(dt, { vent: 0, dins: true, bomba: 0, radio: RACONS.includes(z) && e.radio ? 0.25 : 0, aigua: z === 'canal' ? 0.8 : 0, motor: 0 });
  so.camina(bruna, z === 'hangar' || z === 'canal' ? 'metall' : 'pedra'); so.sala(z === 'hangar' || z === 'taller' ? 'gran' : z === 'passadis' || z === 'canal' ? 'passadis' : 'petita');
  qualitat.pinta(negre || frame < 60);
});
