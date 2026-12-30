/** Simula la persecució de l'acte 4 (persecucio-regles.ts) amb una moto simplificada, pel llac: npx tsx proves/persecucio.ts */
import { Regles, aLaBoira, BANCS, CONFIRMA, LLUM } from '../src/gris/persecucio-regles';
import { aPresaP } from './presa-punt';
for (const [k, v] of Object.entries(JSON.parse(process.env.LLUM ?? '{}'))) (LLUM as any)[k] = v;
CONFIRMA.moto = Number(process.env.CONF ?? CONFIRMA.moto);
type Mode = 'recte' | 'ziga' | 'boira' | 'espantat';
const POBLE = { x: 44, z: -78 };
function juga(mode: Mode, llavor: number) {
  let s = llavor; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const c = aPresaP(-28, 8), R = new Regles(), g = aPresaP(10, -70), dt = 1 / 60; let x = c.x, z = c.z, rumb = Math.atan2(POBLE.x - x, POBLE.z - z), vx = 0, vz = 0, gir = 0, t = 0, lit = 0, costat = 1, canvi = 0, i = 0; const fets: string[] = [];
  R.comenca(g); for (let k = 0; k < Number(process.env.ABANS ?? 1.5) * 60; k++) R.pas(dt, { x, z, vx: 0, vz: 0, moto: true, tapada: false, boira: false, poble: false });      // (hi puja: 3 s)
  const ruta = mode === 'boira' ? [...BANCS.map(([a, b]) => ({ x: a, z: b })), POBLE] : [POBLE];
  for (; t < 90; t += dt) {
    const o = ruta[i], d = Math.hypot(o.x - x, o.z - z); if (d < 9 && ++i >= ruta.length) break;
    let vol = Math.atan2(o.x - x, o.z - z);
    if (mode === 'ziga' && R.estat === 'segueix') { canvi -= dt; if (canvi < 0) { canvi = 1.3 + r() * 0.8; costat = -costat; } vol += costat * 1.0; }
    if (mode === 'espantat' && R.estat === 'segueix' && R.toca) { canvi -= dt; if (canvi < 0) { canvi = 0.9 + r() * 1.2; costat = r() < 0.5 ? -1 : 1; } vol += costat * 1.25; }
    const dif = Math.atan2(Math.sin(vol - rumb), Math.cos(vol - rumb)); gir += (Math.max(-1.5, Math.min(1.5, dif * 3)) - gir) * (1 - Math.exp(-dt * 5)); rumb += gir * dt;
    // com moto.ts: empeny cap on mira, i de costat derrapa (a l'aigua, més)
    const fx = Math.sin(rumb), fz = Math.cos(rumb); let vf = vx * fx + vz * fz, vc = vx * fz - vz * fx; vf += Math.max(-5, Math.min(9, (15 * Math.max(0.25, Math.cos(dif)) - vf) * 1.5)) * dt; vc *= Math.exp(-dt * 1.9);
    vx = fx * vf + fz * vc; vz = fz * vf - fx * vc; x += vx * dt; z += vz * dt; if (R.toca) lit += dt;
    const f = R.pas(dt, { x, z, vx, vz, moto: true, tapada: false, boira: aLaBoira(x, z), poble: false }); if (f) fets.push(`${f}@${t.toFixed(0)}`); if (f === 'confirma') break;
  }
  return { t, lit, conf: R.conf, enxampada: R.vegades > 0, fets };
}
for (const m of ['recte', 'ziga', 'espantat', 'boira'] as Mode[]) {
  const q = Array.from({ length: 40 }, (_, i) => juga(m, 101 + i * 977)), mig = (f: (o: typeof q[0]) => number) => (q.reduce((a, o) => a + f(o), 0) / q.length).toFixed(1);
  console.log(m.padEnd(9), 'enxampada', q.filter((o) => o.enxampada).length + '/40', 'temps', mig((o) => o.t), 's · al llum', mig((o) => o.lit), 's · sap', mig((o) => o.conf), '·', q[0].fets.join(' '));
}
