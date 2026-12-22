# vista prèvia ràpida d'un .blend de la Vet: python vista.py -- fitxer.blend prefix vistes
import bpy,sys,os,math
Q=sys.argv[sys.argv.index('--')+1:]; B=os.path.expanduser('~/.cache/tebia-tmp/vet/')
bpy.ops.wm.open_mainfile(filepath=B+Q[0]); sc=bpy.context.scene
if 'f1' in sc: sc.frame_set(sc['f1'])
for o in bpy.data.objects:
    if o.type=='ARMATURE': o.hide_render=True
    if o.name in ('celles',) : pass
sc.render.engine='CYCLES'; sc.cycles.samples=40; sc.cycles.use_denoising=True; pr=bpy.context.preferences.addons['cycles'].preferences; pr.compute_device_type='OPTIX'; pr.get_devices()
for d in pr.devices: d.use=True
sc.cycles.device='GPU'; sc.world=bpy.data.worlds.new('w'); sc.world.use_nodes=True; bg=next(n for n in sc.world.node_tree.nodes if n.type=='BACKGROUND'); bg.inputs[0].default_value=(.5,.55,.62,1); bg.inputs[1].default_value=.6
sun=bpy.data.objects.new('s',bpy.data.lights.new('s','SUN')); sun.data.energy=3; sun.data.angle=.02; sun.rotation_euler=(math.radians(50),0,math.radians(-40)); sc.collection.objects.link(sun)
cam=bpy.data.objects.new('c',bpy.data.cameras.new('c')); sc.collection.objects.link(cam); sc.camera=cam; sc.view_settings.view_transform='AgX'
V=dict(davant=(0,.95,1.55,60),tres=(38,.95,1.55,60),perfil=(90,.95,1.55,60),cos=(25,3.0,.86,50),darrere=(205,3.0,.86,50),tors=(20,1.5,1.2,50),clatell=(200,1.1,1.42,50),mans=(60,1.1,.85,50),dalt=(160,.9,1.75,60))
for n in Q[2].split(','):
    a,dist,z,l=V[n]; r=math.radians(a); cam.data.lens=l; cam.location=(math.sin(r)*dist,-math.cos(r)*dist,z); cam.rotation_euler=(math.pi/2-(.35 if n=='dalt' else 0),0,r); sc.render.resolution_x,sc.render.resolution_y=560,760; sc.render.filepath=f'{B}{Q[1]}-{n}.png'; bpy.ops.render.render(write_still=True)
