/**
 * El tros de carrer amb l'acabat definitiu (models/carrer.py): la casa de la bomba per fora, la veïna, la casa dels plats, la
 * cisterna, el terra de la plaça i, amb menys detall, les altres cases. Substitueix les caixes del grup 'carrer' de lloc.ts.
 *
 * La llum: de cada punt se sap quanta claror de cel i quants rebots de sol hi arriben (cuinat, no depèn de la càmera), i aquí s'hi
 * posa el color i la força de l'aire d'ara. El sol directe és el de sempre, amb les ombres en cascada.
 */
import * as THREE from 'three/webgpu';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { Fn, abs, attribute, cameraPosition, cameraViewMatrix, dot, float, lights, max, mix, mx_noise_float, normalMap, normalWorld, normalize, positionLocal, positionWorld, pow, reflect, select, sin, smoothstep, sub, texture, time, uniform, uv, vec2, vec3, vec4 } from 'three/tsl';
import type { Atmosfera } from '../atmosfera';
import { contacte } from '../tsl';
import type { Solta } from './caixes';
import type { Lloc } from './lloc';
import { CASA } from './mides';

export class Carrer {
  readonly grup = new THREE.Group();
  private cel: any = uniform(new THREE.Color()); private sol: any = uniform(new THREE.Color());
  private peces: { solta: Solta; meu: THREE.Object3D; seu: THREE.Material }[] = [];
  /** Per a la versió dibuixada (dibuix.ts): els materials i la llum cuinada. */
  mats!: Record<'prop' | 'fons' | 'mig' | 'vora' | 'duna', THREE.MeshStandardNodeMaterial> & Record<'propL' | 'fonsL' | 'terraL', THREE.Texture>;
  private invisible = new THREE.MeshBasicNodeMaterial();

  constructor(fora: THREE.Object3D, private atm: Atmosfera, private lloc: Lloc, private renderer: THREE.WebGPURenderer) {
    this.invisible.visible = false; this.grup.position.set(CASA.x, CASA.y, CASA.z); fora.add(this.grup);
  }

  async inicia(): Promise<void> {
    const T = new THREE.TextureLoader(), aniso = Math.min(8, this.renderer.getMaxAnisotropy()), { atm } = this;
    const tex = async (n: string, srgb = false) => { const t = await T.loadAsync(`carrer/${n}.webp`); t.flipY = false; t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.anisotropy = aniso; return t; };
    const [glb, prop, propN, propR, propL, terra, terraN, terraL, fons, fonsL, detall] = await Promise.all([new GLTFLoader().loadAsync('carrer/carrer.glb'),
      tex('prop', true), tex('prop_n'), tex('prop_r'), tex('prop_l'), tex('terra', true), tex('terra_n'), tex('terra_l'), tex('fons', true), tex('fons_l'), tex('detall')]);
    detall.wrapS = detall.wrapT = THREE.RepeatWrapping;
    const nodes = new Map(glb.scene.children.map((o) => [o.name, o as THREE.Mesh])), solNomes = lights([atm.sol]);

    /** El gra fi, projectat per la cara que més mira cada punt: pendent al món (xyz) i alçada (w). S'esvaeix amb la distància. */
    const gra = Fn(() => {
      const p = positionWorld, n = abs(normalWorld), dalt = n.y.greaterThan(0.6), est = n.x.greaterThan(n.z);
      const q = select(dalt, p.xz, select(est, p.zy, p.xy)), s = texture(detall, q.mul(0.9)).mul(2).sub(1), f = sub(1, smoothstep(5, 22, positionWorld.sub(cameraPosition).length()));
      const v = select(dalt, vec3(s.x, 0, s.y), select(est, vec3(0, s.y, s.x), vec3(s.x, s.y, 0)));
      return vec4(v.mul(f), s.z.mul(f));
    });
    const material = (color: THREE.Texture, llum: THREE.Texture, normal: THREE.Texture | null, rug: any, k: number) => {
      const m = new THREE.MeshStandardNodeMaterial({ metalness: 0 }); m.lightsNode = solNomes; m.shadowSide = THREE.DoubleSide;
      const g: any = gra().mul(smoothstep(0.5, 0.9, rug).mul(0.85).add(0.15)).toVar(), base: any = texture(color, uv()).rgb.mul(g.w.mul(0.18 * k).add(1)).mul(sub(1, contacte(atm.peus).mul(0.6)));
      m.colorNode = base; m.roughnessNode = rug;
      const n: any = normal ? normalMap(texture(normal, uv())) : cameraViewMatrix.transformDirection(normalWorld);
      m.normalNode = normalize(n.sub(cameraViewMatrix.mul(vec4(g.xyz.mul(0.26 * k), 0)).xyz));
      const l = texture(llum, uv());
      m.emissiveNode = base.mul(l.r.mul(l.r).mul(this.cel).add(l.g.mul(l.g).mul(this.sol).mul(vec3(1, 0.95, 0.87))));
      return m;
    };
    const posa = (nom: string, m: THREE.Material, ombra = true) => { const o = nodes.get(nom)!; o.material = m; o.castShadow = ombra; o.receiveShadow = true; return o; };
    const mp = material(prop, propL, propN, texture(propR, uv()).r, 1);
    const mf = material(fons, fonsL, null, float(0.9), 1); this.grup.add(posa('prop', mp), posa('fons', mf));
    // el terra s'esvaeix cap al de la vall
    const mt = material(terra, terraL, terraN, float(0.93), 1), p = positionWorld.xz.sub(vec2(CASA.x, CASA.z + 12)), vora = max(abs(p.x).sub(20), abs(p.y).sub(18)).negate();
    mt.transparent = true; mt.depthWrite = false; mt.polygonOffset = true; mt.polygonOffsetFactor = 0; mt.polygonOffsetUnits = -2;
    mt.opacityNode = smoothstep(0.4, 5.5, vora.add(mx_noise_float(positionWorld.xz.mul(0.45)).mul(1.6)).add(mx_noise_float(positionWorld.xz.mul(2.2)).mul(0.5)));
// al mig tapa del tot el terreny: allà és opac i va primer, perquè el de sota no es pinti dues vegades
    const U = 12.2, V = 10.2, tros = (x0: number, x1: number, z0: number, z1: number, mat: THREE.Material, ordre: number) => {
      const g = new THREE.PlaneGeometry(x1 - x0, z1 - z0).rotateX(-Math.PI / 2).translate((x0 + x1) / 2, -0.088, (z0 + z1) / 2 + 12), q = g.attributes.position, w = g.attributes.uv;
      for (let i = 0; i < 4; i++) w.setXY(i, (q.getX(i) + 20) / 40, (q.getZ(i) + 6) / 36);
      const o = new THREE.Mesh(g, mat); o.receiveShadow = true; o.renderOrder = ordre; this.grup.add(o);
    };
    const mig = material(terra, terraL, terraN, float(0.93), 1); tros(-U, U, -V, V, mig, -1);
    tros(-20, 20, -18, -V, mt, 1); tros(-20, 20, V, 18, mt, 1); tros(-20, -U, -V, V, mt, 1); tros(U, 20, -V, V, mt, 1);

    // el que es mou penja de la caixa a qui substitueix
    const penja = (solta: Solta, o: THREE.Object3D) => { o.position.set(CASA.x, CASA.y, CASA.z).sub(solta.mesh.position); solta.mesh.add(o); this.peces.push({ solta, meu: o, seu: solta.mesh.material as THREE.Material }); };
    const C = this.lloc.casa; penja(C.trapa, posa('trapa', mp));
    const md = new THREE.MeshStandardNodeMaterial({ roughness: 0.97 }), gd: any = gra().toVar();
    md.colorNode = mix(vec3(0.185, 0.17, 0.148), vec3(0.29, 0.268, 0.235), mx_noise_float(positionWorld.mul(2.2)).mul(0.5).add(0.5)).mul(gd.w.mul(0.25).add(1)); md.normalNode = normalize(cameraViewMatrix.transformDirection(normalWorld).sub(cameraViewMatrix.mul(vec4(gd.xyz.mul(0.4), 0)).xyz));
    penja(C.pols[0], posa('duna', md)); for (const x of C.pols.slice(1)) this.peces.push({ solta: x, meu: new THREE.Group(), seu: x.mesh.material as THREE.Material });

    this.mats = { prop: mp, fons: mf, mig, vora: mt, duna: md, propL, fonsL, terraL };
    this.vidres(); this.banderoles();
  }

  /** Els vidres: hi reflecteix el cel, més com més de costat es miren, i la pols els fa mig opacs. */
  private vidres() {
    const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide }), { atm } = this;
    const v = normalize(positionWorld.sub(cameraPosition)), c = abs(dot(v, normalWorld)), r = reflect(v, normalWorld), br = mx_noise_float(positionWorld.mul(vec3(2, 1.4, 2))).mul(0.5).add(0.5).mul(sub(1, smoothstep(0, 0.9, uv().y)).mul(0.5).add(0.5));
    const reflex = mix(vec3(0.12, 0.115, 0.105), mix(atm.horitzo, atm.zenit, smoothstep(0.02, 0.7, r.y)), smoothstep(-0.03, 0.05, r.y)), f = pow(sub(1, c), 4).mul(0.85).add(0.10), pols = br.mul(0.15);
    m.colorNode = mix(reflex, vec3(0.30, 0.285, 0.26).mul(this.cel.add(this.sol.mul(0.12))), pols.div(f.add(pols))); m.opacityNode = f.add(pols).min(1);
    const gp = Math.atan2(22, 10);                                         // la casa dels plats (lloc.ts): de cara a la plaça
    for (const [x, y, z, w, gir] of [[-2.7, 1.5, 3.412, 1.4, 0], [-4.912, 1.5, 0, 1.4, -Math.PI / 2], [-2.9, 1.7, -3.412, 1.4, Math.PI], [-22 + 1.76 * Math.cos(gp) + 3.385 * Math.sin(gp), 1.4, 12 - 1.76 * Math.sin(gp) + 3.385 * Math.cos(gp), 1.4, gp]]) {
      const o = new THREE.Mesh(new THREE.PlaneGeometry(w, 1), m); o.position.set(x, y, z); o.rotation.y = gir; o.renderOrder = 2; this.grup.add(o);
    }
  }

  /** Les banderoles de l'última festa: es mouen amb el vent i, quan l'aire marxa, s'aturen. */
  private banderoles() {
    const pos: number[] = [], col: number[] = [], mou: number[] = [], K = ['#5f8f8e', '#c2973f', '#b3604d', '#d8cfb8', '#5b768c'].map((c) => new THREE.Color(c)), V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z), fosc = new THREE.Color('#3b352d');
    const tri = (a: THREE.Vector3[], c: THREE.Color, m: number[], f: number) => a.forEach((p, i) => { pos.push(p.x, p.y, p.z); col.push(c.r, c.g, c.b); mou.push(m[i], f); });
    let n = 0;
    for (const [a, b, cau] of [[V(-4.6, 3.2, 3.62), V(5.35, 4.1, 14.7), 0.9], [V(5.6, 4.2, 14.8), V(9.6, 3.55, 3.62), 0.7], [V(-6.5, 5.2, 8), V(5.4, 4.5, 14.9), 1.0]] as [THREE.Vector3, THREE.Vector3, number][]) {
      const L = a.distanceTo(b), N = Math.round(L / 0.36), q = (t: number) => a.clone().lerp(b, t).add(V(0, -cau * 4 * t * (1 - t), 0));
      for (let i = 0; i < N; i++) {
        const p0 = q(i / N), p1 = q((i + 1) / N), d = V(0, 0.012, 0), s = (t: number) => 0.25 * Math.sin(Math.PI * t), f = i * 0.7 + n * 3;
        tri([p0, p1, p1.clone().sub(d)], fosc, [s(i / N), s((i + 1) / N), s((i + 1) / N)], n); tri([p0, p1.clone().sub(d), p0.clone().sub(d)], fosc, [s(i / N), s((i + 1) / N), s(i / N)], n);
        n++; if ((i * 7 + n) % 11 === 0) continue;                                  // en falten unes quantes
        const e = p0.clone().lerp(p1, 0.12), g = p0.clone().lerp(p1, 0.88), punta = e.clone().lerp(g, 0.5).add(V(0, -0.3, 0)); tri([e, g, punta], K[i % 5], [s(i / N), s(i / N), 1], f);
      }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setAttribute('mou', new THREE.Float32BufferAttribute(mou, 2)); g.computeVertexNormals();
    const m = new THREE.MeshStandardNodeMaterial({ roughness: 0.95, side: THREE.DoubleSide }), w = attribute('mou', 'vec2') as any, { atm } = this;
    m.colorNode = attribute('color', 'vec3') as any;
    m.positionNode = Fn(() => {
      const x = sin(time.mul(3.1).add(w.y)).mul(0.5).add(sin(time.mul(5.3).add(w.y.mul(1.7))).mul(0.3)).add(0.55).mul(atm.vent).mul(w.x);
      return positionLocal.add(vec3(atm.ventDir.x, 0.25, atm.ventDir.y).mul(x.mul(0.2)));
    })();
    const o = new THREE.Mesh(g, m); o.castShadow = true; o.receiveShadow = true; o.frustumCulled = false; this.grup.add(o);
  }

  /** Cada fotograma: l'acabat bo o les caixes, i la llum de l'aire d'ara. */
  actualitza(bo: boolean): void {
    const { atm } = this; this.grup.visible = bo; this.lloc.caixes.malles.get('carrer')!.visible = !bo;
    for (const p of this.peces) { p.meu.visible = bo; p.solta.mesh.material = bo ? this.invisible : p.seu; }
    this.cel.value.copy(atm.cel.color).multiplyScalar(atm.cel.intensity / Math.PI); this.sol.value.copy(atm.sol.color).multiplyScalar(atm.sol.intensity / Math.PI);
  }
}
