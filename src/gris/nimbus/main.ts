/**
 * El vol per fora de Nimbus, amb el vestit de la Kessel (el guió: _esbossos/lluna-grisa/guio-exteriors.md): les dues sortides de la part 2. S'hi entra des de
 * la cisterna (cisterna/main.ts, surtFora) i cada una hi torna; es desa a part (../desa.ts, PartidaFora). Com a prova solta, amb ?vestit, les dues seguides i
 * sense desar res; =nit comença a la segona, i amb &part, també torna a la cisterna. ?gris, sense l'acabat (i amb ?dbg, la tecla G el treu i el posa).
 * Primera sortida: la vàlvula de la 4 i tornar a entrar pel magatzem. Segona, de nit: atrapar un bloc de gel i portar-lo a la boca de la 6.
 */
import * as THREE from 'three/webgpu';
import RAPIER from '@dimforge/rapier3d-compat';
import { float, normalView, positionGeometry, positionViewDirection, uniform, vec3 } from 'three/tsl';
import { Bruna } from '../../bruna';
import { creaRenderer } from '../../motor';
import { VetReal } from '../vet-real';
import { So } from '../so';
import { Musica } from '../musica';
import { T, Veus, type Linia } from '../veus';
import { entraFora, passaA, segueixProva } from '../part';
import { decideix, decidit, desaCisterna, desaFora, llegeixCisterna, llegeixFora, posaZona } from '../desa';
import { llancadora } from '../llancadora';
import { Pla } from '../pla';
import { Vapor } from '../vapor';
import { carregaGlb } from '../glb';
import { posaControls } from '../pausa';
import { opcions } from '../opcions';
import { despres, tempsJoc } from '../temps';
import { escalfa } from '../escalfa';
import { Quadre, Resolucio } from '../quadre';
import { Acabat } from './acabat';
import { Cos } from './cos';
import { Estacio } from './estacio';
import { LLOCS, RADI, aRoda, enfora } from './formes';
import { RUTA, Ruta } from './ruta';
import { Gel, Vestit, type Ordres } from './vestit';

const Q = new URLSearchParams(location.search), el = (id: string) => document.getElementById(id)!, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), { clamp, damp, smoothstep } = THREE.MathUtils, X = T.vestit;
const espera = (s: number) => new Promise<void>((r) => despres(r, s * 1000));

const { renderer, confia } = await creaRenderer(T.ui.grafica); await RAPIER.init();
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(66, innerWidth / innerHeight, 0.12, 6500), mon = new RAPIER.World({ x: 0, y: 0, z: 0 });
const quadreGrafic = new Quadre(renderer, scene, camera, Q.get('vores')), qualitat = new Resolucio(renderer, quadreGrafic, [scene]);      // (1724) el detall s'adapta a la gràfica
const art = Q.has('gris') ? null : new Acabat(); await art?.carrega();
const est = new Estacio(scene, mon, art), veus = new Veus(), so = new So(), musica = new Musica(), v = new Vestit(mon);
const engega = () => { so.engega(); if (!Q.has('sensemusica')) musica.engega(); };
const bruna = new Bruna(mon, 'vet'); await bruna.inicia(scene, V(0, -60, 0));
const solColor = uniform(new THREE.Color(1, 0.9, 0.75)), vetReal = new VetReal();
await vetReal.inicia(bruna, { solDir: uniform(V(-0.6, 0.47, 0.64).normalize()), solColor, horitzo: uniform(new THREE.Color('#8d98a0')), zenit: uniform(new THREE.Color('#10141a')) } as never, renderer); vetReal.posaGrisa(true);
const cos = new Cos(bruna, scene, art); mon.step();
/** El llum del casc: de nit és gairebé tot el que es veu. */
const llum = new THREE.SpotLight(0xfff0d8, 0, 60, 0.62, 0.7, 1.3), halo = new THREE.PointLight(0xcfe0ff, 0, 7, 1.6); scene.add(llum, llum.target, halo);

// ---- El gel, i el raig de la purga ----
const gels: Gel[] = [], mallesGel: THREE.Mesh[] = [], matGel = new THREE.MeshStandardNodeMaterial({ color: 0xbfeaff, roughness: 0.2, emissive: 0x4fa8c8, emissiveIntensity: 0.55 });
for (let i = 0; i < 4; i++) { const m = art ? art.peces.bloc.clone() : new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.9, 0.85), matGel); m.visible = false; m.castShadow = true; scene.add(m); mallesGel.push(m); }
/** El doll (1711): aigua que surt a pressió i es glaça pel camí. Boira que s'obre i, a dins, estelles trencades (models/purga.py), cadascuna amb el seu gir i la seva mida. */
interface Estella { p: THREE.Vector3; v: THREE.Vector3; eix: THREE.Vector3; w: number; a: number; m: number; t: number }
const RAIG = 90, DURA = 4.5, neu: Estella[] = Array.from({ length: RAIG }, () => ({ p: V(), v: V(), eix: V(0, 1, 0), w: 0, a: 0, m: 0, t: 1 })), estelles = await Promise.all([carregaGlb.loadAsync('purga/purga.glb')]).then(([g]) => [0, 1, 2, 3].map((i) => (g.scene.getObjectByName('estella' + i) as THREE.Mesh).geometry));
const matNeu = new THREE.MeshStandardNodeMaterial({ color: 0xcfeaf4, roughness: 0.35, flatShading: true }); { const f = float(1).sub(normalView.dot(positionViewDirection).abs()); matNeu.emissiveNode = vec3(0.10, 0.24, 0.31).mul(f.pow(1.6).mul(0.9).add(0.16)); }
const raigs = [0, 1, 2].map((i) => { const m = new THREE.InstancedMesh(estelles[i], matNeu, RAIG / 3); m.frustumCulled = false; m.visible = false; scene.add(m); return m; }), boira = new Vapor(scene, 110, 0.12, 0); let surtN = 0, raigSeg = 0;
const atzar = () => Math.random() - 0.5, Q4 = new THREE.Quaternion(), E3 = V();
function pasRaig(dt: number): void {
  const forca = purgaT < DURA ? smoothstep(purgaT, 0, 0.25) * (1 - smoothstep(purgaT, 1.6, DURA)) : 0; surtN += forca * dt * 32;
  if (forca > 0.03) { const v0 = 9 * (0.5 + forca * 0.5), cap_ = () => cap47.clone().add(V(atzar(), atzar() + 0.1, atzar()).multiplyScalar(0.34)); for (let k = 0; k < 2; k++) if (Math.random() < forca) boira.bufa(surt.clone().addScaledVector(cap47, Math.random() * 0.8), cap_().multiplyScalar(v0 * (0.5 + Math.random() * 0.4)), 0.3, 3.4, 2.2, e.nit ? 0.05 : 0.12);
    while (surtN >= 1) { surtN--; const s = neu[raigSeg = (raigSeg + 1) % RAIG]; s.p.copy(surt).add(V(atzar(), atzar(), atzar()).multiplyScalar(0.4)); s.v.copy(cap_()).multiplyScalar(v0 * (0.6 + Math.random() * 0.6)); s.eix.set(atzar(), atzar(), atzar()).normalize(); s.w = 1 + Math.random() * 6; s.a = Math.random() * 6; s.m = 0.07 + Math.random() ** 3 * 0.42; s.t = 0; } }
  let vives = 0; neu.forEach((s, i) => { if (s.t < 1) { s.t += dt / 5; vives++; s.p.addScaledVector(s.v, dt); s.a += s.w * dt; } const k = s.t < 1 ? s.m * smoothstep(s.t, 0, 0.05) * (1 - smoothstep(s.t, 0.7, 1)) : 0; raigs[i % 3].setMatrixAt(Math.floor(i / 3), M.compose(s.p, Q4.setFromAxisAngle(s.eix, s.a), E3.setScalar(k))); });
  for (const r of raigs) { r.visible = vives > 0; r.instanceMatrix.needsUpdate = true; } boira.pas(dt, camera);
}
const surt = aRoda(47, RADI + 4.6, 1), cap47 = enfora(47), M = new THREE.Matrix4(); let purgaT = 1e9, purgaFins = 8, purgues = 0;
function purga(): void {
  purgaT = 0; purgues++; so.cop(110, 2.6, 0.7); so.to(70, 45, 2.4, 0.2);
  despres(() => { if (gels.length >= mallesGel.length) return; const g = new Gel(surt.clone()); g.surt = { de: surt.clone(), a: aRoda(47 + (purgues % 3 - 1) * 5, RADI + 21, 4 + purgues % 2 * 3), t: 0 }; g.vel.copy(cap47).multiplyScalar(1.1).setY(0.25); gels.push(g); }, 250);
  despres(() => { if (!gels.length) return; so.cop(2600, 0.4, 0.4); if (aprop(LLOCS.gelera, 45)) un('gel2', () => L('nf-gel2')); }, 1700);
}
// ---- La pols: petits punts que passen, que sense res a prop no es nota que es vola ----
const N = 260, pols = new THREE.InstancedMesh(estelles[3], new THREE.MeshBasicNodeMaterial({ color: 0x8f9aa6 }), N), grans = Array.from({ length: N }, () => V(Math.random(), Math.random(), Math.random()).multiplyScalar(36)), giraPols = grans.map(() => new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(Math.random() * 6, Math.random() * 6, 0)).scale(V().setScalar(0.014 + Math.random() * 0.014))); pols.frustumCulled = false; scene.add(pols);

// ---- L'estat ----
type Fase = 'anada' | 'tornada' | 'gel' | 'fi';
/** DESA: és la partida. PART: en acabar la sortida, torna a la cisterna. */
const DESA = !Q.has('vestit') && !Q.has('inici'), PART = DESA || Q.has('part'), PARTIDA = DESA ? llegeixFora('nimbus') : null;
const e = { fase: (Q.get('vestit') === 'nit' ? 'gel' : 'anada') as Fase, nit: false, t: 0, canvia: false, agafades: 0, saluda: false, defensada: false, gel: false }, fet = new Set<string>(PARTIDA?.fet);
if (PARTIDA) Object.assign(e, { saluda: decidit('pintor-si') }, PARTIDA.e, { canvia: false });
/** (1963) Si ja ha llegit on perd la purga, el gel es pot agafar a la primera sortida; `e.gel`, que la 6 ja el té. */
const SAP_PURGA = DESA ? !!llegeixCisterna()?.fet.includes('panell') : Q.has('purga'), potGel = () => e.fase === 'gel' || SAP_PURGA && !e.gel && (e.fase === 'anada' || e.fase === 'tornada');
const L = (...ids: Linia[]) => void veus.diu(...ids), un = (id: string, f: () => void) => { if (!fet.has(id)) { fet.add(id); f(); } };
const pla = new Pla(); let yaw = 0, pitch = 0; const cap = V(), tecles = new Set<string>(), prova = { ordres: null as Partial<Ordres> | null, cam: null as [THREE.Vector3, THREE.Vector3] | null };
const miraCap = (d: THREE.Vector3) => { yaw = Math.atan2(-d.x, -d.z); pitch = Math.asin(clamp(d.y, -1, 1)); };
function posaNit(si: boolean): void { e.nit = si; est.posaDia(!si); llum.intensity = si ? 260 : 0; halo.intensity = si ? 2.2 : 0; solColor.value.setRGB(si ? 0.02 : 1, si ? 0.02 : 0.9, si ? 0.03 : 0.75); matGel.emissiveIntensity = si ? 0.55 : 0.15; }
function comenca(porta: 'vestidors' | 'magatzem'): void { const l = LLOCS[porta]; v.posa(l.p.clone().addScaledVector(l.n, 1.3)); v.agafaPorta(); cos.rumb = Math.atan2(l.n.x, l.n.z); 
  // de dia, cap enfora; de nit, al llarg de la vora, cap al gel: d'esquena a la paret la càmera quedava enganxada al casc i no es veia Nimbus (1713)
  miraCap(e.nit ? V(-l.n.z, 0, l.n.x).addScaledVector(l.n, -0.12).setY(-0.1).normalize() : l.n.clone().setY(-0.12).normalize()); }
v.onAgafa = (s) => { e.agafades++; so.cop(180 + s * 12, 0.12, 0.25 + s * 0.02); }; v.onImpuls = (s) => { so.cop(130, 0.25, 0.35); so.to(120, 60 + s * 6, 0.35, 0.12); }; v.onFrena = () => so.cop(90, 0.3, 0.4);
v.onTorna = (n) => { so.to(520, 390, 0.5, 0.12); if (n === 1) L('nf-zona1', 'nf-zona2', 'nf-zona3'); else if (n === 2) L('nf-zona4'); };

/** De la porta del magatzem, a la segona sortida: a dins hi va el que ja hi ha a la part 2 (l'adaptador i el quadre). */
async function entra(): Promise<void> {
  if (PART) return torna();
  e.canvia = true; so.cop(200, 0.8, 0.5); el('foscor').classList.remove('fora'); el('foscor').classList.add('negre'); await veus.diu('nf-entra'); await espera(1.4);
  e.fase = 'gel'; posaNit(true); comenca('magatzem'); el('foscor').classList.remove('negre'); el('foscor').classList.add('fora'); e.canvia = false; L('nf-nit1', 'nf-nit2'); ajudaT = 14;
}
/** A la partida: la porta torna a la cisterna, que ja és desada al lloc on s'entra; aquí s'hi apunta el que ha portat. */
let fora = false;
async function torna(dit?: Promise<unknown>): Promise<void> {
  const gel = e.fase !== 'tornada'; e.canvia = true; if (gel) { await dit; await espera(0.6); }      /* (`veus.parlant` encara és fals quan s'acaba d'encuar la frase: es tallava) */ so.cop(200, 0.8, 0.5); el('foscor').classList.remove('fora'); el('foscor').classList.add('negre');
  if (!gel) await veus.diu('nf-entra'); await espera(1.2); fora = true;
  if (!DESA) { passaA('surt', segueixProva(`inici=${gel ? 'hangar' : 'torna2'}`)); return; }
  const p = llegeixCisterna(); if (p) { p.e.t = (p.e.t as number) + e.t; p.e.tNimbus = 0; p.e.fora = [...fet].filter((x) => x !== 'gelera'); if (gel || e.gel) { p.e.aiguaFet = true; p.e.aigua6 = 1; } if (!gel) p.e.valvula = 'vella'; desaCisterna(p); }
  posaZona('cisterna'); passaA('surt', location.pathname);
}
let desatT = 0, /** la conversa amb el que pinta, que acaba en una tria */ pintant = false;
function desaAra(): void {
  if (!DESA || fora || !engegat || e.canvia || e.fase === 'fi' || v.estat === 'torna' || ruta.quieta || pintant) return;      // (parlant sí que es desa: volant es parla molt)
  desaFora('nimbus', { v: 1, e: JSON.parse(JSON.stringify(e)), fet: [...fet], on: { pos: [v.pos.x, v.pos.y, v.pos.z], rumb: cos.rumb, gel: !!v.gel } });
}
addEventListener('pagehide', desaAra); document.addEventListener('visibilitychange', () => { if (document.hidden) desaAra(); });
function acaba(): void {
  if (e.fase !== 'gel') { e.gel = true; so.to(300, 600, 0.6, 0.15); void veus.diu('nf-boca1', 'nf-boca2').then(() => pla.treu()); return; }      // (1963) encara és la primera sortida: continua volant
  e.fase = 'fi'; so.to(300, 600, 0.6, 0.15); const dit = veus.diu('nf-boca1', 'nf-boca2'); if (PART) { void torna(dit); return; } const m = Math.floor(e.t / 60), s = String(Math.floor(e.t % 60)).padStart(2, '0');
  mostraPista(X.fi.replace('{t}', `${m}:${s}`).replace('{i}', String(v.impulsos)).replace('{m}', String(Math.round(v.metres / 10) * 10)).replace('{z}', String(v.tornades)), 40);
}

/** On s'ha d'anar ara (ho ensenya la Q). */
const objectiu = (): THREE.Vector3 | null => {
  if (e.fase === 'fi') return null; if (v.gel) return LLOCS.boca.p; if (e.fase === 'anada') return LLOCS.escotilla; if (e.fase === 'tornada' && !potGel()) return LLOCS.magatzem.p;
  let m: Gel | null = null; for (const g of gels) if (!m || g.pos.distanceTo(v.pos) < m.pos.distanceTo(v.pos)) m = g; return m?.pos ?? LLOCS.gelera;
};
let pistaFins = 0, marcaFins = 0, ajudaT = 30; const mostraPista = (t: string, s: number) => { el('pista').innerHTML = t; pistaFins = tempsJoc() + s * 1000; };
/** (2110) Hi ha un bloc solt a prop: la fletxa el marca, i la pista parla d'aquest. */
const solt = (): boolean => potGel() && !v.gel && gels.some((g) => g.pos.distanceTo(v.pos) < 30);
function demanaPista(): void { if (e.fase === 'fi') return; mostraPista(X.pistes[ruta.quieta ? 'numero' : v.gel ? 'boca' : solt() ? (fet.has('tegel') ? 'solt' : 'nou') : e.fase === 'gel' ? (fet.has('gel2') || fet.has('gelera') || fet.has('gelera0') ? 'gel' : 'gel0') : e.fase === 'tornada' && potGel() ? 'gel1' : e.fase], 7); marcaFins = tempsJoc() + 14000; }

// ---- Les escenes: la càmera deixa la Vet i mira el que cal ----
/** Dins de la 4: la pantalla, els seients baixos i la vàlvula, que es queda. */
async function laQuatre(): Promise<void> {
  const E = LLOCS.escotilla, a_ = (x: number, y: number, z: number) => V(x, y, z).add(E); e.canvia = true; veus.talla(); v.vel.set(0, 0, 0); so.cop(900, 0.1, 0.35); est.solDeProp(E, true);
  pla.posa([a_(0.3, 0.36, 0.35), a_(-0.22, 0.48, 3)], [a_(0.12, 0.44, 1.05), a_(-0.08, 0.53, 3)], 6, 38); await veus.diu('nf-4a', 'nf-4b');
  pla.posa([a_(0.1, 0.35, 0.5), a_(-0.75, -0.6, 1.7)], [a_(0.25, 0.2, 0.75), a_(-0.8, -0.65, 1.8)], 6, 52); await veus.diu('nf-4c'); est.solDeProp(E);
  pla.posa([a_(0.35, 0.25, 1.35), a_(-0.36, -0.42, 0.22)], [a_(0.22, 0.1, 1.1), a_(-0.36, -0.42, 0.22)], 4, 46); await veus.diu('nf-4d'); so.cop(520, 0.15, 0.4); await espera(0.6);
  // (1890) la vàlvula se'n va amb el pla ja tret: de prop, s'esborrava sense cap mà
  pla.treu(); if (art) art.valvula.visible = false; est.solDeProp(null); e.fase = 'tornada'; v.agafaPorta(); e.canvia = false; await veus.diu('nf-4e');
}
/** El que pinta: ell, de prop, que saluda; i ella, si li torna la salutació. */
async function elPintor(): Promise<void> {
  pintant = true; e.canvia = true; veus.talla(); v.sura = false; const P = est.pintorPos, d = v.pos.clone().sub(P).normalize(), c = V().crossVectors(d, V(0, 1, 0)).normalize(); miraCap(d.clone().negate()); est.saluda = 1e3;
  const de = (l: number, x: number, y: number) => { const q = d.clone().multiplyScalar(l).addScaledVector(c, x).add(V(0, y, 0)), m = q.length(); return P.clone().addScaledVector(q.divideScalar(m), lliure(P, q, m)); };
  pla.posa([de(3.1, 0.9, 0.1), P.clone().add(V(0, 0.05, 0))], [de(2.3, 0.6, 0.2), P.clone().add(V(0, 0.2, 0))], 7, 46); await veus.diu('nf-pintor'); const r = await veus.tria('nf-t-saluda', 'nf-t-res'); e.saluda = r === 'nf-t-saluda';
  if (DESA) { decideix('pintor-si', e.saluda); decideix('pintor-no', !e.saluda); }
  if (e.saluda) { const f = P.clone().sub(v.pos).normalize(), o = v.pos.clone().addScaledVector(f, 2.1).addScaledVector(V().crossVectors(f, V(0, 1, 0)).normalize(), 0.7).add(V(0, 0.35, 0)); cos.saluda = 1; pla.va(() => [o, v.pos.clone().add(V(0, 0.38, 0))], 44); await espera(0.7); await veus.diu('nf-pintor2'); await espera(0.7); cos.saluda = 0; est.saluda = 2; }
  else { await espera(1.1); est.saluda = 0; await espera(1.9); }      // (la mà es queda enlaire un moment, i torna a la feina)
  if (v.estat === 'agafada') v.agafaPorta();      // (s'hi queda fins que torni a prémer la E: si no, en deixar-la anar per respondre, sortia disparada)
  pla.treu(); e.canvia = false; pintant = false;
}
/** El gel, boca avall: la 6 se l'empassa. */
let engolit: { m: THREE.Mesh; de: THREE.Vector3; q: THREE.Quaternion; t: number } | null = null;
async function laBoca(m: THREE.Mesh): Promise<void> {
  e.canvia = true; v.vel.set(0, 0, 0); const B = LLOCS.boca.p, n = enfora(353), t = V(n.z, 0, -n.x); if (v.pos.clone().sub(B).dot(t) > 0) t.negate();      // (la càmera, a la banda on ella no és; i ella, a la vora, mirant-s'ho)
  v.posa(B.clone().addScaledVector(t, -4.2).add(V(0, 1.7, 0))); miraCap(t.clone().setY(-0.25).normalize()); engolit = { m, de: m.position.clone(), q: m.quaternion.clone(), t: 0 }; so.cop(300, 0.3, 0.4);
  pla.posa([B.clone().addScaledVector(n, 1.5).addScaledVector(t, 5.0).add(V(0, 3.9, 0)), B.clone().add(V(0, 0.9, 0))], [B.clone().addScaledVector(n, 1.1).addScaledVector(t, 4.0).add(V(0, 4.1, 0)), B.clone().add(V(0, 0.5, 0))], 5, 50); await espera(2.5); so.cop(150, 0.9, 0.6); await espera(0.8); e.canvia = false; const primera = e.fase !== 'gel'; acaba(); if (PART || primera) return; await espera(2.6); pla.treu();      // (a la partida, el pla dura fins al negre)
}

// ---- Els llocs: el que diu en passar-hi ----
const aprop = (p: THREE.Vector3, d: number) => v.pos.distanceTo(p) < d;
/** (1875) El que pinta, davant seu i sense res al mig: abans saludava encara que fos a l'altra banda d'una paret. */
const veuPintor = () => { const d = v.pos.clone().sub(est.pintorPos), l = d.length(); d.divideScalar(l); return cap.dot(d) < -0.35 && lliure(est.pintorPos.clone().addScaledVector(d, 0.6), d, l - 1.2) > l - 1.4; };
const tocant = (p: THREE.Vector3, d: number, s: number) => v.estat === 'agafada' && v.agafT > s && v.ma.distanceTo(p) < d;
function llocs(): void {
  if (v.sura) un('impuls', () => L('nf-impuls'));
  if (e.fase === 'anada' && !ruta.quieta && tocant(LLOCS.escotilla, 2.6, 0.7)) void laQuatre();
  if (e.fase === 'tornada' && !e.canvia && tocant(LLOCS.magatzem.p, 3.2, 0.5) && veus.totCallat && !ruta.quieta) void entra();
  if (aprop(LLOCS.penell, 7)) un('penell', () => L('nf-penell')); if (tocant(LLOCS.mirador, 4, 0.4)) un('mirador', () => L('nf-mirador1', 'nf-mirador2', 'nf-mirador3'));
  if (aprop(LLOCS.cabina, 9)) un('cantimplora', () => L('nf-canti1', 'nf-canti2'));
  if (!e.nit && v.pos.y < -30 && cap.y > 0.3 && Math.hypot(v.pos.x - LLOCS.lletres.x * 0.7, v.pos.z - LLOCS.lletres.z * 0.7) < 38) un('nom', () => L('nf-nom1', 'nf-nom2', 'nf-nom3', 'nf-nom4'));
  if (!e.nit && !ruta.quieta && !veus.triant.length && aprop(est.pintorPos, 16) && !fet.has('pintor') && veuPintor()) un('pintor', () => void elPintor());
  if (!e.nit && !ruta.quieta && aprop(LLOCS.gelera, 26)) { if (potGel()) { un('gelera', () => L('nf-gel0', 'nf-gel1')); purgaFins = Math.min(purgaFins, 5); } else if (!SAP_PURGA) un('gelera0', () => L('nf-gel00')); }
  if (e.nit) {
    if (tocant(LLOCS.comptadors.p, 6, 0.8)) un('bondia', () => L('nf-f1', 'nf-f2', 'nf-f3', 'nf-f4', 'nf-f5')); if (tocant(LLOCS.control.p, 6, 0.8) && (!DESA || llegeixCisterna()?.e.quadre)) un('control', () => L('nf-c1', 'nf-c2', 'nf-c3'));
    if (aprop(LLOCS.gelera, 26)) { un('gelera', () => { if (!fet.has('gelera0')) L('nf-gel1'); }); purgaFins = Math.min(purgaFins, 5); }
  }
}

// ---- La ronda: la 1 i la 2, amb el llum (ruta.ts) ----
const ruta = new Ruta(), naus = ['1', '2'].map((n) => { const l = llancadora(n); l.visible = false; scene.add(l); return l; }), far = new THREE.SpotLight(0xfff0cf, 0, 150, RUTA.angle, 0.45, 0.9), bombeta = new THREE.Mesh(new THREE.SphereGeometry(0.28, 14, 10), new THREE.MeshBasicNodeMaterial({ color: new THREE.Color(4, 3.6, 2.8), fog: false }));
/** El feix, que es vegi venir i se'n pugui fugir: només un vel de llum, més fi com més lluny. */
const vel = uniform(1), feix = (() => { const l = 78, m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false }), u = positionGeometry.z.div(l); m.colorNode = vec3(1, 0.93, 0.78); m.opacityNode = u.oneMinus().max(0).pow(1.7).mul(normalView.dot(positionViewDirection).abs().pow(1.4)).mul(vel).mul(0.2); return new THREE.Mesh(new THREE.ConeGeometry(Math.tan(RUTA.angle) * l, l, 48, 1, true).translate(0, -l / 2, 0).rotateX(-Math.PI / 2), m); })();
scene.add(far, far.target, bombeta, feix); bombeta.visible = feix.visible = false;
/** El vestit la porta cap a la porta més propera (quan no se la creuen). */
let arros: THREE.Vector3 | null = null;
async function troba(): Promise<void> {
  ruta.quieta = true; so.to(660, 660, 0.25, 0.1); await veus.diu('nf-ll'); const r = await veus.tria('nf-t-entro', 'nf-t-bonvol', 'nf-t-closca');
  if (r !== 'nf-t-closca' && e.saluda && !e.defensada) { e.defensada = true; await veus.diu('nf-ll-pintor', 'nf-ll-ok'); }      // (el que pinta respon per ella, un sol cop)
  else if (r === 'nf-t-closca') await veus.diu('nf-ll-ok');
  else {
    if (v.gel) v.deixaGel(); const porta = v.pos.distanceTo(LLOCS.vestidors.p) < v.pos.distanceTo(LLOCS.magatzem.p) ? 'vestidors' : 'magatzem'; arros = LLOCS[porta].p; e.canvia = true; void veus.diu('nf-ll-mal', 'nf-ll-mal2'); await espera(3.4);
    el('foscor').classList.remove('fora'); el('foscor').classList.add('negre'); await espera(1.1); arros = null; comenca(porta); e.canvia = false; ruta.quieta = false; ruta.u = -1; ruta.falta = RUTA.cada; await espera(0.4); el('foscor').classList.remove('negre'); el('foscor').classList.add('fora'); return;
  }
  ruta.quieta = false; ruta.creuen = true;
}
function pasRuta(dt: number): void {
  if (e.fase === 'fi' || (e.canvia && !ruta.quieta)) return; if (ruta.pas(dt, v.pos, mon) && veus.totCallat && !veus.triant.length && !e.canvia) void troba();
  const passa = ruta.u >= 0; naus.forEach((n, i) => { n.visible = passa && ruta.quina === i + 1; if (n.visible) { n.position.copy(ruta.pos).addScaledVector(V(0, 1, 0), -1.6); n.rotation.y = Math.atan2(ruta.dir.z, -ruta.dir.x); } });
  bombeta.visible = feix.visible = passa; far.intensity = passa ? (e.nit ? 700 : 1100) : 0; if (passa) { const m = ruta.mira.clone().sub(ruta.pos).normalize(); far.position.copy(ruta.pos).addScaledVector(m, 2.6).setY(ruta.pos.y - 1.9); bombeta.position.copy(far.position); bombeta.scale.setScalar(Math.max(1, ruta.pos.distanceTo(v.pos) * 0.03)); feix.position.copy(far.position); feix.lookAt(ruta.mira); { const d = camera.position.clone().sub(far.position); vel.value = smoothstep(d.angleTo(m), RUTA.angle * 0.7, RUTA.angle * 1.5); }      // (des de dins del feix no es veu el vel, només el llum)
    far.target.position.copy(ruta.mira); }
}
/** A la porta per on ha d'entrar, la E entra i no agafa: hi posa la mà i s'obre. */
const aLaPorta = () => e.fase === 'tornada' && !e.canvia && !ruta.quieta && !pla.hi && aprop(LLOCS.magatzem.p, 3.2);
async function truca(): Promise<void> { e.canvia = true; veus.talla(); v.sura = false; v.agafaPorta(); v.ma.copy(LLOCS.magatzem.p); v.nMa.copy(LLOCS.magatzem.n); so.cop(420, 0.12, 0.3); await espera(0.8); await entra(); }
function toca(): void {      // la E i el clic, en prémer
  if (aLaPorta()) { void truca(); return; }
  if (v.gel) { v.deixaGel(); so.cop(500, 0.08, 0.2); return; }
  const g = v.estat === 'vola' ? v.abastGel(gels) : null; if (g) { v.agafaGel(g); so.cop(260, 0.2, 0.4); un('tegel', () => L('nf-gel3')); }
}

// ---- Les tecles i el ratolí ----
let clic = false; posaControls(() => 'vestit');
window.addEventListener('keydown', (k) => { tecles.add(k.code); if (k.repeat || !engegat) return; if (k.code === 'KeyE') { if (pla.hi) veus.avanca(); else toca(); } if (k.code === 'KeyQ') demanaPista(); if (k.code === 'Enter') veus.avanca(); const num = /^(?:Digit|Numpad)([1-9])$/.exec(k.code); if (num) veus.numero(Number(num[1])); if (k.code === 'KeyN' && !PART) posaNit(!e.nit); if (k.code === 'KeyG' && art && Q.has('dbg')) est.ensenya(!art.grup.visible); if (k.code === 'KeyR' && e.fase === 'fi') location.reload(); if (k.code === 'Space') k.preventDefault(); });
window.addEventListener('keyup', (k) => tecles.delete(k.code)); addEventListener('blur', () => { tecles.clear(); clic = false; }); window.addEventListener('mouseup', () => { clic = false; });
renderer.domElement.addEventListener('mousedown', () => { if (!engegat) return; if (document.pointerLockElement) { if (pla.hi) veus.avanca(); else { clic = true; toca(); } } else void renderer.domElement.requestPointerLock()?.catch?.(() => {}); });
window.addEventListener('mousemove', (m) => { if (document.pointerLockElement !== renderer.domElement) return; yaw -= m.movementX * 0.0023 * opcions.ratoli; pitch = clamp(pitch - m.movementY * 0.0021 * opcions.ratoli, -1.4, 1.4); });
addEventListener('resize', () => { camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); renderer.setSize(innerWidth, innerHeight); });

// ---- L'HUD del vestit: el punt del mig (on sortirà), l'aigua i la zona ----
const css = document.createElement('style'); css.textContent = `#vsHud { left: 22px; top: 18px; font: 500 14px/1.6 ui-monospace, monospace; color: #ffb35c; background: rgba(11,13,16,.62); padding: 6px 12px; border-radius: 6px; } #clicaRatoli { top: 34% !important; } #vsHud .zona { color: #ff7a6b; }
  #vsPunt { left: 50%; top: 50%; width: 8px; height: 8px; margin: -4px; border-radius: 50%; background: #eef0f1; } #vsPunt::after { content: ""; position: absolute; inset: -11px; border-radius: 50%; border: 2px solid #7ef0d0; opacity: var(--f, 0); transform: scale(calc(1.7 - .7 * var(--f, 0))); }
  #vsAjuda { left: 22px; top: 112px; font: 15px/1.75 system-ui; background: rgba(11,13,16,.62); padding: 10px 16px; border-radius: 8px; white-space: pre-line; } #ajuda { display: none; } html.pla #vsHud, html.pla #vsAjuda, html.pla #vsPunt, html.pla #pista, html.pla #clicaRatoli { opacity: 0 !important; }
  html:has(#foscor.negre) :is(#vsHud, #vsAjuda, #vsPunt, #pista, #clicaRatoli, #accio, #on, #sobre, #recordaQ) { opacity: 0 !important; transition: none; } html:has(#foscor.fora) :is(#vsHud, #vsAjuda, #vsPunt, #pista, #clicaRatoli, #accio, #on, #sobre) { animation: surtDelNegre 2.4s; } @keyframes surtDelNegre { 0%, 70% { opacity: 0; } }`; document.head.append(css);
const hud = (id: string) => { const d = document.createElement('div'); d.id = id; d.className = 'hud'; document.body.append(d); return d; }, hVest = hud('vsHud'), hPunt = hud('vsPunt'), hAjuda = hud('vsAjuda'); hAjuda.innerHTML = X.ajuda;

const F = RAPIER.QueryFilterFlags.EXCLUDE_KINEMATIC, pivot = V(), rellotge = new THREE.Timer(); let dist = 4.6, frame = 0, engegat = false, fov = 66, ag = 0;
const lliure = (a: THREE.Vector3, d: THREE.Vector3, l: number) => { const h = mon.castRay(new RAPIER.Ray(a, d), l + 0.3, true, F); return h ? Math.max(0.05, h.timeOfImpact - 0.3) : l; };
/** Darrere seu; agafada, per sobre de l'espatlla, perquè la paret és just al darrere. */
function mouCamera(dt: number): void {
  ag = damp(ag, v.estat === 'agafada' ? 1 : 0, 6, dt); const dreta = V(-cap.z, 0, cap.x).normalize(), amunt = V().crossVectors(dreta, cap).normalize();
  // la paret al darrere: el pivot se n'aparta; mirant la paret, no cal
  const n = v.nMa, enf = ag * smoothstep(cap.dot(n), -0.2, 0.4), aparta = V().addScaledVector(amunt, 0.55 + 0.3 * ag).addScaledVector(dreta, 0.8 - 0.15 * enf).addScaledVector(n, 0.05 * enf), l = aparta.length(); aparta.divideScalar(l);
  const p = v.pos.clone().addScaledVector(aparta, lliure(v.pos, aparta, l)); pivot.lerp(p, frame < 3 ? 1 : 1 - Math.exp(-dt * 14));
  const vol = 5 + (v.gel ? 1 : 0) + v.vel.length() * 0.1, enrere = cap.clone().negate(), d = lliure(pivot, enrere, vol); dist = d < dist ? damp(dist, d, 22, dt) : damp(dist, d, 3, dt); dist = Math.min(dist, Math.max(d, 0.05) + 0.12);
  camera.position.copy(pivot).addScaledVector(enrere, dist); camera.lookAt(V().copy(pivot).add(cap)); if (purgaT < 3 && aprop(LLOCS.gelera, 45)) camera.position.add(V(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).multiplyScalar(0.05));
  if (!prova.cam && pla.pas(dt, camera)) { cos.mostra(true); return; }
  const f = 66 + smoothstep(v.vel.length(), 6, 14) * 12; fov = damp(fov, f, 4, dt); if (Math.abs(fov - camera.fov) > 0.02) { camera.fov = fov; camera.updateProjectionMatrix(); }
  if (prova.cam) { camera.position.copy(prova.cam[0]); camera.lookAt(prova.cam[1]); cos.mostra(true); return; }
  cos.mostra(camera.position.distanceTo(v.pos) > 0.6);
}
const ONS = el('on');
function marca(): void {
  const o = tempsJoc() < marcaFins ? objectiu() : null; ONS.classList.toggle('hi', !!o); if (!o) return; camera.updateMatrixWorld();
  const q = o.clone().applyMatrix4(camera.matrixWorldInverse), W = innerWidth, H = innerHeight, k = H / 2 / Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) / Math.max(0.1, Math.abs(q.z)), darrere = q.z > -0.1; let x = q.x * k, y = -q.y * k;
  const fora = darrere || Math.abs(x) > W / 2 - 60 || Math.abs(y) > H / 2 - 60; if (fora) { const s = Math.min((W / 2 - 70) / Math.max(1, Math.abs(x)), (H / 2 - 110) / Math.max(1, Math.abs(y))); x *= s; y *= s; }
  ONS.classList.toggle('fora', fora); ONS.style.transform = `translate(${W / 2 + x}px, ${H / 2 + y}px)`; (ONS.querySelector('.fletxa') as SVGElement).style.transform = `rotate(${Math.atan2(y, x)}rad)`; ONS.querySelector('span')!.textContent = `${Math.round(o.distanceTo(v.pos))} m`;
}

function pas(dt: number): void {
  e.t += e.fase === 'fi' ? 0 : dt; const t = (...c: string[]) => (c.some((x) => tecles.has(x)) ? 1 : 0), atura = e.canvia;
  cap.set(-Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch));
  const o: Ordres = { endavant: t('KeyW', 'ArrowUp') - t('KeyS', 'ArrowDown'), costat: t('KeyD', 'ArrowRight') - t('KeyA', 'ArrowLeft'), amunt: t('Space') - t('KeyC'), fons: !!t('ShiftLeft', 'ShiftRight'), agafa: !!t('KeyE') || clic, ...prova.ordres };
  pasRuta(dt); if (arros) v.pas(dt, { endavant: 1, costat: 0, amunt: 0, fons: false, agafa: false }, arros.clone().sub(v.pos).normalize()); else
  v.pas(dt, atura ? { endavant: 0, costat: 0, amunt: 0, fons: false, agafa: v.estat === 'agafada' } : o, cap);
  if (v.estat === 'torna') { const n = v.proper.n.clone().negate(), k = 1 - Math.exp(-dt * 1.6); let d = (Math.atan2(-n.x, -n.z) - yaw) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; if (Math.hypot(n.x, n.z) > 0.2) yaw += d * k; pitch += (Math.asin(clamp(n.y, -1, 1)) - pitch) * k; }
  v.pasGel(dt, gels, cos.davant); if (!atura) llocs();
  // la purga: cada dos minuts, de nit, i la primera, quan ja és a prop de la gelera (1875): des de la porta no es veu
  if (potGel() && fet.has('gelera')) { purgaFins -= dt; if (purgaFins <= 0) { purgaFins = 120; purga(); } } purgaT += dt; pasRaig(dt);
  gels.forEach((g, i) => { const m = mallesGel[i]; m.visible = true; m.position.copy(g.pos); m.scale.setScalar(g.surt ? 0.25 + 0.75 * smoothstep(g.surt.t, 0, 0.6) : 1); if (g === v.gel) m.quaternion.slerp(new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), cos.rumb), 1 - Math.exp(-dt * 3)); else m.quaternion.premultiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(g.gir.x * dt, g.gir.y * dt, g.gir.z * dt))); });
  cos.gel = v.gel ? mallesGel[gels.indexOf(v.gel)] ?? null : null; cos.gel?.updateMatrixWorld(); cos.pas(dt, v, cap);      // (després del gel: les mans el toquen on és ara)
  if (engolit) { const g = engolit, u = (g.t += dt), B = LLOCS.boca.p, k = smoothstep(u, 0, 1.1); g.m.visible = u < 3; g.m.position.lerpVectors(g.de, B.clone().add(V(0, 1.75, 0)), k).y -= 3.4 * smoothstep(u, 1.0, 2.8); g.m.quaternion.copy(g.q).slerp(new THREE.Quaternion().setFromUnitVectors(V(1, 0, 0), V(0, 1, 0)), k); }
  if (potGel() && !e.canvia && !ruta.quieta) { const b = LLOCS.boca.p.clone().add(V(0, 1.4, 0)), i = gels.findIndex((g) => g.pos.distanceTo(b) < 2.7); if (i >= 0) { if (gels[i] === v.gel) v.deixaGel(); gels.splice(i, 1); const m = mallesGel.splice(i, 1)[0]; mallesGel.push(m); for (const x of mallesGel) x.visible = false; void laBoca(m); } }
  for (let i = 0; i < N; i++) { const g = grans[i]; for (const c of ['x', 'y', 'z'] as const) { const d = g[c] - v.pos[c]; if (d > 18) g[c] -= 36; else if (d < -18) g[c] += 36; } pols.setMatrixAt(i, M.copy(giraPols[i]).setPosition(g)); } pols.instanceMatrix.needsUpdate = true;
}

function pinta(dt: number): void {
  mouCamera(dt); est.pas(e.t, v.pos, dt); llum.position.copy(v.pos).addScaledVector(cap, 0.5).setY(v.pos.y + 0.6); llum.target.position.copy(llum.position).addScaledVector(cap, 10); halo.position.copy(v.pos).addScaledVector(cap, -0.8).setY(v.pos.y + 1);
  if (engolit && pla.hi) { halo.position.copy(LLOCS.boca.p).addScaledVector(enfora(353), 0.8).add(V(0, 3.4, 0)); halo.intensity = 10; halo.distance = 14; halo.color.set(0xffd9a0); } else if (halo.distance > 7) { halo.intensity = e.nit ? 2.2 : 0; halo.distance = 7; halo.color.set(0xcfe0ff); }
  const agaf = v.estat === 'agafada', gel = !v.gel && v.estat === 'vola' ? v.abastGel(gels) : null, porta = aLaPorta(), prop = !v.gel && !porta && v.estat === 'vola' && v.proper.d < v.k.abast, text = pla.hi ? '' : porta ? X.entra : v.gel ? X.deixaGel : gel ? X.agafaGel : agaf ? (tecles.has('KeyE') || clic ? X.deixa : X.primer) : prop ? X.agafat : '';
  el('accio').classList.toggle('hi', !!text && !e.canvia); if (text) el('accio').innerHTML = `<kbd>E</kbd> ${text}`; hPunt.classList.toggle('hi', !pla.hi && (agaf || v.sura || prop)); hPunt.style.setProperty('--f', agaf ? v.forca.toFixed(2) : '0');
  const d = v.proper.d; hVest.classList.add('hi'); hVest.innerHTML = `${X.aigua} ${v.litres.toFixed(2).replace('.', ',')} l<br>${v.vel.length().toFixed(1).replace('.', ',')} m/s${d > v.k.lliure ? `<br><span class="zona">${X.zona} · ${Math.round(d)} m</span>` : ''}`;
  ajudaT -= dt; hAjuda.classList.toggle('hi', ajudaT > 0 && tempsJoc() >= pistaFins);      // (1960: mentre es llegeix una pista, els controls s'aparten)
  if (pla.hi) pistaFins = marcaFins = 0; el('pista').classList.toggle('hi', tempsJoc() < pistaFins); marca();
  if (frame % 15 === 0) { musica.posa('fora'); if (e.nit) musica.tensio(0.2, 0, 0.9); else musica.tensio(0, 0); } musica.actualitza(false);      // (1914)
  so.aire(0.45); so.ambient(1 / 60, { vent: 0, dins: true, bomba: 0, radio: 0.12, aigua: agaf ? 0 : v.brolla * 0.6, motor: 0 }); so.sala('vestit', dt, clamp(v.vel.length() / 9, 0, 1)); qualitat.pinta(e.canvia || frame < 60);
}
(window as any).__nimbus = { pla, laQuatre, elPintor, laBoca, v, e, est, cos, veus, gels, ruta, troba, prova, camera, scene, renderer, bruna, LLOCS, purga, posaNit, comenca, miraCap, fet, pas, pinta, engega: () => { engegat = true; }, info: () => ({ fase: e.fase, estat: v.estat, pos: v.pos.toArray().map((x) => +x.toFixed(1)), vel: +v.vel.length().toFixed(1), prop: +v.proper.d.toFixed(1), dites: veus.dites.length }) };

posaNit(e.fase === 'gel'); comenca(e.nit ? 'magatzem' : 'vestidors'); if (e.fase === 'tornada' && art) art.valvula.visible = false;
if (PARTIDA?.on) { v.posa(V(...PARTIDA.on.pos)); cos.rumb = PARTIDA.on.rumb; miraCap(V(Math.sin(cos.rumb), 0, Math.cos(cos.rumb))); if (PARTIDA.on.gel) { const g = new Gel(v.pos.clone().add(V(Math.sin(cos.rumb), 0, Math.cos(cos.rumb)).multiplyScalar(1.02))); gels.push(g); v.agafaGel(g); } } cap.copy(LLOCS.vestidors.n); cos.pas(0.02, v, cap); mouCamera(1);
await escalfa(renderer, scene, () => quadreGrafic.prepara(), () => quadreGrafic.pinta());
if (DESA || PART && document.documentElement.dataset.part) await entraFora(renderer.domElement, engega);
else { el('estat').textContent = X.clica; await new Promise<void>((r) => addEventListener('pointerdown', () => { engega(); void renderer.domElement.requestPointerLock()?.catch?.(() => {}); r(); }, { once: true })); }
const seguida = !!PARTIDA?.on;
el('portada').remove(); el('foscor').style.transition = 'opacity .8s'; el('foscor').classList.add('fora'); engegat = true; if (seguida) ajudaT = 0; else if (e.nit) L('nf-nit1', fet.has('gelera0') ? 'nf-nit2b' : 'nf-nit2'); else void veus.diu('nf-surt1').then(() => { if (!v.impulsos) L('nf-surt2'); });      // (si ja s'ha deixat anar, no li ho diu)
{ const r = v.onImpuls; let primer = !e.nit && !seguida; v.onImpuls = (s) => { r(s); if (primer) { primer = false; L('nf-surt3'); } }; }
await renderer.setAnimationLoop(() => { rellotge.update(); const dt = Math.min(rellotge.getDelta(), 0.05); if (++frame === 120) confia(); pas(dt); pinta(dt); if (DESA && e.t - desatT > 2) { desatT = e.t; desaAra(); } });
