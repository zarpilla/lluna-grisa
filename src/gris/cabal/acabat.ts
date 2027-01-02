/** L'acabat de Cabal per fora: les peces de Blender (models/cabal.py → public/cabal), posades on toca. Els cossos són els de formes.ts; ?gris ensenya les caixes. */
import * as THREE from 'three/webgpu';
import { tancaImatge } from '../textures';
import { carregaGlb } from '../glb';
import { texture, uv } from 'three/tsl';
import type { Camp } from './camp';
import { Volant } from '../volant';
import { CANAL, CANONADES, DIPOSITS, EDIFICIS, LIMIT, LLOCS, PALS, PONTS, PORTES, REIXA, R_DIP, SIRENES, TRASTOS, mursBarana, pecaToc, trams, type Barri, type Pont } from './formes';
import { fitxer } from '../../fitxers';
import { lletres } from '../retols';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), UN = V(1, 1, 1), Y = V(0, 1, 0);
/** A (x, y, z), girat al voltant de la vertical i estirat. */
const a = (x: number, y: number, z: number, gir = 0, e = UN) => new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromAxisAngle(Y, gir), e);
/** A la paret d'un dipòsit: `cap` és l'angle cap on mira (0, +z). */
const aDip = (d: { x: number; z: number }, cap: number, y = 0, enf = 0) => a(d.x + Math.sin(cap) * (R_DIP + enf), y, d.z + Math.cos(cap) * (R_DIP + enf), cap);
const ATLES: Record<string, string[]> = {
  vells: ['aqua', 'ferrum'], nous: ['terra2', 'lessa'],
  edificis: ['mur', 'mur_finestra', 'vidre', 'mur_clima', 'fris', 'canto', 'porta', 'llum_porta', 'mur_h', 'moll', 'sostre', 'sirena'],
  camp: ['mur_canal', 'pont', 'tanca_pont', 'barana', 'cano', 'colze', 'toc', 'tanca', 'reixa', 'bidons', 'caixes', 'caseta'],
  petit: ['escala', 'nivell', 'sortida', 'n_aqua', 'n_ferrum', 'n_terra2', 'n_lessa', 'pal', 'bombeta', 'mascareta', 'penjador', 'visites', 'quadre', 'comporta'],
  lluny: ['sostre_dip', 'torre', 'portal'], penya: ['penya', 'duna', 'duna_gran'],
};

/** Els traços de cada signe, en una casella d'1 × 1,6 (la y, cap avall): és lletra feta a mà. */
const TRACOS: Record<string, number[][]> = {
  2: [[0.05, 0.4, 0.2, 0.08, 0.55, 0, 0.88, 0.18, 0.9, 0.5, 0.6, 0.95, 0, 1.55, 0.98, 1.5]], 3: [[0.05, 0.15, 0.45, 0, 0.85, 0.2, 0.8, 0.55, 0.4, 0.75, 0.88, 0.95, 0.9, 1.35, 0.5, 1.6, 0.02, 1.42]],
  7: [[0, 0.05, 0.95, 0, 0.35, 1.6], [0.2, 0.8, 0.85, 0.75]], 9: [[0.88, 0.5, 0.5, 0.82, 0.1, 0.55, 0.15, 0.18, 0.55, 0, 0.88, 0.25, 0.85, 0.9, 0.6, 1.6]], 0: [[0.5, 0, 0.1, 0.35, 0.05, 1.1, 0.4, 1.6, 0.85, 1.25, 0.9, 0.4, 0.45, 0]],
  N: [[0.05, 1.6, 0.08, 0.02, 0.88, 1.58, 0.92, 0]], E: [[0.9, 0.02, 0.08, 0.05, 0.05, 1.58, 0.9, 1.55], [0.07, 0.8, 0.7, 0.76]], C: [[0.9, 0.25, 0.5, 0, 0.1, 0.5, 0.1, 1.15, 0.5, 1.6, 0.92, 1.35]], T: [[0, 0.04, 1, 0], [0.5, 0.03, 0.46, 1.6]], A: [[0, 1.6, 0.48, 0, 0.95, 1.58], [0.2, 1.02, 0.78, 1]],
};
/** Els números que la dona de Lessa escriu amb guix al dipòsit: on és l'aigua (els mateixos de la ràdio, `pr-ra-n`). A sota, els d'abans, que algú ha esborrat amb la mà. */
function numerosDeGuix(): THREE.Mesh {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 768; const g = c.getContext('2d')!; let llavor = 5; const r = (): number => (llavor = (llavor * 16807) % 2147483647) / 2147483647 - 0.5; g.lineCap = g.lineJoin = 'round';
  const escriu = (files: string[], x0: number, y0: number, w: number, alfa: number): void => { g.strokeStyle = `rgba(250,248,240,${alfa})`; files.forEach((t, f) => { let x = x0 + r() * 20; for (const s of t) { const O = TRACOS[s === 'O' ? '0' : s]; if (!O) { x += w * 0.6; continue; }
    const dy = y0 + f * w * 2.15 + r() * w * 0.1; for (const p of O) { g.lineWidth = w * (0.2 + r() * 0.04); g.beginPath(); for (let i = 0; i < p.length; i += 2) g.lineTo(x + (p[i] + r() * 0.05) * w, dy + (p[i + 1] + r() * 0.05) * w); g.stroke(); } x += w * 1.32; } }); };
  escriu(['32 N 7 E', 'COTA 90'], 130, 90, 90, 0.34);
  for (let i = 0; i < 34; i++) { const y = 70 + i * 18; g.strokeStyle = `rgba(74,68,58,${0.1 + (r() + 0.5) * 0.09})`; g.lineWidth = 34; g.beginPath(); g.moveTo(90 + r() * 90, y + r() * 30); g.quadraticCurveTo(480, y - 40 + r() * 40, 900 + r() * 120, y + 20 + r() * 40); g.stroke(); }      // la mà que ho esborra
  escriu(['32 N 7 E', 'COTA 90'], 70, 330, 104, 0.95);
  g.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 9000; i++) { g.fillStyle = `rgba(0,0,0,${0.3 + (r() + 0.5) * 0.6})`; g.fillRect((r() + 0.5) * 1024, (r() + 0.5) * 768, 2 + (r() + 0.5) * 3, 2 + (r() + 0.5) * 2); }      // el gra
  const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8;
  const geo = new THREE.PlaneGeometry(1.5, 1.125, 12, 1), p = geo.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, -(p.getX(i) ** 2) / (2 * R_DIP));      // corbat, com la paret
  const o = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map, transparent: true, depthWrite: false, roughness: 1 })); o.receiveShadow = true; return o;
}

export class Acabat {
  readonly peces: Record<string, THREE.Mesh> = {}; visites!: THREE.Object3D; /** (1886) la roda de la comporta */ volant!: Volant; private grup = new THREE.Group(); private guarda!: THREE.Group;
  private llum = ['#2cff7a', '#ffb52e', '#ff3322'].map((c) => new THREE.MeshBasicNodeMaterial({ color: c })); private bombetes: THREE.InstancedMesh[] = [];

  /** (1971) Els molls van del 2 al 6: els números pintats a la façana (al model hi ha de l'1 al 5, i no es fan servir). */
  private numeros: THREE.BufferGeometry[] = []; private crema = new THREE.MeshStandardNodeMaterial({ color: '#d9d0b4', roughness: 0.85 });
  async carrega(): Promise<void> {
    this.numeros = await Promise.all(SIRENES.map((_, i) => lletres(String(i + 2), 1.9)));
    const tex = async (n: string, srgb = false) => {
      const b = await fetch(fitxer(`cabal/${n}.webp`)).then((r) => { if (!r.ok) throw new Error(`cabal/${n}: ${r.status}`); return r.blob(); }), t = new THREE.Texture(await createImageBitmap(b, { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }));
      t.flipY = false; t.anisotropy = 8; t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.needsUpdate = true; tancaImatge(t); return t;
    };
    const gl = carregaGlb, glb = await gl.loadAsync('cabal/cabal.glb'); this.guarda = (await gl.loadAsync('models/guarda.glb')).scene;
    for (const [n, noms] of Object.entries(ATLES)) {
      const [map, normalMap, roughnessMap, aoMap] = await Promise.all([tex(n, true), tex(n + '_n'), tex(n + '_r'), tex(n + '_o')]), m = new THREE.MeshStandardNodeMaterial({ map, normalMap, roughnessMap, aoMap, metalness: n === 'penya' ? 0 : 0.1 });
      m.roughnessNode = texture(roughnessMap, uv()).g;      // (amb un node propi, three el refresca cada fotograma: si no, la boira i el sol hi queden parats)
      for (const k of noms) { const p = glb.scene.getObjectByName(k) as THREE.Mesh; p.removeFromParent(); p.position.set(0, 0, 0); p.material = m; p.castShadow = p.receiveShadow = true; this.peces[k] = p; }
    }
    const llum = (k: string, m: THREE.Material) => { this.peces[k].material = m; this.peces[k].castShadow = this.peces[k].receiveShadow = false; };
    llum('llum_porta', new THREE.MeshBasicNodeMaterial({ color: '#c8ffe0' })); llum('vidre', new THREE.MeshBasicNodeMaterial({ color: '#8a6235' })); this.peces.penya.castShadow = this.peces.portal.castShadow = false;
  }

  private posa(nom: string, ms: THREE.Matrix4[], pare: THREE.Object3D = this.grup): THREE.Mesh {
    const p = this.peces[nom]; let o: THREE.Mesh; if (ms.length === 1) { o = p.clone(); ms[0].decompose(o.position, o.quaternion, o.scale); } else { const i = new THREE.InstancedMesh(p.geometry, p.material, ms.length); ms.forEach((m, k) => i.setMatrixAt(k, m)); i.computeBoundingSphere(); o = i; }
    o.castShadow = p.castShadow; o.receiveShadow = p.receiveShadow; pare.add(o); return o;
  }

  /** (2167) El pedaç de planxa dels murs semblava un tauler a qui faltés el text: amb un marc de platina i els cargols, es veu què és. */
  private cargols(murs: THREE.Matrix4[]): void {
    if (!murs.length) return; const W = 0.9, H = 0.7, pla = new THREE.Matrix4().makeRotationZ(0.04).setPosition(-0.7, 1.7, 0.06), en = (x: number, y: number, z: number) => pla.clone().multiply(new THREE.Matrix4().makeTranslation(x, y, z));
    const caps = [-0.41, -0.14, 0.14, 0.41].flatMap((x) => [-1, 1].map((s) => en(x, s * (H / 2 - 0.045), 0.024))).concat([-1, 1].flatMap((s) => [-0.1, 0.1].map((y) => en(s * (W / 2 - 0.04), y, 0.024))));
    const barres: [THREE.BoxGeometry, THREE.Matrix4[]][] = [[new THREE.BoxGeometry(W + 0.03, 0.085, 0.014), [-1, 1].map((s) => en(0, s * (H / 2 - 0.04), 0.014))], [new THREE.BoxGeometry(0.08, H - 0.16, 0.014), [-1, 1].map((s) => en(s * (W / 2 - 0.04), 0, 0.014))]];
    const fa = (g: THREE.BufferGeometry, m: THREE.Material, l: THREE.Matrix4[]) => { const i = new THREE.InstancedMesh(g, m, murs.length * l.length); murs.forEach((a, n) => l.forEach((b, k) => i.setMatrixAt(n * l.length + k, a.clone().multiply(b)))); i.computeBoundingSphere(); i.receiveShadow = true; this.grup.add(i); };
    fa(new THREE.CylinderGeometry(0.016, 0.018, 0.014, 6).rotateX(Math.PI / 2), new THREE.MeshStandardNodeMaterial({ color: '#4b4540', roughness: 0.55, metalness: 0.5 }), caps);
    const platina = new THREE.MeshStandardNodeMaterial({ color: '#666a6b', roughness: 0.7, metalness: 0.15 }); for (const [g, l] of barres) fa(g, platina, l);
  }

  munta(c: Camp): void {
    c.scene.add(this.grup); const P = (k: string, ms: THREE.Matrix4[]) => this.posa(k, ms), vuit = (d: { x: number; z: number }, g = 0) => Array.from({ length: 8 }, (_, k) => a(d.x, 0, d.z, g + k * Math.PI / 4));
    this.peces.duna.material = this.peces.duna_gran.material = c.matTerra;
    // els dipòsits
    for (const b of ['aqua', 'ferrum', 'terra2', 'lessa'] as Barri[]) {
      const ds = DIPOSITS.filter((d) => d.barri === b), sud = b === 'aqua' || b === 'ferrum'; P(b, ds.flatMap((d, i) => vuit(d, i * 0.35)));
      P('n_' + b, ds.flatMap((d) => [aDip(d, (sud ? 0 : Math.PI) + 0.12, b === 'aqua' ? 6.8 : 5.2), aDip(d, sud ? Math.PI : 0, b === 'aqua' ? 6.8 : 5.2)]));
    }
    P('sostre_dip', DIPOSITS.flatMap((d) => vuit(d))); P('escala', DIPOSITS.map((d, i) => aDip(d, 0.75 + i * 1.3, 0, 0.3))); P('nivell', DIPOSITS.map((d, i) => aDip(d, 2.5 + i * 0.9, 0, 0.18))); P('sortida', DIPOSITS.flatMap((d, i) => [aDip(d, 0.4 + i * 1.9), aDip(d, 3.7 + i * 1.1)]));
    P('duna', DIPOSITS.flatMap((d, i) => [a(d.x, 0, d.z, -1.57 + (i % 3) * 0.3), a(d.x, 0, d.z, 1.5 + (i % 4) * 0.25, V(1, 1.4, 1)), a(d.x, 0, d.z, 3.5 + (i % 5) * 0.3, V(1, 0.7, 1))]));
    { const d = DIPOSITS.find((k) => k.x > 100 && k.barri === 'lessa')!; const o = numerosDeGuix(); aDip(d, Math.atan2(LLOCS.guix.x - d.x, LLOCS.guix.z - d.z), 1.45, 0.05).decompose(o.position, o.quaternion, o.scale); this.grup.add(o); }
    // els edificis: parets de mòduls, cantoneres i sostre
    const nets = [LLOCS.mascareta, LLOCS.sirenes, LLOCS.comporta, ...Object.values(PORTES).map((p) => p.p)];      // on hi ha coses penjades, la paret és llisa
    const M: Record<string, THREE.Matrix4[]> = {}, m = (k: string, q: THREE.Matrix4) => (M[k] ??= []).push(q);
    for (const [nom, [x0, x1, z0, z1, h]] of Object.entries(EDIFICIS)) {
      const gran = nom === 'hangar', w = gran ? 6.2 : 3.6, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2; m('sostre', a(cx, h + (gran ? 0 : 0.05), cz, 0, V(x1 - x0 + 0.3, 1, z1 - z0 + 0.3)));
      const cares: [number, number, number, number][] = [[cx, z1, 0, x1 - x0], [cx, z0, Math.PI, x1 - x0], [x1, cz, Math.PI / 2, z1 - z0], [x0, cz, -Math.PI / 2, z1 - z0]];
      cares.forEach(([x, z, g, l], cara) => {
        if (gran && cara === 0) { SIRENES.forEach((s, i) => { m('moll', a(s.x, 0, z, 0)); const n = new THREE.Mesh(this.numeros[i], this.crema); n.position.set(s.x, 9.7, z + 0.03); n.receiveShadow = true; this.grup.add(n); }); return; }
        const n = Math.max(1, Math.round(l / w)), e = l / n / w; for (let k = 0; k < n; k++) { const u = (k + 0.5) * l / n - l / 2, px = x + Math.cos(g) * u, pz = z - Math.sin(g) * u, y = Math.min(h, 4.2) / 4.2;
          if (gran) { m('mur_h', a(px, 0, pz, g, V(e, 1, 1))); continue; } const t = nets.some((q) => Math.hypot(q.x - px, q.z - pz) < 2.9) ? 0 : (k * 7 + cara * 3 + nom.length) % 5, q = a(px, 0, pz, g, V(e, y, 1)); m(t === 1 || t === 4 ? 'mur_finestra' : t === 2 ? 'mur_clima' : 'mur', q); if (t === 1 || t === 4) m('vidre', q); if (h > 5) m('fris', a(px, 4.2, pz, g, V(e, (h - 4.2) / 2.5, 1))); }
      });
      for (const x of [x0, x1]) for (const z of [z0, z1]) m('canto', a(x, 0, z, 0, V(1, h + 0.15, 1)));
    }
    for (const [k, p] of Object.entries(PORTES)) if (k !== 'caseta') { const q = a(p.p.x + p.n.x * 0.06, 0, p.p.z + p.n.z * 0.06, Math.atan2(p.n.x, p.n.z)); m('porta', q); m('llum_porta', q); }
    for (const s of SIRENES) m('sirena', a(s.x, 11, -35)); for (const [k, ms] of Object.entries(M)) P(k, ms); this.cargols(M.mur ?? []);
    // el canal, els ponts i les canonades
    const K: THREE.Matrix4[] = [], mur = (x: number, z: number, l: number, g: number) => { const n = Math.max(1, Math.round(l / 4)); for (let k = 0; k < n; k++) { const u = (k + 0.5) * l / n - l / 2; K.push(a(x + Math.cos(g) * u, 0, z - Math.sin(g) * u, g, V(l / n / 4, 1, 1))); } };
    for (const t of trams(CANAL)) for (const s of [-1, 1]) mur(t.x + Math.sin(t.gir) * s * 3, t.z + Math.cos(t.gir) * s * 3, t.l + 0.3, t.gir + (s < 0 ? Math.PI : 0)); mur(10.7, 98, 26, 0); mur(-2.2, 90, 16, -Math.PI / 2); mur(23.6, 90, 16, Math.PI / 2); mur(2.6, 82, 10, Math.PI); mur(18.7, 82, 10, Math.PI); P('mur_canal', K);
    P('pont', Object.values(PONTS).map((p) => a(p.x, 0, p.z, p.gir))); for (const [n, p] of Object.entries(PONTS) as [Pont, { x: number; z: number; gir: number }][]) { const g = new THREE.Group(); g.position.set(p.x, 1.14, p.z); g.rotation.y = p.gir; for (const s of [-1, 1]) this.posa('tanca_pont', [a(s * 3.2, 0, 0, s * Math.PI / 2)], g); g.visible = false; this.grup.add(g); c.tanques[n] = g; }
    const N: THREE.Matrix4[] = [], Z: THREE.Matrix4[] = []; for (const q of CANONADES) { for (const t of trams(q.punts)) { const n = Math.max(1, Math.round(t.l / 4)); for (let k = 0; k < n; k++) { const u = (k + 0.5) * t.l / n - t.l / 2; N.push(a(t.x + Math.cos(t.gir) * u, 0, t.z - Math.sin(t.gir) * u, t.gir, V(t.l / n / 4, 1, 1))); } } q.punts.slice(1).forEach(([x, z]) => Z.push(a(x, 0, z))); } P('cano', N); P('colze', Z);
    P('toc', CANONADES.map((q) => { const t = pecaToc(q); return a(t.x, 0, t.z, t.gir); }));
    // les baranes, la tanca, els pals i els trastos
    P('barana', mursBarana().map((b) => a(b.x, 0, b.z, b.gir, V(b.l / 4.1, 1, 1)))); { const T: THREE.Matrix4[] = []; for (let x = -LIMIT.x + 3; x < LIMIT.x; x += 6) if (Math.abs(x - 10.7) > 15) T.push(a(x, 0, LIMIT.z1)); for (let z = LIMIT.z0 + 3; z < LIMIT.z1; z += 6) T.push(a(LIMIT.x, 0, z, -Math.PI / 2), a(-LIMIT.x, 0, z, Math.PI / 2)); for (let x = -LIMIT.x + 3; x < LIMIT.x; x += 6) T.push(a(x, 0, LIMIT.z0, 0)); P('tanca', T); }
    P('reixa', [a((REIXA.x0 + REIXA.x1) / 2, 0, REIXA.z)]); P('pal', PALS.map(([x, z, g]) => a(x, 0, z, g))); [3.35, 3.7, 4.05].forEach((y, k) => this.bombetes[k] = P('bombeta', PALS.map(([x, z, g]) => a(x + Math.sin(g) * 0.22, y, z + Math.cos(g) * 0.22, g))) as THREE.InstancedMesh);
    P('bidons', TRASTOS.filter((t) => t.bidons).map((t) => a(t.x, 0, t.z, t.gir))); P('caixes', TRASTOS.filter((t) => !t.bidons).map((t) => a(t.x, 0, t.z, t.gir)));
    // el que es toca i el que es mira (la pila i l'andana de la torre, de models/torre.py: enlairament.ts i main.ts)
    const LL = LLOCS, est = Math.PI / 2; P('caseta', [a(LL.caseta.x, 0, LL.caseta.z)]); P('penjador', [a(-103.88, 0, LL.mascareta.z + 0.72, est)]); this.visites = P('visites', [a(-103.8, 1.2, LL.mascareta.z, est)]);
    P('quadre', [a(-17.22, 0, LL.sirenes.z, est)]); this.volant = new Volant(P('comporta', [a(LL.comporta.x, 0, LL.comporta.z - 0.5)]), { centre: V(0, 1.15, 0.355), eix: V(0, 0, 1), radi: 0.36, dins: (p) => p.z > 0.28 && Math.hypot(p.x, p.y - 1.15) < 0.42 });
    P('torre', [a(LL.torre.x, 0, LL.torre.z, 0.4)]); P('portal', [a(30, 0, 398, Math.PI)]); P('penya', [a(30, 0, 402, Math.PI)]);
    // la Guarda 4, mig colgada
    { const g = this.guarda, l = LL.guarda4; g.traverse((o) => { if (/^flama/.test(o.name)) o.visible = false; if ((o as THREE.Mesh).isMesh) { o.castShadow = o.receiveShadow = true; const q = ((o as THREE.Mesh).material as THREE.MeshStandardMaterial).clone(); q.color.lerp(new THREE.Color('#8d8472'), 0.35); q.emissiveIntensity = 0; q.roughness = Math.max(q.roughness, 0.8); (o as THREE.Mesh).material = q; } }); g.position.set(l.x, 0.05, l.z); g.rotation.set(0.35, 2.6, -0.42); this.grup.add(g); }
    P('duna_gran', [a(LL.guarda4.x + 1.8, -0.05, LL.guarda4.z - 1.6, 0.6, V(0.62, 1.15, 0.5)), a(-128, 0, 60, 1, V(1.6, 1, 0.9)), a(70, 0, -76, 2, V(1.8, 0.9, 1)), a(-120, 0, -30, 0.4, V(1.5, 1.2, 1)), a(-9, 0, 84, 2.4, V(0.9, 0.8, 0.9)), a(134, 0, 78, 0.2, V(1.2, 1.1, 1.4))]);
    this.llums(0);
  }
  /** Els tres llums dels pals (de dalt a baix, vermell, groc i verd): 0 calma, 1 vent, 2 tempesta (tots tres vermells). */
  llums(k: number): void { this.bombetes.forEach((b, i) => { b.material = k === 2 ? this.llum[2] : i === k ? this.llum[k] : this.apagat; }); }
  private apagat = new THREE.MeshBasicNodeMaterial({ color: '#1c1b18' });
}
