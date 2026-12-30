"""
La làmina de siluetes de les finestres il·luminades (src/gris/finestra.ts, 1699): una persona de debò (el cos i el cap de la dona dels nivells, Rocketbox, MIT)
amb moviments de captura, en blanc sobre negre i una mica desenfocada, que és com es veu algú darrere d'un vidre glaçat.

    bash models/rocketbox.sh ; blender -b -P models/silueta.py            public/trastos/silueta.webp
                               blender -b -P models/silueta.py -- --homes --qui=a (o b)   silueta-home-a.webp i -b.webp: els dos homes dels comptadors (1846)
                               blender -b -P models/silueta.py -- --homes --mira   silueta-home-mira.webp: el de la caseta de la presa, que gira el cap

8 columnes i 4 files, d'1 × 2 m cada una (els peus, a 5 cm de la vora de baix): les dues de dalt, quieta i mirant al voltant, de cara; les dues de baix, un pas
sencer (dues passes) de costat, caminant cap a +x.
"""
import os, sys
import bpy
import numpy as np
from mathutils import Matrix, Vector

AQUI = os.path.dirname(os.path.abspath(__file__)); CACHE = os.path.join(AQUI, 'cache'); FORA = os.path.join(AQUI, '..', 'public', 'trastos'); TMP = os.path.join(CACHE, 'silueta'); os.makedirs(FORA, exist_ok=True); os.makedirs(TMP, exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True); S = bpy.context.scene; W, H = 128, 256


def importa(f):
    abans = set(bpy.data.objects); bpy.ops.import_scene.fbx(filepath=f'{CACHE}/{f}.fbx'); S.render.fps = 30; return [o for o in bpy.data.objects if o not in abans]


def persona(n, noms, on='dona'):
    nous = importa(f'{on}/{n}'); a = next(o for o in nous if o.type == 'ARMATURE'); m = next(o for o in nous if o.type == 'MESH'); a.animation_data_clear()
    bpy.ops.object.select_all(action='DESELECT'); a.select_set(True); m.select_set(True); bpy.context.view_layer.objects.active = a; bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    import bmesh
    ids = {i for i, x in enumerate(m.data.materials) if any(k in x.name for k in noms)}; bm = bmesh.new(); bm.from_mesh(m.data); bmesh.ops.delete(bm, geom=[f for f in bm.faces if f.material_index not in ids], context='FACES'); bm.to_mesh(m.data); bm.free()
    return a, m


HOMES = '--homes' in sys.argv; MIRA = '--mira' in sys.argv
QUI = next((a[6:] for a in sys.argv if a.startswith('--qui=')), 'a')
if HOMES:                                                    # tot el cos d'un de sol: el cabell curt ja va a la malla del cap
    arm, cos = persona({'a': 'Male_Adult_04', 'b': 'Male_Adult_08'}[QUI], ('body', 'head'), 'home'); cap = None
else:
    arm, cos = persona('Medical_Female_02', ('body',)); arm2, cap = persona('Female_Adult_09', ('head',))
    for m in cap.modifiers:
        if m.type == 'ARMATURE': m.object = arm
    cap.parent = None; bpy.data.objects.remove(arm2)
blanc = bpy.data.materials.new('b'); blanc.use_nodes = True; T = blanc.node_tree; T.nodes.clear(); e = T.nodes.new('ShaderNodeEmission'); T.links.new(e.outputs[0], T.nodes.new('ShaderNodeOutputMaterial').inputs[0])
for o in filter(None, (cos, cap)): o.data.materials.clear(); o.data.materials.append(blanc)
orde = []; [orde.append(b) for b in [r for r in arm.data.bones if r.parent is None]]
for b in orde: orde.extend(b.children)
REST = {b.name: b.matrix_local.copy() for b in orde}; ARREL = 'Bip01 Pelvis'
for pb in arm.pose.bones: pb.rotation_mode = 'QUATERNION'
S.render.engine = 'CYCLES'; S.cycles.samples = 16; S.cycles.use_denoising = False; S.render.resolution_x, S.render.resolution_y = W, H; S.view_settings.view_transform = 'Raw'; S.render.image_settings.file_format = 'PNG'; S.render.image_settings.color_mode = 'BW'
w = bpy.data.worlds.new('w'); S.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (0, 0, 0, 1)
c = bpy.data.cameras.new('c'); co = bpy.data.objects.new('c', c); S.collection.objects.link(co); S.camera = co; c.type = 'ORTHO'; c.ortho_scale = 2.0
full = np.zeros((4 * H, 8 * W))


def serie(fx, fila0, columna0, n, costat, trossos=1):
    nous = importa(f'anim/{fx}'); aa = next(o for o in nous if o.type == 'ARMATURE'); f0, f1 = (int(x) for x in aa.animation_data.action.frame_range)
    for k in range(n):
        S.frame_set(round(f0 + (f1 - f0) * k / n)); W_ = aa.matrix_world.to_quaternion(); pos = {}
        for b in orde:
            base = REST[b.name] if b.parent is None else pos[b.parent.name] @ REST[b.parent.name].inverted() @ REST[b.name]
            q = W_ @ aa.pose.bones[b.name].matrix.to_quaternion() if b.name in aa.pose.bones else base.to_quaternion(); t = base.translation
            if b.name == ARREL: t = Vector((REST[ARREL].translation.x, REST[ARREL].translation.y, (aa.matrix_world @ aa.pose.bones[ARREL].matrix.translation).z))
            pos[b.name] = Matrix.LocRotScale(t, q, None); bs = base.inverted() @ pos[b.name]; pb = arm.pose.bones[b.name]; pb.rotation_quaternion = bs.to_quaternion()
            if b.name == ARREL: pb.location = bs.translation
        # (mira cap a -y: de cara, la càmera és a -y; de costat, a -x, i camina cap a la dreta de la foto)
        # (la passa d'ells fa més d'un metre: una mica més lluny, 2,12 m d'alt, i centrada, perquè els peus no surtin de la casella; al joc s'engrandeix igual)
        y, z = (-.045 if costat else 0, 1.007) if HOMES else (0, .95); c.ortho_scale = 2.12 if HOMES else 2.0
        co.location = (-5, y, z) if costat else (0, -5, z); co.rotation_euler = (Vector((0, y, z)) - co.location).to_track_quat('-Z', 'Y').to_euler()
        f = f'{TMP}/x.png'; S.render.filepath = f; bpy.ops.render.render(write_still=True); im = bpy.data.images.load(f, check_existing=False); im.colorspace_settings.name = 'Non-Color'; a = np.array(im.pixels[:]).reshape(H, W, -1)[::-1, :, 0]; bpy.data.images.remove(im)
        i = columna0 + k; r, cc = fila0 + i // 8, i % 8; full[r * H:(r + 1) * H, cc * W:(cc + 1) * W] = a
    for o in nous: bpy.data.objects.remove(o, do_unlink=True)


if MIRA: serie('m_idle_neutral_02', 0, 0, 8, False); serie('m_idle_look_around_01', 1, 0, 8, False); serie('m_walk_neutral_01', 2, 0, 16, True)
elif HOMES: serie('m_idle_neutral_02', 0, 0, 16, False); serie('m_walk_neutral_01', 2, 0, 16, True)
else: serie('f_idle_neutral_02', 0, 0, 8, False); serie('f_idle_look_around_02', 1, 0, 8, False); serie('f_walk_neutral', 2, 0, 16, True)
g = np.exp(-(np.arange(-7, 8) / 2.6) ** 2 / 2); g /= g.sum()                          # uns 2 cm de desenfocat, dins de cada casella
for r in range(4):
    for k in range(8):
        a = full[r * H:(r + 1) * H, k * W:(k + 1) * W]
        for eix in (0, 1): a = np.apply_along_axis(lambda v: np.convolve(np.pad(v, 7, mode='edge'), g, 'valid'), eix, a)
        full[r * H:(r + 1) * H, k * W:(k + 1) * W] = a
im = bpy.data.images.new('s', 8 * W, 4 * H); im.colorspace_settings.name = 'Non-Color'; px = np.ones((4 * H, 8 * W, 4)); px[..., :3] = full[::-1, :, None]; im.pixels.foreach_set(px.astype(np.float32).ravel()); S.render.image_settings.color_mode = 'RGB'; S.render.image_settings.file_format = 'WEBP'; S.render.image_settings.quality = 88; im.file_format = 'WEBP'; im.save_render(f'{FORA}/silueta' + (f'-home-{"mira" if MIRA else QUI}' if HOMES else '') + '.webp', scene=S); print('fet')
