/// <reference lib="webworker" />
/**
 * Baixa un tros del terreny i en fa la geometria de cada LOD, fora del fil principal: el joc només ha de pujar-la a la GPU.
 * Cada LOD té una faldilla (una vora que baixa) perquè no es vegin forats entre trossos de LOD diferents.
 */
export interface Peticio { i: number; j: number; url: string; m: number; base: number; escala: number; lods: number[] }
export interface GeoLod { pos: Float32Array; nor: Float32Array; idx: Uint16Array | Uint32Array }
export interface Resposta { i: number; j: number; alcades: Float32Array; lods: GeoLod[]; error?: string }

const ctx = self as unknown as DedicatedWorkerGlobalScope;

ctx.onmessage = async (e: MessageEvent<Peticio>) => {
  const { i, j, url, m, base, escala, lods } = e.data;
  try {
    const r = await fetch(url);
    if (!r.ok) throw new Error(`${r.status} ${url}`);
    const crus = new Uint16Array(await r.arrayBuffer()), V = m + 2;
    const tot = new Float32Array(V * V);
    for (let k = 0; k < tot.length; k++) tot[k] = base + crus[k] * escala;
    // alçades sense vora (m×m), per a la física i l'herba
    const alcades = new Float32Array(m * m);
    for (let v = 0; v < m; v++) for (let u = 0; u < m; u++) alcades[v * m + u] = tot[(v + 1) * V + u + 1];
    const H = (u: number, v: number) => tot[(v + 1) * V + u + 1];   // u, v de -1 a m
    const geos = lods.map((pas) => lod(H, m, pas));
    const transfer: Transferable[] = [alcades.buffer];
    for (const g of geos) transfer.push(g.pos.buffer, g.nor.buffer, g.idx.buffer);
    ctx.postMessage({ i, j, alcades, lods: geos } satisfies Resposta, transfer);
  } catch (err) {
    ctx.postMessage({ i, j, alcades: new Float32Array(0), lods: [], error: String(err) } satisfies Resposta);
  }
};

function lod(H: (u: number, v: number) => number, m: number, pas: number): GeoLod {
  const n = (m - 1) / pas + 1, vora = 4 * (n - 1);
  const total = n * n + vora;
  const pos = new Float32Array(total * 3), nor = new Float32Array(total * 3);
  const normal = (u: number, v: number, o: number) => {
    // diferències centrals amb el pas del LOD (així les normals no fan pessigolles de lluny)
    const d = Math.max(1, pas);
    const hx = H(Math.min(m, u + d), v) - H(Math.max(-1, u - d), v), hz = H(u, Math.min(m, v + d)) - H(u, Math.max(-1, v - d));
    const dx = Math.min(m, u + d) - Math.max(-1, u - d), dz = Math.min(m, v + d) - Math.max(-1, v - d);
    let x = -hx / dx, y = 1, z = -hz / dz; const l = Math.hypot(x, y, z); x /= l; y /= l; z /= l;
    nor[o] = x; nor[o + 1] = y; nor[o + 2] = z;
  };
  let k = 0;
  for (let b = 0; b < n; b++) for (let a = 0; a < n; a++, k++) {
    const u = a * pas, v = b * pas;
    pos[k * 3] = u; pos[k * 3 + 1] = H(u, v); pos[k * 3 + 2] = v; normal(u, v, k * 3);
  }
  // la faldilla: la vora, repetida i enfonsada
  const caiguda = 3 + pas * 5, voraIdx: number[] = [];      // (a les crestes, entre LOD diferents, la diferència passa de 10 m: amb menys, s'hi veia el cel en punts blancs; 1529)
  const perim: [number, number][] = [];
  for (let a = 0; a < n - 1; a++) perim.push([a, 0]);
  for (let b = 0; b < n - 1; b++) perim.push([n - 1, b]);
  for (let a = n - 1; a > 0; a--) perim.push([a, n - 1]);
  for (let b = n - 1; b > 0; b--) perim.push([0, b]);
  for (const [a, b] of perim) {
    const s = b * n + a; voraIdx.push(s);
    pos[k * 3] = pos[s * 3]; pos[k * 3 + 1] = pos[s * 3 + 1] - caiguda; pos[k * 3 + 2] = pos[s * 3 + 2];
    nor[k * 3] = nor[s * 3]; nor[k * 3 + 1] = nor[s * 3 + 1]; nor[k * 3 + 2] = nor[s * 3 + 2]; k++;
  }
  const tris = (n - 1) * (n - 1) * 2 + vora * 4;
  const idx = total > 65535 ? new Uint32Array(tris * 3) : new Uint16Array(tris * 3);
  let t = 0;
  for (let b = 0; b < n - 1; b++) for (let a = 0; a < n - 1; a++) {
    const p = b * n + a, y = (q: number) => pos[q * 3 + 1];
    // (1529) de lluny, la diagonal que segueix el relleu (la de menys desnivell): amb una de fixa, les crestes que van de biaix feien dents de
    // serra. De prop (LOD 0) es queda la fixa, la mateixa que fa servir alcada() per als peus
    if (pas > 1 && Math.abs(y(p) - y(p + n + 1)) < Math.abs(y(p + 1) - y(p + n))) {
      idx[t++] = p; idx[t++] = p + n + 1; idx[t++] = p + 1;
      idx[t++] = p; idx[t++] = p + n; idx[t++] = p + n + 1;
    } else {
      idx[t++] = p; idx[t++] = p + n; idx[t++] = p + 1;
      idx[t++] = p + 1; idx[t++] = p + n; idx[t++] = p + n + 1;
    }
  }
  for (let q = 0; q < vora; q++) {
    const s0 = voraIdx[q], s1 = voraIdx[(q + 1) % vora], f0 = n * n + q, f1 = n * n + ((q + 1) % vora);
    // (totes dues cares: així no cal saber cap on mira cada costat)
    idx[t++] = s0; idx[t++] = f0; idx[t++] = s1;
    idx[t++] = s1; idx[t++] = f0; idx[t++] = f1;
    idx[t++] = s0; idx[t++] = s1; idx[t++] = f0;
    idx[t++] = s1; idx[t++] = f1; idx[t++] = f0;
  }
  return { pos, nor, idx: idx.subarray(0, t) as Uint16Array | Uint32Array };
}
