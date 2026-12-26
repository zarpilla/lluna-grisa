/**
 * Les caixes grises: tot el que és edifici o moble en aquesta prova. Les que no es mouen van totes a una sola malla, amb el color
 * als vèrtexs i una graella d'1 m a sobre per llegir les mides; les que es mouen o desapareixen (portes, peces) van soltes.
 */
import * as THREE from 'three/webgpu';
import RAPIER from '@dimforge/rapier3d-compat';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Fn, abs, attribute, fract, max, mix, normalWorld, positionWorld, smoothstep, float, uniform, vec3 } from 'three/tsl';

export interface Opcions { gir?: number; solid?: boolean; pivot?: [number, number, number] }
const Y = new THREE.Vector3(0, 1, 0);

/** Una caixa solta: es pot amagar (i llavors tampoc no fa nosa) o moure. */
export class Solta {
  constructor(readonly mesh: THREE.Mesh, private cos: RAPIER.Collider | null) {}
  posa(hi: boolean): void { this.mesh.visible = hi; this.cos?.setEnabled(hi); }
  solida(si: boolean): void { this.cos?.setEnabled(si); }
}

export class Caixes {
  private geos = new Map<string, THREE.BufferGeometry[]>();
  /** A quina malla van les caixes que es posen ara: la cuina en té una de pròpia, per poder-la canviar per l'acabat bo. */
  grup = 'tot';
  readonly malles = new Map<string, THREE.Mesh>();
  /** La graella d'1 m: 1 o 0. */
  readonly graella = uniform(1);
  readonly material = new THREE.MeshStandardNodeMaterial({ roughness: 0.9, metalness: 0 });
  /** Totes les caixes fixes, per fer-ne l'acabat a Blender (models/sales.py les llegeix): x, y, z (el centre de la base), w, h, d, color, sòlida, gir, grup. */
  readonly llista: [number, number, number, number, number, number, string, boolean, number, string][] = [];

  constructor(private scene: THREE.Scene, private mon: RAPIER.World) {
    this.material.colorNode = Fn(() => {
      const n = abs(normalWorld), p = positionWorld, f = abs(fract(p).sub(0.5));       // 0,5 just a la ratlla
      const r = smoothstep(vec3(0.484), vec3(0.494), f);
      const g = max(max(r.x.mul(float(1).sub(smoothstep(0.6, 0.8, n.x))), r.y.mul(float(1).sub(smoothstep(0.6, 0.8, n.y)))), r.z.mul(float(1).sub(smoothstep(0.6, 0.8, n.z))));
      const c = attribute('color', 'vec3') as any;
      return mix(c, c.mul(0.72), g.mul(this.graella));
    })();
  }

  /** (x, y, z): el centre de la base. */
  posa(x: number, y: number, z: number, w: number, h: number, d: number, color: string, o: Opcions = {}): void {
    const g = geometria(w, h, d, color);
    g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(x, y + h / 2, z), new THREE.Quaternion().setFromAxisAngle(Y, o.gir ?? 0), new THREE.Vector3(1, 1, 1)));
    (this.geos.get(this.grup) ?? this.geos.set(this.grup, []).get(this.grup)!).push(g); this.llista.push([x, y, z, w, h, d, color, o.solid !== false, o.gir ?? 0, this.grup]);
    if (o.solid !== false) this.cos(x, y, z, w, h, d, o.gir ?? 0);
  }

  solta(x: number, y: number, z: number, w: number, h: number, d: number, color: string, o: Opcions = {}): Solta {
    const g = geometria(w, h, d, color), [px, py, pz] = o.pivot ?? [0, h / 2, 0];        // el pivot, des del centre de la base
    g.translate(-px, h / 2 - py, -pz);
    const m = new THREE.Mesh(g, this.material);
    m.position.set(x, y, z).add(new THREE.Vector3(px, py, pz).applyAxisAngle(Y, o.gir ?? 0)); m.rotation.y = o.gir ?? 0;
    m.castShadow = m.receiveShadow = true; this.scene.add(m);
    return new Solta(m, o.solid === false ? null : this.cos(x, y, z, w, h, d, o.gir ?? 0));
  }

  fes(): void {
    for (const [nom, gs] of this.geos) {
      const m = new THREE.Mesh(mergeGeometries(gs), this.material);
      m.castShadow = m.receiveShadow = true; this.scene.add(m); this.malles.set(nom, m);
    }
    this.geos.clear();
  }

  /** Una rampa invisible de `a` a `b` (la cara de dalt hi passa), de `ample` d'amplada: sota una escala massa dreta per al controlador (1508). */
  rampa(a: THREE.Vector3, b: THREE.Vector3, ample: number): void {
    const l = a.distanceTo(b), dir = b.clone().sub(a).normalize(), q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(1, 0, 0), dir);
    const n = new THREE.Vector3(0, 1, 0).applyQuaternion(q), c = a.clone().lerp(b, 0.5).addScaledVector(n, -0.05);
    this.mon.createCollider(RAPIER.ColliderDesc.cuboid(l / 2, 0.05, ample / 2).setTranslation(c.x, c.y, c.z).setRotation(q).setFriction(0.8));
  }

  /** Un cos invisible amb la planta que calgui (punts x, z, al voltant de l'origen; en surt l'envolupant convexa), per a models que no són una caixa (1696). */
  prisma(planta: [number, number][], x: number, y: number, z: number, h: number, gir = 0): Solta {
    const c = RAPIER.ColliderDesc.convexHull(new Float32Array(planta.flatMap(([a, b]) => [a, 0, b, a, h, b])))!;
    const m = new THREE.Mesh(); m.visible = false; return new Solta(m, this.mon.createCollider(c.setTranslation(x, y, z).setRotation(new THREE.Quaternion().setFromAxisAngle(Y, gir)).setFriction(0.8)));
  }

  private cos(x: number, y: number, z: number, w: number, h: number, d: number, gir: number): RAPIER.Collider {
    const q = new THREE.Quaternion().setFromAxisAngle(Y, gir);
    return this.mon.createCollider(RAPIER.ColliderDesc.cuboid(w / 2, h / 2, d / 2).setTranslation(x, y + h / 2, z).setRotation(q).setFriction(0.8));
  }
}

function geometria(w: number, h: number, d: number, color: string): THREE.BufferGeometry {
  const g = new THREE.BoxGeometry(w, h, d); g.deleteAttribute('uv');
  const c = new THREE.Color(color), n = g.attributes.position.count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) c.toArray(a, i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(a, 3));
  return g;
}
