/**
 * L'Iri a la Lluna Gris, la vall (la carrega joc.ts): la prova de 10 minuts, amb caixes grises i el model de la Bruna (pla a _esbossos/lluna-grisa/pla-gris.md).
 *   ?inici=poble|casa|cuina|tornada   comença més endavant; entrada|escola|hort|presa|moll|congost, a cada zona, i final, al pla final; acte2 antena i goma (l'escola), al segon acte (INICIS); aula, a dins de l'escola buida
 *   ?inici=bici, ?bici          al costat de la bicicleta, o amb la bicicleta allà on es comenci
 *   ?bot, ?bot=perdut           la juga sola (bot.ts)
 *   ?dbg                        mesures en pantalla, [ i ] canvien l'aire, i les tecles G i H
 *   tecla Q                     una pista: uns segons en gravat, amb el que es pot tocar en vermell i un cercle on s'ha d'anar (guio.pista)
 *   tecla G (amb ?dbg)          la cuina i el carrer acabats, o les caixes grises
 *   tecla H (amb ?dbg), ?casc   l'Iri realista amb el vestit i el casc, o amb la caçadora; ?iri=vella, el model d'abans
 *   ?inici=negada, negada-barca, negada-rem, negada-boia, negada-dins   la part 3, la vall negada (negada.ts)
 *   tecla L                     a la part 3, el llum del casc
 *   ?vol, ?inici=vol            prova de vol: es pilota la Guarda 3 per les balises, amb l'estabilitzador (vol.ts)
 *   ?inici=negada-vol           la part 5, el vol de la Guarda 3 per Lessa amb «La Puntual» (volta.ts); &tros=porta o raig, més endavant
 *   ?qui=vet                    la Vet en lloc de l'Iri, per veure-la caminar pel terreny (el guió no canvia)
 *   ?webgl, ?gpu=, ?herba=      com a proves.html
 *   ?recorda=10                 els recordatoris (recordatori.ts) al cap de 10 s sense avançar, en lloc de 3,5 minuts
 *   ?nou                        esborra la partida desada i comença de zero (sense ?inici ni ?bot, el joc es desa sol: desa.ts)
 */
import * as THREE from 'three/webgpu';
import RAPIER from '@dimforge/rapier3d-compat';
import { Atmosfera } from '../atmosfera';
import { Terreny } from '../terreny';
import { Roques } from '../roques';
import { Herba } from '../herba';
import { Bruna, type Entrada, type Graons } from '../bruna';
import { Mesures } from '../mesures';
import { creaRenderer } from '../motor';
import { feAigua, feFil } from '../aigua';
import { ENTRADA, RIEROL, corredor } from './vall';
import { CAMERES, GRAONS, feLloc, zona, type Zona } from './lloc';
import { Rodeig } from './rodeig';
import { AIRE, Guio, type Accio, type Pista } from './guio';
import { CASA, NAU, POBLE, SOLC } from './mides';
import { Veus, T } from './veus';
import { esperaTitol, partSeguent, passaA, vesA } from './part';
import { So, type Terra } from './so';
import { CAMINS, alCami } from './cami';
import { Musica, type Ambient } from './musica';
import { Bot } from './bot';
import { desa, desaTemps, esborra, esborraPresa, llegeix, llegeixVol, posaZona, zonaDesada } from './desa';
import { Cuina } from './cuina';
import { Carrer } from './carrer';
import { Zones, aPresa } from './zones';
import { feEscala } from './escala';
import { Bici } from './bici';
import { Moto } from './moto';
import { Barca } from './barca';
import { Estela } from './estela';
import { aEscola, ES, GIR_ESCOLA } from './escola';
import { Quadre, Resolucio } from './quadre';
import { Cami } from './cami-joc';
import { Desguas, ESCALA_PORTA, REIXES } from './desguas';
import { Buidatge, foraDeLaPila } from './buidatge';
import { costatLlac, mascaraRiuada } from './riuada';
import { GIR_PRESA, dePresa } from './vall';
import { IriReal } from './iri-real';
import { VetReal } from './vet-real';
import { ProvaVol, type Balisa } from './vol';
import { GRIS } from './paleta';
import { INICI_VOLTA, RUTA_VOLTA, Volta } from './volta';
import { Congost, SURT_CABAL } from './congost';
import { Dibuix } from './dibuix';
import { textures } from './textures';
import { Recordatori } from './recordatori';
import { acabaDeReprendre, despres, tempsJoc } from './temps';
import { opcions } from './opcions';
import { escalfa } from './escalfa';
import { pecesLlestes } from './peces';
import { alliberaRatoli, posaControls } from './pausa';
import { Mirada } from './mirada';
import { comencaDeNou } from './partides';

const Q = new URLSearchParams(location.search), DBG = Q.has('dbg');
/** Ve de la cisterna (cisterna/main.ts): comença la part 3. Si hi ha la partida de la part 1, se'n queda el que cal (la bici); si no, de zero. */
const P3 = (() => { try { const s = sessionStorage.getItem('lluna-grisa-negada'); sessionStorage.removeItem('lluna-grisa-negada'); return !!s; } catch { return false; } })();
/** La part 5, el vol, de debò (sense ?inici): joc.ts ens hi porta si la zona desada és 'vol'. Es desa el tros (desa.ts, desaVol). */
const VOL_DESAT = !Q.get('inici') && !Q.has('bot') && !Q.has('nou') && zonaDesada() === 'vol';
const INICI = Q.get('inici') ?? (VOL_DESAT ? 'negada-vol' : Q.has('vol') ? 'vol' : P3 && !llegeix() ? 'negada' : null);
/** La prova de vol (vol.ts): es pilota la Guarda 3, i l'Iri no hi és. */
const VOLTA = INICI === 'negada-vol', VOL = INICI === 'vol' || VOLTA;
/** L'autosave: només si es juga de debò (sense proves). */
const DESA = (!Q.get('inici') || P3) && !Q.has('bot') && !VOL;
if (Q.has('nou')) esborra();
const PARTIDA = DESA ? llegeix() : null;
if (PARTIDA && (P3 || PARTIDA.fase === 'negada-inici')) { PARTIDA.fase = 'negada-inici'; delete PARTIDA.p3; PARTIDA.iri.pos = [aEscola(-0.5, 4.35, 0.5).x, aEscola(-0.5, 4.35, 0.5).y, aEscola(-0.5, 4.35, 0.5).z]; desa(PARTIDA); }      // (1651) desada ja: el senyal de sessionStorage només val un cop, i un F5 o una partida guardada al pròleg tornarien a la fugida
const el = (id: string) => document.getElementById(id)!;

/** On comença cada ?inici de les zones: x, z i cap on mira (la càmera, a l'esquena). */
const RAIG = [[6.1, 2.5], [6.6, 2.5], [6.9, 2.4], [7.2, 2.1], [7.45, 1.65], [7.6, 1.15], [7.7, 0.7]];      // l'aigua que cau del desguàs: metres enrere de la presa i alçada
const INICIS: Record<string, [x: number, z: number, yaw: number]> = { 'negada-vol': INICI_VOLTA, entrada: [10, 26, 0], escola: [33, -44, -1], hort: [-13, -31, 1.5], presa: [358, -178, 1.1], moll: [32, -146, 0.1], congost: [318, -330, 2.7], final: [NAU.x - 6, NAU.z - 1, 0], acte2: [NAU.x - 6, NAU.z - 1, 0], antena: [308.2, -212.5, 0.75], desguas: [aPresa(9, 0, 0).x, aPresa(9, 0, 0).z, 0.6], porta: [aPresa(6, 0, 6.6).x, aPresa(6, 0, 6.6).z, GIR_PRESA + Math.PI], buida: [aPresa(9, 0, 0).x, aPresa(9, 0, 0).z, 0.6], acte4: [aPresa(-20.7, 0, 3.8).x, aPresa(-20.7, 0, 3.8).z, GIR_PRESA + Math.PI], ...Object.fromEntries(['negada', 'negada-barca', 'negada-rem', 'negada-boia', 'negada-dins'].map((k) => [k, [aEscola(-0.5, 0, 0.5).x, aEscola(-0.5, 0, 0.5).z, GIR_ESCOLA + Math.PI]])), bici: [CASA.x + 2.9, CASA.z + 5.2, 0], goma: [36, -43, -1], vol: [aPresa(-8, 0, 70).x, aPresa(-8, 0, 70).z, Math.atan2(aPresa(-8, 0, 70).x - aEscola(0, 0, 0).x, aPresa(-8, 0, 70).z - aEscola(0, 0, 0).z)], aula: [aEscola(-3.1, 0, 2.2).x, aEscola(-3.1, 0, 2.2).z, -2.1] };
/** Els que són dalt de la presa: l'alçada no és la del terreny. */
const DALT: Record<string, number> = { ...Object.fromEntries(['negada', 'negada-barca', 'negada-rem', 'negada-boia', 'negada-dins'].map((k) => [k, aEscola(0, 4.25, 0).y])), antena: 23.25, desguas: 23.25, buida: 23.25, acte4: 23.25, porta: 7.0, aula: CASA.y + 0.05 };

async function main() {
  el('ajuda').innerHTML = VOL ? T.ui.ajudaVol : P3 || INICI?.startsWith('negada') || PARTIDA?.fase.startsWith('negada') ? T.ui.ajudaNegada : T.ui.ajuda;                  // (els textos, tots a text/ca.json; el timbre, només on hi ha la bici: 2015)
  // (el títol de la part, si s'hi arriba des d'una altra: joc.ts; 1526, 1535)
  // (2187, 2188) entre l'epíleg i l'últim pla, res de textos de càrrega: només «Un temps després», sobre el negre
  const FINAL = Q.get('tros') === 'epileg'; if (FINAL) { const r = document.createElement('div'); r.id = 'passaTemps'; r.textContent = T.vol.despres; document.body.append(r); requestAnimationFrame(() => r.classList.add('hi')); el('portada').classList.add('part'); for (const q of ['.titol', '#segell']) (el('portada').querySelector(q) as HTMLElement).style.visibility = 'hidden'; }
  el('estat').textContent = FINAL ? '' : T.ui.preparant;
  await RAPIER.init();
  const { renderer, backend, confia } = await creaRenderer(T.ui.grafica);
  renderer.toneMappingExposure = 1.5;
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(60, innerWidth / innerHeight, 0.1, 6000);
  if (DBG) Object.assign(window, { lluna: { renderer, scene, textures } });          // per mirar-ho des de la consola (1384)
  const fisica = new RAPIER.World({ x: 0, y: 0, z: 0 });
  const atm = new Atmosfera(scene, GRIS), fora = new THREE.Group() as unknown as THREE.Scene, cami = new Cami(), ter = new Terreny(fora, atm, fisica, 'mon-gris', cami);
  await ter.inicia();
  const roques = new Roques(fora, atm, fisica, 'mon-gris'); await roques.inicia();
  const N = Number(Q.get('herba') ?? 512), herba = N > 0 ? new Herba(atm, ter, N, 102.4 / N) : null;
  if (herba) fora.add(herba.mesh);
  const estela = new Estela(), llac = feAigua(ter, atm, undefined, estela); fora.add(llac, feFil(RIEROL, atm), feFil(ENTRADA, atm), ...[-2.5, 0, 2.5].map((x, i) => feFil(RAIG.map(([d, y]) => { const p = aPresa(x, y, -d); return { x: p.x, y: p.y, z: p.z, w: i === 1 ? 0.42 : 0.2 }; }), atm, 0.05))); scene.add(fora);          // (tot el de fora plegat: la cuina acabada l'amaga)
  (atm.solDir.value as THREE.Vector3).set(-0.78, 0.5, 0.28).normalize();          // de ponent i de darrere: la vall i la presa, il·luminades
  atm.posa(AIRE.inici);

  const zonaIni = INICI ? INICIS[INICI] : undefined;
  const surtPresa = PARTIDA?.fase === 'acte4-inici';           // acaba de sortir de la presa per la caseta (presa/main.ts)
  if (surtPresa) { const p = aPresa(-20.7, 23.3, 3.8); PARTIDA!.iri = { pos: [p.x, p.y, p.z], rumb: GIR_PRESA }; }
  const on = PARTIDA ? foraDeLaPila(new THREE.Vector3(...PARTIDA.iri.pos)).add(new THREE.Vector3(0, 0.05, 0)) : zonaIni ? new THREE.Vector3(zonaIni[0], 0, zonaIni[1]) : INICI === 'poble' ? new THREE.Vector3(POBLE.x - 8, 0, POBLE.z + 22) : INICI === 'casa' ? new THREE.Vector3(CASA.x + 1, 0, CASA.z + 6) : INICI === 'cuina' ? new THREE.Vector3(CASA.x - 0.3, 0, CASA.z + 1.6) : INICI === 'tornada' ? new THREE.Vector3(NAU.x, 0, NAU.z - 24) : new THREE.Vector3(NAU.x + 3.5, 0, NAU.z + 7);
  camera.position.set(on.x, 80, on.z); textures.posa(on);          // el que hi ha a prop, ja sencer (1384)
  while (true) {
    ter.actualitza(camera.position, on);
    if (ter.pendents === 0 && ter.trossos.size > 40 && !Number.isNaN(ter.alcada(on.x, on.z)) && !Number.isNaN(ter.alcada(NAU.x, NAU.z))) break;
    await new Promise((r) => setTimeout(r, 30));
  }
  if (!PARTIDA) on.y = INICI && INICI in DALT ? DALT[INICI] : INICI === 'cuina' ? CASA.y + 0.02 : ter.alcada(on.x, on.z) + 0.3;
  const lloc = await feLloc(scene, fisica, (x, z) => ter.alcada(x, z));
  feEscala(fora);
  const vet = Q.get('qui') === 'vet', real = Q.get('iri') !== 'vella', bruna = new Bruna(fisica, vet ? 'vet' : real ? 'iri-real' : 'iri'); await bruna.inicia(scene, on); bruna.rumb = PARTIDA ? PARTIDA.iri.rumb : Math.PI + (zonaIni?.[2] ?? 0);
  const iri = real && !vet ? new IriReal() : null; if (iri) { iri.casc = Q.has('casc'); await iri.inicia(bruna, atm, renderer); } else if (vet) await new VetReal().inicia(bruna, atm, renderer);
  if (iri?.matVestit) void lloc.posaVestit(iri.matVestit);
  roques.actualitza(bruna.pos); fisica.step();
  const cuina = new Cuina(scene, fora, atm, lloc, renderer); await cuina.inicia(bruna);
  const carrer = new Carrer(fora, atm, lloc, renderer); await carrer.inicia();
  const zones = new Zones(fora, carrer.acabat, lloc, fisica, renderer, atm); await zones.inicia((x, z) => ter.alcada(x, z), ter.material.colorNode, cami); lloc.nau.obj = zones.llavor;      // (la que s'enlaira a l'acte 4)
  const bici = new Bici(fisica, bruna); await zones.feBici(bici); fisica.step();
  if (PARTIDA) bici.aparca(foraDeLaPila(new THREE.Vector3(...PARTIDA.bici.pos)), PARTIDA.bici.rumb); else if (Q.has('bici')) bici.aparca(on.clone().add(new THREE.Vector3(1.1, 0, -0.6)), bruna.rumb); else bici.aparca(new THREE.Vector3(CASA.x + 2.75, CASA.y, CASA.z + 4.02), Math.PI / 2);
  // l'aigua que surt: per la purga de l'antena, darrere la presa, i pel dipòsit de la nau, falda avall
  zones.antena.raig = feFil([[5.62, 23.82], [6.1, 23.75], [6.6, 23.5], [7.1, 22.9], [7.6, 21.9], [8.1, 20.4], [8.6, 18.2], [9.2, 14.5], [9.7, 10]].map(([d, y]) => { const p = aPresa(37.7, y, -d); return { x: p.x, y: p.y, z: p.z, w: 0.1 }; }), atm, 0.03);
  const aNau = (l: number, k: number) => ({ x: NAU.x + l * Math.cos(SOLC.gir) + k * Math.sin(SOLC.gir), z: NAU.z - l * Math.sin(SOLC.gir) + k * Math.cos(SOLC.gir) }), terra = (l: number, k: number) => { const q = aNau(l, k); return { ...q, y: ter.alcada(q.x, q.z) }; };
  const raja = [0, 0.1, 0.22, 0.32, 0.38].map((d, i) => ({ ...aNau(0.62, 3.02 + d), y: terra(0.62, 3.1).y + [1.12, 1.08, 0.85, 0.5, 0][i] + 0.3, w: 0.05 }));
  const corre = ([[0.62, 3.15], [0.85, 4.1], [1.9, 4.9], [3.2, 4.4], [3.7, 3], [3.8, 1], [3.6, -2], [3.2, -5], [2.6, -8]] as const).map(([l, k], i) => { const q = terra(l, k); return { ...q, y: q.y + 0.42, w: [0.04, 0.12, 0.14, 0.12, 0.1, 0.08, 0.06, 0.04, 0.02][i] ?? 0.02 }; });   // un regalim, no un riu
  const fuita = new THREE.Group(); fuita.add(feFil(raja, atm, 0.03), feFil(corre, atm, 0.03)); fora.add(zones.antena.raig, fuita);
  const desguas = new Desguas(fora, fisica, atm);
  // «La Puntual», als seus cavallets, o on la vam deixar (1395)
  let mat3 = false, submergida = 0, caiguda = 0; const secaOn = new THREE.Vector3();
  // (1598) les molles: on ha passat fa poc (un punt cada 2 m). Si la jugadora prova de sortir cap a banda i banda i no es mou en 2,5 s, està
  // encallada (entre les roques de l'escullera, per exemple): torna a una molla d'uns metres enrere. Empènyer una paret cap a un sol costat no compta.
  const molles: THREE.Vector3[] = [], encalla = { t: 0, de: new THREE.Vector3(), x: 0, z: 0, n: 0 }; let riuadaAra = () => false; const barca = new Barca(fisica, bruna, ter.alcada.bind(ter), (x, z) => ter.esLlac(x, z) || (riuadaAra() && costatLlac(x, z)), () => atm.aigua.value as number); zones.feBarca(barca);      // (amb la riuada, també sobre el poble negat)
  if (PARTIDA?.barca) { barca.posa(PARTIDA.barca.estat, new THREE.Vector3(...PARTIDA.barca.pos), PARTIDA.barca.rumb); zones.racons.treuBarca(PARTIDA.barca.estat !== 'cavallets'); }
  const buidatge = new Buidatge(fora, ter.alcada.bind(ter));
  const riuada = feAigua(ter, atm, { x: 0, z: 0, mida: ter.info.aigua?.mida ?? 1536, mascara: mascaraRiuada }, estela); riuada.visible = false; fora.add(riuada);      // l'acte 4: l'aigua surt del llac
  estela.malla = feAigua(ter, atm, { x: 0, z: 0, mida: 0, mascara: mascaraRiuada }, estela, true); estela.malla.visible = false; fora.add(estela.malla); estela.posa(barca, () => atm.aigua.value as number, fora);      // l'aigua de prop de la barca, amb ones
  const dibuix = new Dibuix(renderer, scene, camera, fora, atm, ter, carrer, cuina, zones);
  const senyal = document.createElement('div'); senyal.style.cssText = 'position:fixed;left:50%;top:69%;transform:translateX(-50%);padding:4px 12px;background:#0b0d10a0;color:#cfe7ff;font:600 16px system-ui;letter-spacing:.08em;border-radius:6px;opacity:0;transition:opacity .3s;pointer-events:none;z-index:9'; document.body.append(senyal);      // la ràdio del plat (1545)
  let congost: Congost | null = null; if (VOLTA) { const c = congost = new Congost(fora, fisica); await c.carrega(); if (Q.get('congost') !== 'caixes') await c.acaba(ter.material); }      // (abans de compilar, que si no fa una estrebada quan surt cada peça)
  if (!FINAL) el('estat').textContent = T.ui.compilant;
  await cami.mesura(renderer);
  // també el que ara és amagat (els llums de la nau, la bici muntada, l'escala...): si no, es compila el primer cop que surt i fa una estrebada (1467)
  { const amagats: THREE.Object3D[] = []; scene.traverse((o) => { if (!o.visible) { amagats.push(o); o.visible = true; } });
    try { await renderer.compileAsync(scene, camera); } finally { for (const o of amagats) o.visible = false; } }
  await dibuix.prepara();
  const quadre = new Quadre(renderer, scene, camera, Q.get('vores')); await escalfa(renderer, scene, ...(['cuina', 'taller', 'fora'] as const).map((z) => () => { cuina.actualitza(z); carrer.actualitza(cuina.acabat); zones.actualitza(cuina.acabat); quadre.pinta(); }), () => quadre.prepara(), () => quadre.pinta());      // (1635) la roba de l'Iri té un material a cada lloc

  const veus = new Veus(), so = new So();
  // ---- Comença amb un clic: cal per al ratolí i per al so ----
  const ambBot = Q.has('bot');
  // la portada (1368): amb partida desada, «Continua» i «Partida nova»; un clic a qualsevol altre lloc també continua
  // (1551) si ve d'una altra part, la targeta d'aquella part, sense «Partida nova»; i de la presa, sense clic: continua sola
  // «Partida nova» pregunta abans (només hi és si ja n'hi ha una de començada); mentre pregunta, un clic a fora no fa continuar. El «No», a la dreta: un doble clic no ho confirma
  const portadaTria = (pregunta = false): void => {
    const P = T.partides, estat = el('estat'), b = (text: string, fes?: () => void, classe = '') => { const x = document.createElement('button'); x.type = 'button'; x.textContent = text; x.className = classe; if (fes) { x.addEventListener('pointerdown', (ev) => ev.stopPropagation()); x.addEventListener('click', fes); } return x; };
    el('portada').onpointerdown = pregunta ? (ev) => ev.stopPropagation() : null;
    if (!pregunta) { estat.replaceChildren(b(T.ui.continua), b(T.ui.nova, () => portadaTria(true), 'secundari')); return; }
    const p = document.createElement('p'), no = b(P.noNova, () => portadaTria()); p.textContent = P.segurPortada; estat.replaceChildren(p, b(P.siNova, comencaDeNou, 'secundari'), no); no.focus();
  };
  const PART = document.documentElement.dataset.part, sola = !!PART;      // (1619) d'una altra part, sempre sense clic (també de l'epíleg al pla final de la vall: 1572)
  if (PART) { el('estat').textContent = ''; await esperaTitol(); }
  else if (PARTIDA) {
    portadaTria();
  } else el('estat').textContent = T.ui.clica;
  const deNou = (ev: KeyboardEvent) => { if (!PARTIDA || PART || ev.repeat) return; if (ev.code === 'KeyN') portadaTria(true); else if (ev.code === 'Escape' && el('estat').querySelector('p')) portadaTria(); }; window.addEventListener('keydown', deNou);
  if (!ambBot && !Q.has('auto') && !sola) await new Promise<void>((r) => window.addEventListener('pointerdown', () => r(), { once: true }));
  const musica = new Musica(); if (!Q.has('sensemusica')) musica.engega();
  so.engega(); if (!ambBot && !Q.has('auto') && !sola) void renderer.domElement.requestPointerLock();
  if (sola) for (const n of ['pointerdown', 'keydown'] as const) window.addEventListener(n, () => { so.repren(); musica.repren(); }, { once: true });      // (sense clic, el so arrenca amb la primera tecla)
  window.removeEventListener('keydown', deNou); el('estat').textContent = '';      // (la portada marxa quan tot és a punt, just abans del bucle: 1635)
  let surt = Infinity;          // el fos d'entrada (#foscor: 0,4 s + 3 s): sense rètols damunt del negre (1381)
  const guio = new Guio(lloc, veus, so, atm, bruna, zones.antena, bici, barca, zones.escola, zones.racons, desguas, buidatge, INICI === 'aula' ? 'goma' : INICI, PARTIDA);
  if (iri) guio.vestit = (casc) => iri.posa(casc);
  guio.escena = scene; guio.mon = fisica; await guio.preparaPassada(); await guio.preparaPersecucio(); riuadaAra = () => guio.riuada; guio.dinsLlac = (x, z) => ter.esLlac(x, z); guio.estela = estela;
  { const fixa = fisica.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased()); guio.paret = (p, m, gir) => { fisica.createCollider(RAPIER.ColliderDesc.cuboid(m[0], m[1], m[2]).setTranslation(p.x, p.y, p.z).setRotation(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), gir)).setFriction(0), fixa); }; }
  guio.solid = (p, m, gir) => { fisica.createCollider(RAPIER.ColliderDesc.cuboid(m[0], m[1], m[2]).setTranslation(p.x, p.y, p.z).setRotation(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), gir)).setFriction(0.8)); };
  if (INICI === 'aula') { zones.escola.aigua = 0; zones.escola.alsHorts = 1; zones.escola.obre(); }

  guio.portaP = zones.portaP;
  if (INICI === 'final') guio.finalT = 0;
  // (1844) la moto de la guàrdia; ?moto, al costat d'on es comenci
  const moto = new Moto(fisica, bruna, (x, z) => (ter.esLlac(x, z) || (guio.riuada && costatLlac(x, z)) ? atm.aigua.value as number : -Infinity), fora); guio.posaMoto(moto);
  moto.aparta = (p) => Math.hypot(p.x - NAU.x, p.z - NAU.z) < 9;
  moto.potAnar = (p) => Math.hypot(p.x, p.z) < (p.x > 300 && p.z < -330 ? 635 : 555) && zona(p, 'fora') === 'fora' && !zones.escola.dins(p) && Math.hypot(p.x + 338, p.z + 265) > 16 && !(((q) => Math.abs(q.llarg) < 48.5 && q.llac < -5.1 && q.llac > -20 && p.y < 45)(dePresa(p.x, p.z)));      // (dins de les cases, no; ni sota el raig, ni pel darrere de la presa avall)
  await zones.feMoto(moto);
  if (Q.has('moto')) moto.aparca(on.clone().add(new THREE.Vector3(Math.cos(bruna.rumb) * 1.5, 0, -Math.sin(bruna.rumb) * 1.5)), bruna.rumb);
  // la prova de vol: la guarda surt de davant de la presa, i la ruta passa pel poble, la nau, l'aigua, la presa i el congost (cap a Cabal)
  /** (1920) Què trepitja: l'aigua si n'hi ha, la fusta de dins i dels molls, la pedra de la plaça, els graons i la presa, el camí o l'herba. */
  const trepitja = (dins: boolean): Terra => {
    const p = bruna.pos, h = ter.alcada(p.x, p.z), aigua = atm.aigua.value as number; if (guio.p3?.pas === 'dins') return 'metall'; if (dins) return 'fusta';
    if ((ter.esLlac(p.x, p.z) || (guio.riuada && costatLlac(p.x, p.z))) && p.y < aigua + 0.03 && h < aigua) return 'aigua';
    if (bruna.estat === 'graons' || Math.hypot(p.x - POBLE.x, p.z - POBLE.z) < 17) return 'pedra';
    if (p.y - h > 0.35) return p.x > 150 ? 'pedra' : 'fusta';
    return alCami(p.x, p.z) < 1.5 ? 'cami' : 'herba';
  };
  const superficie = (x: number, z: number) => { const h = ter.alcada(x, z); return ter.esLlac(x, z) || (guio.riuada && costatLlac(x, z)) ? Math.max(h, atm.aigua.value as number) : h; };
  guio.superficie = superficie; if (guio.persec) guio.persec.superficie = superficie;
  const RUTA: Balisa[] = [[aEscola(0, 0, 0), 16], [new THREE.Vector3(NAU.x, 0, NAU.z), 14], [aPresa(0, 0, 40), 6], [aPresa(0, 0, -30), 10], [new THREE.Vector3(318, 0, -330), 18], [new THREE.Vector3(372, 0, -412), 25]].map(([p, alt]) => ({ x: (p as THREE.Vector3).x, z: (p as THREE.Vector3).z, alt: alt as number }));
  const vol = VOL ? new ProvaVol(scene, fisica, superficie, (x, z) => (x > 300 && z < -330 ? 640 : 560), VOLTA ? RUTA_VOLTA : RUTA, T.vol, so, !VOLTA, corredor) : null;
  // (1637) el vol surt de Cabal, a dos quilòmetres: la vall ja és feta; ara, els trossos d'allà
  const trosVol = Q.get('tros') ?? (VOL_DESAT ? llegeixVol() || null : null);
  if (VOLTA && !trosVol) {
    on.set(SURT_CABAL.x, 0, SURT_CABAL.z); camera.position.set(on.x, 80, on.z); textures.posa(on);
    do { ter.actualitza(camera.position, on); await new Promise((r) => setTimeout(r, 30)); } while (ter.pendents || Number.isNaN(ter.alcada(on.x, on.z)));
    ter.actualitza(camera.position, on); fisica.step(); textures.pas(on, 1);      // (les textures de la vall, petites ja d'ara, i no al primer segon de vol)
  }
  if (vol) { await vol.inicia(on.clone().setY(superficie(on.x, on.z) + 12), Math.PI + (VOLTA && !trosVol ? SURT_CABAL.gir : zonaIni?.[2] ?? 0)); bruna.grup.visible = false; el('ajuda').style.display = 'none'; el('sobre').style.display = 'none'; }

  const volta = vol && VOLTA ? new Volta(scene, guio, vol, barca, lloc, veus, so, trosVol, VOL_DESAT, congost) : null;

  let accio: Accio | null = null, zonaAra: Zona = 'fora';
  const toca = (id?: string): boolean => { if (!accio || (id && accio.id !== id)) { if (!id) return false; const a = guio.accions.find((x) => x.id === id)!; if (a.zona !== zonaAra || !a.si() || Math.hypot(a.on.x - bruna.pos.x, a.on.z - bruna.pos.z) > a.abast) return false; veus.tocat = a.id + ':' + a.nom; guio.toca(a); return true; } veus.tocat = accio.id + ':' + accio.nom; guio.toca(accio); return true; };
  /** (2016) L'escotilla de la guarda s'obre uns segons, mentre la guarda parla: la E hi entra, no passa el text. */
  const urgent = () => !volta && accio?.id === 'n-entra';
  const bot = ambBot ? new Bot(bruna, guio, veus, Q.get('bot') === 'perdut', toca) : null;
  // (2026-12-24) si fa estona que no avança i és lluny d'on ha d'anar, la Vet (o l'Iri) li recorda el pla (recordatori.ts)
  const recorda = !vol && !bot ? new Recordatori({
    acte: () => guio.acte, fita: () => guio.fita, objectiu: () => guio.pista(zonaAra), pos: () => bruna.pos, vet: () => guio.vetSent, versio: (id) => guio.recordatori(id),
    ocupat: () => !!(guio.intro || guio.vista || guio.negre || guio.finalT >= 0 || guio.acabat || guio.aDins || pista || canviant || document.body.classList.contains('targeta')),
  }, veus, DESA) : null;

  // ---- Les pistes ----
  const ONS = el('on'), PISTA = 9; let pista: { p: Pista; fi: number } | null = null, canviant = false;
  /** El pas al gravat i la tornada, tapat amb un full de paper que entra i surt fos (si fos de cop, faria pampallugues). */
  const paper = async (fes: () => Promise<void>) => { const p = el('paper'); p.classList.add('hi'); await new Promise((r) => setTimeout(r, 150)); await fes(); requestAnimationFrame(() => requestAnimationFrame(() => p.classList.remove('hi'))); };
  const tancaPista = async () => {
    if (!pista || canviant) return; canviant = true; pista = null; el('pista').classList.remove('hi'); ONS.classList.remove('hi');
    await paper(() => dibuix.posa(false)); canviant = false;
  };
  const demanaPista = async () => {
    if (pista) return tancaPista(); if (guio.vista) return;
    const p = guio.pista(zonaAra); if (!p || canviant) return; canviant = true; recorda?.activitat();
    await paper(() => dibuix.posa(true));
    pista = { p, fi: tempsJoc() + PISTA * 1000 }; canviant = false;
  };
  /** Cada fotograma: el que es pot tocar ara i on cau l'objectiu a la pantalla (si no s'hi veu, una fletxa a la vora). */
  let volta1 = false; const rodeig = new Rodeig(fisica, (x, z) => guio.superficie(x, z),
    (x, z) => { const q = dePresa(x, z); return q.llarg > 34 && q.llarg < 44 && q.llac < -3.6 && q.llac > -5.2; });      // (1993) entre les màquines de l'antena i la barana s'hi passa just: la fletxa no hi porta
  /** (1998) Si l'objectiu és lluny i la nau és al mig, per quina banda es volta: per la que l'Iri ja té més a prop. De dret, la fletxa la ficava entre les toveres. */
  const voltaNau = (on: THREE.Vector3): THREE.Vector3 | null => {
    if (zonaAra !== 'fora' || !zones.llavor.visible) return null; const p = bruna.pos, dx = on.x - p.x, dz = on.z - p.z, l = Math.hypot(dx, dz), nx = NAU.x - p.x, nz = NAU.z - p.z; if (l < 15 || Math.hypot(nx, nz) > 11 || Math.hypot(on.x - NAU.x, on.z - NAU.z) < 10) return null;
    const lluny = (nx * dx + nz * dz) / l, costat = (nx * dz - nz * dx) / l; if (lluny < 0.5 || Math.abs(costat) > 4) return null;
    const s = costat > 0 ? -1 : 1; return new THREE.Vector3(NAU.x + s * dz / l * 6.5, p.y, NAU.z - s * dx / l * 6.5);
  };
  /** (2078) Si per anar-hi es tira recte endavant (dins de 20° d'on mira la càmera), no es volta res: la marca va on és la cosa. */
  const davant = (v: THREE.Vector3): boolean => { const f = camera.getWorldDirection(new THREE.Vector3()).setY(0).normalize(), d = v.clone().sub(bruna.pos).setY(0); return d.lengthSq() > 0.01 && f.dot(d.normalize()) > 0.94; };
  const pintaPista = () => {
    if (!pista) return; if (guio.finalT >= 0 || guio.negre || guio.aDins || guio.vista || tempsJoc() > pista.fi) { void tancaPista(); return; }      // (1932: tampoc a mig pla d'escena)
    pista.p = guio.pista(zonaAra) ?? pista.p; const { text, on, tub, m: falten } = pista.p;
    dibuix.pistaTub.value = tub ? 1 : 0; dibuix.marca(guio.accions.filter((a) => a.zona === zonaAra && a.si()).map((a) => a.caixa), bruna.pos);
    const t = el('pista'); if (t.dataset.s !== text) { t.dataset.s = text; t.textContent = T.pistes[text]; } t.classList.add('hi');
    ONS.classList.toggle('hi', !!on); if (!on) return;
    camera.updateMatrixWorld(); const q = on.clone().applyMatrix4(camera.matrixWorldInverse), darrere = q.z > -0.1, W = innerWidth, H = innerHeight, k = H / 2 / Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) / Math.max(0.1, Math.abs(q.z));
    let x = q.x * k, y = -q.y * k;
    // (1543) si hi ha alguna cosa entre la càmera i el punt (la nau mateix), no es dibuixa a través: una fletxa a la vora, cap a la banda per on es volta
    const dCam = camera.position.distanceTo(on), cop = !darrere && dCam > 2.5 && on.distanceTo(bruna.pos) < 15 ? fisica.castRay(new RAPIER.Ray(camera.position, on.clone().sub(camera.position).divideScalar(dCam)), dCam - 1.5, true, RAPIER.QueryFilterFlags.EXCLUDE_KINEMATIC) : null,
      // (1922) el costat, el del camí a peu; i si l'Iri hi pot anar de dret, el punt es marca on és
      via0 = cop && cop.timeOfImpact > 0.3 || volta1 && on.distanceTo(bruna.pos) < 15 ? rodeig.mira(bruna.pos, on, tempsJoc()) : voltaNau(on), seva = accio && Math.hypot(accio.on.x - on.x, accio.on.z - on.z) < 1.2, via = seva ? null : via0 && davant(via0) ? null : via0, tapat = !!via; volta1 = !!via0;      // (un cop li diu de fer la volta, fins que hi pot anar de dret)
    if (via) { const dreta = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 0); x = (Math.sign(via.clone().sub(bruna.pos).dot(dreta)) || 1) * (W / 2 - 70); y = THREE.MathUtils.clamp(y, -H / 4, H / 4); }
    // (1590, 2095) just darrere l'Iri (a la pantalla, el cercle li cauria al damunt i semblaria que la marca a ella): el cercle va al seu costat, a l'altura de la cosa
    let tapaIri = false;
    if (!tapat && !darrere && dCam > camera.position.distanceTo(bruna.pos) + 0.5) {
      const pant = (v: THREE.Vector3) => { const r = v.clone().applyMatrix4(camera.matrixWorldInverse), kk = H / 2 / Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) / Math.max(0.1, Math.abs(r.z)); return { x: r.x * kk, y: -r.y * kk }; };
      const peus = pant(bruna.pos), cap = pant(bruna.pos.clone().setY(bruna.pos.y + 1.75)), ample = Math.max(45, Math.abs(peus.y - cap.y) * 0.3);
      if (Math.abs(x - cap.x) < ample && y > cap.y - 5 && y < peus.y) { tapaIri = true; x = cap.x + (x < cap.x ? -1 : 1) * (ample + 32); }
    }
    const fora = tapat || darrere || Math.abs(x) > W / 2 - 60 || Math.abs(y) > H / 2 - 60;
    if (fora && !tapat) { if (darrere) y = Math.max(y, H * 0.1); const s = Math.min((W / 2 - 70) / Math.max(1, Math.abs(x)), (H / 2 - 110) / Math.max(1, Math.abs(y))); x *= s; y *= s; }
    // (1556) mai a sobre del requadre de la pista: si hi cau, just a sota (la fletxa apunta on apuntava)
    const angle = Math.atan2(y, x); { const r = t.getBoundingClientRect(), sx = W / 2 + x, sy = H / 2 + y; if (r.width && sx > r.left - 50 && sx < r.right + 50 && sy < r.bottom + 50 && sy > r.top - 50) y = r.bottom + 52 - H / 2;
      // (2039) ni a sota dels subtítols: just a sobre, que s'hi llegeixin els metres
      const s = el('peu').getBoundingClientRect(); if (fora && s.width && el('peu').classList.contains('hi') && sx > s.left - 60 && sx < s.right + 60 && sy > s.top - 76) y = s.top - 76 - H / 2; }
    ONS.classList.toggle('fora', fora); ONS.style.transform = `translate(${W / 2 + x}px, ${H / 2 + y}px)`; (ONS.querySelector('.fletxa') as SVGElement).style.transform = `rotate(${angle}rad)`;
    const m = on.distanceTo(bruna.pos); ONS.querySelector('span')!.textContent = tapat ? T.ui.altraBanda : tapaIri && m <= 4 ? T.ui.aqui : (falten ?? m) > 12 ? `${Math.round((falten ?? m) / 5) * 5} m` : '';
  };

  el('ajuda').innerHTML = guio.p3 ? T.ui.ajudaNegada : T.ui.ajuda;                                 // (a la part 3 no hi ha timbre, i cal la L: 1666)
  posaControls(() => vol ? 'vol' : barca.muntada ? 'barca' : bici.muntada ? 'bici' : moto.muntada ? 'moto' : guio.p3 ? 'negada' : 'vall');
  const tecles = new Set<string>(); let bloqMaj = false;
  for (const n of ['keydown', 'keyup', 'mousemove'] as const) window.addEventListener(n, (e) => { bloqMaj = e.getModifierState('CapsLock'); });
  window.addEventListener('keydown', (e) => {
    tecles.add(e.code); guio.activitat(); if (e.repeat) return;
    const n = /^(?:Digit|Numpad)([1-9])$/.exec(e.code); if (n) veus.numero(Number(n[1]));
    // E: si hi ha res a tocar, ho toca; si no, passa la línia
    if (e.code === 'KeyE' && urgent()) { toca(); return; }
    if (e.code === 'KeyE' && !((volta ? veus.comentant_ : veus.retoca(accio ? accio.id + ':' + accio.nom : null)) && (volta ? volta.toca() : toca())) && !veus.avanca()) { if (volta) volta.toca(); else if (!veus.triant.length || veus.triant[0] === 'nose') toca(); }      // (triant, la E no fa res: el rètol no hi és)      // (1563) durant un comentari del que s'acaba de tocar, la E torna a tocar (girar la manovella)      // si algú parla, la E passa el text i prou; si no, toca el que hi ha a prop (1373)
    if (e.code === 'Space' && bici.muntada) so.timbre(); if (e.code === 'Space' && moto.salta()) so.to(110, 260, 0.25, 0.2);
    if (e.code === 'KeyQ') { if (volta) volta.demanaPista(); else void demanaPista(); }
    if (e.code === 'KeyL') guio.p3?.tecla();                                     // la part 3: el llum del casc
    if (e.code === 'Escape' && pista) void tancaPista();                          // Esc surt de la pista
    if (DBG && e.code === 'KeyG') cuina.acabat = !cuina.acabat;                        // compara l'acabat amb les caixes grises
    if (DBG && e.code === 'KeyH' && iri) iri.posa(!iri.casc);                           // l'Iri realista: la caçadora, o el vestit amb casc
    if (e.code === 'Enter') veus.avanca();
    if (volta && (e.code === 'KeyE' || e.code === 'Space' || e.code === 'Enter')) volta.credits.rapid = true;      // els crèdits, més de pressa
  });
  window.addEventListener('keyup', (e) => { tecles.delete(e.code); if (volta && (e.code === 'KeyE' || e.code === 'Space' || e.code === 'Enter')) volta.credits.rapid = false; });
  // amb el ratolí capturat, l'Esc no arriba com a tecla: només allibera el ratolí, i això també tanca la pista
  document.addEventListener('pointerlockchange', () => { if (!document.pointerLockElement && pista) void tancaPista(); });
  window.addEventListener('blur', () => tecles.clear());
  let ratoliT = 0, yaw = PARTIDA ? PARTIDA.iri.rumb - Math.PI : VOLTA && !trosVol ? SURT_CABAL.gir : zonaIni?.[2] ?? 0.15, pitch = -0.14, dist = 5;
  renderer.domElement.addEventListener('mousedown', () => { if (document.pointerLockElement) veus.avanca(); else if (!guio.acabat) void renderer.domElement.requestPointerLock()?.catch?.(() => {}); });
  window.addEventListener('mousemove', (e) => {
    if (document.pointerLockElement !== renderer.domElement) return;
    if (Math.abs(e.movementX) + Math.abs(e.movementY) > 2) guio.activitat();      // (1798) mirar al voltant també és fer alguna cosa
    ratoliT = tempsJoc(); yaw -= e.movementX * 0.0025 * opcions.ratoli; pitch = THREE.MathUtils.clamp(pitch - e.movementY * 0.0022 * opcions.ratoli, -1.2, 0.9);
  });
  window.addEventListener('wheel', (e) => { dist = THREE.MathUtils.clamp(dist + e.deltaY * 0.004, 2.5, 9); });
  window.addEventListener('resize', () => { camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); renderer.setSize(innerWidth, innerHeight); });

  const resolucio = new Resolucio(renderer, quadre, [scene]); resolucio.fixa ||= Q.has('resfixa');
  const mesures = new Mesures(), mirada = new Mirada(renderer.domElement), rellotge = new THREE.Timer(), mira = bruna.pos.clone().setY(bruna.pos.y + 1.45);
  const tall = { pos: new THREE.Vector3(), mira: new THREE.Vector3() };
  /** En acabar l'obertura, d'on ve la càmera: va del pla de prop a la del joc sense tallar. */
  let recula: { t: number; pos: THREE.Vector3; a: THREE.Vector3; fov: number } | null = null;
  let frame = 0, yawDe = 0, yawTecles = yaw, yawFix = 0, fi = false, pitchCam = pitch, distCam = dist;
  // l'autosave: cada 2 s, i en sortir de la pàgina (F5, tancar la pestanya)
  // (1542) mai una posició dins l'aigua: l'Iri, on era seca; i la bici, si s'ha quedat al llac, al seu costat (però si l'ha tapada la riuada, es queda on era: 1909, 1910)
  const aLAigua = (p: THREE.Vector3, marge: number) => (ter.esLlac(p.x, p.z) || (guio.riuada && costatLlac(p.x, p.z))) && ter.alcada(p.x, p.z) < (atm.aigua.value as number) - marge;
  let desatT = 0; const desaAra = () => {
    if (!DESA || fi) return; const f = guio.foto(); if (!f) return;
    if (aLAigua(bruna.pos, 0.3) && secaOn.lengthSq() > 0) f.iri.pos = [secaOn.x, secaOn.y, secaOn.z];
    if (!guio.riuada && aLAigua(bici.pos, 0.05)) { const [x, y, z] = f.iri.pos; f.bici.pos = [x + 1.1, y, z - 0.6]; }
    desa(f);
  };
  addEventListener('pagehide', desaAra); document.addEventListener('visibilitychange', () => { if (document.hidden) desaAra(); });
  (window as any).__gris = { estela, musica, renderer, scene, camera, atm, ter, cami, quadre, resolucio, bruna, guio, veus, bici, barca, moto, lloc, cuina, carrer, zones, dibuix, iri, mesures, bot, toca, vol, volta, vista: (y: number, p: number, d: number) => { yaw = y; pitch = p; dist = d; } };
  // (amb l'objectiu llarg del final no hi ha res a prop: el pla proper s'allunya, i així la presa no parpelleja)
  /** (1544) El raig de la càmera: la física, i a dalt de la presa també les malles de l'antena (el plat, els corns i la torre no tenen cos). */
  const PORTALS = [ES.porta, lloc.casa.portaCasa.mesh.position.clone().add(new THREE.Vector3(0.55, 0, 0))], ANTENA = aPresa(40, 24, -3.5), rc = new THREE.Raycaster();
  const CAM_G = 3.2;
  const opac = (c: RAPIER.Collider) => !REIXES.has(c.handle);
  const rajCam = (o: THREE.Vector3, d: THREE.Vector3, max: number): number | null => {
    const h = fisica.castRay(new RAPIER.Ray(o, d), max, true, RAPIER.QueryFilterFlags.EXCLUDE_KINEMATIC, undefined, undefined, undefined, opac); let t = h ? h.timeOfImpact : null;
    if (zones.antena.grup.visible && o.distanceTo(ANTENA) < 22) { rc.set(o, d); rc.far = max; const m = rc.intersectObject(zones.antena.grup, true)[0]; if (m && (t === null || m.distance < t)) t = m.distance; }
    // (1667) la guarda que beu a la boia no té cos per topar-hi: si no, es fica entre la càmera i l'Iri
    const G = guio.p3?.guardaOn; if (G && !vol && o.distanceTo(G) < max + CAM_G) { const v = o.clone().sub(G), b = v.dot(d), q = b * b - v.lengthSq() + CAM_G * CAM_G, k = -b - Math.sqrt(Math.max(0, q)); if (q > 0 && k > 0 && k < max && (t === null || k < t)) t = k; }
    return t;
  };
  /** (1826) Quant es pot allunyar la càmera: una bola, i no un sol raig, perquè el pla proper no es fiqui dins d'una paret que li passa de costat. */
  const bola = new RAPIER.Ball(0.18), dret = { x: 0, y: 0, z: 0, w: 1 };
  const espaiCam = (o: THREE.Vector3, d: THREE.Vector3, max: number): number => {
    const h = fisica.castShape(o, dret, d, bola, 0, max, false, RAPIER.QueryFilterFlags.EXCLUDE_KINEMATIC | RAPIER.QueryFilterFlags.EXCLUDE_SENSORS, undefined, undefined, undefined, opac), t = rajCam(o, d, max + 0.3);
    return Math.max(0.12, Math.min(max, h ? h.time_of_impact - 0.02 : Infinity, t !== null ? t - 0.2 : Infinity));
  };
  /** (2005, 2032, 2036) Les fulles obertes (l'aula i la casa 7), quan queden entre la càmera i l'Iri: no es dibuixen. Acostar-hi la càmera no n'hi havia prou, que l'Iri hi és a tocar. */
  const FULLES = [zones.escola.peca('porta'), lloc.casa.portaCasa.mesh as THREE.Object3D];
  const treuFulles = () => {
    const dreta = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 0), o = camera.position;
    for (const f of FULLES) f.visible = f.getWorldPosition(new THREE.Vector3()).distanceTo(bruna.pos) > 4 || ![[0, 1.6], [0, 1.1], [0, 0.5], [0.25, 1.2], [-0.25, 1.2]].some(([x, y]) => { const d = bruna.pos.clone().addScaledVector(dreta, x); d.y += y; d.sub(o); rc.far = d.length(); rc.set(o, d.normalize()); return rc.intersectObject(f, true).length > 0; });
  };
  const posaFov = (f: number) => { if (Math.abs(camera.fov - f) > 0.01) { camera.fov = f; camera.near = f < 40 ? THREE.MathUtils.mapLinear(f, 40, 5, 0.1, 3) : 0.1; camera.updateProjectionMatrix(); } };

  const boira = atm.boiraFar.value as number; let llarg = false, eraMuntada = false, giraCam: number | null = null, anant = 0, aula = INICI === 'aula' ? 1 : 0, solBase = atm.sol.intensity, nit = false; const celBase = [new THREE.Color(), new THREE.Color()];
  /** De l'aigua a un lloc sec, amb un fos: si no, l'Iri desapareixia d'un lloc i sortia a l'altre de cop. */
  const rescata = (on: THREE.Vector3, posa = () => bruna.teletransporta(on)) => { if (guio.negre) return; guio.negre = true; despres(() => { posa(); molles.length = 0; despres(() => { guio.negre = false; }, 250); }, 500); };
  /** (1991) A les roques de l'escullera, als dos caps de la presa. */
  const aLEscullera = (p: THREE.Vector3) => { const q = dePresa(p.x, p.z), l = Math.abs(q.llarg); return l > 34 && l < 98 && Math.abs(q.llac) < 36 && p.y < 23; };
  /** Té una cosa dreta a tocar gairebé a tot arreu? (vuit raigs, a l'alçada del genoll) */
  const envoltada = () => Array.from({ length: 8 }, (_, i) => i * Math.PI / 4).filter((a) => fisica.castRay(new RAPIER.Ray({ x: bruna.pos.x, y: bruna.pos.y + 0.55, z: bruna.pos.z }, { x: Math.sin(a), y: 0, z: Math.cos(a) }), 1.6, true, RAPIER.QueryFilterFlags.EXCLUDE_KINEMATIC)).length >= 5;
  /** (2137) Tancada de debò: el cos gairebé no es pot moure cap enlloc. Empènyer una paret, una bici o una barca amb lloc als costats no és estar encallada. */
  const COS = new RAPIER.Ball(0.24), tancada = () => Array.from({ length: 8 }, (_, i) => i * Math.PI / 4).filter((a) => !fisica.castShape({ x: bruna.pos.x, y: bruna.pos.y + 0.62, z: bruna.pos.z }, { x: 0, y: 0, z: 0, w: 1 }, { x: Math.sin(a), y: 0, z: Math.cos(a) }, COS, 0, 0.5, true, RAPIER.QueryFilterFlags.EXCLUDE_KINEMATIC | RAPIER.QueryFilterFlags.EXCLUDE_SENSORS)).length < 3;
  /** (1991) On torna qui s'ha encallat: a la molla, o, si no n'hi ha (una partida desada allà dins), si és entre les roques o si ja l'han treta d'aquí fa poc, al camí. */
  const terraDeDalt = (x: number, z: number) => { const y = superficie(x, z) + 30, h = fisica.castRay(new RAPIER.Ray({ x, y, z }, { x: 0, y: -1, z: 0 }), 40, true, RAPIER.QueryFilterFlags.EXCLUDE_KINEMATIC); return h ? y - h.timeOfImpact : y - 30; };      // (el terraplè de la presa és més amunt que el terreny)
  let llindarT = 0; const clot = new THREE.Vector3(), darrer = { on: new THREE.Vector3(1e9, 0, 0), t: 0 }; let clotT = 0;
  const desencalla = (molla: THREE.Vector3 | undefined): THREE.Vector3 | null => {
    const p = bruna.pos, altre = darrer.on.distanceTo(p) < 12 && tempsJoc() - darrer.t < 60000; darrer.on.copy(p); darrer.t = tempsJoc();
    if (molla && !altre && !aLEscullera(molla)) return molla;
    const q = CAMINS.flat().reduce((a, b) => (Math.hypot(b[0] - p.x, b[1] - p.z) < Math.hypot(a[0] - p.x, a[1] - p.z) ? b : a));
    return Math.hypot(q[0] - p.x, q[1] - p.z) < 60 ? new THREE.Vector3(q[0], terraDeDalt(q[0], q[1]) + 0.05, q[1]) : molla ?? null;
  };
  const premuda: { tecla: string; sentit: -1 | 0 | 1 } = { tecla: '', sentit: 0 };
  /** A l'escala del taller només es puja o es baixa: cap on va (1 amunt, -1 avall, 0 quieta), o null si no hi és. */
  const graons = (e: Entrada, yaw: number): -1 | 0 | 1 | null => {
    const u = bruna.pos.x - CASA.x, h = bruna.pos.y - CASA.y, d = bruna.llarg(GRAONS), n = Math.hypot(e.x, e.z), hi = bruna.estat === 'graons';
    const nord = n ? (e.z * Math.cos(yaw) + e.x * Math.sin(yaw)) / n : 0;
    const oest = e.z * Math.sin(yaw) - e.x * Math.cos(yaw) > 0.1;                    // cap al banc: des dels primers graons, en diagonal, en surt
    if (!hi) {
      if (u < 3.4 || u > 4.75 || d < -0.6 || d > 3.6) return null;
      const peu = h < 0.2 && nord > (oest ? 0.85 : 0.3),      // (cap a la dreta no hi ha res més que l'escala)
         mig = h > (oest && nord < 0.85 ? 0.45 : 0.2) && h < 3.1 && d < 2.95, dalt = h > 3.1 && n > 0 && (d < 3.05 || nord < -0.3) && lloc.casa.trapa.mesh.rotation.z !== 0;      // (damunt del forat, cap on sigui: baixa, 1461; a l'últim graó, que ja és el terrat, només si hi va: pujant amb la tecla premuda, tornava a baixar)
      if (!peu && !mig && !dalt) return null;
    }
    // mentre no canvia de tecles, continua cap al mateix lloc, encara que a mitja escala canviï la càmera
    const sentit = !hi && h > 3.1 ? -1 : d < 0.6 && oest && nord < 0.85 ? -1 : nord > 0.3 ? 1 : nord < -0.3 || n > 0 && d < 0.6 ? -1 : 0, tecla = `${e.x},${e.z}`;      // (a baix de tot, cap als costats també en surt)
    // (1996) i si la deixa anar i la torna a prémer, també: la mateixa tecla continua, i la contrària torna enrere (a mitja baixada, amb la càmera de dins, la W pujava)
    if (!hi || bot) { premuda.tecla = tecla; premuda.sentit = sentit; } else if (n && tecla !== premuda.tecla) { const [x, z] = premuda.tecla.split(',').map(Number); premuda.sentit = premuda.sentit && x === -e.x && z === -e.z ? (-premuda.sentit as 1 | -1) : sentit; premuda.tecla = tecla; }
    return n ? premuda.sentit : 0;
  };

  /** Si empeny una estona cap al forat de la trapa pel costat o per darrere (lloc.ts hi posa barana), fa la volta fins a dalt de l'escala, i d'allà baixa. */
  let foratT = 0;
  const voltaForat = (dt: number, e: Entrada, yaw: number) => {
    const u = bruna.pos.x - CASA.x, v = bruna.pos.z - CASA.z, n = Math.hypot(e.x, e.z) || 1, est = (e.x * Math.cos(yaw) - e.z * Math.sin(yaw)) / n, nord = (e.z * Math.cos(yaw) + e.x * Math.sin(yaw)) / n;
    const costat = u > 2.9 && u < 3.25 && v > -2.5 && v < 0.5 && est > 0.8, sud = v > 0.55 && v < 0.95 && u > 3.2 && u < 4.9 && nord > 0.8;
    foratT = !bot && bruna.estat === 'terra' && bruna.pos.y > CASA.y + 3.1 && lloc.casa.trapa.mesh.rotation.z !== 0 && (costat || sud) ? foratT + dt : 0; if (foratT < 0.35) return; foratT = 0;
    const per = [...(sud ? [[2.85, 0.95]] : []), ...(v > -1 ? [[2.85, -1.2]] : []), [2.85, -3.15], [4.0, -3.15], [4.1, -2.7]], va = (i: number) => { if (i < per.length) bruna.vesI(new THREE.Vector3(CASA.x + per[i][0], bruna.pos.y, CASA.z + per[i][1]), () => va(i + 1)); }; va(0);
  };

  /** L'escala de la porta de la presa (desguas.ts): s'hi entra pels dos caps, i es puja o es baixa segons on van les tecles. */
  let escalaAra: Graons = GRAONS;
  const graonsPorta = (e: Entrada, yaw: number): -1 | 0 | 1 | null => {
    const g = ESCALA_PORTA, n = Math.hypot(e.x, e.z), hi = bruna.estat === 'graons' && escalaAra === g, d = bruna.llarg(g), L = g.n * g.fons;
    const amunt = n ? ((e.x * Math.cos(yaw) - e.z * Math.sin(yaw)) * g.dir.x - (e.z * Math.cos(yaw) + e.x * Math.sin(yaw)) * g.dir.z) / n : 0;
    if (!hi) {
      const c = g.barana, costat = ((bruna.pos.x - g.peu.x) * c.x + (bruna.pos.z - g.peu.z) * c.z) / c.length(), y = g.peu.y + g.alt * THREE.MathUtils.clamp(d / g.fons, 0, g.n);
      if (costat < -1.4 || costat > 0.45 || d < -0.4 || d > L + 0.2 || Math.abs(bruna.pos.y - y) > 0.7) return null;
      if (d < 0.3 ? amunt < 0.3 : d > L - 0.5 ? amunt > -0.3 : false) return null;
      escalaAra = g;
    }
    const sentit = amunt > 0.25 ? 1 : amunt < -0.25 ? -1 : 0, tecla = `${e.x},${e.z}`;
    if (!hi || bot || tecla !== premuda.tecla || !n) { premuda.tecla = tecla; premuda.sentit = sentit; }
    return premuda.sentit;
  };

  await pecesLlestes(); await dibuix.prepara();      // (altre cop, amb el que és només de la part 3: la primera pista hi feia una estrebada de 2 s)
  await escalfa(renderer, scene, () => quadre.prepara(), () => quadre.pinta());      // (el que s'ha afegit després del clic: la guarda del vol, la barca… Per a totes dues vores: si no, estrebada quan la qualitat s'adapta)
  if (iri) iri.posa(iri.casc);                                                                     // (escalfa torna a deixar-ho tot com era abans; si el guió li ha posat el vestit mentrestant, el desfeia: 1655)
  el('portada').remove(); let bons = 0; const obrim = performance.now() + 3000; surt = tempsJoc() + 5400; rellotge.update();
  renderer.setAnimationLoop(() => {
    rellotge.update();
    const dtReal = acabaDeReprendre() ? 1 / 60 : rellotge.getDelta(), dt = Math.min(dtReal, 1 / 20);
    mesures.afegeix(dtReal * 1000); if (++frame === 120) confia();
    // (1635) el negre no s'obre fins que van tres fotogrames seguits de pressa: els primers encara poden compilar alguna cosa (la nit de la vall negada)
    if (bons < 3 && ((bons = dtReal < 0.06 ? bons + 1 : 0) === 3 || performance.now() > obrim)) { bons = 3; el('foscor').classList.add('fora'); surt = tempsJoc() + 2400; }
    textures.pas(bruna.pos, dtReal);

    const z = vol ? 'fora' : zona(bruna.pos, zonaAra);
    if (z !== zonaAra) { if (z === 'fora') { yaw = yawFix; pitch = -0.12; mira.copy(bruna.pos).setY(bruna.pos.y + 1.45); } zonaAra = z; }
    const dins = z !== 'fora'; bruna.aDins = dins;
    // (2136) aturada al llindar, per dins: la càmera de la cuina és a la mateixa paret i no la veia
    if (z !== 'cuina' || bruna.pos.z - CASA.z < 2.62) llindarT = 0; else if (llindarT > 0.45 || !tecles.size) llindarT += dt;

    const t = (...c: string[]) => (c.some((x) => tecles.has(x)) ? 1 : 0);
    let e: Entrada = { z: t('KeyW', 'ArrowUp') - t('KeyS', 'ArrowDown'), x: t('KeyD', 'ArrowRight') - t('KeyA', 'ArrowLeft'), esprint: false, camina: bloqMaj === !!t('ShiftLeft', 'ShiftRight') };   // camina; amb Maj, corre. Amb BloqMaj, al revés
    if (guio.finalT >= 0 || guio.vista || guio.parada || guio.aDins || guio.intro || guio.negre && guio.p3) e = { x: 0, z: 0, esprint: false, camina: true };
    if (guio.camaNau) { guio.camaNau = false; recula = { t: 0, pos: camera.position.clone(), a: camera.position.clone().add(camera.getWorldDirection(new THREE.Vector3()).multiplyScalar(4.7)), fov: camera.fov }; yaw = Math.atan2(bruna.pos.x - NAU.x, bruna.pos.z - NAU.z); pitch = -0.3; }
    if (guio.camaA) { yaw = Math.atan2(bruna.pos.x - guio.camaA.x, bruna.pos.z - guio.camaA.z); pitch = 0.02; guio.camaA = null; }
    if (guio.camFixa) { const k = guio.camFixa; yaw = Math.atan2(k.pos.x - k.a.x, k.pos.z - k.a.z); }      // (la cambra de bombes: les tecles van com la càmera)
    // a dins, la càmera no es mou: el rumb de les tecles es guarda mentre es premen, perquè un canvi d'habitació no les giri
    if (dins) { const k = CAMERES[llindarT > 0.45 ? 'llindar' : z as 'cuina']; yawFix = Math.atan2(k.pos.x - k.mira.x, k.pos.z - k.mira.z); }
    if (!e.x && !e.z || !dins && yawTecles !== yawFix) yawTecles = dins ? yawFix : yaw;
    if (!dins) yawTecles = yaw;
    let yawE = yawTecles;
    if (bot && guio.finalT < 0 && !guio.vista) { const r = bot.entrada(dt, z); e = r.e; yawE = r.yaw; if (!dins && (e.x || e.z)) { let d = r.yaw - yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); yaw += d * Math.min(1, dt * 3); } }
    if (guio.passeig) { const d = guio.passeig.clone().sub(bruna.pos).setY(0); if (d.length() > 0.2) { e = { x: 0, z: 1, esprint: false, camina: true }; yawE = Math.atan2(-d.x, -d.z); } else guio.passeig = null; }      // (en una escena: 1481)
    if (dins) e.maxim = 2.6;
    e.terra = dins ? 1 : cami.terra(bruna.pos.x, bruna.pos.z, bici.muntada, dt);
    if (vol) {
      // la guarda: el ratolí diu cap on, i les tecles, endavant, de costat i amunt; l'Iri (invisible) la segueix, perquè el terreny i l'aire es carreguin al seu voltant
      const lent = volta?.lenta ?? 1; riuada.visible = guio.riuada;      // (amb la barca penjada, a poc a poc)
      vol.pas(dt, { endavant: (t('KeyW', 'ArrowUp') - t('KeyS', 'ArrowDown')) * lent, costat: t('KeyD', 'ArrowRight') - t('KeyA', 'ArrowLeft'), amunt: t('Space') - t('KeyC'), fons: lent === 1 && !!t('ShiftLeft', 'ShiftRight') }, yaw); volta?.pas(dt);
      if (vol.guarda.vel.length() > 3 && tempsJoc() - ratoliT > 1500) yaw += Math.atan2(Math.sin(vol.guarda.rumb + Math.PI - yaw), Math.cos(vol.guarda.rumb + Math.PI - yaw)) * Math.min(1, dt * 0.8);
      bruna.teletransporta(vol.guarda.pos); bruna.grup.visible = false;
      if (volta) { const k = volta.accio, A = el('accio'); A.classList.toggle('hi', !!k && !veus.tapaAccio && !veus.triant.length && tempsJoc() > surt); if (k && A.dataset.s !== k) { A.dataset.s = k; A.innerHTML = `<kbd>E</kbd> ${T.accions[k]}`; } }
      so.ambient(dt, { vent: 0.3 + Math.min(1, vol.guarda.vel.length() / 30), dins: false, bomba: 0, radio: 0, aigua: 0, motor: vol.guarda.apagada ? vol.guarda.motor : 0.4 + vol.guarda.motor * 1.4 });
    } else {
    const abans = bruna.pos.clone();
    bruna.quietaFixa = veus.parlant || veus.triant.length > 0;   // durant les converses, sense variants de quieta
    const aPeu = !bici.muntada && !barca.muntada && !moto.muntada;
    let g = guio.finalT < 0 && aPeu && !bruna.anant ? graonsPorta(e, yawE) : null;
    if (g === null && guio.finalT < 0 && aPeu && !bruna.anant) {      /* (si ja va cap a una cosa, l'escala no l'atura a mig camí) */ g = graons(e, yawE); if (g !== null) escalaAra = GRAONS; else voltaForat(dt, e, yawE); }
    // (1537) en pujar a la barca, la càmera va a l'aigua, a l'altra banda de la barca: des d'on era l'Iri (una teulada, un moll) quedava darrere la vora
    // (1617) pujant-hi a tocar de l'escola, la càmera sempre al cantó del llac, mirant la barca i la paret: si l'Iri ja era dins de la barca el primer
    // fotograma, la càmera es quedava on era, damunt de la teulada, i la teulada tapava la barca
    const ce = aEscola(0, 0, 0), vora = Math.hypot(barca.pos.x - ce.x, barca.pos.z - ce.z) < 14;
    if (!barca.enfilant) giraCam = null; else if (giraCam !== null && tempsJoc() - ratoliT > 400) yaw += Math.atan2(Math.sin(giraCam - yaw), Math.cos(giraCam - yaw)) * (1 - Math.exp(-dt * 3));
    if (barca.muntada && !eraMuntada && vora) { yaw = Math.atan2(barca.pos.x - ce.x, barca.pos.z - ce.z); pitch = -0.22; }
    else if (barca.muntada && !eraMuntada && Math.hypot(barca.pos.x - bruna.pos.x, barca.pos.z - bruna.pos.z) > 0.3) { giraCam = Math.atan2(barca.pos.x - bruna.pos.x, barca.pos.z - bruna.pos.z); pitch = -0.22; if (guio.negre) yaw = giraCam = barca.rumb + Math.PI; }      // (a peu, hi gira a poc a poc: es veu com hi puja)
    eraMuntada = barca.muntada;
    zones.registre.pas(dt, guio.registreTancat); barca.pas(dt, barca.muntada ? e : null, yawE); if (barca.cop) so.rem(barca.cop);
    if (guio.salto) { /* és a dins de la Llavor, o quieta a la teulada: la posa salt.ts */ if (!guio.salto.dins) bruna.pas(dt, e, yawE); }
    else if (barca.muntada) {
      // als rems va d'esquena a proa: si no es toca el ratolí, la càmera es posa a popa, de cara a ella
      if (barca.v > 0.8 && tempsJoc() - ratoliT > 1500) yaw += Math.atan2(Math.sin(barca.rumb + Math.PI - yaw), Math.cos(barca.rumb + Math.PI - yaw)) * Math.min(1, dt * 0.6);
    } else if (moto.muntada) {
      moto.pas(dt, e, yawE); if (moto.cop > 3) so.cop(140, 0.2, Math.min(0.5, moto.cop * 0.05)); if (moto.aterra) so.cop(moto.aLAigua ? 300 : 90, 0.35, Math.min(0.5, moto.aterra * 0.06));
      if (moto.v > 2 && tempsJoc() - ratoliT > 1200) yaw += Math.atan2(Math.sin(moto.rumb + Math.PI - yaw), Math.cos(moto.rumb + Math.PI - yaw)) * Math.min(1, dt * 1.1);
    } else if (bici.muntada) {
      bici.pas(dt, e, yawE);
      // si no es toca el ratolí, la càmera es va posant al darrere
      if (bici.v > 1.5 && tempsJoc() - ratoliT > 1500) yaw += Math.atan2(Math.sin(bici.rumb + Math.PI - yaw), Math.cos(bici.rumb + Math.PI - yaw)) * Math.min(1, dt * 0.9);
    } else if (g !== null) bruna.pasGraons(dt, escalaAra, g, !e.camina, escalaAra === GRAONS && lloc.casa.trapa.mesh.rotation.z === 0 ? 1.2 : Infinity); else bruna.pas(dt, e, yawE);
    if (!moto.muntada) moto.pas(dt, e, yawE); so.moto(moto.hiEs ? moto.motor : 0, moto.v, moto.pos.distanceTo(camera.position) * (moto.muntada ? 0.3 : 1));
    // no sap nedar: de l'embassament no en passa de la cintura
    // (1542) es mira la fondària del terreny on va i d'on ve, no l'alçada de l'Iri: si el pas la porta a menys fondo, sempre el pot fer (abans, un mil·límetre
    // de baixada a cada pas la tornava enrere i quedava encallada a l'aigua). La bici, al llac, no s'hi fica: es para a la riba
    const aiguaAra = atm.aigua.value as number, mullat = (x: number, z: number) => ter.esLlac(x, z) || (guio.riuada && costatLlac(x, z));
    // (1574) el terreny és el de sota del que trepitja: al terraplè i a la coronació de la presa (o en un moll) l'Iri és damunt de l'obra, i el fons del llac
    // que hi ha a sota no compta (si no, cada pas cap a més fondo la tornava enrere i, anant recte, s'aturava en sec)
    const sol = (x: number, z: number, y: number) => Math.max(ter.alcada(x, z), y - 0.3);
    if (!dins && !barca.muntada && !moto.muntada && mullat(bruna.pos.x, bruna.pos.z)) {
      const fons = aiguaAra - sol(bruna.pos.x, bruna.pos.z, bruna.pos.y), fonsAbans = mullat(abans.x, abans.z) ? aiguaAra - sol(abans.x, abans.z, abans.y) : -Infinity;
      if (fons > (bici.muntada ? (ter.esLlac(bruna.pos.x, bruna.pos.z) ? 0.12 : 0.4) : 0.9) && fons > fonsAbans + 0.002) bruna.teletransporta(abans);
    }
    // si tot i així l'aigua la cobreix (un forat, una roca), torna on era seca (1466)
    if (!dins && !barca.muntada && !moto.muntada && !guio.amagada && !guio.vista && guio.finalT < 0) { const aig = (ter.esLlac(bruna.pos.x, bruna.pos.z) || (guio.riuada && costatLlac(bruna.pos.x, bruna.pos.z))) && bruna.pos.y < (atm.aigua.value as number) - 1.1;
      if (!aig) { submergida = 0; if (bruna.pos.y > (atm.aigua.value as number) + 0.3 || !ter.esLlac(bruna.pos.x, bruna.pos.z)) secaOn.copy(bruna.pos); } else if ((submergida += dt) > 2 && secaOn.lengthSq() > 0) { submergida = 0; rescata(secaOn.clone().setY(Math.max(secaOn.y, superficie(secaOn.x, secaOn.z)) + 0.2)); } }
    // (1654) la vall negada: si cau de la teulada de l'escola o de la boia, l'aigua no la cobreix prou per a la regla de dalt i quedava clavada; torna a dalt.
    // També val per a una partida desada a l'aigua
    { const p3 = guio.p3, b = bruna.pos; if (!p3 || dins || barca.muntada || moto.muntada || guio.vista || guio.negre || b.y > aiguaAra - 0.4 || aiguaAra - ter.alcada(b.x, b.z) < 1.2) caiguda = 0;
      else if ((caiguda += dt) > 1.2) { caiguda = 0; const { TEULADA: t, BOIA: o } = p3.punts, on = b.distanceTo(t) < b.distanceTo(o) ? t.clone().setY(t.y + 0.23) : o.clone().setY(aiguaAra + 0.45);
        if (Math.hypot(b.x - on.x, b.z - on.z) < 40) rescata(on); } }
    if (!dins && !barca.muntada && !moto.muntada && !guio.vista && guio.finalT < 0 && (bruna.estat === 'terra' || bici.muntada) && !bruna.anant) {
      if (!molles.length || bruna.pos.distanceTo(molles[molles.length - 1]) > 2) { molles.push(bruna.pos.clone()); if (molles.length > 8) molles.shift(); }
      if (e.x || e.z) {
        if (encalla.n === 0 || bruna.pos.distanceTo(encalla.de) > 0.5) Object.assign(encalla, { t: 0, x: 0, z: 0, n: 0 }), encalla.de.copy(bruna.pos);
        const a = yawE + Math.atan2(e.x, e.z); encalla.t += dt; encalla.x += Math.cos(a) * dt; encalla.z += Math.sin(a) * dt; encalla.n++;
        if (encalla.t > 2.5 && Math.hypot(encalla.x, encalla.z) / encalla.t < 0.6 && (bici.muntada || encalla.t > 9 || tancada())) {
          const m = desencalla([...molles].reverse().find((q) => q.distanceTo(bruna.pos) > 3.5));
          if (m) { if (bici.muntada) bici.v = 0; rescata(m.clone().setY(m.y + 0.15)); }      // (1896: amb un fos)
          encalla.n = 0;
        }
        // (1991) entre els blocs de l'escullera es pot anar movent sense sortir-ne mai: vuit segons empenyent sense allunyar-se 1,8 m, i tancada per tots els costats
        if (clot.distanceTo(bruna.pos) > 1.8) { clot.copy(bruna.pos); clotT = 0; } else if ((clotT += dt) > 8) { clotT = 0; if (aLEscullera(bruna.pos) && envoltada()) { const m = desencalla(undefined); if (m) { if (bici.muntada) bici.v = 0; rescata(m); } } }
      }
    } else encalla.n = 0;
    // (1612) si tot i així va a parar al fons, entre els contraforts d'aigües avall (un pou sense sortida, 22 m sota la coronació), torna a dalt
    { const q = dePresa(bruna.pos.x, bruna.pos.z); if (!dins && Math.abs(q.llarg) > 7 && Math.abs(q.llarg) < 48 && q.llac < -5.4 && q.llac > -26 && bruna.pos.y < 18) {
      const on = foraDeLaPila(aPresa(q.llarg, 23.35, -3.4)); if (bici.muntada) bici.v = 0; rescata(on, moto.muntada ? () => { moto.pos.copy(on).setY(on.y + 0.45); moto.vel.set(0, 0, 0); } : undefined); } }
    riuada.visible = guio.riuada; for (const h of lloc.resplendors) h.visible = aiguaAra < 11.6;
    const tope = bruna.pos.x > 300 && bruna.pos.z < -330 ? 640 : 560;          // (al congost, l'esllavissada és més enllà)
    if (Math.hypot(bruna.pos.x, bruna.pos.z) > tope && Math.hypot(bruna.pos.x, bruna.pos.z) > Math.hypot(abans.x, abans.z) && !moto.muntada) bruna.teletransporta(abans);   // la vall s'acaba aquí (provisional)
    if (bici.muntada && (zona(bruna.pos, 'fora') !== 'fora' || zones.escola.dins(bruna.pos))) bruna.teletransporta(abans);      // a dins de casa, no
    // (1994) ni arran d'una porta: aparcada allà, tancava l'Iri al portal
    if (bici.muntada) for (const q of PORTALS) if (Math.hypot(bruna.pos.x - q.x, bruna.pos.z - q.z) < 2.1 && Math.hypot(bruna.pos.x - q.x, bruna.pos.z - q.z) < Math.hypot(abans.x - q.x, abans.z - q.z)) { bruna.teletransporta(abans); bici.v = Math.min(bici.v, 0.5); }
    if (bici.muntada && bruna.estat === 'terra') { bruna.estat = 'bici'; bici.v = 0; }
    }
    fisica.step();
    if (!vol) { so.camina(bruna, trepitja(dins)); so.sala(guio.p3?.pas === 'dins' ? 'petita' : 'cap'); }
    if (!vol || volta) guio.pas_(dt, z); fuita.visible = guio.fuita; estela.riuada.value = guio.riuada ? 1 : 0;
    // l'aire de la guarda a l'aigua: com més baix vola i més empeny, més (a sobre de terra, gens)
    { const G = vol?.guarda, n = atm.aigua.value as number, E = estela.guarda; E.s = 0; if (G && G.grup.visible) { const s = superficie(G.pos.x, G.pos.z); E.p.copy(G.pos); E.v.copy(G.vel); if (s <= n + 0.01) E.s = G.apagada ? 0 : (1 - THREE.MathUtils.smoothstep(G.pos.y - 2.8 - n, 3, 26)) * (0.55 + 0.45 * G.motor); }
      else if (moto.hiEs && moto.aLAigua && (moto.muntada || moto.motor > 0.05) && moto.pos.y - n < 2) { E.p.copy(moto.pos); E.v.copy(moto.vel); E.s = Math.min(0.62, 0.22 + moto.v * 0.03) * Math.min(1, moto.motor * 2); } }
    guio.salto?.aire(estela.guarda); guio.salto?.pinta(dt, camera); estela.pas(dt, camera.position); recorda?.pas(dt);
    if (guio.p3 && !mat3) { mat3 = true; for (const o of [llac, riuada, estela.malla!]) (o.material as THREE.MeshStandardNodeMaterial).roughness = 0.32; }      // la vall negada: amb 0,16, el sol a contrallum feia taques blanques cremades a l'aigua (1507)
    el('foscor').classList.toggle('negre', guio.negre);

    // ---- La càmera ----
    let gira = false; for (const f of FULLES) f.visible = true;
    if (recula && (guio.vista || dins)) recula = null;
    if (volta?.fase === 'fi' || volta?.fase === 'deixa' || volta?.miraBarca) volta.camera(camera); else if (vol) vol.camera(camera, yaw, pitch, dt);
    else if (guio.finalT >= 0) {
      // el final: primer el raig (que s'encén) i després la presa, acostant-s'hi amb l'objectiu mentre baixa l'aigua
      const t = guio.finalT, s = THREE.MathUtils.smoothstep(t, 0, 3), fb = guio.finalBaixa, baixa = THREE.MathUtils.smoothstep(t, fb, fb + 4), zoom = THREE.MathUtils.smoothstep(t, fb + 1, fb + 8);      // (2076) no baixa fins que acaben de parlar del raig
      if (t < 0.1) { tall.pos.copy(camera.position); tall.mira.copy(mira); }
      const a = lloc.portaPresa, b = bruna.pos, d = new THREE.Vector3(a.x - b.x, 0, a.z - b.z).normalize();
      // pel costat on no hi ha la nau (la carlinga oberta taparia la presa), i avançant fins a deixar l'Iri enrere
      const costat = (NAU.x - b.x) * -d.z + (NAU.z - b.z) * d.x > 0 ? -1.6 : 1.6, lluny = THREE.MathUtils.lerp(-3.2, 1.5, baixa);
      camera.position.lerpVectors(tall.pos, new THREE.Vector3(b.x + d.x * lluny - d.z * costat, b.y + 2.3, b.z + d.z * lluny + d.x * costat), s);
      camera.position.y = Math.max(camera.position.y, ter.alcada(camera.position.x, camera.position.z) + 0.5);
      const cel = camera.position.clone().add(new THREE.Vector3(-180, 190, -500));
      camera.lookAt(new THREE.Vector3().lerpVectors(tall.mira, cel, s).lerp(a, baixa)); posaFov(THREE.MathUtils.lerp(60, 5, zoom)); llarg = true; atm.boiraFar.value = THREE.MathUtils.lerp(boira, 3200, zoom);      // (amb l'objectiu llarg, la boira ho rentaria tot)
      bruna.giraCap(Math.atan2(d.x, d.z), 1.6);      // (1888: de cop, amb la càmera encara de partida, es veia el salt)
    } else if (guio.intro === 'visera' || guio.intro === 'ulls') {
      // dins del casc, o ja sense: des dels ulls; el ratolí mira, o mira on diu el guió
      bruna.grup.updateMatrixWorld(true); const ull = bruna.ull(); bruna.grup.visible = false; camera.position.copy(ull); camera.lookAt(guio.intro === 'ulls' && guio.vista ? guio.vista.a : ull.clone().sub(dirCam(yaw, pitch))); posaFov(64);
    } else if (guio.vista) {
      guio.vista.cada?.(); bruna.grup.visible = !guio.amagada; camera.position.copy(guio.vista.pos); camera.lookAt(guio.vista.a); posaFov(guio.vista.fov ?? 50);
    } else if (guio.camFixa) {
      const k = guio.camFixa; bruna.grup.visible = true; camera.position.copy(k.pos); camera.lookAt(new THREE.Vector3(bruna.pos.x, bruna.pos.y + 1, bruna.pos.z).lerp(k.a, 0.5)); posaFov(72); gira = true;
    } else if (dins) {
      const k = CAMERES[llindarT > 0.45 ? 'llindar' : z as 'cuina']; camera.position.copy(k.pos); bruna.grup.visible = true;      // (a fora, amb la càmera a tocar, s'amaga: si entrava així, a dins no es veia)
      // segueix una mica la cara, com qui gira el cap
      const aprop = THREE.MathUtils.smoothstep(Math.hypot(bruna.pos.x - k.pos.x, bruna.pos.z - k.pos.z), 1.2, 2.6);      // (si és a tocar de la càmera, la mira més a ella: 1460)
      camera.lookAt(new THREE.Vector3(bruna.pos.x, bruna.pos.y + 1, bruna.pos.z).lerp(k.mira, 0.3 + 0.42 * aprop)); posaFov(z === 'cuina' ? 60 : 57); gira = true;
    } else {
      anant += ((bici.muntada || barca.muntada || moto.muntada ? 1 : 0) - anant) * (1 - Math.exp(-dt * 2.5)); const distA = dist + anant * 1.1;
      posaFov(60 + anant * (moto.muntada ? 15 * THREE.MathUtils.smoothstep(moto.v, 4, 15) : 8 * THREE.MathUtils.smoothstep(bici.v, 5, 12))); if (llarg) { llarg = false; atm.boiraFar.value = boira; }
      mira.lerp(new THREE.Vector3(bruna.pos.x, bruna.pos.y + 1.45, bruna.pos.z), 1 - Math.exp(-dt * 14));
      // si alguna cosa la deixaria massa a prop (enganxada a la nau o a una paret), puja una mica; i si tampoc no hi cap, s'hi acosta tant com calgui
      // (1826: abans mirava des de dalt de tot, i a tocar d'una paret saltava amunt o es ficava a dins)
      let millor = { p: pitch, d: espaiCam(mira, dirCam(yaw, pitch), distA) };
      if (millor.d < (aula > 0.5 ? 1.5 : 1.6)) for (const p of [pitch - 0.3, pitch - 0.55]) { const q = Math.max(-1.25, p), d = espaiCam(mira, dirCam(yaw, q), distA); if (d > millor.d + 0.45) millor = { p: q, d }; if (d > 1.6) break; }
      pitchCam += (millor.p - pitchCam) * (millor.p === pitch ? 1 - Math.exp(-dt * 12) : 1 - Math.exp(-dt * 7));
      if (Math.abs(pitchCam - pitch) < 0.02) pitchCam = pitch;
      // (2036) i si ni així no es veuria l'Iri (d'esquena a una paret), la càmera es decanta cap a la banda on hi ha lloc
      let decanta = 0; if (Math.max(millor.d, espaiCam(mira, dirCam(yaw, pitchCam), distA)) < 0.85) for (const k of [0.4, 0.8, 1.2]) { const s = [k, -k].find((q) => espaiCam(mira, dirCam(yaw + q * (yawDe < 0 ? -1 : 1), pitch), distA) > 1.5); if (s) { decanta = s * (yawDe < 0 ? -1 : 1); break; } }
      yawDe += (decanta - yawDe) * (1 - Math.exp(-dt * 8)); if (Math.abs(yawDe - decanta) < 0.01) yawDe = decanta;
      const dir = dirCam(yaw + yawDe, pitchCam), volguda = espaiCam(mira, dir, distA);
      distCam = volguda < distCam ? volguda : distCam + (volguda - distCam) * (1 - Math.exp(-dt * 5));
      camera.position.copy(mira).addScaledVector(dir, distCam); bruna.grup.visible = distCam > 0.75;      // (tan a tocar, la càmera seria dins del cap)
      const h = ter.alcada(camera.position.x, camera.position.z); if (!Number.isNaN(h)) camera.position.y = Math.max(camera.position.y, h + 0.4);
      // (1589) damunt d'una obra (la coronació de la presa), sense terreny a sota que l'aguanti, mirant amunt la càmera anava arran de terra: no baixa
      // de les espatlles, i llavors mira cap on volia mirar (el llac, la presa) en lloc de mirar l'Iri des dels turmells
      const sobre = bruna.pos.y - ter.alcada(bruna.pos.x, bruna.pos.z) > 1.5, espatlles = bruna.pos.y + 1.35;
      if (sobre && camera.position.y < espatlles) { camera.position.y = espatlles; camera.lookAt(camera.position.clone().sub(dir)); } else camera.lookAt(mira);
      camera.updateMatrixWorld(); treuFulles();
      if (recula) {      // (si ja camina, s'afanya: el control és seu)
        recula.t += dt * (e.x || e.z ? 2 : 1); const k = THREE.MathUtils.smootherstep(recula.t, 0, RECULA);
        if (k >= 1) recula = null; else { posaFov(THREE.MathUtils.lerp(recula.fov, camera.fov, k)); camera.position.lerpVectors(recula.pos, camera.position, k); camera.lookAt(new THREE.Vector3().lerpVectors(recula.a, mira, k)); }      // (el que gira és el punt on mira: així l'Iri no surt del quadre)
      }
    }
    mirada.aplica(camera, dt, new THREE.Vector3(bruna.pos.x, bruna.pos.y + 1.1, bruna.pos.z), gira);      // (1693)
    if (guio.p3?.pas !== 'dins') lloc.casa.llums.cuina.intensity = lloc.casa.llums.taller.intensity = dins ? 9 : 0;      // (a la cambra de la guarda, els fa servir negada.ts)
    if (DBG && guio.finalT < 0) { if (tecles.has('BracketLeft')) atm.posa(atm.densitat - dt * 0.2); if (tecles.has('BracketRight')) atm.posa(atm.densitat + dt * 0.2); }
    cuina.actualitza(z);
    // a l'aula hi arriba menys cel que a fora, i els ulls s'hi acostumen
    aula += ((!dins && zones.escola.dins(bruna.pos) ? 1 : 0) - aula) * (1 - Math.exp(-dt * 2.2)); carrer.acabat.menys = THREE.MathUtils.lerp(1, 0.42, aula); if (!dins) { atm.cel.intensity *= carrer.acabat.menys; renderer.toneMappingExposure *= THREE.MathUtils.lerp(1, 1.5, aula); }
    if (guio.vista?.llum) renderer.toneMappingExposure *= guio.vista.llum;
    // de nit (la part 3): sense sol ni ombres, poc cel, i l'exposició no tan avall que el llum del casc no faci res (1504)
    const zen = atm.zenit.value as THREE.Color, hor = atm.horitzo.value as THREE.Color;
    if (guio.foscor >= 1) { if (nit) { zen.copy(celBase[0]); hor.copy(celBase[1]); atm.sol.intensity = solBase; nit = false; } solBase = atm.sol.intensity; celBase[0].copy(zen); celBase[1].copy(hor); }
    else { nit = true; atm.sol.intensity = solBase * guio.foscor ** 3; atm.cel.intensity *= guio.foscor; const k = guio.foscor ** 0.7; zen.copy(celBase[0]).multiplyScalar(k); hor.copy(celBase[1]).multiplyScalar(k); }
    renderer.toneMappingExposure *= Math.sqrt(guio.foscor);
    carrer.actualitza(cuina.acabat); zones.actualitza(cuina.acabat);

    ter.actualitza(camera.position, bruna.pos); if (frame % 15 === 0) roques.actualitza(bruna.pos);
    herba?.actualitza(camera); atm.segueix(bruna.pos, camera);
    // la música: on és i què passa (la Kessel, quan ella hi toca); el tema no entra mentre es parla o hi ha una escena
    // «La Puntual», vista de lluny (anant en bici, posem): a la pantalla, a menys de 70 m i sense res al davant. De prop, ja ho diu guio.ts
    if (frame % 15 === 7 && !guio.vist.has('puntual') && !dins && !guio.vista && !guio.intro && !guio.negre) {
      const on = barca.pos.clone(); on.y += 0.9; const cap = on.clone().sub(camera.position), d = cap.length(), q = on.clone().project(camera);
      if (d < 70 && q.z < 1 && Math.abs(q.x) < 0.9 && Math.abs(q.y) < 0.9 && !fisica.castRay(new RAPIER.Ray(camera.position, cap.divideScalar(d)), Math.max(0.1, d - 3), true, RAPIER.QueryFilterFlags.EXCLUDE_KINEMATIC)) guio.vist.add('puntual');
    }
    if (frame % 15 === 0) { const p = guio.perill; if (volta) volta.posaMusica(musica); else if (guio.p3) guio.p3.posaMusica(musica); else { if (p) musica.tensio(0.36, 0.3, 0.5, 0.5); else musica.tensio(0, 0); musica.posa(p ? 'kessel' : triaMusica(guio, z, bruna.pos)); } }
    musica.actualitza(!!(guio.intro || guio.vista || veus.parlant || veus.triant.length));      // (1912) mentre parlen, i no tota l'estona que la ràdio és oberta: a partir del segon acte ho és sempre
    guio.persec?.pasBoira(dt, guio.onEs === 'acte4', atm.aigua.value as number, camera);
    pintaPista();
    resolucio.pas(dtReal * 1000, frame < 180 || ter.pendents > 0 || canviant);
    if (!dibuix.pinta(dins)) quadre.pinta();

    // ---- El que es llegeix ----
    accio = vol ? null : guio.tria(z);
    const A = el('accio'), diuL = !volta && !!guio.p3?.demanaLlum; if (diuL) { accio = null; if (A.dataset.s !== 'L') { A.dataset.s = 'L'; A.innerHTML = `<kbd>L</kbd> ${T.accions.nLlum}`; } }
    if (!volta) A.classList.toggle('hi', (diuL || !!accio) && (!bruna.agafat || !!accio?.ja) && !(bici.muntada && bici.v > 2.5) && !(moto.muntada && moto.v > 2.5 && !moto.crida) && !pista && (!veus.tapaAccio || urgent()) && !veus.triant.length && tempsJoc() > surt); /* mentre parlen, la E passa el text (1381) */ if (accio) {      /* amb la pista, el gravat parla sol (1379) */ const s = T.accions[accio.nom]; if (A.dataset.s !== s) { A.dataset.s = s; A.innerHTML = `<kbd>E</kbd> ${s}`; } }
    { const sp = guio.senyalPlat; senyal.style.opacity = sp === null ? '0' : '1'; if (sp !== null) { const n = Math.round(sp * 8), s = `${T.ui.senyal} ${'▮'.repeat(n)}${'▯'.repeat(8 - n)}`; if (senyal.textContent !== s) senyal.textContent = s; } }
    el('visera').classList.toggle('hi', guio.intro === 'visera'); if (guio.intro === 'visera' && frame % 6 === 0) pintaVisera(el('visera'), ara());
    { const a = guio.avis_, A = el('avis'); if (a && A.dataset.s !== a) { A.dataset.s = a; const [t, d] = T.ui.avisos[a]; A.innerHTML = `<b>${t}</b>${d}`; } A.classList.toggle('hi', !!a && !pista); }
    el('radio').classList.toggle('hi', guio.radio); el('esquitx').style.opacity = String(guio.esquitx * 0.7);
    if (DESA && tempsJoc() - desatT > 2000) { desatT = tempsJoc(); desaAra(); }
    if (guio.aDins && !bot && !fi) { if (DESA) { const f = llegeix(); if (f) { guio.posaTemps(f); desa(f); } } fi = true; esborraPresa(); posaZona('presa'); partSeguent('presa'); try { sessionStorage.setItem('lluna-grisa-de-la-vall', '1'); } catch { /* res */ } const q = new URLSearchParams(location.search); for (const k of ['inici', 'nou', 'bici', 'auto']) q.delete(k); vesA(location.pathname + (q.size ? '?' + q : '')); }
    if (guio.acabat && !fi) { fi = true; alliberaRatoli(); mostraFi(guio, mesures, backend, DESA, !!bot); }
    if (DBG && frame % 10 === 0) { const s = mesures.finestra(); el('mesures').textContent = `${backend} · ${s.fps.toFixed(0)} fps (pitjor ${s.pitjor.toFixed(0)} ms) · ${quadre.vores} ${Math.round(resolucio.grau.mida * 100)}% · ${renderer.info.render.drawCalls} crides · gràfica ${(renderer.info.memory.texturesSize / 1e6).toFixed(0)} MB de textures, ${((renderer.info.memory.attributesSize + renderer.info.memory.indexAttributesSize) / 1e6).toFixed(0)} de malles (${textures.senceres} senceres de prop) · ${bruna.estat} · ${z} · ${guio.onEs}\nx ${bruna.pos.x.toFixed(1)} y ${bruna.pos.y.toFixed(1)} z ${bruna.pos.z.toFixed(1)}${bot ? '\n' + bot.pas + ' ' + bot.avaria : ''}`; }
  });
}

function triaMusica(g: Guio, z: Zona, p: THREE.Vector3): Ambient {
  if (g.onEs === 'acte3' || g.onEs === 'porta' || g.onEs === 'acte4' || g.onEs === 'salt' || g.finalT >= 0) return 'kessel';
  if (z !== 'fora') return 'dins';
  if (Math.hypot(p.x - POBLE.x, p.z - POBLE.z) < 75) return 'poble';
  if (Math.hypot(p.x - 268, p.z + 242) < 130 || p.y > 20 && p.x > 150) return 'presa';
  return 'vall';
}

/** Quant triga la càmera a recular del pla de l'obertura a la del joc (s). */
const RECULA = 4;
const dirCam = (y: number, p: number) => new THREE.Vector3(Math.sin(y) * Math.cos(p), -Math.sin(p), Math.cos(y) * Math.cos(p));

/** Els fps i les estrebades al cartell del final: només per provar (?fps, ?bot), no per a la jugadora (1535). */
const TECNIC = new URLSearchParams(location.search).has('fps') || new URLSearchParams(location.search).has('bot');
/**
 * El final de la vall (la part 1, al salt; o la part 3, a Cabal). (2026-12-24, 1604) Sense cartell de «Fi de la … part» ni taula: la pantalla ja és
 * negra, els temps es desen per a la taula del final del joc (part.ts) i es passa sol a la part següent, que surt amb el seu títol. Amb el bot,
 * el cartell de sempre amb els temps (la prova automàtica els llegeix).
 */
function mostraFi(g: Guio, m: Mesures, backend: string, desaT: boolean, ambBot: boolean) {
  const mmss = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`, prova = new URLSearchParams(location.search).has('inici');
  if (g.p3) {
    const t3 = g.p3.tramsFets, k3 = (Object.keys(T.ui.tramsNegada) as (keyof typeof T.ui.tramsNegada)[]).filter((k) => t3[k] !== undefined), tot = k3.reduce((a, k) => a + t3[k], 0), r3 = m.resum();
    (window as any).__gris.resultat = { trams: t3, total: tot, ...r3, backend };
    if (!ambBot) { if (desaT) desaTemps('negada', t3); posaZona('terminal'); passaA('terminal', location.pathname + (prova ? '?terminal' : '')); return; }
    el('fi').innerHTML = `<h1>${T.ui.titol}</h1><table>${k3.map((k) => `<tr><td>${T.ui.tramsNegada[k]}</td><td>${mmss(t3[k])}</td></tr>`).join('')}<tr><th>${T.ui.total}</th><th>${mmss(tot)}</th></tr></table>${TECNIC ? `<p>${backend} · ${r3.fps_mitjana} ${T.ui.mitjana} · ${r3.estrebades_50ms} ${T.ui.estrebades}</p>` : ''}<button onclick="location.reload()">${T.ui.torna}</button>`;
    el('fi').classList.add('hi'); return;
  }
  const files = (Object.keys(T.ui.trams) as (keyof typeof T.ui.trams)[]).filter((k) => g.trams[k] !== undefined);
  const total = files.reduce((a, k) => a + g.trams[k]!, 0), r = m.resum();
  (window as any).__gris.resultat = { trams: g.trams, total, ...r, backend };
  // la part 2 (cisterna/main.ts): joc.ts la tria per la zona desada
  if (g.onEs === 'salt' && !ambBot) { if (desaT) desaTemps('vall', g.trams as Record<string, number>); posaZona('cisterna'); passaA('cisterna', location.pathname + (prova ? '?cisterna' : '')); return; }
  el('fi').innerHTML = `<h1>${T.ui.titol}</h1><table>${files.map((k) => `<tr><td>${T.ui.trams[k]}</td><td>${mmss(g.trams[k]!)}</td></tr>`).join('')}<tr><th>${T.ui.total}</th><th>${mmss(total)}</th></tr></table>${TECNIC ? `<p>${backend} · ${r.fps_mitjana} ${T.ui.mitjana} · ${r.estrebades_50ms} ${T.ui.estrebades}</p>` : ''}<button onclick="location.reload()">${T.ui.torna}</button>`;
  el('fi').classList.add('hi');
}

main().catch((e) => { const s = document.getElementById('estat'); if (s) s.textContent = T.ui.error + (e?.message ?? e); console.error(e); });

/** Els números de la visera: el vestit mesura fora i, a poc a poc, tot es posa verd. */
const iniciVisera = tempsJoc() / 1000; const ara = () => tempsJoc() / 1000 - iniciVisera;
function pintaVisera(d: HTMLElement, t: number): void {
  const V = T.ui.visera;
  const k = Math.min(1, Math.max(0, (t - 2) / 9)), n = (a: number, b: number, dec = 1) => (a + (b - a) * k + (k < 1 ? (Math.random() - 0.5) * 0.04 * Math.abs(b - a + 1) : 0)).toFixed(dec).replace('.', ',');
  const fila = (nom: string, v: string, bo: boolean) => `<div class="${bo ? 'bo' : ''}"><span>${nom}</span><b>${v}</b></div>`;
  d.querySelector('.dades')!.innerHTML = fila(V.pressio, `${n(0, 0.94, 2)} bar`, k > 0.55) + fila(V.o2, `${n(0, 20.3)} %`, k > 0.8) + fila(V.temp, `${n(-60, 9, 0)} °C`, k > 0.4) + fila(V.co2, `${n(0, 0.04, 2)} %`, k > 0.7) + `<p>${k >= 1 ? V.respirable : t < 2 ? V.sistemes : V.mesurant}</p>`;
}
