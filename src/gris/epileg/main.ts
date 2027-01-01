/**
 * La part 5, l'epíleg «Setze» (_esbossos/lluna-grisa/guio-hangar.md): una escena, sense res a fer, a la Cantimplora de la part 2 (cisterna/sales.ts, amb
 * l'acabat de models/cisterna.py). Totes dues entren pel túnel d'acoblament; la Kessel fa l'última broma; la Vet torna a posar el rodet; el Moll 7; la banderola
 * a la cabina (la de la plaça, banderola.ts); les cares, a la finestra; una pausa amb música.
 * Després, sense targeta ni clic, la vall (volta.ts, &tros=epileg): la barca a la teulada, el raig, els crèdits per sobre i «Fi» (1572).
 * La carrega joc.ts amb ?inici=epileg, o sola en acabar el vol (volta.ts, des del 2026-12-24 sense cartell entremig).
 */
import * as THREE from 'three/webgpu';
import RAPIER from '@dimforge/rapier3d-compat';
import { uniform } from 'three/tsl';
import { Bruna, type Entrada } from '../../bruna';
import { creaRenderer } from '../../motor';
import { Caixes } from '../caixes';
import { AcabatSales } from '../presa/acabat';
import { VetReal } from '../vet-real';
import { IriReal } from '../iri-real';
import { So } from '../so';
import { Musica } from '../musica';
import { T, Veus } from '../veus';
import { esperaTitol, partSeguent, vesA } from '../part';
import { MA } from '../sons-accions';
import { acabatPeces, feSales } from '../cisterna/sales';
import { LLOCS, davant, marc, paret } from '../cisterna/proa';
import { Banderola } from '../hangar/banderola';
import { carregaPeces } from '../peces';
import { decidit, desaTemps, ombraVista } from '../desa';
import type { Linia } from '../veus';
import { despres, tempsJoc } from '../temps';
import { escalfa } from '../escalfa';
import { Quadre, Resolucio } from '../quadre';
import { DURA, Fora } from './fora';

const Q = new URLSearchParams(location.search), el = (id: string) => document.getElementById(id)!, V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const espera = (s: number) => new Promise<void>((r) => despres(r, s * 1000));

const { renderer, confia } = await creaRenderer(T.ui.grafica);
await RAPIER.init();
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(55, innerWidth / innerHeight, 0.1, 400); scene.background = new THREE.Color('#0b0d10');
const quadreGrafic = new Quadre(renderer, scene, camera, Q.get('vores')), qualitat = new Resolucio(renderer, quadreGrafic, [scene]);      // (1724) el detall s'adapta a la gràfica
/** L'últim pla, la nau per fora: una escena a part, amb el mateix repàs de les vores que la de dins. */
const fora = new Fora(), quadreFora = new Quadre(renderer, fora.scene, fora.camera, Q.get('vores')); let aFora = false;
const mon = new RAPIER.World({ x: 0, y: -9.81, z: 0 }), caixes = new Caixes(scene, mon), s = feSales(scene, caixes), veus = new Veus(), so = new So(), musica = new Musica();
/** La música: «dins» fins a la pausa del final, i llavors «vall», amb el tema de seguida. Si encara no sonava (cal una tecla o un clic), entra amb la primera. */
let ambientM: 'dins' | 'vall' = 'dins', temaAra = false;
const posaMusica = () => { musica.posa(ambientM); if (temaAra) musica.aviat(0); };      // (el tema, ara: si no, entra al cap de 12–25 s)
const engega = () => { so.engega(); if (!Q.has('sensemusica')) { musica.engega(); posaMusica(); } };
window.addEventListener('keydown', (v) => { engega(); if (v.code === 'KeyE' || v.code === 'Enter' || v.code === 'Space') veus.avanca(); if (v.code === 'KeyG' && Q.has('dbg')) art.canvia(); });
renderer.domElement.addEventListener('mousedown', () => { engega(); veus.avanca(); });
window.addEventListener('resize', () => { camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); fora.mida(); renderer.setSize(innerWidth, innerHeight); });

const ambient = new THREE.HemisphereLight(0xdfe4ea, 0x5a5148, 0.85), focus = new THREE.SpotLight(0xffe6c4, 14, 16, 1.05, 0.85, 0.5), omple = new THREE.PointLight(0xc9dcf0, 12, 18, 1.5);
focus.castShadow = true; focus.shadow.mapSize.set(1024, 1024); focus.shadow.bias = -0.0006; focus.shadow.normalBias = 0.02; scene.add(ambient, focus, focus.target, omple);
const art = new AcabatSales(scene, caixes, 'cisterna', ['proa', 'cantimplora', 'manega', 'nimbus'], { nimbus: new THREE.Color(0.92, 0.95, 1) }); if (!Q.has('gris')) { await art.inicia(renderer); await acabatPeces(art, s); }
s.tunel.posa({ unio: 2, porta2: true, porta3: true, porta0: true, dins: 0 });      // (per on va marxar la Vet, tot obert)

// ---- Les dues: la Vet, i l'Iri, ja sense el casc ----
const atm = { solDir: uniform(V(0.2, 0.9, 0.4).normalize()), solColor: uniform(new THREE.Color(1, 0.9, 0.75)), horitzo: uniform(new THREE.Color('#8d98a0')), zenit: uniform(new THREE.Color('#3c4248')) } as never;
const vet = new Bruna(mon, 'vet'), iri = new Bruna(mon, 'iri-real');
await vet.inicia(scene, V(66, 0.05, 2.75)); await iri.inicia(scene, V(67.4, 0.05, 3.25)); vet.aDins = iri.aDins = true; vet.rumb = iri.rumb = -Math.PI / 2;
await new VetReal().inicia(vet, atm, renderer); await new IriReal().inicia(iri, atm, renderer);
// la banderola de la plaça (la de la corda i de la reixa): a la mà de l'Iri, molla, fins que la penja a la cabina, de costella a costella, per davant de dues finestres
const banderolaR = new Banderola(9), banderola = banderolaR.mesh; scene.add(banderola); banderolaR.aire.value = 0.2;
/** On és la banderola: a la mà (null), estirada d'una costella a la mà, o penjada. */
let banderolaDe: THREE.Vector3 | null = null, banderolaA: THREE.Vector3 | null = null, passaDe = 1, passaA = 1;      // (`passa*`, 0–1: el nus, de la mà al ganxo)
/** L'escena de la finestra, davant de la costella que hi ha entre les dues finestres (cisterna/proa.ts): x a la dreta de qui mira cap a fora, z cap endins (la consola n'ocupa el primer metre). */
const COSTELLA = 7.6, MARC = marc(COSTELLA), F = (x: number, y: number, z: number) => V(x, y, z).applyMatrix4(MARC), dF = (x: number, z: number) => { const v = V(x, 0, z).transformDirection(MARC); return Math.atan2(v.x, v.z); };
// (1889) la consola no deixa arribar a la paret: els ganxos, un pam més avall (la banderola encara passa per damunt dels caps), i l'últim tros, el nus hi va d'un cop de mà
const enganxa = (c: number) => paret(c, 2.25).lerp(davant(c, 1.4, 2.25), 0.14), FIN_E = enganxa(COSTELLA + 1.4), FIN_D = enganxa(COSTELLA - 1.4);
// la Grisa, a l'alçada dels ulls i de cara a l'escena
s.proa.llunaA(5); s.proa.fora.rotation.y = -0.43;
// la llum de la lluna, per la finestra: només al final, a les cares
const lluna = new THREE.SpotLight(0xcfdcff, 0, 9, 0.95, 1, 1.4); lluna.position.copy(F(0, 2.15, 0.35)); lluna.target.position.copy(F(0, 1.35, 1.8)); scene.add(lluna, lluna.target);
// el rodet: tret a la part 2 (cisterna/main.ts); la Vet l'hi torna a posar
/** La peça de la bomba que la Vet va treure a la part 2 (desa.ts): el rodet, o el filtre. */
const PECA = (decidit('bomba-filtre') || Q.getAll('decisio').includes('bomba-filtre')) && !decidit('bomba-rodet') ? 'filtre' : 'rodet';
const peca = s.peces[PECA], LLOC_PECA = s.PECES_BOMBA[PECA].clone(); let pecaK = -1;      // (1889) −1, a les mans de la Vet; de 0 a 1, cap al seu lloc
/** Quant fa d'alt, del mig a baix: el que té damunt dels palmells. */
const SOTA_PECA = PECA === 'filtre' ? 0.135 : 0.1;
/** El que la Vet es va endur de la pila dels filtres (Cabal per fora, part 4). */
const COSA = (['cullera', 'sabata', 'pissarra'] as const).find((c) => decidit(`cosa-${c}`) || Q.getAll('decisio').includes(`cosa-${c}`));

const cosa = COSA && !Q.has('gris') ? (await carregaPeces('coses', 'coses', [COSA]))[COSA] : null;
if (cosa) {
  // al tros llis de la consola, que fa pendent
  const lloc = new THREE.Matrix4().multiplyMatrices(MARC, new THREE.Matrix4().makeRotationX(0.228)).setPosition(davant(7.61, 0.7, 0.864)).multiply(new THREE.Matrix4().makeRotationY(0.35));
  cosa.applyMatrix4(lloc); (cosa.material as THREE.MeshStandardNodeMaterial).color.setScalar(0.6); scene.add(cosa);
  // l'ombra de contacte: la consola és cuita i no en rep
  const cv = document.createElement('canvas'); cv.width = cv.height = 64; const g = cv.getContext('2d')!, d = g.createRadialGradient(32, 32, 4, 32, 32, 32); d.addColorStop(0, 'rgba(0,0,0,.85)'); d.addColorStop(0.55, 'rgba(0,0,0,.6)'); d.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = d; g.fillRect(0, 0, 64, 64);
  const mida = new THREE.Box3().setFromBufferAttribute(cosa.geometry.attributes.position as THREE.BufferAttribute).getSize(V(0, 0, 0)), o = new THREE.Mesh(new THREE.PlaneGeometry(mida.x * 1.1 + 0.09, mida.z * 1.1 + 0.09).rotateX(-Math.PI / 2), new THREE.MeshBasicNodeMaterial({ map: new THREE.CanvasTexture(cv), transparent: true, depthWrite: false }));
  o.applyMatrix4(new THREE.Matrix4().makeTranslation(0, 0.0004, 0).multiply(lloc)); scene.add(o);
}

// ---- La càmera: un pla quiet que es mou a poc a poc cap a un altre ----
let pla = { pos: V(44.6, 1.6, 3.1), mira: V(62, 0.95, 3.1) }, negre = true, snap = true; const cap = new THREE.Vector3();
let deCara: Bruna | null = null;      // (2130) als plans de les cares, el focus els ve de cara i no de l'esquena, i el d'omplir és càlid: si no, la pell quedava grisa
const posa = (pos: THREE.Vector3, mira: THREE.Vector3) => { deCara = null; pla = { pos, mira }; snap = true; focus.intensity = 14; };      // (2044) cau poc amb la distància: si no, cremava els cabells i la cara
/** Sense tall: la càmera hi va a poc a poc. */
const mouCamera = (pos: THREE.Vector3, mira: THREE.Vector3) => { if (snap) { camera.position.copy(pla.pos); cap.copy(pla.mira); snap = false; } pla = { pos, mira }; };      // (surt del pla que s'acaba de posar: si no, hi saltava)
const fov = (f: number) => { camera.fov = f; camera.updateProjectionMatrix(); };
/** Camina (amb el pas de Bruna) fins a `a`; la promesa s'acaba en arribar. */
const caminant = new Map<Bruna, THREE.Vector3>();
const camina = async (b: Bruna, a: THREE.Vector3) => { caminant.set(b, a); while (caminant.has(b)) await espera(0.1); };
const gira = (b: Bruna, cap_: THREE.Vector3) => { b.rumb = Math.atan2(cap_.x - b.pos.x, cap_.z - b.pos.z); };
/** Mou una cosa de 0 a 1 en `dura` segons. */
const anima = async (dura: number, f: (k: number) => void) => { const t0 = tempsJoc(); for (let t = 0; t < dura; t = (tempsJoc() - t0) / 1000) { f(THREE.MathUtils.smoothstep(t / dura, 0, 1)); await espera(0.01); } f(1); };
/** (1889) La Vet torna la peça de la bomba al seu lloc: se la veu a les mans des del fos, s'hi inclina i la hi encaixa. */
const alPit = () => vet.pos.clone().add(V(0, 1.04, -0.3));
async function posaPeca(): Promise<void> {
  const cap = LLOC_PECA.clone().setY(LLOC_PECA.y - SOTA_PECA); vet.tiba.on.copy(LLOC_PECA);
  await anima(0.8, (k) => { vet.portant.on.copy(alPit()).lerp(cap, k); vet.tiba.w = k; vet.tiba.enrere = -k; });
  await anima(0.25, (k) => { pecaK = k; }); so.cop(240, 0.3, 0.4); await espera(0.15);
  await anima(0.7, (k) => { vet.portant.on.copy(cap).lerp(alPit(), k); vet.portant.w = 1 - k; vet.tiba.w = 1 - k; });
}
/** L'Iri enganxa una punta de la banderola: s'estira cap al ganxo amb les dues mans i hi passa el nus. */
/** (2129) Amb una punta ja penjada, porta la resta a les mans, davant del pit: a la mà que balanceja, semblava que la garlanda caigués sola. */
let portaCorda = false; const alPitIri = () => iri.pos.clone().add(V(Math.sin(iri.rumb) * 0.3, 1.2, Math.cos(iri.rumb) * 0.3));
async function enganxaA(ganxo: THREE.Vector3, passa: (k: number) => void, so_: number): Promise<void> {
  iri.giraCapA(ganxo, 5); await espera(0.35); const w0 = iri.tiba.w, de = iri.tiba.on.clone(); portaCorda = false; await anima(MA, (k) => { iri.tiba.on.copy(w0 > 0.1 ? de.clone().lerp(ganxo, k) : ganxo); iri.tiba.w = Math.max(w0, k); iri.tiba.enrere = -k; });
  await anima(0.28, passa); so.cop(so_, 0.12, 0.15); await espera(0.25); await anima(0.5, (k) => { iri.tiba.w = 1 - k; });
}

/** Les decisions de tot el joc (desa.ts), per ordre de pes: la Llavor, el que va sortir de la pila, la llibreta, el pintor, Aqua, i l'escola. Tres com a molt, i a part, la llançadora que va baixar i la dona de Lessa. */
function recull(): Linia[][] {
  const r: Linia[][] = [], d = (x: Parameters<typeof decidit>[0]) => decidit(x) || Q.getAll('decisio').includes(x);
  r.push([d('coixa') ? 'ep-d-coixa' : 'ep-d-bona']);
  if (COSA) r.push(['ep-d-cosa', 'ep-d-cosa2']);      // (2026-12-24) el que la Vet va agafar de la pila de Cabal
  if (d('llibreta')) r.push(['ep-d-llibreta', 'ep-d-llibreta2']);
  if (d('pintor-si')) r.push(['ep-d-pintor-si']); else if (d('pintor-no')) r.push(['ep-d-pintor-no']);      // (2026-12-24) el que pinta la closca de Nimbus
  if (d('aqua-aturada')) r.push(['ep-d-aqua']);
  if (d('horts')) r.push([d('planta') ? 'ep-d-horts' : 'ep-d-horts0']); else if (d('carrer')) r.push(['ep-d-carrer']);
  const tres = r.slice(0, 3); tres.push(['ep-d-desvia', 'ep-d-desvia2']);      // (1979) la llançadora que va baixar: ja no és una decisió, i es diu sempre, a part de les tres
  if (ombraVista() || Q.has('ombra')) tres.push(d('llibreta') ? ['ep-d-ombra', 'ep-d-ombra2'] : ['ep-d-ombra']);      // (1776) al barri hi passa tothom: no és una decisió, i es diu sempre, a part de les tres
  return tres;
}

/** A la cabina, a la ràdio: el pla general, i la cara d'una, vista des de la consola. */
let ompleTot = true;
const FRED = new THREE.Color(0xc9dcf0), CALID = new THREE.Color(0xffe0c6);
const taula = () => { posa(V(-34.4, 2.2, 5.5), V(-36.4, 1.25, 1.2)); fov(55); ompleTot = true; s.llumRadio.intensity = 3; };
const cara = (b: Bruna) => { const x = b === vet ? 0.55 : -0.6; posa(V(b.pos.x + x, 1.56 * b.mida, b.pos.z - 1.2), V(b.pos.x - x * 0.25, 1.45 * b.mida, b.pos.z)); fov(42); ompleTot = false; deCara = b; omple.intensity = 2.5; focus.intensity = 9; s.llumRadio.intensity = 0.5; };      // (la llumeta verda, tan a prop, li tenyia la cara)

async function escena(): Promise<void> {
  const t0 = tempsJoc(); if (Q.get('tros') === 'fora') { ambientM = 'vall'; temaAra = true; posaMusica(); negre = false; fora.posa(0); aFora = true; return; }      // (de prova: només l'últim pla)
  await espera(0.8);
  // 1 · El túnel: per on la Vet va marxar, ara n'entren dues
  negre = false; void camina(vet, V(52, 0.05, 2.75)); const vaIri = camina(iri, V(53.4, 0.05, 3.25));
  await espera(2.5); await veus.diu('ep-g1'); await vaIri; await espera(0.8);
  // 2 · La Kessel, l'última broma (a negre)
  negre = true; await espera(1.0); await veus.diu(decidit('comptador') || Q.getAll('decisio').includes('comptador') ? 'ep-k1x' : 'ep-k1');      /* (2061) amb el comptador afluixat, a Cabal en van quedar dotze per cobrar */ await espera(0.6);
  // 3 · La bomba: el rodet, al seu lloc
  vet.teletransporta(V(LLOC_PECA.x, 0.05, 1.95)); vet.rumb = Math.PI; vet.portant.w = 1; vet.portant.on.copy(alPit()); iri.teletransporta(V(PECA === 'filtre' ? -5.5 : -3.2, 0.05, 3.3)); gira(iri, LLOC_PECA);
  posa(V(-3.4, 2.3, 5.7), V(-5.4, 1.1, 1.1)); await espera(0.3); negre = false; await espera(0.8);
  await posaPeca();
  await veus.diu('ep-r1'); await espera(0.8);
  // 4 · El Moll 7, a la ràdio de la cabina
  negre = true; await espera(0.9);
  vet.teletransporta(V(LLOCS.radio.x, 0.05, 2.1)); vet.rumb = Math.PI; iri.teletransporta(V(LLOCS.radio.x + 2, 0.05, 2.55)); gira(iri, LLOCS.radio);
  taula(); await espera(0.3); negre = false; await espera(0.8);
  // (1658) amb les cares: el pla general quan parla la ràdio, i des de la consola quan parla una de les dues
  await veus.diu('ep-m1'); cara(vet); await veus.diu('ep-m2'); cara(iri); await veus.diu('ep-m3'); await espera(0.6); cara(vet); await veus.diu('ep-m4'); await espera(1.8); cara(iri); await espera(1.2); taula(); await veus.diu('ep-m5'); await espera(1.2);      // (1780) primer, que hi són totes; l'aigua, després
 
  // (gir del 2026-12-23) la bomba de la part 2, que la Confraria ha pagat d'una manera o d'una altra
  { const d = (x: Parameters<typeof decidit>[0]) => decidit(x) || Q.getAll('decisio').includes(x); if (d('bomba-filtre')) await veus.diu('ep-d-filtre'); else if (d('bomba-rodet')) await veus.diu('ep-d-rodet'); await espera(0.5); }
  await veus.diu('ep-m41'); await espera(0.8);      // (1787) sospiten, i no en trauran res
  // (gir del 2026-12-23) el que s'ha decidit pel camí: tres coses com a molt, les que pesen més
  for (const l of recull()) {
    if (cosa && l[0] === 'ep-d-cosa') { posa(F(0.3, 1.2, 1.32), F(0, 0.9, 0.69)); ompleTot = false; omple.intensity = 0.7; }      // (de prop: la cosa de la pila, damunt de la consola; el llum que va amb la càmera, tan a prop, la rentava)
    if (cosa && l[0] === 'ep-d-cosa') await veus.diu(...l);
    else for (const id of l) { const qui = T.linies[id][0]; if (qui === 'iri') cara(iri); else if (qui === 'vet') cara(vet); else taula(); await veus.diu(id); }
    await espera(0.5);
  }
  // 5 · Les dues meitats: l'Iri penja la banderola de costella a costella (per les finestres, la Grisa i el raig de la Draga)
  taula(); mouCamera(F(0, 1.6, 4.9), F(0, 1.85, 0.3));      // (la Vet passa davant i s'espera a un costat, que no es creuin)
  void camina(vet, F(-1.5, 0.05, 2.95)).then(() => vet.giraCapA(F(0, 1.8, 0), 3)); await camina(iri, davant(COSTELLA + 1.4, 1.38, 0.05));
  await enganxaA(FIN_E, (k) => { banderolaDe = FIN_E; passaDe = k; }, 500); portaCorda = true;
  await camina(iri, davant(COSTELLA - 1.4, 1.38, 0.05));
  await enganxaA(FIN_D, (k) => { banderolaA = FIN_D; passaA = k; }, 560); await espera(0.6);
  // 6 · Les cares: es giren l'una cap a l'altra, i la llum de la lluna (el pla, des de la finestra)
  const vaVet = camina(vet, F(-0.4, 0.05, 1.6)); await camina(iri, F(0.4, 0.05, 1.6)); await vaVet;
  vet.giraCap(dF(0, -1), 3); iri.giraCap(dF(0, -1), 3); await espera(1.4);
  // (1794) mirant el raig: què és, a qui fa mal i com s'atura, dit sencer, que s'entengui sense haver jugat a Vesper
  posa(F(0, 1.62, 3.9), F(0, 1.8, 0.3)); fov(50); await veus.diu('ep-x1', 'ep-x2'); await espera(0.4); await veus.diu('ep-x3'); await espera(0.6);
  lluna.intensity = 2.6; ompleTot = false; omple.intensity = 0.8;      /* (2072) a un metre de les cares, amb 11 quedaven de porcellana */
  iri.rumb = dF(-0.88, -0.47); posa(F(0, 1.6, 0.35), F(0, 1.48, 1.6)); fov(50); focus.intensity = 9; await espera(0.6);
  await veus.diu('ep-x4'); await espera(0.5); await veus.diu('ep-f1'); vet.giraCap(dF(0.88, -0.47), 2.5); await espera(0.7);
  await veus.diu('ep-f2'); await espera(0.7); await veus.diu('ep-f3'); await espera(0.5); await veus.diu('ep-f4'); await espera(0.3);
  vet.allarga(iri.pos.clone().add(V(-0.13, 1.38, 0.02).transformDirection(MARC).multiplyScalar(1.386))); await espera(1.6); vet.giraCap(dF(0.88, -0.47), 2); await espera(1.2);
  // 7 · La pausa: totes dues tornen a mirar per la finestra, la càmera recula a poc a poc i entra la música (sense ningú que parli)
  posa(F(0, 1.55, 3.0), F(0, 1.75, 0.3)); fov(55); vet.rumb = iri.rumb = dF(0, -1); lluna.intensity = 14; ompleTot = true;
  mouCamera(F(0, 1.62, 5.2), F(0, 1.8, 0.3));
  ambientM = 'vall'; temaAra = true; posaMusica(); musica.posaVolum(1.25);
  await espera(8);
  // i per fora: de les finestres a la nau sencera, amb la Grisa i el raig (fora.ts)
  fora.posa(0); aFora = true; await espera(DURA);
  // 8 · A la vall, sense targeta ni clic: el pla de la teulada, i els crèdits per sobre (volta.ts; 1572)
  negre = true; await espera(1.4); if (!Q.has('inici')) desaTemps('epileg', { epileg: (tempsJoc() - t0) / 1000 });      // (1621) a la taula del final
  partSeguent('surt'); vesA(location.pathname + '?inici=negada-vol&tros=epileg');
}

(window as any).__epileg = { fora, vet, iri, veus, camera, scene, s, banderolaR, lluna, F, posa: (p: THREE.Vector3, m: THREE.Vector3) => posa(p, m) };
await Promise.all([fora.carrega(), escalfa(renderer, scene, () => quadreGrafic.prepara(), () => quadreGrafic.pinta())]); await escalfa(renderer, fora.scene, () => quadreFora.prepara(), () => quadreFora.pinta());
engega(); await esperaTitol();      // (2026-12-24) la targeta «La Cantimplora · totes dues», una estona a la vista
el('portada').remove(); el('foscor').style.transition = 'opacity .8s';
posaMusica();
void escena();
const rellotge = new THREE.Timer(); let frame = 0;
const QUIETA: Entrada = { x: 0, z: 0, esprint: false, camina: true };
await renderer.setAnimationLoop(() => {
  rellotge.update(); const dt = Math.min(rellotge.getDelta(), 0.05); if (++frame === 120) confia();
  for (const b of [vet, iri]) {
    const a = caminant.get(b); let n = QUIETA, y = b.rumb;
    if (a) { const d = a.clone().sub(b.pos).setY(0); if (d.length() < 0.15) caminant.delete(b); else { y = Math.atan2(-d.x, -d.z); n = { x: 0, z: 1, esprint: false, camina: true }; } }
    b.quietaFixa = !a; b.pas(dt, n, y);
  }
  if (portaCorda) { iri.tiba.on.copy(alPitIri()); iri.tiba.enrere = 0; iri.tiba.w = Math.min(1, iri.tiba.w + dt * 3); }
  mon.timestep = Math.max(dt, 1e-3); mon.step();
  {
    const m = iri.os('R Hand'), ma = m ? m.getWorldPosition(new THREE.Vector3()) : iri.pos.clone().setY(1.0), r = iri.rumb, f = V(Math.sin(r), 0, Math.cos(r)), esq = V(Math.cos(r), 0, -Math.sin(r));
    // el nus que hi va: de la mà al ganxo, amb una mica de volta. La resta de la corda, a la mà, cada cop més curta com més tros n'hi ha d'estès
    const nus = (g: THREE.Vector3, k: number) => (k >= 1 ? g : ma.clone().lerp(g, k).add(V(0, 0.1 * Math.sin(Math.PI * k), 0))), cua = (c: number) => [ma.clone().addScaledVector(esq, 0.18 * c).addScaledVector(f, 0.05 * c).setY(ma.y - 0.14 * c), ma.clone().addScaledVector(esq, 0.05 * c).addScaledVector(f, 0.08 * c).setY(ma.y - 0.42 * c)];
    if (banderolaA && banderolaDe) banderolaR.posa([banderolaDe, nus(banderolaA, passaA)], 0.06 + 0.06 * (1 - passaA));
    else if (banderolaDe) { const n = nus(banderolaDe, passaDe), c = THREE.MathUtils.clamp(1 - n.distanceTo(ma) / 2, 0, 1); banderolaR.posa(c > 0.05 ? [n, ma, ...cua(c)] : [n, ma], 0.12); }
    else banderolaR.posa([ma, ...cua(1)], 0.1);      // molla, a la mà
    // la peça de la bomba, damunt dels palmells o cap al seu lloc
    if (pecaK < 1) { const q = vet.portant.sot.clone(); q.y += SOTA_PECA; peca.position.copy(q).lerp(LLOC_PECA, Math.max(0, pecaK)); peca.visible = vet.portant.w > 0; } else peca.position.copy(LLOC_PECA);
  }
  if (snap) { camera.position.copy(pla.pos); cap.copy(pla.mira); snap = false; } else { camera.position.lerp(pla.pos, 1 - Math.exp(-dt * 0.6)); cap.lerp(pla.mira, 1 - Math.exp(-dt * 0.6)); }
  camera.lookAt(cap);
  // la llum: un focus de sostre damunt de les dues, i el d'omplir a la càmera
  const m = vet.pos.clone().lerp(iri.pos, 0.5); if (deCara) { m.copy(deCara.pos); focus.position.set(m.x + (deCara === vet ? 1 : -1) * 0.8, 2.45, m.z - 1.15); } else focus.position.lerp(V(m.x + 0.8, 3.0, m.z + 0.8), 1 - Math.exp(-dt * 4)); omple.color.copy(deCara ? CALID : FRED); focus.target.position.set(m.x, 0.6, m.z);
  s.proa.pas(1); omple.position.copy(camera.position); if (ompleTot) { const d = Math.min(camera.position.distanceTo(vet.pos.clone().setY(1.5)), camera.position.distanceTo(iri.pos.clone().setY(1.5))); omple.intensity = 12 * Math.min(1, (d / 4.5) ** 1.5); }      // (2072: de prop, el llum que va amb la càmera els deixava la cara blanca)
  art.peus.value.copy(vet.pos);
  el('foscor').classList.toggle('negre', negre); el('foscor').classList.toggle('fora', !negre);
  musica.actualitza(false);
  so.ambient(dt, { vent: 0, dins: true, bomba: vet.pos.x < 0 && vet.pos.x > -10 ? 0.6 : 0, radio: vet.pos.x < -32 ? 0.4 : 0, aigua: vet.pos.x > 2 ? 0.7 : 0, motor: 0.3 }); so.camina(vet, 'metall'); so.sala('petita');
  if (aFora) { fora.pas(dt); quadreFora.vores = quadreGrafic.vores; quadreFora.pinta(); } else qualitat.pinta(negre || frame < 60);
});
