/** El carregador de models: tots van comprimits amb meshopt (eines/comprimeix.mjs). Un model sense comprimir, acabat de coure, també l'obre. En
 *  carregar-lo s'hi escriuen els rètols, en la llengua que toca (retols.ts). */
import { GLTFLoader, type GLTF } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { posaRetols } from './retols';
import '../fitxers';

class Carregador extends GLTFLoader {
  override async loadAsync(url: string, ...a: any[]): Promise<GLTF> { const g = await super.loadAsync(url, ...a); await posaRetols(url.replace(/\.glb$/, ''), g.scene); return g; }
}
export const carregaGlb = new Carregador().setMeshoptDecoder(MeshoptDecoder);
