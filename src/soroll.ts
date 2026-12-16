/** Soroll simplex 2D (de Stefan Gustavson, domini públic) i els fbm que en surten. Sense dependències: el fan servir el
 *  forn del món (eines/cou-mon.ts) i, si cal, el joc. */
const F2 = 0.5 * (Math.sqrt(3) - 1), G2 = (3 - Math.sqrt(3)) / 6;
const grad = [[1, 1], [-1, 1], [1, -1], [-1, -1], [1, 0], [-1, 0], [0, 1], [0, -1]];

export function simplex(seed = 1): (x: number, y: number) => number {
  const p = new Uint8Array(512), perm = new Uint8Array(256);
  for (let i = 0; i < 256; i++) perm[i] = i;
  let s = seed * 2654435761 >>> 0;
  const rnd = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
  for (let i = 255; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [perm[i], perm[j]] = [perm[j], perm[i]]; }
  for (let i = 0; i < 512; i++) p[i] = perm[i & 255];
  return (xin, yin) => {
    const s2 = (xin + yin) * F2, i = Math.floor(xin + s2), j = Math.floor(yin + s2), t = (i + j) * G2;
    const x0 = xin - (i - t), y0 = yin - (j - t), i1 = x0 > y0 ? 1 : 0, j1 = x0 > y0 ? 0 : 1;
    const x1 = x0 - i1 + G2, y1 = y0 - j1 + G2, x2 = x0 - 1 + 2 * G2, y2 = y0 - 1 + 2 * G2, ii = i & 255, jj = j & 255;
    let n = 0;
    const c = (x: number, y: number, g: number) => { let t = 0.5 - x * x - y * y; if (t < 0) return 0; t *= t; const q = grad[g & 7]; return t * t * (q[0] * x + q[1] * y); };
    n += c(x0, y0, p[ii + p[jj]]); n += c(x1, y1, p[ii + i1 + p[jj + j1]]); n += c(x2, y2, p[ii + 1 + p[jj + 1]]);
    return 70 * n;   // aproximadament [-1, 1]
  };
}

export function fbm(n: (x: number, y: number) => number, x: number, y: number, oct: number, lac = 2, gain = 0.5): number {
  let a = 1, f = 1, s = 0, norm = 0;
  for (let i = 0; i < oct; i++) { s += a * n(x * f, y * f); norm += a; a *= gain; f *= lac; }
  return s / norm;
}

export function ridged(n: (x: number, y: number) => number, x: number, y: number, oct: number): number {
  let a = 1, f = 1, s = 0, norm = 0, w = 1;
  for (let i = 0; i < oct; i++) { let v = 1 - Math.abs(n(x * f, y * f)); v *= v * w; w = Math.min(1, v * 2); s += a * v; norm += a; a *= 0.5; f *= 2.1; }
  return s / norm;
}

export const smooth = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;
