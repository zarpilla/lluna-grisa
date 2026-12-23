/**
 * Els mobles i els objectes de la cisterna que eren caixes llises (1557, 1561): models de three, com la bomba i l'armari (peces.ts).
 * Les caixes de debò (les que l'acabat de Blender cou, cisterna.json) en queden fora; on cal, el cos que topa és una caixa invisible a sales.ts.
 */
import * as THREE from 'three/webgpu';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { placa } from '../presa/sales';

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const mat = (color: string, roughness = 0.6, metalness = 0.1) => new THREE.MeshStandardNodeMaterial({ color, roughness, metalness });
function posa(pare: THREE.Object3D, geo: THREE.BufferGeometry, m: THREE.Material, p: THREE.Vector3, ombra = true): THREE.Mesh {
  const o = new THREE.Mesh(geo, m); o.position.copy(p); o.castShadow = ombra; o.receiveShadow = true; pare.add(o); return o;
}
const caixa = (w: number, h: number, d: number, r = 0) => (r > 0 ? new RoundedBoxGeometry(w, h, d, 2, r) : new THREE.BoxGeometry(w, h, d));
const cil = (r: number, l: number, eix: 'x' | 'y' | 'z', seg = 16, r2 = r) => { const g = new THREE.CylinderGeometry(r, r2, l, seg); if (eix === 'x') g.rotateZ(Math.PI / 2); if (eix === 'z') g.rotateX(Math.PI / 2); return g; };

// ================= La Cantimplora =================

/** La cabina de la Vet: la taula de la ràdio amb calaixos i el panell amb esferes i altaveu; la llitera contra la paret del fons
 *  i un prestatge amb les seves coses (la tassa, llibres, una foto, la manta). La taula i el panell, les caixes de sales.ts: aquí, el que s'hi posa a sobre. */
export function cabinaVet(scene: THREE.Scene): THREE.Group {
  const g = new THREE.Group(); g.name = 'cabinaVet'; scene.add(g);
  const fusta = mat('#7d6548', 0.7, 0), fustaC = mat('#a68a64', 0.65, 0), ferro = mat('#3d4246', 0.45, 0.6), acer = mat('#9aa0a4', 0.3, 0.85),
    negre = mat('#16171a', 0.8, 0.1), tela = mat('#5d6b58', 0.95, 0), manta = mat('#8c4a32', 0.95, 0), paper = mat('#e6dfcd', 0.85, 0), crema = mat('#d8d0b8', 0.6, 0.1);
  // (1595) amb l'acabat, la taula, l'aparell i el que hi ha a sobre són de Blender (models/peces_cisterna.py): això, només amb les caixes grises
  const t = new THREE.Group(); t.name = 'taulaRadio'; g.add(t);
  // la taula de la ràdio (x -43..-39,4, z 0,15..1,1, 0,85 d'alt): tres calaixos al davant, amb tiradors, i la sanefa del sobre
  for (let i = 0; i < 3; i++) { const x = -42.4 + i * 1.2; posa(t, caixa(1.05, 0.22, 0.02, 0.006), fustaC, V(x, 0.62, 1.11)); posa(t, caixa(0.18, 0.03, 0.03, 0.01), acer, V(x, 0.62, 1.13)); }
  posa(t, caixa(3.7, 0.04, 1.02, 0.01), fustaC, V(-41.2, 0.86, 0.63));
  for (const x of [-42.9, -39.5]) posa(t, caixa(0.08, 0.4, 0.06), fusta, V(x, 0.2, 1.08));
  // el panell de la ràdio (z 0,05..0,35): l'altaveu, les esferes i els botons, un marc i la placa del fabricant
  posa(t, caixa(0.5, 0.36, 0.02, 0.005), negre, V(-39.45, 1.58, 0.36));
  for (let k = 0; k < 6; k++) posa(t, caixa(0.42, 0.012, 0.01), acer, V(-39.45, 1.44 + k * 0.055, 0.375), false);
  for (let k = 0; k < 4; k++) { posa(t, cil(0.045, 0.05, 'z', 14), negre, V(-43.1 + k * 0.28, 1.0, 0.37)); posa(t, caixa(0.01, 0.03, 0.01), crema, V(-43.1 + k * 0.28, 1.03, 0.4), false); }
  for (const [x, y] of [[-43.15, 1.6], [-43.15, 1.3]] as const) { posa(t, cil(0.08, 0.02, 'z', 24), crema, V(x, y, 0.36)); posa(t, new THREE.TorusGeometry(0.085, 0.012, 6, 24), acer, V(x, y, 0.365)); }
  posa(t, caixa(4.4, 0.03, 0.04), acer, V(-41.2, 1.88, 0.36)); posa(t, caixa(4.4, 0.03, 0.04), acer, V(-41.2, 0.88, 0.36));
  // els auriculars, damunt de la taula, i un llapis i un paper
  { const a = posa(t, new THREE.TorusGeometry(0.09, 0.012, 6, 20, Math.PI), negre, V(-40.2, 0.9, 0.85)); a.rotation.x = -Math.PI / 2; for (const s of [-1, 1]) posa(t, cil(0.04, 0.03, 'y'), negre, V(-40.2 + s * 0.09, 0.885, 0.85)); }
  posa(t, caixa(0.21, 0.003, 0.3), paper, V(-42.0, 0.872, 0.8)).rotation.y = 0.2; posa(t, cil(0.006, 0.16, 'x', 6), mat('#c9a43a', 0.6, 0), V(-41.9, 0.88, 0.78)).rotation.y = 0.5;
  // (1595) la llitera i el prestatge, de Blender amb l'acabat (models/peces_cisterna.py): això, només amb les caixes grises
  const l = new THREE.Group(); l.name = 'llitera'; g.add(l);
  // la llitera, contra la paret del final (x = -44), entre la porta i la taula: el marc de ferro, el matalàs, la manta i el coixí
  const L = { x0: -43.85, x1: -43.0, z0: 2.6, z1: 4.6 };
  for (const x of [L.x0 + 0.04, L.x1 - 0.04]) for (const z of [L.z0 + 0.04, L.z1 - 0.04]) posa(l, caixa(0.05, 0.5, 0.05), ferro, V(x, 0.25, z));
  for (const x of [L.x0 + 0.04, L.x1 - 0.04]) posa(l, caixa(0.05, 0.06, L.z1 - L.z0), ferro, V(x, 0.42, (L.z0 + L.z1) / 2));
  posa(l, caixa(L.x1 - L.x0 - 0.06, 0.14, L.z1 - L.z0 - 0.08, 0.05), tela, V((L.x0 + L.x1) / 2, 0.52, (L.z0 + L.z1) / 2));
  posa(l, caixa(L.x1 - L.x0 - 0.02, 0.05, 1.15, 0.025), manta, V((L.x0 + L.x1) / 2, 0.61, L.z1 - 0.65)).rotation.y = 0.03;
  posa(l, caixa(0.55, 0.1, 0.32, 0.05), crema, V((L.x0 + L.x1) / 2, 0.64, L.z0 + 0.25));
  // el prestatge, a la paret del fons, a la dreta de la finestra: tassa, llibres, la foto, una llanterna
  const P = { x0: -34.3, x1: -32.5, y: 1.65 };
  posa(l, caixa(P.x1 - P.x0, 0.04, 0.26), fusta, V((P.x0 + P.x1) / 2, P.y, 0.14));
  for (const x of [P.x0 + 0.15, P.x1 - 0.15]) posa(l, caixa(0.03, 0.14, 0.2), ferro, V(x, P.y - 0.08, 0.11));
  ['#6b3a2c', '#33475a', '#7a6a3c', '#3c5a44', '#5a3c52'].forEach((c, i) => { const h = 0.2 + ((i * 7) % 5) * 0.02; posa(l, caixa(0.045, h, 0.16), mat(c, 0.85, 0), V(P.x0 + 0.12 + i * 0.05, P.y + 0.02 + h / 2, 0.14)).rotation.z = i === 4 ? 0.25 : 0; });
  { const t = posa(l, cil(0.045, 0.1, 'y', 16), mat('#b8c0c4', 0.35, 0.1), V(P.x0 + 0.7, P.y + 0.07, 0.15)); posa(t, new THREE.TorusGeometry(0.03, 0.008, 6, 12), t.material as THREE.Material, V(0.055, 0, 0)); }
  { const f = new THREE.Group(); f.position.set(P.x0 + 1.05, P.y + 0.13, 0.12); f.rotation.x = -0.15; l.add(f); posa(f, caixa(0.18, 0.22, 0.015), fusta, V(0, 0, 0)); posa(f, new THREE.PlaneGeometry(0.14, 0.18), mat('#9c9484', 0.9, 0), V(0, 0, 0.009), false); }
  posa(l, cil(0.03, 0.18, 'x', 10), mat('#8a2a22', 0.5, 0.3), V(P.x0 + 1.45, P.y + 0.05, 0.16));
  // un mapa de la ruta, clavat a la paret de sobre la llitera
  placa(g, 'CANTIMPLORA · RUTA\nAQUA — LESSA — CABAL — NIMBUS', V(-43.84, 1.6, 3.6), 1.4, 0.7, { ry: Math.PI / 2, fons: '#ddd3b8', tinta: '#3a3226' });
  return g;
}

/** Els contenidors de la bodega: a la cara de la càmera, costelles, les dues barres de tancament amb les manetes i la placa; a dalt, els cantoners. */
export function contenidors(scene: THREE.Scene, xs: number[], w: number, h: number, zDavant: number, zFons: number): THREE.Group {
  const g = new THREE.Group(); g.name = 'contenidors'; scene.add(g);
  const costella = mat('#6c7680', 0.55, 0.45), barra = mat('#3c4248', 0.4, 0.75), cantoner = mat('#2c2f33', 0.6, 0.5), rovell = mat('#7a5236', 0.9, 0.2);
  xs.forEach((x0, i) => {
    const cx = x0 + w / 2;
    // les costelles de la cara de davant i de les dues tapes de dalt (les dues fileres)
    for (let k = 1; k < 7; k++) if (k !== 3 && k !== 4) posa(g, caixa(0.045, h - 0.24, 0.03), costella, V(x0 + (k * w) / 7, h / 2, zDavant + 0.015), false);
    for (const z0 of [zFons, zDavant - 1.3]) for (let k = 1; k < 5; k++) posa(g, caixa(w - 0.12, 0.02, 0.04), costella, V(cx, h + 0.01, z0 + (k * 1.3) / 5), false);
    // les barres de tancament i les manetes (al mig: les dues portes)
    for (const dx of [-0.12, 0.12]) { posa(g, cil(0.018, h - 0.1, 'y', 8), barra, V(cx + dx, h / 2, zDavant + 0.05), false); posa(g, caixa(0.035, 0.22, 0.04), barra, V(cx + dx, 0.95, zDavant + 0.08), false); }
    posa(g, caixa(0.012, h - 0.16, 0.012), cantoner, V(cx, h / 2, zDavant + 0.01), false);
    // els cantoners (la cara de davant) i una taca de rovell
    for (const x of [x0 + 0.07, x0 + w - 0.07]) for (const y of [0.07, h - 0.07]) posa(g, caixa(0.15, 0.15, 0.06), cantoner, V(x, y, zDavant + 0.02), false);
    if (i % 3 === 1) posa(g, new THREE.PlaneGeometry(0.35, 0.5), rovell, V(x0 + 0.3 + (i % 2) * 0.6, 0.35, zDavant + 0.036), false);
    placa(scene, `${i % 2 ? 'KESSEL' : 'CONFRARIA'} · ${String(31 + i * 7).padStart(3, '0')}\n${['ROSCA', 'JUNTES', 'FILTRES', 'BUIT', 'CORDA', 'LONA', 'BUIT', 'PEÇA'][i % 8]}`, V(cx - 0.42, 1.55, zDavant + 0.04), 0.42, 0.24, { fons: '#e4dcc4', tinta: '#2a2c2e' });
  });
  return g;
}

// ================= Nimbus =================

/** Una granota penjada en una perxa (els vestidors): les espatlles, les mànigues caigudes, el cos i les cames. */
export function granota(pare: THREE.Object3D, p: THREE.Vector3, color: string): THREE.Group {
  const g = new THREE.Group(); g.position.copy(p); pare.add(g);
  const tela = mat(color, 0.95, 0), ferro = mat('#7a8086', 0.35, 0.8);
  posa(g, new THREE.TorusGeometry(0.035, 0.006, 6, 12, Math.PI * 1.4), ferro, V(0, 0.07, 0)).rotation.z = -0.3;      // el ganxo
  posa(g, caixa(0.34, 0.025, 0.02), ferro, V(0, 0.02, 0));                                                                // la perxa
  posa(g, caixa(0.34, 0.5, 0.07, 0.03), tela, V(0, -0.24, 0));                                                            // el cos
  posa(g, caixa(0.12, 0.08, 0.02), mat('#6a6e72', 0.8, 0), V(0.07, -0.12, 0.04), false);                                  // la butxaca
  for (const s of [-1, 1]) {
    const m = posa(g, caixa(0.08, 0.45, 0.06, 0.025), tela, V(s * 0.2, -0.22, 0)); m.rotation.z = s * 0.08;              // les mànigues
    posa(g, caixa(0.14, 0.6, 0.065, 0.03), tela, V(s * 0.08, -0.78, 0));                                                    // les cames
  }
  return g;
}

/** La rentadora dels vestidors (la caixa blanca de sales.ts): la porta rodona amb el vidre fosc, un panell i els botons. */
export function rentadora(scene: THREE.Scene, cx: number, z: number): THREE.Group {
  const g = new THREE.Group(); scene.add(g); scene = g as unknown as THREE.Scene;
  const acer = mat('#a2a8ad', 0.3, 0.85), vidre = mat('#1d2328', 0.15, 0.3), negre = mat('#1a1c1e', 0.8, 0.1);
  posa(scene, new THREE.TorusGeometry(0.28, 0.04, 10, 32), acer, V(cx, 0.6, z + 0.03));
  posa(scene, cil(0.25, 0.02, 'z', 32), vidre, V(cx, 0.6, z + 0.01));
  posa(scene, caixa(0.06, 0.12, 0.04), acer, V(cx + 0.32, 0.6, z + 0.03));
  for (let k = 0; k < 3; k++) posa(scene, cil(0.025, 0.03, 'z', 10), negre, V(cx - 0.5 + k * 0.12, 1.1, z + 0.02));
  return g;
}

/** El cistell de les brutes: de reixa, rodó, amb roba a dins. Fa el que feia la caixa (98,5..99,4, z 0,3..1,1). */
export function cistell(scene: THREE.Scene, c: THREE.Vector3): THREE.Group {
  const g = new THREE.Group(); g.position.copy(c); scene.add(g);
  const ferro = mat('#7a8086', 0.4, 0.7);
  for (const y of [0.02, 0.35, 0.68]) posa(g, new THREE.TorusGeometry(0.38, 0.012, 6, 32), ferro, V(0, y, 0)).rotation.x = Math.PI / 2;
  for (let k = 0; k < 18; k++) { const a = (k / 18) * Math.PI * 2; posa(g, cil(0.007, 0.68, 'y', 4), ferro, V(Math.cos(a) * 0.38, 0.34, Math.sin(a) * 0.38), false); }
  posa(g, cil(0.37, 0.01, 'y', 24), ferro, V(0, 0.01, 0));
  [['#8d9297', 0.1, 0.1], ['#9aa0a5', -0.12, -0.05], ['#6a6e72', 0.0, -0.15], ['#8d9297', -0.05, 0.14]].forEach(([c, x, z], i) => {
    const s = posa(g, new THREE.SphereGeometry(0.2, 10, 8), mat(c as string, 0.95, 0), V(x as number, 0.55 + i * 0.04, z as number)); s.scale.set(1.1, 0.55, 0.9); s.rotation.y = i;
  });
  // una màniga que penja per fora
  posa(g, caixa(0.08, 0.32, 0.05, 0.02), mat('#9aa0a5', 0.95, 0), V(0.4, 0.52, 0.05)).rotation.z = -0.2;
  return g;
}

/** El banc dels vestidors, de llistons, amb els peus de ferro. */
export function banc(scene: THREE.Scene, x0: number, x1: number, z0: number, z1: number, alt: number): THREE.Group {
  const g = new THREE.Group(); scene.add(g); scene = g as unknown as THREE.Scene;
  const fusta = mat('#8a6e4c', 0.7, 0), ferro = mat('#3d4246', 0.45, 0.6), d = z1 - z0;
  for (let k = 0; k < 3; k++) posa(scene, caixa(x1 - x0, 0.04, d / 3 - 0.03, 0.01), fusta, V((x0 + x1) / 2, alt - 0.02, z0 + (k + 0.5) * (d / 3)));
  for (const x of [x0 + 0.2, x1 - 0.2]) { for (const z of [z0 + 0.05, z1 - 0.05]) posa(scene, caixa(0.04, alt - 0.04, 0.04), ferro, V(x, (alt - 0.04) / 2, z)); posa(scene, caixa(0.04, 0.04, d - 0.06), ferro, V(x, 0.12, (z0 + z1) / 2)); }
  return g;
}

/** La caixa d'eines (es pot agafar): el cos, la tapa, la nansa, els tancaments i un tornavís que en surt. */
export function caixaEines(scene: THREE.Scene, p: THREE.Vector3, color: string): THREE.Group {
  const g = new THREE.Group(); g.position.copy(p); scene.add(g);
  const cos = mat(color, 0.5, 0.35), acer = mat('#a2a8ad', 0.3, 0.85), negre = mat('#1a1c1e', 0.7, 0.2);
  posa(g, caixa(0.55, 0.22, 0.26, 0.015), cos, V(0, -0.04, 0));
  posa(g, caixa(0.57, 0.07, 0.28, 0.015), cos, V(0, 0.1, 0));
  posa(g, caixa(0.57, 0.012, 0.285), negre, V(0, 0.065, 0), false);
  { const n = posa(g, new THREE.TorusGeometry(0.1, 0.014, 6, 16, Math.PI), negre, V(0, 0.14, 0)); n.rotation.y = 0; }
  for (const x of [-0.2, 0.2]) posa(g, caixa(0.05, 0.06, 0.02), acer, V(x, 0.07, 0.145));
  posa(g, cil(0.008, 0.18, 'x', 6), acer, V(0.12, 0.15, -0.06)).rotation.z = 0.3;
  return g;
}

/** Els prestatges del magatzem, oberts: el fons, els quatre muntants i els travessers (abans, una caixa plena on no es veia res). */
export function prestatge(scene: THREE.Scene, x0: number, x1: number, z0: number, z1: number, alt: number): THREE.Group {
  const g = new THREE.Group(); scene.add(g); scene = g as unknown as THREE.Scene;
  const ferro = mat('#4f565c', 0.45, 0.65), fons = mat('#6c7278', 0.7, 0.3);
  posa(scene, caixa(x1 - x0, alt, 0.03), fons, V((x0 + x1) / 2, alt / 2, z0 + 0.015));
  for (const x of [x0 + 0.02, x1 - 0.02]) for (const z of [z0 + 0.03, z1 - 0.02]) posa(scene, caixa(0.04, alt, 0.04), ferro, V(x, alt / 2, z));
  for (const y of [0.04, alt - 0.03]) posa(scene, caixa(x1 - x0, 0.05, 0.03), ferro, V((x0 + x1) / 2, y, z1 - 0.02));
  return g;
}

/** El carro de recanvis de l'hangar (on hi havia un cub gris): una caixa de fusta oberta, amb llistons, rodes i el rètol. */
export function carroRecanvis(scene: THREE.Scene, x0: number, x1: number, z0: number, z1: number, alt: number): THREE.Group {
  const g = new THREE.Group(); scene.add(g);
  const fusta = mat('#8a6e4c', 0.75, 0), fosc = mat('#3a2e22', 0.8, 0), ferro = mat('#3d4246', 0.45, 0.6), goma = mat('#1a1a1a', 0.9, 0);
  const w = x1 - x0, d = z1 - z0, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
  posa(g, caixa(w, 0.05, d), ferro, V(cx, 0.17, cz));
  for (const x of [x0 + 0.1, x1 - 0.1]) for (const z of [z0 + 0.1, z1 - 0.1]) posa(g, cil(0.07, 0.04, 'x', 12), goma, V(x, 0.08, z));
  for (let k = 0; k < 4; k++) { const y = 0.25 + k * ((alt - 0.3) / 4); for (const [px, pz, sx, sz] of [[cx, z0 + 0.02, w, 0.03], [cx, z1 - 0.02, w, 0.03], [x0 + 0.02, cz, 0.03, d], [x1 - 0.02, cz, 0.03, d]] as const) posa(g, caixa(sx, 0.12, sz), fusta, V(px, y + 0.06, pz)); }
  for (const x of [x0 + 0.03, x1 - 0.03]) for (const z of [z0 + 0.03, z1 - 0.03]) posa(g, caixa(0.05, alt - 0.2, 0.05), fosc, V(x, 0.2 + (alt - 0.2) / 2, z));
  // el que hi ha a dins: juntes, una vàlvula i paper d'embalar
  posa(g, new THREE.TorusGeometry(0.13, 0.04, 8, 16), mat('#2a2a2a', 0.8, 0), V(cx - 0.1, alt - 0.05, cz)).rotation.x = Math.PI / 2;
  posa(g, cil(0.08, 0.26, 'x', 12), mat('#b6893c', 0.4, 0.7), V(cx + 0.15, alt - 0.02, cz + 0.15));
  posa(g, caixa(0.3, 0.1, 0.25, 0.04), mat('#c9bfa4', 0.95, 0), V(cx + 0.1, alt - 0.08, cz - 0.2));
  placa(scene, 'RECANVIS · 6\nNO TOCAR', V(cx, alt * 0.55, z1 + 0.01), 0.6, 0.24, { fons: '#e4dcc4', tinta: '#2a2c2e' });
  return g;
}
