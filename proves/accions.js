/**
 * (1885) Mesura, acció per acció, si la mà arriba a la cosa: hi posa la protagonista al voltant, li fa fer el gest com amb la E (Bruna.acosta) i apunta a quina
 * distància queden els dits del punt (`falta`), quan (`quan`, s des que hi arriba), quant d'aire hi ha fins a la malla més propera (`aire`) i si el braç la travessa.
 * No fa l'acció: només el gest. S'executa dins del joc, en una part ja engegada (?terminal&inici=cabal, ?cisterna&inici=vestidors, ?presa&inici=bombes,
 * ?hangar&inici=bomba5, ?cabalfora, ?barri, ?inici=casa...), amb navegador.mjs: `js "$(cat proves/accions.js)"`, i quan `__sonda.fet`, `js "JSON.stringify(__sonda.files)"`.
 * `window.__nomes = ['id', ...]` abans, per fer-ne només unes quantes (la vall en té 75, i triga uns 2 s cadascuna).
 */
(async () => {
  const url = performance.getEntriesByType('resource').map(r => r.name).find(n => /three_webgpu\.js/.test(n)); const THREE = await import(url);
  const G = window.__terminal || window.__cisterna || window.__presa || window.__hangar || window.__barri || window.__cabal || window.__gris;      // (cada part deixa les seves coses aquí)
  const vall = G === window.__gris, guio = vall ? G.guio : null, accions = vall ? guio.accions : G.accions, sc = G.scene, mon = G.mon || G.zones?.mon || (G.bruna || G.vet).mon;
  const cos = (x) => G.vet ? (x.qui === 'iri' ? G.iri : G.vet) : G.bruna;
  const ray = (o, d, m, b) => { const h = mon.castRay({ origin: o, dir: d }, m, true, 8, undefined, b.col); return h ? h.timeOfImpact : null; };
  const nf = () => new Promise(r => requestAnimationFrame(r));
  const rc = new THREE.Raycaster();
  const punta = (b, c) => { const f = b.ossos.get(c + ' Finger22') || b.ossos.get(c + ' Finger21') || b.ossos.get(c + ' Finger2') || b.ossos.get(c + ' Hand'); return f.getWorldPosition(new THREE.Vector3()); };
  const visible = (o) => { for (let q = o; q; q = q.parent) if (!q.visible) return false; return true; };
  const R = window.__sonda = { fet: false, files: [], error: '' };
  const filtre = window.__nomes ? new Set(window.__nomes) : null;
  try { for (const x of accions) {
    if (filtre && !filtre.has(x.id)) continue;
    const b = cos(x), nom = typeof x.nom === 'function' ? (() => { try { return x.nom(); } catch { return '?'; } })() : x.nom, F = { id: x.id, nom, si: false };
    try { F.si = !!x.si(); } catch {}
    const on = x.on.y ? x.on : new THREE.Vector3(x.on.x, b.pos.y + 1.2, x.on.z);
    // on posar-se: 16 angles; terra ferm, res pel mig
    let mil = null; const abast = x.abast, r0 = Math.max(0.55, Math.min(abast * 0.85, 1.35));
    const bo = (k, r) => { const a = k / 24 * Math.PI * 2, px = on.x + Math.sin(a) * r, pz = on.z + Math.cos(a) * r; const t = ray({ x: px, y: on.y + 0.35, z: pz }, { x: 0, y: -1, z: 0 }, 2.6, b); if (t === null) return null; const fy = on.y + 0.35 - t, dy = on.y - fy; if (dy < -0.1 || dy > 2.3) return null;
      for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const h = ray({ x: px, y: fy + 0.7, z: pz }, { x: dx, y: 0, z: dz }, 0.27, b); if (h !== null) return null; }
      const d = { x: (on.x - px) / r, y: 0, z: (on.z - pz) / r }, h = ray({ x: px, y: fy + 1.2, z: pz }, d, r, b); return { px, pz, fy, lliure: h === null ? r : h, r }; };
    const cand = []; for (let k = 0; k < 24; k++) for (const r of [r0, r0 * 0.75]) { const c = bo(k, r); if (c) { cand.push({ k, ...c }); break; } }
    for (const c of cand) { const veins = cand.filter(q => Math.min(Math.abs(q.k - c.k), 24 - Math.abs(q.k - c.k)) <= 3).length; c.nota = veins + (c.lliure > c.r - 0.45 ? 4 : 0) + c.r; if (!mil || c.nota > mil.nota) mil = c; }
    if (!mil) { F.res = 'sense lloc'; R.files.push(F); continue; }
    // amb quins arguments es crida
    let arg = null; const si = x.si, fes = x.fes, al = b.allarga, ac = b.acosta, ve = b.vesI; b.teletransporta(new THREE.Vector3(mil.px, mil.fy + 0.02, mil.pz)); b.rumb = Math.atan2(on.x - mil.px, on.z - mil.pz); await nf(); await nf(); await nf();
    x.si = () => true; x.fes = () => {}; b.allarga = (p, f) => { arg = ['allarga', p.clone(), f, 0]; }; b.acosta = (p, _, d, f) => { arg = ['acosta', p.clone(), f, d]; }; b.vesI = (p) => { arg = ['vesI', p.clone(), '', 0]; };
    let ok; for (let k = 0; k < 14 && !arg; k++) { if (k) { G.veus?.avanca?.(); const f0 = performance.now(); while (performance.now() - f0 < 250) await nf(); if (Math.hypot(b.pos.x - mil.px, b.pos.z - mil.pz) > 0.3) b.teletransporta(new THREE.Vector3(mil.px, mil.fy + 0.02, mil.pz)); } try { if (vall) { guio.toca(x); ok = true; } else ok = G.toca(x.id); } catch (e) { F.err = String(e); } } delete b.allarga; delete b.acosta; delete b.vesI; x.si = si; x.fes = fes;
    if (!arg) { F.res = ok ? 'sense gest' : 'no es deixa tocar'; R.files.push(F); continue; }
    const p = arg[1], fam = arg[2]; F.com = arg[0]; F.fam = fam; F.p = p.toArray().map(v => +v.toFixed(2));
    if (arg[0] === 'vesI') { F.res = 'camina fins al lloc'; R.files.push(F); continue; }
    F.gest = b.triaGesto(p, fam) || '(IK)'; const h0 = p.y - b.pos.y; F.h = +h0.toFixed(2);
    // les de `id` no hi caminen: ho fa la E, amb acosta fins a min(0,7, abast/2)
    let t0 = null; const d = vall ? arg[3] : Math.min(0.7, x.abast * 0.5), g0 = b.rumb; if (vall && arg[0] === 'allarga') { b.allarga(p, fam); t0 = performance.now(); } else { const al0 = b.allarga; b.allarga = function (...a) { delete b.allarga; t0 = performance.now(); return al0.apply(b, a); }; b.acosta(p, () => {}, d, fam); }
    const ini = performance.now(); while (t0 === null && performance.now() - ini < 3000) await nf(); F.camina = +(((t0 ?? performance.now()) - ini) / 1000).toFixed(2); if (t0 === null) { F.res = 'no hi arriba'; R.files.push(F); b.anar = null; continue; }
    F.dist = +Math.hypot(p.x - b.pos.x, p.z - b.pos.z).toFixed(2); let mi = { d: 9 };
    while (performance.now() - t0 < 700) { await nf(); for (const c of ['R', 'L']) { const q = punta(b, c), dd = q.distanceTo(p); if (dd < mi.d - 0.004) mi = { d: dd, t: (performance.now() - t0) / 1000, q, c, s: b.ossos.get(c + ' UpperArm').getWorldPosition(new THREE.Vector3()) }; } }
    F.falta = +mi.d.toFixed(2); F.quan = +mi.t.toFixed(2); F.ma = mi.c;
    if (F.gest !== 'mira') { const obj = []; sc.traverse(o => { if (o.isMesh && !o.isSkinnedMesh && !o.isInstancedMesh && visible(o) && o.geometry?.attributes?.position) { let q = o; while (q && q !== b.grup) q = q.parent; if (!q) { if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere(); const s = o.geometry.boundingSphere.clone().applyMatrix4(o.matrixWorld); if (s.center.distanceTo(mi.q) < s.radius + 0.8) obj.push(o); } } });
      // la superfície més a prop de la punta dels dits (26 direccions)
      let near = 9, qui = ''; for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (let k = -1; k <= 1; k++) if (i || j || k) { const dir = new THREE.Vector3(i, j, k).normalize(); rc.set(mi.q, dir); rc.far = Math.min(near, 0.8); const h = rc.intersectObjects(obj, false)[0]; if (h && h.distance < near) { near = h.distance; qui = h.object.name || h.object.parent?.name || h.object.material?.name || '?'; } }
      const dir = mi.q.clone().sub(mi.s), l = dir.length(); rc.set(mi.s, dir.normalize()); rc.far = l; const h = rc.intersectObjects(obj, false)[0]; F.aire = near > 5 ? '>0.8' : +near.toFixed(2); F.objecte = qui; F.travessa = h ? +(l - h.distance).toFixed(2) : 0; }
    b.gesto = null; b.gest.t = 1; R.files.push(F);
  } } catch (e) { R.error = String(e.stack || e); }
  R.fet = true;
})(); 'engegada'
