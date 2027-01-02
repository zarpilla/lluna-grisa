/** La vall feta amb caixes grises: la nau, el poble, la casa de la bomba, la presa i el raig de la Draga. */
import * as THREE from 'three/webgpu';
import { carregaPeces } from './peces';
import { color, mix, normalView, positionViewDirection, uv } from 'three/tsl';
import RAPIER from '@dimforge/rapier3d-compat';
import { carregaGlb } from './glb';
import type { Graons } from '../bruna';
import { Caixes } from './caixes';
import { feRaig } from './raig';
import { GIR_ESCOLA, aEscola } from './escola';
import { Pintada, paper } from './pintada';
import { T as T_ } from './veus';
import { CASA, NAU, POBLE, PRESA, SOLC, TERRA_POBLE } from './mides';

const GRIS = '#8d9093', CLAR = '#b4b5b3', FOSC = '#55595e', MOBLE = '#77706a', TUB = '#4f7f94', TOCA = '#d9a441';   // TOCA: el que es pot tocar
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

export type Zona = 'fora' | 'cuina' | 'taller';
/** Dins de quina habitació és `p` (els peus). `ara` evita que canviï cada fotograma a dalt de l'escala. */
export function zona(p: THREE.Vector3, ara: Zona): Zona {
  const u = p.x - CASA.x, v = p.z - CASA.z, h = p.y - CASA.y;
  if (Math.abs(u) > 4.8 || Math.abs(v) > 3.3 || h < -1 || h > (ara === 'fora' ? 2.1 : 2.6)) return 'fora';
  return u > (ara === 'cuina' ? 1 : 0.6) ? 'taller' : 'cuina';
}
/** Les càmeres fixes de dins: on són i on miren. */
export const CAMERES = {
  cuina: { pos: V(CASA.x - 4.4, CASA.y + 2.65, CASA.z + 2.9), mira: V(CASA.x - 0.9, CASA.y + 0.7, CASA.z - 0.9) },
  /** (2136) Aturada al llindar, per dins: des del fons, de cara a la porta. */
  llindar: { pos: V(CASA.x - 2.6, CASA.y + 2.2, CASA.z - 0.5), mira: V(CASA.x - 0.2, CASA.y + 1.0, CASA.z + 3.1) },
  taller: { pos: V(CASA.x + 2.0, CASA.y + 2.66, CASA.z + 2.92), mira: V(CASA.x + 2.62, CASA.y + 0.95, CASA.z - 1.0) },
};

/** L'escala del taller: onze graons, l'últim ja és el terrat. Es puja arran de la barana. */
export const GRAONS: Graons = { peu: V(CASA.x + 4.17, CASA.y, CASA.z + 0.1), dir: V(0, 0, -1), n: 11, alt: 0.2955, fons: 0.3, barana: V(0.43, 0, 0) };

export async function feLloc(scene: THREE.Scene, mon: RAPIER.World, alcada: (x: number, z: number) => number) {
  const c = new Caixes(scene, mon);

  // ---- La Llavor, clavada de morro (el model de Vesper; més gran que al cànon perquè l'Iri hi càpiga: vegeu el README) ----
  const yNau = alcada(NAU.x, NAU.z), nau = (await carregaGlb.loadAsync('models/llavor.glb')).scene;
  nau.scale.setScalar(1.6); nau.position.set(NAU.x, yNau + 0.75, NAU.z); nau.rotation.set(-0.16, 0.35, 0.12, 'YXZ');
  const llums: THREE.Mesh[] = [], velles: THREE.Mesh[] = [];
  nau.traverse((o) => {
    const m = o as THREE.Mesh; if (!m.isMesh) return;
    m.castShadow = m.receiveShadow = true;
    if (/flama/.test(m.name)) m.visible = false;
    if (/llum/.test(m.name)) { llums.push(m); m.visible = false; } else if (m.visible) velles.push(m);      // (velles: zones.ts les canvia per la nau bona)
  });
  scene.add(nau); nau.updateMatrixWorld(true);
  const aNau = (x: number, y: number, z: number) => nau.localToWorld(V(x, y, z));
  for (const [x, w, z0, z1, h] of [[0, 0.62, -2.4, 1.2, 0.5], [1.27, 0.36, -0.25, 1.6, 0.36], [-1.27, 0.36, -0.25, 1.6, 0.36]]) {
    const p = aNau(x, 0, (z0 + z1) / 2), q = nau.quaternion;
    mon.createCollider(RAPIER.ColliderDesc.cuboid(w * 1.6, h * 1.6, ((z1 - z0) / 2) * 1.6).setTranslation(p.x, p.y, p.z).setRotation(q));
  }
  // (1924) parets dretes que no es veuen, on hi ha el buc i els motors: pel terraplè del morro s'hi enfilava caminant. Cos cinemàtic: la càmera i la moto no hi topen
  { const cos = mon.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased()), q = new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), 0.35);
    for (const [x, w, z0, z1] of [[0, 0.62, -2.4, 1.2], [1.27, 0.36, -0.25, 1.6], [-1.27, 0.36, -0.25, 1.6]]) { const p = aNau(x, 0, (z0 + z1) / 2); mon.createCollider(RAPIER.ColliderDesc.cuboid(w * 1.6, 2, ((z1 - z0) / 2) * 1.6).setTranslation(p.x, yNau + 1.4, p.z).setRotation(q).setFriction(0), cos); } }
  // (1931) el forat del dipòsit, a la cua, d'on surt el raig (main.ts, `raja`)
  const forat = V(NAU.x + 0.62 * Math.cos(SOLC.gir) + 3.02 * Math.sin(SOLC.gir), 0, NAU.z - 0.62 * Math.sin(SOLC.gir) + 3.02 * Math.cos(SOLC.gir)); forat.y = alcada(forat.x, forat.z) + 1.4;
  // el solc que ha fet en caure, i runa
  c.grup = 'nau';
  for (let k = 0; k < 9; k++) { const z = NAU.z + 6 + k * 2.6, x = NAU.x + 2 + k * 1.0; c.posa(x + (k % 2 ? 1.4 : -1.4), alcada(x, z) - 0.25, z, 0.8 + (k % 3) * 0.3, 0.6, 1.5, FOSC, { gir: 0.4 + k, solid: false }); }

  // ---- El poble: cases tancades al voltant de la plaça ----
  c.grup = 'carrer';                                     // (les caixes que carrer.ts amaga quan hi ha l'acabat bo)
  const T = TERRA_POBLE, P = POBLE;
  const porta = (x: number, z: number, gir: number, w: number, h: number, d: number, extra?: string, solid = true) => {
    c.posa(x, T - 0.5, z, w, h + 0.5, d, GRIS, { gir, solid }); c.posa(x, T + h, z, w + 0.5, 0.25, d + 0.5, FOSC, { gir, solid });
    const f = (dx: number, dy: number) => V(dx, dy, d / 2 + 0.04).applyAxisAngle(V(0, 1, 0), gir).add(V(x, T, z));
    const a = f(-w * 0.22, 0), b = f(w * 0.22, 1);
    c.posa(a.x, T, a.z, 1.1, 2.1, 0.12, extra ?? FOSC, { gir, solid: false }); c.posa(b.x, T + 1, b.z, 1.4, 1, 0.12, '#2d3238', { gir, solid: false });
    return { porta: a.setY(T + 1.2), finestra: b.setY(T + 1.4), gir };
  };
  const casa = (x: number, z: number, w: number, h: number, d: number, extra?: string, solid = true) => porta(x, z, Math.atan2(P.x - x, P.z - z), w, h, d, extra, solid);
  const plats = casa(-2, -50, 8, 3.1, 7), botiga = casa(1, -26, 9, 3.4, 7, '#8a5a4a'), escola = casa(47, -52, 14, 4.2, 8, undefined, false);      // (l'escola és oberta: la física és la d'escola.py)
  casa(42, -26, 8, 3, 7); casa(24, -8, 9, 5.8, 7); casa(-24, -62, 7, 3, 7); casa(-22, -32, 9, 3.2, 7); casa(44, -80, 8, 3.3, 7); casa(2, -86, 9, 3, 8);
  // la cisterna i l'aixeta de la plaça
  c.posa(P.x, T - 0.2, P.z, 4.4, 1.1, 4.4, CLAR, { solid: false });
  const solid = (x: number, y: number, z: number, w: number, h: number, d: number, gir = 0) => mon.createCollider(RAPIER.ColliderDesc.cuboid(w / 2, h / 2, d / 2).setTranslation(x, y + h / 2, z).setRotation(new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), gir)).setFriction(0.8));
  for (const s of [-1, 1]) { solid(P.x, T - 0.2, P.z + s * 2, 4.4, 1.17, 0.48); solid(P.x + s * 2, T - 0.2, P.z, 0.48, 1.17, 4.4); }
  c.posa(P.x, T + 0.9, P.z, 3.6, 0.04, 3.6, '#2b3d46', { solid: false });
  c.posa(P.x, T, P.z + 2.5, 0.3, 1.5, 0.3, TUB); c.posa(P.x, T + 1.25, P.z + 2.8, 0.1, 0.1, 0.4, TUB, { solid: false }); c.posa(P.x, T, P.z + 2.95, 0.7, 0.25, 0.6, FOSC);
  const gota = new THREE.Mesh(new THREE.SphereGeometry(0.035, 8, 6), new THREE.MeshStandardNodeMaterial({ color: '#bfe6f5', roughness: 0.1 })); scene.add(gota);
  const aixetaPlaca = V(P.x, T + 1.2, P.z + 2.97);
  // (1576) la pintada dels veïns, a la façana de la botiga, entre la porta i la finestra; alta, perquè a la part 3 la primera línia surti de l'aigua
  const pintada = new Pintada(scene, V(-0.1, 2.6, 7 / 2 + 0.05).applyAxisAngle(V(0, 1, 0), botiga.gir).add(V(1, T, -26)), botiga.gir, 3.0, 1.2);
  // el tauler de la Kessel
  c.posa(P.x - 7, T, P.z + 9, 0.15, 2, 0.15, FOSC); c.posa(P.x - 5, T, P.z + 9, 0.15, 2, 0.15, FOSC); c.posa(P.x - 6, T + 0.9, P.z + 9.05, 2.2, 1.1, 0.12, '#c96a5c');

  // la casa veïna, i el que només hi és amb l'acabat bo (arbre, pal, tàpia, banc, dipòsit), que també fa nosa
  porta(P.x + 13.3, CASA.z - 0.2, 0, 8, 3.5, 7, '#b4604c');
  solid(CASA.x + 5.5, T, CASA.z + 15, 1.7, 0.4, 1.7); solid(CASA.x + 5.5, T, CASA.z + 15, 1.7, 0.4, 1.7, Math.PI / 4); solid(CASA.x + 5.55, T, CASA.z + 14.95, 0.4, 3, 0.4); solid(CASA.x - 6.5, T, CASA.z + 8, 0.22, 7, 0.22);
  solid(CASA.x - 10.3, T, CASA.z - 3.3, 4.4, 1.6, 0.36); solid(CASA.x - 6, T, CASA.z - 3.3, 1.8, 1.6, 0.36); solid(CASA.x - 2.72, T, CASA.z + 3.95, 1.9, 1.1, 0.36); solid(CASA.x - 3.5, CASA.y + 3.25, CASA.z - 1.9, 1.5, 1.6, 1.5); solid(CASA.x + 2.75, T, CASA.z + 3.8, 1.6, 0.9, 0.3);
  // bancs i testos de poble.py/carrer.py: obstacles alts i rodons, que l'autostep (0,5 m) no s'hi enfili (1464)
  { const gE = Math.atan2(P.x - 47, P.z + 52), aE = (u: number, v: number) => V(u, 0, v).applyAxisAngle(V(0, 1, 0), gE).add(V(47, 0, -52));
    const b = aE(-0.2, 4.47); solid(b.x, T, b.z, 1.95, 1.1, 0.9, gE);                                    // el banc rosa de sota la finestra de l'escola, fins a la paret
    solid(3.5, T, 4.2, 0.45, 1.1, 1.95);                                                                    // el banc del punt de recollida
    const test = (x: number, z: number, r: number) => mon.createCollider(RAPIER.ColliderDesc.cylinder(0.35, r + 0.04).setTranslation(x, T + 0.35, z).setFriction(0.8));
    for (const [u, v, r] of [[-2.13, 4.35, 0.19], [-3.98, 4.3, 0.15]]) { const p = aE(u, v); test(p.x, p.z, r); }    // els de la porta de l'escola
    for (const [u, v, r] of [[0.98, 3.85, 0.19], [1.35, 3.75, 0.15], [-1.38, 3.78, 0.17], [-5.35, 3.2, 0.22]]) test(CASA.x + u, CASA.z + v, r); test(3.85, 2.75, 0.22); }   // els del carrer
  // (1696) el que surt dels models i no tenia cos: la xarxa de la porteria, els seients dels gronxadors, les canyes dels dos horts, el tronc de la plaça, la roba
  // del costat de la casa i els testos de les altres portes
  { const h = T - 0.1; solid(33.1, h, -53.23, 3.1, 1.7, 0.75, 0.418); solid(-14.85, h, -33.5, 4.9, 1.7, 0.75, -1.382); solid(24.9, h, -46.85, 0.6, 3, 0.55); solid(12.1, h, -60.2, 2.6, 1.6, 0.35);
    const gE = Math.atan2(P.x - 47, P.z + 52), s = V(3.6, 0, 10).applyAxisAngle(V(0, 1, 0), gE).add(V(47, 0, -52)); solid(s.x, h, s.z, 2.3, 1.3, 0.6, gE);
    for (const [x, b] of [[14.4, 1], [17.4, -1]]) { const q = aEscola(x, 0, 1.4 + b * 1.85); solid(q.x, h, q.z, 1.4, 1.7, 2.6, GIR_ESCOLA); }
    for (const [z, w, d] of [[4.1, 0.75, 1.9], [5.6, 0.85, 1.2], [6.8, 0.9, 1.4]]) solid(4.4, T, z, w, 0.45, d);                                       // les maletes del punt de recollida
    for (const x of [11.4, 14.4, 17.4]) for (const b of [1, -1]) { const q = aEscola(x + 1.42, 0, 1.4 + b * 0.64); solid(q.x, h, q.z, 0.46, 0.8, 0.08, GIR_ESCOLA); }      // els cartells amb el nom
    { const q = aEscola(17.45, 0, 3.84); mon.createCollider(RAPIER.ColliderDesc.cylinder(0.6, 0.12).setTranslation(q.x, T + 0.6, q.z)); }                // la tomaquera
    for (const [a, z, w, d] of [[1, -26, 9, 7], [42, -26, 8, 7], [24, -8, 9, 7], [-22, -32, 9, 7]]) { const g = Math.atan2(P.x - a, P.z - z);
      for (const [u, v, r] of [[-w * 0.22 + 0.95, d / 2 + 0.35, 0.19], [-w * 0.22 - 0.9, d / 2 + 0.3, 0.15]]) { const p = V(u, 0, v).applyAxisAngle(V(0, 1, 0), g); mon.createCollider(RAPIER.ColliderDesc.cylinder(0.35, r + 0.04).setTranslation(a + p.x, T + 0.35, z + p.z).setFriction(0.8)); } } }
  c.grup = 'tot';

  // ---- La casa de la bomba ----
  const { x: X, y: H, z: Z } = CASA;
  const b = (u: number, y: number, v: number, w: number, h: number, d: number, col: string, solid = true) => c.posa(X + u, H + y, Z + v, w, h, d, col, { solid });
  /** Una paret amb forats (portes i finestres): a l'eix `eix`, de `a` a `z`, a la posició `on`. Forats: [centre, ample, baix, dalt]. */
  const mur = (eix: 'u' | 'v', a: number, z: number, on: number, gruix: number, forats: [number, number, number, number][], col = CLAR) => {
    const p = (de: number, fins: number, y0: number, y1: number) => { if (fins - de < 0.01 || y1 - y0 < 0.01) return; const m = (de + fins) / 2, l = fins - de; eix === 'u' ? b(m, y0, on, l, y1 - y0, gruix, col) : b(on, y0, m, gruix, y1 - y0, l, col); };
    let x = a;
    for (const [m, w, y0, y1] of forats) { p(x, m - w / 2, 0, 3); p(m - w / 2, m + w / 2, 0, y0); p(m - w / 2, m + w / 2, y1, 3); x = m + w / 2; }
    p(x, z, 0, 3);
  };
  b(0, -0.5, 0, 10, 0.5, 7, '#7d7a75');
  mur('u', -5, 5, 3.35, 0.3, [[-2.7, 1.4, 1, 2], [-0.2, 1.1, 0, 2.1], [2.6, 1.2, 1, 2]]);      // davant (sud)
  mur('u', -5, 5, -3.35, 0.3, [[-2.9, 1.4, 1.2, 2.2], [2, 1.2, 1.4, 2.2]]);                     // darrere (nord)
  mur('v', -3.2, 3.2, -4.85, 0.3, [[0, 1.4, 1, 2]]); mur('v', -3.2, 3.2, 4.85, 0.3, []);
  mur('v', -3.2, 3.2, 0.8, 0.16, [[0.9, 1.2, 0, 2.2]], GRIS);
  const vidre = (u: number, y: number, v: number, w: number, h: number, d: number) => mon.createCollider(RAPIER.ColliderDesc.cuboid(w / 2, h / 2, d / 2).setTranslation(X + u, H + y + h / 2, Z + v));
  vidre(-2.7, 1, 3.35, 1.4, 1, 0.2); vidre(2.6, 1, 3.35, 1.2, 1, 0.2); vidre(-2.9, 1.2, -3.35, 1.4, 1, 0.2); vidre(2, 1.4, -3.35, 1.2, 0.8, 0.2); vidre(-4.85, 1, 0, 0.2, 1, 1.4);
  // el terrat, amb el forat de l'escala (u 3,4–4,7 · v -2,9–0,4) i la trapa
  b(-0.8, 3, 0, 8.4, 0.25, 7, FOSC); b(4.2, 3, -3.2, 1.6, 0.25, 0.6, FOSC); b(4.2, 3, 1.95, 1.6, 0.25, 3.1, FOSC); b(4.85, 3, -1.25, 0.3, 0.25, 3.3, FOSC);
  const trapa = c.solta(X + 4.05, H + 3.25, Z - 1.25, 1.5, 0.1, 3.5, TOCA, { pivot: [0.75, 0, 0] });
  // oberta, el forat té una barana que no es veu a tots els costats menys al nord, on hi ha el primer graó: de costat no s'hi pot caure (cos cinemàtic: la càmera
  // no hi topa)
  const cosForat = mon.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased());
  const vores = [[3.4, -1.03, 0.03, 1.47], [4.09, 0.43, 0.72, 0.03], [4.78, -1.23, 0.03, 1.67]].map(([u, v, w, d]) => { const k = mon.createCollider(RAPIER.ColliderDesc.cuboid(w, 0.55, d).setTranslation(X + u, H + 3.8, Z + v).setFriction(0), cosForat); k.setEnabled(false); return k; });
  const obreTrapa = () => { trapa.solida(false); for (const k of vores) k.setEnabled(true); };
  // l'escala: deu graons plens fins a terra, i l'armari a sota
  c.grup = 'taller'; b(4.05, 0, -3.05, 1.3, 2.955, 0.3, MOBLE);
  for (let i = 0; i < 10; i++) b(4.05, 0, -2.75 + i * 0.3, 1.3, 3.25 - 0.295 * (i + 1), 0.3, i % 2 ? MOBLE : '#6c655f');
  // els graons són massa drets per al controlador: s'hi camina per una rampa invisible que en toca els caires
  { const a = Math.atan2(3.25, 3.305), l = Math.hypot(3.25, 3.305); mon.createCollider(RAPIER.ColliderDesc.cuboid(0.65, 0.05, l / 2).setTranslation(X + 4.05, H + 1.625 - 0.05 * Math.cos(a), Z - 1.2475 - 0.05 * Math.sin(a)).setRotation(new THREE.Quaternion().setFromAxisAngle(V(1, 0, 0), a))); }
  // i dues parets llises a banda i banda: si no, pujant-hi arrambada, el cap s'encalla a la vora del forat
  for (const [u, y0, v0, v1] of [[4.69, 0, -2.9, 0.4], [3.41, 1.75, -2.9, -0.5]]) mon.createCollider(RAPIER.ColliderDesc.cuboid(0.03, (3.24 - y0) / 2, (v1 - v0) / 2).setTranslation(X + u, H + (3.24 + y0) / 2, Z + (v0 + v1) / 2).setFriction(0));
  // caixes a fora, al costat (només fan nosa)
  c.grup = 'carrer'; b(5.8, -0.1, 1.2, 1.3, 1.1, 1.3, MOBLE); b(5.7, -0.1, -0.4, 1.2, 2.0, 1.2, MOBLE); c.grup = 'tot';
  // la porta de davant
  const portaCasa = c.solta(X - 0.2, H, Z + 3.35, 1.1, 2.1, 0.1, TOCA, { pivot: [-0.55, 0, 0] });
  // (1610) el llindar: el terra de dins és 7 cm més alt que el carrer, i el controlador no hi pujava (s'hi entrava només per la trapa). Una rampa invisible
  { const L = 0.8, a = Math.atan2(0.08, L); mon.createCollider(RAPIER.ColliderDesc.cuboid(0.55, 0.05, L / 2).setTranslation(X - 0.2, H - 0.04 - 0.05 * Math.cos(a), Z + 3.5 + L / 2 - 0.05).setRotation(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), a)).setFriction(0.8)); }

  c.grup = 'cuina';
  // la cuina: pica, bomba, taula, cadires
  b(-3.1, 0, -2.85, 1.7, 0.9, 0.7, MOBLE); b(-3.1, 0.86, -2.8, 0.8, 0.05, 0.45, '#3a4046', false);
  b(-3.1, 0.9, -3.1, 0.07, 0.45, 0.07, TUB, false); b(-3.1, 1.3, -2.95, 0.07, 0.07, 0.35, TUB, false);
  const aixeta = c.solta(X - 3.1, H + 1.36, Z - 3.08, 0.26, 0.06, 0.06, TOCA, { solid: false });
  const raig = c.solta(X - 3.1, H + 0.9, Z - 2.8, 0.04, 0.4, 0.04, '#bfe6f5', { solid: false }); raig.posa(false);
  b(-1.1, 0, -2.8, 0.8, 0.5, 0.6, FOSC); b(-1.1, 0.5, -2.85, 0.4, 0.5, 0.4, '#5d7480');                    // la bomba
  const valvula = c.solta(X - 1.1, H + 1.0, Z - 2.85, 0.2, 0.22, 0.2, TOCA, { solid: false });
  b(-1.1, 1.22, -2.85, 0.08, 0.5, 0.08, TUB, false); b(-2.1, 1.68, -3.1, 2.1, 0.08, 0.08, TUB, false); b(-1.1, 1.68, -3.0, 0.08, 0.08, 0.3, TUB, false);
  b(-0.35, 1.4, -3.14, 0.42, 0.42, 0.06, '#e6e2d8', false);                                                  // el manòmetre
  const agulla = c.solta(X - 0.35, H + 1.6, Z - 3.08, 0.03, 0.17, 0.02, '#b3372c', { solid: false, pivot: [0, 0, 0] });
  b(-2.4, 0, 0.6, 1.6, 0.76, 0.95, MOBLE); for (const [u, v] of [[-3, 1.4], [-1.8, 1.4], [-3, -0.2]]) { b(u, 0, v, 0.42, 0.45, 0.42, '#6c655f'); }
  b(-0.9, 0, -0.5, 0.42, 0.45, 0.42, '#6c655f');                                                              // la cadira enretirada
  b(-2.2, 0.76, 0.6, 0.3, 0.03, 0.22, '#e6e2d8', false);                                                      // la llibreta
  const rebut = paper(scene, T_.retols.rebut, V(X - 0.77, H + 1.5, Z - 3.176), 0, 0.24, 0.32);      // (1577) el rebut de l'aigua, clavat a la paret, entre el tub i el manòmetre (1823: era 5 mm a dins de la paret de l'acabat i no es veia)
  // el tub: de la bomba, arran de terra, cap al taller i l'armari de sota l'escala
  b(-0.15, 0.18, -3.12, 1.7, 0.09, 0.09, TUB, false); c.grup = 'taller'; b(2.1, 0.18, -3.12, 2.6, 0.09, 0.09, TUB, false); b(3.36, 0.18, -2.5, 0.09, 0.09, 1.3, TUB, false);
  // (a l'acabat hi ha una cuina econòmica i un armari que a les caixes no hi eren; només hi ha la física)
  for (const [u, v, w, d] of [[-4.34, -2.1, 0.66, 0.7], [0.5, -1.88, 0.42, 1.28]]) mon.createCollider(RAPIER.ColliderDesc.cuboid(w / 2, 0.5, d / 2).setTranslation(X + u, H + 0.5, Z + v));
  // el taller: banc, prestatge, penjador
  b(1.4, 0, -1.6, 0.7, 0.85, 2.2, MOBLE); b(1.0, 1.5, -1.6, 0.3, 0.05, 1.8, MOBLE, false);
  const capsa = c.solta(X + 1.4, H + 0.85, Z - 2.1, 0.34, 0.24, 0.3, TOCA, { solid: false });
  const ganxo = c.solta(X + 1.02, H + 1.2, Z - 1.1, 0.18, 0.22, 0.18, '#b98b3a', { solid: false });
  b(2.9, 0, 2.7, 1.6, 1.0, 0.7, MOBLE); c.grup = 'tot';
  // (i aquí el bidó, el tamboret, les caixes i les llaunes)
  for (const [u, v, w, d, h] of [[2.86, -2.74, 0.5, 0.5, 0.8], [2.16, -2.62, 0.3, 0.3, 0.5], [1.17, 2.03, 0.54, 0.64, 0.7], [4.54, 0.97, 0.28, 0.7, 0.4]]) mon.createCollider(RAPIER.ColliderDesc.cuboid(w / 2, h / 2, d / 2).setTranslation(X + u, H + h / 2, Z + v));
  // la franja sud del taller, arran de la càmera fixa, no la veu: s'hi posa una tanca invisible (1460)
  for (const [u0, u1] of [[0.88, 2.1], [3.7, 4.7]]) mon.createCollider(RAPIER.ColliderDesc.cuboid((u1 - u0) / 2, 1, 0.42).setTranslation(X + (u0 + u1) / 2, H + 1, Z + 2.78));
  const armari = c.solta(X + 3.36, H + 0.25, Z - 1.75, 0.06, 1.1, 1.0, TOCA, { solid: false, pivot: [0, 0, -0.5] });
  const clau = c.solta(X + 3.3, H + 0.7, Z - 1.75, 0.08, 0.32, 0.32, '#c0553f', { solid: false, pivot: [0, 0.16, 0] }); clau.posa(false);
  const llumCuina = new THREE.PointLight('#dfe8f2', 0, 11, 1.4), llumTaller = new THREE.PointLight('#dfe8f2', 0, 10, 1.4);
  llumCuina.position.set(X - 2.2, H + 2.5, Z + 0.2); llumTaller.position.set(X + 2.6, H + 2.5, Z + 0.8); scene.add(llumCuina, llumTaller);

  // ---- La presa, amb la porta que ara és a sota de l'aigua ----
  c.grup = 'presa';
  const gir = Math.atan2(NAU.x - PRESA.x, NAU.z - PRESA.z), d = (dx: number, dz: number) => V(dx, 0, dz).applyAxisAngle(V(0, 1, 0), gir).add(V(PRESA.x, 0, PRESA.z));
  const pr = (dx: number, y: number, dz: number, w: number, h: number, g: number, col: string, solid = true) => { const p = d(dx, dz); c.posa(p.x, y, p.z, w, h, g, col, { gir, solid }); };
  pr(0, -6, 0, 96, 29, 8, GRIS, false);
  // (2006) el cos de la presa, amb el nínxol de la porta (x 2,85–8,15, y 7–11,1, fins a z 2,95): sencer, l'Iri es quedava a un metre de la roda
  for (const [x0, x1, y0, y1, z0, z1] of [[-48, 48, -6, 23, -4, 2.95], [-48, 2.82, -6, 23, 2.95, 4], [8.18, 48, -6, 23, 2.95, 4], [2.82, 8.18, -6, 6.95, 2.95, 4], [2.82, 8.18, 11.1, 23, 2.95, 4]]) { const p = d((x0 + x1) / 2, (z0 + z1) / 2);
    mon.createCollider(RAPIER.ColliderDesc.cuboid((x1 - x0) / 2, (y1 - y0) / 2, (z1 - z0) / 2).setTranslation(p.x, (y0 + y1) / 2, p.z).setRotation(new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), gir)).setFriction(0.8)); }
  for (let k = -4; k <= 4; k++) pr(k * 11, -6, 4.3, 1.4, 29, 1.2, FOSC);
  pr(5.5, 6.9, 4.6, 8, 5, 1.6, CLAR, false); pr(5.5, 7, 5.2, 5.4, 4.1, 0.6, '#14181c', false); c.grup = 'tot';
  let resplendors: THREE.Object3D[];      // (2161: amb el llac ple són sota l'aigua, i main.ts els amaga)
  {                                                         // (2093) els dos llums de sobre la porta (models/aplic.py), damunt de la caixa de connexions que ja té la presa: el vidre, més encès al mig, i el resplendor
    const aplic = (await carregaGlb.loadAsync('models/aplic.glb')).scene, ferro = new THREE.MeshStandardNodeMaterial({ color: '#3b4140', roughness: 0.55, metalness: 0.45 }), vidre = new THREE.MeshBasicNodeMaterial({ fog: false });
    vidre.colorNode = mix(color('#6e0906'), color('#ff3a1e').mul(1.5), normalView.dot(positionViewDirection).clamp(0, 1).pow(1.7));
    const resplendor = new THREE.SpriteNodeMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }); { const r = uv().sub(0.5).length().mul(2); resplendor.colorNode = color('#ff2a14').mul(r.oneMinus().clamp(0, 1).pow(2.6).mul(0.36)); }
    resplendors = []; for (const s of [-1, 1]) {
      const g = aplic.clone(); g.position.copy(d(5.5 + s * 2.2, 5.67)).setY(11.62); g.rotation.y = gir; g.traverse((o) => { const m = o as THREE.Mesh; if (!m.isMesh) return; const v = m.name === 'vidre'; m.material = v ? vidre : ferro; m.castShadow = m.receiveShadow = !v; }); scene.add(g);
      const h = new THREE.Sprite(resplendor); h.scale.setScalar(1.7); h.position.copy(d(5.5 + s * 2.2, 6.09)).setY(11.62); h.renderOrder = 6; scene.add(h); resplendors.push(h);
    }
  }
  const portaPresa = d(5.5, 5.4).setY(9.3);
  // la porta de la caseta de control (models/presa.py, a la cara de ponent, x = −20,75): per on surt l'Iri a l'acte 4 (1481), oberta cap enfora
  { const g = new THREE.Group(); g.position.copy(d(-20.78, 1.5)).setY(23.2); g.rotation.y = gir; scene.add(g);
    const fosc = new THREE.MeshStandardNodeMaterial({ color: '#0c0d0e', roughness: 1 }), ferro = new THREE.MeshStandardNodeMaterial({ color: '#5d5f5c', roughness: 0.6, metalness: 0.5 }), fulla = new THREE.MeshStandardNodeMaterial({ color: '#6b4a38', roughness: 0.7, metalness: 0.3 });
    const forat = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 2.1), fosc); forat.rotation.y = -Math.PI / 2; forat.position.set(-0.005, 1.05, 0); g.add(forat);
    for (const [w, h, z, y] of [[0.08, 2.2, -0.54, 1.1], [0.08, 2.2, 0.54, 1.1], [1.16, 0.08, 0, 2.14]] as const) { const m = new THREE.Mesh(new THREE.BoxGeometry(0.06, h, w), ferro); m.position.set(-0.03, y, z); g.add(m); }
    const f = new THREE.Group(); f.position.set(-0.04, 0, 0.5); f.rotation.y = 1.75; g.add(f);
    const m = new THREE.Mesh(new THREE.BoxGeometry(0.05, 2.06, 0.98), fulla); m.position.set(0, 1.04, -0.49); m.castShadow = m.receiveShadow = true; f.add(m);
    const n = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.04, 0.14), ferro); n.position.set(-0.04, 1.0, -0.88); f.add(n);
    void carregaPeces('caseta', 'fora', ['porta', 'portaMarc'], { costat: 1024 }).then(({ porta, portaMarc }) => {      // (models/caseta.py, 1629)
      for (const o of [...g.children, ...f.children]) if (o !== f && o !== forat) o.visible = false;
      porta.rotation.y = portaMarc.rotation.y = Math.PI / 2; f.add(porta); portaMarc.position.set(-0.03, 0, 0.48); g.add(portaMarc);
    }); }

  const { raigForca } = feRaig(scene);

  // ---- El vestit, plegat a terra al costat de la nau, amb el casc a sobre (es veu quan l'Iri se l'ha tret) ----
  const vestit = new THREE.Group(); let casc!: THREE.Group; const vm = (c: string, r = 0.75) => new THREE.MeshStandardNodeMaterial({ color: new THREE.Color(c), roughness: r });
  { const x = NAU.x + 3.4, z = NAU.z + 7.6, y = alcada(x, z); vestit.position.set(x, y, z); vestit.rotation.y = 0.5;
    const p = (g: THREE.BufferGeometry, m: THREE.Material, px: number, py: number, pz: number, ry = 0) => { const o = new THREE.Mesh(g, m); o.position.set(px, py, pz); o.rotation.y = ry; o.castShadow = o.receiveShadow = true; vestit.add(o); };
    p(new THREE.BoxGeometry(0.62, 0.13, 0.46), vm('#b8814c'), 0, 0.065, 0); p(new THREE.BoxGeometry(0.55, 0.11, 0.4), vm('#a87545'), 0.02, 0.18, 0.01, 0.12); p(new THREE.BoxGeometry(0.5, 0.05, 0.06), vm('#5b5f63', 0.5), 0, 0.245, -0.12, 0.12);
    // el casc, dret sobre l'anella del coll, amb la visera fumada de cara a la nau i la placa taronja del costat (abans, ajagut, semblava un rotlle de paper, 1372)
    casc = new THREE.Group(); casc.position.set(-0.5, 0, 0.14); casc.rotation.set(0.12, 0.6, 0.18); vestit.add(casc);
    const c = (g: THREE.BufferGeometry, m: THREE.Material, px: number, py: number, pz: number, rx = 0, ry = 0) => { const o = new THREE.Mesh(g, m); o.position.set(px, py, pz); o.rotation.set(rx, ry, 0); o.castShadow = o.receiveShadow = true; casc.add(o); };
    const visera = new THREE.MeshStandardNodeMaterial({ color: new THREE.Color('#3b2c18'), roughness: 0.06, metalness: 0.7 });
    c(new THREE.TorusGeometry(0.135, 0.028, 10, 32), vm('#5b5f63', 0.45), 0, 0.03, 0, Math.PI / 2);
    c(new THREE.CylinderGeometry(0.125, 0.14, 0.05, 32), vm('#2a2c2e', 0.6), 0, 0.06, 0);
    c(new THREE.SphereGeometry(0.19, 32, 20, 0, Math.PI * 2, 0, Math.PI * 0.62), vm('#e3dfd3', 0.4), 0, 0.2, 0);
    c(new THREE.SphereGeometry(0.193, 28, 14, -0.95, 1.9, Math.PI * 0.2, Math.PI * 0.36), visera, 0, 0.2, 0);
    c(new THREE.BoxGeometry(0.07, 0.07, 0.05), vm('#d06a2e', 0.55), 0.05, 0.24, 0.178); }
  vestit.visible = false; scene.add(vestit);
  /** El de debò (models/vestit.py): la roba plegada i les peces que porta l'Iri, amb el mateix material `mat` (iri-real.ts). */
  const posaVestit = async (mat: THREE.Material): Promise<void> => {
    const p = await carregaPeces('vestit', 'plegat', ['plegat', 'equip', 'casc', 'visera'], { metall: 0 }); p.equip.material = p.casc.material = mat; p.visera.material = new THREE.MeshStandardNodeMaterial({ color: new THREE.Color('#3b2c18'), roughness: 0.06, metalness: 0.7 });
    for (const o of vestit.children) if (o !== casc) o.visible = false; for (const o of casc.children) o.visible = false;
    vestit.add(p.plegat, p.equip); casc.add(p.casc, p.visera); casc.rotation.set(0, 0.6, 0);
  };
  c.fes();
  return {
    posaVestit,
    nau: { obj: nau as THREE.Object3D, /** (2029) Les peces que la pista pinta de vermell (zones.ts). */ vermell: null as { motor: THREE.Mesh; diposit: THREE.Mesh; agulla: THREE.Mesh } | null, /** Un punt del món, a les mides de la nau. */ a: (p: THREE.Vector3) => nau.worldToLocal(p.clone()), engega: aNau(-0.90 / 1.6, 0.66 / 1.6, -1.74 / 1.6), motor: aNau(1.35, 0.2, 1.7), agulla: aNau(-0.67, 0.1, -0.35), diposit: aNau(0.3, 0.1, 1.35), forat, centre: V(NAU.x, yNau, NAU.z), llums, velles, vestit, casc },
    poble: { girs: { plats: plats.gir, botiga: botiga.gir, escola: escola.gir }, plats: plats.finestra, botiga: botiga.porta, escola: escola.finestra, tauler: V(P.x - 6, T + 1.4, P.z + 9.1), aixeta: aixetaPlaca, gota, pintada },
    casa: { trapa, obreTrapa, portaCasa, aixeta, aixetaOn: V(X - 3.1, H + 1.148, Z - 2.95),      /* (2026-12-30) la maneta que es veu (models/cuina.py); la caixa grisa era 24 cm més amunt i la mà anava a la finestra */
      raig, valvula, agulla, capsa, ganxo, armari, clau, llibreta: V(X - 2.2, H + 0.8, Z + 0.6), rebut: rebut.position, cadira: V(X - 0.9, H + 0.5, Z - 0.5), llums: { cuina: llumCuina, taller: llumTaller } },
    portaPresa, raigForca, resplendors, caixes: c,
  };
}
export type Lloc = Awaited<ReturnType<typeof feLloc>>;
