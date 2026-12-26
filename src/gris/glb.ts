/** El carregador de models: tots van comprimits amb meshopt (eines/comprimeix.mjs). Un model sense comprimir, acabat de coure, també l'obre. */
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

export const carregaGlb = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
