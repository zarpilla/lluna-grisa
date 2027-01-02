/**
 * Cabal per fora, el camp de dipòsits (el guió: _esbossos/lluna-grisa/guio-exteriors.md): les tres travesses de la part 4. S'hi entra des de la terminal
 * (terminal/main.ts, surtFora) i cada una hi torna; es desa a part (../desa.ts, PartidaFora). Com a prova solta, amb ?cabalfora, les tres seguides i
 * sense desar res; =vent i =tempesta comencen a la segona i a la tercera, i amb &part, també tornen a la terminal. ?gris, sense l'acabat.
 * Calma: del taller als serveis. Vent: les sirenes, la canonada i la comporta, i l'Iri que diu què sent. Tempesta: fins al canal cobert, d'oïda.
 */
import * as THREE from 'three/webgpu';
import RAPIER from '@dimforge/rapier3d-compat';
import { uniform } from 'three/tsl';
import { Bruna, type Entrada } from '../../bruna';
import { cintes } from '../cintes';
import { creaRenderer } from '../../motor';
import { VetReal } from '../vet-real';
import { Ulleres } from '../ulleres';
import { So } from '../so';
import { Musica } from '../musica';
import { MA, familia } from '../sons-accions';
import { T, Veus, type Linia, type Tria } from '../veus';
import { posaControls } from '../pausa';
import { entraFora, passaA, segueixProva } from '../part';
import { decideix, decidit, desaFora, desaTerminal, llegeixFora, llegeixTerminal, posaZona } from '../desa';
import { opcions } from '../opcions';
import { despres, tempsJoc } from '../temps';
import { escalfa } from '../escalfa';
import { Quadre, Resolucio } from '../quadre';
import { Acabat } from './acabat';
import { Camp } from './camp';
import { EDIFICIS, CANONADES, DIPOSITS, LLOCS, MANS, MOLL_IRI, OIDA_Y, PONTS, PORTES, RONDES, R_DIP, SIRENES, TONS, cossos, mursBarana, type Pont } from './formes';
import { Enlairament, ANDANA, GIR } from './enlairament';
import { Oida } from './oida';
import { Ruta } from './ruta';
import { Ronda, carregaRonda } from '../ronda';
import { carregaPeces } from '../peces';
import { Pla } from '../pla';

const Q = new URLSearchParams(location.search), el = (id: string) => document.getElementById(id)!, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), { clamp, damp, smoothstep } = THREE.MathUtils, X = T.cabalFora;
const espera = (s: number) => new Promise<void>((r) => despres(r, s * 1000)), aPla = (a: THREE.Vector3, b: THREE.Vector3) => Math.hypot(a.x - b.x, a.z - b.z);
const { renderer, confia } = await creaRenderer(T.ui.grafica); await RAPIER.init();
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(62, innerWidth / innerHeight, 0.1, 2600), mon = new RAPIER.World({ x: 0, y: -9.81, z: 0 }), tanca = cossos(mon);
const quadreGrafic = new Quadre(renderer, scene, camera, Q.get('vores')), qualitat = new Resolucio(renderer, quadreGrafic, [scene]);      // (1724) el detall s'adapta a la gràfica
const art = Q.has('gris') ? null : new Acabat(); await art?.carrega();
const camp = new Camp(scene, art), veus = new Veus(), so = new So(), musica = new Musica(), oida = new Oida(), bruna = new Bruna(mon, 'vet');
const engega = () => { so.engega(); if (!Q.has('sensemusica')) musica.engega(); };
/** On va la mascareta: amunt i endavant de l'os del cap (m). */
const CARETA = [-0.034, 0.073];
const D0 = PORTES.taller.p.clone().add(V(1.4, 0.05, 0)); await bruna.inicia(scene, D0); bruna.rumb = Math.PI / 2;
const solColor = uniform(new THREE.Color(1, 0.9, 0.75)), vetReal = new VetReal(); vetReal.posaGrisa(true);
await vetReal.inicia(bruna, { solDir: uniform(V(-60, 90, 50).normalize()), solColor, horitzo: uniform(new THREE.Color('#a9a59a')), zenit: uniform(new THREE.Color('#7d8388')) } as never, renderer); mon.step();
/** Amb vent, les ulleres als ulls: se les baixa a la primera ràfega, i a la tempesta ja les porta. */
const ulleres = new Ulleres(); await ulleres.inicia(bruna.grup);
/** On són les tres coses, des del centre de la pila: punt, normal i gir (els punts, del registre de models/torre.py). */
const COSES_PILA: [string, [number, number, number], [number, number, number], number][] = [['cullera', [-4.242, 0.595, 4.932], [-0.459, 0.767, 0.448], 0.6], ['sabata', [-4.65, 0.529, 4.65], [-0.388, 0.877, 0.284], -0.5], ['pissarra', [-4.932, 0.455, 4.242], [-0.524, 0.835, 0.168], -0.8]];
/** (1694) L'emissora de la dona de Lessa, sota el banc de la caseta, i el pilot, que s'encén en prémer el micròfon (models/troballes.py). */
const EMISSORA = LLOCS.caseta.clone().add(V(-1.72, 0, 1.9)), pilot = new THREE.Mesh(new THREE.SphereGeometry(0.006, 12, 8), new THREE.MeshStandardNodeMaterial({ color: 0x3a0d08, emissive: 0xff3018, emissiveIntensity: 0, roughness: 0.3 }));
/** La torre de pujada, amb la llançadora que se'n va, i la pila dels filtres (models/torre.py) amb les tres coses (models/coses.py) al peu del rastre. */
const pujada = art ? new Enlairament(scene, so) : null, pla = new Pla(), coses: Record<string, THREE.Object3D> = {};
if (art) {
  const [pila, cs] = await Promise.all([pujada!.carrega(), carregaPeces('coses', 'coses', ['cullera', 'sabata', 'pissarra'])]); pila.position.copy(LLOCS.pila); scene.add(pila);
  { const { emissora: s, micro: m } = await carregaPeces('troballes', 'emissora', ['emissora', 'micro']); s.position.copy(EMISSORA); m.position.set(0.175, 0.19, -0.06); s.add(m, pilot); pilot.position.set(0.012, 0.062, -0.1075); scene.add(s); }      // (1694)
  for (const [k, p, n, gir] of COSES_PILA) { const o = cs[k]; o.position.copy(LLOCS.pila).add(V(...p)); o.quaternion.setFromUnitVectors(V(0, 1, 0), V(...n).normalize()).multiply(new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), gir)); scene.add(o); coses[k] = o; }
}
/** La llanterna de la mascareta. */
const llum = new THREE.SpotLight(0xffeccb, 0, 26, 0.55, 0.8, 1.2); scene.add(llum, llum.target);

// ---- L'estat ----
type Fase = 'calma' | 'vent' | 'tempesta' | 'fi';
/** DESA: és la partida. PART: en acabar la travessa, torna a la terminal. */
const DESA = !Q.has('cabalfora') && !Q.has('inici'), PART = DESA || Q.has('part'), PARTIDA = DESA ? llegeixFora('cabal') : null;
const ini = Q.get('cabalfora') ?? (PARTIDA?.e.fase === 'calma' ? null : PARTIDA?.e.fase), e = { fase: (ini === 'vent' || ini === 'tempesta' ? ini : 'calma') as Fase, masc: !!ini, sir: false, can: false, com: false, t: 0, agafada: 0, llum: true, cosa: 'cf-t-res' as Tria, ocupada: false, negre: false };
if (PARTIDA) Object.assign(e, PARTIDA.e, { ocupada: false, negre: false });
const fet = new Set<string>(PARTIDA?.fet), un = (id: string, f: () => void) => { if (!fet.has(id)) { fet.add(id); f(); } }, L = (...i: Linia[]) => void veus.diu(...i), C = (...i: Linia[]) => void veus.comenta(...i);
const tancats: Record<Pont, boolean> = { nord: false, mig: false, sud: false }, posaPont = (p: Pont, t: boolean) => { tancats[p] = t; tanca[p](t); camp.tanques[p].visible = t; };
/** El vent: 0 res, 1 ràfega. A la segona travessa, va i ve; a la tempesta, sempre. */
let rafega = 0, rafT = 4, buf = 0;
const TEMPS: Record<Fase, { lluny: number; tint: string; clar: number; sol: number; cel: number; llum: number }> = {
  calma: { lluny: 900, tint: '#aeaa9e', clar: 1, sol: 3.4, cel: 1.6, llum: 0 }, vent: { lluny: 210, tint: '#a39d8e', clar: 0.45, sol: 2, cel: 1.7, llum: 12 },
  tempesta: { lluny: 15, tint: '#6d675b', clar: 0, sol: 0.25, cel: 1.15, llum: 90 }, fi: { lluny: 15, tint: '#6d675b', clar: 0, sol: 0.25, cel: 1.15, llum: 90 } };
const ara = { ...TEMPS[e.fase] }, tint = new THREE.Color(ara.tint), solBase = new THREE.Color(1, 0.9, 0.75);

/** Les dues notes de la megafonia. */
const crida = () => { so.to(520, 520, 0.3, 0.09); despres(() => so.to(390, 390, 0.45, 0.09), 320); };
// ---- El que es toca ----
let sonant = false, /** ha picat una canonada, i encara no li han respost */ picant = false;
interface Accio { id: string; nom: keyof typeof T.accions; on: THREE.Vector3; abast: number; si: () => boolean; fes: () => void; /** on va la mà, si no és a `on` */ ma?: THREE.Vector3 }
const accions: Accio[] = [], a = (id: string, nom: Accio['nom'], on: THREE.Vector3, si: () => boolean, fes: () => void, abast = 1.7, ma?: THREE.Vector3) => accions.push({ id, nom, on, si, fes, abast, ma });
a('mascareta', 'cfMascareta', LLOCS.mascareta, () => !e.masc, () => void posaMascareta());
a('serveis', 'cfEntra', PORTES.serveisO.p.clone().setY(1), () => e.fase === 'calma' && e.masc, () => void passa('vent'), 2);
a('comptadors', 'cfEntraC', PORTES.serveisE.p.clone().setY(1), () => e.fase === 'vent' && e.sir && e.can && e.com, () => void passa('tempesta'), 1.9);
a('sirenes', 'cfSirenes', LLOCS.sirenes, () => e.fase === 'vent' && !sonant, () => { sonant = true; void (async () => { if (!fet.has('sir-r')) { fet.add('sir-r'); await veus.diu('cf-sir-r'); while (e.ocupada) await espera(0.1); if (aPla(bruna.pos, MANS.sirenes) > 1.1) { sonant = false; return; } bruna.allarga(MANS.sirenes, 'boto'); await espera(MA); so.accio('boto'); }      /* (si se n'ha anat, no les toca) */ SIRENES.forEach((_, i) => despres(() => sirena(i), i * 900)); await espera(4.9); while (e.ocupada) await espera(0.2); sonant = false; if (!e.sir) { e.sir = true; await veus.diu('cf-sir1', 'cf-sir2'); } else C('cf-sir1', 'cf-sir2'); })(); }, 1.7, MANS.sirenes);
CANONADES.forEach((c, i) => a('canonada' + i, 'cfCanonada', c.toc, () => e.fase === 'vent' && !picant, () => { picant = true; so.cop(620, 0.3, 0.6); so.to(310, 290, 1.4, 0.12); void espera(1.3).then(async () => { while (e.ocupada) await espera(0.2); picant = false; if (!c.lessa) { fet.add('cano' + i); C('cf-ca-no'); } else if (!e.can) { e.can = true; L('cf-ca1', 'cf-ca-r', 'cf-ca3', 'cf-ca4'); } else C('cf-ca1', 'cf-ca-r'); }); }, 2.2, MANS.canonades[i]));
a('comporta', 'cfComporta', LLOCS.comporta, () => e.fase === 'vent' && !e.com, () => void giraComporta(), 1.7, MANS.comporta);
a('comporta2', 'cfComportaE', LLOCS.comporta, () => e.fase === 'vent' && e.com, () => C('cf-co1', 'cf-co-r'), 1.7, MANS.comporta);      // (oberta, ja no es gira més; però s'hi pot tornar a escoltar)
a('pila', 'cfPila', LLOCS.pilaToc, () => e.fase !== 'calma' && !fet.has('pila'), () => un('pila', () => void laPila()), 3.2);
a('guix', 'cfGuix', LLOCS.guix, () => e.fase !== 'tempesta', () => C(decidit('radio-nivells') ? 'cf-gx-r' : 'cf-gx'), 2); a('espera', 'cfEspera', LLOCS.caseta.clone().add(V(0, 1.4, -3.2)), () => true, () => C('cf-es'), 1.7); a('caseta', 'cfCaseta', LLOCS.galleda, () => true, () => C('cf-cs'), 1.6); a('micro', 'cfMicro', LLOCS.caseta.clone().add(V(-1.6, 0.5, 1.8)), () => true, () => void elMicro(), 1.7, EMISSORA.clone().add(V(0.175, 0.24, -0.1)));
a('guarda4', 'cfGuarda', LLOCS.guarda4.clone().add(V(0, 1, 3.4)), () => true, () => C('cf-g4r', 'cf-g4'), 2.4);
a('cobert', 'cfCobert', PORTES.cobert.p.clone().setY(1), () => e.fase === 'tempesta', () => void acaba(), 2);
for (const [n, p] of Object.entries(PONTS) as [Pont, { x: number; z: number }][]) for (const s of [-1, 1]) a('pont-' + n + s, 'cfPont', V(p.x + s * 5, 1, p.z), () => tancats[n], () => C('cf-pont'), 2.6);

/** (1886) La roda de la comporta, a pes de braços; se sent l'aigua quan ja ha girat. */
async function giraComporta(): Promise<void> {
  e.ocupada = true; so.to(220, 160, 1.2, 0.1); if (art) await art.volant.gira(bruna, volta += 2.6); else await espera(1.6); e.ocupada = false;
  e.com = true; L('cf-co-r', 'cf-co1', 'te-a-v');
}
let volta = e.com ? 2.6 : 0; art?.volant.posa(volta);
/** (1885, 1892) La mascareta: la despenja, se l'enduu a la cara amb la mà, i llavors ja la porta. */
async function posaMascareta(): Promise<void> {
  e.masc = true; e.ocupada = true;
  if (art && careta) {
    const ma = bruna.os('R_Hand') ?? bruna.os('R Hand'), m = art.peces.mascareta.clone(), f = V(Math.sin(bruna.rumb), 0, Math.cos(bruna.rumb)); art.visites.visible = false; scene.updateMatrixWorld(true);
    if (ma) { ma.getWorldPosition(m.position).addScaledVector(f, 0.11); m.rotation.y = bruna.rumb + Math.PI; m.scale.set(0.72, 0.64, 0.74).multiplyScalar(bruna.mida); scene.add(m); ma.attach(m); }
    await espera(0.45);
    // de la mà a la cara: les dues mans la hi porten, i no apareix posada mentre el braç encara és al quadre
    const va = async (dura: number, fes: (k: number) => void) => { const t0 = tempsJoc(); for (let t = 0; t < dura; t = (tempsJoc() - t0) / 1000) { fes(THREE.MathUtils.smoothstep(t / dura, 0, 1)); await espera(0.01); } fes(1); };
    scene.updateMatrixWorld(true); scene.attach(m); const p0 = m.position.clone(), q0 = m.quaternion.clone(), pc = V(), qc = new THREE.Quaternion(), ec = V(), T = bruna.tiba; T.on.copy(p0); T.enrere = 0;
    await va(0.65, (k) => { careta!.matrixWorld.decompose(pc, qc, ec); m.position.lerpVectors(p0, pc, k); m.quaternion.slerpQuaternions(q0, qc, k); T.on.copy(m.position).addScaledVector(f, 0.05 * k).y -= 0.03; T.w = Math.min(1, k * 4); });
    m.removeFromParent(); careta.visible = true; await espera(0.25); await va(0.4, (k) => { T.w = 1 - k; });
  }
  e.ocupada = false; void surt();
}

// ---- Les escenes: la càmera deixa la Vet i mira el que cal ----
/** La E o el clic, quan ningú no parla, passen al pla següent. */
let salta = false; const mira = async (s: number) => { salta = false; for (let q = 0; q < s && !salta; q += 0.05) await espera(0.05); }, Y = V(0, 1, 0), cap_ = (de: THREE.Vector3, a: THREE.Vector3) => Math.atan2(a.x - de.x, a.z - de.z);
/** Amb la mascareta posada: a la torre, una llançadora acaba de carregar i se'n va. */
async function surt(): Promise<void> {
  if (!pujada || fet.has('enlaira')) { L('cf-masc2', 'cf-surt'); return; } e.ocupada = true; fet.add('enlaira');
  await veus.diu('cf-masc2'); const B = bruna.pos.clone(), torre = (x: number, y: number, z: number) => V(x, 0, z).applyAxisAngle(Y, GIR).add(LLOCS.torre).setY(y), nau = torre(ANDANA.x, ANDANA.y + 1.6, 0);
  pujada.enlaira(); for (const q of [0, 700, 1400]) despres(() => so.to(590, 590, 0.35, 0.09), q); bruna.rumb = cap_(B, nau);
  pla.posa([torre(17.6, 21.9, 6.2), nau], [torre(16.8, 22.5, 6.8), nau.clone().add(V(0, 0.5, 0))], 5, 44); await mira(4.6);
  const ull = B.clone().add(V(0.75, 0.55, 0)).addScaledVector(V(Math.sin(bruna.rumb), 0, Math.cos(bruna.rumb)), -2.5), on = pujada.mig; pla.va(() => { on.lerp(pujada.mig, 0.12); const d = on.clone().sub(ull).normalize(); return [ull, ull.clone().add(d.setY(Math.min(d.y, 0.62)))]; }, 50); await mira(5.4);
  mirant = 1; const f = V(Math.sin(bruna.rumb), 0, Math.cos(bruna.rumb)), c = V(f.z, 0, -f.x), q0 = B.clone().addScaledVector(f, 1.35).addScaledVector(c, 0.45); pla.posa([q0.clone().setY(1.38), B.clone().setY(1.62)], [q0.clone().addScaledVector(f, -0.15).setY(1.42), B.clone().setY(1.64)], 6, 34); await veus.diu('cf-surt');
  mirant = 0; pla.treu(); pujada.sola = true; e.ocupada = false;
}
/** El cap de la Vet en una escena: amunt (1) o cap a les mans (−1). I el que hi té. */
let mirant = 0, mirantK = 0, aLesMans: THREE.Object3D | null = null, mansK = 0, agafatT = 0;
/** La pila: de lluny, les tres coses de prop, i la que tria, a les mans mentre l'Iri li pregunta què ha trobat. */
async function laPila(): Promise<void> {
  e.ocupada = true; const P = LLOCS.pila, f = V(1, 0, -1).normalize(), c = V(f.z, 0, -f.x), B = P.clone().addScaledVector(f, -7.55).setY(0.05), a_ = (endavant: number, y: number, costat: number) => B.clone().addScaledVector(f, endavant).addScaledVector(c, costat).setY(y);
  bruna.teletransporta(B); bruna.rumb = Math.atan2(f.x, f.z); yaw = Math.atan2(-f.x, -f.z); pitch = -0.15;
  pla.posa([a_(-3.6, 0.7, 1.7), a_(6, 2.5, 0)], [a_(-2.9, 1.1, 1.3), a_(6, 2.2, 0)], 6, 52); await veus.diu('cf-pi1');
  pla.posa([a_(0.05, 1.5, 0.62), a_(1.0, 0.5, 0)], [a_(0.2, 1.36, 0.5), a_(1.02, 0.5, 0)], 7, 46); e.cosa = (await veus.tria('cf-t-cullera', 'cf-t-sabata', 'cf-t-pissarra', 'cf-t-res')) ?? 'cf-t-res';
  const o = coses[e.cosa.slice(5)]; if (o) { pla.posa([a_(0.8, 1.15, 2.75), a_(0.3, 0.98, 0)], null, 1, 44); bruna.allarga(o.position.clone(), 'agafa'); await espera(MA); so.cop(700, 0.06, 0.2); aLesMans = o; await mira(1.5); mirant = -1; pla.posa([a_(0.0, 1.78, 0.5), a_(0.34, 1.15, 0.02)], [a_(0.05, 1.72, 0.44), a_(0.34, 1.15, 0.02)], 4, 34); await mira(2.2);      /* (2118) per damunt de l'espatlla: el que mira ella */ }
  mirant = o ? -1 : 0; pla.posa([a_(1.35, 1.52, 0.5), a_(0.05, 1.27, 0)], [a_(1.2, 1.52, 0.42), a_(0.05, 1.3, 0)], 7, 38); await mira(o ? 1.4 : 0.3); await veus.diu('cf-pi2'); mirant = 0; await mira(0.7); await veus.diu('cf-pi3');
  if (o) { mirant = -1; await mira(0.9); o.visible = false; aLesMans = null; } mirant = 0; pla.treu(); e.ocupada = false;
}
/** (1694) El micròfon de sota el termos: qui ha sentit la ràdio de la presa ho lliga; qui ja ha parlat amb la dona de Lessa (a la tempesta), també. Si l'Iri li va contestar, dos clics. */
async function elMicro(): Promise<void> {
  const nou = !fet.has('micro'), sent = decidit('radio-nivells'), parlada = e.fase === 'tempesta', prem = (s: boolean) => { so.cop(2400, 0.018, 0.22); (pilot.material as THREE.MeshStandardNodeMaterial).emissiveIntensity = s ? 6 : 0; };
  fet.add('micro'); e.ocupada = true;
  if (nou) { const c = LLOCS.caseta, k = (x: number, y: number, z: number) => c.clone().add(V(x, y, z)); bruna.teletransporta(k(-1.95, 0.05, 1.2)); bruna.rumb = cap_(bruna.pos, EMISSORA); pla.posa([k(-1.25, 0.95, 0.3), k(-1.62, 0.56, 1.8)], [k(-1.42, 0.4, 0.95), k(-1.66, 0.16, 1.8)], 3.4, 36); await mira(2.4); }
  if (nou) { bruna.allarga(EMISSORA.clone().add(V(0.175, 0.24, -0.1)), 'agafa'); await espera(MA); }      // (1882) el pilot s'encén quan la mà hi és
  prem(true); so.to(1500, 1350, 0.5, 0.008); await mira(0.8); await veus.diu(sent ? (parlada ? 'cf-mc-rd' : 'cf-mc-r') : parlada ? 'cf-mc-d' : 'cf-mc'); prem(false);
  if (nou && decidit('radio-resposta')) { await mira(0.7); for (let i = 0; i < 2; i++) { prem(true); await mira(0.16); prem(false); await mira(0.3); } await veus.diu('cf-mc-c'); }
  if (nou) pla.treu(); e.ocupada = false;
}
// picar un dipòsit: el buit ressona; i a la tempesta, l'Iri diu si s'hi acosta
let picaAbans = 0;
DIPOSITS.forEach((d, i) => a('dip' + i, 'cfPica', V(d.x, 1, d.z), () => e.masc, () => {
  oida.pica(!!d.buit); if (e.fase !== 'tempesta') return; const l = aPla(bruna.pos, SIRENES[MOLL_IRI]), p = picaAbans; picaAbans = l;
  void espera(1.2).then(async () => { while (e.ocupada) await espera(0.2); if (!p) L('cf-p1'); else if (l < p - 4) { if (fet.has('prop')) C('cf-p2'); else { fet.add('prop'); L('cf-p2', 'cf-p3'); } } else if (l > p + 4) C('cf-p4'); else C('cf-p1'); });
}, R_DIP + 1.5));

/** D'on surt a cada travessa: amb vent, dels serveis; a la tempesta, de la porta de llevant del barri (1691), davant del pont del sud. */
function entrada(f: Fase): THREE.Vector3 { return f === 'tempesta' ? PORTES.barriE.p.clone().add(V(1.6, 0.05, 0)) : PORTES.serveisE.p.clone().add(V(1.6, 0.05, 0.4)); }
/** D'una travessa a l'altra: el que hi ha a dins ja és fet a la part 4. */
async function passa(f: Fase): Promise<void> {
  if (PART) return torna(f);
  e.ocupada = true; so.cop(200, 0.8, 0.5); e.negre = true; await espera(1.6); e.fase = f; pujada?.amaga(); if (f === 'tempesta') { fet.add('ulleres'); ulleres.posa(true, true); } bruna.teletransporta(entrada(f)); bruna.rumb = Math.PI / 2; yaw = -Math.PI / 2; camp.avis = f === 'tempesta' ? 2 : 1; Object.assign(ara, TEMPS[f]); tint.set(ara.tint);
  if (f === 'tempesta') { posaPont('nord', true); posaPont('mig', true); posaPont('sud', false); } mostraAjuda = 0; await espera(0.6); e.negre = false; e.ocupada = false;
  if (f === 'tempesta') L('cf-k', 'cf-t1', 'cf-t2', 'cf-t3', 'cf-t4', 'cf-t5'); else L('cf-k');
}
async function acaba(): Promise<void> {
  if (PART) return torna('fi');
  e.fase = 'fi'; e.ocupada = true; so.cop(160, 1, 0.6); e.negre = true; await espera(1.4); const m = Math.floor(e.t / 60), s = String(Math.floor(e.t % 60)).padStart(2, '0');
  mostraPista(X.fi.replace('{t}', `${m}:${s}`).replace('{r}', X.cops[Math.min(2, e.agafada)].replace('{n}', String(e.agafada))).replace('{c}', X.coses[e.cosa as keyof typeof X.coses]), 600);
}

/** A la partida: la porta torna a la terminal, que ja és desada al lloc on s'entra; aquí s'hi apunta el que s'ha sabut i el temps. */
let fora = false;
async function torna(f: Fase): Promise<void> {
  e.ocupada = true; so.cop(200, 0.8, 0.5); e.negre = true; await espera(1.2); while (!veus.totCallat) await espera(0.1); fora = true;
  if (!DESA) { passaA('surt', segueixProva(`inici=${f === 'vent' ? 'serveis' : f === 'tempesta' ? 'torna4' : 'canal4'}`)); return; }
  const p = llegeixTerminal(); if (p) { const trams = p.e.trams as Record<string, number>; trams.fora = (trams.fora ?? 0) + e.t; if (f === 'tempesta') p.e.sirena = p.e.aigua = true; p.e.llum = e.llum; p.e.pila = fet.has('pila'); desaTerminal(p); }
  if (e.cosa !== 'cf-t-res') for (const c of ['cullera', 'sabata', 'pissarra'] as const) decideix(`cosa-${c}`, e.cosa === `cf-t-${c}`);
  posaZona('terminal'); passaA('surt', location.pathname);
}
let desatT = 0;
function desaAra(): void {
  if (!DESA || fora || !engegat || e.ocupada || e.negre || !veus.totCallat || veus.triant.length) return; const b = bruna.pos;
  desaFora('cabal', { v: 1, e: JSON.parse(JSON.stringify(e)), fet: [...fet], tancats: { ...tancats }, on: { pos: [b.x, b.y, b.z], rumb: bruna.rumb } });
}
addEventListener('pagehide', desaAra); document.addEventListener('visibilitychange', () => { if (document.hidden) desaAra(); });

// ---- Les sirenes, d'oïda ----
const RF = RAPIER.QueryFilterFlags.EXCLUDE_KINEMATIC; let senti = { a: 0, f: 0, t: -9, tapada: false };
/** Des d'on és la Vet: cap on sona, quanta força té i si hi ha un dipòsit al mig (l'hangar mateix no compta). */
function escolta(p: THREE.Vector3): { d: number; angle: number; tapada: boolean } {
  const o = bruna.pos.clone().setY(OIDA_Y), v = p.clone().setY(OIDA_Y).sub(o), d = v.length(); v.divideScalar(d); const h = mon.castRay(new RAPIER.Ray(o, v), Math.max(0, d - 8), true, RF);
  return { d, angle: Math.atan2(v.x * Math.cos(yaw) - v.z * Math.sin(yaw), -v.x * Math.sin(yaw) - v.z * Math.cos(yaw)), tapada: !!h };
}
function sirena(k: number): void {
  const q = escolta(SIRENES[k]), forca = clamp(1.25 - q.d / 190, 0.12, 1); oida.toca(TONS[k], Math.sin(q.angle), Math.max(0, -Math.cos(q.angle)), forca, q.tapada);
  if (k === MOLL_IRI) senti = { a: q.angle, f: forca * (q.tapada ? 0.25 : 1), t: e.t, tapada: q.tapada };
}
/** La mascareta, a la cara: lligada a l'os del cap. */
let careta: THREE.Object3D | null = null;
function posaCareta(): void { if (!art) return; let os: THREE.Object3D | null = null; bruna.grup.traverse((o) => { if ((o as THREE.Bone).isBone && /head$/i.test(o.name)) os = o; }); if (os) { const cap = os as THREE.Object3D; scene.updateMatrixWorld(true); const p = cap.getWorldPosition(V()), d = V(Math.sin(bruna.rumb), 0, Math.cos(bruna.rumb)); careta = art.peces.mascareta.clone(); careta.matrixAutoUpdate = false; const q = new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), bruna.rumb), w = new THREE.Matrix4().compose(p.clone().addScaledVector(d, CARETA[1] * bruna.mida).add(V(0, CARETA[0] * bruna.mida, 0)), q, V(0.72, 0.64, 0.74).multiplyScalar(bruna.mida)); careta.matrix.copy(cap.matrixWorld).invert().multiply(w); cap.add(careta); cintes(careta as THREE.Mesh, bruna.grup); careta.visible = e.masc; } }
let sirT = 2.5, sirK = 0;

// ---- La ronda: dos guardes amb el fanal (../ronda.ts) ----
const vestit = await carregaRonda();
const rondes = RONDES.map((cami, i) => {
  const ro = new Ronda(vestit), g = ro.g, ll = new THREE.SpotLight(0xffe2ae, 60, 24, 0.5, 0.7, 1.1); ll.position.set(-0.22, 1.05, 0.62); ll.target.position.set(-0.1, 0.3, 7); g.add(ll, ll.target); scene.add(g);
  g.position.set(cami[0][0], 0, cami[0][1]); return { ro, g, cami, i: 1, atura: 0, calma: 6 + i * 3 };
});
/** Si la veu: de cara, a prop (segons la pols) i sense res al mig. */
function veu(r: (typeof rondes)[0]): boolean {
  const v = bruna.pos.clone().sub(r.g.position), d = Math.hypot(v.x, v.z), abast = e.fase === 'calma' ? 9 : rafega > 0.5 ? 4.5 : 7; if (d > abast) return false; const c = (v.x * Math.sin(r.g.rotation.y) + v.z * Math.cos(r.g.rotation.y)) / Math.max(d, 0.01); if (c < 0.35 && d > 2) return false;
  const o = r.g.position.clone().setY(1.5), u = bruna.pos.clone().setY(1.5).sub(o), l = u.length(); return !mon.castRay(new RAPIER.Ray(o, u.divideScalar(l)), l - 0.4, true, RF);
}
/** (2077) La ronda espera resposta: la pista parla d'això. */
let demana = false;
async function atura(r: (typeof rondes)[0]): Promise<void> {
  e.ocupada = true; r.atura = 1e9; so.cop(420, 0.1, 0.3); r.g.rotation.y = Math.atan2(bruna.pos.x - r.g.position.x, bruna.pos.z - r.g.position.z); bruna.rumb = cap_(bruna.pos, r.g.position); yaw = bruna.rumb + Math.PI; pitch = -0.08;
  { const f = V(Math.sin(bruna.rumb), 0, Math.cos(bruna.rumb)), o = bruna.pos.clone().setY(1.68).addScaledVector(V(-f.z, 0, f.x), 0.52), p = o.clone().addScaledVector(f, -lliure(o, f.clone().negate(), 1.15)); pla.posa([p, r.g.position.clone().setY(1.42)], [p.clone().addScaledVector(f, 0.25), r.g.position.clone().setY(1.46)], 6, 46); }
  // (1853) s'aguanten la mirada
  const ulls = (o: THREE.Object3D | undefined) => (o?.getWorldPosition(V()) ?? V()).add(V(0, 0.08, 0)); r.ro.mirada.on = ulls(bruna.os('Head')); bruna.atenta = ulls(r.ro.os('Head')); const deixa = () => { r.ro.mirada.on = bruna.atenta = null; };
  demana = true; await veus.diu('cf-ro'); const t = await veus.tria('cf-t-perdut', 'cf-t-mant', 'cf-t-dip'); demana = false;
  if (t === 'cf-t-dip') { await veus.diu('cf-ro-ok'); deixa(); r.atura = 0; r.calma = 45; pla.treu(); e.ocupada = false; return; }
  await veus.diu('cf-ro-mal'); e.agafada++; e.negre = true; await espera(1.3); deixa(); pla.treu();
  // a la porta més propera (a la tempesta, a la caseta), i el pont més proper, tancat; sempre en queda un d'obert
  const portes = e.fase === 'tempesta' ? [PORTES.caseta] : [PORTES.taller, PORTES.serveisO, PORTES.serveisE, PORTES.cobert], p = [...portes].sort((x, y) => aPla(x.p, bruna.pos) - aPla(y.p, bruna.pos))[0], oberts = (Object.keys(PONTS) as Pont[]).filter((k) => !tancats[k]);
  if (oberts.length > 1) posaPont(oberts.sort((x, y) => aPla(V(PONTS[x].x, 0, PONTS[x].z), bruna.pos) - aPla(V(PONTS[y].x, 0, PONTS[y].z), bruna.pos))[0], true);
  bruna.teletransporta(p.p.clone().addScaledVector(p.n, 1.6).setY(0.05)); bruna.rumb = Math.atan2(p.n.x, p.n.z); yaw = Math.atan2(-p.n.x, -p.n.z); r.atura = 0; for (const q of rondes) q.calma = 30; await espera(0.5); e.negre = false; e.ocupada = false;
}
/** (2081) La segona canonada, la que va recta: s'hi pica des de totes dues bandes. */
const TOC1 = CANONADES[1].toc, TOC1_X = TOC1.x, MA1 = MANS.canonades[1], MA1_X = MA1.x;
function bandaCanonada(): void { const o = bruna.pos.x < 88; TOC1.x = o ? 176 - TOC1_X : TOC1_X; MA1.x = o ? 176 - MA1_X : MA1_X; }
function pasRondes(dt: number): void {
  bandaCanonada();
  for (const r of rondes) {
    if (aPla(r.g.position, bruna.pos) < 70) r.ro.pinta(dt); r.calma -= dt; if (r.atura > 0) { r.atura -= dt; r.ro.gest = e.ocupada ? 'dreta' : 'mira'; r.ro.mou(dt, 0, r.g.rotation.y); continue; } const [x, z] = r.cami[r.i], dx = x - r.g.position.x, dz = z - r.g.position.z, d = Math.hypot(dx, dz); if (d < 0.6) { r.i = (r.i + 1) % r.cami.length; r.atura = 1.4; continue; }
    r.g.position.x += dx / d * 1.15 * dt; r.g.position.z += dz / d * 1.15 * dt; r.ro.mou(dt, 1.15, Math.atan2(dx, dz), 4);
    if (!e.ocupada && r.calma <= 0 && e.masc && e.fase !== 'fi' && veus.totCallat && !bruna.anant && !bruna.agafat && veu(r)) void atura(r);      // (si té la mà a punt de tocar una cosa, primer l'acaba)
  }
}

// ---- La pols que passa ----
const N = 420, pols = new THREE.InstancedMesh(new THREE.BoxGeometry(0.5, 0.012, 0.012), new THREE.MeshBasicNodeMaterial({ color: 0xcfc8b6, transparent: true, opacity: 0.42, depthWrite: false }), N), grans = Array.from({ length: N }, () => V(Math.random() * 30, Math.random() * 6, Math.random() * 30)), M = new THREE.Matrix4(); pols.frustumCulled = false; scene.add(pols);

// ---- Les tecles, el ratolí i les pistes ----
let yaw = -Math.PI / 2, pitch = -0.1, engegat = false, accio: Accio | null = null, pistaFins = 0, marcaFins = 0, mostraAjuda = 26, bloqMaj = false; const tecles = new Set<string>(), prova = { va: null as THREE.Vector3 | null, cam: null as [THREE.Vector3, THREE.Vector3] | null, corre: true };
const mostraPista = (t: string, s: number) => { el('pista').innerHTML = t; pistaFins = tempsJoc() + s * 1000; };
const pista = (): keyof typeof X.pistes => (demana ? 'ronda' : !e.masc ? 'mascareta' : e.fase === 'calma' ? 'calma' : e.fase === 'vent' ? (!e.sir ? 'sirenes' : !e.can ? (['canonada', 'canonada2', 'canonada1'] as const)[Math.min(2, CANONADES.filter((_, i) => fet.has('cano' + i)).length)] : !e.com ? 'comporta' : 'torna') : fet.has('sota-sirena') ? 'tempesta3' : bruna.pos.x > 14 ? 'tempesta2' : 'tempesta');      // (1975: la sirena és a la paret de l'hangar, i la porta, 56 m a l'esquerra: es diu des del principi, i el cercle hi porta)
/** (1968) El camí, i no la línia recta. (1969) De les canonades, la franja de la més propera que encara no s'ha picat. */
let ruta: Ruta | null = null;
let canoAra: THREE.Vector3 | null = null;
const canonada = (): THREE.Vector3 => { const q = CANONADES.filter((_, i) => !fet.has('cano' + i)).map((c) => ({ p: c.toc, d: ruta!.metres(bruna.pos, c.toc) })).sort((x, y) => x.d - y.d), ara = q.find((c) => c.p === canoAra);      // (2166) no canvia d'objectiu a mig camí: només si l'altra és 12 m més a prop
  return canoAra = ara && ara.d < q[0].d + 12 ? ara.p : q[0].p; };
const objectiu = (): THREE.Vector3 | null => { const k = pista(); return k.startsWith('canonada') ? canonada() : ({ mascareta: LLOCS.mascareta, calma: PORTES.serveisO.p, sirenes: LLOCS.sirenes, comporta: LLOCS.comporta, torna: PORTES.serveisE.p, tempesta: PORTES.cobert.p, tempesta2: PORTES.cobert.p, tempesta3: PORTES.cobert.p } as Record<string, THREE.Vector3>)[k]; };
const potTocar = (x: Accio) => x.si() && !e.ocupada && Math.hypot(x.on.x - bruna.pos.x, x.on.z - bruna.pos.z) < x.abast;
const toca = (id?: string): boolean => { const x = id ? accions.find((k) => k.id === id && potTocar(k)) : accio; if (!x) return false; const dip = x.id.startsWith('dip'), on = dip ? bruna.pos.clone().sub(x.on).setY(0).normalize().multiplyScalar(R_DIP).add(x.on) : x.ma ?? x.on, f = familia(x.nom); veus.tocat = x.id;
  bruna.acosta(on, () => { if (!potTocar(x)) return; so.accio(f); x.fes(); }, id ? 9 : x.ma ? 0.55 : Math.min(0.7, x.abast * 0.5), f); return true; };      // (1882, 1883) s'hi acosta, i `fes` és quan la mà hi arriba
posaControls(() => 'cabal');
for (const n of ['keydown', 'keyup', 'mousemove'] as const) window.addEventListener(n, (v) => { bloqMaj = v.getModifierState('CapsLock'); });
window.addEventListener('keydown', (k) => { tecles.add(k.code); if (k.repeat || !engegat) return; if (k.code === 'KeyE' && !veus.avanca()) { if (pla.hi) salta = true; else toca(); } if (k.code === 'Enter' && !veus.avanca()) salta = true; const n = /^(?:Digit|Numpad)([1-9])$/.exec(k.code); if (n) veus.numero(Number(n[1])); if (k.code === 'KeyQ' && e.fase !== 'fi') { mostraPista(X.pistes[pista()], 7); marcaFins = tempsJoc() + 12000; } if (k.code === 'KeyR' && e.fase === 'fi') location.reload(); if (k.code === 'Space') k.preventDefault(); });
window.addEventListener('keyup', (k) => tecles.delete(k.code)); addEventListener('blur', () => tecles.clear());
renderer.domElement.addEventListener('mousedown', () => { if (!engegat) return; if (document.pointerLockElement) { if (!veus.avanca()) salta = true; } else void renderer.domElement.requestPointerLock()?.catch?.(() => {}); });
window.addEventListener('mousemove', (m) => { if (document.pointerLockElement !== renderer.domElement) return; yaw -= m.movementX * 0.0023 * opcions.ratoli; pitch = clamp(pitch - m.movementY * 0.0021 * opcions.ratoli, -0.9, 0.7); });
addEventListener('resize', () => { camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); renderer.setSize(innerWidth, innerHeight); });
const css = document.createElement('style'); css.textContent = `#cfAjuda { left: 22px; top: 18px; font: 15px/1.75 system-ui; background: rgba(11,13,16,.62); padding: 10px 16px; border-radius: 8px; white-space: pre-line; } #ajuda { display: none; } html.pla #cfAjuda, html.pla:not(.demana) #pista, html.pla #clicaRatoli, html.pla #on { opacity: 0 !important; }
  #cfOida { left: 50%; top: 50%; width: 0; height: 0; } #cfOida i { position: absolute; left: -46px; top: -38vh; width: 120px; height: 34px; margin-left: -14px; border-top: 9px solid #ffd79a; border-radius: 50%; filter: drop-shadow(0 0 9px rgba(255,190,110,.9)); } body:has(#pista.hi) #cfOida i { top: -20vh; } #cfVel { position: fixed; inset: 0; pointer-events: none; background: radial-gradient(ellipse at center, transparent 45%, rgba(60,54,44,.55)); opacity: 0; }`; document.head.append(css);
const hud = (id: string) => { const d = document.createElement('div'); d.id = id; d.className = 'hud'; document.body.append(d); return d; }, hAjuda = hud('cfAjuda'), hOida = hud('cfOida'); hAjuda.innerHTML = X.ajuda; hOida.innerHTML = '<i></i>'; const vel = document.createElement('div'); vel.id = 'cfVel'; document.body.append(vel);

// ---- La càmera, darrere seu ----
const cap = V(), pivot = V(), rellotge = new THREE.Timer(); let dist = 3.6, frame = 0;
/** (1970) Una bola, i no un raig: arran d'un dipòsit, el raig se n'allunyava de biaix i la vora del quadre s'hi ficava. */
const BOLA = new RAPIER.Ball(0.24), lliure = (o: THREE.Vector3, d: THREE.Vector3, l: number) => { const h = mon.castShape(o, { x: 0, y: 0, z: 0, w: 1 }, d, BOLA, 0, l, false, RF); return h ? Math.max(0.1, h.time_of_impact - 0.04) : l; };
/** (2067) D'esquena a una porta no hi cap res darrere: la càmera s'aparta de costat, sense tocar cap on porten les tecles (com camera-lliure.ts). */
let costat = 0;
function mouCamera(dt: number): void {
  const mira = (c: number) => cap.set(-Math.sin(yaw + c) * Math.cos(pitch), Math.sin(pitch), -Math.cos(yaw + c) * Math.cos(pitch)), lloc = (c: number) => lliure(pivot, mira(c).clone().negate(), 2.4);
  if (frame > 3) { let c = 0; if (lloc(0) < 1.25) { const s = costat < -0.02 ? -1 : 1; for (const d of [0.5, 0.9, 1.3, 1.7]) { for (const k of [s, -s]) if (lloc(d * k) >= 2.2) { c = d * k; break; } if (c) break; } } costat = Math.abs(costat - c) < 0.005 ? c : damp(costat, c, 6, dt); }
  mira(costat); const dreta = V(Math.cos(yaw), 0, -Math.sin(yaw)), p0 = bruna.pos.clone().setY(bruna.pos.y + 1.5);
  pivot.lerp(p0.addScaledVector(dreta, lliure(p0, dreta, 0.45)), frame < 3 ? 1 : 1 - Math.exp(-dt * 16)); const enrere = cap.clone().negate(), vol = e.fase === 'tempesta' ? 2.9 : 3.8, d = lliure(pivot, enrere, vol); dist = d < dist ? damp(dist, d, 24, dt) : damp(dist, d, 3, dt); dist = Math.min(dist, d + 0.1);
  camera.position.copy(pivot).addScaledVector(enrere, dist); camera.position.y = Math.max(0.25, camera.position.y); if (rafega > 0.3) camera.position.add(V(Math.sin(e.t * 13) * 0.012, Math.sin(e.t * 17) * 0.012, 0).multiplyScalar(rafega)); camera.lookAt(pivot.clone().add(cap));
  if (prova.cam) { camera.position.copy(prova.cam[0]); camera.lookAt(prova.cam[1]); } bruna.grup.visible = !!prova.cam || dist > 0.7; if (!prova.cam && pla.pas(dt, camera)) bruna.grup.visible = true;
}
const ONS = el('on');
function marca(): void {
  const fi = tempsJoc() < marcaFins && !e.negre ? (ruta ??= new Ruta(mon, tancats), objectiu()) : null; ONS.classList.toggle('hi', !!fi); if (!fi) return; const { on: o, metres } = ruta!.cap(bruna.pos, fi); camera.updateMatrixWorld(); const alFinal = Math.hypot(o.x - fi.x, o.z - fi.z) < 0.1, q = o.clone().setY(alFinal && pista().startsWith('canonada') ? 1.1 : 1.6).applyMatrix4(camera.matrixWorldInverse), W = innerWidth, H = innerHeight, k = H / 2 / Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) / Math.max(0.1, Math.abs(q.z)); let x = q.x * k, y = -q.y * k;      // (2095) a les canonades, a l'alçada del tub
  // (2095) i si cau damunt de l'Iri, al seu costat, com a la vall (main.ts)
  if (q.z < -0.1) { const pant = (h: number) => { const r = bruna.pos.clone().setY(bruna.pos.y + h).applyMatrix4(camera.matrixWorldInverse), kk = H / 2 / Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) / Math.max(0.1, Math.abs(r.z)); return { x: r.x * kk, y: -r.y * kk, z: r.z }; }, peus = pant(0), dalt = pant(1.75), ample = Math.max(45, Math.abs(peus.y - dalt.y) * 0.3); if (q.z < dalt.z - 0.5 && Math.abs(x - dalt.x) < ample && y > dalt.y - 5 && y < peus.y) x = dalt.x + (x < dalt.x ? -1 : 1) * (ample + 32); }
  // (2163) darrere de la càmera, o entre la càmera i la Vet: la fletxa diu cap on ha de tirar ella, i no on cau el punt a la pantalla
  const dv = o.clone().sub(bruna.pos).setY(0), lv = dv.length(), cv = camera.position.clone().sub(bruna.pos).setY(0), darrere = lv > 1.5 && (q.z > -0.1 || -q.z < cv.length() * 0.7);
  if (darrere) { const en = cv.normalize().negate(); x = (-dv.x * en.z + dv.z * en.x) / lv * W; y = -dv.dot(en) / lv * H; }
  const fora = darrere || q.z > -0.1 || Math.abs(x) > W / 2 - 60 || Math.abs(y) > H / 2 - 60; if (fora) { const s = Math.min((W / 2 - 70) / Math.max(1, Math.abs(x)), (H / 2 - (y > 0 && el('peu').classList.contains('hi') ? 190 : 110)) / Math.max(1, Math.abs(y))); x *= s; y *= s; }
  ONS.classList.toggle('fora', fora); ONS.style.transform = `translate(${W / 2 + x}px, ${H / 2 + y}px)`; (ONS.querySelector('.fletxa') as SVGElement).style.transform = `rotate(${Math.atan2(y, x)}rad)`; ONS.querySelector('span')!.textContent = `${Math.round(metres)} m`;
}

const murs = mursBarana(), barana = (p: THREE.Vector3) => Math.min(...murs.map((b) => { const dx = p.x - b.x, dz = p.z - b.z, u = clamp(dx * Math.cos(b.gir) - dz * Math.sin(b.gir), -b.l / 2 - 1, b.l / 2 + 1); return Math.hypot(dx - Math.cos(b.gir) * u, dz + Math.sin(b.gir) * u); }));
let agafada = false, baranaT = 0, alMig = 0;
/** La primera ràfega: les dues mans al front, i se les baixa als ulls (de 0 a 1). */
let ullK = 1;
function baixaUlleres(dt: number): void {
  const abans = ullK, t = bruna.tiba, r = bruna.rumb; ullK = Math.min(1, ullK + dt / 1.3); if (abans < 0.42 && ullK >= 0.42) ulleres.posa(true);
  t.enrere = 0; t.w = smoothstep(ullK, 0, 0.34) * (1 - smoothstep(ullK, 0.68, 1)); bruna.os('Head')!.getWorldPosition(t.on).add(V(Math.sin(r) * 0.15, 0.13 - 0.08 * smoothstep(ullK, 0.4, 0.62), Math.cos(r) * 0.15));
}
function pas(dt: number): void {
  if (e.fase !== 'fi') e.t += dt; const t = (...c: string[]) => (c.some((x) => tecles.has(x)) ? 1 : 0);
  // el vent
  rafT -= dt; if (e.fase === 'vent') { if (rafT <= 0) { buf = buf ? 0 : 1; if (buf) un('bufa', () => mostraPista(X.bufa, 8)); rafT = buf ? 5 + Math.random() * 2 : 9 + Math.random() * 5; if (buf && !fet.has('ulleres') && !e.ocupada && !bruna.agafat && !bruna.anant) un('ulleres', () => { ullK = 0; }); } } else buf = e.fase === 'calma' ? 0 : 0.75; rafega = damp(rafega, buf, 1.3, dt);
  const V0 = TEMPS[e.fase], lluny = V0.lluny + (e.fase === 'vent' ? (17 - V0.lluny) * smoothstep(rafega, 0.05, 0.75) : 0); camp.lluny.value = damp(camp.lluny.value as number, lluny, 3, dt); camp.clar.value = damp(camp.clar.value as number, V0.clar * (1 - rafega * (e.fase === 'vent' ? 1 : 0)), 3, dt); (camp.tint.value as THREE.Color).lerp(tint, 1 - Math.exp(-dt * 3));
  camp.sol.intensity = damp(camp.sol.intensity, V0.sol * (1 - 0.6 * rafega), 3, dt); camp.cel.intensity = damp(camp.cel.intensity, V0.cel, 3, dt); solColor.value.copy(solBase).multiplyScalar(V0.sol / 3.4 * (1 - 0.6 * rafega));
  if (ullK < 1) baixaUlleres(dt); ulleres.pas(dt); if ((baranaT -= dt) < 0) { baranaT = 0.15; agafada = barana(bruna.pos) < 1.5; }
  // al mig d'un carrer, amb una ràfega forta: se li trenca el llum
  if (e.fase === 'vent' && rafega > 0.8 && !agafada && Math.hypot(bruna.vel.x, bruna.vel.z) > 2) { alMig += dt; if (alMig > 3.5 && e.llum) { e.llum = false; so.cop(3200, 0.12, 0.4); C('cf-llum'); } } else alMig = 0;
  let n: Entrada = { z: t('KeyW', 'ArrowUp') - t('KeyS', 'ArrowDown'), x: t('KeyD', 'ArrowRight') - t('KeyA', 'ArrowLeft'), esprint: false, camina: bloqMaj === !!t('ShiftLeft', 'ShiftRight') }, y = yaw; if (e.ocupada || e.negre) n = { x: 0, z: 0, esprint: false, camina: true };
  else if (prova.va) { const d = prova.va.clone().sub(bruna.pos).setY(0); if (d.length() > 0.4) { y = Math.atan2(-d.x, -d.z); n = { x: 0, z: 1, esprint: false, camina: !prova.corre }; } }
  if (rafega > 0.4 && !agafada) n.maxim = e.fase === 'tempesta' ? 2.6 : 1.9; bruna.quietaFixa = veus.triant.length > 0; art?.volant.actualitza(dt); bruna.pas(dt, n, y); mon.timestep = Math.max(dt, 1e-3); mon.step(); pasRondes(dt);
  if (e.fase === 'calma' && e.masc && aPla(bruna.pos, LLOCS.compta) < 14) un('compta', () => { so.to(1800, 900, 0.5, 0.05); L('cf-comp1', 'cf-comp2'); });
  // (1726) per què a la vall s'hi respira i aquí no: a la primera sortida per ràdio, caminant, quan ningú no parla i no hi ha res a tocar
  if (e.fase === 'vent' && !e.ocupada && !e.negre && !accio && !sonant && !picant && veus.totCallat && !veus.triant.length && aPla(bruna.pos, LLOCS.sirenes) > 10) un('aire', () => L('cf-ai1', 'cf-ai2', 'cf-ai3', 'cf-ai4'));
  // (1792) la megafonia busca la 41, cada cop més a prop: amb dos sons fets, i a la tempesta passat el pont
  if (!e.ocupada && !e.negre && veus.totCallat && !veus.triant.length && !sonant && !picant) {
    if (e.fase === 'vent' && +e.sir + +e.can + +e.com >= 2) un('mg2', () => { crida(); L('cf-mg2', 'cf-mg2-i', 'cf-mg2-v'); }); else if (e.fase === 'tempesta' && bruna.pos.x > 28) un('mg5', () => { crida(); L('cf-mg5', 'cf-mg5-v'); });
  }
  if (e.fase === 'tempesta' && !e.ocupada && !e.negre && veus.totCallat && bruna.pos.x > 78 && bruna.pos.x < 138 && bruna.pos.z < -23) un('sota-sirena', () => L('cf-t6'));      // (quan la paret ja es veu: amb la pols, a uns dotze metres)
  // (1975) abans d'anar a parar a l'altra banda de la canonada: la porta queda a l'esquerra
  if (e.fase === 'tempesta' && !e.ocupada && !e.negre && veus.totCallat && bruna.pos.x > 62 && bruna.pos.x < 87 && bruna.pos.z < 14 && bruna.pos.z > -30 && !fet.has('sota-sirena')) un('a-lesquerra', () => L('cf-t7'));
  if (e.fase === 'tempesta' && !e.ocupada && !e.negre && veus.totCallat && senti.t > 0) un('arc', () => mostraPista(X.arc, 8));
  if (e.fase === 'tempesta') { sirT -= dt; if (sirT <= 0 && !e.negre) { sirena(sirK); sirK = (sirK + 1) % 5; sirT = sirK ? 1 : 2.2; } }
  // la pols
  const f = 1.2 + rafega * 15, forca = e.fase === 'calma' ? 0.12 : 0.35 + rafega * 0.65; (pols.material as THREE.MeshBasicNodeMaterial).opacity = 0.42 * forca; for (let i = 0; i < N; i++) { const g = grans[i]; g.x += f * dt; g.y += Math.sin(e.t * 2 + i) * dt * 0.5; for (const [c, m, o] of [['x', 30, camera.position.x], ['z', 30, camera.position.z], ['y', 6, 3]] as const) { while (g[c] - o > m / 2) g[c] -= m; while (g[c] - o < -m / 2) g[c] += m; } const k = clamp((g.distanceTo(camera.position) - 2.6) / 2, 0, 1); pols.setMatrixAt(i, M.makeScale((0.3 + rafega * 1.5) * k, k, k).setPosition(g));      // (cap a tocar de la càmera, que semblaven pals: 1670)
    } pols.instanceMatrix.needsUpdate = true;
}
function pinta(dt: number): void {
  // les mans i el cap, a les escenes
  mansK = damp(mansK, aLesMans && agafatT > 0.9 ? 1 : 0, 5, dt); mirantK = damp(mirantK, mirant, 4, dt); const fv = V(Math.sin(bruna.rumb), 0, Math.cos(bruna.rumb)); bruna.portant.w = mansK; bruna.portant.on.copy(bruna.pos).addScaledVector(fv, 0.31).setY(bruna.pos.y + 1.16);
  if (Math.abs(mirantK) > 0.01) { const esq = V(fv.z, 0, -fv.x); bruna.giraMon('Neck', esq, -0.22 * mirantK); bruna.giraMon('Head', esq, -0.3 * mirantK); }
  if (aLesMans) { const k = 1 - Math.exp(-dt * 7); agafatT += dt; const enMa = agafatT < 1.1, on = enMa ? bruna.os('R Finger2')!.getWorldPosition(V()) : bruna.portant.sot; aLesMans.position.lerp(on, agafatT > 1.6 ? 1 : enMa ? 1 - Math.exp(-dt * 20) : k);      // (2020) primer a la mà que l'ha agafada; quan s'ha redreçat, entre totes dues
    aLesMans.quaternion.slerp(new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), bruna.rumb + Math.PI).multiply(new THREE.Quaternion().setFromAxisAngle(V(1, 0, 0), aLesMans === coses.pissarra ? 1.05 : 0.32)), k);      /* (2118) la pissarra, dreta, que se'n vegin les lletres */ } else agafatT = 0;
  camp.pas(dt, bruna.pos); mouCamera(dt); pujada?.pas(dt, camera, V(1 + rafega * 9, 0, 0)); const p = bruna.pos, fx = Math.sin(bruna.rumb), fz = Math.cos(bruna.rumb); llum.intensity = damp(llum.intensity, TEMPS[e.fase].llum * (e.llum ? 1 : 0.18), 3, dt); llum.position.set(p.x + fx * 0.25, p.y + 1.62, p.z + fz * 0.25); llum.target.position.set(p.x + fx * 6, p.y + 0.4, p.z + fz * 6);
  accio = accions.filter(potTocar).sort((x, w) => (x.id.startsWith('dip') ? 1 : 0) - (w.id.startsWith('dip') ? 1 : 0) || aPla(x.on, p) - aPla(w.on, p))[0] ?? null; el('accio').classList.toggle('hi', !!accio && !e.negre && veus.totCallat); if (accio) el('accio').innerHTML = `<kbd>E</kbd> ${T.accions[accio.nom]}`;
  const s = e.t - senti.t, o = e.fase === 'tempesta' && s < 0.9 ? Math.sin(Math.min(1, s / 0.9) * Math.PI) * (0.45 + 0.55 * senti.f) : 0; hOida.classList.toggle('hi', o > 0); hOida.style.opacity = String(o); hOida.style.transform = `rotate(${senti.a}rad)`; vel.style.opacity = String(rafega * 0.9);
  mostraAjuda -= dt; hAjuda.classList.toggle('hi', mostraAjuda > 0 && tempsJoc() >= pistaFins);      /* (1960) la pista surt al mateix lloc */ el('pista').classList.toggle('hi', tempsJoc() < pistaFins); document.documentElement.classList.toggle('demana', !!demana); el('foscor').classList.toggle('negre', e.negre); el('foscor').classList.toggle('fora', !e.negre); marca();
  if (frame % 15 === 0) { musica.posa(e.fase === 'tempesta' ? null : 'kessel'); if (e.fase === 'vent') musica.tensio(0.2, 0); else if (e.fase === 'tempesta') musica.tensio(0.3, 0); else musica.tensio(0, 0); } musica.actualitza(!veus.totCallat);      // (1914) a la tempesta, només la nota greu: les sirenes i els dipòsits s'han de sentir
  so.ambient(dt, { vent: 0.25 + rafega * 0.9 + (e.fase === 'tempesta' ? 0.4 : 0), dins: e.negre, bomba: 0, radio: e.masc ? 0.12 : 0, aigua: Math.max(clamp(1 - Math.abs(p.x - 12) / 16, 0, 0.6), (pujada?.soroll ?? 0) * clamp(2.4 - aPla(p, LLOCS.torre) / 60, 0.1, 2)), motor: (pujada?.soroll ?? 0) * clamp(2.4 - aPla(p, LLOCS.torre) / 60, 0.1, 2) }); so.camina(bruna, Object.values(PONTS).some((k) => Math.hypot(k.x - p.x, k.z - p.z) < 4.5) ? 'metall' : 'cami'); qualitat.pinta(e.negre || frame < 60);
}
(window as any).__cabal = { pujada, pla, coses, surt, laPila, atura, e, bruna, camp, veus, accions, toca, passa, prova, camera, scene, renderer, mon, rondes, tancats, posaPont, escolta, fet, pas, cap: () => { const o = objectiu(); return o && (ruta ??= new Ruta(mon, tancats)).cap(bruna.pos, o); }, mira: (y: number, p = -0.1) => { yaw = y; pitch = p; }, ocupada: () => e.ocupada, raf: (v: number) => { buf = v; rafT = 9; rafega = v; }, info: () => ({ fase: e.fase, pos: bruna.pos.toArray().map((x) => +x.toFixed(1)), accio: accio?.id, sir: e.sir, can: e.can, com: e.com, agafada: e.agafada, cosa: e.cosa, triant: veus.triant, senti }) };

if (e.fase !== 'calma') { bruna.teletransporta(entrada(e.fase)); tint.set(TEMPS[e.fase].tint); } if (e.fase === 'tempesta') { posaPont('nord', true); posaPont('mig', true); fet.add('ulleres'); }
if (fet.has('ulleres')) ulleres.posa(true, true); for (const k of Object.keys(tancats) as Pont[]) if (PARTIDA?.tancats?.[k]) posaPont(k, true);
/** (1691) Una partida d'abans dels barracons pot haver quedat desada on ara hi ha una paret: llavors, a la porta del barri. */
const aDinsDUnEdifici = (p: THREE.Vector3): boolean => Object.values(EDIFICIS).some(([x0, x1, z0, z1]) => p.x > x0 - 0.3 && p.x < x1 + 0.3 && p.z > z0 - 0.3 && p.z < z1 + 0.3);
if (PARTIDA?.on) { const on = V(...PARTIDA.on.pos); bruna.teletransporta(aDinsDUnEdifici(on) ? PORTES.barriN.p.clone().addScaledVector(PORTES.barriN.n, 1.6).setY(0.05) : on); if (Math.abs(on.x - LLOCS.caseta.x) < 3.4 && on.z - LLOCS.caseta.z > 0.4 && on.z - LLOCS.caseta.z < 3) bruna.teletransporta(V(LLOCS.caseta.x, 0.05, LLOCS.caseta.z - 1));      /* (a la caseta, on abans no topaven ni el banc ni la cadira) */ bruna.rumb = PARTIDA.on.rumb; yaw = Math.atan2(-Math.sin(bruna.rumb), -Math.cos(bruna.rumb)); }
if (e.fase !== 'calma') pujada?.amaga(); else if (e.masc) pujada?.ja(); for (const c of ['cullera', 'sabata', 'pissarra'] as const) if (coses[c] && fet.has('pila') && (e.cosa === `cf-t-${c}` || DESA && decidit(`cosa-${c}`))) coses[c].visible = false;
camp.avis = e.fase === 'calma' ? 0 : e.fase === 'vent' ? 1 : 2; if (art && e.masc) art.visites.visible = false; Object.assign(ara, TEMPS[e.fase]); camp.lluny.value = ara.lluny; camp.clar.value = ara.clar; camp.sol.intensity = ara.sol; camp.cel.intensity = ara.cel; (camp.tint.value as THREE.Color).copy(tint); bruna.pas(0.02, { x: 0, z: 0, esprint: false, camina: true }, 0); posaCareta(); mouCamera(1);
await escalfa(renderer, scene, () => quadreGrafic.prepara(), () => quadreGrafic.pinta());
if (DESA || PART && document.documentElement.dataset.part) await entraFora(renderer.domElement, () => { engega(); oida.engega(); });
else { el('estat').textContent = X.clica; await new Promise<void>((r) => addEventListener('pointerdown', () => { engega(); oida.engega(); void renderer.domElement.requestPointerLock()?.catch?.(() => {}); r(); }, { once: true })); }
if (PART && (e.fase !== 'calma' || e.t > 0)) mostraAjuda = 0;
el('portada').remove(); el('foscor').style.transition = 'opacity .8s'; engegat = true; if (e.t > 0) { /* de tornada a una travessa començada: ja s'ha dit */ } else if (e.fase === 'tempesta') L('cf-k', 'cf-t1', 'cf-t2', 'cf-t3', 'cf-t4', 'cf-t5'); else if (e.fase === 'vent') L('cf-k');
await renderer.setAnimationLoop(() => { rellotge.update(); const dt = Math.min(rellotge.getDelta(), 0.05); if (++frame === 120) confia(); pas(dt); pinta(dt); if (DESA && e.t - desatT > 2) { desatT = e.t; desaAra(); } });
