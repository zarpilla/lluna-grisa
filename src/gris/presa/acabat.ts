/**
 * Les sales de dins de la presa amb l'acabat definitiu (models/sales.py): les mateixes caixes fixes que sales.ts, amb el color i la llum dels
 * llums cuits. Aquí no hi ha sol ni cel: el color de cada punt és el color cuit per la llum cuita (`_l`, en arrel quadrada i multiplicada per
 * `guany`, que es desfà aquí). Els difusors dels llums brillen sols. L'Iri hi fa una ombra suau als peus.
 *
 * La tecla G ho compara amb les caixes grises.
 */
import * as THREE from 'three/webgpu';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { float, length, positionWorld, smoothstep, sub, texture, uniform, uv, vec3 } from 'three/tsl';
import type { Caixes } from '../caixes';

const ATLES = ['baix', 'mig', 'dalt', 'pista'] as const;
/** El color dels llums (el mateix que a sales.py) i quanta llum fan: 1 = com a Blender. */
const LLUM = new THREE.Color(1, 0.84, 0.64);

export class AcabatSales {
  readonly grup = new THREE.Group();
  /** On són els peus de l'Iri, per a l'ombra. */
  readonly peus = uniform(new THREE.Vector3(0, -99, 0));
  /** Quanta llum fan els llums (0 apagats, 1 encesos). */
  readonly forca = uniform(1);
  private bo = true;

  constructor(private scene: THREE.Scene, private caixes: Caixes) { scene.add(this.grup); }

  async inicia(renderer: THREE.WebGPURenderer): Promise<void> {
    const T = new THREE.TextureLoader(), aniso = Math.min(8, renderer.getMaxAnisotropy());
    const tex = async (n: string, srgb: boolean) => { const t = await T.loadAsync(`sales/${n}.webp`); t.flipY = false; t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.anisotropy = aniso; return t; };
    const [glb, info, ...ts] = await Promise.all([new GLTFLoader().loadAsync('sales/sales.glb'), fetch('sales/llum.json').then((r) => r.json()), ...ATLES.flatMap((n) => [tex(n, true), tex(n + '_l', false)])]);
    const nodes = new Map(glb.scene.children.map((o) => [o.name, o as THREE.Mesh]));
    // l'ombra de l'Iri: una taca tova sota els peus, més com més a prop del terra
    const d = positionWorld.sub(this.peus), ombra = sub(1, smoothstep(0.75, 0.1, length(d.xz)).mul(smoothstep(0.7, 0.05, d.y.abs())).mul(0.55));
    ATLES.forEach((n, i) => {
      const o = nodes.get(n); if (!o) return;
      const l = texture(ts[i * 2 + 1], uv()).r, m = new THREE.MeshBasicNodeMaterial();
      m.colorNode = texture(ts[i * 2], uv()).rgb.mul(l.mul(l).div(info.guany[n] as number)).mul(vec3(LLUM.r, LLUM.g, LLUM.b)).mul(this.forca).mul(ombra);
      o.material = m; this.grup.add(o);
    });
    const dif = nodes.get('difusors');
    if (dif) { const m = new THREE.MeshBasicNodeMaterial(); m.colorNode = vec3(LLUM.r, LLUM.g, LLUM.b).mul(float(5)).mul(this.forca); dif.material = m; this.grup.add(dif); }
    this.posa(true);
  }

  /** L'acabat (true) o les caixes grises (false). */
  posa(bo: boolean): void {
    this.bo = bo; this.grup.visible = bo;
    for (const k of ['tot', 'pista']) { const m = this.caixes.malles.get(k); if (m) m.visible = !bo; }
  }
  canvia(): void { this.posa(!this.bo); }
}
