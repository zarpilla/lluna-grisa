/**
 * El que es veu quan l'Iri obre la porta de la caseta per sortir (abans, un forat negre): la coronació de la presa a ple dia i el sol que entra a terra.
 *
 * La vista (caseta/vista-porta.webp) és una captura de la vall de debò a l'acte 4, el lloc on surt tot seguit, feta des d'on és la càmera de la caseta quan
 * l'Iri és a la porta: aPresa(-15.15, 25.8, 4.1), mirant recte cap a ponent, sense la fulla ni la paret. Si canvia CAMERES.caseta, s'ha de tornar a fer.
 */
import * as THREE from 'three/webgpu';
import { float, mix, mx_noise_float, positionWorld, smoothstep, texture, uniform, uv, vec3 } from 'three/tsl';

/** On va el pla de la vista perquè quadri amb la càmera, i el forat de la porta (sales.ts): la cara de fora, el terra i la llinda, i els dos brancals. */
const PLA = { x: -21.25, y0: 23.04, y1: 25.9, z0: 0.9, z1: 4.66 }, PORTA = { x: -20.86, terra: 23.2, alt: 2.3, z0: 2.4, z1: 4 };
/** Cap al sol de la vall, vist des de la presa: a ponent i del costat del llac. Per cada metre que baixa, el raig entra 1 m i es desvia 1,32. */
const SOL = { x: -1, z: 1.32 }, PLA_SOL = Math.hypot(SOL.x, SOL.z);

export class Claror {
  private vista = uniform(1); private sol = uniform(0); private vora = uniform(PORTA.z0); private iri = uniform(new THREE.Vector3());
  private llum = new THREE.PointLight(0xffeed6, 0, 5, 1.4);
  constructor(scene: THREE.Object3D) {
    const m = new THREE.MeshBasicNodeMaterial(), w = PLA.z1 - PLA.z0, h = PLA.y1 - PLA.y0, t = new THREE.TextureLoader().load('caseta/vista-porta.webp'); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
    m.colorNode = texture(t, uv()).rgb.mul(vec3(1.05, 1, 0.93)).mul(this.vista);
    const pla = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m); pla.rotation.y = Math.PI / 2; pla.position.set(PLA.x, PLA.y0 + h / 2, PLA.z0 + w / 2); scene.add(pla);

    // el sol a terra: de cada punt, el raig torna enrere fins al pla de la porta, i només hi ha sol si passa pel forat que deixa la fulla. La llum del terra és
    // cuita i no en rep cap de debò: aquí es multiplica el que ja hi ha pintat, i així es conserven les juntes i les taques
    const p: any = positionWorld, alt: any = p.x.sub(PORTA.x).div(-SOL.x), z: any = p.z.add(alt.mul(SOL.z)), tou: any = alt.mul(0.035).add(0.02);
    const forat: any = smoothstep(float(PORTA.z0).sub(tou), float(PORTA.z0).add(tou), z).mul(smoothstep(this.vora.add(tou), this.vora.sub(tou), z)).mul(smoothstep(float(PORTA.alt).add(tou), float(PORTA.alt).sub(tou), alt));
    // l'ombra de l'Iri: si el raig li passa a prop, més avall del cap
    const d: any = this.iri.sub(p), lluny: any = d.x.mul(SOL.x).add(d.z.mul(SOL.z)).div(PLA_SOL), costat: any = d.x.mul(SOL.z).sub(d.z.mul(SOL.x)).div(PLA_SOL).abs(), puja: any = lluny.div(PLA_SOL);
    const ample: any = mix(float(0.13), float(0.21), smoothstep(0.5, 0.95, puja)).mul(smoothstep(1.7, 1.5, puja)), ombra: any = smoothstep(ample.sub(0.05), ample.add(0.05), costat).max(smoothstep(0.02, -0.1, lluny)).max(smoothstep(1.62, 1.72, puja));
    const s = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, blending: THREE.CustomBlending, blendSrc: THREE.DstColorFactor, blendDst: THREE.OneFactor });
    s.colorNode = vec3(1, 0.88, 0.7).mul(forat.mul(ombra).mul(mx_noise_float(p.mul(3)).mul(0.08).add(1)).mul(this.sol));
    const terra = new THREE.Mesh(new THREE.PlaneGeometry(2.7, 3.98).rotateX(-Math.PI / 2), s); terra.position.set(-19.5, PORTA.terra + 0.012, 2.01); terra.renderOrder = 1; scene.add(terra);

    this.llum.position.set(-21.5, 25.1, 4); scene.add(this.llum);      // (per a l'Iri i el que té a prop, que sí que reben llum)
  }
  /** `t`: els segons des que ha tret el baldó (negatiu, tancada); `fulla`: la z del mig de la fulla. */
  actualitza(t: number, fulla: number, iri: THREE.Vector3): void {
    const vora = Math.min(PORTA.z1, fulla - 0.85), obert = t < 0 ? 0 : THREE.MathUtils.clamp((vora - PORTA.z0) / (PORTA.z1 - PORTA.z0), 0, 1);
    this.vora.value = vora; this.iri.value.copy(iri); this.sol.value = obert > 0 ? 7 : 0; this.llum.intensity = 9 * obert;
    this.vista.value = 1.5 + 2.2 * Math.exp(-Math.max(0, t) * 2.2);      // (els ulls venen de la fosca: al primer moment enlluerna)
  }
}
