/** Escriu models/cisterna.json: les caixes fixes de la cisterna (src/gris/cisterna/sales.ts), sense navegador. `npx tsx models/caixes-cisterna.mts` */
export {};
process.on('unhandledRejection', () => {});      // les llançadores (peces.ts) no es carreguen aquí: no són caixes
const ctx = new Proxy({}, { get: (_t, k) => k === 'measureText' ? () => ({ width: 10 }) : k === 'createRadialGradient' || k === 'createLinearGradient' ? () => ({ addColorStop() {} }) : () => {}, set: () => true });
(globalThis as any).Image = class { src = ''; };      // (la vista final de la cabina de la 6 en fa servir)
(globalThis as any).addEventListener = () => {};      // (temps.ts)
(globalThis as any).document = { createElement: () => ({ getContext: () => ctx, width: 0, height: 0 }) };
const arrel = new URL('..', import.meta.url).pathname;
const THREE = await import(arrel + 'node_modules/three/build/three.webgpu.js');
const { Caixes } = await import(arrel + 'src/gris/caixes.ts');
const { feSales } = await import(arrel + 'src/gris/cisterna/sales.ts');
const mon = { createCollider: () => ({ setEnabled() {}, setTranslation() {} }) } as any;
const b = new Caixes(new THREE.Scene(), mon); feSales(new THREE.Scene(), b);
(await import('fs')).writeFileSync(arrel + 'models/cisterna.json', JSON.stringify(b.llista));
console.log('cisterna.json:', b.llista.length, 'caixes');
