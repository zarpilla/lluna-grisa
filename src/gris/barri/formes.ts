/**
 * El barri del personal de Cabal (tasca 1691): on és cada cosa i els seus cossos. Una graella de cel·les de 3 m: les que toca un carrer són buides i la
 * resta són barracons. x cap a llevant, z cap al sud. No depèn de la pàgina: també ho fa servir la prova (proves/barri.mjs).
 */
import * as THREE from 'three/webgpu';
import RAPIER from '@dimforge/rapier3d-compat';

export const C = 3;
type P2 = [number, number];
/** El centre d'una cel·la (o d'un punt entre cel·les), en metres. */
export const cel = (c: number, f: number, y = 0): THREE.Vector3 => new THREE.Vector3(c * C, y, f * C);
/** Els carrers, de cantonada a cantonada (columna, fila). Els tres primers grups: el camí d'ella, les dreceres i els racons. */
const CARRERS: P2[][] = [
  [[1, 1], [7, 1], [7, 4], [3, 4], [3, 8], [9, 8], [9, 12], [14, 12], [14, 7], [18, 7], [18, 2], [23, 2], [23, 12], [18, 12]],
  [[7, 4], [11, 4], [11, 8], [9, 8]], [[3, 8], [1, 8], [1, 12], [9, 12]], [[14, 7], [14, 2], [18, 2]],
  [[18, 7], [20, 7], [20, 10], [23, 10]], [[16, 7], [16, 6]], [[18, 12], [18, 14]],
];
/** El pati del final: tres per tres, sense cap finestra. */
export const PATI = { x0: 17, x1: 19, z0: 11, z1: 13 };
export const COLS = 25, FILES = 16;
const clau = (c: number, f: number) => c + f * 100;
export const BUIT: Set<number> = new Set();
for (const l of CARRERS) for (let i = 1; i < l.length; i++) { let [c, f] = l[i - 1]; const [d, g] = l[i]; BUIT.add(clau(c, f)); while (c !== d || f !== g) { c += Math.sign(d - c); f += Math.sign(g - f); BUIT.add(clau(c, f)); } }
for (let c = PATI.x0; c <= PATI.x1; c++) for (let f = PATI.z0; f <= PATI.z1; f++) BUIT.add(clau(c, f));
export const buit = (c: number, f: number): boolean => BUIT.has(clau(c, f));
export const alPati = (c: number, f: number): boolean => c >= PATI.x0 && c <= PATI.x1 && f >= PATI.z0 && f <= PATI.z1;
/** El pas cobert: cel·les amb sostre i sense cap llum. */
export const cobert = (c: number, f: number): boolean => c === 23 && f >= 4 && f <= 8;

/** Els barracons: les cel·les plenes que toquen un carrer (o una que en toca), ajuntades en rectangles. */
export interface Casa { c0: number; f0: number; c1: number; f1: number; h: number; tipus: number }
export const CASES: Casa[] = (() => {
  const ple = (c: number, f: number) => c >= -1 && f >= -1 && c <= COLS && f <= FILES && !buit(c, f), fet = new Set<string>(), r: Casa[] = []; let n = 0;
  for (let f = -1; f <= FILES; f++) for (let c = -1; c <= COLS; c++) {
    if (!ple(c, f) || fet.has(`${c},${f}`)) continue; const lliure = (x: number, y: number) => ple(x, y) && !fet.has(`${x},${y}`);
    const maxW = 2 + (n * 7) % 3, maxH = 1 + (n * 5) % 3; let c1 = c, f1 = f; while (c1 - c + 1 < maxW && lliure(c1 + 1, f)) c1++;
    baix: while (f1 - f + 1 < maxH) { for (let x = c; x <= c1; x++) if (!lliure(x, f1 + 1)) break baix; f1++; }
    for (let x = c; x <= c1; x++) for (let y = f; y <= f1; y++) fet.add(`${x},${y}`);
    r.push({ c0: c, f0: f, c1, f1, h: [3.4, 5.8, 4.6, 5.8, 3.4, 4.6][n % 6], tipus: n % 3 }); n++;
  }
  return r;
})();
/** Les parets que donen a un carrer: el punt a terra, cap on miren i què hi ha. */
export interface Paret { c: number; f: number; x: number; z: number; nx: number; nz: number; h: number; casa: number; pati: boolean }
export const PARETS: Paret[] = CASES.flatMap((k, casa) => { const r: Paret[] = []; for (let c = k.c0; c <= k.c1; c++) for (let f = k.f0; f <= k.f1; f++) for (const [nx, nz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (buit(c + nx, f + nz)) r.push({ c, f, x: (c + nx / 2) * C, z: (f + nz / 2) * C, nx, nz, h: k.h, casa, pati: alPati(c + nx, f + nz) }); return r; });

/** El que fa a cada punt del camí: `mira` es gira; `got` deixa un got d'aigua a la finestra; `ronda` s'amaga fins que passa; `doble` se'n creua una altra. */
export type Fet = 'mira' | 'got' | 'ronda' | 'doble' | 'fi';
export interface Punt { p: THREE.Vector3; fet?: Fet }
const q = (c: number, f: number, fet?: Fet): Punt => ({ p: cel(c, f), fet });
export const CAMI: Punt[] = [
  q(4, 1), q(7, 1), q(7, 4), q(5, 4, 'mira'), q(3, 4), q(3, 6, 'mira'), q(3, 8), q(7, 8, 'mira'), q(9, 8), q(9, 10, 'mira'), q(9, 12), q(14, 12),
  q(14, 9, 'got'), q(14, 8, 'mira'), q(14, 7), q(16, 7, 'ronda'), q(18, 7), q(18, 4, 'doble'), q(18, 2), q(21, 2, 'mira'), q(23, 2), q(23, 10, 'mira'), q(23, 12), q(20, 12, 'fi'),
];
/** Si la veu, tira per aquí en lloc de pel camí de sempre, si encara no hi ha arribat: de quin punt a quin (els seus índexs a CAMI). */
export const VOLTES: { de: number; a: number; per: Punt[] }[] = [
  { de: 2, a: 8, per: [q(11, 4), q(11, 6, 'mira'), q(11, 8)] }, { de: 6, a: 10, per: [q(1, 8), q(1, 10, 'mira'), q(1, 12), q(5, 12, 'mira')] }];
export const SURT = cel(1, 1), NINXOL = cel(16, 6.1), FINESTRA = cel(13.5, 9, 1.21).add(new THREE.Vector3(0.15, 0, 0)), PORTA = cel(18, 14.45), DARRERE = cel(19.1, 12), CENTRE = cel(18, 12);
/** (1771) La finestra del fons del carreró sense sortida, on algú torna els cops. */
export const RESPON = cel(16, 5.5, 1.6);
/** La ronda: baixa del nord, mira cap a ponent i se'n va per llevant. I l'altra ombra, que es creua amb ella. */
export const RONDA: THREE.Vector3[] = [cel(18, 2), cel(18, 7), cel(20, 7), cel(20, 10), cel(23, 10), cel(23, 5)], RONDA_MIRA = 1;
export const DOBLE: THREE.Vector3[] = [cel(22.4, 2), cel(14, 2), cel(14, 5)];
/** Bidons i caixes: per amagar-s'hi ajupida. A tocar de la paret, que es pugui passar. */
export const TRASTOS: { x: number; z: number; gir: number; caixes?: boolean }[] = ([[3.0, 0.68, 0], [6.68, 2.6, 1], [4.6, 8.32, 0], [9.32, 9.4, 1], [11.4, 12.32, 0], [14.32, 10.7, 1], [14.7, 7.32, 0], [17.68, 5, 1], [18.32, 3.4, 1], [19.6, 1.68, 0], [22.68, 6, 1], [23.32, 8.4, 1], [1.32, 9.6, 1], [11.32, 5.6, 1], [14.32, 4, 1]] as [number, number, number][]).map(([c, f, g], i) => ({ x: c * C, z: f * C, gir: g * Math.PI / 2, caixes: i % 3 === 1 }));
export const ALT_TRASTO = 1.25;
/** Els fanals de paret: pocs i lluny l'un de l'altre. */
export const FANALS: THREE.Vector3[] = ([[1.4, 0.55], [7.45, 1.2], [3.6, 3.55], [2.55, 7], [8.6, 7.55], [9.45, 11.2], [13.2, 11.55], [14.45, 7.8], [17.4, 6.55], [18.45, 2.7], [22.4, 1.55], [23.45, 11.3], [11.45, 7], [1.4, 11.55], [18.6, 10.55]] as P2[]).map(([c, f]) => cel(c, f, 2.7));

/** On queda la mà de guix d'una cantonada: a la paret del carrer per on tira, un pèl abans del mig de la cel·la. `n`, cap on mira la paret. */
export function marca(on: THREE.Vector3, dir: THREE.Vector3): { p: THREE.Vector3; n: THREE.Vector3; c: number; f: number } | null {
  // (1974) la primera, a la paret del fons del carrer d'on se surt, sota el fanal: es té de cara tota l'estona
  if (on.x === CAMI[1].p.x && on.z === CAMI[1].p.z && dir.z > 0.5) return { p: new THREE.Vector3(on.x + 1.485, 1.5, on.z + 0.15), n: new THREE.Vector3(-1, 0, 0), c: Math.round(on.x / C) + 1, f: Math.round(on.z / C) };
  for (const lluny of [1, 2]) for (const s of [1, -1]) {
    const lat = new THREE.Vector3(-dir.z * s, 0, dir.x * s).round(), c = Math.round(on.x / C + dir.x * lluny), f = Math.round(on.z / C + dir.z * lluny); if (!buit(c, f) || buit(c + lat.x, f + lat.z)) continue;
    if (lluny === 1 && TRASTOS.some((t) => Math.hypot(t.x - (c * C + lat.x), t.z - (f * C + lat.z)) < 1.6)) continue;
    return { p: new THREE.Vector3(c * C + lat.x * 1.485 - dir.x * 0.7, 1.42, f * C + lat.z * 1.485 - dir.z * 0.7), n: lat.clone().negate(), c: c + lat.x, f: f + lat.z };
  }
  return null;
}
/** Totes les que hi pot haver, amb el camí de sempre i amb les voltes: allà la paret és llisa (acabat.ts). */
export const MARQUES = [CAMI, ...VOLTES.map((v) => [CAMI[v.de - 1], CAMI[v.de], ...v.per, CAMI[v.a], CAMI[v.a + 1]])].flatMap((l) => l.slice(1, -1).flatMap((k, i) => {
  const a = k.p.clone().sub(l[i].p).normalize(), b = l[i + 2].p.clone().sub(k.p).normalize(); const m = Math.abs(a.dot(b)) < 0.9 ? marca(k.p, b) : null; return m ? [m] : []; }));

/** Tot el que topa. */
export function cossos(mon: RAPIER.World): void {
  const caixa = (x: number, y: number, z: number, w: number, h: number, d: number, gir = 0) => mon.createCollider(RAPIER.ColliderDesc.cuboid(w / 2, h / 2, d / 2).setTranslation(x, y, z).setRotation(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), gir)).setFriction(0.8));
  caixa(36, -0.5, 24, 120, 1, 90); for (const k of CASES) caixa((k.c0 + k.c1) / 2 * C, k.h / 2, (k.f0 + k.f1) / 2 * C, (k.c1 - k.c0 + 1) * C, k.h, (k.f1 - k.f0 + 1) * C);
  for (const t of TRASTOS) caixa(t.x, ALT_TRASTO / 2, t.z, 1.9, ALT_TRASTO, 0.8, t.gir);
  caixa(23 * C, 3, 6 * C, C, 0.3, 5 * C);
}
