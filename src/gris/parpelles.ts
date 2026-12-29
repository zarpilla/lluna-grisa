/**
 * (1853) El parpelleig d'un cos de Rocketbox: els moviments de captura no porten la cara, i sense això els ulls no es tanquen mai. Cada parpella gira al voltant del centre
 * de l'ull, la de dalt gairebé tot el tros i la de baix una mica (el gir és més gran que l'obertura perquè la pell només segueix l'os en part).
 */
import * as THREE from 'three/webgpu';

const G = Math.PI / 180, DALT = 39 * G, BAIX = -18 * G, DURA = 0.22, Q = new THREE.Quaternion(), atzar = (a: number, b: number) => a + Math.random() * (b - a);
interface Peca { o: THREE.Object3D; ull: THREE.Vector3; eix: THREE.Vector3; p: THREE.Vector3; q: THREE.Quaternion; gir: number }
export class Parpelles {
  private peces: Peca[] = []; private clic = 1; private proper = atzar(0.5, 3); private abans = -1;
  constructor(arrel: THREE.Object3D) {
    arrel.traverse((x) => { const m = x as THREE.SkinnedMesh; if (!m.isSkinnedMesh) return; const { bones, boneInverses } = m.skeleton;
      for (const o of bones) { const k = /([LR]Eye)Blink(Top|Bottom)$/.exec(o.name), ull = k && bones.find((b) => b.name.endsWith(k[1])), i = bones.indexOf(o.parent as THREE.Bone); if (!k || !ull || i < 0 || ull.parent !== o.parent || this.peces.some((p) => p.o === o)) continue;
        this.peces.push({ o, ull: ull.position.clone(), eix: new THREE.Vector3(1, 0, 0).transformDirection(boneInverses[i]), p: o.position.clone(), q: o.quaternion.clone(), gir: k[2] === 'Top' ? DALT : BAIX }); } });
  }
  /** Després del moviment de captura. */
  pas(dt: number): void {
    if ((this.proper -= dt) <= 0) { this.clic = 0; this.proper = Math.random() < 0.12 ? 0.35 : atzar(2, 5.5); }      // (de tant en tant, dos de seguits)
    const t = this.clic = Math.min(1, this.clic + dt / DURA); this.tanca(t < 0.3 ? t / 0.3 : t < 0.42 ? 1 : 1 - THREE.MathUtils.smoothstep(t, 0.42, 1));
  }
  /** 0, oberts; 1, tancats. */
  tanca(k: number): void {
    if (!k && !this.abans) return; this.abans = k;      // (tancats, a cada fotograma: el moviment de captura els pot tornar a escriure)
    for (const { o, ull, eix, p, q, gir } of this.peces) { Q.setFromAxisAngle(eix, gir * k); o.position.copy(p).sub(ull).applyQuaternion(Q).add(ull); o.quaternion.copy(Q).multiply(q); }
  }
}
