import * as THREE from 'three/webgpu';
import { Fn, abs, attribute, cameraPosition, dot, exp, float, length, max, mix, modelWorldMatrix, normalize, positionLocal, positionWorld, smoothstep, sub, time, transformNormalToView, vec2, vec3, vec4 } from 'three/tsl';
import { soroll as mx_noise_float } from './soroll-pantalla';
import type { Atmosfera } from './atmosfera';
import type { Terreny } from './terreny';
import type { Fil } from './gris/vall';
import { cs } from './tsl';
import { Estela } from './gris/estela';

/** El cel que es reflecteix a l'aigua, vist des d'on és la càmera: rasant, l'horitzó; de prop, a sobre, gairebé res. */
export const reflex = (atm: Atmosfera, n: any) => { const v = normalize(cameraPosition.sub(positionWorld)), c = max(dot(v, n), 0), f = sub(1, c).pow(5).mul(0.9).add(0.03); return { f, cel: mix(atm.horitzo as any, atm.zenit as any, smoothstep(0, 0.6, c)).mul(0.62) }; };
/** Les ones: un pendent petit que s'esvaeix de lluny (si no, parpelleja). */
export const ones = (xz: any, amb: any, vel: any = 1) => {
  const t: any = time.mul(vel), g = (p: any): any => mx_noise_float(vec3(p, t.mul(0.5))).add(mx_noise_float(vec3(p.mul(2.7).add(7) as any, t.mul(0.9))).mul(0.5)), e = 0.12, p = xz.mul(0.55), a: any = g(p);
  return normalize(vec3(a.sub(g(p.add(vec2(e, 0)))).mul(amb), float(e * 6), a.sub(g(p.add(vec2(0, e)))).mul(amb)));
};

/** L'aigua del llac: un pla amb el nivell que mana l'atmosfera (baixa quan l'aire marxa). Amb aigua.bin, acaba a la riba i es veu més fosca on és més fonda. */
/** Amb `fora`, un altre pla per a l'aigua que surt del llac (la riuada de l'acte 4 de la Gris): on és, quina mida té i on hi ha aigua (una màscara
 * en lloc de la del llac). Quan es veu, ho diu qui el fa servir (`visible`, cada fotograma: amagat, onBeforeRender ja no es crida). */
export interface AiguaFora { x: number; z: number; mida: number; mascara: (dades: any) => any }
/** Amb `estela`, l'aigua sap on és la barca (gris/estela.ts): no es veu a dins del buc, i deixa el forat de la malla de prop. `prop`: és aquesta malla, que puja i
 * baixa amb les ones i en té l'escuma. */
export function feAigua(ter: Terreny, atm: Atmosfera, fora?: AiguaFora, estela?: Estela, prop = false): THREE.Mesh {
  const L = ter.info.llac, dades = ter.aigua(positionWorld.xz);
  const g = prop ? Estela.geometria() : fora ? new THREE.PlaneGeometry(fora.mida, fora.mida, 1, 1) : new THREE.PlaneGeometry(L.rx * 2.6, L.rz * 2.6, 1, 1); if (!prop) g.rotateX(-Math.PI / 2);
  const m = new THREE.MeshStandardNodeMaterial({ roughness: dades ? 0.16 : 0.06, metalness: 0.0, transparent: true });
  const lluny = length(positionWorld.sub(cameraPosition));
  if (!dades) {
    m.colorNode = Fn(() => {
      const ona = mx_noise_float(positionWorld.xz.mul(0.08).add(time.mul(0.05))).mul(0.5).add(0.5);
      return mix(cs(0.10, 0.20, 0.26), cs(0.20, 0.32, 0.36), ona);
    })();
    m.opacityNode = Fn(() => mix(float(0.55), float(0.92), smoothstep(5, 80, lluny)))();
  } else {
    const fons = max(atm.aigua.sub(dades.b), 0), força: any = atm.vent.mul(0.8).add(0.2), amb = mix(float(0.35), float(0.05), smoothstep(15, 160, lluny)).mul(força), n0 = ones(positionWorld.xz, amb);
    // a prop de la barca, les seves ones s'hi sumen; i la malla puja i baixa (el pendent d'ones(), tornat a alçada)
    let n: any = n0; const buc: any = estela?.alBuc();
    if (estela && prop) {
      const p: any = estela.pendent(positionWorld.xz); n = normalize(vec3(n0.x.div(n0.y).sub(p.x), 1, n0.z.div(n0.y).sub(p.y)));
      const w: any = modelWorldMatrix.mul(vec4(positionLocal, 1)).xz, q = w.mul(0.55), mar = mx_noise_float(vec3(q, time.mul(0.5))).add(mx_noise_float(vec3(q.mul(2.7).add(7) as any, time.mul(0.9))).mul(0.5)).mul(0.08).mul(força);
      m.positionNode = positionLocal.add(vec3(0, estela.alcada(w, mar), 0));
    }
    m.normalNode = transformNormalToView(n); const r = reflex(atm, n);
    // a un pam de fondària es veu el fons; a dos metres, ja no
    const tapa = sub(1, exp(fons.mul(-1.35)));
    // (1507) a tocar de la riba, on no hi ha ni un pam d'aigua, el reflex del cel (rasant, de lluny) feia franges blanques com de neu: s'hi apaga
    const fr = r.f.mul(smoothstep(0.04, 0.5, fons));
    const blanc: any = estela && prop ? estela.escuma(positionWorld.xz, buc) : float(0);
    // el buc es reflecteix a l'aigua del costat, trencat per les ones, i li treu cel
    const casc: any = estela && prop ? exp(max(buc.add(n.x.add(n.z).mul(0.5)), 0).mul(-4)).mul(0.55) : float(0);
    m.colorNode = Fn(() => mix(mix(cs(0.30, 0.38, 0.35), cs(0.07, 0.16, 0.19), smoothstep(0.2, 4, fons)).mul(sub(1, fr)).add(cs(0.36, 0.42, 0.37).mul(casc).mul(0.35)), cs(0.80, 0.85, 0.86), blanc))();
    m.emissiveNode = r.cel.mul(fr).mul(sub(1, blanc)).mul(sub(1, casc));
    // una línia suau on toca la riba
    const riba = smoothstep(0.02, 0.10, fons).mul(sub(1, smoothstep(0.10, 0.34, fons.add(mx_noise_float(vec3(positionWorld.xz.mul(0.9), time.mul(0.25))).mul(0.14))))).mul(0.25);
    const llac: any = smoothstep(0.05, 0.5, dades.r), on: any = !fora ? llac : prop ? max(llac, fora.mascara(dades).mul(estela!.riuada)) : fora.mascara(dades);
    const lliure: any = !estela ? float(1) : prop ? smoothstep(-0.035, -0.02, buc) : sub(1, estela.forat());
    m.opacityNode = Fn(() => max(max(max(tapa, fr), riba), blanc).mul(on).mul(smoothstep(0, 0.04, fons)).mul(lliure))();
    m.alphaTest = 0.01; m.depthWrite = false;
  }
  const mesh = new THREE.Mesh(g, m); mesh.renderOrder = 2; if (prop) mesh.frustumCulled = false; mesh.userData.aigua = !!dades;      // (dibuix.ts: al gravat, l'aigua opaca, que tapi el que és a sota: 1566)
  mesh.position.set(fora ? fora.x : L.x, 0, fora ? fora.z : L.z); mesh.receiveShadow = !!dades;
  if (prop) return mesh;      // (on és i si es veu, ho diu estela.ts)
  mesh.onBeforeRender = () => { mesh.position.y = atm.aigua.value as number; mesh.visible = (atm.aigua.value as number) > L.fons + 0.05 && (!fora || mesh.visible); };
  return mesh;
}

/** Un fil d'aigua que corre per la llera (el rierol de sota la presa i el que hi arriba). S'eixuga quan l'aire marxa. */
export function feFil(f: Fil[], atm: Atmosfera, marge = 2.2): THREE.Mesh {
  const pos: number[] = [], cor: number[] = [], idx: number[] = []; let s = 0;
  f.forEach((p, i) => {
    const a = f[Math.max(0, i - 1)], b = f[Math.min(f.length - 1, i + 1)], l = Math.hypot(b.x - a.x, b.z - a.z) || 1, nx = -(b.z - a.z) / l, nz = (b.x - a.x) / l, w = p.w + marge;
    if (i) s += Math.hypot(p.x - f[i - 1].x, p.z - f[i - 1].z);
    for (const k of [-1, 1]) { pos.push(p.x + nx * w * k, p.y - 0.30, p.z + nz * w * k); cor.push(k * w, s, i / 4); }
    if (i) { const q = i * 2; idx.push(q - 2, q, q - 1, q - 1, q, q + 1); }
  });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('corrent', new THREE.Float32BufferAttribute(cor, 3)); g.setIndex(idx); g.computeVertexNormals();
  const m = new THREE.MeshStandardNodeMaterial({ roughness: 0.18, transparent: true, side: THREE.DoubleSide }); m.depthWrite = false;
  // (2127) un rierol, de lluny: les ones i l'escuma no hi caben en un píxel i feien ratlletes blanques; s'hi fonen
  const lluny: any = marge > 1 ? smoothstep(10, 52, cameraPosition.distance(positionWorld)) : float(0);
  const c: any = attribute('corrent', 'vec3'), q = vec2(c.x, c.y.sub(time.mul(1.1))), n: any = normalize(mix(ones(vec2(c.x.mul(3.2), q.y.mul(1.5)), 0.4, 1.4) as any, vec3(0, 1, 0), lluny.mul(0.92))); m.normalNode = transformNormalToView(n);
  // (2182) amb les ones foses, la llera era un mirall pla i el sol hi cremava un tros sencer: de lluny, més rugosa
  m.roughnessNode = mix(float(0.18), float(0.6), lluny) as any;
  const r = reflex(atm, n), escuma: any = mix(smoothstep(0.42, 0.75, mx_noise_float(vec2(c.x.mul(4.5), q.y.mul(1.1))).add(mx_noise_float(vec2(c.x.mul(13), q.y.mul(3.7))).mul(0.6))), smoothstep(-0.2, 0.9, mx_noise_float(vec2(c.x.mul(0.5), q.y.mul(0.16)))).mul(0.3), lluny);
  m.colorNode = mix(cs(0.17, 0.24, 0.23), cs(0.80, 0.84, 0.84), escuma.mul(0.55)).mul(sub(1, r.f)); m.emissiveNode = r.cel.mul(r.f).mul(0.55);
  m.opacityNode = max(float(0.5), max(r.f, escuma.mul(0.7))).mul(smoothstep(0.12, 0.45, atm.d)).mul(sub(1, smoothstep(2.2, 3.4, abs(c.x))));
  const o = new THREE.Mesh(g, m); o.receiveShadow = true; o.renderOrder = 2; return o;
}
