/**
 * La Vet realista (models/vet/, Blender): cos de MakeHuman, la granota blava, els moviments de Rocketbox i les ulleres al cap.
 * Com l'Iri realista (iri-real.ts), però amb una sola roba. Aquí s'hi posen els materials. Al joc, ?qui=vet la posa en lloc de l'Iri.
 */
import { coll } from './pell';
import * as THREE from 'three/webgpu';
import { Fn, cameraPosition, dot, float, max, mix, mx_noise_float, normalViewGeometry, normalWorld, normalize, positionView, positionWorld, pow, reflect, smoothstep, sub, texture, uv, vec3 } from 'three/tsl';
import type { Atmosfera } from '../atmosfera';
import type { Bruna } from '../bruna';
import { textures } from './textures';

export class VetReal {
  /** La granota blava de la Cantimplora, o la grisa del cistell de les brutes de Nimbus (cisterna, 1485): una altra textura (r_color_gris,
   *  feta de r_color amb només la tela blava tornada grisa), no un colorNode, que a WebGPU trencava el pas de les ombres. */
  private roba?: THREE.MeshPhysicalNodeMaterial; private blava?: THREE.Texture; private grisaT?: Promise<THREE.Texture>; private vol = false;
  posaGrisa(si: boolean): void { if (si !== this.vol) { this.vol = si; void this.aplica(); } }
  private async aplica(): Promise<void> {
    if (!this.roba || !this.blava) return;
    const t = this.vol ? await (this.grisaT ??= textures.carrega('vet/r_color_gris.webp', true).then((g) => { g.anisotropy = this.blava!.anisotropy; g.wrapS = g.wrapT = THREE.RepeatWrapping; return g; })) : this.blava;
    if (this.roba.map !== t && (t === this.blava) !== this.vol) { this.roba.map = t; this.roba.needsUpdate = true; }
  }
  async inicia(bruna: Bruna, atm: Atmosfera, renderer: THREE.WebGPURenderer): Promise<void> {
    const aniso = Math.min(8, renderer.getMaxAnisotropy());
    const tex = async (n: string, srgb = false) => { const t = await textures.carrega(`vet/${n}.webp`, srgb); t.anisotropy = aniso; t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; };
    const [rc, rn, ro, pell, cabell, monyo, ull] = await Promise.all([tex('r_color', true), tex('r_nrm'), tex('r_orm'), tex('pell', true), tex('cabell', true), tex('monyo', true), tex('ull', true)]);
    // un entorn senzill (cel a dalt, pols a baix), perquè el metall i els vidres tinguin què reflectir
    const es = new THREE.Scene(), mb = new THREE.MeshBasicNodeMaterial({ side: THREE.BackSide }); mb.colorNode = mix(vec3(0.16, 0.145, 0.125), mix(vec3(0.62, 0.66, 0.70), vec3(0.20, 0.26, 0.36), smoothstep(0, 0.8, normalize(positionWorld).y)), smoothstep(-0.06, 0.10, normalize(positionWorld).y)); es.add(new THREE.Mesh(new THREE.SphereGeometry(10, 32, 24), mb));
    const entorn = new THREE.PMREMGenerator(renderer).fromScene(es, 0, 0.1, 30).texture;
    const sol = atm.solDir as any, solC = atm.solColor as any;

    const roba = new THREE.MeshPhysicalNodeMaterial({ map: rc, normalMap: rn, roughnessMap: ro, metalnessMap: ro, roughness: 1, metalness: 1, specularIntensity: 0.35, side: THREE.DoubleSide });      // (amb tot el reflex, el focus de la cisterna tornava la bota fosca grisa clara, com pell: 1532) roba.envMap = entorn; roba.envMapIntensity = 0.35;
    this.roba = roba; this.blava = rc; await this.aplica();

    // la pell: la llum hi entra una mica, i la vora de l'ombra es torna vermellosa (com la de l'Iri, amb menys vermell: és més fosca)
    const mp = new THREE.MeshPhysicalNodeMaterial({ map: pell }); mp.envMap = entorn; mp.envMapIntensity = 0.25;
    const base: any = texture(pell, uv()).rgb.mul(vec3(1.0, 0.97, 0.95)), gris = dot(base, vec3(0.4, 0.4, 0.2));
    mp.specularIntensityNode = smoothstep(0.02, 0.10, gris).mul(0.85).add(0.15) as any;      // (1832) el cabell pintat al cap, sense brillantor: entre els blens es veia com uns punts clars
    mp.colorNode = base; mp.roughnessNode = mix(float(0.38), float(0.55), smoothstep(0.05, 0.35, gris)).add(mx_noise_float(uv().mul(900)).mul(0.08));
    mp.emissiveNode = Fn(() => { const l = dot(normalWorld, sol); return base.mul(vec3(0.50, 0.14, 0.06)).mul(smoothstep(-0.35, 0.02, l).mul(smoothstep(0.30, 0.02, l))).mul(solC).mul(0.25); })();

    // el cabell negre: poca brillantor (amb la de l'Iri, sota un focus, les cintes es tornaven blanques)
    const mc = new THREE.MeshPhysicalNodeMaterial({ map: cabell, alphaTest: 0.42, side: THREE.DoubleSide, roughness: 0.6, specularIntensity: 0.2 }); mc.envMap = entorn; mc.envMapIntensity = 0.08; mc.alphaToCoverage = true; mc.color.setScalar(0.5);      // (2068) del to del cabell pintat al cap: més clars, es veien a tires
    mc.alphaTestNode = mix(float(0.42), float(0.10), smoothstep(1.4, 5, positionView.z.negate())) as any;      // (1832) de lluny, els blens cobreixen més: retallats igual que de prop, es tornaven un clapejat
    mc.normalNode = normalize(normalViewGeometry) as any;
    const mm = new THREE.MeshPhysicalNodeMaterial({ map: monyo, roughness: 0.6, specularIntensity: 0.25 }); mm.envMap = entorn; mm.envMapIntensity = 0.08; mm.color.setScalar(0.6);
    const pel = new THREE.MeshStandardNodeMaterial({ color: new THREE.Color(0.012, 0.009, 0.008), roughness: 0.8, side: THREE.DoubleSide });
    const mu = new THREE.MeshStandardNodeMaterial({ map: ull, roughness: 0.06, side: THREE.DoubleSide }); mu.envMap = entorn; mu.envMapIntensity = 0.7; mu.alphaTest = 0.3;

    // els vidres de les ulleres: foscos i verdosos, amb el cel reflectit, més com més de costat es miren
    const mv = new THREE.MeshBasicNodeMaterial(), v: any = normalize(positionWorld.sub(cameraPosition)), fr = pow(sub(1, max(dot(v.negate(), normalWorld), 0)), 3), r: any = reflect(v, normalWorld);
    const cel = mix(vec3(0.13, 0.12, 0.10), mix(atm.horitzo as any, atm.zenit as any, smoothstep(0.02, 0.7, r.y)), smoothstep(-0.06, 0.05, r.y.add(mx_noise_float(r.mul(5)).mul(0.04)))), llu = pow(max(dot(r, sol), 0), 900).mul(6), f = fr.mul(0.7).add(0.18);
    mv.colorNode = mix(vec3(0.02, 0.05, 0.04), cel.mul(1.1), f.div(f.add(0.22))).add(solC.mul(llu)) as any;

    let capM: THREE.SkinnedMesh | null = null;
    const mats: Record<string, THREE.Material> = { roba, cap: mp, mans: mp, cabell: mc, monyos: mm, pestanyes: pel, ulls: mu, vidres: mv };
    bruna.grup.traverse((o) => {
      const x = o as THREE.Mesh; if (!x.isMesh) return; const nom = x.name.replace(/\.\d+$/, ''), m = mats[nom]; if (m) x.material = m; else console.warn('Lluna Grisa: vet, sense material', nom); if (nom === 'cap' && x instanceof THREE.SkinnedMesh) capM = x;
      if (nom === 'pestanyes' || nom === 'ulls' || nom === 'vidres') x.castShadow = false;
    });
    if (capM) coll(capM);
  }
}
