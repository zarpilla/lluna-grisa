/**
 * El barri del personal de Cabal (tasca 1691): seguir la dona de Lessa, que té la targeta de l'hangar. La Vet la segueix per
 * carrers estrets sense que la vegi; si la perd, les mans de guix de les parets hi porten. A la part 4 s'hi entra des de comptadors (terminal/main.ts,
 * surtFora), es desa a part (../desa.ts) i se'n surt a la tempesta de Cabal. Com a prova solta, ?barri, que no desa res; &part, en acabar passa a la
 * tempesta. ?gris, sense l'acabat; &tros=got|ronda|doble|fosc|pati comença més endavant.
 */
import * as THREE from 'three/webgpu';
import RAPIER from '@dimforge/rapier3d-compat';
import { uniform } from 'three/tsl';
import { dient } from '../boca';
import { Bruna, type Entrada } from '../../bruna';
import { creaRenderer } from '../../motor';
import { VetReal } from '../vet-real';
import { So } from '../so';
import { Musica } from '../musica';
import { familia } from '../sons-accions';
import { T, Veus, type Tria, type Linia } from '../veus';
import { posaControls } from '../pausa';
import { entraFora, passaA, segueixProva } from '../part';
import { decidit, desaFora, desaTerminal, llegeixFora, llegeixTerminal, marcaOmbra, posaZona } from '../desa';
import { statsTram } from '../estadistiques';
import { feTargeta } from '../targeta-hangar';
import { opcions } from '../opcions';
import { despres, tempsJoc } from '../temps';
import { escalfa } from '../escalfa';
import { Quadre, Resolucio } from '../quadre';
import { Pla } from '../pla';
import { Acabat } from './acabat';
import { Carrers } from './carrers';
import { carregaOmbres } from './ombra';
import { Ronda, carregaRonda } from '../ronda';
import { Persona, carregaDona } from './persona';
import { Dona, PAS, veuCap, type FotoDona } from './dona';
import { llocAtura } from './atura';
import { carregaVei } from './vei';
import { C as CEL, CAMI, CENTRE, DARRERE, DOBLE, FINESTRA, PORTA, RESPON, RONDA, RONDA_MIRA, SURT, TRASTOS, buit, cel, cobert, cossos, marca } from './formes';

const Q = new URLSearchParams(location.search), el = (id: string) => document.getElementById(id)!, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), { clamp, damp } = THREE.MathUtils, X = T.barri;
const espera = (s: number) => new Promise<void>((r) => despres(r, s * 1000)), aPla = (a: THREE.Vector3, b: THREE.Vector3) => Math.hypot(a.x - b.x, a.z - b.z), capA = (a: THREE.Vector3, b: THREE.Vector3) => Math.atan2(b.x - a.x, b.z - a.z);
const { renderer, confia } = await creaRenderer(T.ui.grafica); await RAPIER.init();
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(62, innerWidth / innerHeight, 0.1, 900), mon = new RAPIER.World({ x: 0, y: -9.81, z: 0 }); cossos(mon);
const quadreGrafic = new Quadre(renderer, scene, camera, Q.get('vores')), qualitat = new Resolucio(renderer, quadreGrafic, [scene]);      // (1724) el detall s'adapta a la gràfica
const GRIS = Q.has('gris'), [peces, vestit] = await Promise.all([carregaOmbres(), carregaRonda()]), model = await carregaDona(), vei = await carregaVei(model.escena.getObjectByName('fanalet')!, vestit.mats.fanalet), acabat = GRIS ? null : await Acabat.carrega(), carrers = new Carrers(scene, acabat), veus = new Veus(), so = new So(), musica = new Musica(), bruna = new Bruna(mon, 'vet'), pla = new Pla();
const engega = () => { so.engega(); if (!Q.has('sensemusica')) musica.engega(); };
await bruna.inicia(scene, SURT.clone().setY(0.05)); bruna.rumb = Math.PI / 2;
const vetReal = new VetReal(); vetReal.posaGrisa(true); await vetReal.inicia(bruna, { solDir: uniform(V(-40, 26, 18).normalize()), solColor: uniform(new THREE.Color(0.6, 0.42, 0.28)), horitzo: uniform(new THREE.Color('#5d564a')), zenit: uniform(new THREE.Color('#39404a')) } as never, renderer); mon.step();
let careta: THREE.Object3D | null = null; const caretes: THREE.Object3D[] = [];

// ---- L'estat ----
type Fase = 'segueix' | 'pati' | 'parla' | 'surt' | 'fi';
/** DESA: és la partida. PART: en acabar, se'n va a la tempesta de Cabal. */
const DESA = !Q.has('barri') && !Q.has('inici'), PART = DESA || Q.has('part'), PARTIDA = DESA ? llegeixFora('barri') : null;
const e = { fase: 'segueix' as Fase, t: 0, ocupada: false, negre: false, perduda: 0, sensT: 0, agafada: 0, targeta: false }, fet = new Set<string>(PARTIDA?.fet), un = (id: string, f: () => void) => { if (!fet.has(id)) { fet.add(id); f(); } }, C = (...i: Linia[]) => void veus.comenta(...i);

// ---- Les mans de guix: a cada cantonada, a la paret del carrer per on tira ----
const mans: THREE.Mesh[] = [], matMa = new THREE.MeshStandardNodeMaterial({ map: peces.ma, transparent: true, roughness: 1, polygonOffset: true, polygonOffsetFactor: -2, emissive: 0xffffff, emissiveMap: peces.ma, emissiveIntensity: 0.18 });
function ma(on: THREE.Vector3, dir: THREE.Vector3): void {
  const k = marca(on, dir); if (!k) return; const m = new THREE.Mesh(new THREE.PlaneGeometry(0.26, 0.3), matMa); m.position.copy(k.p); m.rotation.y = m.userData.cap = Math.atan2(k.n.x, k.n.z); m.rotateZ(dir.dot(V(Math.cos(m.rotation.y), 0, -Math.sin(m.rotation.y))) > 0 ? -0.5 : 0.5); m.receiveShadow = true; scene.add(m); mans.push(m);
}

// ---- Ella, la ronda i l'altra ombra ----
const figura = new Persona(model, { guix: true, llum: scene }), guarda = new Ronda(vestit, { alt: 1.03, llum: scene }), doble = new Ronda(vei, { alt: 0.983, llum: scene }); scene.add(figura.g, guarda.g, doble.g); guarda.g.visible = doble.g.visible = false;
const got = new THREE.Mesh<THREE.BufferGeometry, THREE.Material>(new THREE.CylinderGeometry(0.045, 0.035, 0.12, 14), new THREE.MeshStandardNodeMaterial({ color: '#bcd6de', roughness: 0.1, transparent: true, opacity: 0.75 })); got.position.copy(FINESTRA).y += 0.06; if (acabat) { got.geometry = acabat.got(); got.position.y = FINESTRA.y; } got.visible = false; scene.add(got); const GOT_ON = got.position.clone();
const dona = new Dona(mon, (q, on, dir) => {
  if (q === 'cantonada') { posaMans(true); cuaMans.push({ on, dir, p: (marca(on, dir)?.p ?? on).clone() }); }      // (1892) la hi deixa quan hi passa, no en tombar
  else if (q === 'vista') { so.cop(240, 0.2, 0.3); if (tempsJoc() > gotFins && dona.vegades <= 4 && (!veus.parlant || veus.comentant_)) C(dona.vegades % 2 ? 'ba-vist' : 'ba-vist2'); }
  else if (q === 'ronda') { ronda.i = 1; ronda.torna = []; ronda.on = true; ronda.plega = false; ronda.t = 0; guarda.g.position.copy(RONDA[0]).lerp(RONDA[1], 0.25); guarda.g.visible = true; un('ronda', () => C(veuA(dona.pos) ? 'ba-ronda0' : 'ba-ronda1')); }
  else if (q === 'doble') { creua.on = true; creua.i = 1; doble.g.position.copy(DOBLE[0]); doble.g.visible = true; }
  else if (q === 'fi') e.fase = 'pati';
});
const ronda = { on: false, i: 1, t: 0, vista: 0, calma: 0, /** després d'aturar la Vet, per on torna al seu camí */ torna: [] as THREE.Vector3[], plega: false }, creua = { on: false, i: 1 };
/** Les mans de guix que encara no ha deixat. `totes`: sense esperar-la (n'hi ha una altra). */
const cuaMans: { on: THREE.Vector3; dir: THREE.Vector3; p: THREE.Vector3 }[] = [];
function posaMans(totes = false): void { while (cuaMans.length && (totes || aPla(cuaMans[0].p, dona.pos) < 1.65)) { const k = cuaMans.shift()!; ma(k.on, k.dir); } }
/** (1892) El got: el porta a la mà fins a la finestra i l'hi deixa. Si surt corrents abans, no. */
/** (2171) Mentre parla del got, res de «m'ha vist». */
let gotFins = 0; const diuGot = () => { gotFins = tempsJoc() + 5000; C('ba-got'); };
function deixaGot(): void {
  if (fet.has('got')) return; const t = dona.t; const seu = dona.estat === 'got'; if (!seu && (!got.visible || !veuA(dona.pos))) { got.visible = false; return; }      // (si fuig amb el got, se l'endú a la mà)
  if (seu && t < 1.2) { got.visible = false; return; }      // (encara se'l treu de l'abric)
  const k = seu ? THREE.MathUtils.smoothstep(t, 2.1, 2.55) : 0, dits = figura.os('L_Finger2')!.getWorldPosition(V()).addScaledVector(dona.dirCara, 0.06); dits.y -= 0.06;
  got.visible = true; got.position.lerpVectors(dits, GOT_ON, k); if (k < 1) return; so.cop(2100, 0.05, 0.12);
  un('got', () => void despres(() => { if (veuA(dona.pos)) un('got-dit', diuGot); }, 1200));      // (1875) si no la veu deixar-lo, ho dirà quan trobi el got
}
/** (1892) El racó del pati on es perd: hi va pel seu peu, i s'amaga quan la Vet no la veu. */
const RACO = [cel(19.2, 12), cel(19.2, 13.2)]; let aRaco = 0;
function alRaco(dt: number): void { if (e.fase !== 'pati' || !figura.g.visible) return; if (!veuA(figura.g.position)) { figura.g.visible = false; return; }
  if (aRaco >= RACO.length) figura.mou(dt, 0, 0); else if (camina(figura, RACO[aRaco], PAS, dt)) aRaco++; else if (figura.passa(dt)) so.cop(170 + Math.random() * 40, 0.05, 0.12); }
/** Fa caminar una ombra per una llista de punts. Cert quan arriba al punt `i`. */
function camina(o: Ronda | Persona, on: THREE.Vector3, vel: number, dt: number): boolean { const v = on.clone().sub(o.g.position).setY(0), l = v.length(); if (l < vel * dt) { o.g.position.copy(on); return true; } o.mou(dt, vel, Math.atan2(v.x, v.z)); o.g.position.addScaledVector(v.divideScalar(l), vel * dt); return false; }
/** (1853) On té els ulls: el que mira qui hi parla. */
const ullsDe = (o: { os(n: string): THREE.Object3D | undefined; pos?: THREE.Vector3 }) => (o.os('Head')?.getWorldPosition(V()) ?? V()).add(V(0, 0.08, 0));
const capVet = () => { const o = bruna.os('Head'); return o ? o.getWorldPosition(V()) : bruna.pos.clone().setY(1.55); };
/** (1875) Té una mà de guix a prop i a la vista? Fins que no n'ha vist cap, ni les frases ni les pistes en parlen. */
/** (1974) I a la pantalla, i prou de cara: si no, qui juga no sap de què parla. */
const alQuadre = (m: THREE.Mesh): boolean => { const q = m.position.clone().project(camera); if (Math.abs(q.x) > 0.85 || Math.abs(q.y) > 0.85 || q.z > 1) return false; const d = camera.position.clone().sub(m.position), l = d.length(); d.divideScalar(l); return d.dot(V(Math.sin(m.userData.cap), 0, Math.cos(m.userData.cap))) > 0.35 && !mon.castRay(new RAPIER.Ray(m.position.clone().addScaledVector(d, 0.15), d), l - 0.3, true, RF); };
const veuMa = () => mans.some((m) => aPla(m.position, bruna.pos) < 8 && alQuadre(m) && veuA(m.position));
/** La Vet el veu (algú que és a `p`), sense res al mig? */
const veuA = (p: THREE.Vector3) => veuCap(mon, capVet(), capA(bruna.pos, p), p.clone().setY(1.3), 45, -1);
/** (1696) La gent també topa. Cinemàtics: la vista (veuCap) i la càmera no els compten. Mentre la Vet hi és a tocar no s'encenen, que no hi quedi a dins. */
const cossosGent = [figura, guarda, doble].map((o) => { const cos = mon.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased()); return { o, cos, c: mon.createCollider(RAPIER.ColliderDesc.capsule(0.55, 0.26).setFriction(0), cos) }; });
function topaGent(): void { for (const { o, cos, c } of cossosGent) { const p = o.g.position, d = aPla(p, bruna.pos); cos.setTranslation({ x: p.x, y: p.y + 0.85, z: p.z }, false); c.setEnabled(o.g.visible && d < 6 && (c.isEnabled() || d > 0.62)); } }
/** (1853) Al pati: s'aguanten la mirada, i ella té els moviments de qui parla o de qui escolta, en lloc dels d'estar-se dreta. */
let parlen = false;
function conversen(): void {
  const si = e.fase === 'parla' && figura.g.visible; if (!si && !parlen) return; parlen = si;
  if (!si) { figura.mirada.on = null; bruna.atenta = null; figura.fes('dreta'); return; }
  figura.mirada.on = ullsDe(bruna); const y = capA(bruna.pos, figura.g.position) - bruna.rumb; bruna.atenta = Math.cos(y) > 0 ? ullsDe(figura) : null;      // (la Vet, quan ja s'hi gira)
  if (figura.gest !== 'ofereix') figura.fes(dient.ara?.qui === 'dona' ? 'parla' : 'escolta');
}
function pasGent(dt: number): void {
  topaGent(); conversen(); marxen(dt); const cap = capVet(), vel = Math.hypot(bruna.vel.x, bruna.vel.z), quiet = e.ocupada || e.negre;
  if (e.fase === 'segueix' && !quiet) {
    dona.pas(dt, { pos: bruna.pos, cap, vel }); const mou = dona.camina; posaMans(); figura.g.position.copy(dona.pos); figura.mou(dt, mou ? dona.vel : 0, dona.rumb, 30); figura.fes(dona.estat === 'mira' ? 'mira' : dona.estat === 'got' && dona.t > 1.1 && dona.t < 2.6 ? 'ofereix' : 'dreta'); deixaGot(); figura.fanal = cobert(Math.round(dona.pos.x / CEL), Math.round(dona.pos.z / CEL)) ? 0.06 : dona.fanalet;
    if (dona.estat === 'avisa' && dona.t < dt * 1.5) { so.to(210, 170, 0.35, 0.05); if (veuA(dona.pos)) un('gira', () => C('ba-gira')); }      // (1875) si no la veu, res: ja ho dirà el primer cop que la vegi girar-se
    if (mou && (figura.passa(dt))) { const d = aPla(dona.pos, bruna.pos); if (d < 22) so.cop(170 + Math.random() * 40, 0.05, 0.16 * clamp(1.25 - d / 22, 0.05, 1)); }
    // l'ha perduda de vista?
    const veu = veuA(dona.pos); e.sensT = veu ? 0 : e.sensT + dt; if (e.sensT > 14 && aPla(dona.pos, bruna.pos) > 14) { e.sensT = -25; e.perduda++; if (!bruna.ajupida) un(fet.has('ma') ? 'perd2' : 'perd0', () => C(fet.has('ma') ? 'ba-perd2' : 'ba-perd0')); }      // (1974) una vegada cada una: després, qui la torna a perdre ja sap què ha de fer
    if (!fet.has('ma') && !veu && !bruna.ajupida && veus.totCallat && veuMa()) un('ma', () => C('ba-perd'));
    if (fet.has('got') && !fet.has('got-dit') && veus.totCallat && (aPla(got.position, bruna.pos) < 4 || aPla(got.position, bruna.pos) < 9 && veuA(got.position))) un('got-dit', diuGot);
  }
  if (e.ocupada && !e.negre && e.fase === 'segueix') { figura.mou(dt, 0, dona.rumb); if (creua.on) doble.mou(dt, 0, doble.g.rotation.y); }      // (mentre l'aturen, qui caminava també s'atura)
  if (!quiet) alRaco(dt);
  // la ronda
  if (ronda.on && !quiet) {
    if (ronda.plega && aPla(guarda.g.position, bruna.pos) > 12 && !veuA(guarda.g.position)) { ronda.on = false; guarda.g.visible = false; return; }      // (1892) ja ha fet la volta: se'n va quan ningú no la veu
    ronda.calma -= dt; if (ronda.torna.length) { if (camina(guarda, ronda.torna[0], 1.7, dt)) ronda.torna.shift(); }
    else if (ronda.i - 1 === RONDA_MIRA && ronda.t < 3.6) { ronda.t += dt; guarda.gest = 'mira'; guarda.mou(dt, 0, -Math.PI / 2 + Math.sin(ronda.t * 1.4) * 0.25, 4); }
    else if (camina(guarda, RONDA[ronda.i], 1.7, dt)) { ronda.i++; if (ronda.i === 3) dona.surt(); if (ronda.i >= RONDA.length) { ronda.plega = true; ronda.i = 1; ronda.torna = [...RONDA].reverse().slice(1); } }
    if (guarda.passa()) { const d = aPla(guarda.g.position, bruna.pos); if (d < 24) so.cop(120 + Math.random() * 30, 0.07, 0.24 * clamp(1.25 - d / 24, 0.05, 1)); }      // (1875) les passes, més greus que les d'ella: se senten abans de veure-la
    if (veuA(guarda.g.position)) un('ronda-vista', () => C('ba-ronda'));
    const v = ronda.calma <= 0 && veuCap(mon, guarda.g.position.clone().setY(1.5), guarda.g.rotation.y, cap, 19, 0.6); ronda.vista = v ? ronda.vista + dt : Math.max(0, ronda.vista - dt); if (ronda.vista > 0.55) void atura();
  }
  if (creua.on && !quiet) { if (camina(doble, DOBLE[creua.i], 1.25, dt)) { creua.i++; if (creua.i >= DOBLE.length) creua.on = false; } if (aPla(doble.g.position, bruna.pos) < 7.5 && bruna.pos.x < 17 * CEL && bruna.pos.z < 5 * CEL) un('doble', () => C('ba-doble')); }
  else if (doble.g.visible && !creua.on) { if (aPla(doble.g.position, bruna.pos) > 12 && !veuCap(mon, cap, 0, doble.g.position.clone().setY(1.2), 40, -1)) doble.g.visible = false; else doble.mou(dt, 0, doble.g.rotation.y); }
}
/** La ronda l'atura: la pregunta de sempre. Si falla, l'acompanyen a la cantonada d'abans. */
async function atura(): Promise<void> {
  e.ocupada = true; ronda.vista = 0; guarda.gest = 'dreta'; so.cop(420, 0.1, 0.3); const G = guarda.g.position, { on, via, camera: p, f } = llocAtura(mon, bruna.pos, G); ronda.torna = [...(via ? [via] : []), G.clone(), ...ronda.torna]; const rumb = Math.atan2(f.x, f.z); bruna.giraCap(rumb, 3.5);      // (1888) s'hi gira, i la càmera no salta fins al pla
  for (const q of via ? [via, on] : [on]) while (!camina(guarda, q, 2.4, 0.03)) await espera(0.03);      // hi va caminant, sense travessar cap cantonada
  bruna.rumb = rumb; yaw = rumb + Math.PI; pitch = -0.05; guarda.mou(0.03, 0, rumb + Math.PI); guarda.g.rotation.y = rumb + Math.PI;
  pla.posa([p, G.clone().setY(1.45)], [p.clone().addScaledVector(f, 0.2), G.clone().setY(1.48)], 6, 46);
  guarda.mirada.on = ullsDe(bruna); bruna.atenta = ullsDe(guarda); const deixa = () => { guarda.mirada.on = bruna.atenta = null; };
  demana = 'rondaQ'; await veus.diu('cf-ro'); const t = await veus.tria('cf-t-perdut', 'cf-t-mant', 'ba-t-dorm'); demana = null; ronda.calma = 40;
  if (t === 'ba-t-dorm') { await veus.diu('cf-ro-ok'); deixa(); pla.treu(); e.ocupada = false; return; }
  e.agafada++; await veus.diu('cf-ro-mal'); e.negre = true; await espera(1.3); deixa(); pla.treu(); bruna.teletransporta(cel(13, 12, 0.05)); bruna.rumb = Math.PI / 2; yaw = -Math.PI / 2; ronda.on = false; guarda.g.visible = false; dona.surt(); await espera(0.5); e.negre = false; e.ocupada = false; C(fet.has('ma') ? 'ba-perd2' : 'ba-perd0');
}

// ---- El pati ----
/** Un llum només per a la conversa: el fanal del pati li queda a l'esquena. */
const cara = new THREE.PointLight(0xffc890, 0, 6, 1.6); scene.add(cara);
/** (2077) El que li pregunten ara mateix: la pista parla d'això. */
let demana: 'rondaQ' | 'patiQ' | null = null;
/** No hi és. I la veu ve de darrere. */
async function alPati(): Promise<void> {
  e.fase = 'parla'; e.ocupada = true; figura.mou(0.03, 0, figura.rumb); if (!figura.g.visible) await veus.diu('ba-p1'); await espera(0.7);
  bruna.teletransporta(CENTRE.clone().setY(0.05)); bruna.rumb = -Math.PI / 2; const D = DARRERE.clone(); figura.g.position.copy(D).add(V(2.4, 0, 0)); figura.g.rotation.y = -Math.PI / 2; figura.g.visible = true; figura.fanal = 0.7;
  const k = (x: number, y: number, z: number) => CENTRE.clone().add(V(x, y, z)); pla.posa([k(-1.55, 1.5, 0.62), k(0.4, 1.5, 0)], [k(-1.35, 1.5, 0.56), k(0.4, 1.5, 0)], 6, 42); void veus.diu('ba-d1'); so.cop(190, 0.06, 0.2); for (let i = 0; i < 90 && !camina(figura, D, 1.3, 0.03); i++) await espera(0.03); figura.mou(0.03, 0, -Math.PI / 2);
  while (veus.parlant) await espera(0.05); for (let i = 0; i <= 30; i++) { bruna.rumb = -Math.PI / 2 - Math.PI * THREE.MathUtils.smoothstep(i / 30, 0, 1); await espera(0.03); } const B = bruna.pos.clone();
  const ella = () => pla.posa([B.clone().add(V(-0.75, 1.66, 0.6)), D.clone().setY(1.42)], [B.clone().add(V(-0.45, 1.64, 0.55)), D.clone().setY(1.46)], 8, 38), vet = () => pla.posa([B.clone().add(V(1.95, 1.65, -0.55)), B.clone().setY(1.54)], [B.clone().add(V(1.8, 1.64, -0.5)), B.clone().setY(1.55)], 8, 36); cara.position.copy(B).add(V(1.5, 2.2, -1.1)); cara.intensity = 5;
  const prop = () => pla.posa([D.clone().add(V(-2.3, 1.5, 0.75)), D.clone().setY(1.2)], [D.clone().add(V(-2.1, 1.49, 0.68)), D.clone().setY(1.22)], 12, 36);     // de cintura en amunt (1850); la màscara no se la treu mai: aquí fora no s'hi respira
  demana = 'patiQ'; ella(); const ops: Tria[] = ['ba-t-41', 'ba-t-perdut', 'ba-t-germana']; for (;;) { const t = await veus.tria(...ops); if (t === 'ba-t-germana' || !t) { demana = null; break; } ops.splice(ops.indexOf(t), 1);      /* (2088) la que ja ha rebutjat no torna a sortir */ await veus.diu(t === 'ba-t-perdut' ? 'ba-d-perdut' : 'ba-d-no'); }
  vet(); await veus.diu('ba-v1'); ella(); await espera(0.6); await veus.diu(dona.vegades >= 3 ? 'ba-d2b' : 'ba-d2'); vet(); await veus.diu('ba-v2'); prop(); await veus.diu('ba-d3', 'ba-d4', 'ba-d5'); vet(); await veus.diu('ba-v3'); prop(); await veus.diu('ba-d6');
  // la ràdio, si la van sentir a la presa; i la germana, que és per què li dona la targeta: fa mesos que demana que hi vagi algú
  const clics = decidit('radio-resposta'); if (decidit('radio-nivells')) { vet(); await veus.diu('ba-radio'); if (clics) await veus.diu('ba-radio-c'); prop(); await espera(0.5); await veus.diu('ba-radio2'); }
  vet(); await veus.diu('ba-v6'); prop(); await espera(0.6); await veus.diu('ba-d9'); if (clics) { await espera(0.5); await veus.diu('ba-radio-c2'); }
  pla.posa([B.clone().add(V(1.1, 1.75, 2.3)), B.clone().add(V(1.1, 1.15, 0))], [B.clone().add(V(1.1, 1.6, 2)), B.clone().add(V(1.1, 1.15, 0))], 7, 42); for (let i = 0; i < 90 && !camina(figura, B.clone().add(V(1.0, 0, 0)), 1.2, 0.03); i++) await espera(0.03); figura.mou(0.03, 0, -Math.PI / 2); cara.position.copy(B).add(V(0.7, 2.1, 2.2)); cara.intensity = 7; const desaTargeta = await donaTargeta(); await veus.diu('ba-v4', 'ba-d8');
  marxa.i = 0; e.fase = 'surt'; await espera(2.4);      // ella fa mitja volta i se'n va; la Vet se la mira
  cara.intensity = 0; desaTargeta(); bruna.atenta = null; pla.treu(); yaw = Math.PI; pitch = -0.08; e.ocupada = false;
}
/** (1855) Amb la targeta donada, ella se'n torna pel carreró d'on venia. I la Vet no avisa l'Iri fins que és lluny d'ella (o a la porta). */
const MARXA = [cel(23, 12), cel(23, 2), cel(18, 2)], marxa = { i: MARXA.length }, avisaIri = () => un('avisa-iri', () => C('ba-v5'));
function marxen(dt: number): void {
  if (e.fase !== 'surt') return; const g = figura.g, on = MARXA[marxa.i], lluny = aPla(g.position, bruna.pos);
  if (!on) { if (veuA(g.position)) figura.mou(dt, 0, g.rotation.y); else g.visible = false; }      // (no s'esfuma a la vista)
  else {      // (mentre es gira, gairebé no avança: si no, faria el primer pas d'esquena)
    const v = on.clone().sub(g.position).setY(0), l = v.length(), cap = Math.atan2(v.x, v.z), vel = 1.4 * Math.max(0, Math.cos(cap - g.rotation.y)); figura.fanal = 1; figura.mou(dt, 1.4, cap, 4); g.position.addScaledVector(v.divideScalar(l), Math.min(l, vel * dt)); if (l < 0.1) marxa.i++;
    if (figura.passa(dt) && lluny < 22) so.cop(170 + Math.random() * 40, 0.05, 0.16 * clamp(1.25 - lluny / 22, 0.05, 1)); if (e.ocupada) bruna.atenta = ullsDe(figura);
  }
  if (!e.ocupada && (!g.visible || lluny > 6.5)) avisaIri();
}
/** (1850) La targeta, de mà a mà: l'hi ofereix i ho diu; la Vet hi posa la mà mentre ella encara l'aguanta; i quan ja la té, l'altra la deixa anar. Se la queda a la mà fins que talla el pla: el que torna la hi treu. */
async function donaTargeta(): Promise<() => void> {
  const t = feTargeta(), dits = figura.os('L_Finger2')!, P = bruna.pinca, r = bruna.rumb, f = V(Math.sin(r), 0, Math.cos(r)), dreta = V(-f.z, 0, f.x), suau = (k: number) => k * k * (3 - 2 * k), W = V();
  t.scale.setScalar(0.56); t.rotation.set(0, Math.PI / 2, -0.25, 'ZYX'); figura.g.add(t); figura.fes('ofereix'); let seva = true;
  const pas = async (s: number, fes: (k: number) => void) => { const t0 = tempsJoc(); for (let k = 0; k < 1;) { k = Math.min(1, (tempsJoc() - t0) / 1000 / s); if (seva) { figura.g.worldToLocal(dits.getWorldPosition(t.position)); t.position.z += 0.085; t.position.y += 0.012; } fes(k); await espera(0.016); } };
  const vora = () => figura.g.localToWorld(W.copy(t.position).add(V(0, 0, 0.03)));      // per on l'agafa la Vet: l'altra punta
  await pas(1.1, () => {}); let dit = false; void veus.diu('ba-d7').then(() => { dit = true; }); while (!dit) await pas(0.1, () => {});
  await pas(0.75, (k) => { P.on.copy(vora()); P.w = suau(k); }); so.cop(900, 0.05, 0.2); await pas(0.4, () => P.on.copy(vora()));
  seva = false; const ma = bruna.os('R_Hand') ?? bruna.os('R Hand'); ma?.attach(t); const de = P.on.clone(), a = bruna.pos.clone().addScaledVector(f, 0.3).addScaledVector(dreta, 0.12); a.y += 1.08;
  await pas(0.7, (k) => { P.on.lerpVectors(de, a, suau(k)); if (k > 0.45) figura.fes('dreta'); }); e.targeta = true;
  return () => { t.removeFromParent(); P.w = 0; };
}
/** A la partida: la porta dona a la tempesta. La terminal queda desada amb la targeta i al lloc on s'entrarà després, el canal cobert. */
let fora = false;
async function surtACabal(): Promise<void> {
  e.ocupada = true; so.cop(160, 1, 0.6); e.negre = true; await espera(1.2); while (!veus.totCallat) await espera(0.1); fora = true;
  if (!DESA) { passaA('surt', segueixProva('cabalfora=tempesta&part')); return; }
  const p = llegeixTerminal(), q = p?.e as { t: number; tTram: number; llum: boolean; pila: boolean; targeta: boolean; fase: string; trams: Record<string, number> } | undefined;
  if (p && q) { statsTram('terminal', 'revisio'); q.trams.revisio = q.t - q.tTram + e.t; q.tTram = q.t; q.targeta = true; q.fase = 'moll'; p.iri = { pos: [62, 0.05, 5], rumb: Math.PI / 2 }; desaTerminal(p); }
  marcaOmbra(); desaFora('cabal', { v: 1, e: { fase: 'tempesta', llum: q?.llum ?? true }, fet: q?.pila ? ['pila'] : [] }); posaZona('cabal'); passaA('surt', location.pathname);
}
/** Es desa mentre ella camina i no passa res: ni ronda, ni ningú que es creui, ni conversa. Si no, es torna a uns moments abans. */
let desatT = 0;
function desaAra(): void {
  if (!DESA || fora || !engegat || e.ocupada || e.negre || !veus.totCallat || veus.triant.length || ronda.on || creua.on || e.fase === 'segueix' && !['camina', 'espera'].includes(dona.estat)) return; const b = bruna.pos;
  desaFora('barri', { v: 1, e: { ...JSON.parse(JSON.stringify(e)), dona: dona.foto }, fet: [...fet], on: { pos: [b.x, b.y, b.z], rumb: bruna.rumb } });
}
addEventListener('pagehide', desaAra); document.addEventListener('visibilitychange', () => { if (document.hidden) desaAra(); });
async function acaba(): Promise<void> { if (PART) return surtACabal(); e.fase = 'fi'; e.ocupada = true; so.cop(160, 1, 0.6); e.negre = true; await espera(1.2); const m = Math.floor(e.t / 60), s = String(Math.floor(e.t % 60)).padStart(2, '0'); mostraPista(X.fi.replace('{t}', `${m}:${s}`).replace('{v}', X.cops[Math.min(2, dona.vegades)].replace('{n}', String(dona.vegades))).replace('{r}', X.cops[Math.min(2, e.agafada)].replace('{n}', String(e.agafada))), 600); }

// ---- El que es toca ----
interface Accio { id: string; nom: keyof typeof T.accions; on: THREE.Vector3; abast: number; si: () => boolean; fes: () => void }
const accions: Accio[] = [
  { id: 'porta', nom: 'baSurt', on: PORTA.clone().setY(1), abast: 1.9, si: () => e.fase === 'surt', fes: () => { avisaIri(); void acaba(); } },
  { id: 'enrere', nom: 'baPorta', on: SURT.clone().add(V(-1.2, 1, 0)), abast: 1.5, si: () => e.fase === 'segueix' && e.t > 6, fes: () => C('ba-enrere') },
  { id: 'got', nom: 'baGot', on: GOT_ON, abast: 1.5, si: () => fet.has('got'), fes: () => C('ba-got2') },
  { id: 'respon', nom: 'baPica', on: RESPON, abast: 1.7, si: () => e.fase === 'segueix' && !picant && !fet.has('respon2') && !ronda.on && dona.estat !== 'ninxol', fes: () => void pica() },
  { id: 'dona', nom: 'baParla', on: V(), abast: 1.7, si: () => e.fase === 'segueix' && figura.g.visible && dona.estat !== 'ninxol' && !veus.parlant, fes: () => { if (fet.has('parla')) C('ba-no2'); else { fet.add('parla'); C('ba-no1'); } } } ];      // qui l'atrapa corrent, hi vol parlar: aquí no pot ser
/** (1771) La finestra del carreró: es piquen dos cops i, de dins, en tornen dos; si s'hi torna, tres, i el llum s'apaga. No se sap mai qui hi viu. */
let picant = false; if (fet.has('respon2')) acabat?.apagaRespon();
async function pica(): Promise<void> {
  picant = true; const segona = fet.has('respon'), de = bruna.pos.clone(); for (let k = 0; k < 2; k++) { so.cop(1900, 0.05, 0.3); so.cop(700, 0.07, 0.2); await espera(0.16); }
  await espera(segona ? 1.6 : 1.1); for (let k = 0; k < (segona ? 3 : 2); k++) { so.cop(330, 0.11, 0.34); so.to(150, 110, 0.09, 0.07); await espera(0.3); }      // (de dins: més greu i apagat)
  if (aPla(de, bruna.pos) > 6) { picant = false; return; }      // (ja se n'ha anat: no ho ha sentit)
  fet.add(segona ? 'respon2' : 'respon'); if (segona) { await espera(0.5); so.cop(2400, 0.02, 0.06); acabat?.apagaRespon(); await espera(0.6); } C(segona ? 'ba-respon2' : 'ba-respon'); picant = false;
}
const aEllaV = accions[accions.length - 1].on;
const potTocar = (x: Accio) => x.si() && !e.ocupada && !bruna.ajupida && aPla(x.on, bruna.pos) < x.abast; let accio: Accio | null = null;
const toca = (id?: string): boolean => { const x = id ? accions.find((k) => k.id === id && potTocar(k)) : accio; if (!x) return false; veus.tocat = x.id; if (x.id === 'dona') { x.fes(); return true; }
  const f = familia(x.nom); bruna.acosta(x.on, () => { if (!potTocar(x)) return; so.accio(f); x.fes(); }, id ? 9 : Math.min(0.7, x.abast * 0.5), f); return true; };

// ---- Tecles, ratolí, pistes i càmera ----
let yaw = -Math.PI / 2, pitch = -0.08, engegat = false, pistaFins = 0, mostraAjuda = 22, bloqMaj = false; const tecles = new Set<string>(), prova = { va: null as THREE.Vector3 | null, corre: false, ajup: false, cam: null as [THREE.Vector3, THREE.Vector3] | null };
const mostraPista = (t: string, s: number) => { el('pista').innerHTML = t; pistaFins = tempsJoc() + s * 1000; };
const pista = (): keyof typeof X.pistes => (demana ? demana : e.fase === 'surt' ? 'surt' : e.fase === 'pati' ? 'pati' : ronda.on && ronda.i <= 3 ? 'ronda' : e.sensT > 4 || e.sensT < 0 ? (fet.has('ma') ? 'guix' : dona.camina ? 'perduda' : 'quieta') : 'segueix');      // (1895) si s'ha aturat, passes no se'n senten
posaControls(() => 'barri');
for (const n of ['keydown', 'keyup', 'mousemove'] as const) window.addEventListener(n, (v) => { bloqMaj = v.getModifierState('CapsLock'); });
window.addEventListener('keydown', (k) => { tecles.add(k.code); if (k.repeat || !engegat) return; if (k.code === 'KeyE' && !(!veus.comentant_ && veus.avanca())) { if (!toca()) veus.avanca(); } if (k.code === 'Enter') veus.avanca(); const n = /^(?:Digit|Numpad)([1-9])$/.exec(k.code); if (n) veus.numero(Number(n[1])); if (k.code === 'KeyQ' && e.fase !== 'fi' && (!e.ocupada || demana)) mostraPista(X.pistes[pista()], 7); if (k.code === 'KeyR' && e.fase === 'fi') location.reload(); if (k.code === 'Space') k.preventDefault(); });
window.addEventListener('keyup', (k) => tecles.delete(k.code)); addEventListener('blur', () => tecles.clear());
renderer.domElement.addEventListener('mousedown', () => { if (!engegat) return; if (document.pointerLockElement) veus.avanca(); else void renderer.domElement.requestPointerLock()?.catch?.(() => {}); });
window.addEventListener('mousemove', (m) => { if (document.pointerLockElement !== renderer.domElement) return; yaw -= m.movementX * 0.0023 * opcions.ratoli; pitch = clamp(pitch - m.movementY * 0.0021 * opcions.ratoli, -0.9, 0.7); });
addEventListener('resize', () => { camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); renderer.setSize(innerWidth, innerHeight); });
const css = document.createElement('style'); css.textContent = `#baAjuda { left: 22px; top: 18px; font: 15px/1.75 system-ui; background: rgba(11,13,16,.62); padding: 10px 16px; border-radius: 8px; white-space: pre-line; } #ajuda { display: none; } html.pla #baAjuda, html.pla:not(.demana) #pista, html.pla #clicaRatoli { opacity: 0 !important; }`; document.head.append(css);
const hAjuda = document.createElement('div'); hAjuda.id = 'baAjuda'; hAjuda.className = 'hud'; hAjuda.innerHTML = X.ajuda; document.body.append(hAjuda);
const RF = RAPIER.QueryFilterFlags.EXCLUDE_KINEMATIC, cap = V(), pivot = V(), rellotge = new THREE.Timer(); let dist = 3, frame = 0, alt = 1.5;
const lliure = (o: THREE.Vector3, d: THREE.Vector3, l: number) => { const h = mon.castRay(new RAPIER.Ray(o, d), l + 0.25, true, RF); return h ? Math.max(0.1, h.timeOfImpact - 0.25) : l; };
function mouCamera(dt: number): void {
  alt = damp(alt, bruna.ajupida ? 1.32 : 1.5, 7, dt); cap.set(-Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch)); const dreta = V(-cap.z, 0, cap.x).normalize(), p0 = bruna.pos.clone().setY(bruna.pos.y + alt);
  pivot.lerp(p0.addScaledVector(dreta, lliure(p0, dreta, 0.42)), frame < 3 ? 1 : 1 - Math.exp(-dt * 16)); const enrere = cap.clone().negate(), d = lliure(pivot, enrere, 3.1); dist = d < dist ? damp(dist, d, 24, dt) : damp(dist, d, 3, dt); dist = Math.min(dist, d + 0.1);
  camera.position.copy(pivot).addScaledVector(enrere, dist); camera.position.y = Math.max(0.25, camera.position.y); camera.lookAt(pivot.clone().add(cap)); bruna.grup.visible = dist > 0.7;
  if (prova.cam) { camera.position.copy(prova.cam[0]); camera.lookAt(prova.cam[1]); bruna.grup.visible = true; } else if (pla.pas(dt, camera)) bruna.grup.visible = true;
}
function pas(dt: number): void {
  if (e.fase !== 'fi') e.t += dt; const t = (...c: string[]) => (c.some((x) => tecles.has(x)) ? 1 : 0), quiet = e.ocupada || e.negre;
  let n: Entrada = { z: t('KeyW', 'ArrowUp') - t('KeyS', 'ArrowDown'), x: t('KeyD', 'ArrowRight') - t('KeyA', 'ArrowLeft'), esprint: false, camina: bloqMaj === !!t('ShiftLeft', 'ShiftRight') }, y = yaw; bruna.ajupida = !quiet && (!!t('KeyC') || prova.ajup) && bruna.estat === 'terra'; if (bruna.ajupida) fet.add('ajup');
  if (quiet || bruna.ajupida) n = { x: 0, z: 0, esprint: false, camina: true }; else if (prova.va) { const d = prova.va.clone().sub(bruna.pos).setY(0); if (d.length() > 0.2) { y = Math.atan2(-d.x, -d.z); n = { x: 0, z: 1, esprint: false, camina: !prova.corre }; } }
  bruna.quietaFixa = e.ocupada; bruna.pas(dt, n, y); mon.timestep = Math.max(dt, 1e-3); mon.step(); pasGent(dt);
  // (1792) la megafonia que busca la 41 ja és al barri
  if (e.fase === 'segueix' && e.t > 50 && !quiet && !ronda.on && !creua.on && dona.estat === 'camina' && veus.totCallat) un('mg4', () => { so.to(520, 520, 0.3, 0.05); despres(() => so.to(390, 390, 0.45, 0.05), 320); C('ba-mg4', 'ba-mg4-v'); });
  if (e.fase === 'pati' && aPla(bruna.pos, CENTRE) < 2.6 && !e.ocupada) void alPati();
}
function pinta(dt: number): void {
  const p = bruna.pos; for (const o of [figura, guarda, doble]) o.pinta(dt); carrers.pas(p); mouCamera(dt); aEllaV.copy(figura.g.position).setY(1.3); accio = accions.filter(potTocar).sort((x, w) => aPla(x.on, p) - aPla(w.on, p))[0] ?? null;
  const trasto = TRASTOS.some((k) => Math.hypot(k.x - p.x, k.z - p.z) < 1.9), diuC = trasto && !fet.has('ajup') && !e.ocupada && e.fase === 'segueix'; el('accio').classList.toggle('hi', (!!accio || diuC) && !e.negre && (veus.totCallat || diuC)); if (accio) el('accio').innerHTML = `<kbd>E</kbd> ${T.accions[accio.nom]}`; else if (diuC) el('accio').innerHTML = `<kbd>C</kbd> ${X.ajup}`;
  mostraAjuda -= dt; hAjuda.classList.toggle('hi', mostraAjuda > 0 && tempsJoc() >= pistaFins);      /* (2052) la pista surt al mateix lloc */ el('pista').classList.toggle('hi', tempsJoc() < pistaFins); document.documentElement.classList.toggle('demana', !!demana); el('foscor').classList.toggle('negre', e.negre); el('foscor').classList.toggle('fora', !e.negre);
  if (frame % 15 === 0) {      // (1914) seguir-la; amb la ronda a prop, el pols; al pati, calma
    const d = ronda.on && e.fase === 'segueix' ? clamp(1.15 - aPla(guarda.g.position, p) / 22, 0, 1) : 0; musica.posa(e.fase === 'segueix' ? 'seguir' : 'dins'); if (d > 0) musica.tensio(0.12 + 0.24 * d, ronda.vista > 0 ? 0.45 : 0.3 * d, 1 - 0.4 * d, 0.6); else musica.tensio(0, 0);
  }
  musica.actualitza(false);
  so.ambient(dt, { vent: 0.22, dins: e.negre, bomba: 0, radio: 0.08, aigua: 0, motor: 0 }); so.camina(bruna, 'cami'); so.sala(e.negre ? 'cap' : 'passadis'); qualitat.pinta(e.negre || frame < 60);
}
/** Per a les proves: començar en un punt del camí. */
function salta(tros: string): void {
  const k = { got: [11, 11, 12], ronda: [15, 14, 9], doble: [17, 18, 6.5], fosc: [21, 23, 2.6], pati: [23, 23, 11.6] }[tros]; if (!k) return; const [i, c, f] = k; dona.i = i; dona.pos.copy(CAMI[i - 1].p); figura.g.position.copy(dona.pos); bruna.teletransporta(cel(c, f, 0.05)); }
(window as any).__barri = { accions, donaTargeta, careta: () => careta, caretes, e, dona, bruna, veus, ronda, creua, figura, guarda, doble, prova, pla, toca, fet, mans, camera, scene, renderer, mon, cel, TRASTOS, RONDA, CEL, buit, veuCap, mira: (y: number, p = -0.08) => { yaw = y; pitch = p; }, info: () => ({ fase: e.fase, t: +e.t.toFixed(1), vet: bruna.pos.toArray().map((x) => +(x / CEL).toFixed(2)), ella: dona.pos.toArray().map((x) => +(x / CEL).toFixed(2)), estat: dona.estat, i: dona.i, vegades: dona.vegades, girs: dona.girs, agafada: e.agafada, perduda: e.perduda, d: +aPla(dona.pos, bruna.pos).toFixed(1), triant: veus.triant, ocupada: e.ocupada }) };

salta(Q.get('tros') ?? '');
if (PARTIDA?.on) {
  const { dona: foto, ...resta } = PARTIDA.e as Partial<typeof e> & { dona?: FotoDona }; Object.assign(e, resta, { ocupada: false, negre: false }); if (foto) dona.posaFoto(foto);
  bruna.teletransporta(V(...PARTIDA.on.pos)); bruna.rumb = PARTIDA.on.rumb; yaw = Math.atan2(-Math.sin(bruna.rumb), -Math.cos(bruna.rumb)); if (fet.has('got')) got.visible = true; if (e.fase !== 'segueix') figura.g.visible = false;
  for (let k = 1; k < dona.i && k + 1 < dona.cami.length; k++) { const [a, b, c] = [dona.cami[k - 1].p, dona.cami[k].p, dona.cami[k + 1].p], u = b.clone().sub(a).normalize(), v = c.clone().sub(b).normalize(); if (Math.abs(u.dot(v)) < 0.5) ma(b, v); }      // les mans de guix que ja hi havia
}
figura.g.position.copy(dona.pos); bruna.pas(0.02, { x: 0, z: 0, esprint: false, camina: true }, 0); careta = peces.mascareta(bruna, scene, 0.073 * bruna.mida, -0.034 * bruna.mida, bruna.mida); { const v = guarda.g.visible; guarda.g.visible = true; guarda.pinta(0.02); guarda.g.visible = v; } for (const o of [figura, doble]) { const v = o.g.visible; o.g.visible = true; o.pinta(0.02); caretes.push(peces.mascareta(o, scene, 0.085, 0.008, 1.12));      // (1850) que li tapi el nas
   o.g.visible = v; } mouCamera(1); await escalfa(renderer, scene, () => quadreGrafic.prepara(), () => quadreGrafic.pinta());
if (DESA || PART && document.documentElement.dataset.part) await entraFora(renderer.domElement, engega);
else { el('estat').textContent = X.clica; await new Promise<void>((r) => addEventListener('pointerdown', () => { engega(); void renderer.domElement.requestPointerLock()?.catch?.(() => {}); r(); }, { once: true })); }
if (e.t > 0) mostraAjuda = 0;
el('portada').remove(); el('foscor').style.transition = 'opacity .8s'; engegat = true; if (!Q.has('tros') && !(e.t > 0)) void veus.diu('ba-i1', 'ba-i2', 'ba-i3');
await renderer.setAnimationLoop(() => { rellotge.update(); const dt = Math.min(rellotge.getDelta(), 0.05); if (++frame === 120) confia(); pas(dt); pinta(dt); if (DESA && e.t - desatT > 2) { desatT = e.t; desaAra(); } });
