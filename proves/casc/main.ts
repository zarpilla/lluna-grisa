/** Prova (2026-12-30): l'Iri es treu el casc, amb el mateix codi que el joc (src/bruna.ts, treuCasc) i sense la vall. npm run dev i /proves/casc/index.html
 *  Sense res, el gest en bucle amb la càmera de l'obertura. Amb ?full, un full de contactes: una fila per vista i una columna per moment (?t=.2,.4,1 per triar-los, ?vistes=joc,esq). */
import * as THREE from 'three/webgpu';
import { uniform } from 'three/tsl';
import RAPIER from '@dimforge/rapier3d-compat';
import { creaRenderer } from '../../src/motor';
import { Bruna } from '../../src/bruna';
import { IriReal } from '../../src/gris/iri-real';

const Q = new URLSearchParams(location.search), V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const { renderer } = await creaRenderer(), scene = new THREE.Scene(); document.body.append(renderer.domElement);
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.shadowMap.enabled = true; scene.background = new THREE.Color('#8f98a0');
const dir = V(-0.55, 0.62, 0.56).normalize(), sol = new THREE.DirectionalLight('#fff1dc', 3); sol.position.copy(dir).multiplyScalar(4).add(V(0, 1.2, 0)); sol.target.position.set(0, 1.2, 0); sol.castShadow = true; sol.shadow.mapSize.set(2048, 2048); sol.shadow.bias = -0.0004; sol.shadow.normalBias = 0.006;
Object.assign(sol.shadow.camera, { left: -0.9, right: 0.9, top: 1.1, bottom: -1.3, near: 0.5, far: 8 }); scene.add(sol, sol.target, new THREE.HemisphereLight('#c3ccd6', '#6d655a', 1.5));

await RAPIER.init(); const mon = new RAPIER.World({ x: 0, y: 0, z: 0 }); mon.createCollider(RAPIER.ColliderDesc.cuboid(5, 0.1, 5).setTranslation(0, -0.1, 0)); mon.step();
const iri = new Bruna(mon, 'iri-real'); await iri.inicia(scene, V(3, 0.02, 0)); iri.aDins = true; iri.quietaFixa = true;
const r = new IriReal(); r.casc = true; await r.inicia(iri, { solDir: uniform(dir), solColor: uniform(new THREE.Color('#fff1dc')), horitzo: uniform(new THREE.Color('#aeb6bd')), zenit: uniform(new THREE.Color('#6d7b8c')) } as any, renderer);
const RES = { x: 0, z: 0, esprint: false, camina: false }, pas = (dt: number) => { iri.pas(dt, RES, 0); mon.step(); };
pas(1 / 60); iri.teletransporta(V(0, 0.02, 0));      // (la trena es posa a lloc quan salta més de 0,6 m: si comença a l'origen, no hi salta mai)

const VISTES: Record<string, [THREE.Vector3, THREE.Vector3, number]> = { joc: [V(-0.7, 1.0, 2.3), V(0, 1.45, 0), 34], esq: [V(2.2, 1.5, 0.5), V(0, 1.45, 0.15), 34], dreta: [V(-2.2, 1.5, 0.5), V(0, 1.45, 0.15), 34], dalt: [V(0.3, 3.4, 0.9), V(0, 1.3, 0.2), 28], prop: [V(-0.55, 1.55, 1.75), V(0, 1.32, 0.2), 32], prop2: [V(1.3, 1.25, 1.1), V(0, 1.32, 0.2), 32] };
const camera = new THREE.PerspectiveCamera(50, 1, 0.05, 50), mira = (n: string, asp: number) => { const [p, a, f] = VISTES[n]; camera.position.copy(p); camera.lookAt(a); camera.fov = f; camera.aspect = asp; camera.updateProjectionMatrix(); };
renderer.setSize(innerWidth, innerHeight);
if (Q.has('full')) {
  const ts = (Q.get('t') ?? '.12,.24,.36,.48,.6,.72,.84,1').split(',').map(Number), vs = (Q.get('vistes') ?? 'joc,esq').split(','), w = innerWidth / ts.length, h = innerHeight / vs.length; renderer.autoClear = false; renderer.setScissorTest(true);
  const fes = () => { ts.forEach((t, i) => { (renderer as any)._nodes.nodeFrame.update(); iri.casc = t; for (let k = 0; k < 3; k++) pas(1 / 60); vs.forEach((n, j) => { mira(n, w / h); renderer.setViewport(i * w, j * h, w, h); renderer.setScissor(i * w, j * h, w, h); renderer.clear(); renderer.render(scene, camera); }); }); };
  for (let k = 0; k < 60; k++) pas(1 / 60); renderer.setAnimationLoop(fes);
} else { let t = -0.3, abans = performance.now(); renderer.setAnimationLoop(() => { const ara = performance.now(), dt = Math.min((ara - abans) / 1000, 0.05); abans = ara; t += dt / 3.4; if (t > 1.6) t = -0.3; iri.casc = t < 0 ? 0 : Math.min(1, t); pas(dt); mira(Q.get('vista') ?? 'joc', innerWidth / innerHeight); renderer.render(scene, camera); }); }
(window as any).prova = { iri, scene, THREE, camera, renderer, pas };
