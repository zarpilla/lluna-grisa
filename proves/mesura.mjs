// Obre les proves en un Chromium amb GPU i en treu captures i mesures. Cal el joc en marxa (npm run dev, port 5210).
//   node proves/mesura.mjs captura "?" sortida.png [espera_ms]     una captura
//   node proves/mesura.mjs demo "?demo"                           la demo d'1 km; escriu el resultat (JSON)
//   GPU=intel|nvidia tria la targeta (per defecte, la que triï el sistema). FINESTRA=1 obre una finestra de debò.
import { createRequire } from 'node:module';
import { homedir } from 'node:os';
import { readdirSync, existsSync } from 'node:fs';
import { join } from 'node:path';
const npx = join(homedir(), '.npm/_npx');
const pw = readdirSync(npx).map((d) => join(npx, d, 'node_modules/playwright/package.json')).find(existsSync);
const { chromium } = createRequire(pw)('playwright');
const cau = join(homedir(), '.cache/ms-playwright');
const exe = readdirSync(cau).filter((d) => /^chromium-\d+$/.test(d)).sort().reverse().map((d) => join(cau, d, 'chrome-linux64/chrome')).find(existsSync);
const [mode = 'captura', q = '?', sortida = 'captura.png', espera = '4000'] = process.argv.slice(2);
const env = { ...process.env };
if (process.env.GPU === 'nvidia') Object.assign(env, { __NV_PRIME_RENDER_OFFLOAD: '1', __GLX_VENDOR_LIBRARY_NAME: 'nvidia', __VK_LAYER_NV_optimus: 'NVIDIA_only' });
if (process.env.GPU === 'intel') Object.assign(env, { __VK_LAYER_NV_optimus: 'non_NVIDIA_only' });
const b = await chromium.launch({
  headless: !process.env.FINESTRA, executablePath: process.env.EXE || exe, env,
  args: ['--mute-audio', '--enable-unsafe-webgpu', ...(process.env.FLAGS ?? '--use-angle=gl').split(' ').filter(Boolean), '--ignore-gpu-blocklist', '--enable-gpu-rasterization', ...(process.env.SENSE_LIMIT ? ['--disable-gpu-vsync', '--disable-frame-rate-limit'] : [])],
});
const p = await b.newPage({ viewport: { width: Number(process.env.AMPLE ?? 1600), height: Number(process.env.ALT ?? 900) } });
p.on('pageerror', (e) => console.log('PAGEERROR', e.message.slice(0, 400)));
p.on('console', (m) => { if (process.env.TOT || ['error', 'warning'].includes(m.type()) || m.text().startsWith('RESULTAT')) console.log('CONSOLE', m.type(), m.text().slice(0, 400)); });
await p.goto('http://localhost:5210/proves.html' + q);
const vigila = setInterval(async () => { try { console.log('  …', await p.evaluate(() => document.getElementById('estat')?.textContent ?? 'llest')); } catch {} }, 10000);
await p.waitForFunction(() => !document.getElementById('estat') || document.getElementById('estat').textContent.startsWith('Error'), null, { timeout: Number(process.env.ESPERA ?? 120000) });
clearInterval(vigila);
const err = await p.evaluate(() => document.getElementById('estat')?.textContent);
if (err) console.log(err);
if (mode === 'demo') {
  await p.waitForFunction(() => window.__proves?.resultat, null, { timeout: 600000, polling: 1000 });
  console.log(JSON.stringify(await p.evaluate(() => window.__proves.resultat), null, 1));
  if (sortida !== 'captura.png') await p.screenshot({ path: sortida });
} else {
  await p.waitForTimeout(Number(espera));
  if (process.env.JS) console.log(await p.evaluate(process.env.JS));
  console.log(await p.evaluate(() => document.getElementById('panell')?.textContent));
  await p.screenshot({ path: sortida, timeout: 90000 });
}
await b.close();
