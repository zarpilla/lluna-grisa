/**
 * La part 5, l'epíleg «Setze» (_esbossos/lluna-grisa/guio-hangar.md): una escena, sense res a fer, a la Cantimplora de la part 2 (cisterna/sales.ts, amb
 * l'acabat de models/cisterna.py). Totes dues entren per la mànega; la Kessel fa l'última broma; la Vet torna a posar el rodet; el Moll 7; la banderola
 * a la cabina; els crèdits. Després, la vall (volta.ts, &tros=epileg): la barca a la teulada i el raig.
 * La carrega joc.ts amb ?inici=epileg o amb el botó del final del vol.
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
import { feSales } from '../cisterna/sales';

const Q = new URLSearchParams(location.search), el = (id: string) => document.getElementById(id)!, V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const espera = (s: number) => new Promise<void>((r) => setTimeout(r, s * 1000));

const { renderer, confia } = await creaRenderer(T.ui.grafica);
await RAPIER.init();
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(55, innerWidth / innerHeight, 0.1, 400); scene.background = new THREE.Color('#0b0d10');
const mon = new RAPIER.World({ x: 0, y: -9.81, z: 0 }), caixes = new Caixes(scene, mon), s = feSales(scene, caixes), veus = new Veus(), so = new So(), musica = new Musica();
const engega = () => { so.engega(); if (!Q.has('sensemusica')) musica.engega(); };
window.addEventListener('keydown', (v) => { engega(); if (v.code === 'KeyE' || v.code === 'Enter') veus.avanca(); if (v.code === 'KeyG') art.canvia(); });
renderer.domElement.addEventListener('mousedown', () => { engega(); veus.avanca(); });
window.addEventListener('resize', () => { camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); renderer.setSize(innerWidth, innerHeight); });

const ambient = new THREE.HemisphereLight(0xdfe4ea, 0x5a5148, 0.85), focus = new THREE.SpotLight(0xffe6c4, 52, 16, 1.05, 0.85, 1.6), omple = new THREE.PointLight(0xc9dcf0, 12, 18, 1.5);
focus.castShadow = true; focus.shadow.mapSize.set(1024, 1024); focus.shadow.bias = -0.0006; focus.shadow.normalBias = 0.02; scene.add(ambient, focus, focus.target, omple);
const art = new AcabatSales(scene, caixes, 'cisterna', ['cantimplora', 'manega', 'nimbus'], { nimbus: new THREE.Color(0.92, 0.95, 1) }); if (!Q.has('gris')) await art.inicia(renderer);

// ---- Les dues: la Vet, i l'Iri, ja sense el casc ----
const atm = { solDir: uniform(V(0.2, 0.9, 0.4).normalize()), solColor: uniform(new THREE.Color(1, 0.9, 0.75)), horitzo: uniform(new THREE.Color('#8d98a0')), zenit: uniform(new THREE.Color('#3c4248')) } as never;
const vet = new Bruna(mon, 'vet'), iri = new Bruna(mon, 'iri-real');
await vet.inicia(scene, V(66, 0.05, 2.75)); await iri.inicia(scene, V(67.4, 0.05, 3.25)); vet.aDins = iri.aDins = true; vet.rumb = iri.rumb = Math.PI / 2;
await new VetReal().inicia(vet, atm, renderer); await new IriReal().inicia(iri, atm, renderer);
// la banderola: a la mà de l'Iri fins que la penja al marc de la finestra de la cabina
const banderola = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.24), new THREE.MeshStandardNodeMaterial({ color: new THREE.Color('#a8822a'), roughness: 0.95, side: THREE.DoubleSide })); scene.add(banderola);
let banderolaMa = true;
// el rodet: tret a la part 2 (cisterna/main.ts); la Vet l'hi torna a posar
s.peces.rodet.visible = false;

// ---- La càmera: un pla quiet que es mou a poc a poc cap a un altre ----
let pla = { pos: V(44, 1.6, 3), mira: V(62, 0.95, 3) }, negre = true, snap = true; const cap = new THREE.Vector3();
const posa = (pos: THREE.Vector3, mira: THREE.Vector3) => { pla = { pos, mira }; snap = true; };
/** Camina (amb el pas de Bruna) fins a `a`; la promesa s'acaba en arribar. */
const caminant = new Map<Bruna, THREE.Vector3>();
const camina = async (b: Bruna, a: THREE.Vector3) => { caminant.set(b, a); while (caminant.has(b)) await espera(0.1); };
const gira = (b: Bruna, cap_: THREE.Vector3) => { b.rumb = Math.atan2(cap_.x - b.pos.x, cap_.z - b.pos.z); };

async function escena(): Promise<void> {
  await espera(0.8);
  // 1 · La mànega: per entre les dues pells, per on la Vet va marxar, ara n'entren dues
  negre = false; void camina(vet, V(52, 0.05, 2.75)); const vaIri = camina(iri, V(53.4, 0.05, 3.25));
  await espera(2.5); await veus.diu('ep-g1'); await vaIri; await espera(0.8);
  // 2 · La Kessel, l'última broma (a negre)
  negre = true; await espera(1.0); await veus.diu('ep-k1'); await espera(0.6);
  // 3 · La bomba: el rodet, al seu lloc
  vet.teletransporta(V(-5.3, 0.05, 2.0)); vet.rumb = Math.PI; iri.teletransporta(V(-3.2, 0.05, 3.3)); gira(iri, V(-5.3, 1, 1.4));
  posa(V(-3.4, 2.3, 5.7), V(-5.4, 1.1, 1.1)); await espera(0.3); negre = false; await espera(0.8);
  vet.allarga(s.PECES_BOMBA.rodet); await espera(0.6); s.peces.rodet.visible = true; so.cop(240, 0.3, 0.4); await espera(0.7);
  await veus.diu('ep-r1'); await espera(0.8);
  // 4 · El Moll 7, a la ràdio de la cabina
  negre = true; await espera(0.9);
  vet.teletransporta(V(-41.2, 0.05, 2.15)); vet.rumb = Math.PI; iri.teletransporta(V(-39.2, 0.05, 2.6)); gira(iri, V(-41.2, 1.4, 1.0));
  s.llumRadio.intensity = 3; posa(V(-38.6, 2.2, 5.6), V(-40.6, 1.25, 1.2)); await espera(0.3); negre = false; await espera(0.8);
  await veus.diu('ep-m1', 'ep-m2', 'ep-m3'); await espera(0.6); await veus.diu('ep-m4'); await espera(1.0);
  // 5 · Les dues meitats: l'Iri penja la banderola; per la finestra, la Draga
  posa(V(-37.6, 1.55, 5.2), V(-37.9, 1.7, 0.2));
  void camina(vet, V(-38.6, 0.05, 1.3)); await camina(iri, V(-36.9, 0.05, 1.1)); iri.rumb = Math.PI;
  iri.allarga(V(-36.3, 1.95, 0.1)); await espera(0.7); banderolaMa = false; banderola.position.set(-36.25, 1.9, 0.08); banderola.rotation.set(0, 0, 0.12); so.cop(500, 0.15, 0.2); await espera(1.0);
  vet.rumb = Math.PI; await espera(0.6); await veus.diu('ep-f1', 'ep-f2'); await espera(3.0);
  // 6 · Els crèdits; després, la vall
  negre = true; await espera(1.5); credits();
}

function credits(): void {
  const f = el('fi'); f.innerHTML = `<div class="credits">${T.ui.credits.map((l) => (l === '' ? '<br>' : `<p>${l}</p>`)).join('')}</div><button id="aVall">${T.ui.continuaVall}</button>`; f.classList.add('hi');
  document.getElementById('aVall')?.addEventListener('click', () => location.assign(location.pathname + '?inici=negada-vol&tros=epileg'));
}

(window as any).__epileg = { vet, iri, veus, camera, scene, s };
el('portada').remove(); el('foscor').style.transition = 'opacity .8s';
musica.posa('dins');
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
  if (banderolaMa) { const m = iri.os('R Hand'); if (m) { m.getWorldPosition(banderola.position); banderola.position.y -= 0.12; banderola.rotation.set(0.3, iri.rumb + 0.6, 0.5); } }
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
