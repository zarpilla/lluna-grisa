/**
 * (1692) La càmera lliure dels interiors grans: darrere de qui es porta, i es gira amb el ratolí, com a la vall. S'acosta si hi ha una paret o una guarda
 * entremig. La fan servir l'hangar de les guardes a la terminal (part 4) i a l'hangar (part 5); les sales petites tenen la càmera composta (CAMERES).
 *
 * En entrar, la tecla que es mantenia continua portant cap al mateix lloc (`rumb`): si no, passant del canal a l'hangar es giraria en rodó.
 */
import * as THREE from 'three/webgpu';
import RAPIER from '@dimforge/rapier3d-compat';
import type { Entrada } from '../bruna';
import { deixaRatoli, demanaRatoli } from './pausa';
import { opcions } from './opcions';

const { clamp, damp } = THREE.MathUtils, DIST = 4.4, ALT = 1.5, FOV = 62, PROU = 1.2;

/** Les peces grosses de guarda.glb (la panxa i els quatre motors), com a embolcalls convexos: n'hi ha prou perquè la càmera no s'hi fiqui. */
function trossos(g: THREE.Object3D): Float32Array[] {
  const grups = new Map<string, number[]>(), v = new THREE.Vector3(); g.updateMatrixWorld(true); const inv = g.matrixWorld.clone().invert();
  g.traverse((o) => {
    if (!(o instanceof THREE.Mesh) || o.name.startsWith('flama') || o.name === 'numero') return;
    const p = o.geometry.getAttribute('position'), m = inv.clone().multiply(o.matrixWorld);
    for (let i = 0; i < p.count; i += 3) { v.fromBufferAttribute(p, i).applyMatrix4(m); const k = Math.abs(v.x) > 2.2 ? `${Math.sign(v.x)}${Math.sign(v.y)}` : Math.abs(v.x) < 1.95 && v.y < 2 ? 'cos' : ''; if (k) { const l = grups.get(k) ?? []; l.push(v.x, v.y, v.z); grups.set(k, l); } }
  });
  return [...grups.values()].map((l) => new Float32Array(l));
}

export class CameraLliure {
  yaw = 0; pitch = -0.12;
  activa = false;
  /** De la càmera a qui es porta; i la inclinació de debò, que en un racó no és la que es demana. */
  dist = DIST; private pitchAra = -0.12; private pivot = new THREE.Vector3(); private nova = true;
  private fixa = 0; private tecles = ''; private lligat = false;
  /** Un món a part, només per als raigs de la càmera: les guardes no hi fan nosa a ningú més. */
  private obstacles = new RAPIER.World({ x: 0, y: 0, z: 0 });
  private guardes: { g: THREE.Object3D; cos: RAPIER.RigidBody }[] = [];

  constructor(private canvas: HTMLCanvasElement, private mon: RAPIER.World) {
    window.addEventListener('mousemove', (m) => { if (!this.activa || document.pointerLockElement !== canvas) return; this.yaw -= m.movementX * 0.0025 * opcions.ratoli; this.pitch = clamp(this.pitch - m.movementY * 0.0022 * opcions.ratoli, -1.1, 0.8); });
    canvas.addEventListener('mousedown', () => { if (this.activa && !document.pointerLockElement) void canvas.requestPointerLock()?.catch?.(() => {}); });
  }

  /** Les guardes del moll (el model arriba tard: s'hi afegeixen quan hi són, i se segueixen si es mouen). */
  private segueix(gs: (THREE.Object3D | null)[]): void {
    for (const g of gs) if (g && !this.guardes.some((x) => x.g === g)) {
      const cos = this.obstacles.createRigidBody(RAPIER.RigidBodyDesc.fixed()); for (const t of trossos(g)) { const d = RAPIER.ColliderDesc.convexHull(t); if (d) this.obstacles.createCollider(d, cos); }
      this.guardes.push({ g, cos });
    }
    for (const { g, cos } of this.guardes) { cos.setTranslation(g.visible ? g.position : { x: 0, y: -500, z: 0 }, true); cos.setRotation(g.quaternion, true); }
    this.obstacles.step();
  }

  /** Es posa darrere de `rumb` (en entrar a la sala, o després d'un tall). `ara`: cap on portaven les tecles amb la càmera d'abans; sense, comencen de nou. */
  entra(rumb: number, ara?: number): void {
    this.yaw = rumb + Math.PI; this.pitch = -0.12; this.pitchAra = this.pitch; this.dist = DIST; this.nova = true; this.lligat = ara !== undefined; this.fixa = (ara ?? 0) - this.yaw; this.tecles = '';
    if (!this.activa) { this.activa = true; if (!document.pointerLockElement) demanaRatoli(); }
  }
  /** Se'n va a una sala de càmera composta. El ratolí es queda com està: si torna a entrar, no cal cap clic. */
  surt(): void { if (!this.activa) return; this.activa = false; deixaRatoli(); }

  /** El llum que va amb la càmera, més fluix com més a prop és: de tan a tocar, cremava la roba. */
  get llum(): number { return this.activa ? Math.min(1, (this.dist / 3) ** 1.5) : 1; }

  /** Cap on porten les tecles. */
  rumb(n: Entrada): number {
    if (this.lligat) { const t = `${n.x},${n.z}`; if (t === '0,0' || this.tecles && t !== this.tecles) this.lligat = false; this.tecles = t; }
    return this.yaw + (this.lligat ? this.fixa : 0);
  }

  private lliure(o: THREE.Vector3, d: THREE.Vector3, l: number): number {
    const r = new RAPIER.Ray(o, d), a = this.mon.castRay(r, l + 0.3, true, RAPIER.QueryFilterFlags.EXCLUDE_KINEMATIC | RAPIER.QueryFilterFlags.EXCLUDE_SENSORS), b = this.obstacles.castRay(r, l + 0.3, false);
    return Math.max(0.25, Math.min(l, (a?.timeOfImpact ?? Infinity) - 0.3, (b?.timeOfImpact ?? Infinity) - 0.3));
  }

  /** Torna si hi ha prou lloc perquè es vegi qui es porta (si la càmera li és a tocar, s'ha d'amagar). */
  pas(dt: number, camera: THREE.PerspectiveCamera, peus: THREE.Vector3, guardes: (THREE.Object3D | null)[]): boolean {
    this.segueix(guardes); const p = peus.clone().setY(peus.y + ALT); if (this.nova) this.pivot.copy(p); else this.pivot.lerp(p, 1 - Math.exp(-dt * 14));
    const cap = new THREE.Vector3(), enrere = new THREE.Vector3(); let l = 0;
    // mirant amunt, la càmera no s'enfonsa a terra ni s'hi acosta: es queda baixa, a la mateixa distància, i mira cap amunt
    const prova = (y: number): number => {
      cap.set(-Math.sin(this.yaw) * Math.cos(y), Math.sin(y), -Math.cos(this.yaw) * Math.cos(y)); enrere.copy(cap).multiplyScalar(-DIST); enrere.y = Math.max(enrere.y, 0.8 - ALT);
      const vol = enrere.length(); return l = this.lliure(this.pivot, enrere.divideScalar(vol), vol);
    };
    // entre una nau i la paret no hi cap darrere: puja i mira des de dalt, com a la vall
    let millor = { y: this.pitch, l: prova(this.pitch) }; if (millor.l < PROU) for (const d of [-0.4, -0.75, -1.1]) { const y = Math.min(this.pitch, d); if (prova(y) > millor.l + 0.15) millor = { y, l }; if (millor.l >= PROU) break; }
    this.pitchAra = this.nova || Math.abs(this.pitchAra - millor.y) < 0.01 ? millor.y : damp(this.pitchAra, millor.y, millor.y === this.pitch ? 12 : 7, dt); prova(this.pitchAra);
    this.dist = this.nova || l < this.dist ? l : damp(this.dist, l, 4, dt); this.nova = false;
    camera.position.copy(this.pivot).addScaledVector(enrere, this.dist); camera.lookAt(this.pivot.clone().add(cap)); if (camera.fov !== FOV) { camera.fov = FOV; camera.updateProjectionMatrix(); }
    return this.dist > 0.7;
  }
}
