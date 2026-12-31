/**
 * El que es veu quan l'Iri obre la porta de la caseta per sortir (abans, un forat negre): la coronació de la presa a ple dia i el sol que entra a terra.
 *
 * La vista (caseta/vista-porta.webp) és una captura de la vall de debò a l'acte 4, el lloc on surt tot seguit, feta des d'on és la càmera de la caseta quan
 * l'Iri és a la porta: aPresa(-15.15, 25.8, 4.1), mirant recte cap a ponent, sense la caseta (eines: proves/vistes.js). Si canvia CAMERES.caseta, s'ha de tornar a fer.
 *
 * (1944) Al costat de la porta hi ha la finestra gran que es veu des de fora: és un vidre posat a la paret, i a cada punt s'hi pinta el que la mirada troba al
 * pla de la vista. Així la porta i la finestra ensenyen el mateix lloc.
 */
import * as THREE from 'three/webgpu';
import { cameraPosition, float, mix, mx_noise_float, positionWorld, smoothstep, texture, uniform, uv, vec2, vec3 } from 'three/tsl';

/** On va el pla de la vista perquè quadri amb la càmera, i el forat de la porta (sales.ts): la cara de fora, el terra i la llinda, i els dos brancals. */
const PLA = { x: -22.9, y0: 22.1, y1: 25.8, z0: -1.9, z1: 5.2 }, PORTA = { x: -20.86, terra: 23.2, alt: 2.3, z0: 2.4, z1: 4 };
/** Cap al sol de la vall, vist des de la presa: a ponent i del costat del llac. Per cada metre que baixa, el raig entra 1 m i es desvia 1,32. */
const SOL = { x: -1, z: 1.32 }, PLA_SOL = Math.hypot(SOL.x, SOL.z);

/** La finestra: la cara de dins de la paret i el forat (lloc.ts i models/presa.py, la de fora). */
const FINESTRA = { x: -20.688, y0: 24.42, y1: 25.6, z0: 0.32, z1: 2.12 };

export class Claror {
  private vista = uniform(1); private sol = uniform(0); private vora = uniform(PORTA.z0); private iri = uniform(new THREE.Vector3());
  private llum = new THREE.PointLight(0xffeed6, 0, 5, 1.4);
  private pla!: THREE.Mesh;
  constructor(scene: THREE.Object3D) {
    const m = new THREE.MeshBasicNodeMaterial(), w = PLA.z1 - PLA.z0, h = PLA.y1 - PLA.y0, t = new THREE.TextureLoader().load('caseta/vista-porta.webp'); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
    m.colorNode = texture(t, uv()).rgb.mul(vec3(1.05, 1, 0.93)).mul(this.vista);
    const pla = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m); pla.rotation.y = Math.PI / 2; pla.position.set(PLA.x, PLA.y0 + h / 2, PLA.z0 + w / 2); scene.add(pla); this.pla = pla;
    for (const [a, b] of [[-1.95, 2.36], [4.04, 5.4]]) { const o = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.9, b - a), new THREE.MeshBasicNodeMaterial({ color: 0x050505 })); o.position.set(-21.0, 23.2, (a + b) / 2); scene.add(o); }      // (sense això, la claror de fora s'escolava per la junta de la paret i el terra)
    { const g = new THREE.Group(); g.position.set(FINESTRA.x, (FINESTRA.y0 + FINESTRA.y1) / 2, (FINESTRA.z0 + FINESTRA.z1) / 2); scene.add(g); const l = FINESTRA.z1 - FINESTRA.z0, a = FINESTRA.y1 - FINESTRA.y0;
      const v = new THREE.MeshBasicNodeMaterial(), c: any = cameraPosition, r: any = (positionWorld as any).sub(c), q: any = c.add(r.mul(float(PLA.x).sub(c.x).div(r.x))), brut: any = mx_noise_float((positionWorld as any).mul(2.3)).mul(0.5).add(0.5);
      v.colorNode = mix(texture(t, vec2(float(PLA.z1).sub(q.z).div(w), q.y.sub(PLA.y0).div(h)) as any).rgb.mul(vec3(1.05, 1, 0.93)), vec3(0.4, 0.4, 0.37), brut.mul(0.16)).mul(0.92);
      const vidre = new THREE.Mesh(new THREE.PlaneGeometry(l, a), v); vidre.rotation.y = Math.PI / 2; g.add(vidre);
      const ferro = new THREE.MeshStandardNodeMaterial({ color: '#23262a', roughness: 0.6, metalness: 0.3 }), b = (d: number, y: number, z: number, h_: number, l_: number) => { const o = new THREE.Mesh(new THREE.BoxGeometry(d, h_, l_), ferro); o.position.set(d / 2 - 0.01, y, z); o.castShadow = o.receiveShadow = true; g.add(o); };
      for (const s of [-1, 1]) { b(0.05, s * a / 2, 0, 0.07, l + 0.07); b(0.05, 0, s * l / 2, a, 0.07); } b(0.035, 0, 0, a, 0.04); b(0.13, -a / 2 - 0.05, 0, 0.04, l + 0.2); }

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
    this.pla.visible = obert > 0; this.vora.value = vora; this.iri.value.copy(iri); this.sol.value = obert > 0 ? 7 : 0; this.llum.intensity = 9 * obert;
    this.vista.value = 1.5 + 2.2 * Math.exp(-Math.max(0, t) * 2.2);      // (els ulls venen de la fosca: al primer moment enlluerna)
  }
}
