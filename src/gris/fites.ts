/**
 * Les fites del camí del poble a la presa (1371): coses petites per mirar en els trams llargs, i on l'Iri (o els altaveus de la Kessel) diuen
 * alguna cosa. Un rec sec amb la seva comporta i un molló (models/fites.py, 1633), i una tanca mig caiguda, feta aquí amb geometria senzilla.
 */
import * as THREE from 'three/webgpu';
import RAPIER from '@dimforge/rapier3d-compat';
import { Fn, mix, mx_fractal_noise_float, positionWorld, vec3 } from 'three/tsl';
import type { Atmosfera } from '../atmosfera';
import { cs } from '../tsl';
import { CAMINS } from './cami';
import { carregaPeces } from './peces';

type Alcada = (x: number, z: number) => number;
/** Un punt del camí (índex del tram gran, un punt cada 2,5 m) i a quina banda (m, positiu a la dreta). */
const AL = { rec: [40, -4.2], mollo: [64, 3], tanca: [100, -5.5] } as const;
export type Fita = keyof typeof AL;

/** On és cada fita (x, z) i cap on va el camí allà (radians, com el rumb). */
export function fita(f: Fita): { x: number; z: number; dir: number } {
  const T = CAMINS[0], [i, d] = AL[f], a = T[i], b = T[i + 1], dir = Math.atan2(b[0] - a[0], b[1] - a[1]);
  return { x: a[0] + Math.cos(dir) * d, z: a[1] - Math.sin(dir) * d, dir };
}

export function fesFites(alcada: Alcada, mon: RAPIER.World, atm: Atmosfera): THREE.Group {
  const g = new THREE.Group();
  const fusta = new THREE.MeshStandardNodeMaterial({ roughness: 0.9 });
  fusta.colorNode = Fn(() => atm.tenyeix(mix(cs(0.26, 0.22, 0.18), cs(0.46, 0.41, 0.35), mx_fractal_noise_float(positionWorld.mul(vec3(0.3, 1.5, 0.3)), 3).mul(0.5).add(0.5))))();
  const filferro = new THREE.MeshStandardNodeMaterial({ color: new THREE.Color(0.18, 0.16, 0.15), roughness: 0.6, metalness: 0.5 });

  /** Posa una peça en un grup local (girat cap al camí) i, si cal, un col·lisionador de caixa. */
  const peca = (pare: THREE.Object3D, geo: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0) => {
    const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.set(rx, ry, rz); m.castShadow = m.receiveShadow = true; pare.add(m); return m;
  };
  const xoca = (o: THREE.Object3D, w: number, h: number, d: number) => {
    o.updateWorldMatrix(true, false); const p = new THREE.Vector3(), q = new THREE.Quaternion(); o.matrixWorld.decompose(p, q, new THREE.Vector3());
    mon.createCollider(RAPIER.ColliderDesc.cuboid(w / 2, h / 2, d / 2).setTranslation(p.x, p.y, p.z).setRotation(q).setFriction(0.8));
  };
  const lloc = (f: Fita) => { const { x, z, dir } = fita(f), o = new THREE.Group(); o.position.set(x, alcada(x, z), z); o.rotation.y = dir; g.add(o); return o; };
  let llavor = 7; const rnd = () => ((llavor = (llavor * 16807) % 2147483647) / 2147483647);

  // ---- el rec i el molló, de pedra, i la comporta de ferro encallada: són de models/fites.py (1633); aquí, on es posen i on es topa ----
  {
    const o = lloc('rec'), L = 16, zc = L / 2 - 1, terra = (x: number, z: number) => { const s = Math.sin(o.rotation.y), k = Math.cos(o.rotation.y); return alcada(o.position.x + s * z + k * x, o.position.z + k * z - s * x) - o.position.y; };
    const c = new THREE.Group(); c.position.set(0, terra(0, zc) - 0.2, zc); o.add(c); const caixa = new THREE.Object3D(); c.add(caixa); xoca(caixa, 0.85, 1.1, 0.12);
    for (let k = 0; k < 256; k++) rnd();      // (la tanca ha de quedar com era: la sort que gastaven les pedres d'abans)
    const m = lloc('mollo'); let y = -0.05; for (let k = 0; k < 10; k++) { rnd(); y += (0.15 + rnd() * 0.05) * 0.92; for (let j = 0; j < 6; j++) rnd(); }
    mon.createCollider(RAPIER.ColliderDesc.cylinder(y / 2, 0.5).setTranslation(m.position.x, m.position.y + y / 2, m.position.z).setFriction(0.8));
    void carregaPeces('fites', 'pedres', ['mollo', 'comporta']).then((p) => { m.add(p.mollo); c.add(p.comporta); });
    void carregaPeces('fites', 'rec', ['rec']).then(({ rec }) => {      // plana: cada punt segueix el terreny
      const p = rec.geometry.attributes.position as THREE.BufferAttribute; for (let i = 0; i < p.count; i++) p.setY(i, p.getY(i) + terra(p.getX(i), p.getZ(i)));
      rec.geometry.computeBoundingSphere(); rec.geometry.computeBoundingBox(); o.add(rec);
    });
  }

  // ---- la tanca: pals cada 2,4 m, alguns de tort i un a terra, i dos filferros que es trenquen al mig ----
  {
    const o = lloc('tanca'), N = 10, pals: ({ y: number; z: number; inc: number } | null)[] = [];
    for (let k = 0; k < N; k++) {
      const z = (k - N / 2) * 2.4, wx = o.position.x + Math.sin(o.rotation.y) * z, wz = o.position.z + Math.cos(o.rotation.y) * z, y = alcada(wx, wz) - o.position.y;
      if (k === 6) { peca(o, new THREE.CylinderGeometry(0.045, 0.055, 1.25, 7), fusta, 0.5, y + 0.06, z + 0.2, Math.PI / 2, 0, 0.5); pals.push(null); continue; }
      const inc = k === 7 ? 0.35 : (rnd() - 0.5) * 0.12, base = y - 0.15;
      const m = peca(o, new THREE.CylinderGeometry(0.045, 0.055, 1.25, 7), fusta, 0, base + Math.cos(inc) * 0.625, z + Math.sin(inc) * 0.625, inc); xoca(m, 0.1, 1.2, 0.1);
      pals.push({ y: base, z, inc });
    }
    o.updateWorldMatrix(true, true);
    const punt = (p: { y: number; z: number; inc: number }, h: number) => new THREE.Vector3(0, p.y + Math.cos(p.inc) * h, p.z + Math.sin(p.inc) * h);
    for (const h of [1.05, 0.62]) for (let k = 0; k < N - 1; k++) {
      const a = pals[k], b = pals[k + 1]; if (!a || !b) continue;
      const A = punt(a, h), B = punt(b, h), l = A.distanceTo(B), mig = A.clone().add(B).multiplyScalar(0.5).setY((A.y + B.y) / 2 - 0.05);
      const fil = peca(o, new THREE.CylinderGeometry(0.004, 0.004, l, 4), filferro, mig.x, mig.y, mig.z); fil.lookAt(o.localToWorld(B.clone())); fil.rotateX(Math.PI / 2);
    }
  }
  return g;
}
