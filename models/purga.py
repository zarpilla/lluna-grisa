"""
Les estelles de gel de la purga de Nimbus (1711): quatre trossos trencats, de cantell viu, que el joc repeteix i fa girar (nimbus/main.ts). La més petita
també fa de pols. Sense textures: el gel el pinta el material del joc.

    blender -b -P models/purga.py                public/purga/purga.glb (estella0…estella3, d'un metre de llarg més o menys)
"""
import bpy, bmesh, math, os, random
from mathutils import Vector as V

SURT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'public', 'purga'); os.makedirs(SURT, exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
# (punts, mida de la closca, talls, bisell)
for i, (n, mida, talls, bisell) in enumerate([(22, (.50, .24, .17), 3, .022), (18, (.42, .30, .10), 3, .018), (24, (.36, .30, .26), 4, .025), (9, (.46, .28, .20), 1, 0)]):
    r = random.Random(17 + i * 5); bm = bmesh.new()
    for _ in range(n):
        d = V((r.gauss(0, 1), r.gauss(0, 1), r.gauss(0, 1))).normalized() * r.uniform(.75, 1.05); bm.verts.new([a * b for a, b in zip(d, mida)])
    bmesh.ops.convex_hull(bm, input=bm.verts[:]); bmesh.ops.delete(bm, geom=[v for v in bm.verts if not v.link_faces], context='VERTS')
    for _ in range(talls):                                              # trencat: plans que n'escapcen un tros
        d = V((r.gauss(0, 1), r.gauss(0, 1), r.gauss(0, 1))).normalized(); lluny = max(v.co.dot(d) for v in bm.verts)
        q = bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=d * lluny * r.uniform(.62, .8), plane_no=d, clear_outer=True)
        bmesh.ops.contextual_create(bm, geom=[e for e in q['geom_cut'] if isinstance(e, bmesh.types.BMEdge)])
    bmesh.ops.dissolve_limit(bm, angle_limit=math.radians(9), verts=bm.verts[:], edges=bm.edges[:])
    if bisell: bmesh.ops.bevel(bm, geom=bm.edges[:], offset=bisell, segments=1, affect='EDGES', profile=.5)
    bmesh.ops.triangulate(bm, faces=bm.faces[:]); bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    m = bpy.data.meshes.new(f'estella{i}'); bm.to_mesh(m); o = bpy.data.objects.new(f'estella{i}', m); bpy.context.collection.objects.link(o); print(o.name, len(m.polygons), 'triangles')
bpy.ops.export_scene.gltf(filepath=os.path.join(SURT, 'purga.glb'), export_format='GLB', export_materials='NONE', export_yup=True)
