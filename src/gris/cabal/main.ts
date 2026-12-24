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
import { creaRenderer } from '../../motor';
import { VetReal } from '../vet-real';
import { Ulleres } from '../ulleres';
import { So } from '../so';
import { MA, familia } from '../sons-accions';
import { T, Veus, type Linia, type Tria } from '../veus';
import { posaControls } from '../pausa';
import { entraFora, passaA, segueixProva } from '../part';
import { decideix, desaFora, desaTerminal, llegeixFora, llegeixTerminal, posaZona } from '../desa';
import { opcions } from '../opcions';
import { despres, tempsJoc } from '../temps';
import { escalfa } from '../escalfa';
import { Acabat } from './acabat';
import { Camp } from './camp';
import { CANONADES, DIPOSITS, LLOCS, MOLL_IRI, OIDA_Y, PONTS, PORTES, RONDES, R_DIP, SIRENES, TONS, cossos, mursBarana, type Pont } from './formes';
import { Oida } from './oida';

const Q = new URLSearchParams(location.search), el = (id: string) => document.getElementById(id)!, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), { clamp, damp, smoothstep } = THREE.MathUtils, X = T.cabalFora;
const espera = (s: number) => new Promise<void>((r) => despres(r, s * 1000)), pla = (a: THREE.Vector3, b: THREE.Vector3) => Math.hypot(a.x - b.x, a.z - b.z);
const { renderer, confia } = await creaRenderer(T.ui.grafica); await RAPIER.init();
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(62, innerWidth / innerHeight, 0.1, 2600), mon = new RAPIER.World({ x: 0, y: -9.81, z: 0 }), tanca = cossos(mon);
const art = Q.has('gris') ? null : new Acabat(); await art?.carrega();
const camp = new Camp(scene, art), veus = new Veus(), so = new So(), oida = new Oida(), bruna = new Bruna(mon, 'vet');
/** On va la mascareta: amunt i endavant de l'os del cap (m). */
const CARETA = [-0.034, 0.073];
const D0 = PORTES.taller.p.clone().add(V(1.4, 0.05, 0)); await bruna.inicia(scene, D0); bruna.rumb = Math.PI / 2;
const solColor = uniform(new THREE.Color(1, 0.9, 0.75)), vetReal = new VetReal(); vetReal.posaGrisa(true);
await vetReal.inicia(bruna, { solDir: uniform(V(-60, 90, 50).normalize()), solColor, horitzo: uniform(new THREE.Color('#a9a59a')), zenit: uniform(new THREE.Color('#7d8388')) } as never, renderer); mon.step();
/** Amb vent, les ulleres als ulls: se les baixa a la primera ràfega, i a la tempesta ja les porta. */
const ulleres = new Ulleres(); await ulleres.inicia(bruna.grup);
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

// ---- El que es toca ----
interface Accio { id: string; nom: keyof typeof T.accions; on: THREE.Vector3; abast: number; si: () => boolean; fes: () => void }
const accions: Accio[] = [], a = (id: string, nom: Accio['nom'], on: THREE.Vector3, si: () => boolean, fes: () => void, abast = 1.7) => accions.push({ id, nom, on, si, fes, abast });
a('mascareta', 'cfMascareta', LLOCS.mascareta, () => !e.masc, () => { e.masc = true; if (careta) careta.visible = true; if (art) art.visites.visible = false; L('cf-masc1', 'cf-masc2'); despres(() => L('cf-surt'), 5200); });
a('retolFora', 'cfRetol', LLOCS.retolFora, () => true, () => C('cf-r-fora')); a('retolPols', 'cfRetol', LLOCS.retolPols, () => true, () => C('cf-r-pols'));
a('serveis', 'cfEntra', PORTES.serveisO.p.clone().setY(1), () => e.fase === 'calma' && e.masc, () => void passa('vent'), 2);
a('comptadors', 'cfEntra', PORTES.serveisE.p.clone().setY(1), () => e.fase === 'vent' && e.sir && e.can && e.com, () => void passa('tempesta'), 1.9);
a('sirenes', 'cfSirenes', LLOCS.sirenes, () => e.fase === 'vent', () => { SIRENES.forEach((_, i) => despres(() => sirena(i), i * 900)); void espera(4.9).then(async () => { if (!e.sir) { e.sir = true; await veus.diu('cf-sir1', 'cf-sir2'); } else C('cf-sir1'); }); });
CANONADES.forEach((c, i) => a('canonada' + i, 'cfCanonada', c.toc, () => e.fase === 'vent', () => { so.cop(620, 0.3, 0.6); so.to(310, 290, 1.4, 0.12); void espera(1.3).then(() => { if (!c.lessa) C('cf-ca-no'); else if (!e.can) { e.can = true; L('cf-ca1', 'cf-ca2', 'cf-ca3', 'cf-ca4'); } else C('cf-ca1'); }); }, 2.2));
a('comporta', 'cfComporta', LLOCS.comporta, () => e.fase === 'vent', () => { so.to(220, 160, 1.2, 0.1); void espera(1.6).then(() => { if (e.com) C('cf-co1'); else { e.com = true; L('cf-co1', 'te-a-v'); } }); });
a('pila', 'cfPila', LLOCS.pilaToc, () => e.fase !== 'calma' && !fet.has('pila'), () => un('pila', () => void (async () => { e.ocupada = true; await veus.diu('cf-pi1'); e.cosa = (await veus.tria('cf-t-cullera', 'cf-t-sabata', 'cf-t-pissarra', 'cf-t-res')) ?? 'cf-t-res'; await veus.diu('cf-pi2', 'cf-pi3'); e.ocupada = false; })()), 3.2);
a('guix', 'cfGuix', LLOCS.guix, () => e.fase !== 'tempesta', () => C('cf-gx'), 2); a('caseta', 'cfCaseta', LLOCS.galleda, () => true, () => C('cf-cs'), 1.6);
a('guarda4', 'cfGuarda', LLOCS.guarda4.clone().add(V(0, 1, 3.4)), () => true, () => C('cf-g4r', 'cf-g4'), 2.4);
a('cobert', 'cfCobert', PORTES.cobert.p.clone().setY(1), () => e.fase === 'tempesta', () => void acaba(), 2);
for (const [n, p] of Object.entries(PONTS) as [Pont, { x: number; z: number }][]) for (const s of [-1, 1]) a('pont-' + n + s, 'cfPont', V(p.x + s * 5, 1, p.z), () => tancats[n], () => C('cf-pont'), 2.6);
// picar un dipòsit: el buit ressona; i a la tempesta, l'Iri diu si s'hi acosta
let picaAbans = 0;
DIPOSITS.forEach((d, i) => a('dip' + i, 'cfPica', V(d.x, 1, d.z), () => e.masc, () => {
  oida.pica(!!d.buit); if (e.fase !== 'tempesta') return; const l = pla(bruna.pos, SIRENES[MOLL_IRI]), p = picaAbans; picaAbans = l;
  void espera(1.2).then(() => { if (!p) L('cf-p1'); else if (l < p - 4) { if (fet.has('prop')) C('cf-p2'); else { fet.add('prop'); L('cf-p2', 'cf-p3'); } } else if (l > p + 4) C('cf-p4'); else C('cf-p1'); });
}, R_DIP + 1.5));

/** D'una travessa a l'altra: el que hi ha a dins ja és fet a la part 4. */
async function passa(f: Fase): Promise<void> {
  if (PART) return torna(f);
  e.ocupada = true; so.cop(200, 0.8, 0.5); e.negre = true; await espera(1.6); e.fase = f; if (f === 'tempesta') { fet.add('ulleres'); ulleres.posa(true, true); } bruna.teletransporta(PORTES.serveisE.p.clone().add(V(1.6, 0.05, 0.4))); bruna.rumb = Math.PI / 2; yaw = -Math.PI / 2; camp.avis = f === 'tempesta' ? 2 : 1; Object.assign(ara, TEMPS[f]); tint.set(ara.tint);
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
  e.ocupada = true; so.cop(200, 0.8, 0.5); e.negre = true; await espera(1.2); while (veus.parlant) await espera(0.1); fora = true;
  if (!DESA) { passaA('surt', segueixProva(`inici=${f === 'vent' ? 'serveis' : f === 'tempesta' ? 'torna4' : 'canal4'}`)); return; }
  const p = llegeixTerminal(); if (p) { const trams = p.e.trams as Record<string, number>; trams.fora = (trams.fora ?? 0) + e.t; if (f === 'tempesta') p.e.sirena = p.e.aigua = true; p.e.llum = e.llum; p.e.pila = fet.has('pila'); desaTerminal(p); }
  if (e.cosa !== 'cf-t-res') for (const c of ['cullera', 'sabata', 'pissarra'] as const) decideix(`cosa-${c}`, e.cosa === `cf-t-${c}`);
  posaZona('terminal'); passaA('surt', location.pathname);
}
let desatT = 0;
function desaAra(): void {
  if (!DESA || fora || !engegat || e.ocupada || e.negre || veus.parlant || veus.triant.length) return; const b = bruna.pos;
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
function posaCareta(): void { if (!art) return; let os: THREE.Object3D | null = null; bruna.grup.traverse((o) => { if ((o as THREE.Bone).isBone && /head$/i.test(o.name)) os = o; }); if (os) { const cap = os as THREE.Object3D; scene.updateMatrixWorld(true); const p = cap.getWorldPosition(V()), d = V(Math.sin(bruna.rumb), 0, Math.cos(bruna.rumb)); careta = art.peces.mascareta.clone(); careta.matrixAutoUpdate = false; const q = new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), bruna.rumb), w = new THREE.Matrix4().compose(p.clone().addScaledVector(d, CARETA[1]).add(V(0, CARETA[0], 0)), q, V(0.72, 0.64, 0.74)); careta.matrix.copy(cap.matrixWorld).invert().multiply(w); cap.add(careta); careta.visible = e.masc; } }
let sirT = 2.5, sirK = 0;

// ---- La ronda: dues ombres amb llanterna ----
const rondes = RONDES.map((cami, i) => {
  const g = new THREE.Group(), botes = art ? [-1, 1].map((s) => { const b = art.peces.bota.clone(); b.position.set(s * 0.1, 0, 0); g.add(b); return b; }) : [], cos = art ? art.peces.ombra.clone() : new THREE.Mesh(new THREE.CapsuleGeometry(0.3, 1.15, 6, 12).translate(0, 0.88, 0), new THREE.MeshStandardNodeMaterial({ color: '#2b2d2e', roughness: 0.95 })); cos.traverse((o) => { o.castShadow = true; }); g.add(cos);
  const ll = new THREE.SpotLight(0xffe2ae, 60, 24, 0.5, 0.7, 1.1), b = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 8), new THREE.MeshBasicNodeMaterial({ color: new THREE.Color(3, 2.5, 1.7), fog: false })); ll.position.set(0.32, 1.15, 0.35); b.position.copy(ll.position); if (art) { b.position.set(0.32, 1.15, 0.47); b.scale.set(0.8, 0.8, 0.35); ll.position.z = 0.5; } ll.target.position.set(0.2, 0.3, 7); g.add(ll, ll.target, b); scene.add(g);
  g.position.set(cami[0][0], 0, cami[0][1]); return { g, cos, botes, cami, i: 1, atura: 0, calma: 6 + i * 3, t: i * 1.7 };
});
/** Si la veu: de cara, a prop (segons la pols) i sense res al mig. */
function veu(r: (typeof rondes)[0]): boolean {
  const v = bruna.pos.clone().sub(r.g.position), d = Math.hypot(v.x, v.z), abast = e.fase === 'calma' ? 9 : rafega > 0.5 ? 4.5 : 7; if (d > abast) return false; const c = (v.x * Math.sin(r.g.rotation.y) + v.z * Math.cos(r.g.rotation.y)) / Math.max(d, 0.01); if (c < 0.35 && d > 2) return false;
  const o = r.g.position.clone().setY(1.5), u = bruna.pos.clone().setY(1.5).sub(o), l = u.length(); return !mon.castRay(new RAPIER.Ray(o, u.divideScalar(l)), l - 0.4, true, RF);
}
async function atura(r: (typeof rondes)[0]): Promise<void> {
  e.ocupada = true; r.atura = 1e9; so.cop(420, 0.1, 0.3); r.g.rotation.y = Math.atan2(bruna.pos.x - r.g.position.x, bruna.pos.z - r.g.position.z); await veus.diu('cf-ro'); const t = await veus.tria('cf-t-perdut', 'cf-t-mant', 'cf-t-dip');
  if (t === 'cf-t-dip') { await veus.diu('cf-ro-ok'); r.atura = 0; r.calma = 45; e.ocupada = false; return; }
  await veus.diu('cf-ro-mal'); e.agafada++; e.negre = true; await espera(1.3);
  // a la porta més propera (a la tempesta, a la caseta), i el pont més proper, tancat; sempre en queda un d'obert
  const portes = e.fase === 'tempesta' ? [PORTES.caseta] : [PORTES.taller, PORTES.serveisO, PORTES.serveisE, PORTES.cobert], p = [...portes].sort((x, y) => pla(x.p, bruna.pos) - pla(y.p, bruna.pos))[0], oberts = (Object.keys(PONTS) as Pont[]).filter((k) => !tancats[k]);
  if (oberts.length > 1) posaPont(oberts.sort((x, y) => pla(V(PONTS[x].x, 0, PONTS[x].z), bruna.pos) - pla(V(PONTS[y].x, 0, PONTS[y].z), bruna.pos))[0], true);
  bruna.teletransporta(p.p.clone().addScaledVector(p.n, 1.6).setY(0.05)); bruna.rumb = Math.atan2(p.n.x, p.n.z); yaw = Math.atan2(-p.n.x, -p.n.z); r.atura = 0; for (const q of rondes) q.calma = 30; await espera(0.5); e.negre = false; e.ocupada = false;
}
function pasRondes(dt: number): void {
  for (const r of rondes) {
    r.calma -= dt; if (r.atura > 0) { r.atura -= dt; continue; } const [x, z] = r.cami[r.i], dx = x - r.g.position.x, dz = z - r.g.position.z, d = Math.hypot(dx, dz); if (d < 0.6) { r.i = (r.i + 1) % r.cami.length; r.atura = 1.4; continue; }
    r.t += dt; r.g.position.x += dx / d * 1.15 * dt; r.g.position.z += dz / d * 1.15 * dt; r.cos.position.y = Math.abs(Math.sin(r.t * 4.2)) * 0.03; r.cos.rotation.set(0.05, Math.sin(r.t * 4.2) * 0.06, Math.sin(r.t * 4.2) * 0.025); r.botes.forEach((b, k) => { const f = Math.sin(r.t * 4.2 + k * Math.PI); b.position.z = f * 0.24; b.position.y = Math.max(0, Math.cos(r.t * 4.2 + k * Math.PI)) * 0.08; b.rotation.x = -f * 0.3; }); let g = (Math.atan2(dx, dz) - r.g.rotation.y) % (Math.PI * 2); if (g > Math.PI) g -= Math.PI * 2; if (g < -Math.PI) g += Math.PI * 2; r.g.rotation.y += g * (1 - Math.exp(-dt * 4));
    if (!e.ocupada && r.calma <= 0 && e.masc && e.fase !== 'fi' && !veus.parlant && veu(r)) void atura(r);
  }
}

// ---- La pols que passa ----
const N = 420, pols = new THREE.InstancedMesh(new THREE.BoxGeometry(0.5, 0.012, 0.012), new THREE.MeshBasicNodeMaterial({ color: 0xcfc8b6, transparent: true, opacity: 0.42, depthWrite: false }), N), grans = Array.from({ length: N }, () => V(Math.random() * 30, Math.random() * 6, Math.random() * 30)), M = new THREE.Matrix4(); pols.frustumCulled = false; scene.add(pols);

// ---- Les tecles, el ratolí i les pistes ----
let yaw = -Math.PI / 2, pitch = -0.1, engegat = false, accio: Accio | null = null, pistaFins = 0, marcaFins = 0, mostraAjuda = 26, bloqMaj = false; const tecles = new Set<string>(), prova = { va: null as THREE.Vector3 | null, cam: null as [THREE.Vector3, THREE.Vector3] | null, corre: true };
const mostraPista = (t: string, s: number) => { el('pista').innerHTML = t; pistaFins = tempsJoc() + s * 1000; };
const pista = (): keyof typeof X.pistes => (!e.masc ? 'mascareta' : e.fase === 'calma' ? 'calma' : e.fase === 'vent' ? (!e.sir ? 'sirenes' : !e.can ? 'canonada' : !e.com ? 'comporta' : 'torna') : 'tempesta');
const objectiu = (): THREE.Vector3 | null => ({ mascareta: LLOCS.mascareta, calma: PORTES.serveisO.p, sirenes: LLOCS.sirenes, canonada: V(108, 1, -8), comporta: LLOCS.comporta, torna: PORTES.serveisE.p, tempesta: null })[pista()];
const potTocar = (x: Accio) => x.si() && !e.ocupada && Math.hypot(x.on.x - bruna.pos.x, x.on.z - bruna.pos.z) < x.abast;
const toca = (id?: string): boolean => { const x = id ? accions.find((k) => k.id === id && potTocar(k)) : accio; if (!x) return false; const dip = x.id.startsWith('dip'), on = dip ? bruna.pos.clone().sub(x.on).setY(0).normalize().multiplyScalar(R_DIP).add(x.on) : x.on; bruna.allarga(on, familia(x.nom)); so.accio(familia(x.nom), MA); veus.tocat = x.id; x.fes(); return true; };
posaControls(() => 'cabal');
for (const n of ['keydown', 'keyup', 'mousemove'] as const) window.addEventListener(n, (v) => { bloqMaj = v.getModifierState('CapsLock'); });
window.addEventListener('keydown', (k) => { tecles.add(k.code); if (k.repeat || !engegat) return; if (k.code === 'KeyE' && !(veus.parlant && veus.avanca())) toca(); if (k.code === 'Enter') veus.avanca(); const n = /^(?:Digit|Numpad)([1-9])$/.exec(k.code); if (n) veus.numero(Number(n[1])); if (k.code === 'KeyQ' && e.fase !== 'fi') { mostraPista(X.pistes[pista()], 7); marcaFins = tempsJoc() + 12000; } if (k.code === 'KeyR' && e.fase === 'fi') location.reload(); if (k.code === 'Space') k.preventDefault(); });
window.addEventListener('keyup', (k) => tecles.delete(k.code)); addEventListener('blur', () => tecles.clear());
renderer.domElement.addEventListener('mousedown', () => { if (!engegat) return; if (document.pointerLockElement) veus.avanca(); else void renderer.domElement.requestPointerLock()?.catch?.(() => {}); });
window.addEventListener('mousemove', (m) => { if (document.pointerLockElement !== renderer.domElement) return; yaw -= m.movementX * 0.0023 * opcions.ratoli; pitch = clamp(pitch - m.movementY * 0.0021 * opcions.ratoli, -0.9, 0.7); });
addEventListener('resize', () => { camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); renderer.setSize(innerWidth, innerHeight); });
const css = document.createElement('style'); css.textContent = `#cfAjuda { left: 22px; top: 18px; font: 15px/1.75 system-ui; background: rgba(11,13,16,.62); padding: 10px 16px; border-radius: 8px; white-space: pre-line; } #ajuda { display: none; }
  #cfOida { left: 50%; top: 50%; width: 0; height: 0; } #cfOida i { position: absolute; left: -46px; top: -38vh; width: 92px; height: 26px; border-top: 5px solid #ffd79a; border-radius: 50%; } #cfVel { position: fixed; inset: 0; pointer-events: none; background: radial-gradient(ellipse at center, transparent 45%, rgba(60,54,44,.55)); opacity: 0; }`; document.head.append(css);
const hud = (id: string) => { const d = document.createElement('div'); d.id = id; d.className = 'hud'; document.body.append(d); return d; }, hAjuda = hud('cfAjuda'), hOida = hud('cfOida'); hAjuda.innerHTML = X.ajuda; hOida.innerHTML = '<i></i>'; const vel = document.createElement('div'); vel.id = 'cfVel'; document.body.append(vel);

// ---- La càmera, darrere seu ----
const cap = V(), pivot = V(), rellotge = new THREE.Timer(); let dist = 3.6, frame = 0;
const lliure = (o: THREE.Vector3, d: THREE.Vector3, l: number) => { const h = mon.castRay(new RAPIER.Ray(o, d), l + 0.3, true, RF); return h ? Math.max(0.1, h.timeOfImpact - 0.3) : l; };
function mouCamera(dt: number): void {
  cap.set(-Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch)); const dreta = V(-cap.z, 0, cap.x).normalize(), p0 = bruna.pos.clone().setY(bruna.pos.y + 1.5);
  pivot.lerp(p0.addScaledVector(dreta, lliure(p0, dreta, 0.45)), frame < 3 ? 1 : 1 - Math.exp(-dt * 16)); const enrere = cap.clone().negate(), vol = e.fase === 'tempesta' ? 2.9 : 3.8, d = lliure(pivot, enrere, vol); dist = d < dist ? damp(dist, d, 24, dt) : damp(dist, d, 3, dt); dist = Math.min(dist, d + 0.1);
  camera.position.copy(pivot).addScaledVector(enrere, dist); camera.position.y = Math.max(0.25, camera.position.y); if (rafega > 0.3) camera.position.add(V(Math.sin(e.t * 13) * 0.012, Math.sin(e.t * 17) * 0.012, 0).multiplyScalar(rafega)); camera.lookAt(pivot.clone().add(cap));
  if (prova.cam) { camera.position.copy(prova.cam[0]); camera.lookAt(prova.cam[1]); } bruna.grup.visible = !!prova.cam || dist > 0.7;
}
const ONS = el('on');
function marca(): void {
  const o = tempsJoc() < marcaFins ? objectiu() : null; ONS.classList.toggle('hi', !!o); if (!o) return; camera.updateMatrixWorld(); const q = o.clone().setY(1.6).applyMatrix4(camera.matrixWorldInverse), W = innerWidth, H = innerHeight, k = H / 2 / Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) / Math.max(0.1, Math.abs(q.z)); let x = q.x * k, y = -q.y * k;
  const fora = q.z > -0.1 || Math.abs(x) > W / 2 - 60 || Math.abs(y) > H / 2 - 60; if (fora) { const s = Math.min((W / 2 - 70) / Math.max(1, Math.abs(x)), (H / 2 - 110) / Math.max(1, Math.abs(y))); x *= s; y *= s; }
  ONS.classList.toggle('fora', fora); ONS.style.transform = `translate(${W / 2 + x}px, ${H / 2 + y}px)`; (ONS.querySelector('.fletxa') as SVGElement).style.transform = `rotate(${Math.atan2(y, x)}rad)`; ONS.querySelector('span')!.textContent = `${Math.round(pla(o, bruna.pos))} m`;
}

const murs = mursBarana(), barana = (p: THREE.Vector3) => Math.min(...murs.map((b) => { const dx = p.x - b.x, dz = p.z - b.z, u = clamp(dx * Math.cos(b.gir) - dz * Math.sin(b.gir), -b.l / 2 - 1, b.l / 2 + 1); return Math.hypot(dx - Math.cos(b.gir) * u, dz + Math.sin(b.gir) * u); }));
let agafada = false, baranaT = 0, alMig = 0;
function pas(dt: number): void {
  if (e.fase !== 'fi') e.t += dt; const t = (...c: string[]) => (c.some((x) => tecles.has(x)) ? 1 : 0);
  // el vent
  rafT -= dt; if (e.fase === 'vent') { if (rafT <= 0) { buf = buf ? 0 : 1; rafT = buf ? 5 + Math.random() * 2 : 9 + Math.random() * 5; if (buf && !fet.has('ulleres')) un('ulleres', () => { bruna.allarga(bruna.pos.clone().add(V(Math.sin(bruna.rumb) * 0.4, 1.6, Math.cos(bruna.rumb) * 0.4))); despres(() => ulleres.posa(true), 250); }); } } else buf = e.fase === 'calma' ? 0 : 0.75; rafega = damp(rafega, buf, 1.3, dt);
  const V0 = TEMPS[e.fase], lluny = V0.lluny + (e.fase === 'vent' ? (17 - V0.lluny) * smoothstep(rafega, 0.05, 0.75) : 0); camp.lluny.value = damp(camp.lluny.value as number, lluny, 3, dt); camp.clar.value = damp(camp.clar.value as number, V0.clar * (1 - rafega * (e.fase === 'vent' ? 1 : 0)), 3, dt); (camp.tint.value as THREE.Color).lerp(tint, 1 - Math.exp(-dt * 3));
  camp.sol.intensity = damp(camp.sol.intensity, V0.sol * (1 - 0.6 * rafega), 3, dt); camp.cel.intensity = damp(camp.cel.intensity, V0.cel, 3, dt); solColor.value.copy(solBase).multiplyScalar(V0.sol / 3.4 * (1 - 0.6 * rafega));
  ulleres.pas(dt); if ((baranaT -= dt) < 0) { baranaT = 0.15; agafada = barana(bruna.pos) < 1.5; }
  // al mig d'un carrer, amb una ràfega forta: se li trenca el llum
  if (e.fase === 'vent' && rafega > 0.8 && !agafada && Math.hypot(bruna.vel.x, bruna.vel.z) > 2) { alMig += dt; if (alMig > 3.5 && e.llum) { e.llum = false; so.cop(3200, 0.12, 0.4); C('cf-llum'); } } else alMig = 0;
  let n: Entrada = { z: t('KeyW', 'ArrowUp') - t('KeyS', 'ArrowDown'), x: t('KeyD', 'ArrowRight') - t('KeyA', 'ArrowLeft'), esprint: false, camina: bloqMaj === !!t('ShiftLeft', 'ShiftRight') }, y = yaw; if (e.ocupada || e.negre) n = { x: 0, z: 0, esprint: false, camina: true };
  else if (prova.va) { const d = prova.va.clone().sub(bruna.pos).setY(0); if (d.length() > 0.4) { y = Math.atan2(-d.x, -d.z); n = { x: 0, z: 1, esprint: false, camina: !prova.corre }; } }
  if (rafega > 0.4 && !agafada) n.maxim = e.fase === 'tempesta' ? 2.6 : 1.9; bruna.quietaFixa = veus.triant.length > 0; bruna.pas(dt, n, y); mon.timestep = Math.max(dt, 1e-3); mon.step(); pasRondes(dt);
  if (e.fase === 'calma' && e.masc && pla(bruna.pos, LLOCS.compta) < 14) un('compta', () => { so.to(1800, 900, 0.5, 0.05); L('cf-comp1', 'cf-comp2'); });
  if (e.fase === 'tempesta') { sirT -= dt; if (sirT <= 0 && !e.negre) { sirena(sirK); sirK = (sirK + 1) % 5; sirT = sirK ? 1 : 2.2; } }
  // la pols
  const f = 1.2 + rafega * 15, forca = e.fase === 'calma' ? 0.12 : 0.35 + rafega * 0.65; (pols.material as THREE.MeshBasicNodeMaterial).opacity = 0.42 * forca; for (let i = 0; i < N; i++) { const g = grans[i]; g.x += f * dt; g.y += Math.sin(e.t * 2 + i) * dt * 0.5; for (const [c, m, o] of [['x', 30, camera.position.x], ['z', 30, camera.position.z], ['y', 6, 3]] as const) { while (g[c] - o > m / 2) g[c] -= m; while (g[c] - o < -m / 2) g[c] += m; } pols.setMatrixAt(i, M.makeScale(0.3 + rafega * 1.5, 1, 1).setPosition(g)); } pols.instanceMatrix.needsUpdate = true;
}
function pinta(dt: number): void {
  camp.pas(dt, bruna.pos); mouCamera(dt); const p = bruna.pos, fx = Math.sin(bruna.rumb), fz = Math.cos(bruna.rumb); llum.intensity = damp(llum.intensity, TEMPS[e.fase].llum * (e.llum ? 1 : 0.18), 3, dt); llum.position.set(p.x + fx * 0.25, p.y + 1.62, p.z + fz * 0.25); llum.target.position.set(p.x + fx * 6, p.y + 0.4, p.z + fz * 6);
  accio = accions.filter(potTocar).sort((x, w) => (x.id.startsWith('dip') ? 1 : 0) - (w.id.startsWith('dip') ? 1 : 0) || pla(x.on, p) - pla(w.on, p))[0] ?? null; el('accio').classList.toggle('hi', !!accio && !e.negre && !veus.parlant); if (accio) el('accio').innerHTML = `<kbd>E</kbd> ${T.accions[accio.nom]}`;
  const s = e.t - senti.t, o = e.fase === 'tempesta' && s < 0.9 ? Math.sin(Math.min(1, s / 0.9) * Math.PI) * (0.25 + 0.75 * senti.f) : 0; hOida.classList.toggle('hi', o > 0); hOida.style.opacity = String(o); hOida.style.transform = `rotate(${senti.a}rad)`; vel.style.opacity = String(rafega * 0.9);
  mostraAjuda -= dt; hAjuda.classList.toggle('hi', mostraAjuda > 0); el('pista').classList.toggle('hi', tempsJoc() < pistaFins); el('foscor').classList.toggle('negre', e.negre); el('foscor').classList.toggle('fora', !e.negre); marca();
  so.ambient(dt, { vent: 0.25 + rafega * 0.9 + (e.fase === 'tempesta' ? 0.4 : 0), dins: e.negre, bomba: 0, radio: e.masc ? 0.12 : 0, aigua: clamp(1 - Math.abs(p.x - 12) / 16, 0, 0.6), motor: 0, passes: Math.hypot(bruna.vel.x, bruna.vel.z) }); renderer.render(scene, camera);
}
(window as any).__cabal = { e, bruna, camp, veus, accions, toca, passa, prova, camera, scene, renderer, mon, rondes, tancats, posaPont, escolta, fet, pas, mira: (y: number, p = -0.1) => { yaw = y; pitch = p; }, ocupada: () => e.ocupada, raf: (v: number) => { buf = v; rafT = 9; rafega = v; }, info: () => ({ fase: e.fase, pos: bruna.pos.toArray().map((x) => +x.toFixed(1)), accio: accio?.id, sir: e.sir, can: e.can, com: e.com, agafada: e.agafada, cosa: e.cosa, triant: veus.triant, senti }) };

if (e.fase !== 'calma') { bruna.teletransporta(PORTES.serveisE.p.clone().add(V(1.6, 0.05, 0.4))); tint.set(TEMPS[e.fase].tint); } if (e.fase === 'tempesta') { posaPont('nord', true); posaPont('mig', true); fet.add('ulleres'); }
if (fet.has('ulleres')) ulleres.posa(true, true); for (const k of Object.keys(tancats) as Pont[]) if (PARTIDA?.tancats?.[k]) posaPont(k, true);
if (PARTIDA?.on) { bruna.teletransporta(V(...PARTIDA.on.pos)); bruna.rumb = PARTIDA.on.rumb; yaw = Math.atan2(-Math.sin(bruna.rumb), -Math.cos(bruna.rumb)); }
camp.avis = e.fase === 'calma' ? 0 : e.fase === 'vent' ? 1 : 2; if (art && e.masc) art.visites.visible = false; Object.assign(ara, TEMPS[e.fase]); camp.lluny.value = ara.lluny; camp.clar.value = ara.clar; camp.sol.intensity = ara.sol; camp.cel.intensity = ara.cel; (camp.tint.value as THREE.Color).copy(tint); bruna.pas(0.02, { x: 0, z: 0, esprint: false, camina: true }, 0); posaCareta(); mouCamera(1);
await escalfa(renderer, scene, () => renderer.render(scene, camera));
if (DESA || PART && document.documentElement.dataset.part) await entraFora(renderer.domElement, () => { so.engega(); so.repren(); oida.engega(); });
else { el('estat').textContent = X.clica; await new Promise<void>((r) => addEventListener('pointerdown', () => { so.engega(); oida.engega(); void renderer.domElement.requestPointerLock()?.catch?.(() => {}); r(); }, { once: true })); }
if (PART && (e.fase !== 'calma' || e.t > 0)) mostraAjuda = 0;
el('portada').remove(); el('foscor').style.transition = 'opacity .8s'; engegat = true; if (e.t > 0) { /* de tornada a una travessa començada: ja s'ha dit */ } else if (e.fase === 'tempesta') L('cf-k', 'cf-t1', 'cf-t2', 'cf-t3', 'cf-t4', 'cf-t5'); else if (e.fase === 'vent') L('cf-k');
await renderer.setAnimationLoop(() => { rellotge.update(); const dt = Math.min(rellotge.getDelta(), 0.05); if (++frame === 120) confia(); pas(dt); pinta(dt); if (DESA && e.t - desatT > 2) { desatT = e.t; desaAra(); } });
