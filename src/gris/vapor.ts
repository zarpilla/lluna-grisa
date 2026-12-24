/**
 * El vapor de les naus: a tot arreu volen amb aigua. Flocs plans que miren sempre a la càmera, tots en una malla instanciada: neixen petits i espessos, creixen,
 * s'aturen a poc a poc amb l'aire i es desfan. La llum hi ve del sol (la banda de dalt clara, la de baix grisa).
 */
import * as THREE from 'three/webgpu';
import { Fn, attribute, float, mix, mx_fractal_noise_float, smoothstep, uv, vec3 } from 'three/tsl';

interface Floc { p: THREE.Vector3; v: THREE.Vector3; t: number; dura: number; de: number; a: number; gir: number; espes: number }
export class Vapor {
  readonly malla: THREE.InstancedMesh; private flocs: Floc[]; private seg = 0; private dades: THREE.InstancedBufferAttribute;
  constructor(scene: THREE.Scene, private n = 260, private frena = 0.9, private puja = 0.5) {
    const g = new THREE.PlaneGeometry(1, 1), m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false }); this.dades = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3); this.dades.setUsage(THREE.DynamicDrawUsage); g.setAttribute('floc', this.dades);
    const f: any = attribute('floc', 'vec3'), q = uv().sub(0.5).mul(2), grumoll: any = mx_fractal_noise_float(vec3(q.mul(1.5), f.y.mul(37)), 3).mul(0.5).add(0.5);
    m.colorNode = Fn(() => mix(vec3(0.42, 0.43, 0.45), vec3(0.93, 0.92, 0.90), smoothstep(-0.75, 0.65, (f.z as any).add(grumoll.sub(0.5).mul(0.9)))))();
    m.opacityNode = smoothstep(0.15, 0.85, float(1).sub(q.length()).add(grumoll.sub(0.5).mul(0.9))).mul(f.x);
    this.malla = new THREE.InstancedMesh(g, m, n); this.malla.frustumCulled = false; this.malla.visible = false; scene.add(this.malla);
    this.flocs = Array.from({ length: n }, () => ({ p: new THREE.Vector3(), v: new THREE.Vector3(), t: 1, dura: 1, de: 1, a: 1, gir: 0, espes: 0 }));
  }
  /** Un floc a `p`, amb velocitat `v`: de `de` a `a` metres en `dura` segons. */
  bufa(p: THREE.Vector3, v: THREE.Vector3, de: number, a: number, dura: number, espes = 0.5): void {
    const f = this.flocs[this.seg = (this.seg + 1) % this.n]; f.p.copy(p); f.v.copy(v); f.t = 0; f.dura = dura * (0.75 + Math.random() * 0.5); f.de = de; f.a = a * (0.75 + Math.random() * 0.5); f.gir = Math.random() * 6.28; f.espes = espes;
  }
  /** `vent`: cap on se l'emporta l'aire (m/s). */
  pas(dt: number, camera: THREE.Camera, vent = new THREE.Vector3()): void {
    let vius = 0; const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), e = new THREE.Vector3(), R = new THREE.Quaternion(), Z = new THREE.Vector3(0, 0, 1), amunt = new THREE.Vector3(0, 1, 0).applyQuaternion(camera.quaternion.clone().invert());
    this.flocs.forEach((f, i) => {
      f.t += dt / f.dura; if (f.t >= 1) { this.malla.setMatrixAt(i, M.makeScale(0, 0, 0)); return; } vius++;
      f.v.lerp(vent, 1 - Math.exp(-dt * this.frena)); f.p.addScaledVector(f.v, dt); f.p.y += this.puja * dt; f.gir += dt * 0.15 * (i % 2 ? 1 : -1);
      const s = f.de + (f.a - f.de) * Math.sqrt(f.t); this.malla.setMatrixAt(i, M.compose(f.p, Q.copy(camera.quaternion).multiply(R.setFromAxisAngle(Z, f.gir)), e.setScalar(s)));
      this.dades.setXYZ(i, f.espes * Math.min(1, f.t * 12) * (1 - f.t) ** 1.3, (i * 0.618) % 1, amunt.y * 0.45);
    });
    this.malla.visible = vius > 0; this.malla.instanceMatrix.needsUpdate = true; this.dades.needsUpdate = true;
  }
}
