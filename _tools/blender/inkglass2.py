# Blender (5.x) scene, richer take on inkglass: more layers inside the glass.
#   V=a "layers": double glass wall, a dense red swirl, a fine pale smoke turning the other way, a dark core, and ember specks on tilted orbits
#   V=b "nebula": a core that glows from inside, a colour gradient from deep crimson to orange to pale, banded swirls and gold flecks
# Every motion turns a whole number of circles over the clip, so it loops seamlessly.
# Run: Blender -b -P _tools/blender/inkglass2.py -- <out_dir> <frames> <size> <samples> <a|b> [single_frame]
import bpy, math, os, sys, random

argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
OUT = argv[0] if len(argv) > 0 else '/tmp/inkglass2'
FRAMES = int(argv[1]) if len(argv) > 1 else 72
SIZE = int(argv[2]) if len(argv) > 2 else 800
SAMPLES = int(argv[3]) if len(argv) > 3 else 64
V = argv[4] if len(argv) > 4 else 'a'
ONE = int(argv[5]) if len(argv) > 5 else 0

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
random.seed(7)
THIN_FILM = float(os.environ.get('THIN_FILM', '320'))

def linear(hex_):
    c = [int(hex_[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    return tuple(((x + 0.055) / 1.055) ** 2.4 if x > 0.04045 else x / 12.92 for x in c) + (1,)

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

def loop_rot(socket_or_obj, attr, turns, frames):
    """keyframe a rotation from 0 to whole turns (x, y, z) across the clip"""
    setattr(socket_or_obj, attr, (0, 0, 0)); socket_or_obj.keyframe_insert(attr, frame=1)
    setattr(socket_or_obj, attr, tuple(2 * math.pi * t for t in turns)); socket_or_obj.keyframe_insert(attr, frame=frames + 1)

def glass_sphere(r, name, coat=0.3, rough=0.0, ior=1.45):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=128, ring_count=64, radius=r)
    o = bpy.context.active_object; o.name = name; bpy.ops.object.shade_smooth()
    m = bpy.data.materials.new(name); m.use_nodes = True
    p = m.node_tree.nodes['Principled BSDF']
    p.inputs['Transmission Weight'].default_value = 1.0
    p.inputs['Roughness'].default_value = rough
    p.inputs['IOR'].default_value = ior
    p.inputs['Coat Weight'].default_value = coat
    p.inputs['Coat Roughness'].default_value = 0.02
    p.inputs['Thin Film Thickness'].default_value = THIN_FILM   # a faint oil-on-water sheen in the reflections
    p.inputs['Thin Film IOR'].default_value = 1.38
    # micro ripples: real glass is never mathematically smooth; this breaks the highlights up a little
    nt = m.node_tree; tc = nt.nodes.new('ShaderNodeTexCoord'); nz = nt.nodes.new('ShaderNodeTexNoise')
    nz.inputs['Scale'].default_value = 18.0; nz.inputs['Detail'].default_value = 3.0
    bump = nt.nodes.new('ShaderNodeBump'); bump.inputs['Strength'].default_value = 0.035; bump.inputs['Distance'].default_value = 0.02
    nt.links.new(tc.outputs['Object'], nz.inputs['Vector']); nt.links.new(nz.outputs['Fac'], bump.inputs['Height'])
    nt.links.new(bump.outputs['Normal'], p.inputs['Normal']); nt.links.new(bump.outputs['Normal'], p.inputs['Coat Normal'])
    o.data.materials.append(m); o.visible_shadow = False
    return o

def ink_volume(r, name, color, absorb, scale, detail, dist, lo, hi, density, turns, emit_color=None, emit=0.0, wave=False, radial=None, outside_only=False):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=64, ring_count=32, radius=r)
    o = bpy.context.active_object; o.name = name
    m = bpy.data.materials.new(name); m.use_nodes = True
    nt = m.node_tree; N = nt.nodes; L = nt.links
    for n in list(N): N.remove(n)
    out = N.new('ShaderNodeOutputMaterial'); vol = N.new('ShaderNodeVolumePrincipled')
    vol.inputs['Color'].default_value = linear(color)
    vol.inputs['Absorption Color'].default_value = linear(absorb)
    vol.inputs['Anisotropy'].default_value = 0.35
    coord = N.new('ShaderNodeTexCoord'); mp = N.new('ShaderNodeMapping')
    noise = N.new('ShaderNodeTexNoise'); noise.noise_dimensions = '3D'
    noise.inputs['Scale'].default_value = scale; noise.inputs['Detail'].default_value = detail
    noise.inputs['Roughness'].default_value = 0.62; noise.inputs['Distortion'].default_value = dist
    L.new(coord.outputs['Object'], mp.inputs['Vector'])
    src = noise.outputs['Fac']
    L.new(mp.outputs['Vector'], noise.inputs['Vector'])
    if wave:  # banded swirls: wave texture warped by the noise
        wv = N.new('ShaderNodeTexWave'); wv.wave_type = 'RINGS'; wv.inputs['Scale'].default_value = 1.6
        wv.inputs['Distortion'].default_value = 9.0; wv.inputs['Detail'].default_value = 3.0
        L.new(mp.outputs['Vector'], wv.inputs['Vector'])
        mix = N.new('ShaderNodeMath'); mix.operation = 'MULTIPLY'
        L.new(noise.outputs['Fac'], mix.inputs[0]); L.new(wv.outputs['Fac'], mix.inputs[1])
        add = N.new('ShaderNodeMath'); add.operation = 'ADD'; L.new(mix.outputs[0], add.inputs[0]); add.inputs[1].default_value = 0.18
        src = add.outputs[0]
    ramp = N.new('ShaderNodeValToRGB')
    ramp.color_ramp.elements[0].position = lo; ramp.color_ramp.elements[0].color = (0, 0, 0, 1)
    ramp.color_ramp.elements[1].position = hi; ramp.color_ramp.elements[1].color = (1, 1, 1, 1)
    L.new(src, ramp.inputs['Fac'])
    dens = N.new('ShaderNodeMath'); dens.operation = 'MULTIPLY'; dens.inputs[1].default_value = density
    L.new(ramp.outputs['Color'], dens.inputs[0])
    if radial is not None:  # fade toward the wall so layers read as nested
        ln = N.new('ShaderNodeVectorMath'); ln.operation = 'LENGTH'; L.new(coord.outputs['Object'], ln.inputs[0])
        fall = N.new('ShaderNodeMapRange'); fall.inputs['From Min'].default_value = radial[0]; fall.inputs['From Max'].default_value = radial[1]
        fall.inputs['To Min'].default_value = 1.0; fall.inputs['To Max'].default_value = 0.0
        L.new(ln.outputs['Value'], fall.inputs['Value'])
        mul = N.new('ShaderNodeMath'); mul.operation = 'MULTIPLY'; L.new(dens.outputs[0], mul.inputs[0]); L.new(fall.outputs['Result'], mul.inputs[1])
        if outside_only:
            gt = N.new('ShaderNodeMath'); gt.operation = 'GREATER_THAN'; gt.inputs[1].default_value = radial[0] - 0.03
            L.new(ln.outputs['Value'], gt.inputs[0])
            m2 = N.new('ShaderNodeMath'); m2.operation = 'MULTIPLY'; L.new(mul.outputs[0], m2.inputs[0]); L.new(gt.outputs[0], m2.inputs[1])
            L.new(m2.outputs[0], vol.inputs['Density'])
        else:
            L.new(mul.outputs[0], vol.inputs['Density'])
    else:
        L.new(dens.outputs[0], vol.inputs['Density'])
    if emit_color:
        vol.inputs['Emission Color'].default_value = linear(emit_color)
        em = N.new('ShaderNodeMath'); em.operation = 'MULTIPLY'; em.inputs[1].default_value = emit
        L.new(ramp.outputs['Color'], em.inputs[0]); L.new(em.outputs[0], vol.inputs['Emission Strength'])
    L.new(vol.outputs['Volume'], out.inputs['Volume'])
    o.data.materials.append(m)
    loop_rot(mp.inputs['Rotation'], 'default_value', turns, FRAMES)
    linearize(nt.animation_data.action if nt.animation_data else None)
    return o

def mote_material(color, strength):
    m = bpy.data.materials.new('mote'); m.use_nodes = True
    nt = m.node_tree; N = nt.nodes; L = nt.links
    for n in list(N): N.remove(n)
    out = N.new('ShaderNodeOutputMaterial'); em = N.new('ShaderNodeEmission')
    em.inputs['Color'].default_value = linear(color)
    coord = N.new('ShaderNodeTexCoord'); ln = N.new('ShaderNodeVectorMath'); ln.operation = 'LENGTH'
    L.new(coord.outputs['Object'], ln.inputs[0])
    fall = N.new('ShaderNodeMapRange'); fall.interpolation_type = 'SMOOTHERSTEP'
    fall.inputs['From Min'].default_value = 0.0; fall.inputs['From Max'].default_value = 1.0
    fall.inputs['To Min'].default_value = strength; fall.inputs['To Max'].default_value = 0.0
    L.new(ln.outputs['Value'], fall.inputs['Value']); L.new(fall.outputs['Result'], em.inputs['Strength'])
    L.new(em.outputs['Emission'], out.inputs['Volume'])  # a glowing puff, soft at the edge, not a hard dot
    return m

def specks(n, rmin, rmax, size, color, strength, tilt, turns, metal=False):
    piv = bpy.data.objects.new('orbit', None); scene.collection.objects.link(piv)
    piv.rotation_euler = (math.radians(tilt[0]), math.radians(tilt[1]), 0)
    spin = bpy.data.objects.new('spin', None); scene.collection.objects.link(spin); spin.parent = piv
    mats = [mote_material(color, strength * k) for k in (0.35, 0.7, 1.0)]
    for i in range(n):
        th = random.uniform(0, 2 * math.pi); r = random.uniform(rmin, rmax); z = random.uniform(-0.22, 0.22) * r
        s = size * random.choice((0.6, 0.8, 1.0, 1.0, 1.4, 2.0))
        bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=1, radius=1.0, location=(r * math.cos(th), r * math.sin(th), z))
        o = bpy.context.active_object; o.scale = (s, s, s)
        o.data.materials.append(random.choice(mats)); o.parent = spin; o.visible_shadow = False
    loop_rot(spin, 'rotation_euler', turns, FRAMES)
    linearize(spin.animation_data.action if spin.animation_data else None)


# ── alive: the whole drop breathes and bulges. One cloud texture, sampled through an empty that turns a whole circle
#    over the clip, pushes every layer by the same amount, so glass and ink move together and the loop stays seamless.
WOB = float(os.environ.get('WOB', '0.10'))
wob_tex = bpy.data.textures.new('wobble', 'CLOUDS'); wob_tex.noise_scale = 1.6; wob_tex.noise_depth = 1
wob_axis = bpy.data.objects.new('wobble_axis', None); bpy.context.scene.collection.objects.link(wob_axis)
wob_axis.location = (0.35, -0.2, 0.15)
def wobble(o, k=1.0):
    if WOB <= 0: return
    mod = o.modifiers.new('wobble', 'DISPLACE'); mod.texture = wob_tex; mod.texture_coords = 'OBJECT'
    mod.texture_coords_object = wob_axis; mod.strength = WOB * k; mod.mid_level = 0.5
    sub = o.modifiers.new('smooth', 'SMOOTH'); sub.factor = 0.5; sub.iterations = 4

def leak(r_in, r_out, color, density, turns):
    """a little ink that has got out: sparse wisps just outside the glass, thinning away from it"""
    o = ink_volume(r_out, 'leak', color, '#F0583A', 1.6, 6.0, 4.0, 0.66, 0.74, density, turns, emit_color='#E2472C', emit=4.0, radial=(r_in, r_out), outside_only=True)
    # keep it out of the inside: zero density below r_in
    return o

if V == 'a':
    wobble(glass_sphere(1.0, 'shell', coat=0.35))
    wobble(glass_sphere(0.965, 'inner_wall', coat=0.0, ior=1.33))
    wobble(ink_volume(0.95, 'swirl', '#B42A14', '#F0583A', 2.1, 4.5, 2.6, 0.62, 0.70, 10.0, (1, 0, 1), radial=(0.82, 0.95)))
    wobble(ink_volume(0.80, 'smoke', '#F3C9A8', '#F6B08A', 4.6, 7.0, 1.4, 0.62, 0.74, 1.1, (0, -1, -1), radial=(0.45, 0.80)), 0.8)
    ink_volume(0.46, 'core', '#3A0A06', '#7A1A0E', 3.2, 3.0, 1.8, 0.40, 0.60, 22.0, (1, 1, 0), emit_color='#E2472C', emit=0.6, radial=(0.25, 0.46))
    specks(40, 0.30, 0.86, 0.016, '#FF9F6E', 70.0, (24, -12), (0, 0, 1))
    specks(16, 0.25, 0.80, 0.011, '#FFD9BF', 50.0, (-38, 20), (0, 0, -1))
else:
    wobble(glass_sphere(1.0, 'shell', coat=0.4))
    wobble(ink_volume(0.95, 'outer', '#8E1C0E', '#E25035', 1.7, 5.0, 3.2, 0.60, 0.70, 8.0, (1, 0, 1), wave=True, radial=(0.80, 0.95)))
    ink_volume(0.75, 'middle', '#E2472C', '#F7A070', 2.8, 5.5, 2.2, 0.60, 0.70, 4.0, (0, 1, -1), emit_color='#F0583A', emit=0.3, radial=(0.40, 0.75))
    ink_volume(0.40, 'heart', '#FFB48A', '#FFD2B0', 3.6, 3.0, 1.2, 0.50, 0.66, 8.0, (-1, 0, 1), emit_color='#FF9A6A', emit=0.8, radial=(0.05, 0.40))
    specks(50, 0.30, 0.90, 0.014, '#F2C06A', 60.0, (18, 8), (0, 0, 1))

loop_rot(wob_axis, 'rotation_euler', (1, 0, 1), FRAMES)
linearize(wob_axis.animation_data.action if wob_axis.animation_data else None)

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

for ob in list(scene.collection.objects):
    if ob.type == 'LIGHT': ob.visible_glossy = False   # no more pasted-on dots
def softbox(name, loc, rot_, w, h, strength, color=(1, 0.97, 0.93)):
    bpy.ops.mesh.primitive_plane_add(size=1, location=loc, rotation=rot_)
    o = bpy.context.active_object; o.name = name; o.scale = (w, h, 1)
    m = bpy.data.materials.new(name); m.use_nodes = True
    nt = m.node_tree; N = nt.nodes; L = nt.links
    for n in list(N): N.remove(n)
    out = N.new('ShaderNodeOutputMaterial'); em = N.new('ShaderNodeEmission'); em.inputs['Color'].default_value = color + (1,)
    tc = N.new('ShaderNodeTexCoord'); gx = N.new('ShaderNodeSeparateXYZ'); L.new(tc.outputs['UV'], gx.inputs[0])
    # soft edges: brightest in the middle, falling off toward every side, like a diffused window
    def edge(sock):
        a = N.new('ShaderNodeMath'); a.operation = 'PINGPONG'; a.inputs[1].default_value = 0.5; L.new(sock, a.inputs[0])
        b = N.new('ShaderNodeMapRange'); b.interpolation_type = 'SMOOTHSTEP'; b.inputs['From Min'].default_value = 0.0; b.inputs['From Max'].default_value = 0.45
        L.new(a.outputs[0], b.inputs['Value']); return b.outputs['Result']
    mul = N.new('ShaderNodeMath'); mul.operation = 'MULTIPLY'; L.new(edge(gx.outputs['X']), mul.inputs[0]); L.new(edge(gx.outputs['Y']), mul.inputs[1])
    st = N.new('ShaderNodeMath'); st.operation = 'MULTIPLY'; st.inputs[1].default_value = strength; L.new(mul.outputs[0], st.inputs[0])
    L.new(st.outputs[0], em.inputs['Strength']); L.new(em.outputs['Emission'], out.inputs['Surface'])
    o.data.materials.append(m)
    o.visible_camera = False; o.visible_diffuse = False; o.visible_transmission = False; o.visible_volume_scatter = False; o.visible_shadow = False
    return o
softbox('window', (-2.2, -2.6, 2.4), (math.radians(55), 0, math.radians(-40)), 2.2, 1.5, 9.0)          # the main reflection: a window up-left, curving with the glass
softbox('strip', (2.8, -1.2, 0.2), (math.radians(90), 0, math.radians(68)), 0.25, 2.6, 3.0, (1, 0.62, 0.5))  # a thin warm strip on the right edge
softbox('floor', (0, -1.0, -3.0), (0, 0, 0), 4.0, 1.2, 0.6)                                             # faint bounce along the bottom

cam = bpy.data.cameras.new('cam'); cam.lens = 70
co = bpy.data.objects.new('cam', cam); co.location = (0, -6.4, 1.0); scene.collection.objects.link(co)
tgt = bpy.data.objects.new('tgt', None); scene.collection.objects.link(tgt)
tr = co.constraints.new('TRACK_TO'); tr.target = tgt; tr.track_axis = 'TRACK_NEGATIVE_Z'; tr.up_axis = 'UP_Y'
scene.camera = co
cam.dof.use_dof = True; cam.dof.focus_object = tgt; cam.dof.aperture_fstop = 4.5

world = bpy.data.worlds.new('w'); world.use_nodes = True
wn = world.node_tree.nodes; wl = world.node_tree.links
bgc = wn['Background']; bgc.inputs['Color'].default_value = (0.01, 0.01, 0.01, 1)
# a studio the reflections can see: a soft bright horizon band and a warm floor bounce, invisible to the camera and to the ink
studio = wn.new('ShaderNodeBackground'); grad = wn.new('ShaderNodeValToRGB'); geo = wn.new('ShaderNodeTexCoord'); sep = wn.new('ShaderNodeSeparateXYZ')
wl.new(geo.outputs['Generated'], sep.inputs[0])
grad.color_ramp.elements[0].position = 0.0; grad.color_ramp.elements[0].color = (0.05, 0.03, 0.025, 1)
grad.color_ramp.elements[1].position = 1.0; grad.color_ramp.elements[1].color = (0.0, 0.0, 0.0, 1)
mid = grad.color_ramp.elements.new(0.5); mid.color = (0.55, 0.5, 0.46, 1)
lo = grad.color_ramp.elements.new(0.44); lo.color = (0.02, 0.015, 0.012, 1)
hi = grad.color_ramp.elements.new(0.56); hi.color = (0.02, 0.02, 0.02, 1)
wl.new(sep.outputs['Z'], grad.inputs['Fac']); wl.new(grad.outputs['Color'], studio.inputs['Color'])
lp = wn.new('ShaderNodeLightPath'); mix = wn.new('ShaderNodeMixShader')
wl.new(lp.outputs['Is Glossy Ray'], mix.inputs['Fac']); wl.new(bgc.outputs['Background'], mix.inputs[1]); wl.new(studio.outputs['Background'], mix.inputs[2])
wl.new(mix.outputs['Shader'], wn['World Output'].inputs['Surface'])
scene.world = world
scene.render.use_motion_blur = True; scene.render.motion_blur_shutter = 0.6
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
scene.frame_start, scene.frame_end = (ONE, ONE) if ONE else (1, FRAMES)
scene.render.filepath = os.path.join(OUT, 'f_')
bpy.ops.render.render(animation=True)
print('DONE', OUT)
