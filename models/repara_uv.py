"""
Després de coure una peça amb milers de cares petites: les que han quedat amb menys d'un texel surten negres (agafen el fons de l'atles). Aquí se'ls dona el
color de la cara veïna més gran que sí que té textura (les UV dels seus vèrtexs passen al mig d'aquella). No toca les imatges, només el .glb.

    python3 models/repara_uv.py torre pila      (public/torre/torre.glb, la malla que comença per «pila», amb pila.webp)

Si el model ja està comprimit, primer: node eines/comprimeix.mjs --desfes torre
"""
import json, os, struct, sys
import numpy as np
from PIL import Image

carpeta, atles = sys.argv[1:3]; D = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'public', carpeta); F = os.path.join(D, carpeta + '.glb')
b = bytearray(open(F, 'rb').read()); n = struct.unpack('<I', b[12:16])[0]; J = json.loads(b[20:20 + n]); B = np.frombuffer(b, np.uint8)[28 + n:]


def acc(i):
    a = J['accessors'][i]; v = J['bufferViews'][a['bufferView']]; t = {5126: np.float32, 5123: np.uint16, 5125: np.uint32}[a['componentType']]; k = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3}[a['type']]; o = v.get('byteOffset', 0) + a.get('byteOffset', 0)
    assert 'byteStride' not in v; return B[o:o + a['count'] * k * t().nbytes].view(t).reshape(-1, k)


g = next(m for m in J['meshes'] if m['name'].startswith(atles))['primitives'][0]; P, U, I = acc(g['attributes']['POSITION']), acc(g['attributes']['TEXCOORD_0']), acc(g['indices']).reshape(-1, 3)
T = np.asarray(Image.open(os.path.join(D, atles + '.webp')).convert('RGB')).max(2); N = T.shape[0]
mig = U[I].mean(1); x = np.clip((mig * N).astype(int), 0, N - 1); negra = T[x[:, 1], x[:, 0]] < 8; area = np.linalg.norm(np.cross(P[I[:, 1]] - P[I[:, 0]], P[I[:, 2]] - P[I[:, 0]]), axis=1)
_, clau = np.unique(np.round(P, 4), axis=0, return_inverse=True); clau = clau.reshape(-1); abans = int(negra.sum())
for volta in range(6):                                                   # (de veïna en veïna: els trossos tot negres s'omplen de fora endins)
    millor = {}
    for f in np.where(~negra)[0][np.argsort(area[~negra])]:
        for v in clau[I[f]]: millor[v] = f
    fets = []
    for f in np.where(negra)[0]:
        c = [millor[v] for v in clau[I[f]] if v in millor]
        if c: m = max(c, key=lambda q: area[q]); U[I[f]] = mig[m]; mig[f] = mig[m]; fets.append(f)
    if not fets: break
    negra[fets] = False
open(F, 'wb').write(bytes(b)); print(f'{atles}: {abans} cares negres, en queden {int(negra.sum())}')
