/**
 * (1693) Girar una mica la vista a les càmeres fixes: la càmera no es mou de lloc, només gira amb el ratolí fins a un límit suau, i torna sola al centre
 * quan fa una estona que no es toca. Es crida després del lookAt de cada sala; cap on porten les tecles surt de la sala (`yawFix`), no d'aquest gir.
 * Als plans propis (`actiu` fals) no hi és. Els espais grans tenen la càmera lliure (camera-lliure.ts).
 */
import * as THREE from 'three/webgpu';
import { enPausa } from './temps';
import { opcions } from './opcions';

const { clamp, damp, degToRad } = THREE.MathUtils, AMUNT = new THREE.Vector3(0, 1, 0);
/** Els límits, de costat i amunt i avall; quant s'espera abans de tornar (s); fins on pot anar cap a la vora qui es porta (1 = la vora de la imatge). */
const COSTAT = degToRad(18), ALT = degToRad(9), ESPERA = 1.4, VORA = 0.82;
const suau = (v: number, lim: number) => lim * Math.tanh(v / lim);

export class Mirada {
  private vol = new THREE.Vector2(); private ara = new THREE.Vector2(); private quiet = 0; private viu = -1;
  private q = new THREE.Quaternion(); private p = new THREE.Vector3();

  constructor(canvas: HTMLCanvasElement) {
    // sense el ratolí capturat també gira; capturat, no s'acaba a la vora de la pantalla. Aquí no cal cap rètol que el demani: mirar no és imprescindible
    const captura = () => { if (this.viva() && !enPausa() && !document.pointerLockElement) void canvas.requestPointerLock()?.catch?.(() => {}); };
    canvas.addEventListener('mousedown', captura);
    window.addEventListener('keydown', (v) => { if (v.isTrusted && !v.repeat && v.code !== 'Escape' && v.code !== 'KeyP') captura(); });
    window.addEventListener('mousemove', (m) => {
      if (!this.viva()) return; this.quiet = 0;
      this.vol.x = clamp(this.vol.x - m.movementX * 0.0018 * opcions.ratoli, -1.5 * COSTAT, 1.5 * COSTAT); this.vol.y = clamp(this.vol.y - m.movementY * 0.0014 * opcions.ratoli, -1.5 * ALT, 1.5 * ALT);
    });
  }
  /** S'aplica ara mateix (amb la pausa o amb una altra càmera, no). */
  private viva(): boolean { return performance.now() - this.viu < 150; }

  /** Com de lluny del centre queda `p` amb un tros `k` del gir (1 = la vora). */
  private vora(camera: THREE.PerspectiveCamera, p: THREE.Vector3, k: number): number {
    this.gira(camera, k); camera.updateMatrixWorld(); this.p.copy(p).applyMatrix4(camera.matrixWorldInverse); if (this.p.z > -0.05) return 9;
    this.p.applyMatrix4(camera.projectionMatrix); return Math.max(Math.abs(this.p.x), Math.abs(this.p.y));
  }
  private gira(camera: THREE.PerspectiveCamera, k: number): void { camera.quaternion.copy(this.q); camera.rotateOnWorldAxis(AMUNT, this.ara.x * k); camera.rotateX(this.ara.y * k); }

  /** `qui`: el pit de qui es porta, que no ha de sortir de la imatge. `max`: menys gir on la sala no en dona més. */
  aplica(camera: THREE.PerspectiveCamera, dt: number, qui: THREE.Vector3, actiu = true, max = 1): void {
    if (!actiu) { this.vol.set(0, 0); this.ara.set(0, 0); return; }
    this.viu = performance.now(); this.quiet += dt;
    if (this.quiet > ESPERA) { this.vol.x = damp(this.vol.x, 0, 1.6, dt); this.vol.y = damp(this.vol.y, 0, 1.6, dt); }
    this.ara.x = damp(this.ara.x, suau(this.vol.x, COSTAT) * max, 10, dt); this.ara.y = damp(this.ara.y, suau(this.vol.y, ALT) * max, 10, dt);
    if (this.ara.lengthSq() < 1e-8) return;
    this.q.copy(camera.quaternion); const lim = Math.max(VORA, this.vora(camera, qui, 0));
    let k = 1; if (this.vora(camera, qui, 1) > lim) { let a = 0, b = 1; for (let i = 0; i < 9; i++) { k = (a + b) / 2; if (this.vora(camera, qui, k) > lim) b = k; else a = k; } k = a; }
    this.gira(camera, k); camera.updateMatrixWorld();
  }
}
