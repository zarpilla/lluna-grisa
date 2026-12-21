/**
 * Les fites del camí del poble a la presa (1371): coses petites per mirar en els trams llargs, i on l'Iri (o els altaveus de la Kessel) diuen
 * alguna cosa. Un rec sec amb la seva comporta, un molló i una tanca mig caiguda. Fetes aquí, amb geometria senzilla i el mateix soroll de
 * color que les roques, perquè no cal res més: es veuen de passada.
 */
import * as THREE from 'three/webgpu';
import RAPIER from '@dimforge/rapier3d-compat';
import { Fn, mix, mx_fractal_noise_float, normalWorld, positionWorld, smoothstep, vec3 } from 'three/tsl';
import type { Atmosfera } from '../atmosfera';
import { cs } from '../tsl';
import { CAMINS } from './cami';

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
  const pedra = new THREE.MeshStandardNodeMaterial({ roughness: 0.95 });
  pedra.colorNode = Fn(() => {
    const p = positionWorld, n = mx_fractal_noise_float(p.mul(1.3), 3).mul(0.5).add(0.5);
    const c = mix(cs(0.31, 0.29, 0.27), cs(0.55, 0.50, 0.44), n);
    return atm.tenyeix(mix(c, cs(0.42, 0.37, 0.24), smoothstep(0.8, 0.97, normalWorld.y).mul(smoothstep(0.5, 0.65, mx_fractal_noise_float(p.mul(2.2), 2).mul(0.5).add(0.5)))));
  })();
  const fusta = new THREE.MeshStandardNodeMaterial({ roughness: 0.9 });
  fusta.colorNode = Fn(() => atm.tenyeix(mix(cs(0.26, 0.22, 0.18), cs(0.46, 0.41, 0.35), mx_fractal_noise_float(positionWorld.mul(vec3(0.3, 1.5, 0.3)), 3).mul(0.5).add(0.5))))();
  const rovell = new THREE.MeshStandardNodeMaterial({ roughness: 0.8, metalness: 0.3 });
  rovell.colorNode = Fn(() => atm.tenyeix(mix(cs(0.24, 0.13, 0.08), cs(0.50, 0.30, 0.18), mx_fractal_noise_float(positionWorld.mul(4), 3).mul(0.5).add(0.5))))();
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

  // ---- el rec: dues parets baixes de pedra al llarg del camí, el fons esquerdat i una comporta de ferro encallada ----
  {
    const o = lloc('rec'), L = 16;
    for (let k = 0; k < L / 0.5; k++) {
      const z = -L / 2 + k * 0.5 + 0.25;
      for (const s of [-1, 1]) {
        const h = 0.3 + rnd() * 0.06 - (k > 20 && k < 24 && s > 0 ? 0.2 : 0);      // un tros de paret caigut
        const y = alcada(o.position.x + Math.sin(o.rotation.y) * z, o.position.z + Math.cos(o.rotation.y) * z) - o.position.y;
        peca(o, new THREE.BoxGeometry(0.22, h + 0.4, 0.48 + rnd() * 0.04), pedra, s * 0.42, y + (h + 0.4) / 2 - 0.52, z, 0, (rnd() - 0.5) * 0.05, (rnd() - 0.5) * 0.06);
      }
    }
    peca(o, new THREE.BoxGeometry(0.62, 0.05, L), pedra, 0, -0.2, 0);
    const zc = L / 2 - 1, c = new THREE.Group(); c.position.set(0, alcada(o.position.x + Math.sin(o.rotation.y) * zc, o.position.z + Math.cos(o.rotation.y) * zc) - o.position.y - 0.2, zc); o.add(c);
    for (const s of [-1, 1]) peca(c, new THREE.BoxGeometry(0.07, 1.1, 0.07), rovell, s * 0.36, 0.45, 0);
    peca(c, new THREE.BoxGeometry(0.8, 0.07, 0.07), rovell, 0, 1.0, 0);
    peca(c, new THREE.BoxGeometry(0.62, 0.42, 0.025), rovell, 0, 0.12, 0);       // la planxa, abaixada: fa anys que no hi passa aigua
    peca(c, new THREE.CylinderGeometry(0.018, 0.018, 0.75, 8), rovell, 0, 0.7, 0);
    peca(c, new THREE.TorusGeometry(0.16, 0.018, 6, 20), rovell, 0, 1.14, 0, Math.PI / 2 - 0.25);
    xoca(c, 0.85, 1.1, 0.12);
  }

  // ---- el molló: pedres planes apilades, una mica tort ----
  {
    const o = lloc('mollo'); let y = -0.05;
    for (let k = 0; k < 10; k++) {
      const r = 0.6 - k * 0.045 + rnd() * 0.05, h = 0.15 + rnd() * 0.05;
      const m = peca(o, new THREE.DodecahedronGeometry(1, 0), pedra, (rnd() - 0.5) * 0.08 + k * 0.012, y + h / 2, (rnd() - 0.5) * 0.08, (rnd() - 0.5) * 0.15, rnd() * 6, (rnd() - 0.5) * 0.15);
      m.scale.set(r, h * 0.62, r * (0.8 + rnd() * 0.3)); y += h * 0.92;
    }
    const c = peca(o, new THREE.DodecahedronGeometry(1, 0), pedra, 0.75, 0.06, 0.3, 0.4, 1, 0.2); c.scale.set(0.2, 0.09, 0.16);     // una que ha caigut
    o.updateWorldMatrix(true, false); const p = o.getWorldPosition(new THREE.Vector3());
    mon.createCollider(RAPIER.ColliderDesc.cylinder(y / 2, 0.5).setTranslation(p.x, p.y + y / 2, p.z).setFriction(0.8));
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
