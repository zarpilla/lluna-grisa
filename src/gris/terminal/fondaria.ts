/**
 * La fondària dels comptadors de Cabal (1672), amb la guia dels jocs amb Benne (jocs-benne/docs/guia-art-profunditat.md): coses al mig de la sala, separades
 * de la paret i girades, que es poden voltar; la línia de la paret amb el terra trencada, i la llum per zones. Els models són els de fora de Cabal i els de Nimbus,
 * amb la llum en temps real. Provats i trets: un tub i uns cables arran de sostre (la càmera llisca, i creuaven els rellotges) i un baixant a la vora del lavabo.
 */
import * as THREE from 'three/webgpu';
import RAPIER from '@dimforge/rapier3d-compat';
import { exp, float, max, mix, positionWorld, step } from 'three/tsl';
import { encesos } from './llanterna';
import { carregaPeces } from '../peces';
import { caixaEines, carroRecanvis } from '../cisterna/mobles';

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
/** Els llums del sostre dels comptadors (models/terminal.py, llums). */
const LLUMS = [44, 50, 56], LLUM_Z = 3.1;

/** Quanta llum arriba a cada punt dels comptadors: un bassal sota cada llum i penombra entremig. Fora d'aquesta sala, 1. */
export const bassals = () => {
  const p = positionWorld, d = (x: number) => { const dx = p.x.sub(x), dz = p.z.sub(LLUM_Z).mul(0.62); return exp(dx.mul(dx).add(dz.mul(dz)).div(-3.4)); };
  const [a, b, c] = encesos, k = max(d(LLUMS[0]).mul(a), max(d(LLUMS[1]).mul(b), d(LLUMS[2]).mul(c))), base = a.add(b).add(c).div(3).mul(0.16).add(0.1), dins = step(40, p.x).mul(step(p.x, 60)).mul(step(p.y, 3.55));
  return mix(float(1), base.add(k.mul(1.19)), dins);
};
/** Els difusors del sostre: cadascun, apagat o encès. */
export const difusors = () => { const x = positionWorld.x, dins = step(40, x).mul(step(x, 60)), [a, b, c] = encesos; return mix(float(1), mix(mix(a, b, step(47, x)), c, step(53, x)).mul(0.97).add(0.03), dins); };
/** El mateix, per al focus que il·lumina la Vet i els objectes: d'on ve (el llum més pròxim) i quant en fa. */
export function llumProper(p: THREE.Vector3): { x: number; k: number } {
  const x = LLUMS.reduce((a, b) => (Math.abs(b - p.x) < Math.abs(a - p.x) ? b : a)), dx = p.x - x, dz = (p.z - LLUM_Z) * 0.62; return { x, k: 0.45 + 0.75 * Math.exp((dx * dx + dz * dz) / -3.4) };
}

export async function fondaria(scene: THREE.Object3D, mon: RAPIER.World): Promise<void> {
  const solid = (x: number, z: number, w: number, h: number, d: number, gir: number) => { const q = new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), gir); mon.createCollider(RAPIER.ColliderDesc.cuboid(w / 2, h / 2, d / 2).setTranslation(x, h / 2, z).setRotation(q).setFriction(0)); };
  // l'ombra a terra (el terra té la llum cuita i no rep la dels focus): una taca tova, estirada cap a fora del llum
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d')!, gr = g.createRadialGradient(64, 64, 18, 64, 64, 64); gr.addColorStop(0, 'rgba(0,0,0,.6)'); gr.addColorStop(0.55, 'rgba(0,0,0,.35)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
  const taca = new THREE.MeshBasicNodeMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false });
  const terra = (x: number, z: number, w: number, d: number, gir: number) => {
    const l = llumProper(V(x, 0, z)).x, m = new THREE.Mesh(new THREE.PlaneGeometry(w * 1.55, d * 1.6), taca); m.rotation.set(-Math.PI / 2, 0, gir); m.position.set(x + Math.sign(x - l) * Math.min(0.35, Math.abs(x - l) * 0.15), 0.012, z + 0.05); m.renderOrder = 1; scene.add(m);
  };
  const posa = (o: THREE.Object3D, x: number, z: number, gir: number, w: number, h: number, d: number, topa = true) => { o.position.set(x, 0, z); o.rotation.y = gir; scene.add(o); terra(x, z, w, d, gir); if (topa) solid(x, z, w, h, d, gir); };

  const { bidons, caixes } = await carregaPeces('cabal', 'camp', ['bidons', 'caixes'], { costat: 1024 });
  const apaga = (o: THREE.Object3D, k: number) => { const fets = new Set<THREE.Material>(); o.traverse((x) => { const m = (x as THREE.Mesh).material as THREE.MeshStandardNodeMaterial | undefined; if (m?.color && !fets.has(m)) { fets.add(m); m.color.multiplyScalar(k); } }); };
  apaga(bidons, 0.55);      // (el material és el mateix que el de les caixes)
  posa(bidons, 47, 3.5, 0.45, 2.1, 0.9, 1.25);
  posa(caixes, 41.6, 0.95, 0.28, 2.0, 1.2, 0.95);
  const carro = new THREE.Group(); carroRecanvis(carro as unknown as THREE.Scene, -0.6, 0.6, -0.45, 0.45, 0.85);
  { const f = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.03, 0.82), new THREE.MeshStandardNodeMaterial({ color: '#8a6e4c', roughness: 0.85 })); f.position.y = 0.3; f.receiveShadow = true; carro.add(f); }      // el fons
  apaga(carro, 0.5); posa(carro, 53.2, 3.7, -0.6, 1.2, 0.85, 0.9);
  const eines = new THREE.Group(); caixaEines(eines as unknown as THREE.Scene, V(0, 0.15, 0), '#b8452f'); posa(eines, 52.2, 4.35, 0.9, 0.5, 0.3, 0.3, false);

  // els cables per terra: dels rellotges als bidons i del quadre al carro
  const goma = new THREE.MeshStandardNodeMaterial({ color: '#17191a', roughness: 0.75 });
  const tub = (ps: THREE.Vector3[], r: number, m: THREE.Material) => { const t = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(ps), ps.length * 14, r, 8), m); t.castShadow = t.receiveShadow = true; scene.add(t); return t; };
  tub([V(45, 1.1, 0.06), V(45, 0.35, 0.07), V(45.1, 0.03, 0.3), V(45.7, 0.03, 1.2), V(45.2, 0.03, 2.0), V(45.9, 0.03, 2.7), V(46.3, 0.03, 3.1)], 0.028, goma);
  tub([V(52.6, 0.9, 0.06), V(52.6, 0.3, 0.08), V(52.7, 0.03, 0.4), V(53.4, 0.03, 1.4), V(52.7, 0.03, 2.4), V(53.0, 0.03, 3.3)], 0.022, goma);
}
/** On es pot amagar (1674): els bidons o el carro, si hi és a prop. */
export const aProp = (p: THREE.Vector3): THREE.Vector3 | null => (Math.hypot(p.x - 47, p.z - 3.5) < 2.1 ? V(47, 0, 3.5) : Math.hypot(p.x - 53.2, p.z - 3.7) < 1.8 ? V(53.2, 0, 3.7) : null);
/** Una partida desada d'abans podia ser on ara hi ha els bidons o el carro: al costat, si és el cas. */
export function fora(p: THREE.Vector3): THREE.Vector3 {
  if ((Math.abs(p.x - 47) < 1.6 || Math.abs(p.x - 53.2) < 1.2) && p.z > 2.1 && p.z < 4.9) p.z = 1.9; return p;
}
