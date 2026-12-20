// Juga sola la prova de la Lluna Gris (gris.html) i en treu captures i mesures. Cal `npm run dev` en marxa.
//   node proves/gris.mjs [bot|perdut] [carpeta] [fase]   la partida sencera; una captura cada 12 s i una a cada canvi d'habitació
//     amb [fase] (nau, treu, poble, munta, acte2, antena, goma, acte3...), s'atura quan el guió hi arriba: per provar només un tros
//     (amb Q="&inici=desguas", per exemple, també es pot començar més endavant)
//   GPU=intel|nvidia, Q="&webgl" (més paràmetres de l'adreça)
import { createRequire } from 'node:module';
import { homedir } from 'node:os';
import { readdirSync, existsSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
const npx = join(homedir(), '.npm/_npx');
const { chromium } = createRequire(readdirSync(npx).map((d) => join(npx, d, 'node_modules/playwright/package.json')).find(existsSync))('playwright');
const cau = join(homedir(), '.cache/ms-playwright');
const exe = readdirSync(cau).filter((d) => /^chromium-\d+$/.test(d)).sort().reverse().map((d) => join(cau, d, 'chrome-linux64/chrome')).find(existsSync);
const [mode = 'bot', dir = '/tmp/gris', fins] = process.argv.slice(2); mkdirSync(dir, { recursive: true });
const env = { ...process.env };
if (process.env.GPU !== 'intel') Object.assign(env, { __NV_PRIME_RENDER_OFFLOAD: '1', __GLX_VENDOR_LIBRARY_NAME: 'nvidia' });
const b = await chromium.launch({ executablePath: exe, env, args: ['--mute-audio', '--use-angle=gl', '--ignore-gpu-blocklist', '--enable-gpu-rasterization'] });
const p = await b.newPage({ viewport: { width: 1600, height: 900 } });
let errors = 0;
p.on('pageerror', (e) => { errors++; console.log('PAGEERROR', e.message.slice(0, 400)); });
p.on('console', (m) => { if (m.type() === 'error') { errors++; console.log('ERROR', m.text().slice(0, 300)); } });
await p.goto(`http://localhost:5210/gris.html?webgl&dbg&bot${mode === 'perdut' ? '=perdut' : ''}${fins ? '&fins=' + fins : ''}${process.env.Q ?? ''}`);
await p.waitForFunction(() => window.__gris || document.getElementById('estat')?.textContent.startsWith('Error'), null, { timeout: 120000 });
let pas = '', zona = '', n = 0, k = 0, res = null, t0 = Date.now();
while (!res) {
  await p.waitForTimeout(400); k++;
  const s = await p.evaluate(() => { const g = window.__gris; return { pas: g.bot.pas, avaria: g.bot.avaria, r: g.resultat ?? (g.bot.arribat ? { fins: g.bot.fins, fase: g.guio.onEs } : null), txt: document.getElementById('mesures').textContent }; });
  const z = /· (fora|cuina|taller) ·/.exec(s.txt)?.[1] ?? '';
  if (z !== zona || k % 30 === 5) { zona = z; await p.waitForTimeout(250); await p.screenshot({ path: join(dir, `${String(n++).padStart(3, '0')}.png`) }); }
  if (s.pas !== pas) { pas = s.pas; console.log(((Date.now() - t0) / 1000).toFixed(0) + 's', n, pas); }
  if (s.avaria) { console.log('AVARIA', s.avaria, '\n', s.txt); await p.screenshot({ path: join(dir, 'avaria.png') }); break; }
  if (s.r) res = s.r;
}
await p.screenshot({ path: join(dir, 'fi.png') });
console.log(JSON.stringify(res, null, 1), 'línies', (await p.evaluate(() => window.__gris.veus.dites)).join(' '));
await b.close(); process.exit(res && !errors ? 0 : 1);
