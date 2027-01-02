/** Arreglos de la malla de les dues, en carregar-la: el que al model va clavat a un sol os, o que no hi és. */
import * as THREE from 'three/webgpu';

/** Els punts de cada peça solta d'una malla (els que són al mateix lloc compten com un de sol). */
function soltes(g: THREE.BufferGeometry): Map<number, number[]> {
  const p = g.getAttribute('position'), ix = g.index!;
  const n = p.count, pare = new Int32Array(n).map((_, i) => i), arrel = (i: number): number => { while (pare[i] !== i) i = pare[i] = pare[pare[i]]; return i; }, lloc = new Map<string, number>();
  for (let i = 0; i < n; i++) { const k = `${p.getX(i).toFixed(4)},${p.getY(i).toFixed(4)},${p.getZ(i).toFixed(4)}`, j = lloc.get(k); if (j === undefined) lloc.set(k, i); else pare[arrel(i)] = arrel(j); }
  for (let i = 0; i < ix.count; i += 3) { pare[arrel(ix.getX(i))] = arrel(ix.getX(i + 1)); pare[arrel(ix.getX(i + 1))] = arrel(ix.getX(i + 2)); }
  const peces = new Map<number, number[]>(); for (let i = 0; i < n; i++) { const r = arrel(i), l = peces.get(r); if (l) l.push(i); else peces.set(r, [i]); }
  return peces;
}

/** (2141) Els botons de les butxaques de la jaqueta eren mig centímetre massa enfora: de perfil, semblava que suressin. */
export function botons(m: THREE.SkinnedMesh): void {
  const p = m.geometry.getAttribute('position'); if (!m.geometry.index) return;
  for (const l of soltes(m.geometry).values()) if (l.length === 216 && p.getY(l[0]) > 1.15 && p.getY(l[0]) < 1.2 && p.getZ(l[0]) > 0.17) for (const i of l) p.setZ(i, p.getZ(i) - 0.0065);
  p.needsUpdate = true;
}

/**
 * (2051) Dues corretges del vestit, als malucs, tenien punts sense os (`neutral_bone`): es quedaven on eren quan l'Iri s'ajupia, i s'estiraven com dues barres fins per damunt de les
 * espatlles. I les de la motxilla anaven clavades a l'esquena. Cada punt d'aquestes peces pren els ossos del punt de la granota que té més a prop, i segueix el cos (les dels malucs, que són curtes, senceres).
 */
export function cenyeix(m: THREE.SkinnedMesh): void {
  const g = m.geometry, p = g.getAttribute('position'), ix = g.index, si = g.getAttribute('skinIndex'), sw = g.getAttribute('skinWeight'); if (!ix || !si || !sw) return;
  const peces = soltes(g);
  const totes = [...peces.values()].sort((a, b) => b.length - a.length), cos = totes[0], sense = m.skeleton.bones.findIndex((b) => b.name === 'neutral_bone'), mida = (l: number[], f: (i: number) => number) => Math.max(...l.map(f)) - Math.min(...l.map(f));
  for (const l of totes.slice(1)) {
    const llarga = mida(l, (i) => p.getX(i)) < 0.05 && mida(l, (i) => p.getY(i)) > 0.35; if (l.length > 1000 || !llarga && !l.some((i) => si.getX(i) === sense)) continue;
    const mig = (f: (i: number) => number) => l.reduce((t, i) => t + f(i), 0) / l.length, cx = mig((i) => p.getX(i)), cy = mig((i) => p.getY(i)), cz = mig((i) => p.getZ(i));
    for (const i of l) {
      const x = llarga ? p.getX(i) : cx, y = llarga ? p.getY(i) : cy, z = llarga ? p.getZ(i) : cz; let j = cos[0], d = Infinity; for (const c of cos) { const e = (p.getX(c) - x) ** 2 + (p.getY(c) - y) ** 2 + (p.getZ(c) - z) ** 2; if (e < d) { d = e; j = c; } }
      si.setXYZW(i, si.getX(j), si.getY(j), si.getZ(j), si.getW(j)); sw.setXYZW(i, sw.getX(j), sw.getY(j), sw.getZ(j), sw.getW(j));
    }
  }
  si.needsUpdate = sw.needsUpdate = true;
}

/** (2047) El coll de la Vet s'acaba amb la vora esparracada i, de cara, es veia el fons entre la pell i el coll de la granota. Un coll sencer per dins, de la mateixa pell. */
export function coll(cap: THREE.SkinnedMesh): void {
  const os = (s: string) => cap.skeleton.bones.findIndex((b) => b.name.endsWith(s)), kCap = os('Head'), kColl = os('Neck'), p = cap.geometry.getAttribute('position'), u = cap.geometry.getAttribute('uv'); if (kCap < 0 || kColl < 0) return;
  // el to: el d'un punt de la pell del coll, de davant
  let t = 0, d = Infinity; for (let i = 0; i < p.count; i++) { const e = (p.getX(i) - 0.01) ** 2 + (p.getY(i) - 1.38) ** 2 + (p.getZ(i) - 0.115) ** 2; if (e < d) { d = e; t = i; } }
  const N = 28, /* y, mig ample, i fins on arriba per darrere i per davant: (2130) per dalt segueix la nuca, que recte en sortia un tros de pell pla */ F = [[1.325, 0.038, 0.032, 0.1], [1.345, 0.041, 0.028, 0.106], [1.375, 0.044, 0.024, 0.108], [1.4, 0.044, 0.03, 0.107], [1.425, 0.041, 0.041, 0.106], [1.45, 0.036, 0.054, 0.1]], pos: number[] = [], uv: number[] = [], si: number[] = [], sw: number[] = [], ix: number[] = [];
  F.forEach(([y, rx, z0, z1], f) => { for (let k = 0; k <= N; k++) { const a = k / N * Math.PI * 2, w = THREE.MathUtils.smoothstep(y, 1.32, 1.4); pos.push(0.01 + Math.sin(a) * rx, y, (z0 + z1) / 2 + Math.cos(a) * (z1 - z0) / 2); uv.push(u.getX(t), u.getY(t)); si.push(kCap, kColl, 0, 0); sw.push(w, 1 - w, 0, 0);
    if (f && k) { const b = f * (N + 1) + k, c = b - N - 1; ix.push(c - 1, c, b, c - 1, b, b - 1); } } });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(sw, 4)); g.setIndex(ix); g.computeVertexNormals();
  const m = new THREE.SkinnedMesh(g, cap.material); m.name = 'coll'; m.frustumCulled = false; m.receiveShadow = true; cap.parent!.add(m); m.bind(cap.skeleton, cap.bindMatrix);
}
