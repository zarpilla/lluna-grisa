/**
 * L'aigua de dins (1702): el canal de Cabal i la resclosa de la presa. Com que aquí la llum és cuita i no hi ha cel, el material ho calcula tot: el fons que
 * es veu a través (més fosc i més tenyit com més aigua hi ha pel mig), el reflex dels llums del sostre i de les parets, i la vora mullada on toca la paret.
 */
import * as THREE from 'three/webgpu';
import { abs, cameraPosition, clamp, dot, exp, float, length, max, min, mix, mx_noise_float, normalize, positionLocal, positionWorld, reflect, smoothstep, time, vec2, vec3 } from 'three/tsl';

export interface AiguaDins {
  /** Els costats que l'aigua toca. */ x0: number; x1: number; z0: number; z1: number;
  /** El terra de sota i el sostre. */ fons: number; sostre: number;
  /** Els llums del sostre: x, z, ample i fons. */ llums: [number, number, number, number][];
  /** Cap on corre (m/s, al llarg de x). */ corre?: number;
  /** El color de l'aigua fonda. */ to?: THREE.Node<any>;
  /** Quanta llum hi ha a la sala. */ claror?: number;
  /** Costats sense paret: no hi ha vora mullada. */ obert?: ('x0' | 'x1' | 'z0' | 'z1')[];
  /** Quant s'hi mouen les ones (1, com sempre; un bassal, gairebé gens). */ calma?: number;
  /** Els llums del sostre, al reflex, sense vora: quanta llum fan (amb la sala a les fosques, la taca dura semblava un paper que surava: 2124). */ suau?: number;
  /** Una gota que hi cau: on, i quants segons fa (1830). */ gota?: { x: number; z: number; t: THREE.Node<any> };
}
/** Els cercles que fa una gota: `t`, els segons des que ha caigut. */
const cercles = (q: any, g: NonNullable<AiguaDins['gota']>): any => { const d: any = length(q.sub(vec2(g.x, g.z))), r: any = d.sub((g.t as any).mul(0.34)); return r.mul(70).sin().mul(exp(abs(r).mul(-15))).mul(exp((g.t as any).mul(-1.3))).mul(1.3); };

export function aiguaDins(o: AiguaDins): THREE.MeshBasicNodeMaterial {
  const calma = o.calma ?? 1;
  const m = new THREE.MeshBasicNodeMaterial(), w: any = positionWorld, claror = o.claror ?? 1, corre = o.corre ?? 0;
  const p: any = vec2(w.x.sub(time.mul(corre)), w.z);
  // les ones: dues mides; amb corrent, estirades al llarg de l'aigua
  const alt = (q: any): any => mx_noise_float(vec3(q.x.mul(corre ? 1.1 : 1.5), q.y.mul(1.9), time.mul(0.35))).add(mx_noise_float(vec3(q.x.mul(corre ? 3.4 : 5), q.y.mul(6.2), time.mul(0.7))).mul(0.32)).add(mx_noise_float(vec3(q.mul(15), time)).mul(0.07)).mul(calma).add(o.gota ? cercles(q, o.gota) : 0);
  const e = 0.03, h0: any = alt(p), n: any = normalize(vec3(alt(p.add(vec2(e, 0))).sub(h0).mul(-0.055 / e), 1, alt(p.add(vec2(0, e))).sub(h0).mul(-0.055 / e)));
  const v: any = normalize(w.sub(cameraPosition)), c: any = max(dot(v.negate(), n), 0.02), f: any = float(1).sub(c).pow(5).mul(0.97).add(0.03);
  // a través: la mirada es doblega i arriba al fons (o a la paret, si hi és abans)
  const baixa: any = max(v.y.negate(), 0.12), doblega: any = v.xz.div(1.33).add(n.xz.mul(0.22)), prof: any = max(w.y.sub(o.fons), 0.01), vy: any = float(1).sub(float(1).sub(baixa.mul(baixa)).div(1.77)).sqrt(), llarg: any = prof.div(vy);
  const terra: any = w.xz.add(doblega.mul(llarg)), dins: any = clamp(terra, vec2(o.x0, o.z0), vec2(o.x1, o.z1)), paret: any = smoothstep(0, 0.05, length(terra.sub(dins)));
  const taques: any = mx_noise_float(vec3(dins.mul(0.9), 2)).mul(0.5).add(0.5), gra: any = mx_noise_float(vec3(dins.mul(7), 5)).mul(0.5).add(0.5), junta: any = smoothstep(0.02, 0.008, abs(dins.x.div(2.4).fract().sub(0.5)).mul(2.4));
  let fons: any = mix(vec3(0.13, 0.125, 0.09), vec3(0.055, 0.065, 0.04), taques).mul(gra.mul(0.5).add(0.72)).mul(float(1).sub(junta.mul(0.45)));
  fons = mix(fons, vec3(0.1, 0.105, 0.085).mul(gra.mul(0.3).add(0.8)), paret);
  // les càustiques: la llum del sostre, trencada per les ones, balla al fons
  const ca: any = abs(mx_noise_float(vec3(dins.x.sub(time.mul(corre * 0.6)).mul(2.6), dins.y.mul(2.6), time.mul(0.55)))); fons = fons.mul(smoothstep(0.22, 0, ca).mul(0.2 * calma).add(0.92));
  const to: any = o.to ?? vec3(0.035, 0.065, 0.055), opac: any = exp(llarg.mul(-1.35)); let sota: any = mix(to.mul(h0.mul(0.12).add(1)), fons, opac);
  // el reflex: el sostre amb els llums, o la paret
  const r: any = reflect(v, n), ry: any = max(r.y, 0.05), dalt: any = w.xz.add(r.xz.mul(float(o.sostre).sub(w.y).div(ry)));
  let refl: any = vec3(0.2, 0.185, 0.155); const fora: any = max(max(float(o.x0).sub(dalt.x), dalt.x.sub(o.x1)), max(float(o.z0).sub(dalt.y), dalt.y.sub(o.z1))); refl = mix(refl, vec3(0.13, 0.13, 0.115), smoothstep(-0.2, 0.3, fora));
  for (const [x, z, a, b] of o.llums) { const q: any = max(abs(dalt.sub(vec2(x, z))).sub(vec2(a / 2, b / 2)), 0), l: any = length(q); refl = refl.add(vec3(1, 0.84, 0.64).mul(o.suau === undefined ? smoothstep(0.12, 0, l).mul(6).add(exp(l.mul(-1.6)).mul(0.35)) : exp(l.mul(-2.2)).mul(o.suau * 6))); }
  // la vora: una línia fina més clara, amb l'aigua que hi puja i baixa, i l'ombra de la paret
  const g = o.obert ?? [], vores: any[] = []; if (!g.includes('x0')) vores.push(w.x.sub(o.x0)); if (!g.includes('x1')) vores.push(float(o.x1).sub(w.x)); if (!g.includes('z0')) vores.push(w.z.sub(o.z0)); if (!g.includes('z1')) vores.push(float(o.z1).sub(w.z));
  if (vores.length) { const d: any = vores.reduce((a, b) => min(a, b)), on: any = mx_noise_float(vec3(p.mul(4), time.mul(0.6))).mul(0.02);
    sota = sota.mul(mix(float(0.62), float(1), smoothstep(0, 0.45, d))).add(vec3(0.16, 0.165, 0.14).mul(smoothstep(0.035, 0.012, abs(d.sub(on.add(0.02)))))); }
  m.colorNode = mix(sota, refl, f).mul(claror); return m;
}

/** Un doll d'aigua (un cilindre o un tub): fils que baixen o surten, més espessos al mig i esquinçats a la punta. `eix`: al llarg de quin eix de la peça corre; `v`, a quina velocitat. */
export function dollMat(eix: 'x' | 'y', v: number, llarg = 1): THREE.MeshBasicNodeMaterial {
  const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide }), l: any = positionLocal, u: any = eix === 'x' ? l.x : l.y, a: any = eix === 'x' ? l.yz : l.xz;
  const fil: any = mx_noise_float(vec3(a.mul(13), u.mul(1.6).sub(time.mul(v)))).add(mx_noise_float(vec3(a.mul(31), u.mul(4).sub(time.mul(v * 1.6)))).mul(0.55)), punta: any = smoothstep(llarg / 2, -llarg * 0.1, u);
  m.colorNode = mix(vec3(0.24, 0.31, 0.31), vec3(0.72, 0.8, 0.8), smoothstep(-0.1, 0.7, fil)); m.opacityNode = smoothstep(float(0.35).sub(punta.mul(0.75)), 0.6, fil).mul(0.75) as any; return m;
}
