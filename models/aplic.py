"""
Els dos llums vermells de sobre la porta del llac (2093): un ull de bou de ferro clavat al formigó, amb la reixeta que protegeix el vidre.

    blender -b -P models/aplic.py            public/models/aplic.glb
    blender -b -P models/aplic.py -- --render carpeta      (esborrany)

Dues peces, sense textura cuita (el color i la llum, a src/gris/lloc.ts): `ferro` i `vidre`. L'eix, +z al joc (cap enfora de la paret).
"""
import bpy, math, os, sys
from mathutils import Vector as V, Matrix
AQUI = os.path.dirname(os.path.abspath(__file__)); ARGS = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
bpy.ops.wm.read_factory_settings(use_empty=True); COL = bpy.context.scene.collection
# a Blender, l'eix és -y (amb `export_yup`, al joc surt +z); es dibuixa amb l'eix a +z i al final es gira
GIRA = Matrix.Rotation(math.pi / 2, 4, 'X')


def obj(nom, vs, fs, suau=True):
    m = bpy.data.meshes.new(nom); m.from_pydata(vs, [], fs); m.update(); o = bpy.data.objects.new(nom, m); COL.objects.link(o)
    for p in m.polygons: p.use_smooth = suau
    return o


def torn(nom, perfil, n=40, centre=V((0, 0, 0))):
    """Un perfil (radi, alçada) girat al voltant de l'eix."""
    vs, fs = [], []
    for r, z in perfil:
        for k in range(n): a = math.tau * k / n; vs.append(centre + V((r * math.cos(a), r * math.sin(a), z)))
    for i in range(len(perfil) - 1):
        for k in range(n): j = (k + 1) % n; fs.append((i * n + k, i * n + j, (i + 1) * n + j, (i + 1) * n + k))
    return obj(nom, vs, fs)


def vara(nom, punts, r, tancada=False):
    c = bpy.data.curves.new(nom, 'CURVE'); c.dimensions = '3D'; c.bevel_depth = r; c.bevel_resolution = 2; c.use_fill_caps = True; s = c.splines.new('POLY'); s.points.add(len(punts) - 1); s.use_cyclic_u = tancada
    for p, q in zip(s.points, punts): p.co = (*q, 1)
    o = bpy.data.objects.new(nom, c); COL.objects.link(o); bpy.context.view_layer.update(); m = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get())); bpy.data.objects.remove(o)
    o = bpy.data.objects.new(nom, m); COL.objects.link(o)
    for p in m.polygons: p.use_smooth = True
    return o


ferro = [torn('base', [(0, 0), (.33, 0), (.33, .012), (.325, .022), (.314, .028), (.262, .03), (.256, .036), (.252, .1), (.258, .104), (.27, .106), (.276, .112), (.276, .136), (.27, .142), (.236, .142), (.23, .136), (.228, .11), (.2, .1)])]
for k in range(6):                                              # els cargols de la base i les orelles de la reixeta
    a = math.tau * (k + .5) / 6; c = V((.295 * math.cos(a), .295 * math.sin(a), .027)); ferro.append(torn('cargol', [(.02, 0), (.02, .012), (.016, .017), (0, .017)], 6, c))
E_R, ALT = .262, .215                                         # la reixeta: quatre arcs que es creuen al davant i dos anells
for k in range(4):
    a = math.pi * k / 4; d = V((math.cos(a), math.sin(a), 0)); ferro.append(vara('arc', [d * (E_R * math.cos(t)) + V((0, 0, .12 + ALT * math.sin(t) ** .8)) for t in [math.pi * i / 22 for i in range(23)]], .0095))
for t in (.5, .98): ferro.append(vara('anell', [V((E_R * math.cos(t) * math.cos(a), E_R * math.cos(t) * math.sin(a), .12 + ALT * math.sin(t) ** .8)) for a in [math.tau * i / 36 for i in range(36)]], .0075, True))
ferro.append(vara('tub', [V((0, .25, .05)), V((0, .36, .05)), V((0, .40, .045)), V((0, .42, .0))], .02))      # el tub del cable, cap a la paret
vidre = [torn('vidre', [(.226, .1)] + [(.222 * math.cos(t) ** .8 if t < 1.57 else 0, .112 + .175 * math.sin(t)) for t in [math.pi / 2 * i / 12 for i in range(13)]], 40)]


def junta(nom, os_):
    bpy.ops.object.select_all(action='DESELECT'); [o.select_set(True) for o in os_]; bpy.context.view_layer.objects.active = os_[0]
    if len(os_) > 1: bpy.ops.object.join()
    o = bpy.context.view_layer.objects.active; o.name = o.data.name = nom; o.data.transform(GIRA); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.mesh.remove_doubles(threshold=.0005); bpy.ops.mesh.normals_make_consistent(inside=False); bpy.ops.object.mode_set(mode='OBJECT')
    o.data.set_sharp_from_angle(angle=math.radians(38)); return o


F, L = junta('ferro', ferro), junta('vidre', vidre)
if '--render' in ARGS:
    for o, c, e in ((F, (.16, .17, .17, 1), 0), (L, (.8, .05, .03, 1), 1.5)):
        m = bpy.data.materials.new(o.name); m.use_nodes = True; p = m.node_tree.nodes['Principled BSDF']; p.inputs['Base Color'].default_value = c; p.inputs['Emission Color'].default_value = c; p.inputs['Emission Strength'].default_value = e; p.inputs['Roughness'].default_value = .5; o.data.materials.append(m)
    sc = bpy.context.scene; cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); COL.objects.link(cam); sc.camera = cam; cam.location = (.8, -1.4, .5); cam.rotation_euler = (V((0, -.1, 0)) - cam.location).to_track_quat('-Z', 'Y').to_euler()
    s = bpy.data.objects.new('sol', bpy.data.lights.new('sol', 'SUN')); s.data.energy = 3; s.rotation_euler = (.7, .3, 0); COL.objects.link(s); w = bpy.data.worlds.new('w'); w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (.4, .45, .5, 1); sc.world = w
    sc.render.engine = 'CYCLES'; sc.cycles.samples = 24; sc.render.resolution_x = sc.render.resolution_y = 420; sc.render.filepath = os.path.join(ARGS[ARGS.index('--render') + 1], 'aplic.png'); bpy.ops.render.render(write_still=True)
else:
    bpy.ops.object.select_all(action='SELECT'); bpy.ops.export_scene.gltf(filepath=os.path.join(AQUI, '..', 'public', 'models', 'aplic.glb'), export_format='GLB', use_selection=True, export_yup=True, export_materials='NONE', export_animations=False)
print('triangles', sum(len(p.vertices) - 2 for o in (F, L) for p in o.data.polygons))
