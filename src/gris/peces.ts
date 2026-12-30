/**
 * Models de Blender amb llum de debò (models/metall.py, cou_oclusio): color, normal, rugositat i oclusió, sense llum cuita. Serveixen igual a la vall,
 * a la cisterna, a la terminal i a l'hangar. Cada carpeta de public/ té un <carpeta>.glb i un joc de textures per atles.
 */
import * as THREE from 'three/webgpu';
import { dot, max, mix, smoothstep, texture, uv, vec3 } from 'three/tsl';
import { carregaGlb } from './glb';
import { tancaImatge } from './textures';
import { fitxer } from '../fitxers';

/** Els models, un sol cop cadascun (n'hi ha amb més d'un atles). Van comprimits: eines/comprimeix.mjs. */
const models = new Map<string, Promise<THREE.Group>>();
const model = (carpeta: string) => { let m = models.get(carpeta); if (!m) models.set(carpeta, m = carregaGlb.loadAsync(`${carpeta}/${carpeta}.glb`).then((g) => g.scene)); return m; };

/** (1725) Les textures de cada atles, un sol cop: a la cisterna, cada llum de sostre tornava a carregar les seves i n'hi havia 700 MB de repetides. */
const mapes = new Map<string, Promise<THREE.Texture>>();
function mapa(url: string, srgb: boolean, costat?: number): Promise<THREE.Texture> {
  const clau = `${url}·${costat ?? ''}`; let m = mapes.get(clau); if (m) return m;
  m = (async () => {
    const blob = await fetch(fitxer(url)).then((r) => { if (!r.ok) throw new Error(`${url}: ${r.status}`); return r.blob(); });
    const im = await createImageBitmap(blob, { premultiplyAlpha: 'none', colorSpaceConversion: 'none', ...(costat ? { resizeWidth: costat, resizeHeight: costat, resizeQuality: 'high' as const } : {}) });
    const t = new THREE.Texture(im); t.name = url; t.flipY = false; t.anisotropy = 8; t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.needsUpdate = true; tancaImatge(t); return t;
  })();
  mapes.set(clau, m); return m;
}

/** Les peces d'un atles, per nom. `costat`: les textures, reduïdes a aquesta mida (si només es veu de lluny). `marro`: quant de marró i de rovell es queda (0–1). */
export function carregaPeces(carpeta: string, atles: string, noms: string[], o: { costat?: number; metall?: number; marro?: number } = {}): Promise<Record<string, THREE.Mesh>> {
  const p = carrega(carpeta, atles, noms, o); demanades.add(p); void p.then(() => {}, () => {}).then(() => demanades.delete(p)); return p;
}
const demanades = new Set<Promise<unknown>>();
/** Espera les peces ja demanades (com a molt `ms`), perquè entrin a l'escalfament (escalfa.ts) i no es compilin el primer cop que es veuen. */
export const pecesLlestes = (ms = 6000) => Promise.race([Promise.allSettled([...demanades]).then(() => new Promise<void>((r) => setTimeout(r))), new Promise<void>((r) => setTimeout(r, ms))]);

async function carrega(carpeta: string, atles: string, noms: string[], o: { costat?: number; metall?: number; marro?: number }): Promise<Record<string, THREE.Mesh>> {
  const tex = (n: string, srgb = false) => mapa(`${carpeta}/${atles}${n}.webp`, srgb, o.costat);
  const [escena, map, normalMap, roughnessMap, aoMap] = await Promise.all([model(carpeta), tex('', true), tex('_n'), tex('_r'), tex('_o')]);
  const m = new THREE.MeshStandardNodeMaterial({ map, normalMap, roughnessMap, aoMap, metalness: o.metall ?? 0.12 });
  if (o.marro !== undefined) { // (1851) només els colors càlids tornen cap al gris: els verds i els blaus es queden
    const c = texture(map, uv()).rgb, l = dot(c, vec3(0.3, 0.59, 0.11)), calid = smoothstep(0.2, 0.55, c.r.sub(c.b).div(max(c.r, 0.02))); m.colorNode = mix(c, vec3(l.mul(0.97), l, l.mul(1.04)), calid.mul(1 - o.marro)); }
  return Object.fromEntries(noms.map((n) => { const p = escena.getObjectByName(n)!.clone() as THREE.Mesh; p.material = m; p.castShadow = p.receiveShadow = true; return [n, p]; }));
}
