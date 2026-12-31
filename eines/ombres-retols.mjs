/**
 * Treu de la llum cuita (<atles>_l i _o .webp) i del color (<atles>.webp, que porta la brutícia dels racons; el _d és el dibuixat, i no) l'ombra que hi han deixat les lletres catalanes dels rètols: sense les lletres a sobre s'hi llegien igualment,
 * i traduint el joc es veurien les dues llengües alhora (1852). De cada rètol se sap on era cada lletra (llocs.json i la lletra de lletra.json); el tros de
 * paret de sota i de la vora es torna a omplir amb la llum del voltant. Ho crida retols.mjs just després de treure les lletres d'un model acabat de coure.
 */
const E = 1e-4;
/** Els triangles de les lletres de `text`, en el pla del rètol (com `escriu` a src/gris/retols.ts). */
function glifs(text, d, lletres) {
  const esp = (d.espai ?? 1) * E * d.mida, cs = [...text].map((c) => lletres[c] ?? lletres['?']), out = []; let x = -cs.reduce((s, c) => s + c[0] * esp, 0) / 2;
  for (const [av, p, tris] of cs) { for (let k = 0; k < tris.length; k += 3) out.push([0, 1, 2].flatMap((q) => [x + p[tris[k + q] * 2] * E * d.mida, (p[tris[k + q] * 2 + 1] + lletres[''][0]) * E * d.mida])); x += av * esp; }
  return out;
}
/** Els punts d'una graella que cauen en un triangle (o a menys de `marge`): f(i, j, a, b, c), amb les coordenades baricèntriques. */
function omple([ax, ay, bx, by, cx, cy], W, H, marge, f) {
  const det = (bx - ax) * (cy - ay) - (cx - ax) * (by - ay); if (Math.abs(det) < 1e-12) return;
  const lb = Math.hypot(cx - ax, cy - ay) / Math.abs(det) * marge, lc = Math.hypot(bx - ax, by - ay) / Math.abs(det) * marge, la = Math.hypot(cx - bx, cy - by) / Math.abs(det) * marge;
  for (let j = Math.max(0, Math.floor(Math.min(ay, by, cy) - marge)); j <= Math.min(H - 1, Math.ceil(Math.max(ay, by, cy) + marge)); j++) for (let i = Math.max(0, Math.floor(Math.min(ax, bx, cx) - marge)); i <= Math.min(W - 1, Math.ceil(Math.max(ax, bx, cx) + marge)); i++) {
    const X = i + 0.5 - ax, Y = j + 0.5 - ay, b = (X * (cy - ay) - Y * (cx - ax)) / det, c = (Y * (bx - ax) - X * (by - ay)) / det, a = 1 - b - c; if (a >= -la && b >= -lb && c >= -lc) f(i, j, a, b, c);
  }
}

/** Els punts de l'atles (w × h) que són paret a sota o a la vora del rètol: on, x, y i g (quant són enrere de les lletres). `geos`: { P, U, I } de la malla, en coordenades del model. */
export function paret(d, geos, w, h) {
  const [ax, ay, az, bx, by, bz, cx, cy, cz, ox, oy, oz] = d.m, inv = [[ax, ay, az], [bx, by, bz], [cx, cy, cz]].map((v) => { const q = v[0] ** 2 + v[1] ** 2 + v[2] ** 2; return v.map((x) => x / q); });
  const [x0, y0, , x1, y1, z1] = d.caixa, M = d.mida * 0.9, q = d.relleu, sota = Math.max(0.08, d.mida * 0.3), vist = new Map();
  const alt = q ? (X, Y) => { const [nx, ny] = q.n, a = Math.min(1, Math.max(0, (X - q.x[0]) / (q.x[1] - q.x[0]))) * (nx - 1), b = Math.min(1, Math.max(0, (Y - q.y[0]) / (q.y[1] - q.y[0]))) * (ny - 1); return q.h[Math.round(b) * nx + Math.round(a)]; } : () => z1;
  for (const { P, U, I } of geos) for (let k = 0; k < I.length; k += 3) {
    const L = [0, 1, 2].map((e) => { const i = I[k + e] * 3, p = [P[i] - ox, P[i + 1] - oy, P[i + 2] - oz]; return inv.map((v) => v[0] * p[0] + v[1] * p[1] + v[2] * p[2]); });
    if (Math.max(L[0][0], L[1][0], L[2][0]) < x0 - M || Math.min(L[0][0], L[1][0], L[2][0]) > x1 + M || Math.max(L[0][1], L[1][1], L[2][1]) < y0 - M || Math.min(L[0][1], L[1][1], L[2][1]) > y1 + M) continue;
    const u = [1, 2].map((e) => L[e].map((v, r) => v - L[0][r])), n = [u[0][1] * u[1][2] - u[0][2] * u[1][1], u[0][2] * u[1][0] - u[0][0] * u[1][2], u[0][0] * u[1][1] - u[0][1] * u[1][0]], l = Math.hypot(...n); if (!(l > 0) || n[2] / l < 0.7) continue;
    omple([0, 1, 2].flatMap((e) => [U[I[k + e] * 2] * w, U[I[k + e] * 2 + 1] * h]), w, h, 1.5, (i, j, a, b, c) => {
      const x = a * L[0][0] + b * L[1][0] + c * L[2][0], y = a * L[0][1] + b * L[1][1] + c * L[2][1], z = a * L[0][2] + b * L[1][2] + c * L[2][2], g = alt(x, y) - z;
      if (x < x0 - M || x > x1 + M || y < y0 - M || y > y1 + M || g > sota || g < (q ? -0.02 : 1e-4)) return;
      const on = j * w + i, dins = Math.min(a, b, c); if (!(vist.get(on)?.dins >= dins)) vist.set(on, { on, x, y, g, dins });
    });
  }
  return [...vist.values()];
}

/** Les lletres d'un altre rètol `o` del mateix lloc (una altra línia del mateix cartell), en el pla de `d`; res, si no hi són a prop. */
export function vei(d, o, textos, lletres) {
  const [ax, ay, az, bx, by, bz, cx, cy, cz, ox, oy, oz] = d.m, inv = [[ax, ay, az], [bx, by, bz], [cx, cy, cz]].map((v) => { const q = v[0] ** 2 + v[1] ** 2 + v[2] ** 2; return v.map((x) => x / q); }), m = o.m, a = (x, y) => { const p = [m[0] * x + m[3] * y + m[9] - ox, m[1] * x + m[4] * y + m[10] - oy, m[2] * x + m[5] * y + m[11] - oz]; return inv.map((v) => v[0] * p[0] + v[1] * p[1] + v[2] * p[2]); };
  if (Math.abs(a(0, 0)[2]) > 0.08 || m[6] * cx + m[7] * cy + m[8] * cz < 0.95 * Math.hypot(m[6], m[7], m[8]) * Math.hypot(cx, cy, cz)) return [];
  return textos.flatMap((t) => glifs(t, o, lletres)).map((t) => [0, 2, 4].flatMap((k) => a(t[k], t[k + 1]).slice(0, 2)));
}

/** Torna a omplir, a `im` (dades, w, h, canals), el que hi ha sota les lletres i a la seva ombra. `textos`: el d'ara i, si s'han canviat després de coure, els d'abans; `veins`: les
 *  lletres dels altres rètols del mateix cartell (vei), que tampoc no valen com a llum bona; `color`: és la textura de color, no la de llum; `clar`: si les lletres també hi poden haver deixat claror (el color de la guarda).
 *  Torna quants punts ha tocat i quant es notaven les lletres. */
export function esborra(d, textos, lletres, punts, im, veins = [], color = false, clar = false) {
  const { data, n } = im, res = { tocats: 0, nota: 0 }; if (punts.length < 12) return res;
  const [x0, y0, , x1, y1] = d.caixa, M = d.mida * 0.9, minim = (f) => punts.reduce((s, p) => Math.min(s, f(p)), Infinity), maxim = (f) => punts.reduce((s, p) => Math.max(s, f(p)), -Infinity);
  // una graella al pla del rètol: a quina distància queda cada lloc de les lletres
  const fi = d.mida / 40, W = Math.ceil((x1 - x0 + 2 * M) / fi) + 1, H = Math.ceil((y1 - y0 + 2 * M) / fi) + 1, X = (x) => (x - x0 + M) / fi, Y = (y) => (y - y0 + M) / fi;
  const D = new Float32Array(W * H).fill(1e6); for (const t of [...textos.flatMap((t) => glifs(t, d, lletres)), ...veins]) omple(t.map((v, i) => (i % 2 ? Y(v) : X(v))), W, H, 0.3, (i, j) => { D[j * W + i] = 0; });
  for (const [de, a, s] of [[0, H, 1], [H - 1, -1, -1]]) for (let j = de; j !== a; j += s) for (let i = s > 0 ? 0 : W - 1; i >= 0 && i < W; i += s) { let v = D[j * W + i]; for (const [p, r, c] of [[-s, 0, 1], [0, -s, 1], [-s, -s, 1.414], [s, -s, 1.414]]) { const I = i + p, J = j + r; if (I >= 0 && I < W && J >= 0 && J < H) v = Math.min(v, D[J * W + I] + c); } D[j * W + i] = v; }
  // només el que es veu de cara (no el que hi ha a l'altra banda de la planxa), i de la mateixa fondària que el que hi ha just darrere de les lletres
  // (un punt queda amagat si n'hi ha un altre al costat clarament més endavant; en una canonada, els del costat també ho són una mica)
  const prop = 1.6 * Math.sqrt((x1 - x0 + 2 * M) * (y1 - y0 + 2 * M) / punts.length), cases = new Map(), casa = (x, y) => Math.floor((x - x0 + M) / prop) + Math.floor((y - y0 + M) / prop) * 1e4;
  for (const p of punts) { p.i = Math.min(W - 1, Math.max(0, Math.floor(X(p.x)))); p.j = Math.min(H - 1, Math.max(0, Math.floor(Y(p.y)))); p.d = D[p.j * W + p.i] * fi; const k = casa(p.x, p.y); if (cases.has(k)) cases.get(k).push(p); else cases.set(k, [p]); }
  const gruix = Math.min(0.006, Math.max(0.0008, d.mida * 0.08));      // (les etiquetes petites són fines)
  const amagat = (p) => { for (const a of [-1, 0, 1]) for (const b of [-1, 0, 1]) for (const q of cases.get(casa(p.x, p.y) + a + b * 1e4) ?? []) if (p.g - q.g > gruix) { const l = Math.hypot(p.x - q.x, p.y - q.y); if (l < prop && p.g - q.g > gruix + 1.1 * l) return true; } return false; };
  let S = punts.filter((p) => !amagat(p)); const sota = S.filter((p) => p.d < d.mida * 0.05).map((p) => p.g).sort((a, b) => a - b); if (!sota.length) return res;
  const g0 = sota[sota.length * 0.03 | 0] - (d.relleu ? 0.02 : Math.min(0.005, gruix)), g1 = sota[Math.min(sota.length - 1, sota.length * 0.97 | 0)] + (d.relleu ? 0.02 : Math.min(0.005, gruix)); S = S.filter((p) => p.g > g0 && p.g < g1); if (S.length < (color ? 100 : 60)) return res;      // (tan pocs punts, no es pot saber què és paret)
  const area = new Set(S.map((p) => casa(p.x, p.y))).size * prop ** 2, punt = Math.sqrt(area / S.length); if (punt > d.mida * 0.45) return res;      // (lletres de menys de tres punts d'alt: no s'hi llegeix res)
  // omplir: la mitjana dels punts que valen, primer els de prop i, on no n'hi ha, cada cop més lluny (una piràmide)
  const omplert = (bons, val, llis) => {
    const nivells = [{ W, H, v: new Float32Array(W * H), p: new Float32Array(W * H) }]; for (const p of bons) { const k = p.j * W + p.i; nivells[0].p[k]++; nivells[0].v[k] += val(p); }
    while (nivells.at(-1).W > 1 || nivells.at(-1).H > 1) { const a = nivells.at(-1), b = { W: Math.ceil(a.W / 2), H: Math.ceil(a.H / 2) }; b.p = new Float32Array(b.W * b.H); b.v = new Float32Array(b.W * b.H); for (let j = 0; j < a.H; j++) for (let i = 0; i < a.W; i++) { const q = (j >> 1) * b.W + (i >> 1); b.p[q] += a.p[j * a.W + i]; b.v[q] += a.v[j * a.W + i]; } nivells.push(b); }
    const llegeix = (N, x, y) => { const X = Math.min(N.W - 1, Math.max(0, x)), Y = Math.min(N.H - 1, Math.max(0, y)), i = Math.floor(X), j = Math.floor(Y), I = Math.min(N.W - 1, i + 1), J = Math.min(N.H - 1, j + 1), u = X - i, v = Y - j; let s = 0, p = 0; for (const [a, b, k] of [[i, j, (1 - u) * (1 - v)], [I, j, u * (1 - v)], [i, J, (1 - u) * v], [I, J, u * v]]) { const q = b * N.W + a; s += N.v[q] * k; p += N.p[q] * k; } return [s, p]; };
    const val0 = (i, j) => { let s = 0, t = 0, x = i, y = j, q = 1; for (const N of nivells) { const [a, b] = llegeix(N, x, y); s += a * q; t += b * q; q *= t > 2 * q ? 0.08 : 0.4; x = (x - 0.5) / 2; y = (y - 0.5) / 2; } return s / t; };
    if (!llis) return (p) => val0(p.i, p.j);
    // i després, com una tela estirada entre els punts bons: el forat lliga amb el que té just al voltant, i no s'hi veu cap vora
    const f = new Float32Array(W * H), fix = nivells[0].p; for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const k = j * W + i; f[k] = fix[k] ? nivells[0].v[k] / fix[k] : val0(i, j); }
    for (let t = 0; t < 80; t++) for (let r = 0; r < 2; r++) for (let j = 0; j < H; j++) for (let i = (j + r) & 1; i < W; i += 2) { const k = j * W + i; if (fix[k]) continue; const m = (f[i ? k - 1 : k + 1] + f[i < W - 1 ? k + 1 : k - 1] + f[j ? k - W : k + W] + f[j < H - 1 ? k + W : k - W]) / 4; f[k] += 1.7 * (m - f[k]); }
    return (p) => f[p.j * W + p.i];
  };
  const med = (L) => L.sort((a, b) => a - b)[L.length >> 1], pas = Math.max(punt * 0.5, d.mida * 0.025);
  // un canal (o el que digui `val`): on arriba l'ombra, quant es nota i de què s'ha d'omplir; null si no se n'hi veu
  const mira = (val, minim) => {
    let lluny = S.filter((p) => p.d > Math.max(punt * 2, d.mida * 0.35)); if (lluny.length < 8) lluny = S.filter((p) => p.d > punt); if (lluny.length < 8) return null;
    // (una ratlla pintada o un cargol a prop no són el color de la paret)
    // (a la llum no hi ha ratlles pintades, i d'un costat a l'altre canvia més)
    const net = (L) => { const q = med(L.map(val)), a = Math.max(color ? 14 : 40, 5 * med(L.map((p) => Math.abs(val(p) - q)))), r = L.filter((p) => Math.abs(val(p) - q) <= a); return r.length < 8 ? L : r; };
    // quant s'aparta cada punt del seu voltant de lluny, segons la distància a les lletres: així no hi compta que la paret sigui més clara d'un costat
    const nl = net(lluny), f0 = omplert(nl, val), B = [], quins = new Set(nl); for (const p of S) { if (p.d > d.mida * 0.35 && !quins.has(p)) continue; const b = B[p.d / pas | 0] ??= [0, 0]; b[0] += val(p) - f0(p); b[1]++; }
    const m = (de, a) => { let s = 0, t = 0; for (let k = Math.floor(de / pas); k <= Math.max(Math.floor(de / pas), Math.ceil(a / pas) - 1); k++) if (B[k]) { s += B[k][0]; t += B[k][1]; } return t ? s / t : NaN; };
    const fons = m(d.mida * 0.35, d.mida * 0.6 + punt), nota = (Number.isFinite(fons) ? fons : 0) - m(0, pas); const embolic = !clar && nota < -2 * minim; if (!embolic && !((clar ? Math.abs(nota) : nota) >= minim)) return null;      // (molt més clar a sota: és a cavall de dues pintures, i no es pot mesurar)
    // (fins on deixa d'aclarir-se: més enllà ja hi pot haver una biga o la vora del cartell)
    let R = embolic ? punt + d.mida * 0.08 : Math.max(punt * 1.2, d.mida * 0.04); while (!embolic && R < d.mida * 0.3 && Math.abs(m(R + pas, R + 2.5 * pas) - m(R, R + pas)) > Math.max(0.8, Math.abs(nota) * 0.025)) R += pas;
    let bons = S.filter((p) => p.d > R && (!embolic || p.d < R + d.mida * 0.25)); if (bons.length < 8) bons = S.filter((p) => p.d > (R = punt)); if (bons.length < 8) return null; res.nota = Math.max(res.nota, Math.abs(nota));
    const nets = net(bons), f = omplert(nets, val, true); return { R, f, nota, nets, quant: (p) => Math.min(1, Math.max(0, 1 - (p.d - R) / (R * 0.3))), 
      // fora de les lletres, com a molt el doble del que és fosca l'ombra a aquella distància: el que hi hagi de més és d'una taca, d'una biga o d'una altra pintura
      sostre: (p, nou) => { const q = p.d - punt * 0.75 - d.mida * 0.025; return q < 0 || embolic ? Infinity : 1.08 + 2 * (Math.max(1, nou / Math.max(1, nou + m(q, q) - (fons || 0))) - 1); } };
  };
  const toca = (p) => { if (!p.fet) { p.fet = true; res.tocats++; } };
  if (color) {
    // el color: es decideix un sol cop per als tres canals, i on la paret és d'una altra pintura que la del voltant només s'aclareix (que no canviï de to)
    const llum = (p) => 0.3 * data[p.on * n] + 0.59 * data[p.on * n + 1] + 0.11 * data[p.on * n + 2], o = mira(llum, 0.03 * med(S.map(llum)) + 0.5); if (!o) return res;
    const F = [0, 1, 2].map((c) => omplert(o.nets, (p) => data[p.on * n + c], true)), nous = [];
    for (const p of S) {
      if (p.d > o.R * 1.3) continue; const v = Math.max(1, llum(p)), nou = Math.max(1, o.f(p)), k = Math.min(o.sostre(p, nou), nou / v); if (!(clar || k > 1)) continue;
      const fons = F.map((f) => f(p)), lluny = Math.max(...fons.map((x, c) => Math.abs(x / nou - data[p.on * n + c] / v))), w = Math.min(1, Math.max(0, (0.5 - lluny) / 0.2)) * Math.min(1, k * v / nou);
      nous.push([p, fons.map((x, c) => { const a = data[p.on * n + c]; return Math.min(255, Math.max(0, Math.round(a + (a * k * (1 - w) + x * k * v / nou * w - a) * o.quant(p)))); })]);
    }
    for (const [p, v] of nous) { for (let c = 0; c < 3; c++) data[p.on * n + c] = v[c]; toca(p); }
    return res;
  }
  // (una llum grisa, amb els tres canals iguals, s'arregla un sol cop)
  const gris = n >= 3 && S.every((p) => Math.abs(data[p.on * n] - data[p.on * n + 1]) < 4 && Math.abs(data[p.on * n] - data[p.on * n + 2]) < 4);
  for (let c = 0; c < (gris ? 1 : n); c++) {
    const o = mira((p) => data[p.on * n + c], 1.5); if (!o) continue;
    for (const p of S) { if (p.d > o.R * 1.3) continue; const v = data[p.on * n + c], tot = o.f(p), nou = Math.min(tot, Math.max(1, v) * o.sostre(p, tot)); if (nou <= v) continue; const val = Math.round(v + (nou - v) * o.quant(p)); for (let q = c; q <= (gris ? 2 : c); q++) data[p.on * n + q] = val; toca(p); }
  }
  return res;
}

/** Una vista del tros de paret, com es veu de cara (per mirar-ho). */
export function vista(d, punts, im, ample = 360) {
  const { data, n } = im, [x0, y0, , x1, y1] = d.caixa, M = d.mida * 0.9, W = ample, H = Math.max(8, Math.round(ample * (y1 - y0 + 2 * M) / (x1 - x0 + 2 * M))), o = Buffer.alloc(W * H * 3), ple = new Uint8Array(W * H);
  const pas = Math.sqrt((x1 - x0 + 2 * M) * (y1 - y0 + 2 * M) / Math.max(1, punts.length)) / (x1 - x0 + 2 * M) * W, r = Math.ceil(pas * 0.7);
  for (const p of punts) { const X = (p.x - x0 + M) / (x1 - x0 + 2 * M) * W, Y = (1 - (p.y - y0 + M) / (y1 - y0 + 2 * M)) * H; for (let j = Math.max(0, Math.floor(Y - r)); j < Math.min(H, Y + r); j++) for (let i = Math.max(0, Math.floor(X - r)); i < Math.min(W, X + r); i++) { const k = j * W + i, q = 255 - Math.min(254, Math.hypot(i - X, j - Y) * 20); if (q <= ple[k]) continue; ple[k] = q; for (let c = 0; c < 3; c++) o[k * 3 + c] = data[p.on * n + Math.min(c, n - 1)]; } }
  return { data: o, W, H };
}
