/**
 * El túnel d'acoblament, de la Cantimplora a Nimbus (2026-12-30): rodó, de lona i cèrcols, amb ulls de bou i tres portes. Substitueix la mànega de dues pells, amb
 * les purgues. El que es veu és de Blender (models/tunel.py: les mateixes mides); aquí hi ha el que topa, el que es mou (la roda i l'anell de la unió, la
 * mànega que s'hi connecta, les fulles de les dues portes), els pilots, la finestreta on se signa, el comptador de visites i el que es veu a fora.
 */
import * as THREE from 'three/webgpu';
import { abs, clamp, float, floor, fract, max, mix, positionLocal, positionWorld, sin, smoothstep, step, vec3 } from 'three/tsl';
import type { Caixes, Solta } from '../caixes';
import { finestraGent } from '../finestra';
import { vesteix } from '../portes';
import { pintaLluna } from '../lluna';
import { pintaEstrelles } from './proa';

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
/** D'on a on va, on és la unió, i l'eix i el radi del tub. */
export const TUNEL = { x0: 40, x1: 80, unio: 60, y: 1.15, z: 3.1, r: 1.45 } as const;
/** Els ulls de bou de la paret del moll (moll.ts): la z de cadascun. */
export const ULLS_MOLL = [5.55, 10.45];
/** On apareix la Vet quan surt de la Cantimplora: prou endins perquè la càmera, darrere seu, hi càpiga. Una paret invisible no la deixa tornar enrere. */
export const ENTRADA = TUNEL.x0 + 2;
/** Les portes: la de la unió i la de Nimbus. */
const PORTA2 = 60.62, PORTA3 = 80;
/** El color de les caixes del túnel: cisterna.py no les cou (el model és tunel.py). */
export const TUNEL_C = '#6e6a5e';
/** On posar-se i on va la mà, per a cada cosa que s'hi toca. */
export const LLOCS_T = {
  roda: V(59.35, 1.25, 3.6), maRoda: V(59.35, 1.3, TUNEL.z + TUNEL.r - 0.15), racord: V(59.75, 0.8, 2.6), maRacord: V(60.15, 0.5, 2.18), interfon: V(79.1, 1.25, 2.6), maInterfon: V(79.15, 1.28, 1.84),
  firma: V(81.45, 1, 0.78), maFirma: V(81.5, 1.02, 0.3), porta3: V(80.75, 1, 3.1), maPorta3: V(80.14, 1.2, 3.25), porta0: V(89.3, 1, 3.2), maPorta0: V(89.75, 1.1, 3.2),
};
/** Quant s'aparta cada fulla, l'anell de la unió abans de tancar-la, i com penja la mànega sense connectar. */
const OBRE = 1.42, ANELL = 0.36, PENJA = 0.36;

/** Una porta rodona de dues fulles: `obre` mana, `k` és on és ara (0 tancada, 1 oberta). */
class Porta {
  obre = false; k = 0;
  constructor(private a: THREE.Object3D, private b: THREE.Object3D, private cos: Solta, private z: number) {}
  pas(dt: number): void { const v = dt / 1.1; this.k = this.obre ? Math.min(1, this.k + v) : Math.max(0, this.k - v); const s = this.k * this.k * (3 - 2 * this.k) * OBRE; this.a.position.z = this.z - s; this.b.position.z = this.z + s; this.cos.solida(this.k < 0.7); }
  /** De cop, sense moviment. */
  posa(oberta: boolean): void { this.obre = oberta; this.k = oberta ? 1 : 0; this.pas(0); }
}

export type Tunel = ReturnType<typeof feTunel>;
export function feTunel(scene: THREE.Scene, b: Caixes, peca: (scene: THREE.Object3D, geo: THREE.BufferGeometry, c: string, p: THREE.Vector3) => THREE.Mesh, toca: string) {
  const M = TUNEL, cx = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number) => b.posa((x0 + x1) / 2, y0, (z0 + z1) / 2, x1 - x0, y1 - y0, z1 - z0, TUNEL_C);
  const cos = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number): Solta => { const s = b.solta((x0 + x1) / 2, y0, (z0 + z1) / 2, x1 - x0, y1 - y0, z1 - z0, TUNEL_C); s.mesh.visible = false; return s; };
  // ---- El que topa: el terra, les dues bandes (la de la mànega de l'aigua, més endins), les brancals de les portes i la paret de l'entrada ----
  cx(M.x0, M.x1, -0.3, 0, M.z - 0.95, M.z + 0.95); cx(M.x0, M.x1, 2.6, 2.7, M.z - 1.45, M.z + 1.45); cx(M.x0, M.x1, 0, 2.6, M.z - 1.55, M.z - 1.45); cx(M.x0, M.x1, 0, 2.6, M.z + 1.45, M.z + 1.55); cx(M.x0 - 0.3, M.x0, 0, 2.6, M.z - 1.55, M.z + 1.55);
  // (1885) davant de l'interfon i de la roda de la unió, les bandes s'enretiren: si no, la mà no hi arribava
  cos(M.x0, 78.6, 0, 2.6, M.z - 1.45, M.z - 0.7); cos(78.6, 79.7, 0, 2.6, M.z - 1.45, M.z - 1); cos(79.7, M.x1, 0, 2.6, M.z - 1.45, M.z - 0.7);
  cos(M.x0, 58.8, 0, 2.6, M.z + 0.88, M.z + 1.45); cos(58.8, 59.9, 0, 2.6, M.z + 1.08, M.z + 1.45); cos(59.9, M.x1, 0, 2.6, M.z + 0.88, M.z + 1.45);
  cos(M.x0 + 1.35, M.x0 + 1.45, 0, 2.6, M.z - 1, M.z + 1);
  for (const x of [PORTA2, PORTA3]) { const g = x === PORTA3 ? 0.17 : 0.12; cos(x - g, x + g, 0, 2.6, M.z - 1.5, M.z - 0.62); cos(x - g, x + g, 0, 2.6, M.z + 0.62, M.z + 1.5); }

  // ---- El que es mou ----
  const roda = peca(scene, new THREE.TorusGeometry(0.2, 0.025, 8, 24), toca, V(59.35, 1.25, M.z + M.r - 0.17));
  const anell = peca(scene, new THREE.CylinderGeometry(M.r - 0.06, M.r - 0.06, 0.24, 48, 1, true).rotateZ(Math.PI / 2), '#8f9599', V(59.92, M.y, M.z)); (anell.material as THREE.Material).side = THREE.DoubleSide;
  const racord = peca(scene, new THREE.CylinderGeometry(0.105, 0.105, 1.4, 16).rotateZ(Math.PI / 2).translate(0.7, 0, 0), toca, V(59, 0.42, 2));
  const mitja = (x: number, s: number) => { const g = new THREE.CylinderGeometry(1.3, 1.3, 0.07, 32, 1, false, s > 0 ? Math.PI / 2 : -Math.PI / 2, Math.PI).rotateY(0).rotateZ(Math.PI / 2); return peca(scene, g, '#7d8488', V(x, M.y, M.z)); };
  const f2 = [mitja(PORTA2, -1), mitja(PORTA2, 1)], f3 = [mitja(PORTA3, -1), mitja(PORTA3, 1)];
  const porta2 = new Porta(f2[0], f2[1], cos(PORTA2 - 0.06, PORTA2 + 0.06, 0, 2.6, M.z - 0.7, M.z + 0.7), M.z), porta3 = new Porta(f3[0], f3[1], cos(PORTA3 - 0.06, PORTA3 + 0.06, 0, 2.6, M.z - 0.7, M.z + 0.7), M.z);
  /** La unió: `tanca`, l'anell ajuntat; `connecta`, la mànega endollada. */
  const unio = { tanca: false, connecta: false, k: 0, m: 0 };

  // ---- Els pilots de les dues portes: vermell, tancada; verd, oberta ----
  const pilot = (x: number, y: number, porta: Porta) => { const m = new THREE.MeshBasicNodeMaterial(), o = new THREE.Mesh(new THREE.SphereGeometry(0.04, 16, 10), m); o.position.set(x, y, M.z); scene.add(o); return () => m.color.set(porta.obre || porta.k > 0.05 ? 0x3dff7a : 0xff3a20); };
  const pilots = [pilot(60.47, 2.46, porta2), pilot(79.8, 2.47, porta3), pilot(80.2, 2.5, porta3)];

  // ---- A l'altra banda: la porta dels vestidors, tancada mentre hi hagi visites; la finestreta on se signa, i el comptador de sobre la porta ----
  const porta0 = b.solta(90, 0, 3.2, 0.3, 2.4, 2, '#5b626a'), p0 = { obre: false, k: 0 };
  /** (1890) Corre cap a dins de la paret. */
  const pas0 = (dt: number) => { p0.k = THREE.MathUtils.clamp(p0.k + (p0.obre ? dt : -dt) / 1.1, 0, 1); porta0.mesh.position.z = 3.2 + p0.k * p0.k * (3 - 2 * p0.k) * 1.96; porta0.solida(p0.k < 0.7); };
  vesteix('porta', [{ nom: 'porta', pare: porta0.mesh, grisos: [porta0.mesh] }, { nom: 'marc', pare: scene, pos: V(90, 1.2, 3.2), grisos: [] }]);
  const finestra = finestraGent(scene, V(81.45, 1.45, 0.005), 2.3, 1.58, { peus: -1.45, marc: 'marcMg', home: 'mira', alt: 1.06 });
  // (2026-12-30) res de cartells que ho expliquin: el mateix comptador, una figura i un número, a sobre de les dues portes. Taronja, mentre hi ha algú; verd, a zero
  const llenc = typeof document === 'undefined' ? null : document.createElement('canvas'); if (llenc) { llenc.width = 512; llenc.height = 256; }
  const cara = llenc && new THREE.CanvasTexture(llenc); if (cara) { cara.colorSpace = THREE.SRGBColorSpace; cara.anisotropy = 8; }
  for (const [x, y, ry] of [[80.18, 2.88, Math.PI / 2], [89.83, 2.84, -Math.PI / 2]]) {
    const z = ry > 0 ? M.z : 3.2, caixa = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.44, 0.05), new THREE.MeshStandardNodeMaterial({ color: '#3a3e42', roughness: 0.5, metalness: 0.4 }));
    const pantalla = new THREE.Mesh(new THREE.PlaneGeometry(0.76, 0.38), new THREE.MeshBasicNodeMaterial({ map: cara }));
    caixa.position.set(x - Math.sign(ry) * 0.02, y, z); pantalla.position.set(x + Math.sign(ry) * 0.012, y, z); caixa.rotation.y = pantalla.rotation.y = ry; scene.add(caixa, pantalla);
  }
  /** Quantes visites diu el comptador que hi ha a dins. */
  const compta = (n: number) => {
    const g = llenc?.getContext('2d'); if (!g || !cara) return;
    g.fillStyle = '#15181a'; g.fillRect(0, 0, 512, 256); g.fillStyle = g.shadowColor = n ? '#ff9a4a' : '#7fdc98'; g.shadowBlur = 14;
    g.beginPath(); g.arc(150, 66, 28, 0, 7); g.fill(); g.beginPath(); g.roundRect(108, 104, 84, 118, [38, 38, 8, 8]); g.fill();      // la figura
    g.font = '700 190px ui-monospace, monospace'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(String(n), 350, 138); cara.needsUpdate = true;
  };
  compta(0);

  // ---- A fora, pels ulls de bou: les estrelles, la Grisa a la dreta i la closca de Nimbus al davant ----
  const fora = new THREE.Group(); fora.position.set(M.unio, 0, M.z); scene.add(fora);
  if (typeof window !== 'undefined') {
    const volta = (r: number, h: number, y: number, t0: number, tl: number, map: THREE.Texture) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 64, 1, true, t0, tl), new THREE.MeshBasicNodeMaterial({ map, side: THREE.BackSide })); m.position.y = y; fora.add(m); };
    const cel = pintaEstrelles(); cel.wrapS = THREE.RepeatWrapping; cel.repeat.x = 3; volta(122, 122, 0, 0, Math.PI * 2, cel);
    const lluna = pintaLluna(); lluna.wrapS = THREE.RepeatWrapping; lluna.repeat.x = -1; volta(118, 62, -14, 0.86 - 0.5, 1.0, lluna);
    fora.add(closca());
  }

  /** Cada fotograma. Torna true mentre alguna cosa es mou. */
  const pas = (dt: number): boolean => {
    const damp = THREE.MathUtils.damp; unio.k = damp(unio.k, unio.tanca ? 1 : 0, 2.6, dt); unio.m = damp(unio.m, unio.connecta ? 1 : 0, 5, dt);
    roda.rotation.z = unio.k * 5.2; anell.position.x = 59.92 + ANELL * (1 - unio.k); racord.rotation.set(0, -PENJA * (1 - unio.m), -0.06 * (1 - unio.m));
    const mou = porta2.k !== +porta2.obre || porta3.k !== +porta3.obre || p0.k !== +p0.obre; porta2.pas(dt); porta3.pas(dt); pas0(dt); for (const p of pilots) p(); return mou;
  };
  /** De cop: com s'ha de veure en obrir una partida, o a l'epíleg (tot obert). */
  const posa = (o: { unio: number; porta2: boolean; porta3: boolean; porta0: boolean; dins: number }) => { unio.tanca = o.unio > 0; unio.connecta = o.unio > 1; unio.k = +unio.tanca; unio.m = +unio.connecta; porta2.posa(o.porta2); porta3.posa(o.porta3); p0.obre = o.porta0; p0.k = +o.porta0; compta(o.dins); pas(0); };
  return { roda, unio, porta2, porta3, porta0, obre0: () => { p0.obre = true; }, finestra, compta, fora, pas, posa,
    /** Les peces de l'acabat (models/tunel.py), cadascuna penjada de la seva. La de repòs és la tancada i connectada: cal cridar `repos` abans de penjar-les. */
    peces: { rodaU: roda, anellU: anell, racord, porta2a: f2[0], porta2b: f2[1], porta3a: f3[0], porta3b: f3[1] } as Record<string, THREE.Object3D>,
    repos: () => { roda.rotation.z = 0; anell.position.x = 59.92; racord.rotation.set(0, 0, 0); for (const f of [...f2, ...f3]) f.position.z = M.z; } };
}

/** La closca de Nimbus, davant: una paret de planxes grises amb finestres enceses i balises vermelles, amb el forat on arriba el túnel. */
function closca(): THREE.Mesh {
  const s = new THREE.Shape([[-34, -16], [9, -16], [12, -9], [12, 8], [7, 15], [-30, 15], [-34, 10]].map(([a, c]) => new THREE.Vector2(a, c))); s.holes.push(new THREE.Path().absarc(0, TUNEL.y, 1.7, 0, Math.PI * 2, true));
  for (const z of ULLS_MOLL) s.holes.push(new THREE.Path().absarc(z - TUNEL.z, 1.55, 0.5, 0, Math.PI * 2, true));      // (2132: els ulls de bou del moll)
  const m = new THREE.MeshBasicNodeMaterial(), p: any = positionLocal, u: any = p.x, v: any = p.y, junta = (q: any, d: number): any => smoothstep(0.035, 0.015, abs(fract(q.div(d)).sub(0.5)).mul(d));
  const casella = floor(u.div(3)).mul(12.9898).add(floor(v.div(2.4)).mul(78.233)), atzar: any = fract(sin(casella).mul(43758.5453)), fila: any = floor(v.div(4)), fx: any = abs(fract(u.div(1.6)).sub(0.5)), fy: any = abs(fract(v.div(4)).sub(0.5)).mul(4);
  const hiHa: any = step(0.45, fract(sin(floor(u.div(1.6)).mul(7.31).add(fila.mul(3.7))).mul(1375.1))).mul(step(3.2, max(abs(u), abs(v.sub(TUNEL.y))))), finestres: any = step(fx, 0.28).mul(step(fy, 0.42)).mul(hiHa);
  const llum: any = clamp(v.mul(0.022).add(0.55), 0.2, 1), xapa: any = mix(vec3(0.055, 0.062, 0.07), vec3(0.095, 0.104, 0.115), atzar).mul(float(1).sub(max(junta(u, 3), junta(v, 2.4)).mul(0.6))).mul(llum);
  m.colorNode = mix(xapa, vec3(1.0, 0.82, 0.55).mul((sin((positionWorld as any).z.mul(3)) as any).mul(0.12).add(0.75)), finestres); m.side = THREE.DoubleSide;
  // (la forma és al pla xy: x, cap a la dreta de qui ve pel túnel, és +z del joc)
  const o = new THREE.Mesh(new THREE.ShapeGeometry(s, 24), m); o.rotation.y = -Math.PI / 2; o.position.set(TUNEL.x1 - TUNEL.unio - 0.35, 0, 0);
  for (const [x, y] of [[9, 14], [-30, 14], [11.6, -8]]) { const l = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 8), new THREE.MeshBasicNodeMaterial({ color: 0xff3322 })); l.position.set(x, y, 0.3); o.add(l); }
  return o;
}
