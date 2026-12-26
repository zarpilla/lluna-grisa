/** Escriu models/terminal.json: les caixes fixes de la terminal (src/gris/terminal/sales.ts), sense navegador. `npx tsx models/caixes-terminal.mts` */
export {};
process.on('unhandledRejection', () => {});      // les guardes (GLTFLoader) no es carreguen aquí: no són caixes
const ctx = new Proxy({}, { get: (_t, k) => k === 'measureText' ? () => ({ width: 10 }) : k === 'createRadialGradient' || k === 'createLinearGradient' ? () => ({ addColorStop() {} }) : () => {}, set: () => true });
(globalThis as any).document = { createElement: () => ({ getContext: () => ctx, width: 0, height: 0 }) };
(globalThis as any).addEventListener ??= () => {};      // (temps.ts)
const arrel = new URL('..', import.meta.url).pathname;
const THREE = await import(arrel + 'node_modules/three/build/three.webgpu.js');
const { Caixes } = await import(arrel + 'src/gris/caixes.ts');
const { feSales } = await import(arrel + 'src/gris/terminal/sales.ts');
const mon = { createCollider: () => ({ setEnabled() {}, setTranslation() {} }) } as any;
const b = new Caixes(new THREE.Scene(), mon); feSales(new THREE.Scene(), b);
(await import('fs')).writeFileSync(arrel + 'models/terminal.json', JSON.stringify(b.llista));
console.log('terminal.json:', b.llista.length, 'caixes');
