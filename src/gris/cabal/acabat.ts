/** L'acabat de Cabal per fora: les peces de Blender (models/cabal.py → public/cabal), posades on toca. Els cossos són els de formes.ts; ?gris ensenya les caixes. */
import * as THREE from 'three/webgpu';
import { tancaImatge } from '../textures';
import { carregaGlb } from '../glb';
import { texture, uv } from 'three/tsl';
import type { Camp } from './camp';
import { CANAL, CANONADES, DIPOSITS, EDIFICIS, LIMIT, LLOCS, PALS, PONTS, PORTES, REIXA, R_DIP, SIRENES, TRASTOS, mursBarana, trams, type Barri, type Pont } from './formes';
import { fitxer } from '../../fitxers';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), UN = V(1, 1, 1), Y = V(0, 1, 0);
/** A (x, y, z), girat al voltant de la vertical i estirat. */
const a = (x: number, y: number, z: number, gir = 0, e = UN) => new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromAxisAngle(Y, gir), e);
/** A la paret d'un dipòsit: `cap` és l'angle cap on mira (0, +z). */
const aDip = (d: { x: number; z: number }, cap: number, y = 0, enf = 0) => a(d.x + Math.sin(cap) * (R_DIP + enf), y, d.z + Math.cos(cap) * (R_DIP + enf), cap);
const ATLES: Record<string, string[]> = {
  vells: ['aqua', 'ferrum'], nous: ['terra2', 'lessa'],
  edificis: ['mur', 'mur_finestra', 'vidre', 'mur_clima', 'fris', 'canto', 'porta', 'llum_porta', 'mur_h', 'moll', 'num1', 'num2', 'num3', 'num4', 'num5', 'sostre', 'sirena'],
  camp: ['mur_canal', 'pont', 'tanca_pont', 'barana', 'cano', 'colze', 'toc', 'tanca', 'reixa', 'bidons', 'caixes', 'caseta'],
  petit: ['escala', 'nivell', 'sortida', 'n_aqua', 'n_ferrum', 'n_terra2', 'n_lessa', 'guix', 'pal', 'bombeta', 'mascareta', 'penjador', 'visites', 'quadre', 'comporta', 'r_fora', 'r_pols', 'r_guarda'],
  lluny: ['sostre_dip', 'torre', 'portal'], penya: ['penya', 'duna', 'duna_gran'],
};

export class Acabat {
  readonly peces: Record<string, THREE.Mesh> = {}; visites!: THREE.Object3D; private grup = new THREE.Group(); private guarda!: THREE.Group;
  private llum = ['#2cff7a', '#ffb52e', '#ff3322'].map((c) => new THREE.MeshBasicNodeMaterial({ color: c })); private bombetes: THREE.InstancedMesh[] = [];

  async carrega(): Promise<void> {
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
    { const d = DIPOSITS.find((k) => k.x > 100 && k.barri === 'lessa')!; P('guix', [aDip(d, Math.atan2(LLOCS.guix.x - d.x, LLOCS.guix.z - d.z), 0, 0.02)]); }
    // els edificis: parets de mòduls, cantoneres i sostre
    const nets = [LLOCS.mascareta, LLOCS.retolFora, LLOCS.sirenes, LLOCS.retolPols, LLOCS.retolBarri, LLOCS.comporta, ...Object.values(PORTES).map((p) => p.p)];      // on hi ha coses penjades, la paret és llisa
    const M: Record<string, THREE.Matrix4[]> = {}, m = (k: string, q: THREE.Matrix4) => (M[k] ??= []).push(q);
    for (const [nom, [x0, x1, z0, z1, h]] of Object.entries(EDIFICIS)) {
      const gran = nom === 'hangar', w = gran ? 6.2 : 3.6, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2; m('sostre', a(cx, h + (gran ? 0 : 0.05), cz, 0, V(x1 - x0 + 0.3, 1, z1 - z0 + 0.3)));
      const cares: [number, number, number, number][] = [[cx, z1, 0, x1 - x0], [cx, z0, Math.PI, x1 - x0], [x1, cz, Math.PI / 2, z1 - z0], [x0, cz, -Math.PI / 2, z1 - z0]];
      cares.forEach(([x, z, g, l], cara) => {
        if (gran && cara === 0) { SIRENES.forEach((s, i) => { m('moll', a(s.x, 0, z, 0)); m('num' + (i + 1), a(s.x, 9.7, z + 0.02)); }); return; }
        const n = Math.max(1, Math.round(l / w)), e = l / n / w; for (let k = 0; k < n; k++) { const u = (k + 0.5) * l / n - l / 2, px = x + Math.cos(g) * u, pz = z - Math.sin(g) * u, y = Math.min(h, 4.2) / 4.2;
          if (gran) { m('mur_h', a(px, 0, pz, g, V(e, 1, 1))); continue; } const t = nets.some((q) => Math.hypot(q.x - px, q.z - pz) < 2.9) ? 0 : (k * 7 + cara * 3 + nom.length) % 5, q = a(px, 0, pz, g, V(e, y, 1)); m(t === 1 || t === 4 ? 'mur_finestra' : t === 2 ? 'mur_clima' : 'mur', q); if (t === 1 || t === 4) m('vidre', q); if (h > 5) m('fris', a(px, 4.2, pz, g, V(e, (h - 4.2) / 2.5, 1))); }
      });
      for (const x of [x0, x1]) for (const z of [z0, z1]) m('canto', a(x, 0, z, 0, V(1, h + 0.15, 1)));
    }
    for (const [k, p] of Object.entries(PORTES)) if (k !== 'caseta') { const q = a(p.p.x + p.n.x * 0.06, 0, p.p.z + p.n.z * 0.06, Math.atan2(p.n.x, p.n.z)); m('porta', q); m('llum_porta', q); }
    for (const s of SIRENES) m('sirena', a(s.x, 11, -35)); for (const [k, ms] of Object.entries(M)) P(k, ms);
    // el canal, els ponts i les canonades
    const K: THREE.Matrix4[] = [], mur = (x: number, z: number, l: number, g: number) => { const n = Math.max(1, Math.round(l / 4)); for (let k = 0; k < n; k++) { const u = (k + 0.5) * l / n - l / 2; K.push(a(x + Math.cos(g) * u, 0, z - Math.sin(g) * u, g, V(l / n / 4, 1, 1))); } };
    for (const t of trams(CANAL)) for (const s of [-1, 1]) mur(t.x + Math.sin(t.gir) * s * 3, t.z + Math.cos(t.gir) * s * 3, t.l + 0.3, t.gir + (s < 0 ? Math.PI : 0)); mur(10.7, 98, 26, 0); mur(-2.2, 90, 16, -Math.PI / 2); mur(23.6, 90, 16, Math.PI / 2); mur(2.6, 82, 10, Math.PI); mur(18.7, 82, 10, Math.PI); P('mur_canal', K);
    P('pont', Object.values(PONTS).map((p) => a(p.x, 0, p.z, p.gir))); for (const [n, p] of Object.entries(PONTS) as [Pont, { x: number; z: number; gir: number }][]) { const g = new THREE.Group(); g.position.set(p.x, 1.14, p.z); g.rotation.y = p.gir; for (const s of [-1, 1]) this.posa('tanca_pont', [a(s * 3.2, 0, 0, s * Math.PI / 2)], g); g.visible = false; this.grup.add(g); c.tanques[n] = g; }
    const N: THREE.Matrix4[] = [], Z: THREE.Matrix4[] = []; for (const q of CANONADES) { for (const t of trams(q.punts)) { const n = Math.max(1, Math.round(t.l / 4)); for (let k = 0; k < n; k++) { const u = (k + 0.5) * t.l / n - t.l / 2; N.push(a(t.x + Math.cos(t.gir) * u, 0, t.z - Math.sin(t.gir) * u, t.gir, V(t.l / n / 4, 1, 1))); } } q.punts.slice(1).forEach(([x, z]) => Z.push(a(x, 0, z))); } P('cano', N); P('colze', Z);
    P('toc', CANONADES.map((q) => { const t = trams(q.punts).map((k) => { const dx = q.toc.x - k.x, dz = q.toc.z - k.z, u = THREE.MathUtils.clamp(dx * Math.cos(k.gir) - dz * Math.sin(k.gir), -k.l / 2, k.l / 2), x = k.x + Math.cos(k.gir) * u, z = k.z - Math.sin(k.gir) * u; return { x, z, d: Math.hypot(x - q.toc.x, z - q.toc.z) }; }).sort((x, y) => x.d - y.d)[0]; return a(t.x, 0, t.z, Math.atan2(q.toc.x - t.x, q.toc.z - t.z)); }));
    // les baranes, la tanca, els pals i els trastos
    P('barana', mursBarana().map((b) => a(b.x, 0, b.z, b.gir, V(b.l / 4.1, 1, 1)))); { const T: THREE.Matrix4[] = []; for (let x = -LIMIT.x + 3; x < LIMIT.x; x += 6) if (Math.abs(x - 10.7) > 15) T.push(a(x, 0, LIMIT.z1)); for (let z = LIMIT.z0 + 3; z < LIMIT.z1; z += 6) T.push(a(LIMIT.x, 0, z, -Math.PI / 2), a(-LIMIT.x, 0, z, Math.PI / 2)); for (let x = -LIMIT.x + 3; x < LIMIT.x; x += 6) T.push(a(x, 0, LIMIT.z0, 0)); P('tanca', T); }
    P('reixa', [a((REIXA.x0 + REIXA.x1) / 2, 0, REIXA.z)]); P('pal', PALS.map(([x, z, g]) => a(x, 0, z, g))); [3.35, 3.7, 4.05].forEach((y, k) => this.bombetes[k] = P('bombeta', PALS.map(([x, z, g]) => a(x + Math.sin(g) * 0.22, y, z + Math.cos(g) * 0.22, g))) as THREE.InstancedMesh);
    P('bidons', TRASTOS.filter((t) => t.bidons).map((t) => a(t.x, 0, t.z, t.gir))); P('caixes', TRASTOS.filter((t) => !t.bidons).map((t) => a(t.x, 0, t.z, t.gir)));
    // el que es toca i el que es mira (la pila i l'andana de la torre, de models/torre.py: enlairament.ts i main.ts)
    const LL = LLOCS, est = Math.PI / 2; P('caseta', [a(LL.caseta.x, 0, LL.caseta.z)]); P('penjador', [a(-103.88, 0, LL.mascareta.z + 0.72, est)]); this.visites = P('visites', [a(-103.8, 1.2, LL.mascareta.z, est)]);
    P('r_fora', [a(-103.88, 0, LL.retolFora.z, est)]); P('r_pols', [a(-17.18, 0, LL.retolPols.z, est)]); P('quadre', [a(-17.22, 0, LL.sirenes.z, est)]); P('comporta', [a(LL.comporta.x, 0, LL.comporta.z - 0.5)]); P('r_guarda', [a(LL.guarda4.x, 0, LL.guarda4.z + 3.9)]);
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
