"""Export the Ancient Kiln hexagonal replica review asset."""

from math import cos, sin, tau
from pathlib import Path
import sys

import bpy

sys.path.insert(0, str(Path(__file__).resolve().parent))
from build_artifact_art_studies import OUTPUT, ceramic, export_and_render

SLUG = "guyao-qianlong-hexagonal-vase"
ATLAS = OUTPUT / "guyao-hex-vase-atlas.png"
IVORY = (.863, .88, .823)

# Radius is measured to a corner. Image y is the central edge of each band.
BOTTLE = [
    (446, .001), (446, .177), (447, .179), (446, .204),
    (442, .217), (438, .220), (432, .220), (427, .206),
    (416, .197), (409, .192), (403, .192), (399, .202),
    (390, .221), (378, .243), (360, .270), (341, .292),
    (320, .306), (300, .312), (276, .315), (260, .313),
    (250, .313), (245, .318), (238, .311), (229, .292),
    (217, .273), (205, .249), (192, .229), (178, .210),
    (164, .196), (151, .187), (135, .183), (111, .181),
    (93, .185), (81, .190), (66, .199), (54, .211),
    (44, .218), (39, .221), (36, .219), (35, .211),
    (36, .198), (40, .191), (50, .185), (67, .175),
    (92, .164), (117, .159), (145, .162), (169, .177),
    (199, .213), (225, .263), (246, .287), (270, .289),
    (311, .279), (348, .263), (378, .216), (397, .157),
    (404, .001),
]


def material():
    model = ceramic("Photo-derived underglaze cobalt", IVORY, .33)
    image = bpy.data.images.load(str(ATLAS))
    image.pack()
    tree = model.node_tree
    texture = tree.nodes.new("ShaderNodeTexImage")
    texture.image = image
    texture.extension = "EXTEND"
    glaze = tree.nodes["Principled BSDF"]
    glaze.inputs["Specular IOR Level"].default_value = .34
    tree.links.new(texture.outputs["Color"], glaze.inputs["Base Color"])
    return model


def surface(name, vertices, quads, painted, porcelain, *, smooth):
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(vertices, [], [indices for indices, _ in quads])
    mesh.update()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    mesh.materials.append(painted)
    mesh.materials.append(porcelain)
    uv = mesh.uv_layers.new(name="Cobalt atlas")
    for polygon, (_, coords) in zip(mesh.polygons, quads):
        polygon.material_index = int(coords is None)
        polygon.use_smooth = smooth and len(polygon.vertices) == 4
        if coords is not None:
            for loop, pair in zip(polygon.loop_indices, coords):
                uv.data[loop].uv = pair
    return mesh


def body(painted, porcelain):
    panel_left, panel_right = .5/1024, 767.5/1024
    vertices, quads = [], []
    face_count = 6
    for y, radius in BOTTLE:
        for side in range(face_count):
            a = (side-.5)*tau/face_count
            vertices.append((radius*cos(a), radius*sin(a), (446-y)/411))

    def height_uv(i):
        y = BOTTLE[i][0]
        sample_y = max(0, min(1535, (y-37)*1535/409))
        return 1-(sample_y+.5)/1536

    for row in range(len(BOTTLE)-1):
        for side in range(face_count):
            a = row*face_count+side
            b = row*face_count+(side+1)%face_count
            coords = None
            if 4 <= row <= 37:
                lower, upper = height_uv(row), height_uv(row+1)
                coords = [(panel_left,lower),(panel_right,lower),
                          (panel_right,upper),(panel_left,upper)]
            quads.append(((a,b,b+face_count,a+face_count), coords))
    quads.append((tuple(reversed(range(face_count))), None))
    quads.append((tuple(range(len(vertices)-face_count, len(vertices))), None))
    mesh = surface("Six porcelain facets", vertices, quads, painted, porcelain, smooth=True)
    # Separate the six face normals at the creases while smoothing along height.
    for edge in mesh.edges:
        a, b = edge.vertices
        edge.use_edge_sharp = a//face_count != b//face_count


def ear(side, painted, porcelain):
    vertices, quads = [], []
    resolution = 40
    outer = [(.704,.032),(.709,.038),(.716,.039),(.726,.037),
             (.846,.037),(.857,.039),(.865,.035)]
    inner = [(.865,.024),(.853,.024),(.716,.024),(.704,.024)]
    profile = outer+inner
    for height, radius in profile:
        for i in range(resolution):
            a = tau*i/resolution
            vertices.append((radius*cos(a),side*.188+radius*sin(a),height))
    for row in range(len(profile)):
        next_row = (row+1)%len(profile)
        for i in range(resolution):
            j = (i+1)%resolution
            coords = None
            if row < len(outer)-1:
                v0 = 1-(64.5+383*(.865-profile[row][0])/.161)/1536
                v1 = 1-(64.5+383*(.865-profile[next_row][0])/.161)/1536
                u0, u1 = [(800.5+127*k/resolution)/1024 for k in (i,i+1)]
                coords = [(u0,v0),(u1,v0),(u1,v1),(u0,v1)]
            quads.append(((row*resolution+i,row*resolution+j,
                           next_row*resolution+j,next_row*resolution+i), coords))
    surface("Hollow painted tube ear", vertices, quads, painted, porcelain, smooth=True)


def main():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    cobalt = material()
    porcelain = ceramic("Undecorated ivory glaze", IVORY, .27)
    body(cobalt, porcelain)
    for side in (-1, 1):
        ear(side, cobalt, porcelain)
    export_and_render(SLUG, 1, "--render" in sys.argv, framing=(.50,1.23))


if __name__ == "__main__":
    main()
