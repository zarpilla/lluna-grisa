/**
 * La maleta deixada a l'herba, entre la nau i el poble (1694, models/troballes.py): n'hi havia d'haver una per persona, i aquesta era la segona. Una punta de
 * la tovallola no deixa tancar la tapa, que el vent mou una mica; quan l'Iri la mira, s'obre i ja es queda oberta.
 */
import * as THREE from 'three/webgpu';
import RAPIER from '@dimforge/rapier3d-compat';
import { MALETA } from './mides';

/** L'eix de les frontisses (com a troballes.py: ALT i FONS), i la tapa, mig tancada i oberta del tot. */
const EIX = new THREE.Vector3(0, 0.125, -0.21), MIG = 0.15, OBERTA = 1.9;

export class Maleta {
  readonly grup = new THREE.Group(); readonly on: THREE.Vector3;
  private a = MIG; private v = 0; private t = 0;
  constructor(private p: Record<'maleta' | 'tapa', THREE.Mesh>, alcada: (x: number, z: number) => number, mon: RAPIER.World) {
    const g = this.grup, { x, z, gir } = MALETA, d = 0.3, n = new THREE.Vector3(alcada(x - d, z) - alcada(x + d, z), 2 * d, alcada(x, z - d) - alcada(x, z + d)).normalize();
    g.position.set(x, alcada(x, z) - 0.012, z); g.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), n).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), gir));
    p.maleta.position.set(0, 0, 0); p.tapa.position.copy(EIX); g.add(p.maleta, p.tapa); g.updateMatrixWorld(true); this.on = g.localToWorld(new THREE.Vector3(0, 0.16, 0.05));
    const c = g.localToWorld(new THREE.Vector3(0, 0.08, 0)); mon.createCollider(RAPIER.ColliderDesc.cuboid(0.31, 0.09, 0.21).setTranslation(c.x, c.y, c.z).setRotation(g.quaternion).setFriction(0.8));
  }
  /** De prop, per veure-hi a dins: per davant i pel costat que queda més lluny de `de` (on és l'Iri). */
  vista(de: THREE.Vector3): { pos: THREE.Vector3; a: THREE.Vector3 } {
    const l = (x: number, y: number, z: number) => this.grup.localToWorld(new THREE.Vector3(x, y, z)), p = [l(-0.55, 0.85, 0.5), l(0.55, 0.85, 0.5)].sort((a, b) => b.distanceTo(de) - a.distanceTo(de))[0];
    return { pos: p, a: l(0, 0.1, -0.02) };
  }
  pas(dt: number, oberta: boolean): void {
    this.t += dt; const fi = oberta ? OBERTA : MIG + (Math.sin(this.t * 1.7) + Math.sin(this.t * 2.9 + 1)) * 0.012, h = Math.min(dt, 0.05);
    this.v += ((fi - this.a) * 26 - this.v * 6.5) * h; this.a += this.v * h; this.p.tapa.rotation.x = -this.a;
  }
}
