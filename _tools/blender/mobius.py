# Blender (5.x) scene: a strip of film folded into a Möbius loop — "scripts that run on their own".
# Renders a seamless 360° turn as transparent PNG frames.
# Run: Blender -b -P _tools/blender/mobius.py -- <out_dir> <frames> <size> <samples>
import bpy, bmesh, math, os, sys

argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
OUT = argv[0] if len(argv) > 0 else '/tmp/mobius'
FRAMES = int(argv[1]) if len(argv) > 1 else 72
SIZE = int(argv[2]) if len(argv) > 2 else 900
SAMPLES = int(argv[3]) if len(argv) > 3 else 64
HERE = os.path.dirname(os.path.abspath(__file__))

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene

# ── Möbius strip mesh with UVs along its length ──
R, WID, NU, NV, REPEAT = 1.0, 0.6, 720, 8, 3   # REPEAT: how many times the 8-frame film texture wraps the loop
mesh = bpy.data.meshes.new('film')
bm = bmesh.new()
uv_layer = bm.loops.layers.uv.new('UVMap')
verts = []
for i in range(NU + 1):
    u = 2 * math.pi * i / NU
    row = []
    for j in range(NV + 1):
        v = -WID / 2 + WID * j / NV
        x = (R + v * math.cos(u / 2)) * math.cos(u)
        y = (R + v * math.cos(u / 2)) * math.sin(u)
        z = v * math.sin(u / 2)
        row.append(bm.verts.new((x, y, z)))
    verts.append(row)
for i in range(NU):
    for j in range(NV):
        f = bm.faces.new((verts[i][j], verts[i + 1][j], verts[i + 1][j + 1], verts[i][j + 1]))
        for loop, (a, b) in zip(f.loops, ((i, j), (i + 1, j), (i + 1, j + 1), (i, j + 1))):
            loop[uv_layer].uv = (REPEAT * a / NU, b / NV)
bm.to_mesh(mesh); bm.free()
obj = bpy.data.objects.new('film', mesh)
scene.collection.objects.link(obj)
for p in mesh.polygons: p.use_smooth = True
sol = obj.modifiers.new('thickness', 'SOLIDIFY'); sol.thickness = 0.006; sol.offset = 0

# ── film material: glossy black celluloid, frames slightly translucent, holes cut out ──
mat = bpy.data.materials.new('film'); mat.use_nodes = True
nt = mat.node_tree; nodes = nt.nodes; links = nt.links
bsdf = nodes['Principled BSDF']
tex = nodes.new('ShaderNodeTexImage'); tex.image = bpy.data.images.load(os.path.join(HERE, 'film.png')); tex.extension = 'REPEAT'
tex.interpolation = 'Cubic'
links.new(tex.outputs['Color'], bsdf.inputs['Base Color'])
links.new(tex.outputs['Alpha'], bsdf.inputs['Alpha'])
bsdf.inputs['Roughness'].default_value = 0.18
bsdf.inputs['Coat Weight'].default_value = 0.6
bsdf.inputs['Coat Roughness'].default_value = 0.05
# letters glow faintly, as if light comes through the frame
emit = nodes.new('ShaderNodeMath'); emit.operation = 'MULTIPLY'; emit.inputs[1].default_value = 0.35
sep = nodes.new('ShaderNodeSeparateColor'); links.new(tex.outputs['Color'], sep.inputs['Color'])
links.new(sep.outputs['Red'], emit.inputs[0])
links.new(tex.outputs['Color'], bsdf.inputs['Emission Color'])
links.new(emit.outputs[0], bsdf.inputs['Emission Strength'])
mat.blend_method = 'HASHED' if hasattr(mat, 'blend_method') else None
obj.data.materials.append(mat)

# ── lights: soft key, warm cream fill, red rim from behind ──
def area(name, loc, rot, energy, color, size):
    l = bpy.data.lights.new(name, 'AREA'); l.energy = energy; l.color = color; l.size = size
    o = bpy.data.objects.new(name, l); o.location = loc; o.rotation_euler = rot; scene.collection.objects.link(o)
area('key', (-2.2, -2.6, 3.0), (math.radians(50), 0, math.radians(-40)), 420, (1.0, 0.96, 0.9), 2.4)
area('rim', (2.4, 2.8, 1.2), (math.radians(-70), 0, math.radians(140)), 1500, (0.89, 0.28, 0.17), 1.6)
area('under', (0, 0, -2.6), (math.radians(180), 0, 0), 90, (0.89, 0.28, 0.17), 3)

# ── camera: 3/4 view; the loop turns once around Z over the clip ──
cam = bpy.data.cameras.new('cam'); cam.lens = 58
co = bpy.data.objects.new('cam', cam); co.location = (0, -4.5, 1.25); scene.collection.objects.link(co)
tgt = bpy.data.objects.new('tgt', None); scene.collection.objects.link(tgt)
tr = co.constraints.new('TRACK_TO'); tr.target = tgt; tr.track_axis = 'TRACK_NEGATIVE_Z'; tr.up_axis = 'UP_Y'
scene.camera = co
obj.rotation_euler = (math.radians(26), math.radians(-14), 0)
obj.keyframe_insert('rotation_euler', index=2, frame=1)
obj.rotation_euler[2] = 2 * math.pi
obj.keyframe_insert('rotation_euler', index=2, frame=FRAMES + 1)
for fc in (obj.animation_data.action.fcurves if hasattr(obj.animation_data.action, 'fcurves') else []):
    for kp in fc.keyframe_points: kp.interpolation = 'LINEAR'
try:  # Blender 5 layered actions
    for layer in obj.animation_data.action.layers:
        for strip in layer.strips:
            for cb in strip.channelbags:
                for fc in cb.fcurves:
                    for kp in fc.keyframe_points: kp.interpolation = 'LINEAR'
except Exception:
    pass

# ── render settings ──
world = bpy.data.worlds.new('w'); world.use_nodes = True
world.node_tree.nodes['Background'].inputs['Color'].default_value = (0.012, 0.012, 0.012, 1)
world.node_tree.nodes['Background'].inputs['Strength'].default_value = 0.3
scene.world = world
scene.render.engine = 'CYCLES'
prefs = bpy.context.preferences.addons['cycles'].preferences
prefs.compute_device_type = 'METAL'; prefs.get_devices()
for d in prefs.devices: d.use = True
scene.cycles.device = 'GPU'
scene.cycles.samples = SAMPLES
scene.cycles.use_denoising = True
scene.render.film_transparent = True
scene.render.resolution_x = scene.render.resolution_y = SIZE
scene.render.image_settings.file_format = 'PNG'
scene.render.image_settings.color_mode = 'RGBA'
scene.view_settings.view_transform = 'AgX'
scene.view_settings.look = 'AgX - Medium High Contrast'
scene.frame_start, scene.frame_end = 1, FRAMES
scene.render.filepath = os.path.join(OUT, 'f_')
bpy.ops.render.render(animation=True)
print('DONE', OUT)
