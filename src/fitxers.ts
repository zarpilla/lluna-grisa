/**
 * Els models, les textures i els sons de public/ surten a la web amb un hash del contingut al nom (assets/f/bici/bici.1a2b3c4d5e.glb: vite.config.ts). Així el
 * navegador se'ls pot quedar un any, i quan un canvia, canvia l'adreça i es baixa de seguida: amb el nom de sempre, qui ja havia jugat veia el model vell amb
 * el codi nou. Qui demani un fitxer amb `fetch`, un Image o un worker, que hi passi l'adreça per `fitxer`; els carregadors de three ho fan sols.
 */
import { DefaultLoadingManager } from 'three/webgpu';

declare const __FITXERS__: Record<string, string> | undefined;
/** De cada fitxer (`bici/bici.glb`), el hash. En desenvolupament (i als scripts d'eines/) no n'hi ha, i les adreces són les de sempre. */
const HASH: Record<string, string> = typeof __FITXERS__ === 'undefined' ? {} : __FITXERS__!;

/** L'adreça de debò d'un fitxer de public/. */
export function fitxer(url: string): string {
  const h = Object.hasOwn(HASH, url) ? HASH[url] : ''; return h ? `assets/f/${url.replace(/\.(\w+)$/, `.${h}.$1`)}` : url;
}
DefaultLoadingManager.setURLModifier(fitxer);
