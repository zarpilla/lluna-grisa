/**
 * L'Iri realista (models/iri_real/, Blender): cos de MakeHuman, roba simulada com a tela i els moviments de Rocketbox. Porta dues
 * robes al mateix esquelet: la caçadora (per als llocs amb aire) i el vestit amb casc. Aquí s'hi posen els materials.
 */
import { botons, cenyeix } from './pell';
import * as THREE from 'three/webgpu';
import { Fn, cameraPosition, dot, float, max, mix, mx_noise_float, normalViewGeometry, normalWorld, normalize, positionView, positionWorld, pow, reflect, smoothstep, step, sub, texture, uniform, uv, vec3 } from 'three/tsl';
import type { Atmosfera } from '../atmosfera';
import type { Bruna } from '../bruna';
import { textures } from './textures';

export class IriReal {
  private grups: Record<'j' | 'v', THREE.Object3D[]> = { j: [], v: [] };
  /** Porta el vestit i el casc? */
  casc = false; private bruna: Bruna | null = null;
  /** El material de les peces del vestit (el casc, la motxilla, les botes...), per al que en deixa a terra (lloc.ts, 1628). */
  matVestit: THREE.Material | null = null;
  /** (1739) Quant es veu de clara la roba i el cabell (1, tal com són): dins de la presa el focus els té a un metre i mig, i es cremaven. */
  private to = { roba: uniform(1), cabell: [] as THREE.MeshPhysicalNodeMaterial[] };
  /** (2101) Els blens de dalt del cap reben la llum de ple i la trena, de costat: amb el mateix color, per darrere es veia un casquet més clar que la trena. */
  private static readonly DALT = 0.55;
  private fons = uniform(IriReal.DALT);      // el mateix, per al cabell pintat a la pell, que es veu entre els blens
  enfosqueix(roba: number, cabell: number): void { this.to.roba.value = roba; this.fons.value = cabell * IriReal.DALT; this.to.cabell.forEach((m, i) => m.color.setScalar(cabell * (i ? 1 : IriReal.DALT))); }

  async inicia(bruna: Bruna, atm: Atmosfera, renderer: THREE.WebGPURenderer): Promise<void> {
    this.bruna = bruna; const aniso = Math.min(8, renderer.getMaxAnisotropy());
    const tex = async (n: string, srgb = false) => { const t = await textures.carrega(`iri/${n}.webp`, srgb); t.anisotropy = aniso; t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; };
    const [jc, jn, jo, vc, vn, vo, pell, cabell, trena, ull] = await Promise.all([tex('j_color', true), tex('j_nrm'), tex('j_orm'), tex('v_color', true), tex('v_nrm'), tex('v_orm'), tex('pell', true), tex('cabell', true), tex('trena', true), tex('ull', true)]);
    // un entorn senzill (cel a dalt, pols a baix): sense això, el metall i la visera no tenen res per reflectir
    const es = new THREE.Scene(), mb = new THREE.MeshBasicNodeMaterial({ side: THREE.BackSide }); mb.colorNode = mix(vec3(0.16, 0.145, 0.125), mix(vec3(0.62, 0.66, 0.70), vec3(0.20, 0.26, 0.36), smoothstep(0, 0.8, normalize(positionWorld).y)), smoothstep(-0.06, 0.10, normalize(positionWorld).y)); es.add(new THREE.Mesh(new THREE.SphereGeometry(10, 32, 24), mb));
    const entorn = new THREE.PMREMGenerator(renderer).fromScene(es, 0, 0.1, 30).texture;
    const roba = (c: THREE.Texture, n: THREE.Texture, o: THREE.Texture, reflex = 1) => { const m = new THREE.MeshPhysicalNodeMaterial({ specularIntensity: reflex, map: c, normalMap: n, roughnessMap: o, metalnessMap: o, roughness: 1, metalness: 1, side: THREE.DoubleSide }); m.envMap = entorn; m.envMapIntensity = 0.35; return m; };
    const sol = atm.solDir as any, solC = atm.solColor as any;

    // la pell: la llum hi entra una mica, i la vora de l'ombra es torna vermellosa
    const mp = new THREE.MeshPhysicalNodeMaterial({ map: pell }); mp.envMap = entorn; mp.envMapIntensity = 0.25;
    // (2026-12-28) l'interior de la boca és un tros a part de la textura (a dalt a la dreta): fosc i sense brillantor, perquè en parlar no s'hi vegi vermell ni hi faltin les dents
    const dins: any = step(0.75, uv().x).mul(step(0.857, uv().y)), base: any = texture(pell, uv()).rgb.mul(vec3(0.93, 0.80, 0.70)).mul(sub(1, dins)).add(vec3(0.010, 0.003, 0.0025).mul(dins)), gris = dot(base, vec3(0.4, 0.4, 0.2));
    // (1832) el cabell pintat al cap (el que és fosc de la textura): del to dels blens (també quan s'enfosqueixen) i sense brillantor. Si no, sota un focus lluïa més que ells i es veia entremig, com uns punts clars
    const pintat: any = sub(1, smoothstep(0.04, 0.12, gris)).mul(sub(1, dins)); mp.specularIntensityNode = sub(1, pintat.mul(0.85));
    mp.colorNode = base.mul(mix(float(1), pow(this.fons, 0.53), pintat)); mp.roughnessNode = max(dins, mix(float(0.40), float(0.58), smoothstep(0.1, 0.5, gris)).add(smoothstep(0.08, 0.03, gris).mul(0.22)).add(mx_noise_float(uv().mul(900)).mul(0.08)));
    mp.emissiveNode = Fn(() => { const l = dot(normalWorld, sol); return base.mul(vec3(0.55, 0.12, 0.05)).mul(smoothstep(-0.35, 0.02, l).mul(smoothstep(0.30, 0.02, l))).mul(solC).mul(0.22); })();

    // el cabell: poca brillantor, com el de la Vet (sota els llums de la presa es tornava de color de pell, i semblava calba: 1684)
    const mc = new THREE.MeshPhysicalNodeMaterial({ map: cabell, alphaTest: 0.42, side: THREE.DoubleSide, roughness: 0.6, specularIntensity: 0.25 }); mc.envMap = entorn; mc.envMapIntensity = 0.12; mc.alphaToCoverage = true;
    mc.alphaTestNode = mix(float(0.42), float(0.10), smoothstep(1.4, 5, positionView.z.negate())) as any;      // (1832) de lluny, els blens cobreixen més: retallats igual que de prop, es tornaven un clapejat
    mc.normalNode = normalize(normalViewGeometry) as any; // els blens fan un volum: el dors no s'ha de girar (es veuria negre)
    const mt = new THREE.MeshPhysicalNodeMaterial({ map: trena, roughness: 0.6, specularIntensity: 0.25 }); mt.envMap = entorn; mt.envMapIntensity = 0.12;
    const pel = new THREE.MeshStandardNodeMaterial({ color: new THREE.Color(0.018, 0.011, 0.008), roughness: 0.8, side: THREE.DoubleSide });
    const mu = new THREE.MeshStandardNodeMaterial({ map: ull, roughness: 0.06, side: THREE.DoubleSide }); mu.envMap = entorn; mu.envMapIntensity = 0.7; mu.alphaTest = 0.3;

    // la visera: fumada, amb el cel reflectit, més com més de costat es mira
    const mv = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false }), v: any = normalize(positionWorld.sub(cameraPosition)), fr = pow(sub(1, max(dot(v.negate(), normalWorld), 0)), 3), r: any = reflect(v, normalWorld);
    const cel = mix(vec3(0.13, 0.12, 0.10), mix(atm.horitzo as any, atm.zenit as any, smoothstep(0.02, 0.7, r.y)), smoothstep(-0.06, 0.05, r.y.add(mx_noise_float(r.mul(5)).mul(0.04)))), llu = pow(max(dot(r, sol), 0), 900).mul(6), f = fr.mul(0.75).add(0.14);
    mv.colorNode = mix(vec3(0.05, 0.032, 0.012), cel.mul(1.1), f.div(f.add(0.22))).add(solC.mul(llu)) as any; mv.opacityNode = f.add(0.22).add(llu).min(1) as any;

    // la caçadora: el cuir de la textura, color mel, de lluny i a contrallum es llegia com pell nua; el fosquim i el tirem cap a
    // marró de sella, perquè el coll de llana i els pantalons verds hi facin contrast (1374)
    const mj = roba(jc, jn, jo, 0.3), jt: any = texture(jc, uv()),      // (1527: sense .rgb, que amb .r, .g i .b fa un «.xyz.x» que trenca el compilador de Chrome 153 amb Intel)
       cuir = smoothstep(0.07, 0.18, jt.r.sub(jt.b)).mul(smoothstep(0.0, 0.05, jt.r.sub(jt.g)));
    mj.colorNode = mix(jt.rgb, jt.rgb.mul(vec3(0.34, 0.26, 0.22)), cuir).mul(this.to.roba) as any; mc.color.setScalar(IriReal.DALT); this.to.cabell = [mc, mt];      // (el reflex, poc: sota els llums de la presa la caçadora es tornava rosa, 1684) (més fosc i menys taronja: 1468)
    const mats: Record<string, THREE.Material> = { j_roba: mj, v_roba: this.matVestit = roba(vc, vn, vo), cap: mp, cabell: mc, j_puntes: mc, j_trena: mt, pestanyes: pel, ulls: mu, v_visera: mv };
    bruna.grup.traverse((o) => {
      const x = o as THREE.Mesh; if (!x.isMesh) return; const nom = x.name.replace(/\.\d+$/, ''), m = mats[nom]; if (m) x.material = m; else console.warn('Lluna Grisa: iri-real, sense material', nom);
      if (nom === 'v_visera') { x.castShadow = x.receiveShadow = false; x.renderOrder = 3; }
      if (nom === 'pestanyes' || nom === 'ulls') x.castShadow = false;
      if (nom === 'v_roba' && x instanceof THREE.SkinnedMesh) cenyeix(x); if (nom === 'j_roba' && x instanceof THREE.SkinnedMesh) botons(x); if (nom.startsWith('j_')) this.grups.j.push(x); if (nom.startsWith('v_')) this.grups.v.push(x);
    });
    this.posa(this.casc);
  }

  posa(casc: boolean): void { this.casc = casc; if (this.bruna) this.bruna.ambVestit = casc; for (const o of this.grups.j) o.visible = !casc; for (const o of this.grups.v) o.visible = casc; }
}
