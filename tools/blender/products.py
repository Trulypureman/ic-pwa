"""
Product pictures for the booking screens, made with Blender (no clicking needed).

    blender -b -P tools/blender/products.py -- public/img/products

Builds simple stand-in models (a wooden rubber stamp, a self-inking stamp, an
engraved and an epoxy name tag, and the three name tag backs), lights them like
a product photo and saves each as a small transparent WebP.

The shapes are generic. When photos and sizes of the shop's own stock are
available, change the numbers in the make_* functions and run the command again.
Tested with Blender 4.2 LTS.
"""

import math
import os
import sys

import bpy
from mathutils import Vector

OUT = sys.argv[sys.argv.index("--") + 1] if "--" in sys.argv else "products"
os.makedirs(OUT, exist_ok=True)

W, H = 480, 320  # picture size in pixels (shown at half size, sharp on phones)


# ---------- scene ----------
def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s = bpy.context.scene
    s.render.engine = "CYCLES"
    s.cycles.device = "CPU"
    s.cycles.samples = 64
    s.cycles.use_denoising = True
    s.render.film_transparent = True
    s.render.resolution_x, s.render.resolution_y = W, H
    s.render.image_settings.file_format = "WEBP"
    s.render.image_settings.color_mode = "RGBA"
    s.render.image_settings.quality = 82
    s.view_settings.view_transform = "AgX"
    s.view_settings.look = "AgX - Medium High Contrast"
    world = bpy.data.worlds.new("w")
    world.use_nodes = True
    world.node_tree.nodes["Background"].inputs[0].default_value = (0.9, 0.92, 0.95, 1)
    world.node_tree.nodes["Background"].inputs[1].default_value = 0.6
    s.world = world
    # the shadow floor leaves a faint haze over the whole picture: make nearly
    # clear pixels fully clear so the picture has no visible box behind it
    s.use_nodes = True
    t = s.node_tree
    t.nodes.clear()
    rl, out = t.nodes.new("CompositorNodeRLayers"), t.nodes.new("CompositorNodeComposite")
    sub, mul, keep = t.nodes.new("CompositorNodeMath"), t.nodes.new("CompositorNodeMath"), t.nodes.new("CompositorNodeSetAlpha")
    sub.operation, sub.use_clamp = "SUBTRACT", True
    sub.inputs[1].default_value = 0.06
    mul.operation, mul.use_clamp = "MULTIPLY", True
    mul.inputs[1].default_value = 1 / 0.94
    keep.mode = "REPLACE_ALPHA"
    t.links.new(rl.outputs["Alpha"], sub.inputs[0])
    t.links.new(sub.outputs[0], mul.inputs[0])
    t.links.new(rl.outputs["Image"], keep.inputs["Image"])
    t.links.new(mul.outputs[0], keep.inputs["Alpha"])
    t.links.new(keep.outputs[0], out.inputs["Image"])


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


def give(obj, m):
    obj.data.materials.clear()
    obj.data.materials.append(m)
    return obj


def box(size, loc, m, bevel=0.0, segments=3):
    bpy.ops.mesh.primitive_cube_add(location=loc)
    o = bpy.context.object
    o.scale = (size[0] / 2, size[1] / 2, size[2] / 2)
    bpy.ops.object.transform_apply(scale=True)
    if bevel:
        mod = o.modifiers.new("b", "BEVEL")
        mod.width = bevel
        mod.segments = segments
    bpy.ops.object.shade_smooth()
    return give(o, m)


def cyl(r, depth, loc, m, rot=(0, 0, 0), verts=48):
    bpy.ops.mesh.primitive_cylinder_add(radius=r, depth=depth, location=loc, rotation=rot, vertices=verts)
    o = bpy.context.object
    bpy.ops.object.shade_smooth()
    return give(o, m)


def text(body, size, loc, m, extrude=0.0, rot=(0, 0, 0)):
    bpy.ops.object.text_add(location=loc, rotation=rot)
    o = bpy.context.object
    o.data.body = body
    o.data.size = size
    o.data.extrude = extrude
    o.data.align_x = "CENTER"
    o.data.align_y = "CENTER"
    return give(o, m)


def floor():
    """An invisible floor that only keeps the soft shadow."""
    bpy.ops.mesh.primitive_plane_add(size=400, location=(0, 0, 0))
    p = bpy.context.object
    p.is_shadow_catcher = True
    return p


def lights():
    for loc, power, size in [((-60, -70, 90), 9000, 60), ((80, -30, 50), 3500, 50), ((20, 80, 70), 5000, 40)]:
        bpy.ops.object.light_add(type="AREA", location=loc)
        l = bpy.context.object
        l.data.energy = power
        l.data.size = size
        l.rotation_euler = (Vector((0, 0, 10)) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()


def shoot(name, tilt=58, turn=-32):
    """Frame every visible object from a 3/4 view and render."""
    objs = [o for o in bpy.context.scene.objects if o.type in {"MESH", "FONT"} and not o.is_shadow_catcher]
    pts = [o.matrix_world @ Vector(c) for o in objs for c in o.bound_box]
    lo = Vector((min(p.x for p in pts), min(p.y for p in pts), min(p.z for p in pts)))
    hi = Vector((max(p.x for p in pts), max(p.y for p in pts), max(p.z for p in pts)))
    mid, span = (lo + hi) / 2, (hi - lo).length
    bpy.ops.object.camera_add()
    cam = bpy.context.object
    cam.data.type = "ORTHO"
    cam.data.ortho_scale = span * 1.3
    t, r = math.radians(tilt), math.radians(turn)
    cam.location = mid + Vector((math.sin(t) * math.sin(r), -math.sin(t) * math.cos(r), math.cos(t))) * 300
    cam.rotation_euler = (mid - cam.location).to_track_quat("-Z", "Y").to_euler()
    bpy.context.scene.camera = cam
    bpy.context.scene.render.filepath = os.path.join(OUT, name + ".webp")
    bpy.ops.render.render(write_still=True)


# ---------- materials ----------
def materials():
    return {
        "wood": mat("wood", (0.42, 0.24, 0.12), rough=0.45, coat=0.4),
        "rubber": mat("rubber", (0.35, 0.05, 0.04), rough=0.8),
        "black": mat("black", (0.02, 0.02, 0.025), rough=0.35),
        "darkplastic": mat("darkplastic", (0.06, 0.07, 0.08), rough=0.4),
        "label": mat("label", (0.07, 0.5, 0.28), rough=0.4),
        "silver": mat("silver", (0.85, 0.86, 0.88), metal=1, rough=0.25),
        "brushed": mat("brushed", (0.75, 0.76, 0.78), metal=1, rough=0.42),
        "steel": mat("steel", (0.32, 0.34, 0.37), metal=1, rough=0.3),
        "gold": mat("gold", (0.95, 0.72, 0.32), metal=1, rough=0.22),
        "goldtext": mat("goldtext", (0.93, 0.76, 0.38), metal=1, rough=0.25),
        "white": mat("white", (0.95, 0.95, 0.95), rough=0.5),
        "red": mat("red", (0.75, 0.08, 0.07), rough=0.4, coat=1),
        "epoxy": mat("epoxy", (1, 1, 1), rough=0.02, coat=1, alpha=0.08),
    }


# ---------- products (sizes in mm) ----------
def stamp_regular(M):
    box((70, 25, 12), (0, 0, 9), M["wood"], bevel=1.6)
    box((68, 23, 3), (0, 0, 1.5), M["rubber"], bevel=0.3)
    cyl(9, 26, (0, 0, 28), M["wood"])
    bpy.ops.mesh.primitive_uv_sphere_add(radius=14, location=(0, 0, 46))
    o = bpy.context.object
    o.scale.z = 0.75
    bpy.ops.object.shade_smooth()
    give(o, M["wood"])


def stamp_selfink(M):
    box((78, 34, 8), (0, 0, 4), M["darkplastic"], bevel=2)  # base frame
    for x in (-36, 36):
        box((5, 30, 34), (x, 0, 25), M["black"], bevel=1.2)  # side rails
    box((72, 30, 16), (0, 0, 28), M["darkplastic"], bevel=2.5)  # ink unit housing
    box((40, 0.6, 8), (0, -15.4, 28), M["label"], bevel=0.2)  # side label
    box((66, 30, 14), (0, 0, 52), M["black"], bevel=5, segments=5)  # top grip


def plate(M, face, border, w=70, h=22):
    box((w, h, 1.6), (0, 0, 0.8), border, bevel=0.6)
    box((w - 3.6, h - 3.6, 0.3), (0, 0, 1.75), face, bevel=0.2)


def tag_engraved(M):
    plate(M, M["black"], M["silver"])
    text("NAME", 9, (0, 0, 1.95), M["white"])


def tag_epoxy(M):
    plate(M, M["black"], M["gold"], w=75, h=25)
    box((19, 21.4, 0.32), (-26.5, 0, 1.76), M["gold"], bevel=0.2)
    text("★", 15, (-26.5, -0.5, 1.98), M["red"])
    text("NAME", 8.5, (10, 0, 1.98), M["goldtext"])
    bpy.ops.mesh.primitive_uv_sphere_add(radius=1, location=(0, 0, 1.9), segments=48, ring_count=24)
    dome = bpy.context.object
    dome.scale = (36, 11.2, 0.8)
    bpy.ops.object.shade_smooth()
    give(dome, M["epoxy"])


def back_plate(M):
    box((70, 22, 1.6), (0, 0, 0.8), M["brushed"], bevel=0.6)


def back_pin(M):
    back_plate(M)
    box((50, 4, 1.2), (0, 2, 2.2), M["steel"], bevel=0.3)
    cyl(0.7, 46, (-3, -3, 3.6), M["steel"], rot=(0, math.pi / 2, 0), verts=16)
    box((6, 5.5, 3.6), (21, -3, 3.4), M["steel"], bevel=0.9)


def back_magnet(M):
    back_plate(M)
    for x in (-14, 14):
        box((14, 10, 2.6), (x, 0, 2.9), M["black"], bevel=0.4)
    # the separate magnet plate that goes inside the shirt
    box((46, 14, 4), (8, -24, 2), M["darkplastic"], bevel=1.2)
    for x in (-6, 22):
        box((12, 8, 1), (x, -24, 4.4), M["black"], bevel=0.3)


def back_special(M):
    back_plate(M)
    for x in (-19, 19):
        cyl(0.6, 7, (x, 0, 5), M["silver"], verts=16)
        cyl(3.2, 2.2, (x, 0, 7.6), M["black"])


PRODUCTS = {
    "stamp-regular": (stamp_regular, 55, -32),
    "stamp-selfink": (stamp_selfink, 55, -32),
    "tag-engraved": (tag_engraved, 38, -18),
    "tag-epoxy": (tag_epoxy, 38, -18),
    "tag-pin": (back_pin, 38, -18),
    "tag-magnet": (back_magnet, 42, -18),
    "tag-special": (back_special, 40, -18),
}

only = sys.argv[sys.argv.index("--") + 2 :] if "--" in sys.argv else []
for name, (make, tilt, turn) in PRODUCTS.items():
    if only and name not in only:
        continue
    reset()
    M = materials()
    floor()
    lights()
    make(M)
    shoot(name, tilt, turn)
    print("made", name)
