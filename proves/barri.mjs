// El barri de Cabal, sense navegador: que ella hi passi, que les cantonades i els bidons amaguin, que perdre-la o que et vegi no encalli mai, i quant dura. Ús: npx tsx proves/barri.mjs
import RAPIER from '@dimforge/rapier3d-compat';
import * as THREE from 'three';
import { ALT_TRASTO, C, CAMI, CASES, CENTRE, DOBLE, PORTA, RONDA, RONDA_MIRA, SURT, TRASTOS, VOLTES, buit, cel, cossos } from '../src/gris/barri/formes.ts';
import { Dona, veuCap } from '../src/gris/barri/dona.ts';
await RAPIER.init(); let errors = 0; const mira = (n, bo, d = '') => { console.log(`${bo ? 'bé ' : 'MAL'} ${n} ${d}`); if (!bo) errors++; }, DT = 1 / 60;
const pla = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const nou = () => { const m = new RAPIER.World({ x: 0, y: -9.81, z: 0 }); cossos(m); m.step(); return m; };
/** El camí pels carrers, de cel·la en cel·la. */
function cami(a, b) { const k = (c, f) => c + f * 100, s = [Math.round(a.x / C), Math.round(a.z / C)], g = [Math.round(b.x / C), Math.round(b.z / C)], ve = new Map([[k(...s), null]]), cua = [s]; while (cua.length) { const [c, f] = cua.shift(); if (c === g[0] && f === g[1]) break; for (const [x, z] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (buit(c + x, f + z) && !ve.has(k(c + x, f + z))) { ve.set(k(c + x, f + z), [c, f]); cua.push([c + x, f + z]); } } if (!ve.has(k(...g))) return null; const r = []; for (let q = g; q; q = ve.get(k(...q))) r.push(cel(...q)); return r.reverse(); }
/** Algú que la segueix. prudent: es queda a la cantonada quan ella s'atura; badoc: hi va de dret. */
function juga(mena, dorm = 0) {
  const mon = nou(), f = { marques: 0, vista: 0 }, dona = new Dona(mon, (q, on) => { if (q === 'cantonada') f.marques++; if (q === 'vista') { f.vista++; f.on = (f.on ?? '') + ` ella ${(on.x / C).toFixed(1)},${(on.z / C).toFixed(1)} tu ${(s.pos.x / C).toFixed(1)},${(s.pos.z / C).toFixed(1)} (${dona.girs});`; } }), cos = mon.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(SURT.x, 0.85, SURT.z)), col = mon.createCollider(RAPIER.ColliderDesc.capsule(0.5, 0.3), cos), ctl = mon.createCharacterController(0.02); ctl.enableAutostep(0.3, 0.1, false);
  let t = 0, nin = 0, dmax = 0; const s = { pos: SURT.clone(), cap: SURT.clone(), vel: 0 };
  while (dona.estat !== 'fi' && t < 900) {
    t += DT; const d = pla(s.pos, dona.pos); dmax = Math.max(dmax, d); let vel = 0, on = null; const c = cami(s.pos, dona.pos); const atura = ['avisa', 'mira', 'got', 'ninxol'].includes(dona.estat);
    if (t > dorm) { if (mena === 'badoc') vel = d > 1.2 ? 1.5 : 0; else if (mena === 'corre') vel = 4.2; else {
      const vist = veuCap(mon, s.pos.clone().setY(1.5), Math.atan2(dona.pos.x - s.pos.x, dona.pos.z - s.pos.z), dona.pos.clone().setY(1.5), 40);
      if (atura && vist) { vel = 4.2; on = [...TRASTOS.map((q) => { const o = new THREE.Vector3(q.x, 0, q.z), v = o.clone().sub(dona.pos).setY(0).normalize(); return o.addScaledVector(v, 0.95); }), ...(c ?? [])].filter((p) => p.distanceTo(s.pos) < 6.5 && !veuCap(mon, dona.pos.clone().setY(1.5), Math.atan2(p.x - dona.pos.x, p.z - dona.pos.z), p.clone().setY(0.95), 60)).sort((a, b) => a.distanceTo(s.pos) - b.distanceTo(s.pos))[0]; if (!on) { const e = cami(s.pos, SURT); on = e?.[1] ?? e?.[0]; } if (on && on.distanceTo(s.pos) < 0.25) vel = 0; }
      else vel = atura ? 0 : d < 7 ? 0 : d > 13 ? 3.4 : 1.5; } }
    if (vel && c) { const q = on ?? c.find((p, i) => i && p.distanceTo(s.pos) > 0.4) ?? dona.pos, v = q.clone().sub(s.pos).setY(0), l = v.length(); if (l > 0.05) { v.divideScalar(l); ctl.computeColliderMovement(col, { x: v.x * vel * DT, y: 0, z: v.z * vel * DT }, RAPIER.QueryFilterFlags.EXCLUDE_KINEMATIC); const m = ctl.computedMovement(), p = cos.translation(); cos.setNextKinematicTranslation({ x: p.x + m.x, y: 0.85, z: p.z + m.z }); } }
    mon.step(); const p = cos.translation(); s.pos.set(p.x, 0, p.z); s.vel = vel; s.cap.set(p.x, atura && !vel ? 0.95 : 1.55, p.z);
    dona.pas(DT, s); if (dona.estat === 'ninxol' && (nin += DT) > 14) { dona.surt(); nin = 0; }
  }
  return { t, fi: dona.estat === 'fi', girs: dona.girs, dmax, ...f };
}
const mon = nou(), bola = new RAPIER.Capsule(0.45, 0.32), I = { x: 0, y: 0, z: 0, w: 1 };
for (const [n, l] of [['el camí', CAMI.map((k) => k.p)], ['la ronda', RONDA], ['l’altra ombra', DOBLE], ...VOLTES.map((v, i) => ['la volta ' + i, [CAMI[v.de].p, ...v.per.map((k) => k.p), CAMI[v.a].p]])]) { const x = []; for (let i = 1; i < l.length; i++) for (let u = 0; u <= 1; u += 0.05) { const p = l[i - 1].clone().lerp(l[i], u); if (mon.intersectionWithShape({ x: p.x, y: 0.95, z: p.z }, I, bola)) x.push(`${(p.x / C).toFixed(1)},${(p.z / C).toFixed(1)}`); } mira(`${n}, lliure`, !x.length, x.slice(0, 6).join(' ')); }
mira('de la porta al pati i a la sortida', !!cami(SURT, CENTRE) && !!cami(CENTRE, PORTA)); console.log(`${CASES.length} barracons, ${TRASTOS.length} trastos de ${ALT_TRASTO} m`);
{ // quan la ronda mira, darrere dels bidons no es veu ningú ajupit, i dret sí
  const g = RONDA[RONDA_MIRA].clone().setY(1.5), t = TRASTOS.find((q) => Math.abs(q.x / C - 14.7) < 0.1 && q.z > 7 * C), p = new THREE.Vector3(t.x - 1.35, 0, t.z - 0.1); mira('la ronda: ajupida als bidons no la veu', !veuCap(mon, g, -Math.PI / 2, p.clone().setY(0.95), 26)); mira('la ronda: dreta sí', veuCap(mon, g, -Math.PI / 2, p.clone().setY(1.55), 26)); }
for (const [m, d] of [['prudent', 0], ['badoc', 0], ['corre', 0], ['prudent', 60]]) { const r = juga(m, d); mira(`seguir-la: ${m}${d ? `, ${d} s tard` : ''}`, r.fi && (m !== 'prudent' || r.vista <= 3), `${r.t.toFixed(0)} s · es gira ${r.girs} · l'ha vista ${r.vista} · mans de guix ${r.marques} · com a molt a ${r.dmax.toFixed(0)} m${m === 'prudent' ? r.on ?? '' : ''}`); }
console.log(errors ? `${errors} errors` : 'tot bé'); process.exit(errors ? 1 : 0);
