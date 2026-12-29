"""
Ad video, part 1: the 3D shots, rendered with Blender (no clicking needed).

    blender -b -P tools/ad-video/ad.py -- <assets-folder> <frames-folder> [first last]

<assets-folder> holds imp-rect.png and imp-round.png from assets.cjs.
Renders PNG frames (720 x 1280, 24 fps) for three shots on a desk:
  frames   1-80   a rectangular self-ink stamp presses and leaves its mark
  frames  81-150  a round self-ink stamp does the same
  frames 151-216  an engraved and an epoxy name tag turning in the light
make.sh then adds the captions and the end card and writes the MP4.
Shapes are generic stand-ins (Blender 4.2 LTS).
"""

import math
import os
import sys

import bpy
from mathutils import Vector

args = sys.argv[sys.argv.index("--") + 1 :]
ASSETS, OUT = args[0], args[1]
FIRST, LAST = (int(args[2]), int(args[3])) if len(args) > 3 else (1, 216)
os.makedirs(OUT, exist_ok=True)

bpy.ops.wm.read_factory_settings(use_empty=True)
S = bpy.context.scene
S.render.engine = "CYCLES"
S.cycles.device = "CPU"
S.cycles.samples = 12
S.cycles.use_denoising = True
S.render.use_persistent_data = True
S.render.resolution_x, S.render.resolution_y = 720, 1280
S.render.fps = 24
S.frame_start, S.frame_end = FIRST, LAST
S.render.image_settings.file_format = "PNG"
S.view_settings.view_transform = "AgX"
S.view_settings.look = "AgX - Medium High Contrast"
S.view_settings.exposure = 0.7
world = bpy.data.worlds.new("w")
world.use_nodes = True
world.node_tree.nodes["Background"].inputs[0].default_value = (0.55, 0.62, 0.75, 1)
world.node_tree.nodes["Background"].inputs[1].default_value = 0.35
S.world = world


# ---------- helpers ----------
def mat(name, color, metal=0.0, rough=0.5, coat=0.0, alpha=1.0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = (*color, 1)
    b.inputs["Metallic"].default_value = metal
    b.inputs["Roughness"].default_value = rough
    b.inputs["Coat Weight"].default_value = coat
    b.inputs["Alpha"].default_value = alpha
    return m


def give(o, m):
    o.data.materials.clear()
    o.data.materials.append(m)
    return o


def box(size, loc, m, bevel=0.0, parent=None, seg=3):
    bpy.ops.mesh.primitive_cube_add(location=loc)
    o = bpy.context.object
    o.scale = (size[0] / 2, size[1] / 2, size[2] / 2)
    bpy.ops.object.transform_apply(scale=True)
    if bevel:
        b = o.modifiers.new("b", "BEVEL")
        b.width, b.segments = bevel, seg
    bpy.ops.object.shade_smooth()
    o.parent = parent
    return give(o, m)


def cyl(r, h, loc, m, parent=None, bevel=0.0):
    bpy.ops.mesh.primitive_cylinder_add(radius=r, depth=h, location=loc, vertices=64)
    o = bpy.context.object
    if bevel:
        b = o.modifiers.new("b", "BEVEL")
        b.width, b.segments = bevel, 3
    bpy.ops.object.shade_smooth()
    o.parent = parent
    return give(o, m)


def empty(loc):
    bpy.ops.object.empty_add(location=loc)
    return bpy.context.object


def text(body, size, loc, m, parent=None):
    bpy.ops.object.text_add(location=loc)
    o = bpy.context.object
    o.data.body, o.data.size = body, size
    o.data.align_x = o.data.align_y = "CENTER"
    o.parent = parent
    return give(o, m)


def key(obj, path, frame, value, interp="BEZIER"):
    setattr(obj, path, value) if not isinstance(value, tuple) else setattr(obj, path, Vector(value))
    obj.keyframe_insert(path, frame=frame)
    for fc in (obj.animation_data.action.fcurves if obj.animation_data else []):
        for k in fc.keyframe_points:
            if k.co.x == frame:
                k.interpolation = interp


M = {
    "desk": mat("desk", (0.36, 0.22, 0.13), rough=0.35, coat=0.6),
    "paper": mat("paper", (0.93, 0.92, 0.88), rough=0.9),
    "black": mat("black", (0.02, 0.02, 0.025), rough=0.3),
    "body": mat("body", (0.06, 0.07, 0.08), rough=0.35, coat=0.5),
    "label": mat("label", (0.07, 0.5, 0.28), rough=0.4),
    "rubber": mat("rubber", (0.25, 0.04, 0.03), rough=0.8),
    "silver": mat("silver", (0.85, 0.86, 0.88), metal=1, rough=0.22),
    "gold": mat("gold", (0.95, 0.72, 0.32), metal=1, rough=0.2),
    "white": mat("white", (0.95, 0.95, 0.95), rough=0.5),
    "goldtext": mat("goldtext", (0.93, 0.76, 0.38), metal=1, rough=0.25),
    "red": mat("red", (0.75, 0.08, 0.07), rough=0.35, coat=1),
    "epoxy": mat("epoxy", (1, 1, 1), rough=0.02, coat=1, alpha=0.08),
}


def decal(image, size, loc, appear):
    """An ink mark on the paper that fades in at frame `appear`."""
    m = bpy.data.materials.new("ink-" + image)
    m.use_nodes = True
    nt = m.node_tree
    b = nt.nodes["Principled BSDF"]
    b.inputs["Roughness"].default_value = 0.85
    tex = nt.nodes.new("ShaderNodeTexImage")
    tex.image = bpy.data.images.load(os.path.join(ASSETS, image))
    fade = nt.nodes.new("ShaderNodeValue")
    mul = nt.nodes.new("ShaderNodeMath")
    mul.operation = "MULTIPLY"
    nt.links.new(tex.outputs["Color"], b.inputs["Base Color"])
    nt.links.new(tex.outputs["Alpha"], mul.inputs[0])
    nt.links.new(fade.outputs[0], mul.inputs[1])
    nt.links.new(mul.outputs[0], b.inputs["Alpha"])
    v = fade.outputs[0]
    for f, a in ((appear - 1, 0.0), (appear, 0.0), (appear + 2, 1.0)):
        v.default_value = a
        v.keyframe_insert("default_value", frame=f)
    bpy.ops.mesh.primitive_plane_add(location=loc)
    p = bpy.context.object
    p.scale = (size[0] / 2, size[1] / 2, 1)
    return give(p, m)


# ---------- the desk ----------
bpy.ops.mesh.primitive_plane_add(size=1200, location=(100, 0, -1))
give(bpy.context.object, M["desk"])
bpy.ops.mesh.primitive_plane_add(location=(60, 10, 0))
sheet = bpy.context.object
sheet.scale = (105, 148, 1)  # an A4 sheet, in mm
give(sheet, M["paper"])
for loc, power, size in [((-80, -120, 160), 60000, 120), ((160, -60, 90), 18000, 90), ((40, 160, 120), 25000, 80)]:
    bpy.ops.object.light_add(type="AREA", location=loc)
    l = bpy.context.object
    l.data.energy, l.data.size = power, size
    l.rotation_euler = (Vector((60, 0, 0)) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()


def press(rig, top, x, y, t0, mark):
    """Stamp comes down at t0, presses, and lifts away to the right."""
    key(rig, "location", t0, (x, y, 80))
    key(rig, "location", t0 + 20, (x, y, 0.2))
    key(rig, "location", t0 + 34, (x, y, 0.2))
    key(rig, "location", t0 + 54, (x + 55, y + 10, 90))
    key(top, "location", t0 + 20, (0, 0, 0))
    key(top, "location", t0 + 25, (0, 0, -9))
    key(top, "location", t0 + 30, (0, 0, -9))
    key(top, "location", t0 + 34, (0, 0, 0))
    decal(mark[0], mark[1], (x, y, 0.08), t0 + 26)


# ---------- shot 1: rectangular self-ink stamp ----------
P1 = (40, 40)
r1 = empty((P1[0], P1[1], 80))
box((76, 32, 3), (0, 0, 1.5), M["rubber"], parent=r1, bevel=0.4)
box((80, 36, 8), (0, 0, 6), M["body"], parent=r1, bevel=2)
for x in (-37, 37):
    box((5, 30, 34), (x, 0, 27), M["black"], parent=r1, bevel=1.2)
t1 = empty((0, 0, 0))
t1.parent = r1
box((72, 30, 16), (0, 0, 30), M["body"], parent=t1, bevel=2.5)
box((40, 0.6, 8), (0, -15.4, 30), M["label"], parent=t1, bevel=0.2)
box((68, 30, 14), (0, 0, 54), M["black"], parent=t1, bevel=5, seg=5)
press(r1, t1, P1[0], P1[1], 10, ("imp-rect.png", (70, 26)))

# ---------- shot 2: round self-ink stamp ----------
P2 = (70, -60)
r2 = empty((P2[0], P2[1], 80))
cyl(21, 3, (0, 0, 1.5), M["rubber"], parent=r2)
cyl(24, 8, (0, 0, 6), M["body"], parent=r2, bevel=1.5)
for x in (-22, 22):
    box((4, 14, 30), (x, 0, 25), M["black"], parent=r2, bevel=1)
t2 = empty((0, 0, 0))
t2.parent = r2
cyl(20, 14, (0, 0, 28), M["body"], parent=t2, bevel=2)
cyl(22, 12, (0, 0, 46), M["black"], parent=t2, bevel=4)
box((22, 0.6, 6), (0, -20.2, 28), M["label"], parent=t2)
press(r2, t2, P2[0], P2[1], 88, ("imp-round.png", (40, 40)))

# ---------- shot 3: name tags on a turning stand ----------
P3 = (330, 0)
turn = empty((P3[0], P3[1], 0))
for (dx, face, border, words, w, h) in [
    (0, "black", "silver", "AISYAH", 70, 22),
    (-30, "black", "gold", "AHMAD", 75, 25),
]:
    g = empty((0, dx, 1))
    g.parent = turn
    g.rotation_euler = (math.radians(12), 0, 0)
    box((w, h, 1.6), (0, 0, 0.8), M[border], parent=g, bevel=0.6)
    box((w - 3.6, h - 3.6, 0.3), (0, 0, 1.75), M[face], parent=g, bevel=0.2)
    if border == "gold":
        box((19, h - 3.6, 0.32), (-w / 2 + 11.5, 0, 1.76), M["gold"], parent=g, bevel=0.2)
        text("★", 15, (-w / 2 + 11.5, -0.5, 1.98), M["red"], parent=g)
        text(words, 8.5, (10, 0, 1.98), M["goldtext"], parent=g)
        bpy.ops.mesh.primitive_uv_sphere_add(radius=1, location=(0, 0, 1.9), segments=48, ring_count=24)
        d = bpy.context.object
        d.scale = (w / 2 - 1.5, h / 2 - 1.5, 0.8)
        d.parent = g
        bpy.ops.object.shade_smooth()
        give(d, M["epoxy"])
    else:
        text(words, 9, (0, 0, 1.95), M["white"], parent=g)
key(turn, "rotation_euler", 151, (0, 0, math.radians(-25)), "LINEAR")
key(turn, "rotation_euler", 216, (0, 0, math.radians(20)), "LINEAR")

# ---------- camera: one cut per shot, a slow push-in within each ----------
bpy.ops.object.camera_add()
cam = bpy.context.object
cam.data.lens = 50
cam.data.dof.use_dof = True
cam.data.dof.aperture_fstop = 5.6
S.camera = cam
focus = empty((0, 0, 0))
cam.data.dof.focus_object = focus
aim = cam.constraints.new("TRACK_TO")
aim.target = focus
aim.track_axis, aim.up_axis = "TRACK_NEGATIVE_Z", "UP_Y"
shots = [
    (1, 80, (P1[0], P1[1], 12), (P1[0] - 120, P1[1] - 300, 210), (P1[0] - 55, P1[1] - 165, 115)),
    (81, 150, (P2[0], P2[1], 12), (P2[0] + 110, P2[1] - 290, 200), (P2[0] + 45, P2[1] - 155, 110)),
    (151, 216, (P3[0], P3[1] - 12, 3), (P3[0] - 40, P3[1] - 230, 120), (P3[0] - 30, P3[1] - 190, 95)),
]
for a, b, look, start, end in shots:
    key(focus, "location", a, look, "CONSTANT")
    key(cam, "location", a, start, "LINEAR")
    key(cam, "location", b, end, "CONSTANT")

S.render.filepath = os.path.join(OUT, "f")
bpy.ops.render.render(animation=True)
print("frames done", FIRST, LAST)
