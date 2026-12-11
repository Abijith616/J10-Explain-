"""Builds the low-poly street scene for "What if F1 cars were legal on the road?"
and renders a chunk of frames with Cycles (CPU, headless-safe).

blender -b -noaudio --python-exit-code 1 -P blender/scene.py -- \
    --timing build/timing.json --out build/frames --chunk 0 --chunks 8

Every scene happens at its own stretch of one long street (scene i at y = i*100),
each with its own camera; timeline markers switch cameras at the cuts.
"""
import argparse
import json
import math
import os
import random
import sys

import bmesh
import bpy
from mathutils import Euler, Matrix, Vector

argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
ap = argparse.ArgumentParser()
ap.add_argument("--timing", default="build/timing.json")
ap.add_argument("--out", default="build/frames")
ap.add_argument("--chunk", type=int, default=0)
ap.add_argument("--chunks", type=int, default=1)
ap.add_argument("--samples", type=int, default=24)
ap.add_argument("--scale", type=int, default=100)
ap.add_argument("--save", default="")
ap.add_argument("--no-render", action="store_true")
args = ap.parse_args(argv)

T = json.load(open(args.timing))
A = T["anim"]
FPS = T["fps"]
SC = {s["id"]: s for s in T["scenes"]}
random.seed(3)

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
COLL = scene.collection


# ------------------------------------------------------------------ helpers
def srgb(h):
    h = h.lstrip("#")
    c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple(x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c)


MATS = {}


def mat(name, hexcol, rough=0.6, metal=0.0, emit=None, strength=0.0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = (*srgb(hexcol), 1)
    b.inputs["Roughness"].default_value = rough
    b.inputs["Metallic"].default_value = metal
    if emit:
        b.inputs["Emission Color"].default_value = (*srgb(emit), 1)
        b.inputs["Emission Strength"].default_value = strength
    MATS[name] = m
    return m


mat("road", "#3a3d42", 0.9)
mat("line", "#f2f2ee", 0.7)
mat("pave", "#c9c6bf", 0.9)
mat("kerb", "#e6e3dc", 0.9)
mat("grass", "#6fbf4a", 0.95)
mat("wall1", "#e9dcc3", 0.9)
mat("wall2", "#d9cdb6", 0.9)
mat("wall3", "#ece6da", 0.9)
mat("roof", "#b4523b", 0.8)
mat("window", "#a9cfee", 0.25)
mat("door", "#6a3f2a", 0.7)
mat("trunk", "#6b4a30", 0.9)
mat("leaf", "#3f9a3a", 0.9)
mat("bump_y", "#f2c418", 0.6)
mat("bump_k", "#202020", 0.6)
mat("orange", "#e8590c", 0.35)
mat("car_hot", "#e8590c", 0.35, emit="#ff3a00", strength=0.0)
mat("carbon", "#1f2326", 0.45)
mat("offwhite", "#f3efe6", 0.4)
mat("tyre", "#141414", 0.85)
mat("rim", "#9aa1a8", 0.3, metal=0.6)
mat("stripe", "#f5c400", 0.5)
mat("stripe_cold", "#3aa0ff", 0.5, emit="#3aa0ff", strength=0.6)
mat("helmet", "#f3efe6", 0.25)
mat("visor", "#111418", 0.1)
mat("glass", "#2b3a48", 0.1)
mat("light", "#fff6d8", 0.3, emit="#fff6d8", strength=1.0)
mat("tail", "#c81e1e", 0.3)
mat("hatch_red", "#c0392b", 0.4)
mat("hatch_white", "#ecf0f1", 0.4)
mat("hatch_yel", "#f1c40f", 0.4)
mat("hatch_grn", "#2e8b57", 0.4)
mat("hatch_blu", "#2f6fb5", 0.4)
mat("skin", "#e3b48f", 0.8)
mat("shirt", "#47703a", 0.8)
mat("shirt2", "#2f5f9a", 0.8)
mat("trousers", "#c9b48a", 0.8)
mat("shoe", "#2d6a2f", 0.8)
mat("cap", "#8a6a3a", 0.8)
mat("eye", "#111111", 0.5)
mat("bag", "#f3efe6", 0.8)
mat("smoke", "#8d8f93", 1.0)
mat("spark", "#ffb02e", 0.5, emit="#ff9a1a", strength=8.0)
mat("rain", "#dfe9f5", 0.2, emit="#dfe9f5", strength=0.4)
mat("puddle", "#2a3a4a", 0.04)
mat("bubble", "#ffffff", 0.6)
mat("ink", "#111111", 0.6)


class B:
    """Accumulates low-poly primitives into a single mesh object."""

    def __init__(self):
        self.v, self.f, self.m, self.mats = [], [], [], []

    def _add(self, verts, faces, matname, M):
        if matname not in self.mats:
            self.mats.append(matname)
        mi = self.mats.index(matname)
        o = len(self.v)
        self.v += [tuple(M @ Vector(p)) for p in verts]
        self.f += [tuple(i + o for i in fc) for fc in faces]
        self.m += [mi] * len(faces)

    @staticmethod
    def _M(c, rot=(0, 0, 0), scale=(1, 1, 1)):
        R = Euler([math.radians(r) for r in rot], "XYZ").to_matrix().to_4x4()
        return Matrix.Translation(c) @ Matrix.Diagonal((*scale, 1)) @ R

    def box(self, c, size, m, rot=(0, 0, 0)):
        x, y, z = (s / 2 for s in size)
        V = [(-x, -y, -z), (x, -y, -z), (x, y, -z), (-x, y, -z),
             (-x, -y, z), (x, -y, z), (x, y, z), (-x, y, z)]
        F = [(0, 3, 2, 1), (4, 5, 6, 7), (0, 1, 5, 4), (2, 3, 7, 6), (3, 0, 4, 7), (1, 2, 6, 5)]
        R = Euler([math.radians(r) for r in rot], "XYZ").to_matrix().to_4x4()
        self._add(V, F, m, Matrix.Translation(c) @ R)

    def cyl(self, c, r, depth, m, axis="Z", n=14, scale=(1, 1, 1)):
        h = depth / 2
        V = [(r * math.cos(2 * math.pi * i / n), r * math.sin(2 * math.pi * i / n), -h) for i in range(n)]
        V += [(x, y, h) for x, y, _ in V]
        F = [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)]
        F += [tuple(range(n - 1, -1, -1)), tuple(range(n, 2 * n))]
        rot = {"Z": (0, 0, 0), "X": (0, 90, 0), "Y": (90, 0, 0)}[axis]
        self._add(V, F, m, self._M(c, rot, scale))

    def prism(self, c, w, l, h, m):
        V = [(-w / 2, -l / 2, 0), (w / 2, -l / 2, 0), (w / 2, l / 2, 0), (-w / 2, l / 2, 0),
             (0, -l / 2, h), (0, l / 2, h)]
        F = [(0, 3, 2, 1), (1, 2, 5, 4), (3, 0, 4, 5), (0, 1, 4), (2, 3, 5)]
        self._add(V, F, m, Matrix.Translation(c))

    def sphere(self, c, r, m, seg=8, rings=5, scale=(1, 1, 1)):
        V = [(0, 0, r)]
        for j in range(1, rings):
            ph = math.pi * j / rings
            for i in range(seg):
                th = 2 * math.pi * i / seg
                V.append((r * math.sin(ph) * math.cos(th), r * math.sin(ph) * math.sin(th), r * math.cos(ph)))
        V.append((0, 0, -r))
        bot = len(V) - 1
        F = []
        for i in range(seg):
            F.append((0, 1 + i, 1 + (i + 1) % seg))
        for j in range(rings - 2):
            a, b_ = 1 + j * seg, 1 + (j + 1) * seg
            for i in range(seg):
                F.append((a + i, b_ + i, b_ + (i + 1) % seg, a + (i + 1) % seg))
        last = 1 + (rings - 2) * seg
        for i in range(seg):
            F.append((last + i, bot, last + (i + 1) % seg))
        self._add(V, F, m, self._M(c, (0, 0, 0), scale))

    def make(self, name, parent=None, loc=(0, 0, 0)):
        me = bpy.data.meshes.new(name)
        me.from_pydata(self.v, [], self.f)
        for n in self.mats:
            me.materials.append(MATS[n])
        me.polygons.foreach_set("material_index", self.m)
        bm = bmesh.new()
        bm.from_mesh(me)
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        bm.to_mesh(me)
        bm.free()
        me.update()
        ob = bpy.data.objects.new(name, me)
        COLL.objects.link(ob)
        ob.parent = parent
        ob.location = loc
        return ob


def empty(name, loc=(0, 0, 0), parent=None, rot_z=0.0):
    ob = bpy.data.objects.new(name, None)
    COLL.objects.link(ob)
    ob.parent = parent
    ob.location = loc
    ob.rotation_euler = (0, 0, math.radians(rot_z))
    return ob


def key(ob, f, loc=None, rot=None, scl=None):
    if loc is not None:
        ob.location = loc
        ob.keyframe_insert("location", frame=f)
    if rot is not None:
        ob.rotation_euler = rot
        ob.keyframe_insert("rotation_euler", frame=f)
    if scl is not None:
        ob.scale = scl
        ob.keyframe_insert("scale", frame=f)


def fcurves(idblock):
    ad = idblock.animation_data
    return list(ad.action.fcurves) if ad and ad.action else []


def set_interp(idblock, kind):
    for fc in fcurves(idblock):
        for kp in fc.keyframe_points:
            kp.interpolation = kind


def cycle(idblock):
    for fc in fcurves(idblock):
        for kp in fc.keyframe_points:
            kp.interpolation = "LINEAR"
        fc.modifiers.new("CYCLES")


def frames(sc):
    """Yield (frame, t in 0..1) over a scene (inclusive of its last frame)."""
    f0, f1 = sc["f0"], sc["f1"] - 1
    for f in range(f0, f1 + 1):
        yield f, (f - f0) / max(1, f1 - f0)


def at(sc, t):
    return sc["f0"] + t * (sc["f1"] - 1 - sc["f0"])


def ease_out(t):
    return 1 - (1 - t) ** 2


def bump_h(u):
    """Height of a speed bump at distance u from its centre line."""
    return 0.3 * math.sqrt(max(0.0, 1 - (u / 0.6) ** 2))


# ------------------------------------------------------------------ props
def f1_car(name, loc, paint="orange", stripe="stripe"):
    root = empty(name, loc)
    b = B()
    P, D = paint, "carbon"
    b.box((0, -0.2, 0.12), (1.45, 4.6, 0.07), D)                       # floor
    b.box((0, 0.3, 0.42), (0.85, 3.0, 0.5), P)                         # tub
    b.box((0, 0.3, 0.675), (0.22, 3.0, 0.02), "offwhite")              # stripe
    b.box((0, 0.45, 0.675), (0.5, 0.8, 0.03), D)                       # cockpit
    b.box((0, 2.3, 0.34), (0.42, 1.6, 0.24), P, rot=(-4, 0, 0))        # nose
    for sx in (-1, 1):
        b.box((sx * 0.62, -0.1, 0.37), (0.42, 1.9, 0.42), P)           # sidepods
        b.box((sx * 0.62, 0.86, 0.39), (0.40, 0.04, 0.26), D)          # inlets
        for y in (1.65, -1.65):                                        # wishbones
            b.box((sx * 0.68, y, 0.4), (0.62, 0.05, 0.04), D)
    b.box((0, -1.1, 0.62), (0.55, 1.8, 0.45), P)                       # engine cover
    b.box((0, -0.05, 0.92), (0.32, 0.45, 0.32), D)                     # airbox
    b.box((0, -1.4, 0.95), (0.04, 1.1, 0.3), P)                        # fin
    b.box((0, -2.45, 1.05), (1.5, 0.45, 0.07), D)                      # rear wing
    b.box((0, -2.4, 1.2), (1.5, 0.3, 0.05), P, rot=(15, 0, 0))
    for sx in (-1, 1):
        b.box((sx * 0.76, -2.45, 0.85), (0.05, 0.7, 0.62), D)
        b.box((sx * 0.26, 0.55, 1.03), (0.05, 0.8, 0.05), D)           # halo
        b.box((sx * 0.26, 0.17, 0.86), (0.05, 0.05, 0.35), D)
    b.box((0, 0.95, 0.88), (0.06, 0.06, 0.32), D)
    b.box((0, 0.95, 1.03), (0.57, 0.06, 0.05), D)
    b.box((0, -2.3, 0.75), (0.08, 0.12, 0.5), D)                       # pylon
    b.box((0, -2.45, 0.2), (1.1, 0.5, 0.25), D)                        # diffuser
    b.sphere((0, 0.45, 0.84), 0.2, "helmet")
    b.box((0, 0.6, 0.86), (0.26, 0.1, 0.08), "visor")
    body = b.make(name + "_body", root)

    w = B()                                                            # front wing
    w.box((0, 0, 0), (2.0, 0.45, 0.05), D)
    w.box((0, -0.05, 0.1), (1.9, 0.28, 0.04), P, rot=(-12, 0, 0))
    for sx in (-1, 1):
        w.box((sx * 1.0, 0, 0.08), (0.04, 0.55, 0.26), D)
    wing = w.make(name + "_wing", root, (0, 3.05, 0.14))

    wheels = []
    for sx in (-1, 1):
        for y, r, wd in ((1.65, 0.34, 0.38), (-1.65, 0.36, 0.46)):
            e = empty(f"{name}_wh", (sx * 1.0, y, r), root)
            t = B()
            t.cyl((0, 0, 0), r, wd, "tyre", "X", 16)
            t.cyl((0, 0, 0), r * 0.82, wd + 0.012, stripe, "X", 16)
            t.cyl((0, 0, 0), r * 0.7, wd + 0.024, "tyre", "X", 16)
            t.cyl((0, 0, 0), r * 0.55, wd + 0.036, "rim", "X", 10)
            t.box((0, 0, 0), (wd + 0.05, r * 1.05, 0.07), D)
            t.make(f"{name}_tyre", e)
            wheels.append((e, r))
    return {"root": root, "body": body, "wing": wing, "wheels": wheels}


def hatch(name, loc, paint, rot_z=0.0):
    root = empty(name, loc, rot_z=rot_z)
    pivot = empty(name + "_pivot", (0, 0, 0), root)
    b = B()
    b.box((0, 0, 0.6), (1.75, 3.8, 0.65), paint)
    b.box((0, -0.3, 1.2), (1.6, 2.3, 0.55), "glass")
    b.box((0, -0.3, 1.5), (1.64, 2.15, 0.08), paint)
    for sx in (-1, 1):
        b.box((sx * 0.6, 1.91, 0.75), (0.36, 0.04, 0.16), "light")
        b.box((sx * 0.66, -1.91, 0.78), (0.3, 0.04, 0.18), "tail")
        b.box((sx * 0.79, 0.82, 1.2), (0.06, 0.08, 0.55), paint)       # A-pillars
    b.box((0, 1.93, 0.38), (1.78, 0.08, 0.18), "carbon")
    b.box((0, -1.93, 0.38), (1.78, 0.08, 0.18), "carbon")
    b.make(name + "_body", pivot)
    wheels = []
    for sx in (-1, 1):
        for y in (1.25, -1.25):
            e = empty(name + "_wh", (sx * 0.8, y, 0.33), root)
            t = B()
            t.cyl((0, 0, 0), 0.33, 0.26, "tyre", "X", 14)
            t.cyl((0, 0, 0), 0.19, 0.28, "rim", "X", 8)
            t.box((0, 0, 0), (0.3, 0.32, 0.06), "carbon")
            t.make(name + "_tyre", e)
            wheels.append((e, 0.33, y))
    return {"root": root, "pivot": pivot, "wheels": wheels}


def person(name, loc, rot_z, shirt="shirt", bags=False):
    root = empty(name, loc, rot_z=rot_z)
    b = B()
    for sx in (-1, 1):
        b.box((sx * 0.14, 0, 0.42), (0.22, 0.24, 0.8), "trousers")
        b.box((sx * 0.14, 0.04, 0.05), (0.24, 0.32, 0.1), "shoe")
        b.box((sx * 0.1, 0.215, 1.79), (0.06, 0.02, 0.07), "eye")
    b.box((0, 0, 1.17), (0.64, 0.34, 0.74), shirt)
    b.box((0, 0, 1.76), (0.44, 0.42, 0.44), "skin")
    b.box((0, 0, 2.02), (0.48, 0.46, 0.12), "cap")
    b.box((0, 0.26, 1.97), (0.46, 0.2, 0.04), "cap")
    b.make(name + "_body", root)
    arms = []
    for sx in (-1, 1):
        sh = empty(name + "_sh", (sx * 0.41, 0, 1.5), root)
        a = B()
        a.box((0, 0, -0.34), (0.18, 0.2, 0.7), shirt)
        a.box((0, 0, -0.74), (0.16, 0.16, 0.14), "skin")
        if bags:
            a.box((0, 0.02, -0.98), (0.34, 0.16, 0.38), "bag")
        a.make(name + "_arm", sh)
        arms.append(sh)
    return {"root": root, "arms": arms}


def drive(car, sc, ypath, xpath=None, yaw=None):
    """Keyframe a car root every frame; ypath(t) -> world y."""
    root = car["root"]
    y_start = ypath(0.0)
    for f, t in frames(sc):
        y = ypath(t)
        x = xpath(t) if xpath else root.location.x
        rz = yaw(t) if yaw else root.rotation_euler.z
        key(root, f, loc=(x, y, root.location.z), rot=(0, 0, rz))
        for wh in car["wheels"]:
            e, r = wh[0], wh[1]
            key(e, f, rot=(-(y - y_start) / r, 0, 0))


def camera(name, sc, k0, k1, lens=22):
    cd = bpy.data.cameras.new(name)
    cd.lens = lens
    cd.clip_start = 0.05
    cd.clip_end = 400
    cam = bpy.data.objects.new(name, cd)
    COLL.objects.link(cam)
    for f, (loc, tgt) in ((sc["f0"], k0), (sc["f1"] - 1, k1)):
        d = Vector(tgt) - Vector(loc)
        key(cam, f, loc=loc, rot=d.to_track_quat("-Z", "Y").to_euler())
    m = scene.timeline_markers.new(name, frame=sc["f0"])
    m.camera = cam
    return cam


# ------------------------------------------------------------------ world
env = B()
YMIN, YMAX = -90, 560
L, YC = YMAX - YMIN, (YMAX + YMIN) / 2
env.box((0, YC, -0.07), (260, L + 200, 0.1), "grass")
env.box((0, YC, -0.05), (8, L, 0.1), "road")
for sx in (-1, 1):
    env.box((sx * 5.25, YC, 0.02), (2.5, L, 0.2), "pave")
    env.box((sx * 4.05, YC, 0.03), (0.12, L, 0.2), "kerb")
    env.box((sx * 3.7, YC, 0.004), (0.12, L, 0.01), "line")
for y in range(YMIN, YMAX, 5):
    env.box((0, y, 0.004), (0.15, 2.2, 0.01), "line")
walls = ["wall1", "wall2", "wall3"]
k = 0
for sx in (-1, 1):
    for y in range(YMIN, YMAX, 9):
        hx = sx * 11
        env.box((hx, y, 2.3), (6, 7.6, 4.6), walls[k % 3])
        env.prism((hx, y, 4.6), 7.0, 8.2, 2.3, "roof")
        fx = sx * 7.97
        for wy in (-2.2, 2.2):
            for wz in (1.4, 3.4):
                env.box((fx, y + wy, wz), (0.12, 1.3, 1.0), "window")
        env.box((fx, y, 3.4), (0.12, 1.0, 1.0), "window")
        env.box((fx, y, 1.05), (0.12, 1.0, 2.1), "door")
        if k % 2 == 0 and not (sx > 0 and abs(y + 4.5 - 394) < 8):
            tx = sx * 7.1
            env.cyl((tx, y + 4.5, 0.8), 0.14, 1.6, "trunk", "Z", 6)
            env.sphere((tx, y + 4.5, 2.2), 1.0, "leaf", 7, 5, scale=(1, 1, 1.15))
        k += 1


def bump(builder, y):
    n = 8
    for i in range(n):
        x = -4 + 8 * (i + 0.5) / n
        builder.cyl((x, y, 0), 0.6, 8 / n, "bump_y" if i % 2 == 0 else "bump_k", "X", 16, scale=(1, 1, 0.5))


bump(env, 0.0)
bump(env, 100.0)
bump(env, A["bump_y"])
env.box((2.2, 303.0, 0.006), (5.0, 3.6, 0.01), "puddle")
env.make("environment")

world = bpy.data.worlds.new("sky")
scene.world = world
world.use_nodes = True
bg = world.node_tree.nodes["Background"]
SKY = (*srgb("#8cc4f2"), 1)
GREY = (*srgb("#7a8590"), 1)
bg.inputs[0].default_value = SKY
bg.inputs[1].default_value = 0.85

sun_d = bpy.data.lights.new("sun", "SUN")
sun_d.energy = 2.1
sun_d.angle = math.radians(4)
sun = bpy.data.objects.new("sun", sun_d)
COLL.objects.link(sun)
sun.rotation_euler = (math.radians(48), math.radians(8), math.radians(38))

# ------------------------------------------------------------------ scenes
hk, cl, tr, rn, ps, vd = (SC[i] for i in ("hook", "clearance", "traffic", "rain", "passenger", "verdict"))

# 1. HOOK: F1 car rolls up to a speed bump, low angle from behind the bump
c1 = f1_car("f1_hook", (1.6, -26, 0))
drive(c1, hk, lambda t: -26 + 20.4 * ease_out(min(1, t / 0.85)))
camera("cam_hook", hk, ((3.3, 1.7, 0.38), (1.6, -10, 1.0)), ((2.9, 1.3, 0.32), (1.6, -7, 0.75)), lens=20)

# 2. CLEARANCE: creeps into the bump, front wing snaps off, sparks
c2 = f1_car("f1_clear", (1.6, 88, 0))
cf = A["contact_frac"]
y_contact = 100.0 - 0.53 - 3.275


def y_clear(t):
    if t <= cf:
        return 88 + (y_contact - 88) * ease_out(t / cf) * 0.35 + (y_contact - 88) * (t / cf) * 0.65
    u = (t - cf) / (1 - cf)
    return y_contact - 0.25 * math.sin(min(1, u * 3) * math.pi) * math.exp(-u * 2)


drive(c2, cl, y_clear)
fc = at(cl, cf)
wing = c2["wing"]
key(wing, cl["f0"], loc=(0, 3.05, 0.14), rot=(0, 0, 0))
key(wing, round(fc), loc=(0, 3.05, 0.14), rot=(0, 0, 0))
key(wing, round(fc) + 5, loc=(0.15, 2.85, 0.1), rot=(math.radians(14), 0, math.radians(6)))
key(wing, round(fc) + 12, loc=(0.35, 2.55, 0.05), rot=(math.radians(4), math.radians(-6), math.radians(13)))
body = c2["body"]
key(body, round(fc), rot=(0, 0, 0))
key(body, round(fc) + 3, rot=(math.radians(-2.5), 0, 0))
key(body, round(fc) + 9, rot=(math.radians(1.0), 0, 0))
key(body, round(fc) + 14, rot=(0, 0, 0))
for i in range(12):
    s = B()
    s.box((0, 0, 0), (0.05, 0.05, 0.05), "spark")
    sp = s.make(f"spark{i}")
    p0 = Vector((1.6 + random.uniform(-0.9, 0.9), 99.45, 0.16))
    v = Vector((random.uniform(-1.5, 1.5), random.uniform(-2.5, 0.5), random.uniform(1.0, 3.0)))
    key(sp, cl["f0"], loc=p0, scl=(0, 0, 0))
    key(sp, round(fc) - 1, loc=p0, scl=(0, 0, 0))
    for j in range(0, 16):
        tt = j / FPS
        p = p0 + v * tt + Vector((0, 0, -4.9 * tt * tt))
        p.z = max(0.03, p.z)
        sc_ = 1.0 if j < 12 else 0.0
        key(sp, round(fc) + j, loc=p, scl=(sc_, sc_, sc_))
    set_interp(sp, "CONSTANT")
camera("cam_clear", cl, ((6.4, 100.9, 0.75), (1.6, 98.2, 0.35)), ((5.6, 100.4, 0.6), (1.6, 98.4, 0.3)), lens=24)

# 3. TRAFFIC: stuck in a queue, glowing hot, smoke rising
for i, (y, p) in enumerate(((185.5, "hatch_red"), (200.0, "hatch_white"), (205.6, "hatch_yel"), (211.2, "hatch_grn"))):
    hatch(f"q{i}", (1.8, y, 0), p)
for i, (y, p) in enumerate(((189.0, "hatch_blu"), (195.0, "hatch_white"), (201.5, "hatch_red"))):
    hatch(f"o{i}", (-1.8, y, 0), p, rot_z=180)
c3 = f1_car("f1_traffic", (1.8, 193.0, 0), paint="car_hot")
hot = MATS["car_hot"].node_tree.nodes["Principled BSDF"].inputs["Emission Strength"]
hot.default_value = 0.0
hot.keyframe_insert("default_value", frame=tr["f0"])
hot.default_value = 0.0
hot.keyframe_insert("default_value", frame=round(at(tr, 0.2)))
hot.default_value = 2.2
hot.keyframe_insert("default_value", frame=tr["f1"] - 1)
period = round(1.3 * FPS)
for i in range(5):
    s = B()
    s.sphere((0, 0, 0), 0.35, "smoke", 7, 5)
    pf = s.make(f"smoke{i}", c3["root"])
    start = tr["f0"] + i * period // 5
    x0 = random.uniform(-0.2, 0.2)
    key(pf, start, loc=(x0, -1.3, 0.9), scl=(0.25, 0.25, 0.25))
    key(pf, start + period, loc=(x0 + 0.3, -1.9, 3.4), scl=(1.1, 1.1, 1.1))
    cycle(pf)
camera("cam_traffic", tr, ((7.8, 185.0, 5.6), (1.8, 193.5, 0.6)), ((6.6, 187.4, 4.2), (1.8, 193.2, 0.7)), lens=22)

# 4. RAIN: dark sky, rain streaks, blue "cold" tyres, slight wobble
c4 = f1_car("f1_rain", (1.8, 296, 0), stripe="stripe_cold")
drive(c4, rn, lambda t: 296 + 6 * t, yaw=lambda t: math.radians(3.0 * math.sin(t * 9)))
rb = B()
for _ in range(700):
    rb.box((random.uniform(-4, 10), random.uniform(290, 314), random.uniform(0, 12)), (0.018, 0.018, 0.55), "rain")
r1 = rb.make("rain_a")
r2 = bpy.data.objects.new("rain_b", r1.data)
COLL.objects.link(r2)
fall = round(0.45 * FPS)
for ob, z0 in ((r1, 0.0), (r2, 12.0)):
    key(ob, rn["f0"], loc=(0, 0, z0))
    key(ob, rn["f0"] + fall, loc=(0, 0, z0 - 12))
    cycle(ob)
    for f, hide in ((1, True), (rn["f0"], False), (rn["f1"], True)):
        ob.hide_render = hide
        ob.keyframe_insert("hide_render", frame=f)
for f, col, e in ((1, SKY, 2.1), (rn["f0"], GREY, 0.6), (rn["f1"], SKY, 2.1)):
    bg.inputs[0].default_value = col
    bg.inputs[0].keyframe_insert("default_value", frame=f)
    sun_d.energy = e
    sun_d.keyframe_insert("energy", frame=f)
set_interp(world.node_tree, "CONSTANT")
set_interp(sun_d, "CONSTANT")
camera("cam_rain", rn, ((5.4, 309.5, 1.5), (1.8, 300.5, 0.5)), ((4.7, 308.2, 1.15), (1.8, 301.5, 0.5)), lens=22)

# 5. PASSENGER: mate with shopping, one seat, "?!"
c5 = f1_car("f1_pass", (2.5, 400, 0))
mate = person("mate", (5.1, 400.6, 0.12), rot_z=90, shirt="shirt2", bags=True)
bt = A["bubble_frac"]
fb = round(at(ps, bt))
for i, sh in enumerate(mate["arms"]):
    sgn = -1 if i == 0 else 1
    key(sh, ps["f0"], rot=(0, 0, 0))
    key(sh, fb, rot=(0, 0, 0))
    key(sh, fb + 6, rot=(0, math.radians(sgn * 28), 0))
    key(sh, fb + 14, rot=(0, math.radians(sgn * 22), 0))
mr = mate["root"]
key(mr, fb, loc=(5.1, 400.6, 0.12))
key(mr, fb + 4, loc=(5.1, 400.6, 0.4))
key(mr, fb + 9, loc=(5.1, 400.6, 0.12))
cam5_loc = Vector((7.2, 392.8, 2.6))
bub = empty("bubble", (5.1, 400.6, 3.05))
d = cam5_loc - bub.location
bub.rotation_euler = (0, 0, math.atan2(d.x, -d.y))
bb = B()
bb.box((0, 0, 0), (1.25, 0.08, 0.85), "bubble")
bb.box((0, 0, -0.5), (0.25, 0.08, 0.25), "bubble", rot=(0, 45, 0))
bb.make("bubble_box", bub)
cu = bpy.data.curves.new("q", "FONT")
cu.body = "?!"
cu.size = 0.75
cu.extrude = 0.02
cu.align_x = "CENTER"
cu.align_y = "CENTER"
txt = bpy.data.objects.new("q", cu)
txt.data.materials.append(MATS["ink"])
COLL.objects.link(txt)
txt.parent = bub
txt.location = (0, -0.06, 0)
txt.rotation_euler = (math.radians(90), 0, 0)
key(bub, ps["f0"], scl=(0, 0, 0))
key(bub, fb, scl=(0, 0, 0))
key(bub, fb + 5, scl=(1.2, 1.2, 1.2))
key(bub, fb + 9, scl=(1, 1, 1))
camera("cam_pass", ps, (tuple(cam5_loc), (3.4, 401.0, 1.0)), ((6.6, 394.2, 2.3), (3.6, 401.0, 1.1)), lens=22)

# 6. VERDICT: hatchback hops the bump with ease, the F1 car waits
c6 = f1_car("f1_verdict", (1.8, A["bump_y"] - 6.4, 0))
hz = c6["root"]
for f, t in frames(vd):
    key(hz, f, loc=(1.8, A["bump_y"] - 6.4, 0.004 * math.sin(f * 2.3)))
h6 = hatch("h_verdict", (-1.8, A["hatch_from"], 0), "hatch_blu")
for f, t in frames(vd):
    y = A["hatch_from"] + (A["hatch_to"] - A["hatch_from"]) * t
    hf = bump_h(y + 1.25 - A["bump_y"])
    hr = bump_h(y - 1.25 - A["bump_y"])
    key(h6["root"], f, loc=(-1.8, y, 0))
    key(h6["pivot"], f, loc=(0, 0, (hf + hr) / 2), rot=(math.atan2(hf - hr, 2.5), 0, 0))
    for e, r, wy in h6["wheels"]:
        key(e, f, loc=(e.location.x, wy, r + (hf if wy > 0 else hr)),
            rot=(-(y - A["hatch_from"]) / r, 0, 0))
camera("cam_verdict", vd, ((3.5, A["bump_y"] + 4.6, 0.42), (0.2, A["bump_y"] - 9, 1.0)),
       ((3.1, A["bump_y"] + 3.6, 0.34), (0.6, A["bump_y"] - 8, 0.8)), lens=20)

scene.camera = bpy.data.objects["cam_hook"]

# ------------------------------------------------------------------ render settings
r = scene.render
r.engine = "CYCLES"
scene.cycles.device = "CPU"
scene.cycles.samples = args.samples
scene.cycles.use_adaptive_sampling = True
scene.cycles.adaptive_threshold = 0.03
scene.cycles.use_denoising = True
try:
    scene.cycles.denoiser = "OPENIMAGEDENOISE"
except TypeError:
    pass
scene.cycles.max_bounces = 4
scene.cycles.diffuse_bounces = 2
scene.cycles.glossy_bounces = 2
scene.cycles.transmission_bounces = 2
scene.cycles.transparent_max_bounces = 4
scene.cycles.caustics_reflective = False
scene.cycles.caustics_refractive = False
scene.view_settings.view_transform = "Standard"
scene.view_settings.look = "None"
r.resolution_x, r.resolution_y = 720, 1280
r.resolution_percentage = args.scale
r.fps = FPS
r.use_persistent_data = True
r.image_settings.file_format = "PNG"
r.image_settings.color_mode = "RGB"
r.image_settings.compression = 15

total = T["total_frames"]
per = math.ceil(total / args.chunks)
s = 1 + args.chunk * per
e = min(total, s + per - 1)
scene.frame_start, scene.frame_end = s, e
os.makedirs(args.out, exist_ok=True)
r.filepath = os.path.join(os.path.abspath(args.out), "####")
print(f"[scene] total frames {total}; this chunk renders {s}..{e}")

if args.save:
    bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath(args.save))
if not args.no_render and s <= e:
    bpy.ops.render.render(animation=True)
