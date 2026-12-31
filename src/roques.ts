/**
 * Les roques: sis formes fetes amb soroll i repetides amb instàncies (una crida per forma, per a les 2.400 roques).
 * Només les del voltant de la Bruna tenen física (la malla mateixa), com els trossos del terreny.
 */
import * as THREE from 'three/webgpu';
import RAPIER from '@dimforge/rapier3d-compat';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { Fn, If, cameraPosition, float, length, mix, positionWorld, normalWorld, smoothstep } from 'three/tsl';
import { fractal as mx_fractal_noise_float } from './soroll-pantalla';
import { simplex, fbm } from './soroll';
import type { Atmosfera } from './atmosfera';
import { cs, relleu, rocaArran } from './tsl';
import { fitxer } from './fitxers';

type Roca = [x: number, y: number, z: number, mida: number, gir: number, forma: number];
const FORMES = 6, RADI_FISICA = 180;

export class Roques {
  private llista: Roca[] = [];
  private formes: THREE.BufferGeometry[] = [];
  private cossos = new Map<number, RAPIER.Collider>();

  constructor(private scene: THREE.Scene, private atm: Atmosfera, private mon: RAPIER.World, private dir = 'mon') {}

  async inicia(): Promise<void> {
    this.llista = await (await fetch(fitxer(`${this.dir}/roques.json`))).json();
    const mat = new THREE.MeshStandardNodeMaterial({ roughness: 0.95, metalness: 0 });
    mat.colorNode = Fn(() => {
      const p = positionWorld;
      const n = mx_fractal_noise_float(p.mul(0.35), 4).mul(0.5).add(0.5);
      const c = mix(cs(0.30, 0.27, 0.26), cs(0.52, 0.46, 0.41), n).toVar(), arran = smoothstep(48, 14, length(p.sub(cameraPosition))).toVar();
      // (1742) de prop, el gra i les esquerdes de la roca: eren bonys llisos
      If(arran.greaterThan(0), () => { const r = rocaArran(p); c.mulAssign(mix(float(1), r.gra.mul(0.5).add(1.02).mul(mix(float(0.55), float(1), r.esq)), arran)); });
      // les cares de dalt agafen pols i líquens (grocs quan l'aire marxa)
      const liquen = mix(cs(0.45, 0.38, 0.22), cs(0.30, 0.36, 0.18), this.atm.d);
      return this.atm.tenyeix(mix(c, liquen, smoothstep(0.75, 0.95, normalWorld.y).mul(smoothstep(0.45, 0.6, mx_fractal_noise_float(p.mul(0.8), 2).mul(0.5).add(0.5)))));
    })();
    mat.normalNode = Fn(() => {
      const p = positionWorld, arran = smoothstep(48, 14, length(p.sub(cameraPosition))).toVar(), h = float(0).toVar();
      If(arran.greaterThan(0), () => { const r = rocaArran(p); h.assign(mx_fractal_noise_float(p.mul(0.9), 2).mul(0.14).add(r.gra.mul(0.12)).add(r.esq.mul(0.05)).mul(arran)); });
      return relleu(h);
    })();
    for (let f = 0; f < FORMES; f++) this.formes.push(forma(f));
    const per: Roca[][] = Array.from({ length: FORMES }, () => []);
    for (const r of this.llista) per[r[5]].push(r);
    const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), S = new THREE.Vector3(), P = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0);
    per.forEach((rs, f) => {
      const im = new THREE.InstancedMesh(this.formes[f], mat, rs.length);
      rs.forEach((r, k) => { M.compose(P.set(r[0], r[1], r[2]), Q.setFromAxisAngle(Y, r[4]), S.setScalar(r[3])); im.setMatrixAt(k, M); });
      im.castShadow = true; im.receiveShadow = true;
      im.computeBoundingSphere();
      this.scene.add(im);
    });
  }

  actualitza(jo: THREE.Vector3): void {
    this.llista.forEach((r, k) => {
      const a = Math.hypot(r[0] - jo.x, r[2] - jo.z) < RADI_FISICA + r[3];
      const c = this.cossos.get(k);
      if (a && !c) {
        const g = this.formes[r[5]].attributes.position.array as Float32Array, pts = new Float32Array(g.length);
        for (let i = 0; i < g.length; i++) pts[i] = g[i] * r[3];
        // (1806) la malla que es veu, i no l'envolupant convexa: a les roques grosses hi havia un pam d'aire entre l'una i l'altra, i l'Iri surava
        const desc = RAPIER.ColliderDesc.trimesh(pts, new Uint32Array(this.formes[r[5]].index!.array), RAPIER.TriMeshFlags.FIX_INTERNAL_EDGES);
        const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), r[4]);
        desc.setTranslation(r[0], r[1], r[2]).setRotation(q).setFriction(0.9);
        this.cossos.set(k, this.mon.createCollider(desc));
      } else if (!a && c) { this.mon.removeCollider(c, false); this.cossos.delete(k); }
    });
  }

  get ambFisica(): number { return this.cossos.size; }
}

/** Una roca de mida 1: una esfera deformada, aixafada i amb cares planes (com si s'hagués partit), d'arestes gastades. */
function forma(f: number): THREE.BufferGeometry {
  let g: THREE.BufferGeometry = new THREE.IcosahedronGeometry(1, 4);
  g.deleteAttribute('normal'); g.deleteAttribute('uv');
  g = mergeVertices(g);
  const n = simplex(100 + f), p = g.attributes.position as THREE.BufferAttribute, v = new THREE.Vector3();
  const aixafa = 0.55 + (f % 3) * 0.18, llarg = 1 + (f % 2) * 0.4;
  // talls plans: cada roca en té tres o quatre
  const talls = Array.from({ length: 3 + (f % 2) }, (_, k) => new THREE.Vector3(Math.sin(f * 7 + k * 2.1), Math.cos(f * 3 + k * 1.3) * 0.6, Math.cos(f * 5 + k * 2.7)).normalize());
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const d = 1 + fbm(n, v.x * 1.3 + f, v.y * 1.3 + v.z * 0.7, 4) * 0.28;
    v.multiplyScalar(d);
    for (const t of talls) { const s = v.dot(t); if (s > 0.78) v.addScaledVector(t, 0.78 - s); }
    v.x *= llarg; v.y = v.y * aixafa; if (v.y < -0.25) v.y = -0.25 - (v.y + 0.25) * 0.15;
    p.setXYZ(i, v.x, v.y, v.z);
  }
  // normals suaus (la malla indexada): amb normals per cara, de prop es veia de polígons; els talls ja fan les cares planes
  g.computeVertexNormals();
  return g;
}
