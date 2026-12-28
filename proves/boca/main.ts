/** Prova (2026-12-28): l'Iri parla movent la boca i la cara. El mateix model i el mateix motor que el joc (src/gris/boca.ts), de prop i amb controls: npm run dev i /proves/boca/index.html */
import * as THREE from 'three/webgpu';
import { uniform } from 'three/tsl';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { creaRenderer } from '../../src/motor';
import { Mirada } from '../../src/mirada';
import { IriReal } from '../../src/gris/iri-real';
import T from '../../src/gris/text/ca.json';
import { boca, durada, partitura, type Forma } from '../../src/gris/boca';

const v = (id: string) => (document.getElementById(id) as HTMLSelectElement).value, V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
type Ex = 'somriu' | 'celles_amunt' | 'celles_avall' | 'pena';
const FRASES: [keyof typeof T.linies, Partial<Record<Ex, number>>][] = [['i-olor', { celles_amunt: 0.5 }], ['i-respiro', { somriu: 0.35 }], ['i-hola', { somriu: 0.25 }], ['i-perdre', { somriu: 0.15 }], ['i-crida', { pena: 0.8 }], ['i-tall', { pena: 0.6, celles_avall: 0.3 }], ['i-llac', { somriu: 0.4, celles_amunt: 0.4 }]];

const { renderer } = await creaRenderer(), scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(50, 1, 0.05, 50); document.body.append(renderer.domElement);
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.shadowMap.enabled = true; scene.background = new THREE.Color('#8f98a0');
const dir = V(-0.55, 0.62, 0.56).normalize(), sol = new THREE.DirectionalLight('#fff1dc', 3.0); sol.position.copy(dir).multiplyScalar(4).add(V(0, 1.2, 0)); sol.target.position.set(0, 1.2, 0); sol.castShadow = true; sol.shadow.mapSize.set(2048, 2048); sol.shadow.bias = -0.0004; sol.shadow.normalBias = 0.006; Object.assign(sol.shadow.camera, { left: -0.9, right: 0.9, top: 1, bottom: -1.3, near: 0.5, far: 8 }); scene.add(sol, sol.target, new THREE.HemisphereLight('#c3ccd6', '#6d655a', 1.5));

const g = (await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync('/models/iri-real.glb')), grup = new THREE.Group(); grup.add(g.scene); scene.add(grup);
const ossos = new Map<string, THREE.Bone>(), cares: THREE.Mesh[] = [];
g.scene.traverse((o) => { if ((o as THREE.Bone).isBone) ossos.set(o.name.replace(/^Bip01_?/, '').replace(/_/g, ' ').trim(), o as THREE.Bone); const m = o as THREE.Mesh; if (!m.isMesh) return; m.castShadow = m.receiveShadow = true; m.frustumCulled = false; if (m.morphTargetDictionary) cares.push(m); });
grup.updateMatrixWorld(true); const ulls = Mirada.de(g.scene, ossos), iri = new IriReal();
await iri.inicia({ grup: g.scene } as any, { solDir: uniform(dir), solColor: uniform(new THREE.Color('#fff1dc')), horitzo: uniform(new THREE.Color('#aeb6bd')), zenit: uniform(new THREE.Color('#6d7b8c')) } as any, renderer);
const mixer = new THREE.AnimationMixer(g.scene); mixer.clipAction(g.animations.find((a) => a.name === 'dreta')!).play();
const visera: THREE.Object3D[] = []; g.scene.traverse((o) => { if (o.name.startsWith('v_visera')) visera.push(o); });

const formes: Record<Forma, number> = { oberta: 0, rodona: 0, estirada: 0, tancada: 0, dents: 0 }, ex: Record<Ex, number> = { somriu: 0, celles_amunt: 0, celles_avall: 0, pena: 0 };
const e = { t: 0, i: 0, n: partitura(T.linies[FRASES[0][0]][1]), quiet: false, /** per a les captures: un segon fix de la frase */ fix: null as number | null, /** i per mirar una forma sola */ sola: null as Record<string, number> | null };
const frase = (i: number) => { e.i = i % FRASES.length; e.t = -0.4; e.n = partitura(T.linies[FRASES[e.i][0]][1]); document.getElementById('peu')!.innerHTML = `<b>Iri</b>${T.linies[FRASES[e.i][0]][1]}`; }; frase(0);
document.getElementById('torna')!.addEventListener('click', () => { e.quiet = !e.quiet; });
const mida = () => { renderer.setSize(innerWidth, innerHeight); camera.aspect = innerWidth / innerHeight; }; addEventListener('resize', mida); mida();
const E3 = new THREE.Euler(), Q3 = new THREE.Quaternion(), P3 = V(0, 0, 0); let accent = 0; const capQ = ossos.get('Head')!.quaternion.clone();

function pas(dt: number): void {
  ossos.get('Head')!.quaternion.copy(capQ);      // (sense l'accent del fotograma d'abans, que l'animació aturada no el treu)
  if (!e.quiet) { e.t += dt; if (e.t > durada(e.n) + 1.3) frase(e.i + 1); mixer.update(dt); } if (e.fix !== null) e.t = e.fix;
  capQ.copy(ossos.get('Head')!.quaternion);
  const parla = v('mode') === 'lletres', K = Number(v('k')); boca(parla ? e.n : [], e.t, formes);
  const vol = v('ex') === 'auto' ? (parla && e.t > -0.2 && e.t < durada(e.n) + 0.6 ? FRASES[e.i][1] : {}) : { [v('ex')]: 0.6 }; for (const k in ex) ex[k as Ex] += ((vol as any)[k] ?? 0) * (1 - Math.exp(-dt * 7)) - ex[k as Ex] * (1 - Math.exp(-dt * 7));
  for (const m of cares) for (const [k, j] of Object.entries(m.morphTargetDictionary!)) m.morphTargetInfluences![j] = e.sola ? e.sola[k] ?? 0 : k in formes ? formes[k as Forma] * K : ex[k as Ex] ?? 0;
    // el cap acompanya una mica les síl·labes fortes
  accent += (formes.oberta * K * 0.05 - accent) * (1 - Math.exp(-dt * 9)); const cap = ossos.get('Head')!; cap.getWorldQuaternion(Q3); const inv = cap.parent!.getWorldQuaternion(new THREE.Quaternion()).invert(); cap.quaternion.copy(inv.multiply(new THREE.Quaternion().setFromEuler(E3.set(accent, 0, 0))).multiply(Q3)); cap.updateMatrixWorld(true);
  const casc = v('roba') === 'v'; if (iri.casc !== casc) iri.posa(casc); for (const o of visera) o.visible = false; ossos.get('Casc')?.scale.setScalar(0.001);
  const pla = v('pla'); cap.getWorldPosition(P3); camera.fov = pla === 'casc' ? 50 : pla === 'mig' ? 30 : 17; camera.updateProjectionMatrix();
  if (pla === 'casc') camera.position.set(0.7, 1.0, 2.3), camera.lookAt(0, 1.62, 0); else camera.position.set(0.42, 1.52, 1.5), camera.lookAt(P3.x, P3.y + (pla === 'cara' ? 0.055 : -0.08), P3.z);
  grup.updateMatrixWorld(true); ulls?.pas(Math.max(dt, 1e-3), 1, camera.position); document.getElementById('peu')!.style.opacity = e.t > -0.3 && e.t < durada(e.n) + 0.9 ? '1' : '0';
}
let abans = performance.now(), ma = false; renderer.setAnimationLoop(() => { if (ma) return; const ara = performance.now(); pas(Math.min((ara - abans) / 1000, 0.05)); abans = ara; renderer.render(scene, camera); });
(window as any).prova = { e, frase, formes, durada: () => durada(e.n), ossos, cares, /** per gravar: un fotograma a mà */ a: (dt: number) => { ma = true; pas(dt); renderer.render(scene, camera); } };
