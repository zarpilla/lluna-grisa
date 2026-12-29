/**
 * L'acabat del barri (models/barri.py): posa els mòduls de 3 m a cada paret, i les coses. Res no és a l'atzar de debò: el mateix carrer surt sempre igual.
 * Tres regles: on hi pot haver una mà de guix, la paret és llisa; al pati no hi ha cap finestra; i on ella deixa el got, n'hi ha una d'encesa.
 */
import * as THREE from 'three/webgpu';
import { cameraPosition, length, positionWorld, smoothstep } from 'three/tsl';
import { carregaPeces } from '../peces';
import type { Carrers, Munta } from './carrers';
import { C, CASES, FANALS, FINESTRA, MARQUES, PARETS, PORTA, SURT, TRASTOS, alPati, buit, cobert, RESPON } from './formes';

const PARETS_ = ['b_llisa', 'b_xapa', 'b_dogues', 'b_planxa', 'b_finestra', 'v_finestra', 'b_porta', 'b_tubs', 'd_xapa', 'd_llistons', 'd_finestra', 'v_alta', 'd_planxa', 'cornisa', 'canto', 'sostre', 'cobert'];
const COSES = ['roba1', 'roba2', 'cables', 'fanal', 'bidons', 'caixes', 'r_silenci', 'r_finestres', 'r_llum', 'r_terra', 'porta_gran', 'got', 'diposit', 'xemeneia', 'planta', 'pols'];
/** Un nombre fix de 0 a 1 per a cada lloc. */
const atzar = (a: number, b: number, k = 0) => { const s = Math.sin(a * 127.1 + b * 311.7 + k * 74.7) * 43758.5453; return s - Math.floor(s); };
const Y = new THREE.Vector3(0, 1, 0);

export class Acabat implements Munta {
  private llocs = new Map<string, THREE.Matrix4[]>();
  private constructor(private p: Record<string, THREE.Mesh>) {}
  static async carrega(): Promise<Acabat> { const [a, b] = await Promise.all([carregaPeces('barri', 'parets', PARETS_, { marro: 0.25 }), carregaPeces('barri', 'coses', COSES, { marro: 0.4 })]), p = { ...a, ...b }; for (const m of Object.values(p)) m.position.set(0, 0, 0); return new Acabat(p); }
  got(): THREE.BufferGeometry { return this.p.got.geometry; }

  private posa(nom: string, x: number, y: number, z: number, gir = 0, sx = 1, sy = 1, sz = 1): void {
    const l = this.llocs.get(nom) ?? []; this.llocs.set(nom, l); l.push(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromAxisAngle(Y, gir), new THREE.Vector3(sx, sy, sz)));
  }
  munta(c: Carrers): void {
    const P = (n: string, x: number, y: number, z: number, g = 0, sx = 1, sy = 1, sz = 1) => this.posa(n, x, y, z, g, sx, sy, sz), prop = (a: { x: number; z: number }, x: number, z: number, d: number) => Math.hypot(a.x - x, a.z - z) < d;
    let ultim = '';
    for (const w of PARETS) {
      const g = Math.atan2(w.nx, w.nz), a = atzar(w.x, w.z), b = atzar(w.x, w.z, 1), t = atzar(w.x, w.z, 2), marca = MARQUES.some((m) => m.c === w.c && m.f === w.f && m.n.x === w.nx && m.n.z === w.nz), fosc = cobert(w.c + w.nx, w.f + w.nz), porta = prop(PORTA, w.x, w.z, 0.6) || prop(SURT, w.x, w.z, 1.7) && w.nx === 1;
      const trasto = TRASTOS.some((k) => prop(k, w.x, w.z, 1.6)), fanal = FANALS.some((k) => prop(k, w.x, w.z, 1.5));
      // la de baix
      let n = a < 0.24 ? 'b_xapa' : a < 0.42 ? 'b_dogues' : a < 0.58 ? 'b_planxa' : a < 0.7 ? 'b_tubs' : a < 0.86 ? 'b_finestra' : 'b_porta';
      if ((n === 'b_finestra' || n === 'b_porta') && (w.pati || trasto || fanal || fosc) || n === 'b_tubs' && (trasto || w.pati) || n === ultim) n = ['b_xapa', 'b_planxa', 'b_dogues'].filter((k) => k !== ultim)[b < 0.5 ? 0 : 1];
      if (marca || porta) n = 'b_llisa'; if (prop(FINESTRA, w.x, w.z, 0.4) && w.nx === 1) n = 'b_finestra'; const respon = w.nz === 1 && prop(RESPON, w.x, w.z, 0.4); if (respon) n = 'b_finestra'; ultim = n;
      P(n, w.x, 0, w.z, g); if (n === 'b_finestra') P(respon ? 'v_respon' : prop(FINESTRA, w.x, w.z, 0.4) || t < 0.45 ? 'v_ences' : 'v_finestra', w.x, 0, w.z, g);
      if (n === 'b_dogues' && !w.pati && !trasto && t < 0.35) P('r_terra', w.x, 0, w.z, g);
      if (!porta) P('pols', w.x + w.nx * 0.07, 0, w.z + w.nz * 0.07, g, 1, 0.7 + b * 0.7, 1);
      if (n === 'b_finestra' && b < 0.5) P('planta', w.x + w.nx * 0.28 + w.nz * 0.75, 0, w.z + w.nz * 0.28 - w.nx * 0.75, t * 6);
      if (n === 'b_llisa' && !porta && !trasto && !fanal && b < 0.45) P(['r_silenci', 'r_finestres', 'r_llum'][Math.floor(t * 3)], w.x, 0.12, w.z, g); else if (n === 'b_xapa' && !trasto && !fanal && b > 0.72) P(['r_silenci', 'r_finestres', 'r_llum'][Math.floor(t * 3)], w.x + w.nx * 0.09, 0.1, w.z + w.nz * 0.09, g);
      if (porta) { const s = w.nx === 1 ? SURT.clone().setX(w.x) : PORTA.clone().setZ(w.z); P('porta_gran', s.x + w.nx * 0.06, 0, s.z + w.nz * 0.06, g); }
    }
    // els pisos i els cairats: cap al carrer i cap a les teulades veïnes més baixes
    const alt = new Map<string, number>(); for (const k of CASES) for (let x = k.c0; x <= k.c1; x++) for (let y = k.f0; y <= k.f1; y++) alt.set(`${x},${y}`, k.h);
    for (const k of CASES) {
      const w = (k.c1 - k.c0 + 1) * C, d = (k.f1 - k.f0 + 1) * C, cx = (k.c0 + k.c1) / 2 * C, cz = (k.f0 + k.f1) / 2 * C, pis = k.h - 3.4; P('sostre', cx, k.h / 2 - 0.06, cz, 0, w - 0.3, (k.h - 0.12) * 5, d - 0.3);
      for (let x = k.c0; x <= k.c1; x++) for (let y = k.f0; y <= k.f1; y++) for (const [nx, nz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        if (x + nx >= k.c0 && x + nx <= k.c1 && y + nz >= k.f0 && y + nz <= k.f1) continue; const obert = buit(x + nx, y + nz), h = obert ? 0 : alt.get(`${x + nx},${y + nz}`) ?? 99; if (h >= k.h) continue;
        const X = (x + nx / 2) * C, Z = (y + nz / 2) * C, g = Math.atan2(nx, nz), a = atzar(X, Z, 3), pati = alPati(x + nx, y + nz);
        P('cornisa', X, k.h - 0.4, Z, g); if (pis < 0.5) continue; let n = a < 0.3 ? 'd_xapa' : a < 0.55 ? 'd_llistons' : a < 0.72 ? 'd_planxa' : 'd_finestra'; if (n === 'd_finestra' && (pis < 2 || pati || !obert)) n = 'd_llistons';
        P(n, X, 3, Z, g, 1, pis / 2.4, 1); if (n === 'd_finestra') P(atzar(X, Z, 4) < 0.4 ? 'v_alta_e' : 'v_alta', X, 3, Z, g);
      }
      for (const [x, y, sx, sz] of [[k.c0, k.f0, -1, -1], [k.c1, k.f0, 1, -1], [k.c0, k.f1, -1, 1], [k.c1, k.f1, 1, 1]]) if (buit(x + sx, y) && buit(x, y + sz)) P('canto', (x + sx / 2) * C - sx * 0.05, 0, (y + sz / 2) * C - sz * 0.05, 0, 1, k.h, 1);
      if (w * d > 17 && atzar(cx, cz, 5) < 0.55) P('diposit', cx + (atzar(cx, cz, 6) - 0.5) * (w - 2), k.h - 0.1, cz + (atzar(cx, cz, 7) - 0.5) * (d - 2), atzar(cx, cz, 8) * 6);
      if (atzar(cx, cz, 9) < 0.6) P('xemeneia', cx - (atzar(cx, cz, 6) - 0.5) * (w - 1.6), k.h - 0.1, cz - (atzar(cx, cz, 7) - 0.5) * (d - 1.2), atzar(cx, cz, 10) * 6);
    }
    for (let f = 4; f <= 8; f++) P('cobert', 23 * C, 0, f * C);
    for (const t of TRASTOS) P(t.caixes ? 'caixes' : 'bidons', t.x, 0, t.z, t.gir + (Math.sin(t.x * 9) > 0 ? Math.PI : 0), 1, 1, 0.94);
    for (const f of FANALS) { const n = [[1, 0], [-1, 0], [0, 1], [0, -1]].find(([x, z]) => { const a = Math.round((f.x - x * 0.4) / C), b = Math.round((f.z - z * 0.4) / C); return !buit(a, b); }) ?? [0, 1]; P('fanal', f.x, f.y, f.z, Math.atan2(n[0], n[1])); }
    // de banda a banda dels carrers estrets: roba estesa i cables (mai al pati ni al pas cobert)
    for (let f = 0; f < 16; f++) for (let x = 0; x < 25; x++) { if (!buit(x, f) || alPati(x, f) || cobert(x, f)) continue; const ew = !buit(x - 1, f) && !buit(x + 1, f), ns = !buit(x, f - 1) && !buit(x, f + 1); if (!ew && !ns) continue; const a = atzar(x, f, 11), g = ew ? 0 : Math.PI / 2; if (a < 0.2) P(a < 0.1 ? 'roba1' : 'roba2', x * C, 0.4, f * C, g); else if (a < 0.42) P('cables', x * C, -0.35, f * C, g); }
    this.escriu(c);
  }
  private respon!: THREE.MeshStandardNodeMaterial;
  /** El llum de la finestra que torna els cops s'apaga, i ja no es torna a encendre (1771). */
  apagaRespon(): void { this.respon.emissiveIntensity = 0; }
  /** De cada peça, una sola malla amb totes les còpies. */
  private escriu(c: Carrers): void {
    const llum = (n: string, k: number) => { const o = this.p[n], m = (o.material as THREE.MeshStandardNodeMaterial).clone(); m.color.set('#2a1c10'); m.normalMap = m.roughnessMap = null; m.roughness = 0.4; m.emissive.set('#ff9440'); m.emissiveMap = m.map; m.emissiveIntensity = k; return m; }, fosc = (this.p.v_finestra.material as THREE.MeshStandardNodeMaterial).clone(); fosc.color.set('#39434a'); fosc.roughnessMap = null; fosc.normalMap = null; fosc.roughness = 0.18;
    const de: Record<string, [string, THREE.Material]> = { v_ences: ['v_finestra', llum('v_finestra', 1.5)], v_respon: ['v_finestra', this.respon = llum('v_finestra', 1.5)], v_alta_e: ['v_alta', llum('v_alta', 1.2)], v_finestra: ['v_finestra', fosc], v_alta: ['v_alta', fosc] };
    // (1723) la roba estesa s'esvaeix quan és a tocar de la càmera: no tapa mai el carrer
    for (const n of ['roba1', 'roba2']) { const m = (this.p[n].material as THREE.MeshStandardNodeMaterial).clone(); m.transparent = true; m.opacityNode = smoothstep(1.8, 3.4, length(positionWorld.sub(cameraPosition))); de[n] = [n, m]; }
    for (const [n, l] of this.llocs) { const o = this.p[de[n]?.[0] ?? n], i = new THREE.InstancedMesh(o.geometry, de[n]?.[1] ?? o.material as THREE.Material, l.length); l.forEach((m, k) => i.setMatrixAt(k, m)); i.instanceMatrix.needsUpdate = true; i.computeBoundingSphere(); i.receiveShadow = true; i.castShadow = !n.startsWith('v_') && !n.startsWith('r_') && n !== 'pols' && n !== 'cables'; i.name = n; c.gris.add(i); }
    for (const b of c.bombetes) { b.scale.setScalar(0.62); b.position.y -= 0.03; }
  }
}
