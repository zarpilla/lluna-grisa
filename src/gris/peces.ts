/**
 * Models de Blender amb llum de debò (models/metall.py, cou_oclusio): color, normal, rugositat i oclusió, sense llum cuita. Serveixen igual a la vall,
 * a la cisterna, a la terminal i a l'hangar. Cada carpeta de public/ té un <carpeta>.glb i un joc de textures per atles.
 */
import * as THREE from 'three/webgpu';
import { carregaGlb } from './glb';
import { tancaImatge } from './textures';

/** Els models, un sol cop cadascun (n'hi ha amb més d'un atles). Van comprimits: eines/comprimeix.mjs. */
const models = new Map<string, Promise<THREE.Group>>();
const model = (carpeta: string) => { let m = models.get(carpeta); if (!m) models.set(carpeta, m = carregaGlb.loadAsync(`${carpeta}/${carpeta}.glb`).then((g) => g.scene)); return m; };

/** (1725) Les textures de cada atles, un sol cop: a la cisterna, cada llum de sostre tornava a carregar les seves i n'hi havia 700 MB de repetides. */
const mapes = new Map<string, Promise<THREE.Texture>>();
function mapa(url: string, srgb: boolean, costat?: number): Promise<THREE.Texture> {
  const clau = `${url}·${costat ?? ''}`; let m = mapes.get(clau); if (m) return m;
  m = (async () => {
    const blob = await fetch(url).then((r) => { if (!r.ok) throw new Error(`${url}: ${r.status}`); return r.blob(); });
    const im = await createImageBitmap(blob, { premultiplyAlpha: 'none', colorSpaceConversion: 'none', ...(costat ? { resizeWidth: costat, resizeHeight: costat, resizeQuality: 'high' as const } : {}) });
    const t = new THREE.Texture(im); t.name = url; t.flipY = false; t.anisotropy = 8; t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.needsUpdate = true; tancaImatge(t); return t;
  })();
  mapes.set(clau, m); return m;
}

/** Les peces d'un atles, per nom. `costat`: les textures, reduïdes a aquesta mida (si només es veu de lluny). */
export async function carregaPeces(carpeta: string, atles: string, noms: string[], o: { costat?: number; metall?: number } = {}): Promise<Record<string, THREE.Mesh>> {
  const tex = (n: string, srgb = false) => mapa(`${carpeta}/${atles}${n}.webp`, srgb, o.costat);
  const [escena, map, normalMap, roughnessMap, aoMap] = await Promise.all([model(carpeta), tex('', true), tex('_n'), tex('_r'), tex('_o')]);
  const m = new THREE.MeshStandardNodeMaterial({ map, normalMap, roughnessMap, aoMap, metalness: o.metall ?? 0.12 });
  return Object.fromEntries(noms.map((n) => { const p = escena.getObjectByName(n)!.clone() as THREE.Mesh; p.material = m; p.castShadow = p.receiveShadow = true; return [n, p]; }));
}
