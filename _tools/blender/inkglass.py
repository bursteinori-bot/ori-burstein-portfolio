# Blender (5.x) scene: a clear glass sphere with red ink swirling inside — the site's ink and glass, made real.
# The ink is a procedural volume whose noise space turns a full circle on two axes, so the clip loops seamlessly.
# Run: Blender -b -P _tools/blender/inkglass.py -- <out_dir> <frames> <size> <samples>
import bpy, math, os, sys

argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
OUT = argv[0] if len(argv) > 0 else '/tmp/inkglass'
FRAMES = int(argv[1]) if len(argv) > 1 else 72
SIZE = int(argv[2]) if len(argv) > 2 else 800
SAMPLES = int(argv[3]) if len(argv) > 3 else 64

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene

def linear(hex_):
    c = [int(hex_[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    return tuple(((x + 0.055) / 1.055) ** 2.4 if x > 0.04045 else x / 12.92 for x in c) + (1,)

# ── glass shell ──
bpy.ops.mesh.primitive_uv_sphere_add(segments=128, ring_count=64, radius=1.0)
shell = bpy.context.active_object; bpy.ops.object.shade_smooth()
glass = bpy.data.materials.new('glass'); glass.use_nodes = True
g = glass.node_tree.nodes['Principled BSDF']
g.inputs['Transmission Weight'].default_value = 1.0
g.inputs['Roughness'].default_value = 0.0
g.inputs['IOR'].default_value = 1.45
g.inputs['Coat Weight'].default_value = 0.3
shell.data.materials.append(glass)
shell.visible_shadow = False  # let light reach the ink inside (Cycles has no caustics)

# ── ink: a volume inside the glass ──
bpy.ops.mesh.primitive_uv_sphere_add(segments=64, ring_count=32, radius=0.95)
core = bpy.context.active_object
ink = bpy.data.materials.new('ink'); ink.use_nodes = True
nt = ink.node_tree; N = nt.nodes; L = nt.links
for n in list(N): N.remove(n)
out = N.new('ShaderNodeOutputMaterial')
vol = N.new('ShaderNodeVolumePrincipled')
vol.inputs['Color'].default_value = linear('#B42A14')
vol.inputs['Absorption Color'].default_value = linear('#F0583A')
vol.inputs['Anisotropy'].default_value = 0.35
vol.inputs['Emission Color'].default_value = linear('#E2472C')
vol.inputs['Emission Strength'].default_value = 0.0
coord = N.new('ShaderNodeTexCoord')
mp = N.new('ShaderNodeMapping')
noise = N.new('ShaderNodeTexNoise'); noise.noise_dimensions = '3D'
noise.inputs['Scale'].default_value = 2.1
noise.inputs['Detail'].default_value = 4.5
noise.inputs['Roughness'].default_value = 0.62
noise.inputs['Distortion'].default_value = 2.6
ramp = N.new('ShaderNodeValToRGB')
ramp.color_ramp.elements[0].position = 0.62; ramp.color_ramp.elements[0].color = (0, 0, 0, 1)
ramp.color_ramp.elements[1].position = 0.7; ramp.color_ramp.elements[1].color = (1, 1, 1, 1)
dens = N.new('ShaderNodeMath'); dens.operation = 'MULTIPLY'; dens.inputs[1].default_value = 10.0
L.new(coord.outputs['Object'], mp.inputs['Vector'])
L.new(mp.outputs['Vector'], noise.inputs['Vector'])
L.new(noise.outputs['Fac'], ramp.inputs['Fac'])
L.new(ramp.outputs['Color'], dens.inputs[0])
L.new(dens.outputs[0], vol.inputs['Density'])
L.new(vol.outputs['Volume'], out.inputs['Volume'])
core.data.materials.append(ink)
# turn the noise space a full circle on Z and X: the swirl moves, and frame N+1 equals frame 1
rot = mp.inputs['Rotation']
rot.default_value = (0, 0, 0); rot.keyframe_insert('default_value', frame=1)
rot.default_value = (2 * math.pi, 0, 2 * math.pi); rot.keyframe_insert('default_value', frame=FRAMES + 1)
def linearize(action):
    if action is None: return
    curves = list(getattr(action, 'fcurves', []) or [])
    try:
        for layer in action.layers:
            for strip in layer.strips:
                for cb in strip.channelbags: curves += list(cb.fcurves)
    except Exception: pass
    for fc in curves:
        for kp in fc.keyframe_points: kp.interpolation = 'LINEAR'
linearize(nt.animation_data.action if nt.animation_data else None)

# ── lights: they also show up as highlights on the glass ──
def area(name, loc, rot_, energy, color, size):
    l = bpy.data.lights.new(name, 'AREA'); l.energy = energy; l.color = color; l.size = size; l.shape = 'DISK'
    o = bpy.data.objects.new(name, l); o.location = loc; o.rotation_euler = rot_; scene.collection.objects.link(o)
    return o
area('key', (-2.6, -2.4, 2.8), (math.radians(50), 0, math.radians(-45)), 1000, (1, 0.96, 0.9), 0.7)
area('rim', (2.6, 2.2, 0.6), (math.radians(-80), 0, math.radians(130)), 1800, (0.89, 0.28, 0.17), 2.2)
area('top', (0.4, 0.2, 3.4), (0, 0, 0), 140, (1, 0.97, 0.92), 0.6)
glow = area('glow', (0, 0.4, -2.8), (math.radians(180), 0, 0), 700, (1, 0.9, 0.82), 2.4)  # from below: light through the ink
glow.visible_glossy = False; glow.visible_transmission = False  # …without a white glare on the glass

cam = bpy.data.cameras.new('cam'); cam.lens = 70
co = bpy.data.objects.new('cam', cam); co.location = (0, -5.6, 0.9); scene.collection.objects.link(co)
tgt = bpy.data.objects.new('tgt', None); scene.collection.objects.link(tgt)
tr = co.constraints.new('TRACK_TO'); tr.target = tgt; tr.track_axis = 'TRACK_NEGATIVE_Z'; tr.up_axis = 'UP_Y'
scene.camera = co

world = bpy.data.worlds.new('w'); world.use_nodes = True
world.node_tree.nodes['Background'].inputs['Color'].default_value = (0.01, 0.01, 0.01, 1)
scene.world = world
scene.render.engine = 'CYCLES'
prefs = bpy.context.preferences.addons['cycles'].preferences
prefs.compute_device_type = 'METAL'; prefs.get_devices()
for d in prefs.devices: d.use = True
scene.cycles.device = 'GPU'
scene.cycles.samples = SAMPLES
scene.cycles.use_denoising = True
scene.cycles.volume_step_rate = 1.5
scene.cycles.transparent_max_bounces = 16
scene.cycles.transmission_bounces = 16
scene.render.film_transparent = True
scene.cycles.film_transparent_glass = True
scene.render.resolution_x = scene.render.resolution_y = SIZE
scene.render.image_settings.file_format = 'PNG'
scene.render.image_settings.color_mode = 'RGBA'
scene.view_settings.view_transform = 'AgX'
scene.view_settings.look = 'AgX - Medium High Contrast'
scene.frame_start, scene.frame_end = 1, FRAMES
scene.render.filepath = os.path.join(OUT, 'f_')
bpy.ops.render.render(animation=True)
print('DONE', OUT)
