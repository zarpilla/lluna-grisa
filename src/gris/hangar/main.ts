/**
 * La part 5, l'hangar (_esbossos/lluna-grisa/guio-hangar.md): els actes 1 i 2, en caixes grises. Totes dues: la Vet a fora, a la terminal Cabal
 * (les mateixes sales de la part 4, terminal/sales.ts), i l'Iri a dins de la cambra de bombes de la Guarda 3 (una sala a part, lluny, a x = 200).
 * El joc canvia sol de l'una a l'altra quan una diu «ara tu». Mai no hi ha dues escenes per vigilar alhora.
 *   pròleg (l'Iri, a les fosques) · acte 1, buidar: el quadre, la comporta i el comptador (Vet), la reixa embussada i la purga (Iri)
 *   acte 2, no espera mai: la Guarda 2 descarrega, l'Iri tapa la reixa amb la banderola i la Vet corre a tancar la comporta; l'Iri bomba a mà; el nivell que diem
 *   acte 3, la trobada: una escena, sense res a fer · acte 4.1, el paper: el motiu de la sortida, al quadre; la guarda s'enlaira (i l'ombra d'existències mira amunt)
 * La carrega joc.ts amb ?hangar, amb el botó del final de la part 4 o amb un ?inici: cambra5 · embus5 · purga5 · cursa5 · bomba5 · trobada5 · paper5 (&ombra: com si la Vet hi hagués parlat).
 * Sense ?inici es desa sola (../desa.ts), com la terminal: si es recarrega a mitges d'una escena, es torna just abans. ?nou comença de zero.
 */
import * as THREE from 'three/webgpu';
import RAPIER from '@dimforge/rapier3d-compat';
import { mix, mx_noise_float, smoothstep as pas_, sub, time, uniform, uv, vec2, vec3 } from 'three/tsl';
import { Bruna, type Entrada } from '../../bruna';
import { creaRenderer } from '../../motor';
import { Caixes } from '../caixes';
import { AcabatSales } from '../presa/acabat';
import { VetReal } from '../vet-real';
import { IriReal } from '../iri-real';
import { So } from '../so';
import { MA, familia } from '../sons-accions';
import { Musica } from '../musica';
import { T, Veus, type Linia } from '../veus';
import { esperaTitol, passaA } from '../part';
import { Recordatori, grupDe } from '../recordatori';
import { ombra, peca, placa } from '../presa/sales';
import { aiguaDins, dollMat } from '../aigua-dins';
import { vesteix } from '../portes';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { Persona, carregaDona, type Model } from '../barri/persona';
import { FONS, GUARDA_Y, HANGAR, MOLLS, MOLL_IRI, PIS, PORTA_ESC, cosGuarda, alcaMoll, cosGuarda3, foraGuarda, feSales } from '../terminal/sales';
import { carregaPeces } from '../peces';
import { Banderola } from './banderola';
import { decidit, desaHangar, desaTemps, desaVol, esborraHangar, llegeixHangar, ombraVista, posaZona } from '../desa';
import { statsTram } from '../estadistiques';
import { Mirada } from '../mirada';
import { despres, tempsJoc } from '../temps';
import { ALaMa, fePinca } from '../eines-ma';
import { CameraLliure } from '../camera-lliure';
import { Continua } from '../continua';
import { posaControls } from '../pausa';
import { escalfa } from '../escalfa';
import { Quadre, Resolucio } from '../quadre';

/** El que diu el quadre de l'escotilla (text/ca.json → retols.hangar). */
const RH = T.retols.hangar, nivellQ = (n: number) => RH.nivell.replace('{n}', String(n));

const Q = new URLSearchParams(location.search), el = (id: string) => document.getElementById(id)!, V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const { clamp, damp } = THREE.MathUtils;
const espera = (s: number) => new Promise<void>((r) => despres(r, s * 1000));
type Qui = 'iri' | 'vet';
interface Accio { id: string; qui: Qui; nom: () => keyof typeof T.accions; on: THREE.Vector3; abast: number; si: () => boolean; fes: () => void; /** (1887) Si s'hi ha de posar bé davant, on: hi camina i el gest ja el fa l'acció. */ lloc?: () => THREE.Vector3 | null }
type Zona = 'taller' | 'lavabo' | 'passadis' | 'comptadors' | 'canal' | 'hangar' | 'cambra';
type Tram = keyof typeof T.ui.tramsHangar;
type Fase = 'proleg' | 'quadre' | 'comporta' | 'buida' | 'embus' | 'purgaV' | 'purga' | 'precinte' | 'tapa' | 'cursa' | 'roda' | 'bomba' | 'nivell' | 'final' | 'paper' | 'surt';

const { renderer, confia } = await creaRenderer(T.ui.grafica);
await RAPIER.init();
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(62, innerWidth / innerHeight, 0.1, 400); scene.background = new THREE.Color('#0b0d10');
const quadreGrafic = new Quadre(renderer, scene, camera, Q.get('vores')), qualitat = new Resolucio(renderer, quadreGrafic, [scene]);      // (1724) el detall s'adapta a la gràfica
const mon = new RAPIER.World({ x: 0, y: -9.81, z: 0 }), caixes = new Caixes(scene, mon), s = feSales(scene, caixes), veus = new Veus(), so = new So(), musica = new Musica(); s.lector.obre(true);
cosGuarda3(mon);      // (1607, 1618) sota la Guarda 3 no s'hi pot ficar, i el que topa és el que es veu
for (const i of [0, 4]) cosGuarda(mon, i); const cos2 = cosGuarda(mon, 1); for (const c of cos2) c.setEnabled(false);      // (la 2, quan ha baixat)
const lliure = new CameraLliure(renderer.domElement, mon);      // (1692) la Vet, a l'hangar
const engega = () => { so.engega(); if (!Q.has('sensemusica')) musica.engega(); };

// ---- La llum: com a la terminal; a la cambra, només el llum del casc ----
const ambient = new THREE.HemisphereLight(0xdfe4ea, 0x5a5148, 0.85), focus = new THREE.SpotLight(0xffe6c4, 60, 22, 1.05, 0.85, 1.6), omple = new THREE.PointLight(0xc9dcf0, 14, 18, 1.5);
focus.castShadow = true; focus.shadow.mapSize.set(2048, 2048); focus.shadow.bias = -0.0006; focus.shadow.normalBias = 0.02; focus.shadow.radius = 4;      /* (2122) de biaix, l'ombra dels nervis feia graons */ focus.shadow.camera.near = 0.3; scene.add(ambient, focus, focus.target, omple);
const art = new AcabatSales(scene, caixes, 'terminal', ['taller', 'serveis', 'canal', 'hangar'], { taller: new THREE.Color(0.95, 0.96, 1), serveis: new THREE.Color(0.92, 0.95, 1), canal: new THREE.Color(0.85, 0.95, 0.95), hangar: new THREE.Color(0.92, 0.95, 1) }); if (!Q.has('gris')) await art.inicia(renderer);

// ================= La cambra de bombes, per dins (caixes a part: l'acabat de la terminal no les amaga) =================
const C0 = 200, C1 = 204, CF = 3.2, CA = 2.3;
const cambra = new Caixes(scene, mon);
{
  const cx = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, c: string, solid = true) => cambra.posa((x0 + x1) / 2, y0, (z0 + z1) / 2, x1 - x0, y1 - y0, z1 - z0, c, { solid });
  const G = 0.25, MUR = '#4b4f54', TERRA = '#3d4145';
  cx(C0, C1, -G, 0, 0, CF, TERRA); cx(C0, C1, CA, CA + G, 0, CF, MUR); cx(C0, C1, 0, CA, -G, 0, MUR); cx(C0, C1, 0, CA, CF, CF + G, MUR); cx(C0 - G, C0, 0, CA, 0, CF, MUR); cx(C1, C1 + G, 0, CA, 0, CF, MUR);
  cx(201.3, 202.7, 0, 1.1, 0, 0.9, '#5b626a');                                                              // la bomba
  cx(201.6, 202.4, 1.1, 2.3, 0.25, 0.55, '#5b626a', false);                                                  // el tub, cap al dipòsit
  cx(C1 - 0.05, C1, 0.12, 0.62, 1.2, 2.0, '#1c1e20', false);                                               // la reixa del canal
  for (let i = 0; i < 6; i++) cx(C1 - 0.08, C1 - 0.04, 0.12, 0.62, 1.24 + i * 0.14, 1.28 + i * 0.14, '#6b7278', false);
  cambra.fes();
}
const PURGA = V(C0 + 0.1, 1.25, 2.1), REIXA = V(C1 - 0.1, 0.4, 1.6), BOMBA = V(202, 0.9, 1.0);
const purga = new THREE.Group(); purga.position.copy(PURGA); purga.rotation.y = Math.PI / 2; scene.add(purga);
const purgaGrisa = peca(scene, new THREE.TorusGeometry(0.2, 0.035, 8, 20), '#c8452e', V(0, 0, 0)); purga.add(purgaGrisa);
// l'acabat (models/cambra.py); amb la G, les caixes grises
const cambraBona = Q.has('gris') ? null : await carregaPeces('cambra', 'hangar', ['hangar', 'roda5']).then((p) => ({ sala: p.hangar, roda: p.roda5 }));
const posaCambra = (bo: boolean): void => { if (!cambraBona) return; cambraBona.sala.visible = cambraBona.roda.visible = bo; purgaGrisa.visible = !bo; for (const m of cambra.malles.values()) m.visible = !bo; };
if (cambraBona) { cambraBona.sala.position.set(C0, 0, 0); scene.add(cambraBona.sala); purga.add(cambraBona.roda); posaCambra(true); }
// la banderola de la plaça (banderola.ts): tapa la reixa en dues files, de punta a punta
const banderolaR = new Banderola(11, 0.2, 0.3), banderola = banderolaR.mesh; banderolaR.aire.value = 0.15;
const TAPA = [V(C1 - 0.13, 0.68, 1.12), V(C1 - 0.13, 0.68, 2.08), V(C1 - 0.11, 0.4, 2.08), V(C1 - 0.11, 0.4, 1.12)]; banderolaR.posa(TAPA, 0.03); banderola.visible = false; scene.add(banderola);
// (1688) la corda de banderoles que embussava la reixa: un manyoc a la reixa, i, a mesura que l'Iri l'estira, per terra, als seus peus (2050: penjada de la bomba, els trossos quedaven a l'aire)
const manyocR = new Banderola(9, 0.17, 0.16), manyoc = manyocR.mesh; manyocR.aire.value = 0.5; scene.add(manyoc);
manyocR.posa([V(C1 - 0.1, 0.5, 1.2), V(C1 - 0.16, 0.34, 1.62), V(C1 - 0.09, 0.56, 1.95), V(C1 - 0.2, 0.22, 1.75), V(C1 - 0.1, 0.42, 1.4), V(C1 - 0.24, 0.12, 1.3)], 0.12);
const TERRA_C = 0.045, ESTESA = [[V(C1 - 0.16, 0.2, 1.5), V(203.6, TERRA_C, 1.3), V(203.25, TERRA_C, 1.02), V(202.9, TERRA_C, 1.3)], [V(202.9, TERRA_C, 1.3), V(202.62, TERRA_C, 1.75), V(202.95, TERRA_C, 2.1), V(203.3, TERRA_C, 1.95)], [V(203.3, TERRA_C, 1.95), V(203.55, TERRA_C, 2.3), V(203.2, TERRA_C, 2.62), V(202.7, TERRA_C, 2.5)]];
const estesa = ESTESA.map((l) => { const b = new Banderola(7, 0.17, 0.17); b.aire.value = 0.1; b.posa(l, 0.02, undefined, TERRA_C); b.mesh.visible = false; scene.add(b.mesh); return { b, l, k: 1 }; });
// (1887) el tros que surt ara de la reixa, fins a les mans de l'Iri
const filR = new Banderola(7, 0.17, 0.17), fil = filR.mesh; filR.aire.value = 0.1; fil.visible = false; scene.add(fil); const BOCA = V(C1 - 0.12, 0.42, 1.55);
// (1688) la palanca de la bomba, per fer-la anar a mà: el suport, la barra i el mànec de fusta
const PAL = V(201.78, 0.78, 0.74), palanca = new THREE.Group(); palanca.position.copy(PAL); palanca.rotation.x = -0.45; scene.add(palanca);
{ const base = new THREE.Group(); base.position.copy(PAL); scene.add(base); vesteix('metall', [{ nom: 'palancaBase', pare: base, grisos: [] }, { nom: 'palanca', pare: palanca, grisos: [] }], 'trastos'); }
/** (2177) Surt de la reixa i cau: una paràbola que s'eixampla fins al terra, i no un con recte. */
const raigG = (() => { const g = new THREE.CylinderGeometry(0.07, 0.17, 0.85, 20, 18, true).rotateZ(-Math.PI / 2), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const u = 0.5 - p.getX(i) / 0.85; p.setY(i, p.getY(i) * (1 - 0.3 * u) - 0.5 * u * u); } g.computeVertexNormals(); return g; })();
const raig = new THREE.Mesh(raigG, dollMat('x', -3, 0.7)); raig.position.set(C1 - 0.38, 0.36, 1.6); raig.visible = false; scene.add(raig);
const toC = uniform(new THREE.Color('#2e4a45'));
const aiguaC = new THREE.Mesh(new THREE.PlaneGeometry(C1 - C0, CF), aiguaDins({ x0: C0, x1: C1, z0: 0, z1: CF, fons: 0, sostre: 2.6, llums: [[(C0 + C1) / 2, 1.5, 0.6, 0.14]], suau: 0.1, corre: 0.2, to: toC.mul(0.6) as any, claror: 0.4 }));
aiguaC.rotation.x = -Math.PI / 2; aiguaC.position.set((C0 + C1) / 2, 0.15, CF / 2); scene.add(aiguaC);

// ---- Al moll 4: el quadre del moll, al pal del peu de l'escala de la passarel·la (es repinta) ----
const xi = MOLLS[MOLL_IRI]; let plaquaQ: THREE.Mesh | null = null;
function pintaQ(t: string): void { if (plaquaQ) scene.remove(plaquaQ); plaquaQ = placa(scene, t, V(xi + 4.42, 1.5, 11.53), 1.1, 0.72, { fons: '#20262a', tinta: '#d8e6c8' }); }
const QUADRE = V(xi + 4.42, 1.1, 12.2);
// el rètol del costat del quadre (terminal/sales.ts): la resposta del paper, a la vista des del primer dia
// les reixes del terra de l'hangar: quan la Guarda 2 descarrega, n'hi surt aigua, a estones; a dins, la Vet no pot córrer
const REIXES = [V(114, 0, 13.8), V(105.5, 0, 12.6), V(98, 0, 9.0)].map((p, i) => {
  vesteix('nimbus', [{ nom: 'reixaTerra', pare: scene, pos: p, grisos: [] }], 'trastos');
  const j = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.42, 1, 28, 10, true), dollMat('y', 2.2)); j.position.copy(p); j.visible = false; scene.add(j);
  return { p, j, fase: i * 1.1 };
});
const ombraCanal = ombra(scene, false, false, 'a'); ombraCanal.scale.setScalar(1.06); ombraCanal.position.set(86.4, 1.06, 0.06); ombraCanal.visible = false;      // (2178) una silueta, i no un rectangle

// ---- Les dues ----
const NOMES = (Q.get('inici') ?? '') as 'cambra5' | 'embus5' | 'purga5' | 'cursa5' | 'bomba5' | 'trobada5' | 'paper5' | '';
const DESA = !Q.has('inici'); if (Q.has('nou')) esborraHangar(); const PARTIDA = DESA ? llegeixHangar() : null;
const vet = new Bruna(mon, 'vet'), iri = new Bruna(mon, 'iri-real');
const fakeAtm = { solDir: uniform(V(0.2, 0.9, 0.4).normalize()), solColor: uniform(new THREE.Color(1, 0.9, 0.75)), horitzo: uniform(new THREE.Color('#8d98a0')), zenit: uniform(new THREE.Color('#3c4248')) } as never;
await vet.inicia(scene, PARTIDA ? foraGuarda(V(...PARTIDA.vet.pos)).add(V(0, 0.05, 0)) : NOMES === 'trobada5' || NOMES === 'paper5' ? V(xi, 0.05, 13.7) : NOMES === 'cursa5' ? V(xi + 0.5, 0.05, 13.6) : V(xi + 1.6, 0.05, 12.4)); vet.aDins = true; vet.rumb = Math.PI;
await iri.inicia(scene, PARTIDA ? V(...PARTIDA.iri.pos).add(V(0, 0.05, 0)) : V(202.6, 0.05, 2.2)); iri.aDins = true; iri.rumb = Math.PI;
{ const v = new VetReal(); v.posaGrisa(true); await v.inicia(vet, fakeAtm, renderer); }      // (amb la granota grisa del 41: 1485)
{ const m = new IriReal(); m.casc = true; await m.inicia(iri, fakeAtm, renderer); }      // (havia quedat dins del comentari de dalt: l'Iri sortia sense materials; 1516)


// ---- L'estat ----
const e = {
  fase: (NOMES === 'paper5' ? 'paper' : NOMES === 'trobada5' ? 'nivell' : NOMES === 'bomba5' ? 'roda' : NOMES === 'embus5' ? 'buida' : NOMES === 'cursa5' ? 'precinte' : NOMES === 'purga5' ? 'purgaV' : 'proleg') as Fase,
  qui: (NOMES === 'bomba5' || NOMES === 'embus5' || NOMES === 'trobada5' || NOMES === 'paper5' || NOMES === 'cursa5' ? 'vet' : NOMES === 'purga5' ? 'vet' : 'iri') as Qui,
  /** L'aigua a la cambra (m) i el que en diu el quadre. */
  h: NOMES === 'bomba5' ? 0.8 : NOMES === 'embus5' ? 0.15 : NOMES ? 0 : 0.15, nivell: NOMES && NOMES !== 'embus5' ? 0 : 40, oberta: NOMES !== '',
  /** Les estirades a la corda de la reixa (3) i els cops de la bomba (42). */
  estirades: NOMES && NOMES !== 'embus5' && NOMES !== 'cambra5' ? 3 : 0, cops: 0, h0: 0,
  tapada: NOMES === 'bomba5', tapaT: 0, porta: 0 as number, portaT: -1, voltes: 0, voltes0: 0, roda: 0, compta: 0, tard: 0, tardT: 0,
  trams: {} as Partial<Record<Tram, number>>, t: 0, tTram: 0,
};
const fet = new Set<string>(), un = (id: string, f: () => void) => { if (!fet.has(id)) { fet.add(id); f(); } };
const L = (...ids: Linia[]) => veus.diu(...ids), C = (...ids: Linia[]) => void veus.comenta(...ids);
let ocupada = false, negre = false, acabat = false;
/** Fins que `ocupada` s'acaba, tampoc no camina. */
let clavada = false;
/** La pinça de tallar, a la mà de la Vet. La boca, endavant. */
const pincaMa = new ALaMa(scene, fePinca(), 0.13, Math.PI / 2);
/** La porta de l'escotilla de la Guarda 3: 0 tancada, 1 oberta (s'aplica cada fotograma: el model arriba tard). */
let portaEsc = 0;
const acabaTram = (n: Tram) => { if (e.trams[n] === undefined) { statsTram('hangar', n); e.trams[n] = e.t - e.tTram; e.tTram = e.t; } };
const actiu = () => (e.qui === 'vet' ? vet : iri);
pintaQ(e.nivell ? nivellQ(40) : nivellQ(0));

/** El tall: a negre, l'altra, i torna la llum. */
async function canvi(q: Qui, aLesFosques?: () => void): Promise<void> {
  negre = true; await espera(0.7); aLesFosques?.(); e.qui = q; snap = true; await espera(0.15); negre = false;
}

// ---- Les tecles ----
// (1622) els recordatoris (recordatori.ts): si fa estona que no avança i és lluny del que diu la Q, qui es controla es recorda el pla
const ON_PISTA: Partial<Record<keyof typeof T.pistes, () => THREE.Vector3>> = {
  'ha-quadre': () => QUADRE, 'ha-buida': () => QUADRE, 'ha-tornaq': () => QUADRE, 'ha-embus': () => REIXA, 'ha-bomba': () => BOMBA, 'ha-comporta': () => s.comportes[MOLL_IRI].roda.position, 'ha-purga': () => PURGA,
  'ha-precinte': () => s.ESCOTILLA, 'ha-reixa': () => REIXA, 'ha-cursa': () => s.comportes[MOLL_IRI].roda.position, 'ha-volta': () => ESCALA,
  'ha-roda': () => s.comportes[MOLL_IRI].roda.position, 'ha-final': () => s.ESCOTILLA, 'ha-final0': () => QUADRE, 'ha-paper': () => QUADRE, 'ha-paper0': () => QUADRE, 'ha-comporta2': () => s.comportes[MOLL_IRI].roda.position,
};
const recorda = Q.has('bot') ? null : new Recordatori({
  acte: () => (e.fase === 'final' || e.fase === 'surt' ? null : grupDe(pista())), fita: () => `${e.fase}|${e.qui}|${pista()}|${fet.size}`, pos: () => actiu().pos, vet: () => e.qui === 'vet',
  objectiu: () => { const p = pista(); return p ? { text: p, on: ON_PISTA[p]?.() ?? null } : null; },
  ocupat: () => ocupada || negre || acabat || !!cine || tempsJoc() < pistaFi || document.body.classList.contains('targeta'),
  // (1895) a la cambra tot és a tocar: compta l'estona i prou, i només la frase que és certa ara
  lluny: () => (e.qui === 'iri' ? 0 : null),
  versio: (id) => (!/-(que|on)-i$/.test(id) || (id.startsWith('rc-hcursa') ? e.fase === 'tapa' : id.includes('-que-') ? e.fase === 'embus' : e.fase === 'purga') ? id : null),
}, veus, DESA);
const tecles = new Set<string>(); let bloqMaj = false, accio: Accio | null = null, pistaFi = 0, pistaDe: keyof typeof T.pistes | null = null;
const potTocar = (x: Accio) => x.qui === e.qui && x.si() && !ocupada && !negre && e.fase !== 'final' && e.fase !== 'surt' && Math.hypot(x.on.x - actiu().pos.x, x.on.z - actiu().pos.z) < x.abast && Math.abs(x.on.y - actiu().pos.y - 1) < 1.6;
/** (2026-12-30) On va la mà, quan la cosa no és al punt de l'acció (que és on posar-se per fer-la): sense això, tocava l'aire a mig metre. És 9 cm davant de la superfície: el canell hi va i els dits hi arriben. */
const MANS: Record<string, THREE.Vector3> = {
  quadre: V(QUADRE.x, 1.35, 11.62), precinte: s.ESCOTILLA.clone().setZ(9.63),
};
const toca = (id?: string): boolean => {      // (1390) amb la E, primer s'acosta a l'element (Bruna.acosta); les proves (amb `id`), de seguida
  const x = id ? accions.find((k) => k.id === id && potTocar(k)) : accio; if (!x) return false; const f = familia(x.nom()), fes = () => { if (!potTocar(x)) return; so.accio(f); x.fes(); }, lloc = x.lloc?.(); veus.tocat = x.id + ':' + x.nom(); if (x.id === 'precinte' && (e.fase === 'precinte' || e.fase === 'nivell')) pincaMa.ensenya(4, true);
  if (lloc) { actiu().vesI(lloc, fes); return true; }
  actiu().acosta(MANS[x.id] ?? x.on, fes, id ? 9 : Math.min(0.7, x.abast * 0.5), f); return true;      // (1882) `fes`, quan la mà hi arriba
};
for (const n of ['keydown', 'keyup', 'mousemove'] as const) window.addEventListener(n, (v) => { bloqMaj = v.getModifierState('CapsLock'); });
window.addEventListener('keydown', (v) => {
  engega(); tecles.add(v.code); if (v.repeat) return;
  if (v.code === 'KeyE' && !((e.fase === 'cursa' || e.fase === 'roda') && accio?.id === 'comporta' + MOLL_IRI && toca())      /* (a la cursa, la roda gira encara que parlin) */ && !(veus.retoca(accio ? accio.id + ':' + accio.nom() : null) && toca()) && !veus.avanca()) toca();      /* (1563) durant un comentari, la E torna a tocar */ if (v.code === 'Enter') veus.avanca();
  const n = /^(?:Digit|Numpad)([1-9])$/.exec(v.code); if (n) veus.numero(Number(n[1]));
  if (v.code === 'Escape') pistaFi = 0;
  if (v.code === 'KeyG' && Q.has('dbg')) { art.canvia(); posaCambra(!cambraBona?.sala.visible); }
  if (v.code === 'KeyQ') { recorda?.activitat(); const p = pista(); if (tempsJoc() < pistaFi) pistaFi = 0; else if (p) { el('pista').textContent = T.pistes[p]; pistaFi = tempsJoc() + 7000; pistaDe = p; } }
});
window.addEventListener('keyup', (v) => tecles.delete(v.code)); window.addEventListener('blur', () => tecles.clear());
renderer.domElement.addEventListener('mousedown', () => { engega(); veus.avanca(); });
window.addEventListener('resize', () => { camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); renderer.setSize(innerWidth, innerHeight); });

const accions: Accio[] = [];
const a = (id: string, qui: Qui, nom: Accio['nom'], on: THREE.Vector3, si: () => boolean, fes: () => void, abast = 1.4, lloc?: Accio['lloc']) => accions.push({ id, qui, nom, on, abast, si, fes, lloc });

// ================= Pròleg · Quaranta (l'Iri) =================
/** (2073) L'ampolla del vestit és buida: l'Iri es treu el casc de cara a la càmera, i a les fosques el penja, encès, de la canonada de la cantonada. Ja no se'l torna a posar. */
const PENJAT = V(C0 + 0.74, 1.6, 0.3), PENJAT_A = V(C0 + 1.75, 0.65, 2.3);
const corretja = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V(0, 0.15, 0), V(-0.03, 0.28, -0.1), V(0, 0.45, -0.21), V(0.03, 0.28, -0.13)], true), 32, 0.009, 6, true), new THREE.MeshStandardNodeMaterial({ color: new THREE.Color('#2b2a28'), roughness: 0.8 }));
corretja.position.copy(PENJAT); corretja.castShadow = true; corretja.visible = false; scene.add(corretja);
function penjaCasc(): void { iri.casc = null; iri.cascA = { p: PENJAT, rumb: Math.atan2(PENJAT_A.x - PENJAT.x, PENJAT_A.z - PENJAT.z), inclinat: 0.3 }; corretja.visible = true; }
async function proleg(): Promise<void> {
  ocupada = true; iri.teletransporta(V(202.6, 0.05, 2.2)); iri.rumb = Math.PI; cine = { pos: V(202.95, 1.62, 0.55), mira: V(202.62, 1.32, 2.2), fov: 48 }; snap = true; await espera(1.2);
  iri.casc = 0; { const t0 = tempsJoc(); while (tempsJoc() - t0 < 3400) { iri.casc = (tempsJoc() - t0) / 3400; await espera(0.02); } } iri.casc = 1; so.cop(900, 0.15, 0.2); await espera(0.5);
  await L('ha-p0'); await espera(0.5); await L('ha-p1', 'ha-p2', 'ha-p3', 'ha-p4'); await espera(0.4);
  e.fase = 'quadre'; await canvi('vet', () => { cine = null; penjaCasc(); }); ocupada = false;
}

// ================= Acte 1 · Buidar =================
/** (2022) El quadre es llegeix de cara: la Vet s'hi posa al davant, a un costat, i la càmera els mira tots dos. */
const DAVANT_Q = V(xi + 3.35, 0.05, 12.25);
function davantQuadre(): void { vet.teletransporta(DAVANT_Q); vet.rumb = Math.atan2(QUADRE.x - DAVANT_Q.x, 11.53 - DAVANT_Q.z); }
function llegeixQuadre(...l: Linia[]): void { void (async () => {
  ocupada = clavada = true; davantQuadre(); cine = { pos: V(QUADRE.x - 0.25, 1.85, QUADRE.z + 2.3), mira: V(QUADRE.x - 0.5, 1.35, 11.6), fov: 46 }; snap = true; await L(...l); cine = null; snap = true; ocupada = false; })(); }
a('quadre', 'vet', () => 'haQuadre', QUADRE, () => true, () => {
  if (e.fase === 'quadre') { llegeixQuadre('ha-quadre', 'ha-quadre-v'); e.fase = 'comporta'; return; }
  if (e.fase === 'purgaV') { void purgaV(); return; }
  if (e.fase === 'nivell') { fet.add('q3'); llegeixQuadre('ha-quadre3', 'ha-quadre3-v'); return; }
  if (e.fase === 'paper') { void motiu(); return; }
  if (['tapa', 'cursa', 'roda', 'bomba'].includes(e.fase)) { if (e.fase === 'cursa') C('ha-quadre1', 'ha-quadre1-v'); else llegeixQuadre('ha-quadre1', 'ha-quadre1-v'); return; }      // (1878) després de la purga, la placa diu que no hi ha pressió
  llegeixQuadre(e.nivell > 0 ? 'ha-quadre' : e.fase === 'precinte' ? 'ha-pg5' : 'ha-quadre0');
}, 1.5);
a('precinte', 'vet', () => 'haPrecinte', s.ESCOTILLA, () => e.fase !== 'paper', () => {
  if (e.fase === 'precinte') { void sirena(); return; }
  if (e.fase === 'nivell') { void final(); return; }
  C('ha-pr-no');
}, 1.6);
/** (1886) Fer girar una roda: les dues mans a dalt l'acompanyen un tros, tornen enrere i hi tornen (`n` tirades). Si se'n va, la deixa anar. */
const TIRADA = 1.1, DURA = 0.5, TORNA = 0.28, sua = (k: number) => THREE.MathUtils.smoothstep(k, 0, 1);
let gir: { qui: Bruna; o: THREE.Object3D; r: number; n: number; sentit: number; t: number; de: number; fet: () => void } | null = null;
function giraRoda(qui: Bruna, o: THREE.Object3D, r: number, n: number, sentit = 1): Promise<void> {
  if (gir?.o === o && gir.sentit === sentit) { gir.n += n; return Promise.resolve(); }      // (una altra tirada, sense deixar-la)
  if (gir) { const g = gir; gir = null; g.fet(); }      // (cap a l'altra banda: comença d'on és)
  return new Promise((fet) => { gir = { qui, o, r, n, sentit, t: 0, de: o.rotation.z, fet }; });
}
function pasRoda(dt: number): void {
  const g = gir; if (!g) return; const c = g.o.getWorldPosition(new THREE.Vector3()), eix = V(Math.sin(g.o.rotation.y), 0, Math.cos(g.o.rotation.y)), lloc = c.clone().addScaledVector(eix, 0.62);
  if (g.qui !== actiu() || Math.hypot(c.x - g.qui.pos.x, c.z - g.qui.pos.z) > 1.15) { g.qui.agafat = null; gir = null; g.fet(); return; }
  g.t += dt; const i = Math.min(g.n - 1, Math.floor(g.t / (DURA + TORNA))), f = g.t - i * (DURA + TORNA), k = sua(f / DURA), torna = sua((f - DURA) / TORNA);
  g.o.rotation.z = g.de + g.sentit * (i + k) * TIRADA; const ang = g.sentit * TIRADA * (0.5 - k + torna);
  g.qui.arrossega(lloc, dt); g.qui.giraCap(g.o.rotation.y + Math.PI, 6); g.qui.agafat = c.addScaledVector(eix, 0.02 + 0.05 * Math.sin(Math.PI * torna)).add(V(eix.z, 0, -eix.x).multiplyScalar(Math.sin(ang) * g.r)).setY(c.y + Math.cos(ang) * g.r);
  if (i === g.n - 1 && f >= DURA * 0.92 && e.fase === 'roda' && e.roda < 4 && g.o === s.comportes[MOLL_IRI].roda && tecles.has('KeyE') && !movent()) { tiraRoda(); return; }
  if (i === g.n - 1 && f >= DURA) { g.qui.agafat = null; gir = null; g.fet(); }
}
// les comportes del canal: la del moll 4 és la bona; les altres, no. (1895) Es proven totes amb el mateix nom; la bona, un cop oberta, ja no es toca
const obrible = () => e.fase === 'comporta' && !e.oberta;
s.comportes.forEach((c, i) => a('comporta' + i, 'vet', () => (i === MOLL_IRI && (e.fase === 'roda' || e.fase === 'cursa') ? 'haRoda' : obrible() ? 'haProva' : 'teComporta'), c.roda.position,
  () => i !== MOLL_IRI || obrible() || ['quadre', 'cursa', 'roda'].includes(e.fase), () => {
    if (i !== MOLL_IRI) { C('ha-c-no'); return; }
    if (e.fase === 'quadre') { C('ha-c-4'); return; }
    if (obrible()) { e.oberta = true; so.to(220, 160, 1.2, 0.1); void giraRoda(vet, c.roda, 0.24, 2); void comptador(); return; }
    if (e.fase === 'cursa' || e.fase === 'roda') tiraRoda();
  }, 1.3));      // (amb 0,9, en plena cursa, costava trobar el punt: 1518)
/** Una tirada a la roda del moll 4, a la cursa. (2046) Amb la E mantinguda, pasRoda en fa una darrere l'altra, fins que és tancada. */
function tiraRoda(): void { e.fase = 'roda'; e.roda++; so.to(220, 160, 0.8, 0.1); void giraRoda(vet, s.comportes[MOLL_IRI].roda, 0.24, 1, -1); if (e.roda === 1) C('ha-roda'); if (e.roda >= 4) void tancada(); }
let demana: 'ha-comptador' | 'ha-paper' | null = null;
async function comptador(): Promise<void> {
  ocupada = clavada = true; await espera(1.4); so.to(880, 700, 0.4, 0.12); await espera(0.5);
  demana = 'ha-comptador'; await L('ha-c-k'); const r = await veus.tria('ha-t-moment', 'ha-t-torna', 'ha-t-rev'); demana = null;      // (1710) ara la revisora és ella: la fórmula de sempre va bé, i la frase d'ells, també
  if (r !== 'ha-t-rev' && r !== 'ha-t-torna') { await L('ha-c-mal'); e.oberta = false; void giraRoda(vet, s.comportes[MOLL_IRI].roda, 0.24, 2, -1); ocupada = false; return; }
  await L(r === 'ha-t-torna' ? 'ha-c-ok2' : 'ha-c-ok'); ocupada = false; C('ha-c-v'); e.fase = 'buida';
}
// la purga: el quadre ho diu, i l'Iri ho fa
/** (1573) Quan la cambra s'ha buidat, l'Iri llegeix el quadre de dins per la ràdio: la Vet no ha de tornar del canal al quadre del moll 4 per saber-ho. */
async function purgaDins(): Promise<void> { while (ocupada || veus.parlant) await espera(0.2); if (e.fase !== 'purgaV') return; ocupada = true; await L('ha-baixa', 'ha-pg0', 'ha-pg1', 'ha-pg2', 'ha-pg3'); ocupada = false; e.fase = 'purga'; await canvi('iri'); }
/** (1688) A mitges, l'aigua s'atura: la reixa és embussada per una corda de banderoles de la plaça. L'Iri l'estira (mantenir E, tres cops) i es buida del tot. */
async function embus(): Promise<void> {
  while (ocupada || veus.parlant) await espera(0.2); if (e.qui === 'iri') return; ocupada = true; await L('ha-e1', 'ha-e1b'); iri.teletransporta(V(202.4, 0.05, 1.35)); iri.rumb = Math.PI / 2; await canvi('iri');      // (2024: al costat de la bomba, que no tapi la reixa)
  ocupada = false; await L('ha-e2');
}
/** (1887) La corda i la reixa, mantenint la E: res no compta fins que l'Iri hi té les mans (`mans`). `posant`: el tros que ha sortit, que va a parar damunt de la bomba. */
let estT = 0, mans: 'corda' | 'tapa' | null = null, posant = -1, posantK = 1;
const alaReixa = V(C1 - 0.78, 0, 1.6), DURA_EST = 1.4, DURA_TAPA = 1.6, maIri = V(0, 0, 0);
const movent = () => ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].some((k) => tecles.has(k));
/** Un tros de camí, des del començament: fins on ha arribat la banderola que s'estén. */
function camiFins(l: THREE.Vector3[], k: number): THREE.Vector3[] {
  let falta = k * l.reduce((t, p, i) => (i ? t + p.distanceTo(l[i - 1]) : 0), 0); const r = [l[0]];
  for (let i = 1; i < l.length; i++) { const d = l[i].distanceTo(l[i - 1]); if (falta <= d) { r.push(l[i - 1].clone().lerp(l[i], Math.max(0.01, falta / d))); return r; } r.push(l[i]); falta -= d; } return r;
}
function pasReixa(dt: number): void {
  const seva = e.qui === 'iri' && !ocupada && !negre, prem = tecles.has('KeyE') && !movent(), tb = iri.tiba;
  if (mans && (!seva || !prem || e.fase !== (mans === 'corda' ? 'embus' : 'tapa'))) mans = null;
  // (mantinguda, després d'un tros agafa el següent)
  if (seva && prem && !mans && !iri.anant && !veus.parlant && posant < 0 && e.fase === 'embus' && accio?.id === 'reixa') toca();
  // l'estirada: les mans, de la reixa al pit, i el cos enrere; la corda que en surt, entre la reixa i les mans
  if (mans === 'corda') { if (!veus.parlant) estT += dt; } else estT = Math.max(0, estT - dt * 2);
  if (mans === 'tapa') e.tapaT += dt; else if (!e.tapada) e.tapaT = Math.max(0, e.tapaT - dt * 2);
  const k = sua(estT / DURA_EST), aguanta = e.tapada && e.fase === 'tapa', kT = e.tapada ? 1 : clamp(e.tapaT / DURA_TAPA, 0, 1), pit = iri.pos.clone().add(V(Math.sin(iri.rumb) * 0.3, 1.02, Math.cos(iri.rumb) * 0.3)), posa = camiFins(TAPA, kT);
  if (mans || aguanta) { iri.arrossega(alaReixa, dt); iri.giraCap(Math.PI / 2, 6); }
  iri.ajupida = e.qui === 'iri' ? mans === 'tapa' || aguanta : iri.ajupida && e.fase === 'cursa';
  if (mans === 'corda') { tb.on.copy(BOCA).add(V(-0.12, 0.12, 0)).lerp(pit, k); tb.enrere = k; } else if (mans === 'tapa' || aguanta) { tb.on.copy(aguanta ? V(C1 - 0.15, 0.55, 1.6) : posa[posa.length - 1]); tb.enrere = 0; }
  tb.w = clamp(tb.w + (mans || aguanta ? dt : -dt) * 4, 0, 1);
  iri.os('R Hand')?.getWorldPosition(maIri);
  fil.visible = estT > 0.05 && e.estirades < 3; if (fil.visible) filR.posa([BOCA, BOCA.clone().lerp(maIri, k)], 0.06, undefined, TERRA_C);
  // el tros que ja ha sortit: de les mans a terra; i per tapar la reixa, al revés, un darrere l'altre
  if (posant >= 0) { posantK = Math.min(1, posantK + dt / 0.9); if (posantK >= 1) posant = -1; }
  estesa.forEach((x, i) => {
    const v = kT > 0 ? 1 - clamp(kT * 3 - (2 - i), 0, 1) : i === posant ? sua(posantK) : 1; x.b.mesh.visible = e.estirades > i && !e.tapada && v > 0;
    if (x.b.mesh.visible && (v < 1 || x.k < 1)) x.b.posa(x.l.map((p, j) => BOCA.clone().lerp(maIri, j / (x.l.length - 1)).lerp(p, v)), 0.06 - 0.04 * v, undefined, TERRA_C); x.k = v;
  });
  banderola.visible = kT > 0.03; if (banderola.visible && kT !== tapaK) { banderolaR.posa(posa, 0.03); tapaK = kT; }
  if (mans === 'corda' && estT >= DURA_EST) { mans = null; tecles.delete('KeyE'); void estirada(); } else if (mans === 'tapa' && e.tapaT >= DURA_TAPA) { mans = null; void tapada(); }
}
let tapaK = -1;
async function estirada(): Promise<void> {
  const n = ++e.estirades; estT = 0; posant = n - 1; posantK = 0; so.cop(320, 0.25, 0.3); so.to(240, 420, 0.5, 0.08); so.gota(1); iri.allarga(V(202.95, 0.5, 1.45), 'agafa');
  if (n === 1) C('ha-e3'); else if (n === 2) C('ha-e4', 'ha-e5'); if (n < 3) return;
  ocupada = true; so.to(300, 90, 1.6, 0.16); await L('ha-e6', 'ha-e7'); while (e.h > 0) await espera(0.1); pintaQ(nivellQ(0));
  await L('ha-baixa', 'ha-pg0', 'ha-pg1', 'ha-pg2', 'ha-pg3'); ocupada = false; e.fase = 'purga';
}
async function purgaV(): Promise<void> { ocupada = true; await L('ha-quadre0', 'ha-pg1', 'ha-pg2', 'ha-pg3'); ocupada = false; e.fase = 'purga'; await canvi('iri'); }
a('purga', 'iri', () => 'haPurga', PURGA, () => e.fase === 'purga', () => void (async () => {
  ocupada = true; so.to(180, 120, 1.8, 0.08); await giraRoda(iri, purga, 0.2, 3); so.to(2400, 1800, 2.2, 0.08); await espera(1.2);
  await L('ha-pg4'); pintaQ(RH.sensePressio); await L('ha-pg4b', 'ha-pg4c'); acabaTram('buidar'); ocupada = false; e.fase = 'precinte'; await canvi('vet');
})(), 1.3);
a('reixa', 'iri', () => (e.fase === 'embus' ? 'haEstira' : e.fase === 'tapa' && !e.tapada ? 'haTapa' : 'haReixa'), REIXA, () => !e.tapada && !(e.fase === 'embus' && e.estirades >= 3), () => {
  if (e.fase === 'embus') { if (posant < 0) mans = 'corda'; } else if (e.fase !== 'tapa') C('ha-i-reixa'); else { mans = 'tapa'; un('butxaca', () => C('ha-i-banderoles')); }
}, 1.4);
a('bomba', 'iri', () => (e.fase === 'bomba' ? 'haBombar' : 'haBomba'), BOMBA, () => e.fase !== 'tapa' && e.fase !== 'embus', () => { if (e.fase === 'bomba') bombeja = true; else C('ha-i-bomba'); }, 1.4, () => (e.fase === 'bomba' ? BOMBANT : null));
// (1688) la bomba a mà: cada E és un cop avall i un amunt, i mantenint-la va sola, més a poc a poc. Quaranta-dos cops, i para.
const BOMBANT = V(PAL.x, 0, 1.68), COPS = 42; let bombeja = false, copT = -1, copD = 0.8, agafaT = 0;
const DIUEN: Record<number, Linia[]> = { 2: ['ha-b5', 'ha-b6'], 14: ['ha-b7', 'ha-b8'], 32: ['ha-b9'], 40: ['ha-b10'] };
function bomba(dt: number): void {
  if (e.fase !== 'bomba' || e.qui !== 'iri' || ocupada || negre) { bombeja = false; if (agafaT) iri.agafat = null; agafaT = 0; return; }
  // (1887) l'agafa quan ja hi és davant, i no comença a baixar fins que hi té les mans; si se'n va, la deixa anar
  const hiEs = Math.hypot(BOMBANT.x - iri.pos.x, BOMBANT.z - iri.pos.z) < 0.3, prem = bombeja || tecles.has('KeyE') && accio?.id === 'bomba';
  if (movent() && !iri.anant) bombeja = false; else if (prem && !hiEs && !iri.anant && !movent()) iri.vesI(BOMBANT, () => {});      // (la E, mantinguda des d'abans)
  if (hiEs && (copT >= 0 || !movent()) && (prem || agafaT > 0)) { agafaT += dt; iri.arrossega(BOMBANT, dt); iri.giraCap(Math.PI, 6); iri.agafat = palanca.localToWorld(V(0, 0, 0.49)); } else { if (agafaT) iri.agafat = null; agafaT = 0; }
  if (copT < 0) {
    if (agafaT < 0.28 || e.cops >= COPS || !prem) return;
    copD = bombeja ? 1.15 : 1.4; bombeja = false; copT = 0; if (!e.cops) e.h0 = e.h; so.cop(120, 0.22, 0.3); so.to(140, 70, 0.35, 0.12);
  }
  const abans = copT; copT += dt / copD; if (abans < 0.5 && copT >= 0.5) { so.cop(180, 0.12, 0.2); so.gota(0.7); }
  palanca.rotation.x = -0.45 + Math.sin(Math.min(1, copT) * Math.PI) * 0.75; e.h = e.h0 + (0.05 - e.h0) * Math.min(1, (e.cops + 2 * Math.min(1, copT)) / COPS);
  if (copT < 1) return; copT = -1; e.cops += 2; const d = DIUEN[e.cops]; if (d) C(...d); if (e.cops >= COPS) void bombada();
}
async function aBombar(): Promise<void> { ocupada = true; e.fase = 'bomba'; await canvi('iri'); await L('ha-b1', 'ha-b2', 'ha-b3', 'ha-b4'); ocupada = false; }
async function bombada(): Promise<void> {
  ocupada = true; while (veus.parlant) await espera(0.1); so.cop(90, 0.6, 0.4); await L('ha-b11', 'ha-b12'); e.fase = 'nivell'; acabaTram('cursa'); pintaQ(RH.obrir); await canvi('vet'); ocupada = false;
}

// ================= Acte 2 · No espera mai =================
const g2 = { y: GUARDA_Y + 14, baixa: false, descarrega: false };
async function sirena(): Promise<void> {
  ocupada = true; pincaMa.ensenya(0.9); e.fase = 'tapa';
  for (let i = 0; i < 4; i++) { so.to(520, 330, 0.6, 0.12); await espera(0.7); }
  g2.baixa = true; so.to(60, 120, 4, 0.2); await espera(4.2); g2.descarrega = true;
  await L('ha-s-k', 'ha-s1', 'ha-s2'); ocupada = false; await canvi('iri');
}
/** L'Iri ha tapat la reixa: ho diu, i torna la Vet, que ha de córrer. La porta del canal es comença a tancar. */
async function tapada(): Promise<void> {
  e.tapada = true; ocupada = true; await L('ha-t1', 'ha-t2', 'ha-t3', 'ha-t4'); ocupada = false;
  e.fase = 'cursa'; await canvi('vet'); e.portaT = 0; C('ha-porta-k'); e.compta = 0;
}
/** Quant queda obert (m) sota la porta del pas del canal, segons `e.porta` (0–1); i si ja és massa baixa per passar-hi. */
const OBERT = (p: number) => p < 0.85 ? 2.8 - p / 0.85 : 1.8 * (1 - (p - 0.85) / 0.15), baixa = (p: number) => p > 0.86;
// si la porta s'ha tancat: la volta llarga, per la passera de dalt (temps, i l'aigua que puja)
const ESCALA = V(92.75, 1.2, 2.55);
a('volta', 'vet', () => 'haVolta', ESCALA, () => e.fase === 'cursa' && baixa(e.porta) && actiu().pos.x > 92, () => void (async () => {
  ocupada = true; await L('ha-porta-t'); negre = true; await espera(1.2); e.voltes++; vet.teletransporta(V(89.2, 0.05, 5)); vet.rumb = -Math.PI / 2; snap = true; await espera(0.4); negre = false; ocupada = false;
})(), 3.2);
async function tancada(): Promise<void> {
  ocupada = true; e.fase = 'bomba'; while (gir) await espera(0.05); so.cop(180, 0.3, 0.4); await espera(0.6); if (e.tard >= 2) { await L('ha-rt1'); await espera(2.4); await L('ha-rt2'); await espera(1.8); await L('ha-rt3', 'ha-r2'); } else await L('ha-r1', 'ha-r2'); e.portaT = -1; e.porta = 0; await aBombar();
}
async function final(): Promise<void> {
  ocupada = true; e.fase = 'final';
  // (1779) el quadre, abans de tallar: si no se l'ha mirat, el mira ara
  if (!fet.has('q3')) { fet.add('q3'); cine = { pos: V(QUADRE.x - 0.5, 1.75, QUADRE.z + 2.1), mira: V(QUADRE.x, 1.5, QUADRE.z), fov: 45 }; snap = true; await L('ha-quadre3', 'ha-quadre3-v'); cine = null; snap = true; }
  pincaMa.ensenya(20); await L('ha-fi1', 'ha-fi2');
  // (1887) el talla quan la mà hi arriba, i el precinte cau (el rètol de la barana ja no hi és al pla següent)
  vet.allarga(MANS.precinte, 'agafa'); await espera(MA + 0.05); so.cop(700, 0.25, 0.4); pincaMa.ensenya(1.4); { const p = s.precinte, y = p.position.y, t0 = tempsJoc(); for (let t = 0; t < 0.6; t = (tempsJoc() - t0) / 1000) { p.position.y = y - 4.9 * t * t; p.rotation.z = -2.4 * t; await espera(0.01); } p.visible = false; p.position.y = y; p.rotation.z = 0; } await espera(0.4); s.retolPrecinte.visible = false;
  await trobada();
  await paper();
}

// ================= Acte 3 · La trobada (una escena: no s'hi ha de fer res) =================
/** Si hi ha pla de cinema, la càmera no segueix ningú. `llumCasc`: la llum del casc de l'Iri des de dins de l'escotilla; `cares`: la conversa a la
 *  passarel·la, amb la llum del moll de cara a totes dues. */
let cine: { pos: THREE.Vector3; mira: THREE.Vector3; fov: number } | null = null, llumCasc: 'escotilla' | 'cares' | null = null;
// l'aigua que encara vessa en obrir l'escotilla: una cortina esfilagarsada que cau i s'acaba (`vessaK`, de 1 a 0)
const vessaK = uniform(1), vessa = (() => {
  const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide }), q = uv(), fil = mx_noise_float(vec2(q.x.mul(17), q.y.mul(1.6).add(time.mul(3.4)))), gros = mx_noise_float(vec2(q.x.mul(4.5).add(7), q.y.mul(0.9).add(time.mul(2.2))));
  m.colorNode = mix(vec3(0.16, 0.24, 0.27), vec3(0.62, 0.76, 0.8), pas_(0.1, 0.75, fil)); m.opacityNode = pas_(-0.25, 0.55, fil.mul(0.6).add(gros).add(vessaK.mul(1.1)).sub(0.75)).mul(pas_(0, 0.12, q.x)).mul(pas_(0, 0.12, sub(1, q.x))).mul(pas_(0, 0.25, q.y)).mul(pas_(0, 0.3, sub(1, q.y).add(fil.mul(0.12)))).mul(0.75);
  const o = new THREE.Mesh(new THREE.PlaneGeometry(0.98, 1), m); o.visible = false; scene.add(o); return o;
})();
// la banderola de la reixa, molla: penja de la mà de l'Iri
const banderolaMaR = new Banderola(7, 0.1, 0.1), banderolaMa = banderolaMaR.mesh; banderolaMa.visible = false; scene.add(banderolaMa);
/** El marc de l'escotilla vist des de dins (1516): una planxa fosca amb el forat de la porta, només per al primer pla. La resta de la guarda,
 *  des de dins, no es veu (les cares de fora), i el marc ho tapa tot menys el forat. */
const marc = (() => {
  const P = PORTA_ESC(xi), w = 0.43, h = 0.4, r = 0.09, f = new THREE.Shape([V(-1.6, -1.5, 0), V(1.6, -1.5, 0), V(1.6, 1.5, 0), V(-1.6, 1.5, 0)].map((v) => new THREE.Vector2(v.x, v.y)));
  const forat = new THREE.Path(); forat.moveTo(-w + r, -h); forat.lineTo(w - r, -h); forat.quadraticCurveTo(w, -h, w, -h + r); forat.lineTo(w, h - r); forat.quadraticCurveTo(w, h, w - r, h); forat.lineTo(-w + r, h); forat.quadraticCurveTo(-w, h, -w, h - r); forat.lineTo(-w, -h + r); forat.quadraticCurveTo(-w, -h, -w + r, -h); f.holes.push(forat);
  const m = new THREE.Mesh(new THREE.ExtrudeGeometry(f, { depth: 0.14, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.02, bevelSegments: 2, curveSegments: 6 }), new THREE.MeshStandardNodeMaterial({ color: new THREE.Color('#3a3f44'), metalness: 0.55, roughness: 0.5, side: THREE.DoubleSide }));
  m.position.set(P.x, P.y, P.z - 0.24); m.receiveShadow = true;      /* (sense fer ombra: la de la llinda li tapava els ulls a la Vet, 2075) */ m.visible = false; scene.add(m);
  // els cargols del marc, per dins
  for (let i = 0; i < 14; i++) { const a = (i / 14) * Math.PI * 2, c = peca(scene, new THREE.CylinderGeometry(0.018, 0.018, 0.03, 8), '#6b7278', V(0, 0, 0)); scene.remove(c); m.add(c); c.rotation.x = Math.PI / 2; c.position.set(Math.cos(a) * (w + 0.09) * 1.05, Math.sin(a) * (h + 0.09) * 1.05, -0.03); }
  return m;
})();
const FORAT_Z = 0.02;
/** (1982) El forat de l'escotilla, per fora: el model de la guarda no en té, i amb la fulla oberta s'hi veia la xapa del casc. Fosc, amb una mica de to de la cambra a baix. */
const forat = (() => {
  const P = PORTA_ESC(xi), w = 0.42, h = 0.39, r = 0.09, f = new THREE.Shape(); f.moveTo(-w + r, -h); f.lineTo(w - r, -h); f.quadraticCurveTo(w, -h, w, -h + r); f.lineTo(w, h - r); f.quadraticCurveTo(w, h, w - r, h); f.lineTo(-w + r, h); f.quadraticCurveTo(-w, h, -w, h - r); f.lineTo(-w, -h + r); f.quadraticCurveTo(-w, -h, -w + r, -h);
  const g = new THREE.ShapeGeometry(f, 6), c = new Float32Array(g.attributes.position.count * 3), y = g.attributes.position; for (let i = 0; i < y.count; i++) { const k = 1 - (y.getY(i) + h) / (2 * h); c.set([0.004 + 0.014 * k, 0.005 + 0.017 * k, 0.006 + 0.019 * k], i * 3); } g.setAttribute('color', new THREE.BufferAttribute(c, 3));
  const m = new THREE.Mesh(g, new THREE.MeshBasicNodeMaterial({ vertexColors: true, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 })); m.position.set(P.x, P.y, P.z + FORAT_Z); m.visible = false; scene.add(m); return m;
})();
/** Les cares: un pla de dues (de cara al moll), o per sobre de l'espatlla de l'una cap a l'altra. */
const IRI_T = V(xi - 0.45, PIS + 0.05, 10.45), VET_T = V(xi + 0.5, PIS + 0.05, 10.72), CARA = 1.57;      // (la Vet, un pas cap al moll: la porta oberta arriba fins a z 10.38 i li sortia de l'esquena, 1571)
const dues = (): typeof cine => ({ pos: V(xi + 0.1, 3.4, 12.7), mira: V(xi, 3.22, 10.3), fov: 38 });
const caraDe = (b: Bruna) => b.pos.clone().setY(b.pos.y + CARA);
/** (1705) Es miren: el cap i els ulls de l'una, a la cara de l'altra (o res). */
const esMiren = (si: boolean): void => { iri.atenta = si ? caraDe(vet) : null; vet.atenta = si ? caraDe(iri) : null; };
const sobre = (de: Bruna, a: Bruna): typeof cine => {
  // (1705) la Vet, de cara i des de més enrere: des de l'altra banda, mitja cara de l'Iri i el casc tapaven el quadre
  if (a === vet) return { pos: V(a.pos.x - 1.38, a.pos.y + 1.56, a.pos.z + 0.95), mira: V(a.pos.x + 0.03, a.pos.y + CARA - 0.07, a.pos.z + 0.02), fov: 30 };
  // un primer pla de tres quarts de qui escolta (a), des del costat del moll (+z), una mica cap a qui parla: allà no hi ha res al mig
  const cap = de.pos.x > a.pos.x ? 1 : -1;
  return { pos: V(a.pos.x + cap * 0.4, a.pos.y + 1.58, a.pos.z + 1.5), mira: V(a.pos.x + cap * 0.02, a.pos.y + CARA - 0.05, a.pos.z), fov: 30 };
};
async function trobada(): Promise<void> {
  const Y = PIS + 0.05;
  // 1 · Des de dins: el marc de l'escotilla, la llum del casc (penjat a dins, 2073) i la Vet, en silenci (cap música fins que l'Iri és a fora)
  pincaMa.ensenya(0); musica.posaVolum(0); vet.teletransporta(V(xi - 0.05, Y, 10.75)); vet.rumb = Math.PI;
  marc.visible = true; llumCasc = 'escotilla'; iri.grup.visible = false; const g3 = s.guardes[MOLL_IRI], fulla = g3?.getObjectByName('escotilla'), mare = fulla?.parent, sola = new THREE.Group();
  if (fulla && mare) { mare.updateWorldMatrix(true, false); mare.matrixWorld.decompose(sola.position, sola.quaternion, sola.scale); scene.add(sola); sola.add(fulla); }      // (la porta sí que es veu, com l'obre)
  if (g3) g3.visible = false;      // des de dins, el buc (sense forat) tapava la Vet: el marc ja fa d'escotilla
  cine = { pos: V(xi + 0.02, 2.7, 8.15), mira: V(xi - 0.05, 3.3, 10.75), fov: 58 }; snap = true;
  so.to(140, 90, 1.6, 0.18); negre = true;      // (2075) la porta s'obre a les fosques: el pla comença quan ja se la veu a ella, i no amb la xapa
  vet.allarga(V(xi, 2.7, 9.6)); await espera(MA);      // (l'obre ella)
  const vessada = (async () => { await espera(0.75); vessa.visible = true; so.to(500, 120, 1.4, 0.12); for (let k = 0; k <= 1; k += 0.05) { vessaK.value = 1 - k; vessa.position.set(xi - 0.05, 2.25 - k * 0.2, 9.5 + k * 0.12); vessa.scale.set(1, 1 - k * 0.45, 1); await espera(0.05); } vessa.visible = false; })();      // (vessa així que la porta s'entreobre)
  for (let k = 0; k <= 1; k += 0.025) { portaEsc = k * k * (3 - 2 * k); if (k > 0.42) negre = false; await espera(0.03); }
  await vessada;
  // la Vet la veu: un moment quieta, i després fa un pas cap a l'escotilla i li allarga la mà (la càmera s'hi acosta a poc a poc)
  await espera(1.4);
  vet.vesI(V(xi - 0.05, Y, 10.38), () => vet.allarga(V(xi, 2.75, 9.5)));
  for (let k = 0; k < 1; k += 0.02) { cine.pos.z = 8.15 + k * k * (3 - 2 * k) * 0.4; await espera(0.04); }
  vet.allarga(V(xi, 2.7, 9.45)); await espera(1.0);
  // 2 · A fora: les mans i les cares
  negre = true; await espera(0.9);
  marc.visible = false; llumCasc = 'cares'; iri.grup.visible = true; if (g3) g3.visible = true; if (fulla && mare) { mare.add(fulla); sola.removeFromParent(); }
  iri.teletransporta(IRI_T); vet.teletransporta(VET_T); iri.rumb = 1.07; vet.rumb = -1.07; esMiren(true); banderolaMa.visible = true;      // (1857: la porta a la mà des que surt)
  cine = dues(); snap = true;
  await espera(0.3); negre = false; musica.posaVolum(1); musica.aviat(1);
  vet.allarga(V(xi + 0.04, 2.9, 10.42)); iri.allarga(V(xi - 0.04, 2.9, 10.42)); await espera(2.0);
  iri.giraCap(1.07, 3); vet.giraCap(-1.07, 3);
  await espera(1.4);      // (2073: surt sense casc, i la Vet ja li veu la cara)
  // la banderola, molla i rebregada: la Vet se la mira, i després la mira a ella
  vet.atenta = V(xi - 0.05, 2.75, 10.6); await espera(1.4); esMiren(true);
  if (e.tard >= 2) { cine = sobre(vet, iri); snap = true; await espera(0.4); await L('ha-tt1'); cine = sobre(iri, vet); snap = true; await espera(0.6); await L('ha-tt2'); await espera(0.6); }
  cine = sobre(vet, iri); snap = true; await espera(0.4); await L('ha-tr1');
  cine = sobre(iri, vet); snap = true; await espera(0.4); await L('ha-tr2');
  // la Vet li posa la mà a l'espatlla
  vet.teletransporta(VET_T.clone().add(V(-0.24, 0, -0.06))); cine = dues(); snap = true; await espera(0.3); vet.allarga(iri.pos.clone().add(V(0.12, 1.38, 0.02))); await espera(1.2); vet.giraCap(-1.07, 2); await espera(1.2);      // (1888: amb el tall, un pam més a prop, que la mà hi arribi)
}

// ================= Acte 4.1 · El paper (la Vet, un minut) =================
/** Després de la trobada: l'Iri es queda al costat de l'escotilla i la Vet va al quadre. Tres motius; el bo, el diu el rètol. */
async function paper(): Promise<void> {
  // la conversa, de cara (1516): totes dues a la passarel·la, obertes cap al moll (si ve de la trobada, el mateix pla, sense tall); després la Vet
  // baixa al quadre i la càmera torna a ser la de sempre
  const seguit = cine !== null; if (!seguit) { negre = true; await espera(0.9); }
  llumCasc = 'cares'; e.fase = 'paper'; e.tTram = e.t; banderolaMa.visible = true; portaEsc = 1;
  if (!seguit) { iri.teletransporta(IRI_T); vet.teletransporta(VET_T); snap = true; }
  if (!seguit) { iri.rumb = 1.07; vet.rumb = -1.07; } esMiren(true); cine = dues();
  pintaQ(RH.motiu);
  await espera(seguit ? 0.6 : 0.3); negre = false; ocupada = true; await L('ha-pa1', 'ha-pa2'); iri.giraCap(1.07 + 0.25, 1.5); await L('ha-pa3', 'ha-pa4', QUATRE ? 'ha-pa5x' : 'ha-pa5'); await espera(0.6);
  negre = true; await espera(0.7);
  esMiren(false); cine = null; llumCasc = null; snap = true;
  iri.teletransporta(V(xi - 0.7, PIS + 0.05, 10.2)); iri.rumb = Math.PI * 0.85; vet.teletransporta(V(xi + 0.9, PIS + 0.05, 10.5)); vet.rumb = Math.PI * 0.75;
  await espera(0.3); negre = false; ocupada = false; C('ha-pa-q'); void dona();
}
/** (1983) A Nimbus va afluixar el comptador: li'n van cobrar quatre, i no setze. */
const QUATRE = decidit('comptador');
async function motiu(): Promise<void> {
  ocupada = true; so.to(880, 700, 0.4, 0.12); await espera(0.4); davantQuadre();
  // (1541) un pla de totes dues: la Vet al quadre i l'Iri a la passarel·la
  cine = { pos: V(xi + 1.6, 2.8, 15.6), mira: V(xi + 1.9, 1.6, 11.2), fov: 64 }; snap = true;
  fet.add('motiu-q'); demana = 'ha-paper'; await L('ha-m-k'); const r = await veus.tria('ha-t-tomb', 'ha-t-gracies', 'ha-t-prova'); demana = null;
  if (r !== 'ha-t-prova') { await L(r === 'ha-t-tomb' ? 'ha-m-mal' : 'ha-m-mal2'); cine = null; snap = true; ocupada = false; return; }
  await L('ha-m1', ...(QUATRE ? ['ha-m2x', 'ha-m3x', 'ha-m4x'] as const : ['ha-m2', 'ha-m3', 'ha-m4'] as const), 'ha-m4b', 'ha-m4c', 'ha-m5'); acabaTram('paper'); pintaQ(RH.prova);
  // (1787) el quadre ja diu que sí, i es fa enrere: el cap de torn ho ha entès, i tria deixar-les passar
  await espera(1.3); pintaQ(RH.motiu); so.to(330, 180, 0.7, 0.16); await espera(1.1); await L(QUATRE ? 'ha-m6x' : 'ha-m6'); await espera(1.2); await L('ha-m7'); await espera(1.6); await L('ha-m8'); so.to(700, 880, 0.4, 0.12); pintaQ(RH.prova); await espera(0.8);
  await L('ha-m-i'); await surt();
}
/** Totes dues a dins; la guarda s'enlaira. Si la dona de Lessa li va donar la targeta (part 4, 1691), és a baix, amb el paper, i és l'única que mira amunt. */
async function surt(): Promise<void> {
  e.fase = 'surt'; negre = true; await espera(1.0);
  portaEsc = 0; vet.teletransporta(V(201.3, 0.05, 1.7)); iri.teletransporta(V(201.6, 0.05, 2.6)); banderolaMa.visible = false; vet.rumb = Math.atan2(0.3, 0.9); iri.rumb = vet.rumb + Math.PI;
  // (1784) a dins, abans d'enlairar-se: la reixa tancada i l'aire que hi ha
  cine = null; snap = true; e.h = 0; await espera(0.4); negre = false; so.cop(160, 0.5, 0.7); await espera(0.8); await L('ha-ai1', 'ha-ai2', 'ha-ai3'); await espera(0.6); negre = true; await espera(1.0);
  const g = s.guardes[MOLL_IRI];
  // (1706) la gent de la Kessel, de debò, amb el full de la feina a la mà: una que llegeix, una que se'n va i, si la Vet hi va parlar, la dels nivells, que mira amunt
  const model = await dona(), full = () => { const f = new THREE.Group(), p = new THREE.Mesh(new RoundedBoxGeometry(0.21, 0.29, 0.006, 1, 0.003), new THREE.MeshStandardNodeMaterial({ color: '#6d5a41', roughness: 0.8 })), q = new THREE.Mesh(new THREE.PlaneGeometry(0.19, 0.26), new THREE.MeshStandardNodeMaterial({ color: '#d8d2c2', roughness: 0.9 })); q.position.set(0, -0.005, 0.0035); f.add(p, q); p.position.y = q.position.y = -0.1; const e = new THREE.Group(); e.add(f); f.rotation.set(-1.15, 0, 0); return e; };
  const posaA = (x: number, z: number, rumb: number, o: { alt: number; to: string; guix?: boolean; altra?: boolean }) => { const p = new Persona(model, { ...o, ma: full() }); p.g.position.set(x, 0, z); p.g.rotation.y = rumb; scene.add(p.g); return p; };
  const llegeix = posaA(xi + 1.7, 14.5, Math.PI * 0.8, { alt: 0.96, to: '#e2e4e6', altra: true }), marxa = posaA(xi - 0.6, 13.6, -Math.PI / 2, { alt: 0.98, to: '#c4c9cd', altra: true }), nivells = OMBRA ? posaA(xi + 3.7, 13.7, Math.PI * 1.12, { alt: 0.95, to: '#ffffff', guix: true }) : null;
  gent.push({ p: llegeix, vel: 0 }, { p: marxa, vel: 1.05 }); if (nivells) gent.push({ p: nivells, vel: 0 });
  cine = { pos: V(xi + 6.6, 1.5, 15.6), mira: V(xi + 0.5, 2.2, 8.5), fov: 62 }; snap = true;
  await espera(0.3); negre = false; so.to(60, 140, 6, 0.22); await espera(1.2);
  const y0 = g?.position.y ?? GUARDA_Y;
  for (let k = 0; k <= 1; k += 0.008) {
    const c = k * k * (3 - 2 * k); if (g) g.position.y = y0 + c * 5.5;      // (el sostre és a 12 m: abans de tocar-lo, el fos; 1517)
    cine.mira.y = 2.2 + c * 2.4; if (k > 0.72) negre = true;
    if (nivells) nivells.amunt = THREE.MathUtils.smoothstep(k, 0.05, 0.5) * 0.75;                                                     // aixeca el cap
    await espera(0.035);
  }
  await espera(1.2); acabat = true; mostraFi();
}
const OMBRA = Q.has('ombra') || ombraVista();
let donaP: Promise<Model> | null = null; const dona = () => (donaP ??= carregaDona());
const gent: { p: Persona; vel: number }[] = [];
const pintaGent = (dt: number): void => { for (const { p, vel } of gent) { p.mou(dt, vel, p.rumb); p.g.position.x += Math.sin(p.rumb) * vel * dt; p.g.position.z += Math.cos(p.rumb) * vel * dt; p.pinta(dt); } };
let tic = 0;

// ---- Les pistes (Q) ----
function pista(): keyof typeof T.pistes | null {
  if (demana) return demana;      // (2077) el que li pregunten ara mateix
  switch (e.fase) {
    case 'quadre': return 'ha-quadre';
    case 'comporta': return fet.has('tancada4') ? 'ha-comporta2' : 'ha-comporta';
    case 'embus': return e.qui === 'iri' ? (e.estirades >= 3 ? 'ha-corda' : 'ha-embus') : null;      // (1895) la corda, quan l'Iri ja l'ha vista; (2054) mentre diu que s'ha aturat, res
    case 'bomba': return e.qui === 'iri' && !ocupada ? 'ha-bomba' : null;
    case 'buida': case 'purgaV': return NOMES === 'purga5' ? 'ha-tornaq' : 'ha-buida';
    case 'purga': return 'ha-purga';
    case 'precinte': return 'ha-precinte';
    case 'tapa': return e.qui === 'iri' ? 'ha-reixa' : null;
    case 'cursa': if (baixa(e.porta) && actiu().pos.x > 92 && actiu().pos.x < 97.5) fet.add('porta-baixa'); return baixa(e.porta) && actiu().pos.x > 92 && fet.has('porta-baixa') ? 'ha-volta' : 'ha-cursa';      // (2055) quan ja l'ha vista tancada
    case 'roda': return 'ha-roda';
    case 'nivell': return fet.has('q3') ? 'ha-final' : 'ha-final0';
    case 'paper': return fet.has('motiu-q') ? 'ha-paper' : 'ha-paper0';      // (2021: el motiu, quan ja l'hi han demanat)
    default: return null;
  }
}

// ---- On és, i d'on es mira (les càmeres de la terminal, i la de la cambra) ----
function zona(p: THREE.Vector3): Zona {
  if (p.x > 190) return 'cambra';
  if (p.x < 24) return 'taller'; if (p.x < 28) return 'lavabo'; if (p.x < 40) return 'passadis'; if (p.x < 60) return 'comptadors'; if (p.x < 91) return 'canal';
  return 'hangar';
}
const sala = (x0: number, x1: number, alt = 2.75) => (p: THREE.Vector3) => ({ pos: V(clamp(p.x + 0.5, x0 + 3.2, x1 - 3.2), alt, FONS - 0.35), mira: V(p.x, 1.0, 1.9), q: 0.35, fov: 64 });
let aReixa = false;
const CAMERES: Record<Exclude<Zona, 'hangar'>, (p: THREE.Vector3) => { pos: THREE.Vector3; mira: THREE.Vector3; q: number; fov?: number }> = {
  taller: sala(0, 24, 4.6), lavabo: () => ({ pos: V(27.4, 2.8, 5.6), mira: V(25.6, 0.9, 1.4), q: 0.4, fov: 66 }), passadis: sala(28, 40), comptadors: sala(40, 60, 3.1),
  canal: (p) => ({ pos: V(clamp(p.x + 3, 63, 89), 2.7, FONS - 0.3), mira: V(p.x, 0.4, 2.2), q: 0.35, fov: 66 }),      // (de biaix: just a sobre es veia el monyo i mig cos tallat; 1515)
  // (1688) de prop: la reixa i la corda que en surt; i la palanca de la bomba
  cambra: (p) => {
    if (e.fase === 'bomba') return { pos: V(200.55, 1.65, 2.55), mira: V(201.95, 0.85, 1.05), q: 0.65, fov: 62 };      // (1688) la palanca, de prop
    // (1700) a la reixa, des de la cantonada de davant: l'Iri sencera, la reixa i la bomba (abans la càmera li quedava a la motxilla); per a la purga, des de
    // l'altra banda (a la cantonada de la purga, la purga no sortia: 1522; a 203,2 la bomba li quedava a tocar, una falca blanca: 1621)
    aReixa = e.fase === 'embus' ? p.x > (aReixa ? 201.9 : 202.3) : e.fase !== 'purga' && p.x > (aReixa ? 202.1 : 202.6);      // (2024: també amb la corda, que cap a la càmera en sortia)
    return aReixa ? { pos: V(200.95, 2.0, 2.96), mira: V(203.15, 0.72, 1.45), q: 0.85, fov: 60 } : { pos: V(203.75, 2.15, 0.2), mira: V(201.3, 0.6, 2.0), q: 0.25, fov: 74 };
  },
};

const MIG = 0.075;      // on s'atura l'aigua mentre la reixa és embussada (m)
function mou(dt: number): void {
  e.t += dt;
  // l'aigua de la cambra: en baixa quan la comporta és oberta i el canal va buit; en puja quan la Guarda 2 descarrega
  const pujant = g2.descarrega && (e.fase === 'tapa' || e.fase === 'cursa' || e.fase === 'roda'), entra = pujant && !ocupada && !negre;      // mentre parlen, no (no es perd per llegir)
  if (e.fase === 'cursa' && e.qui === 'vet' && baixa(e.porta) && vet.pos.x > 92 && vet.pos.x < 97.5) fet.add('porta-baixa');
  if (e.fase === 'buida' || (e.oberta && e.fase === 'comporta')) { e.h = Math.max(MIG, e.h - dt * 0.03); e.nivell = Math.round(e.h / 0.15 * 40); if (e.h <= MIG && e.fase === 'buida') { pintaQ(nivellQ(20)); e.fase = 'embus'; void embus(); } }
  if (e.fase === 'embus') { e.h = Math.max(e.estirades >= 3 ? 0 : MIG - e.estirades * 0.02, e.h - dt * 0.02); e.nivell = Math.round(e.h / 0.15 * 40); }
  pasReixa(dt); pasRoda(dt); manyoc.visible = e.estirades < 3; manyoc.position.x = -(e.estirades * 0.05 + Math.min(1, estT / DURA_EST) * 0.1); bomba(dt);
  if (entra) {
    const cop = 0.5 + 0.5 * Math.sin(e.t * 4);                                                                // entra a cops
    e.h = e.tapada ? Math.min(1.25, e.h + dt * 0.025) : Math.min(Math.max(0.34, e.h - dt * 0.2), e.h + dt * 0.1 * cop);      // (2023: fins que no la tapa, no passa dels genolls; després puja com ho diu comptant)
    if (e.fase === 'cursa' || e.fase === 'roda') { const n = e.h > 1.1 ? 4 : e.h > 0.75 ? 3 : e.h > 0.42 ? 2 : 1; if (n > e.compta && veus.totCallat) { e.compta++; C(('ha-n' + e.compta) as Linia); }      // (1878: un tram darrere l'altre, que si no podia començar per «quinze»)
      // (1782) si la Vet triga: el llum del casc falla, l'Iri perd el compte, i al final no contesta. No es perd res, però la trobada ho recorda
      if (e.compta >= 4 && e.tard < 3 && veus.totCallat && (e.tardT += dt) > [9, 21, 34][e.tard]) C((['ha-n5', 'ha-n6', 'ha-n7'] as const)[e.tard++]); }
  }
  const passat = e.fase === 'nivell' || e.fase === 'final' || e.fase === 'paper' || e.fase === 'surt', tancat = passat || e.fase === 'bomba';
  if (passat) e.h = Math.max(0.03, e.h - dt * 0.05);
  if (e.voltes > e.voltes0) { e.voltes0 = e.voltes; e.h = Math.min(1.25, e.h + 8 * 0.025); }
  aiguaC.position.y = 0.02 + e.h - 0.05 * (1 - Math.min(1, e.h / 0.02));      /* (2070) a zero, eixut: el pla queda sota el terra */ raig.visible = pujant && !e.tapada && e.h < 0.5;      /* (2123) mentre puja, hi és; quan la reixa ja és a sota, no */ raig.scale.x = 1 + 0.14 * Math.sin(e.t * 9) + 0.07 * Math.sin(e.t * 23);
  // la Guarda 2 baixa del sostre al moll 2 i descarrega; les reixes del terra treuen aigua
  const g = s.guardes[1]; if (g) { g.visible = g2.baixa; g2.y = g2.baixa ? damp(g2.y, GUARDA_Y, 1.2, dt) : g2.y; g.position.y = g2.y; if (g2.descarrega && !cos2[0].isEnabled() && !(Math.abs(vet.pos.x - MOLLS[1]) < 2.2 && vet.pos.z > 3.5 && vet.pos.z < 11.5)) for (const c of cos2) c.setEnabled(true); }
  for (const r of REIXES) { const on = g2.descarrega && !tancat && ((e.t + r.fase) % 3.2) < 1.5; r.j.visible = on; r.j.scale.y = on ? 0.6 + Math.sin(e.t * 9 + r.fase) * 0.15 : 1; r.j.position.y = r.j.scale.y / 2; }
  // la porta del pas del canal: baixa a poc a poc des que la Vet arrenca fins just per damunt del seu cap, i als últims segons cau (OBERT); si ella és a sota, s'espera
  if (e.portaT < 0 && e.fase === 'cursa' && Math.hypot(vet.vel.x, vet.vel.z) > 0.5) e.portaT = 0;
  if (e.portaT >= 0 && e.fase === 'cursa') {
    if (!(vet.pos.x > 91.4 && vet.pos.x < 92.6 && e.porta > 0.8 && !baixa(e.porta))) e.portaT += dt; const era = baixa(e.porta); e.porta = Math.min(1, e.portaT / 20); if (!era && baixa(e.porta)) so.cop(70, 0.5, 0.6);      // (17 s per passar-hi: la primera vegada s'hi ha d'arribar; 1518)
    // el timbre de la porta, cada cop més de pressa: se sent quant falta encara que no es vegi
    if (e.porta < 1 && (tic -= dt) <= 0) { tic = 0.25 + (1 - e.porta) * 0.75; so.cop(1500 + e.porta * 600, 0.05, 0.12); }
  }
  if (portaY0 === null) portaY0 = s.porta.mesh.position.y;
  s.porta.mesh.visible = e.porta > 0; s.porta.mesh.position.y = portaY0 + OBERT(e.porta); s.porta.solida(baixa(e.porta));
  // la comporta del moll 4 (la reixa de l'aigua)
  s.sortida.porta.position.y = 1.3;      // (2069) la de la sortida, alçada com a la part 4
  const c = s.comportes[MOLL_IRI]; c.porta.position.y = damp(c.porta.position.y, e.oberta && !tancat ? 1.3 - e.roda * 0.3 : 0.1, 3, dt);
  for (const c of [s.corrent.color, toC.value as THREE.Color]) c.set(pujant ? '#3f6a62' : '#2e4a45');
  // l'ombra del canal, quan la Vet hi passa corrent
  ombraCanal.visible = e.fase === 'cursa' || e.fase === 'roda';
  // (1978) la que va obrir des de fora torna a ser tancada: es diu qui ho ha fet, i per què
  if (e.qui === 'vet' && (e.fase === 'quadre' || e.fase === 'comporta' && !e.oberta) && vet.pos.x < 89 && vet.pos.x > 60 && !ocupada && veus.totCallat) un('tancada4', () => { so.to(330, 180, 0.7, 0.12); C('ha-tanca1', 'ha-tanca2'); });
  if (e.fase === 'cursa' && e.qui === 'vet' && vet.pos.x < 90 && vet.pos.x > 80) un('ombra', () => C('ha-o1', 'ha-o2', 'ha-o3'));
}
/** (1980) El llum del casc, quan la Vet ha trigat: primer fa pampallugues, i si triga més, apagat, amb alguna espurna. La palanca es troba pel to de la sala. */
const pampallugues = (tard: number): number => (tard > 1 ? (Math.sin(ara * 1.7) > 0.975 && Math.sin(ara * 41) > 0 ? 0.25 : 0.015) : Math.sin(ara * 23) * Math.sin(ara * 7.3) > -0.05 ? 0.85 : 0.12);
let portaY0: number | null = null;

/** El final de l'hangar: sense cartell (2026-12-24), es desen els temps per a la taula del final del joc i es passa sol al vol (la targeta, negra: el vol és dins de «L'hangar»). */
function mostraFi(): void {
  for (const id of ['accio', 'pista']) el(id).classList.remove('hi');
  if (DESA) { desaTemps('hangar', e.trams as Record<string, number>); esborraHangar(); desaVol(''); posaZona('vol'); passaA('vol', location.pathname); } else passaA('vol', location.pathname + '?inici=negada-vol');
}

const cap = new THREE.Vector3(), mirada = new Mirada(renderer.domElement);
let ara = 0, frame = 0, snap = true, zonaAra: Zona = zona(actiu().pos), yawFix = 0, yaw = 0, fov = 0; const rellotge = new THREE.Timer(), prova = { va: null as THREE.Vector3 | null, corre: true }; const continua = new Continua();
(window as any).__hangar = { lliure, mon, e, vet, iri, veus, toca, prova, camera, scene, s, accions, pista, fi: () => acabat, ocupada: () => ocupada, tecles, llum: () => llumCasc, surt, marc, cine: () => cine, banderolaR, banderolaMaR };
if (!Q.has('inici')) posaZona('hangar');
el('ajuda').innerHTML = T.ui.ajudaHangar; posaControls(() => (lliure.activa ? 'hangar' : 'sales'));
// el focus que segueix la Vet, només per a ella i la gent. A la cambra és el llum del casc, i aquí sí que ho il·lumina tot; les banderoles hi van i en vénen, i el marc de l'escotilla és del primer pla
if (!Q.has('gris')) {
  const T1 = new THREE.Color(0.95, 0.96, 1), S1 = new THREE.Color(0.92, 0.95, 1), C1_ = new THREE.Color(0.85, 0.95, 0.95);
  art.sales = [[0, 24, T1], [24, 28, S1], [28, 40, S1], [40, 60, S1], [60, 91, C1_], [91, 153, S1]];
  const casc = new Set<THREE.Object3D>([marc, banderola, manyoc, fil, banderolaMa, ...estesa.map((x) => x.b.mesh)]), on = new THREE.Vector3(); art.quiets(focus, (o) => casc.has(o) || (o instanceof THREE.Mesh && o.getWorldPosition(on).x > 195));
}
await escalfa(renderer, scene, () => quadreGrafic.prepara(), () => quadreGrafic.pinta());
engega(); await esperaTitol();      // (1619) la targeta de la part, una estona a la vista, com a les altres
el('portada').remove(); el('foscor').style.transition = 'opacity .8s'; el('foscor').classList.add('fora');
// ---- La partida desada: es torna just abans de l'escena on era ----
if (PARTIDA) {
  Object.assign(e, PARTIDA.e); for (const f of PARTIDA.fet) fet.add(f); vet.rumb = PARTIDA.vet.rumb; iri.rumb = PARTIDA.iri.rumb;
  if (e.fase === 'final') e.fase = 'nivell'; if (e.fase === 'surt') e.fase = 'paper';
  if (e.fase === 'comporta' && e.oberta && e.nivell >= 40) e.oberta = false;                           // (si es va tallar abans del comptador)
  if (['tapa', 'cursa', 'roda', 'bomba', 'nivell', 'paper'].includes(e.fase)) { g2.baixa = g2.descarrega = true; g2.y = GUARDA_Y; }
  if (!['proleg', 'quadre', 'comporta', 'buida', 'embus'].includes(e.fase)) e.estirades = 3;      // (partides d'abans de la 1688)
  if (e.fase === 'embus' && e.qui === 'vet') e.fase = 'buida'; if (e.fase === 'embus' && e.estirades >= 3) e.estirades = 2;      // (tallat just abans del canvi, o mentre es buidava)
  if (e.fase === 'bomba') { if (e.cops >= COPS) e.cops = COPS - 2; if (e.qui === 'vet') void aBombar(); }
  if (e.fase === 'cursa') { e.portaT = -1; e.porta = 0; e.tapaT = 0; e.voltes0 = e.voltes; }   // (la porta torna a comptar quan la Vet arrenca)
  if (e.fase === 'paper') { s.precinte.visible = false; s.retolPrecinte.visible = false; portaEsc = 1; }
  pintaQ(['proleg', 'quadre', 'comporta', 'buida', 'embus'].includes(e.fase) ? nivellQ(e.nivell) : e.fase === 'purgaV' || e.fase === 'purga' ? nivellQ(0)
    : e.fase === 'nivell' ? RH.obrir : e.fase === 'paper' ? RH.motiu : RH.sensePressio);
  if (e.fase === 'paper') void paper(); else if (e.fase === 'proleg') void proleg();
}
if (e.fase !== 'proleg') penjaCasc();      // (2073)
let desatT = 0;
function desaAra(): void {
  if (!DESA || acabat || ocupada || negre || cine || e.fase === 'final' || e.fase === 'surt' || !veus.totCallat || veus.triant.length || actiu().estat !== 'terra') return;
  const pv = vet.pos, pi = iri.pos;
  desaHangar({ v: 1, e: JSON.parse(JSON.stringify(e)), fet: [...fet], vet: { pos: [pv.x, pv.y, pv.z], rumb: vet.rumb }, iri: { pos: [pi.x, pi.y, pi.z], rumb: iri.rumb } });
}
addEventListener('pagehide', desaAra); document.addEventListener('visibilitychange', () => { if (document.hidden) desaAra(); });
if (PARTIDA) { /* ja és on era */ }
else if (e.fase === 'proleg') void proleg();
else if (NOMES === 'paper5') { e.h = 0.03; s.precinte.visible = false; s.retolPrecinte.visible = false; portaEsc = 1; void paper(); }
else if (NOMES === 'trobada5') { e.h = 0.03; pintaQ(RH.obrir); void (async () => { await espera(1.5); await final(); })(); }
else if (e.fase === 'purgaV') { pintaQ(nivellQ(0)); if (NOMES !== 'purga5') void purgaDins(); }
else if (NOMES === 'bomba5') { g2.baixa = g2.descarrega = true; pintaQ(RH.sensePressio); void aBombar(); }
else if (e.fase === 'precinte') pintaQ(RH.sensePressio);
const QUIETA: Entrada = { x: 0, z: 0, esprint: false, camina: true };

await renderer.setAnimationLoop(() => {
  rellotge.update(); const dt = Math.min(rellotge.getDelta(), 0.05); ara += dt; if (++frame === 120) confia();
  if (DESA && ara - desatT > 2) { desatT = ara; desaAra(); }
  mou(dt); pincaMa.pas(dt, vet); recorda?.pas(dt); pintaGent(dt);
  const b = actiu(), altra = e.qui === 'vet' ? iri : vet, p = b.pos;
  const t = (...c: string[]) => (c.some((x) => tecles.has(x)) ? 1 : 0);
  let n: Entrada = { z: t('KeyW', 'ArrowUp') - t('KeyS', 'ArrowDown'), x: t('KeyD', 'ArrowRight') - t('KeyA', 'ArrowLeft'), esprint: false, camina: bloqMaj === !!t('ShiftLeft', 'ShiftRight') };
  const quieta = negre || !!cine || e.fase === 'final' || e.fase === 'surt' || e.tapada && e.fase === 'tapa' || !!gir || copT >= 0 || clavada && ocupada; if (!ocupada) clavada = false;      // (ni amb les mans a una roda o a mig cop de bomba)
  if (quieta) n = { ...QUIETA };
  { const nou = continua.renova(n); if (lliure.activa) yaw = lliure.rumb(n); else if (nou) yaw = yawFix; }
  let y = yaw; if (prova.va && !quieta) { const d = prova.va.clone().sub(p).setY(0); if (d.length() > 0.12) { y = Math.atan2(-d.x, -d.z); n = { x: 0, z: 1, esprint: false, camina: !prova.corre }; } }
  // a la cursa es pot córrer de debò; dins de l'aigua de les reixes, no. A la cambra, l'aigua alta també frena.
  const mullada = REIXES.some((r) => r.j.visible && Math.hypot(r.p.x - p.x, r.p.z - p.z) < 0.9);
  n.maxim = e.qui === 'iri' ? (e.h > 0.6 ? 1.2 : 2.2) : mullada ? 1.1 : e.fase === 'cursa' || e.fase === 'roda' ? 4.6 : 3.6;
  b.quietaFixa = veus.parlant || veus.triant.length > 0; altra.quietaFixa = b.quietaFixa; iri.mansPlenes = banderolaMa.visible;
  b.pas(dt, n, y); altra.pas(dt, QUIETA, altra.rumb); vet.grup.position.y += alcaMoll(vet.pos); mon.timestep = Math.max(dt, 1e-3); mon.step();
  // (1692) a l'hangar, la càmera lliure; amb un pla propi (`cine`) no, i en acabar-lo, o en canviar de l'una a l'altra, es torna a posar darrere seu
  let z = zona(p); if (z === 'canal' && zonaAra === 'hangar' && !snap && p.x > 90.1) z = 'hangar';      // (2066) el llindar té gruix: a sobre, la càmera no va i ve
  if (z !== zonaAra) continua.talla(); const ambLliure = (z === 'hangar' || z === 'taller') && !cine, eraLliure = lliure.activa;
  if (!ambLliure && eraLliure) { lliure.surt(); vet.grup.visible = iri.grup.visible = true; }
  if (ambLliure) {
    if (!eraLliure || snap) lliure.entra(!snap && z === 'hangar' && p.x < 94 ? Math.PI / 2 : b.rumb, snap ? undefined : yaw);
    snap = false; zonaAra = z; b.grup.visible = lliure.pas(dt, camera, p, s.guardes); fov = camera.fov;
  } else {
  const k = z === 'hangar' ? null : CAMERES[z](p), mira = k ? V(p.x, p.y + 1, p.z).lerp(k.mira, k.q) : p;
  if (cine) { if (snap) { camera.position.copy(cine.pos); cap.copy(cine.mira); snap = false; } camera.position.lerp(cine.pos, 1 - Math.exp(-dt * 3)); cap.lerp(cine.mira, 1 - Math.exp(-dt * 3)); if (camera.fov !== cine.fov) { camera.fov = fov = cine.fov; camera.updateProjectionMatrix(); } }
  else if (k && (z !== zonaAra || snap || eraLliure)) { camera.position.copy(k.pos); cap.copy(mira); snap = false; } else if (k) { camera.position.lerp(k.pos, 1 - Math.exp(-dt * 5)); cap.lerp(mira, 1 - Math.exp(-dt * 7)); }
  zonaAra = z; camera.lookAt(cap); const f = cine ? cine.fov : k?.fov ?? 62; if (f !== fov) { camera.fov = fov = f; camera.updateProjectionMatrix(); }
  mirada.aplica(camera, dt, V(p.x, p.y + 1.1, p.z), !!k && !cine);
  if (k) yawFix = Math.atan2(k.pos.x - mira.x, k.pos.z - mira.z);
  }
  if (frame % 15 === 0) {      // (1915) la cursa amb la comporta que baixa, la cambra, i el piano quan es troben
    if (e.fase === 'final' || e.fase === 'paper' || e.fase === 'surt') { musica.posa('poble'); musica.tensio(0, 0); }
    else { if (z === 'cambra') musica.posa('dins'); else musica.posa('kessel', z !== 'lavabo' && z !== 'canal'); if (e.fase === 'cursa' || e.fase === 'roda') musica.tensio(0.3 + 0.14 * e.porta, 0.24 + 0.26 * e.porta, 0.5, 0.5); else musica.tensio(z === 'cambra' ? 0.14 : 0, 0); }
  }
  musica.actualitza(false);
  // la llum: a la cambra, fosc i el llum del casc; a fora, com a la terminal
  // la banderola, a la mà de l'Iri
  if (banderolaMa.visible) {
    const c = iri.os('R Hand'), d = iri.os('R Finger2') ?? c;
    if (c && d) { const a = c.getWorldPosition(new THREE.Vector3()).lerp(d.getWorldPosition(new THREE.Vector3()), 0.6), r = iri.rumb, f = V(Math.sin(r), 0, Math.cos(r)), fora = V(-Math.cos(r), 0, Math.sin(r)); a.addScaledVector(fora, 0.045).y += 0.02;
      // (1744) la corda, passada per sobre de la mà, amb una punta a cada banda
      const p = (x: number, y: number) => a.clone().addScaledVector(f, x).addScaledVector(fora, y < 0 ? 0.03 : 0).setY(a.y + y); 
      banderolaMaR.posa([p(0.13, -0.36), p(0.07, -0.12), p(0.03, 0), p(-0.03, 0), p(-0.06, -0.1), p(-0.08, -0.26)], 0.03, f); }
  }
  if (llumCasc === 'escotilla') {
    // el primer pla des de dins: a la penombra de l'hangar, la llum del casc de l'Iri (al costat de la càmera, i es mou amb ella) a la cara de la Vet
    ambient.intensity = 0.22; omple.intensity = 1.5; focus.angle = 0.38; focus.distance = 10; focus.intensity = 9;
    focus.position.set(xi + 0.06 + Math.sin(ara * 0.9) * 0.02, 2.93 + Math.sin(ara * 1.3) * 0.015, 8.45);
    focus.target.position.set(vet.pos.x, vet.pos.y + 1.5, vet.pos.z);
  } else if (llumCasc === 'cares') {
    // la conversa: la llum del moll, alta i de cara, a totes dues (el casc de l'Iri s'ha quedat a dins)
    ambient.intensity = 0.45; omple.intensity = 6; focus.angle = 0.55; focus.distance = 16; focus.intensity = 46;      // (2075: amb 150, les cares i la roba quedaven blanques)
    const deVet = cine !== null && cine.pos.x < vet.pos.x - 1; focus.position.set(xi + (deVet ? -1.6 : 0.6), deVet ? 5 : 6.6, 13.6); focus.target.position.set(xi, PIS + 1.4, 10.3);
  } else if (e.fase === 'surt') {
    // la guarda s'enlaira: la llum de l'hangar, al moll 4 (la Vet ja és a dins)
    ambient.intensity = 0.85; omple.intensity = 14; focus.angle = 1.05; focus.distance = 30; focus.intensity = 160;
    focus.position.set(xi + 2, 9, 13); focus.target.position.set(xi, 3, 8);
  } else if (z === 'cambra') {
    ambient.intensity = 0.12; omple.intensity = e.fase === 'bomba' && e.tard > 1 ? 1.7 : e.fase === 'embus' || e.fase === 'bomba' ? 2.6 : 1.2; const dv = V(Math.sin(b.rumb), 0, Math.cos(b.rumb));
    // (2073) al començament el porta ella, al cap i després a les mans, i la cara li queda a contrallum; després, penjat a la cantonada, il·lumina tota la sala
    if (iri.cascA) { const d = PENJAT_A.clone().sub(PENJAT).normalize(); focus.position.copy(PENJAT).addScaledVector(d, 0.2); focus.target.position.copy(PENJAT_A); focus.intensity = 15 * (e.tard && e.fase === 'bomba' ? pampallugues(e.tard) : 1); focus.angle = 1.2; focus.distance = 9; }
    else { iri.os('Casc')!.getWorldPosition(focus.position).addScaledVector(dv, 0.22); focus.target.position.copy(focus.position).addScaledVector(dv, 2.5).y -= 0.9; focus.intensity = 22; focus.angle = 0.6; focus.distance = 9; omple.intensity = 5; }
  } else {
    ambient.intensity = 0.85; omple.intensity = 14; focus.angle = 1.05; focus.distance = 22;
    const alt = z === 'hangar' ? 7 : z === 'taller' ? 4.5 : 2.9;
    focus.position.lerp(V(p.x + 1.1, p.y + alt, clamp(p.z - 0.5, 1, z === 'hangar' ? 14 : 5)), 1 - Math.exp(-dt * 4)); focus.target.position.set(p.x - 0.3, p.y, clamp(p.z - 0.4, 0.8, z === 'hangar' ? 14 : 5));
    focus.decay = 0.5; focus.intensity = alt > 4 ? 22 : z === 'canal' ? 8 : 14;      // (2044) cau poc amb la distància: si no, cremava els cabells i la cara
  }
  omple.position.copy(camera.position); omple.intensity *= lliure.llum; art.segueix(p); art.peus.value.copy(p).y += alcaMoll(p); s.obreEscotilla(portaEsc); forat.visible = portaEsc > 0.02 && !!s.guardes[MOLL_IRI]?.visible;
  el('foscor').classList.toggle('negre', negre); el('foscor').classList.toggle('fora', !negre);

  { const fx = p.x + Math.sin(b.rumb) * 0.55, fz = p.z + Math.cos(b.rumb) * 0.55; accio = accions.filter(potTocar).sort((x, w) => Math.hypot(x.on.x - fx, x.on.z - fz) - Math.hypot(w.on.x - fx, w.on.z - fz))[0] ?? null; }      // (1563) el que té al davant, no el que té més a prop
  el('accio').classList.toggle('hi', !!accio && !acabat); if (accio) el('accio').innerHTML = `<kbd>E</kbd> ${T.accions[accio.nom()]}`; if (negre || cine && !demana || pistaDe && tempsJoc() < pistaFi && pista() !== pistaDe) pistaFi = 0;      /* (2121) si ja toca una altra cosa, la d'abans se'n va */ el('pista').classList.toggle('hi', tempsJoc() < pistaFi);
  so.ambient(dt, { vent: 0, dins: true, bomba: z === 'cambra' ? 0.3 : 0, radio: 0, aigua: z === 'cambra' ? (raig.visible || e.h > 0.3 ? 0.8 : 0.3) : z === 'canal' ? 0.6 : 0, motor: g2.baixa && !g2.descarrega ? 0.6 : 0 });
  so.camina(b, z === 'cambra' ? (e.h > 0.04 ? 'aigua' : 'metall') : z === 'hangar' || z === 'canal' ? 'metall' : 'pedra'); so.sala(z === 'hangar' || z === 'taller' ? 'gran' : z === 'passadis' || z === 'canal' ? 'passadis' : 'petita');
  qualitat.pinta(negre || frame < 60);
});
