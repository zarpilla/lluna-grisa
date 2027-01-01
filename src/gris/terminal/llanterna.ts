/**
 * La llanterna del supervisor (1674): si la Vet falla una pregunta, els llums dels comptadors s'apaguen d'un en un i, des de la porta del passadís, una llanterna escombra la sala. Les parets i el
 * terra tenen la llum cuita i no en reben: s'hi suma una còpia de la malla dels serveis que només veu la llanterna (`lights([llum])`), amb les ombres.
 */
import * as THREE from 'three/webgpu';
import RAPIER from '@dimforge/rapier3d-compat';
import { lights, uniform } from 'three/tsl';

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z), { smoothstep, lerp } = THREE.MathUtils;
/** Quant fa cada llum del sostre dels comptadors (de l'est a l'oest, els de fondaria.ts): 1, encès. */
export const encesos = [uniform(1), uniform(1), uniform(1)];
const DURA = 15, PORTA = V(40.5, 1.25, 3.3);

export class Llanterna {
  t = -1;
  readonly llum = new THREE.SpotLight(0xfff0d0, 0, 30, 0.3, 0.45, 1.1);
  private halo: THREE.Sprite; private suma: THREE.Mesh | null = null;

  constructor(private scene: THREE.Scene, serveis: THREE.Mesh | undefined, color: THREE.Texture | undefined) {
    const l = this.llum; l.position.copy(PORTA); l.castShadow = true; l.shadow.mapSize.set(2048, 2048); l.shadow.bias = -0.0004; l.shadow.normalBias = 0.02; l.shadow.camera.near = 0.2; l.shadow.radius = 3; l.shadow.autoUpdate = false; l.shadow.needsUpdate = true;
    scene.add(l, l.target);
    if (serveis && color) {
      const m = new THREE.MeshStandardNodeMaterial({ map: color, roughness: 0.8, metalness: 0, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
      m.lightsNode = lights([l]); m.fog = false; m.shadowSide = THREE.DoubleSide;
      const s = this.suma = new THREE.Mesh(serveis.geometry, m); s.position.copy(serveis.position); s.quaternion.copy(serveis.quaternion); s.scale.copy(serveis.scale); s.castShadow = s.receiveShadow = true; scene.add(s);
    }
    const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d')!, gr = g.createRadialGradient(64, 64, 2, 64, 64, 64); gr.addColorStop(0, 'rgba(255,250,235,1)'); gr.addColorStop(0.12, 'rgba(255,240,205,.75)'); gr.addColorStop(0.4, 'rgba(255,225,170,.16)'); gr.addColorStop(1, 'rgba(255,220,160,0)'); g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
    this.halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true })); this.halo.scale.setScalar(1.3); scene.add(this.halo);      // (tot visible fins al primer `pas`: que els shaders es compilin amb la càrrega i no quan s'encén)
  }
  comenca(): void { if (this.t < 0) { this.t = 0; this.vist = 0; } }
  /** S'ha acabat abans d'hora (l'ha enxampada o ha fugit): s'apaga i tornen els llums. */
  para(): void { if (this.t >= 0) this.t = Math.max(this.t, DURA - 2); }
  get activa(): boolean { return this.t >= 0; }
  private vist = 0; private raig = new RAPIER.Ray({ x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: 1 });
  /** Si l'enxampa: el feix toca de debò (dins del con i sense cap objecte pel mig) la meitat del cos (`punts`) una estona, o s'hi acosta massa. */
  enxampa(dt: number, mon: RAPIER.World, punts: THREE.Vector3[]): boolean {
    const l = this.llum; if (this.t < 0 || l.intensity < 60) { this.vist = 0; return false; }
    const eix = l.target.position.clone().sub(l.position).normalize(); let n = 0;
    for (const p of punts) {
      const d = p.clone().sub(l.position), h = d.length(); d.divideScalar(h);
      if (h > 2.2 && d.angleTo(eix) > l.angle * 0.85) continue;
      this.raig.origin = l.position; this.raig.dir = d; if (!mon.castRay(this.raig, h - 0.05, true, RAPIER.QueryFilterFlags.EXCLUDE_KINEMATIC)) n++;
    }
    this.vist = n * 2 >= punts.length ? this.vist + dt : Math.max(0, this.vist - dt * 2); return this.vist > 0.35;
  }
  /** (2018) Si, ajupida a `p`, la llanterna no l'enxampa des d'enlloc d'on escombra: com `enxampa`, menys de la meitat dels punts a la vista (el cap, el pit i les espatlles). */
  tapa(mon: RAPIER.World, p: THREE.Vector3): boolean {
    for (const x of [PORTA.x, PORTA.x + 0.7]) { let n = 0; for (const [dx, y, dz] of [[-0.2, 0.85, 0], [0, 0.55, 0], [0, 0.65, 0.2], [0, 0.65, -0.2]]) {
      const de = V(x, PORTA.y, PORTA.z), d = V(p.x + dx, p.y + y, p.z + dz).sub(de), h = d.length(); d.divideScalar(h); this.raig.origin = de; this.raig.dir = d;
      if (!mon.castRay(this.raig, h - 0.05, true, RAPIER.QueryFilterFlags.EXCLUDE_KINEMATIC)) n++;
    } if (n > 1) return false; }
    return true;
  }
  /** On és i cap on mira: s'espera a la porta, escombra cap a la paret dels rellotges, torna per terra i se'n va. */
  pas(dt: number): void {
    if (this.t < 0) { if (this.halo.visible) { this.halo.visible = false; if (this.suma) this.suma.visible = false; } return; }
    this.t += dt; const t = this.t, fi = smoothstep(t, DURA - 2, DURA);
    // els llums: s'apaguen de la porta al fons, amb una parpellejada; al final tornen tots alhora
    encesos.forEach((u, i) => { const a = t - 0.4 - i * 0.55; u.value = Math.max(a < 0 ? 1 : a < 0.08 ? 0.15 : a < 0.16 ? 0.8 : 0, fi); });
    const hi = smoothstep(t, 2.3, 2.9) * (1 - smoothstep(t, DURA - 3, DURA - 2.4)), l = this.llum, on = hi > 0;
    l.intensity = 120 * hi; l.shadow.autoUpdate = on; if (this.suma) this.suma.visible = on; this.halo.visible = on; this.halo.material.opacity = hi;
    const k = (t - 2.6) / (DURA - 5.6), pas_ = Math.sin(t * 5.2) * 0.03;
    // d'esquerra a dreta per la paret, i torna més baix, per terra
    const z = k < 0.5 ? lerp(-1.5, 5.6, smoothstep(k, 0, 0.5)) : lerp(5.6, 0.2, smoothstep(k, 0.5, 1)), y = k < 0.5 ? 1.15 : lerp(1.0, 0.5, smoothstep(k, 0.5, 0.8));
    l.position.set(PORTA.x + smoothstep(k, 0.1, 0.45) * 0.7, PORTA.y + pas_, PORTA.z + Math.sin(t * 2.6) * 0.04); l.target.position.set(51, y + pas_ * 4, z); this.halo.position.copy(l.position);
    if (t > DURA) { this.t = -1; encesos.forEach((u) => { u.value = 1; }); }
  }
  /** Quanta llum queda a prop de `x` (per al focus que segueix la Vet). */
  static claror(x: number): number { const i = x < 47 ? 0 : x < 53 ? 1 : 2; return encesos[i].value as number; }
}
