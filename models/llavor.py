"""
La Llavor sencera, abans de caure, per als plans de fora del pròleg (1644): la mateixa nau de nau.py, sense la planxa arrencada, el motor cremat, la
pota doblegada ni el fang.

    blender -b -P models/llavor.py -- --render carpeta [--rapid]
    blender -b -P models/llavor.py                                 public/llavor: llavor.glb (llavor i vidre) i les textures

Llum de debò. L'origen és el de la nau; x a la dreta, y amunt, z cap a popa.
"""
import os, sys
AQUI = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, AQUI)
codi = open(os.path.join(AQUI, 'nau.py')).read()


def canvia(vell, nou, n=1):
    global codi
    assert codi.count(vell) == n, (codi.count(vell), vell); codi = codi.replace(vell, nou)


canvia('\n\nmain()\n', '\n')
canvia("'cremat' if s > 0 else 'fosc'", "'fosc'"); canvia("'acer' if s < 0 else 'cremat'", "'acer'"); canvia('    if s > 0:', '    if False:')
canvia('sutge=.55', 'sutge=.08'); canvia('sutge=1.1', 'sutge=.15')      # sense el sutge de la caiguda
canvia("Z.recta(NAU[e0:] + VIDRE, (.92, 0, 0), (0, .03, .02), (0, .86, -2.05))", 'None')      # la bombolla, tancada
def fora(principi):
    global codi
    assert codi.count(principi) == 1, principi; i = codi.index(principi); codi = codi[:i] + codi[codi.index('\n', i):]
fora('    for s in (-1, 1): tub([(s * .42, .78, -2.35)'); fora('    torn(-.12, .84, -2.06')
i = codi.index('    b(-1.34, -.22, -.56'); codi = codi[:i] + "    b(-1.075, -.17, -.56, .03, .64, .84, 'casc', .012, on=NAU); b(-1.10, .02, -.56, .03, .03, .16, 'acer', .008, on=NAU)" + codi[codi.index('\n', i):]      # el registre, tancat
canvia("** (1 / n) + .004 + abs", "** (1 / n) + .012 + abs")
i = codi.index('    tub([(-.80, -.62, .95)'); codi = codi[:i] + codi[codi.index('\n', i):]
canvia("POSE = Matrix.Translation((0, .75, 0)) @ Euler((-.16, .35, .12), 'ZXY').to_matrix().to_4x4()", 'POSE = Matrix.Translation((0, 30, 0))')      # ben amunt: el fang de nau.py va per l'alçada
exec(compile(codi, os.path.join(AQUI, 'nau.py'), 'exec'))
from metall import cou_oclusio

mats(); nau(); Z.posa(NAU, POSE); Z.posa(VIDRE, POSE)
if '--render' in Z.ARGS:
    g = bpy.data.materials.new('v'); g.use_nodes = True; q = g.node_tree.nodes['Principled BSDF']; q.inputs['Base Color'].default_value = (.55, .85, .8, 1); q.inputs['Transmission Weight'].default_value = 1; q.inputs['Roughness'].default_value = .03; q.inputs['IOR'].default_value = 1.05
    for o in VIDRE: o.data.materials[0] = g
    Z.imatges({'popa': ((5.6, 32.4, 8.0), (.2, 30.1, -.4), 45), 'proa': ((-5.4, 31.4, -7.2), (0, 30.1, -.6), 45)}, 2.2)
else:
    v = C.uneix(VIDRE, 'vidre'); v.data.uv_layers.new(name='bake') if 'bake' not in v.data.uv_layers else None; v.hide_render = True
    cou_oclusio('llavor', {'llavor': (Z.ajunta({'llavor': NAU}), 4096)}, {'llavor': (0, 30, 0), 'vidre': (0, 30, 0)}, [v])
