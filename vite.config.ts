import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, readdirSync, renameSync, rmSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { defineConfig, type Plugin } from 'vite';

/** Els fitxers de les carpetes de public/ (els de dalt de tot, com la icona o la portada, els demana la pàgina i es queden com són), amb el hash del contingut. */
function hashos(dir: string): Record<string, string> {
  const r: Record<string, string> = {};
  for (const d of readdirSync(dir, { recursive: true, withFileTypes: true })) {
    const f = join(d.parentPath, d.name), nom = f.slice(dir.length + 1).replaceAll('\\', '/');
    if (d.isFile() && nom.includes('/') && /\.\w+$/.test(nom)) r[nom] = createHash('sha256').update(readFileSync(f)).digest('hex').slice(0, 10);
  }
  return Object.fromEntries(Object.entries(r).sort(([a], [b]) => (a < b ? -1 : 1)));
}

/** Un cop compilat, porta cada fitxer a assets/f/ amb el hash al nom (src/fitxers.ts): el servidor deixa guardar un any tot el que hi ha a assets/. */
function ambHash(): Plugin {
  let fitxers: Record<string, string> = {}, dist = '';
  return {
    name: 'fitxers-amb-hash', apply: 'build',
    config(c) { fitxers = hashos(resolve(c.root ?? '.', 'public')); return { define: { __FITXERS__: JSON.stringify(fitxers) } }; },
    configResolved(c) { dist = resolve(c.root, c.build.outDir); },
    closeBundle: {
      sequential: true, order: 'post',
      handler(error?: Error) {
        if (error) return;
        for (const [nom, h] of Object.entries(fitxers)) { const a = join(dist, 'assets/f', nom.replace(/\.(\w+)$/, `.${h}.$1`)); mkdirSync(dirname(a), { recursive: true }); renameSync(join(dist, nom), a); }
        for (const c of new Set(Object.keys(fitxers).map((n) => n.split('/')[0]))) rmSync(join(dist, c), { recursive: true, force: true });
      },
    },
  };
}

export default defineConfig({ base: './', plugins: [ambHash()], build: { target: 'es2022', chunkSizeWarningLimit: 3000, rollupOptions: { input: ['index.html', 'gris.html', 'presa.html', 'proves.html'] } } });
