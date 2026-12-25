/**
 * La part 5, l'epíleg «Setze» (_esbossos/lluna-grisa/guio-hangar.md): una escena, sense res a fer, a la Cantimplora de la part 2 (cisterna/sales.ts, amb
 * l'acabat de models/cisterna.py). Totes dues entren per la mànega; la Kessel fa l'última broma; la Vet torna a posar el rodet; el Moll 7; la banderola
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
import { esperaTitol, partSeguent } from '../part';
import { acabatPeces, feSales } from '../cisterna/sales';
import { Banderola } from '../hangar/banderola';
import { carregaPeces } from '../peces';
import { decidit, desaTemps, ombraVista } from '../desa';
import type { Linia } from '../veus';
import { despres, tempsJoc } from '../temps';
import { escalfa } from '../escalfa';

const Q = new URLSearchParams(location.search), el = (id: string) => document.getElementById(id)!, V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const espera = (s: number) => new Promise<void>((r) => despres(r, s * 1000));

const { renderer, confia } = await creaRenderer(T.ui.grafica);
await RAPIER.init();
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(55, innerWidth / innerHeight, 0.1, 400); scene.background = new THREE.Color('#0b0d10');
const mon = new RAPIER.World({ x: 0, y: -9.81, z: 0 }), caixes = new Caixes(scene, mon), s = feSales(scene, caixes), veus = new Veus(), so = new So(), musica = new Musica();
/** La música: «dins» fins a la pausa del final, i llavors «vall», amb el tema de seguida. Si encara no sonava (cal una tecla o un clic), entra amb la primera. */
let ambientM: 'dins' | 'vall' = 'dins', temaAra = false;
const posaMusica = () => { musica.posa(ambientM); if (temaAra) (musica as unknown as { proper: number }).proper = 0; };      // (el tema, ara: si no, entra al cap de 25–45 s)
const engega = () => { so.engega(); if (!Q.has('sensemusica')) { musica.engega(); posaMusica(); } };
window.addEventListener('keydown', (v) => { engega(); if (v.code === 'KeyE' || v.code === 'Enter' || v.code === 'Space') veus.avanca(); if (v.code === 'KeyG') art.canvia(); });
renderer.domElement.addEventListener('mousedown', () => { engega(); veus.avanca(); });
window.addEventListener('resize', () => { camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); renderer.setSize(innerWidth, innerHeight); });

const ambient = new THREE.HemisphereLight(0xdfe4ea, 0x5a5148, 0.85), focus = new THREE.SpotLight(0xffe6c4, 52, 16, 1.05, 0.85, 1.6), omple = new THREE.PointLight(0xc9dcf0, 12, 18, 1.5);
focus.castShadow = true; focus.shadow.mapSize.set(1024, 1024); focus.shadow.bias = -0.0006; focus.shadow.normalBias = 0.02; scene.add(ambient, focus, focus.target, omple);
const art = new AcabatSales(scene, caixes, 'cisterna', ['cantimplora', 'manega', 'nimbus'], { nimbus: new THREE.Color(0.92, 0.95, 1) }); if (!Q.has('gris')) { await art.inicia(renderer); await acabatPeces(art, s); }

// ---- Les dues: la Vet, i l'Iri, ja sense el casc ----
const atm = { solDir: uniform(V(0.2, 0.9, 0.4).normalize()), solColor: uniform(new THREE.Color(1, 0.9, 0.75)), horitzo: uniform(new THREE.Color('#8d98a0')), zenit: uniform(new THREE.Color('#3c4248')) } as never;
const vet = new Bruna(mon, 'vet'), iri = new Bruna(mon, 'iri-real');
await vet.inicia(scene, V(66, 0.05, 2.75)); await iri.inicia(scene, V(67.4, 0.05, 3.25)); vet.aDins = iri.aDins = true; vet.rumb = iri.rumb = Math.PI / 2;
await new VetReal().inicia(vet, atm, renderer); await new IriReal().inicia(iri, atm, renderer);
// la banderola de la plaça (la de la corda i de la reixa): a la mà de l'Iri, molla, fins que la penja de punta a punta de la finestra de la cabina
const banderolaR = new Banderola(9), banderola = banderolaR.mesh; scene.add(banderola); banderolaR.aire.value = 0.2;
/** On és la banderola: a la mà (null), estirada d'un cantó de la finestra a la mà, o penjada. */
let banderolaDe: THREE.Vector3 | null = null, banderolaA: THREE.Vector3 | null = null;
const FIN_E = V(-39.4, 2.5, 0.08), FIN_D = V(-36.4, 2.5, 0.08);
// la Gris per la finestra: amb relleu (cràters, mars i la vora fosca), en lloc del semicercle llis de cisterna/sales.ts
{ const m = s.finestra.material as THREE.MeshBasicNodeMaterial; m.map = pintaLluna(); m.needsUpdate = true; }
// la llum de la lluna, per la finestra: només al final, a les cares
const lluna = new THREE.SpotLight(0xcfdcff, 0, 9, 0.95, 1, 1.4); lluna.position.set(-37.9, 2.15, 0.2); lluna.target.position.set(-37.9, 1.35, 1.8); scene.add(lluna, lluna.target);
// el rodet: tret a la part 2 (cisterna/main.ts); la Vet l'hi torna a posar
/** La peça de la bomba que la Vet va treure a la part 2 (desa.ts): el rodet, o el filtre. */
const PECA = (decidit('bomba-filtre') || Q.getAll('decisio').includes('bomba-filtre')) && !decidit('bomba-rodet') ? 'filtre' : 'rodet';
s.peces[PECA].visible = false;
/** El que la Vet es va endur de la pila dels filtres (Cabal per fora, part 4). */
const COSA = (['cullera', 'sabata', 'pissarra'] as const).find((c) => decidit(`cosa-${c}`) || Q.getAll('decisio').includes(`cosa-${c}`));

const cosa = COSA && !Q.has('gris') ? (await carregaPeces('coses', 'coses', [COSA]))[COSA] : null;
if (cosa) {
  cosa.position.set(-39.7, 0.8865, 0.85); cosa.rotation.set(0, 0.35, 0); (cosa.material as THREE.MeshStandardNodeMaterial).color.setScalar(0.6); scene.add(cosa);
  // l'ombra de contacte: la taula és cuita i no en rep
  const cv = document.createElement('canvas'); cv.width = cv.height = 64; const g = cv.getContext('2d')!, d = g.createRadialGradient(32, 32, 4, 32, 32, 32); d.addColorStop(0, 'rgba(0,0,0,.85)'); d.addColorStop(0.55, 'rgba(0,0,0,.6)'); d.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = d; g.fillRect(0, 0, 64, 64);
  const mida = new THREE.Box3().setFromBufferAttribute(cosa.geometry.attributes.position as THREE.BufferAttribute).getSize(V(0, 0, 0)), o = new THREE.Mesh(new THREE.PlaneGeometry(mida.x * 1.1 + 0.09, mida.z * 1.1 + 0.09).rotateX(-Math.PI / 2), new THREE.MeshBasicNodeMaterial({ map: new THREE.CanvasTexture(cv), transparent: true, depthWrite: false }));
  o.position.set(-39.7, 0.8868, 0.85); o.rotation.y = 0.35; scene.add(o);
}

// ---- La càmera: un pla quiet que es mou a poc a poc cap a un altre ----
let pla = { pos: V(44, 1.6, 3), mira: V(62, 0.95, 3) }, negre = true, snap = true; const cap = new THREE.Vector3();
const posa = (pos: THREE.Vector3, mira: THREE.Vector3) => { pla = { pos, mira }; snap = true; };
/** Sense tall: la càmera hi va a poc a poc. */
const mouCamera = (pos: THREE.Vector3, mira: THREE.Vector3) => { pla = { pos, mira }; };
const fov = (f: number) => { camera.fov = f; camera.updateProjectionMatrix(); };
/** Camina (amb el pas de Bruna) fins a `a`; la promesa s'acaba en arribar. */
const caminant = new Map<Bruna, THREE.Vector3>();
const camina = async (b: Bruna, a: THREE.Vector3) => { caminant.set(b, a); while (caminant.has(b)) await espera(0.1); };
const gira = (b: Bruna, cap_: THREE.Vector3) => { b.rumb = Math.atan2(cap_.x - b.pos.x, cap_.z - b.pos.z); };

/** Les decisions de tot el joc (desa.ts), per ordre de pes: la Llavor, el que va sortir de la pila, la llibreta, la llançadora que va baixar, l'ombra dels nivells, Aqua i l'escola. Tres com a molt. */
function recull(): Linia[][] {
  const r: Linia[][] = [], d = (x: Parameters<typeof decidit>[0]) => decidit(x) || Q.getAll('decisio').includes(x);
  r.push([d('coixa') ? 'ep-d-coixa' : 'ep-d-bona']);
  if (COSA) r.push(['ep-d-cosa', 'ep-d-cosa2']);      // (2026-12-24) el que la Vet va agafar de la pila de Cabal
  if (d('llibreta')) r.push(['ep-d-llibreta', 'ep-d-llibreta2']);
  if (d('desvia')) r.push(['ep-d-desvia', 'ep-d-desvia2']);      // (1620) la llançadora que va baixar
  if (ombraVista() || Q.has('ombra')) r.push(['ep-d-ombra']);
  if (d('pintor-si')) r.push(['ep-d-pintor-si']); else if (d('pintor-no')) r.push(['ep-d-pintor-no']);      // (2026-12-24) el que pinta la closca de Nimbus
  if (d('aqua-aturada')) r.push(['ep-d-aqua']);
  if (d('horts')) r.push(['ep-d-horts']); else if (d('carrer')) r.push(['ep-d-carrer']);
  return r.slice(0, 3);
}

/** A la cabina, a la ràdio: el pla general, i la cara d'una, vista des de la taula. */
const taula = () => { posa(V(-38.6, 2.2, 5.6), V(-40.6, 1.25, 1.2)); fov(55); omple.intensity = 12; s.llumRadio.intensity = 3; };
const cara = (b: Bruna) => { const x = b === vet ? 0.55 : -0.6; posa(V(b.pos.x + x, 1.56, b.pos.z - 1.2), V(b.pos.x - x * 0.25, 1.45, b.pos.z)); fov(42); omple.intensity = 2.5; s.llumRadio.intensity = 0.5; };      // (la llumeta verda, tan a prop, li tenyia la cara)

async function escena(): Promise<void> {
  const t0 = tempsJoc(); await espera(0.8);
  // 1 · La mànega: per entre les dues pells, per on la Vet va marxar, ara n'entren dues
  negre = false; void camina(vet, V(52, 0.05, 2.75)); const vaIri = camina(iri, V(53.4, 0.05, 3.25));
  await espera(2.5); await veus.diu('ep-g1'); await vaIri; await espera(0.8);
  // 2 · La Kessel, l'última broma (a negre)
  negre = true; await espera(1.0); await veus.diu('ep-k1'); await espera(0.6);
  // 3 · La bomba: el rodet, al seu lloc
  vet.teletransporta(V(-5.3, 0.05, 2.0)); vet.rumb = Math.PI; iri.teletransporta(V(-3.2, 0.05, 3.3)); gira(iri, V(-5.3, 1, 1.4));
  posa(V(-3.4, 2.3, 5.7), V(-5.4, 1.1, 1.1)); await espera(0.3); negre = false; await espera(0.8);
  vet.allarga(s.PECES_BOMBA[PECA]); await espera(0.6); s.peces[PECA].visible = true; so.cop(240, 0.3, 0.4); await espera(0.7);
  await veus.diu('ep-r1'); await espera(0.8);
  // 4 · El Moll 7, a la ràdio de la cabina
  negre = true; await espera(0.9);
  vet.teletransporta(V(-41.2, 0.05, 2.15)); vet.rumb = Math.PI; iri.teletransporta(V(-39.2, 0.05, 2.6)); gira(iri, V(-41.2, 1.4, 1.0));
  s.llumRadio.intensity = 3; posa(V(-38.6, 2.2, 5.6), V(-40.6, 1.25, 1.2)); await espera(0.3); negre = false; await espera(0.8);
  // (1658) amb les cares: el pla general quan parla la ràdio, i des de la taula quan parla una de les dues
  await veus.diu('ep-m1'); cara(vet); await veus.diu('ep-m2'); cara(iri); await veus.diu('ep-m3'); await espera(0.6); cara(vet); await veus.diu('ep-m4'); await espera(1.4); taula();
  // (gir del 2026-12-23) la bomba de la part 2, que la Confraria ha pagat d'una manera o d'una altra
  { const d = (x: Parameters<typeof decidit>[0]) => decidit(x) || Q.getAll('decisio').includes(x); if (d('bomba-filtre')) await veus.diu('ep-d-filtre'); else if (d('bomba-rodet')) await veus.diu('ep-d-rodet'); await espera(0.5); }
  // (gir del 2026-12-23) el que s'ha decidit pel camí: tres coses com a molt, les que pesen més
  for (const l of recull()) {
    if (cosa && l[0] === 'ep-d-cosa') { posa(V(-39.42, 1.2, 1.42), V(-39.72, 0.92, 0.84)); omple.intensity = 0.7; }      // (de prop: la cosa de la pila, damunt de la taula; el llum que va amb la càmera, tan a prop, la rentava)
    if (cosa && l[0] === 'ep-d-cosa') await veus.diu(...l);
    else for (const id of l) { const qui = T.linies[id][0]; if (qui === 'iri') cara(iri); else if (qui === 'vet') cara(vet); else taula(); await veus.diu(id); }
    await espera(0.5);
  }
  // 5 · Les dues meitats: l'Iri penja la banderola de punta a punta de la finestra (per la finestra, la Gris i el raig de la Draga)
  taula(); mouCamera(V(-37.9, 1.6, 5.0), V(-37.9, 1.85, 0.3));
  void camina(vet, V(-38.0, 0.05, 2.0)); await camina(iri, V(-39.1, 0.05, 0.7)); iri.rumb = Math.PI;
  iri.allarga(FIN_E); await espera(0.45); banderolaDe = FIN_E.clone(); so.cop(500, 0.12, 0.15); await espera(0.6);
  gira(vet, V(-37.9, 1.8, 0)); await camina(iri, V(-36.7, 0.05, 0.7)); iri.rumb = Math.PI;
  iri.allarga(FIN_D); await espera(0.45); banderolaA = FIN_D.clone(); so.cop(560, 0.12, 0.15); await espera(1.2);
  // 6 · Les cares: es giren l'una cap a l'altra, i la llum de la lluna (el pla, des de la finestra)
  void camina(vet, V(-38.3, 0.05, 1.6)); await camina(iri, V(-37.5, 0.05, 1.6));
  vet.rumb = Math.PI; iri.rumb = Math.PI; await espera(1.2);
  lluna.intensity = 26; iri.rumb = Math.atan2(-0.88, -0.47); posa(V(-37.9, 1.6, 0.3), V(-37.9, 1.48, 1.6)); fov(50); await espera(0.6);
  await veus.diu('ep-f1'); vet.rumb = Math.atan2(0.88, -0.47); await espera(0.5);
  await veus.diu('ep-f2'); await espera(0.4);
  vet.allarga(iri.pos.clone().add(V(-0.13, 1.38, 0.02))); await espera(1.6); vet.rumb = Math.atan2(0.88, -0.47); await espera(1.2);
  // 7 · La pausa: totes dues tornen a mirar per la finestra, la càmera recula a poc a poc i entra la música (sense ningú que parli)
  posa(V(-37.9, 1.55, 3.0), V(-37.9, 1.75, 0.3)); fov(55); vet.rumb = iri.rumb = Math.PI; lluna.intensity = 14;
  mouCamera(V(-37.9, 1.62, 5.4), V(-37.9, 1.8, 0.3));
  ambientM = 'vall'; temaAra = true; posaMusica(); musica.posaVolum(1.25);
  await espera(8);
  // 8 · A la vall, sense targeta ni clic: el pla de la teulada, i els crèdits per sobre (volta.ts; 1572)
  negre = true; await espera(1.4); if (!Q.has('inici')) desaTemps('epileg', { epileg: (tempsJoc() - t0) / 1000 });      // (1621) a la taula del final
  partSeguent('surt'); location.assign(location.pathname + '?inici=negada-vol&tros=epileg');
}

/** La Gris, per la finestra: el cel d'estrelles, la lluna amb mars, cràters (la llum ve de dalt a l'esquerra) i la vora fosca, i el raig de la Draga. */
function pintaLluna(): THREE.CanvasTexture {
  const W = 2048, H = 1024, c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d')!;
  let llavor = 7; const rnd = () => { llavor = (llavor * 16807) % 2147483647; return (llavor - 1) / 2147483646; };
  g.fillStyle = '#04060a'; g.fillRect(0, 0, W, H);
  for (let i = 0; i < 520; i++) { const m = rnd() < 0.08 ? 2.6 : 1.2 + rnd(); g.fillStyle = `rgba(${220 + rnd() * 35},${225 + rnd() * 30},255,${0.25 + rnd() * 0.7})`; g.fillRect(rnd() * W, rnd() * H, m, m); }
  const cx = 1100, cy = 1250, R = 860;
  g.save(); g.beginPath(); g.arc(cx, cy, R, 0, Math.PI * 2); g.clip();
  const base = g.createRadialGradient(cx - R * 0.4, cy - R * 0.6, R * 0.05, cx, cy, R * 1.02); base.addColorStop(0, '#c4c3bc'); base.addColorStop(0.55, '#9b9a94'); base.addColorStop(1, '#55565a'); g.fillStyle = base; g.fillRect(cx - R, cy - R, 2 * R, 2 * R);
  // els mars: taques fosques fetes de moltes rodones molt fluixes
  for (let m = 0; m < 9; m++) { const mx = cx + (rnd() - 0.5) * R * 1.5, my = cy - R * (0.35 + rnd() * 0.55), mr = 60 + rnd() * 170; for (let i = 0; i < 40; i++) { g.fillStyle = 'rgba(70,72,76,0.06)'; g.beginPath(); g.arc(mx + (rnd() - 0.5) * mr * 1.6, my + (rnd() - 0.5) * mr * 0.9, mr * (0.25 + rnd() * 0.5), 0, Math.PI * 2); g.fill(); } }
  // els cràters: aplanats cap a la vora; la paret de cara a la llum, fosca, i la de l'altra banda, clara
  for (let i = 0; i < 340; i++) {
    const a = rnd() * Math.PI * 2, d = Math.sqrt(rnd()) * R * 0.97, x = cx + Math.cos(a) * d, y = cy + Math.sin(a) * d; if (y > H + 40) continue;
    const rc = 3 + Math.pow(rnd(), 3) * 70, aplana = Math.max(0.18, Math.sqrt(1 - (d / R) ** 2)), el = (dx: number, dy: number, k: number, col: string) => {
      g.save(); g.translate(x + dx, y + dy); g.rotate(a); g.scale(aplana, 1); g.fillStyle = col; g.beginPath(); g.arc(0, 0, rc * k, 0, Math.PI * 2); g.fill(); g.restore();
    };
    el(-rc * 0.12, -rc * 0.12, 1.12, 'rgba(225,224,218,0.22)'); el(0, 0, 1, 'rgba(58,58,60,0.32)'); el(rc * 0.16, rc * 0.16, 0.8, 'rgba(178,177,171,0.30)');
  }
  // el gra
  { const x0 = cx - R, y0 = Math.max(0, cy - R), w = 2 * R, h = H - y0, d = g.getImageData(x0, y0, w, h), p = d.data; for (let i = 0; i < p.length; i += 4) { const n = (rnd() - 0.5) * 18; p[i] += n; p[i + 1] += n; p[i + 2] += n; } g.putImageData(d, x0, y0); }
  const vora = g.createRadialGradient(cx, cy, R * 0.72, cx, cy, R); vora.addColorStop(0, 'rgba(0,0,0,0)'); vora.addColorStop(1, 'rgba(5,6,9,0.6)'); g.fillStyle = vora; g.fillRect(cx - R, cy - R, 2 * R, 2 * R);
  g.restore();
  // el raig de la Draga: baixa del cel fins a la lluna, amb una lluïssor al voltant i on toca
  const rx = 1230, toca = cy - Math.sqrt(R * R - (rx - cx) ** 2);
  g.globalCompositeOperation = 'lighter';
  for (const [w, a] of [[110, 0.07], [40, 0.16], [12, 0.75]] as const) { const l = g.createLinearGradient(0, 0, 0, toca); l.addColorStop(0, `rgba(210,235,255,${a * 0.5})`); l.addColorStop(1, `rgba(210,235,255,${a})`); g.fillStyle = l; g.fillRect(rx - w / 2, 0, w, toca); }
  const brill = g.createRadialGradient(rx, toca, 0, rx, toca, 160); brill.addColorStop(0, 'rgba(220,240,255,0.55)'); brill.addColorStop(1, 'rgba(220,240,255,0)'); g.fillStyle = brill; g.fillRect(rx - 160, toca - 160, 320, 320);
  g.globalCompositeOperation = 'source-over';
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}

(window as any).__epileg = { vet, iri, veus, camera, scene, s, banderolaR, lluna };
await escalfa(renderer, scene, () => renderer.render(scene, camera));
await esperaTitol();      // (2026-12-24) la targeta «La Cantimplora · totes dues», una estona a la vista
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
  mon.timestep = Math.max(dt, 1e-3); mon.step();
  {
    const m = iri.os('R Hand'), ma = m ? m.getWorldPosition(new THREE.Vector3()) : iri.pos.clone().setY(1.0), r = iri.rumb, f = V(Math.sin(r), 0, Math.cos(r)), esq = V(Math.cos(r), 0, -Math.sin(r));
    if (banderolaA && banderolaDe) banderolaR.posa([banderolaDe, banderolaA], 0.06);
    else if (banderolaDe) banderolaR.posa([banderolaDe, ma], 0.12);      // estirada del cantó de la finestra fins a la mà
    else banderolaR.posa([ma, ma.clone().addScaledVector(esq, 0.18).addScaledVector(f, 0.05).setY(ma.y - 0.14), ma.clone().addScaledVector(esq, 0.05).addScaledVector(f, 0.08).setY(ma.y - 0.42)], 0.1);      // molla, a la mà
  }
  if (snap) { camera.position.copy(pla.pos); cap.copy(pla.mira); snap = false; } else { camera.position.lerp(pla.pos, 1 - Math.exp(-dt * 0.6)); cap.lerp(pla.mira, 1 - Math.exp(-dt * 0.6)); }
  camera.lookAt(cap);
  // la llum: un focus de sostre damunt de les dues, i el d'omplir a la càmera
  const m = vet.pos.clone().lerp(iri.pos, 0.5); focus.position.lerp(V(m.x + 0.8, 3.0, m.z + 0.8), 1 - Math.exp(-dt * 4)); focus.target.position.set(m.x, 0.6, m.z);
  omple.position.copy(camera.position); art.peus.value.copy(vet.pos);
  el('foscor').classList.toggle('negre', negre); el('foscor').classList.toggle('fora', !negre);
  musica.actualitza(false);
  so.ambient(dt, { vent: 0, dins: true, bomba: vet.pos.x < 0 && vet.pos.x > -10 ? 0.6 : 0, radio: vet.pos.x < -32 ? 0.4 : 0, aigua: vet.pos.x > 2 ? 0.7 : 0, motor: 0.3, passes: Math.hypot(vet.vel.x, vet.vel.z) });
  renderer.render(scene, camera);
});
