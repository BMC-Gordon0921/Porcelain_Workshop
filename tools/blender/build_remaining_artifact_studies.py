"""Build review geometry for pieces 05, 07 and 09–12."""

from math import cos, sin, tau
import sys
from pathlib import Path

import bpy
from mathutils import Vector

sys.path.insert(0, str(Path(__file__).resolve().parent))
from build_artifact_art_studies import OUTPUT, ceramic, lathe, export_and_render

REF = OUTPUT.parents[1] / "docs/artifact-references"


def textured(name, source, color):
    material = ceramic(name, color, .32)
    nodes = material.node_tree.nodes
    image = nodes.new("ShaderNodeTexImage")
    image.image = bpy.data.images.load(str(source))
    material.node_tree.links.new(image.outputs["Color"],
                                 nodes.get("Principled BSDF").inputs["Base Color"])
    return material


def ellipsoid(name, location, scale, material):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=40, ring_count=24, location=location)
    obj = bpy.context.object
    obj.name = name
    obj.scale = scale
    obj.data.materials.append(material)
    for face in obj.data.polygons:
        face.use_smooth = True
    return obj


def bezier(name, path, thickness, material):
    curve = bpy.data.curves.new(name, "CURVE")
    curve.dimensions = "3D"
    curve.resolution_u = 12
    curve.bevel_depth = thickness
    curve.bevel_resolution = 4
    curve.use_fill_caps = True
    spline = curve.splines.new("BEZIER")
    spline.bezier_points.add(len(path) - 1)
    for point, (position, radius) in zip(spline.bezier_points, path):
        point.co = position
        point.radius = radius
        point.handle_left_type = point.handle_right_type = "AUTO"
    obj = bpy.data.objects.new(name, curve)
    bpy.context.collection.objects.link(obj)
    obj.data.materials.append(material)
    return obj


def rounded_box(name, location, half_size, material, bevel=.0018):
    bpy.ops.mesh.primitive_cube_add(size=2, location=location)
    obj = bpy.context.object
    obj.name = name
    obj.scale = half_size
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    obj.data.materials.append(material)
    modifier = obj.modifiers.new("Soft ceramic edges", "BEVEL")
    modifier.width = bevel
    modifier.segments = 3
    bpy.ops.object.modifier_apply(modifier=modifier.name)
    return obj


def subtract(obj, cutter):
    modifier = obj.modifiers.new("Piercing", "BOOLEAN")
    modifier.operation = "DIFFERENCE"
    modifier.object = cutter
    bpy.context.view_layer.objects.active = obj
    bpy.ops.object.modifier_apply(modifier=modifier.name)
    bpy.data.objects.remove(cutter, do_unlink=True)


def duck_neck(material):
    # The x limits follow the silhouette of the photographed restored piece.
    sections = [
        (.113, -.065, -.036, .021), (.122,-.069,-.035,.020),
        (.136,-.069,-.040,.017), (.148,-.066,-.045,.013),
        (.163,-.064,-.040,.0125), (.180,-.063,-.040,.011),
        (.196,-.065,-.041,.012), (.209,-.072,-.043,.012),
        (.222,-.078,-.046,.011), (.231,-.068,-.051,.008),
        (.235,-.061,-.059,.001),
    ]
    length = 72
    points = [
        ((left+right)/2 + (right-left)/2*cos(tau*i/length), depth*sin(tau*i/length), z)
        for z,left,right,depth in sections for i in range(length)
    ]
    faces = []
    for row in range(len(sections)-1):
        for i in range(length):
            a,b = row*length+i,row*length+(i+1)%length
            faces.append((a,b,b+length,a+length))
    faces.append(tuple(reversed(range(length))))
    cap = (len(sections)-1)*length
    faces.append(tuple(cap+i for i in range(length)))
    mesh = bpy.data.meshes.new("Shaped neck and head")
    mesh.from_pydata(points, [], faces)
    mesh.update()
    shell = bpy.data.objects.new("Shaped neck and head", mesh)
    bpy.context.collection.objects.link(shell)
    mesh.materials.append(material)
    uv = mesh.uv_layers.new(name="Projected glaze")
    for face in mesh.polygons:
        face.use_smooth = True
        for i in face.loop_indices:
            x,y,z = mesh.vertices[mesh.loops[i].vertex_index].co
            # Keep mapped samples just inside the traced photograph silhouette.
            px = 552 + 2380*(x*.98 - .001)
            uv.data[i].uv = (px/1080, (61 + z*2380)/720)


def duck():
    green = ceramic("Green plinth glaze", (.045, .25, .14), .26)
    brown = ceramic("Brown foot glaze", (.23, .115, .08), .28)
    ochre = ceramic("Ochre", (.55, .38, .12), .27)
    dark = ceramic("Dark glaze", (.029, .044, .04), .27)
    bill = ceramic("Pale yellow bill", (.78, .66, .30), .24)
    pale = ceramic("Pale feather glaze", (.71, .67, .40), .28)
    body_mat = textured("Documented left feather colors", REF / "05-duck-restoration-event.jpg",
                        (.65, .58, .29))
    frame = rounded_box("Pierced green pedestal", (0, 0, .022), (.041, .039, .018), green)
    for axis in (0, 1):
        dims = (.059, .014, .0068) if axis == 0 else (.014, .059, .0068)
        opening = ellipsoid("Pedestal opening", (0, 0, .023), dims, green)
        subtract(frame, opening)
    rounded_box("Brown pedestal foot", (0, 0, .006), (.044, .042, .006), brown)
    rounded_box("Brown top slab", (0, 0, .043), (.040, .0375, .003), brown)
    for side in (-1, 1):
        y = side * .009
        bezier("Ochre leg", [((.006, y, .080), .9), ((.006, y, .052), .85),
                             ((-.009, y, .046), .65)], .008, ochre)
        for digit in (-1, 0, 1):
            bezier("Webbed foot toe", [((-.005, y, .047), .8),
                                       ((-.020, y + digit * .004, .046), .58)],
                   .0034, ochre)
    body = ellipsoid("Rounded incense chamber", (0, 0, .120), (.068, .037, .042), body_mat)
    uv = body.data.uv_layers.active
    for loop in body.data.loops:
        vertex = body.data.vertices[loop.vertex_index].co
        loc = Vector(vertex[i]*body.scale[i] for i in range(3)) + body.location
        u = (552 + loc.x * 2380) / 1080
        v = (720 - (659 - loc.z * 2380)) / 720
        uv.data[loop.index].uv = (u, v)
    duck_neck(body_mat)
    upper = ellipsoid("Upper bill", (-.086, 0, .235), (.021, .0077, .0032), bill)
    upper.rotation_euler.y = .35
    lower = ellipsoid("Lower bill", (-.086, 0, .221), (.021, .0070, .0027), bill)
    lower.rotation_euler.y = .27
    bezier("Raised tail", [((.046, 0, .126), 1.15),
            ((.064, 0, .139), .92), ((.072, 0, .160), .42),
            ((.073, 0, .164), .035)], .014, dark)
    for side in (-1, 1):
        for i in range(4):
            bezier("Raised wing quill", [
                ((.002+i*.005, side*.034, .132), .55),
                ((.024+i*.004, side*.029, .139+i*.002), 1),
                ((.035+i*.003, side*.023, .151+i*.001), .48)], .0016, pale)
    rim = [( .067, .1135), (.0675, .1140), (.067, .1146)]
    seam = lathe("Seam between lid and bowl", rim, dark, segments=144)
    seam.scale.y = .555


def cup_profile(height, rim, foot):
    p = [(.001, .045), (.80*foot, .045), (.94*foot, .036),
         (foot, .0), (1.06*foot, .0), (1.09*foot, .055), (1.16*foot, .12),
         (.86*rim, .15), (.92*rim, .19), (.94*rim, .27), (.967*rim, .50),
         (.985*rim, .76), (rim, .97), (.989*rim, 1), (.945*rim, 1),
         (.933*rim, .965), (.91*rim, .74), (.882*rim, .49),
         (.84*rim, .28), (.72*rim, .20), (.56*rim, .16), (.001, .15)]
    return [(r, z*height) for r, z in p]


def photo_cup(name, stem, radius, foot):
    white = ceramic("Glazed porcelain", (.82, .77, .66), .28)
    source = OUTPUT / f"{stem}-cobalt.png"
    decoration = textured("Referenced exterior", source, (.83, .80, .69))
    model = lathe(name, cup_profile(1, radius, foot), white,
                  segments=144, inner=13, exterior_material=decoration)
    for polygon in model.data.polygons:
        if polygon.index // 144 < 7:
            polygon.material_index = 0


def bird_cup():
    photo_cup("Ribbon-tailed bird hand cup", "taoxichuan-bird-cup", .56, .33)


def chicken_cup():
    white = ceramic("Ivory porcelain", (.88, .82, .68), .26)
    decoration = textured("Doucai comparison photograph", OUTPUT / "chicken-cup-doucai.png",
                          (.88, .82, .68))
    # Reference prototype 005196: height 3.8 cm, mouth 8.1 cm, foot 4.0 cm.
    model = lathe("Doucai cup, reference-based reproduction study",
                  cup_profile(1, .0405/.038, .020/.038), white,
                  segments=144, inner=13, exterior_material=decoration)
    model.scale = (.038,)*3


def tea_pot():
    celadon = ceramic("Pale qingbai glaze", (.62,.72,.74), .23)
    profile = [(.001,.010),(.29,.010),(.34,.004),(.37,.008),(.38,.031),
               (.42,.057),(.49,.10),(.54,.17),(.58,.27),(.59,.37),
               (.58,.47),(.55,.56),(.51,.65),(.46,.73),(.39,.81),
               (.34,.84),(.33,.87),(.30,.87),(.29,.83),(.41,.73),
               (.52,.58),(.55,.40),(.53,.24),(.45,.13),(.33,.066),(.001,.049)]
    lathe("Pear-shaped pot", profile, celadon, segments=128)
    lid = [(.001,.825),(.24,.825),(.27,.826),(.28,.845),(.29,.856),
           (.34,.866),(.36,.88),(.33,.924),(.26,.965),(.16,.99),(.001,1)]
    lathe("Domed lid and inset skirt", lid, celadon, segments=112)
    bezier("Loop on lid", [((-.052,0,.989),.80),((0,0,1.068),1),((.052,0,.989),.8)],
           .023, celadon)
    bezier("Handle", [((.36,0,.78),.9),((.67,0,.91),1),
                       ((.78,0,.82),.95),((.67,0,.63),.82),((.54,0,.40),.8)],
           .038, celadon)
    spout = bezier("Short curved pouring spout", [((-.46,0,.40),1.17),
                  ((-.68,0,.52),.84),((-.74,0,.68),.51),((-.80,0,.75),.54)],
                   .087, celadon)
    bpy.context.view_layer.objects.active = spout
    bpy.ops.object.select_all(action="DESELECT")
    spout.select_set(True)
    bpy.ops.object.convert(target="MESH")
    cutter = ellipsoid("Spout bore", (-.790,0,.743), (.073,.026,.022), celadon)
    cutter.rotation_euler.y = .67
    subtract(spout, cutter)


def paochai():
    ivory = ceramic("Underside porcelain", (.79,.76,.67), .30)
    face = textured("Reference portrait for private review",
                    OUTPUT / "paochai-face.png", (.85,.82,.69))
    back = textured("Documented reverse of one issued example",
                    OUTPUT / "paochai-back.png", (.79,.76,.67))
    profile = [(.001,.014),(.298,.014),(.309,.005),(.310,.001),(.328,.002),
               (.331,.012),(.361,.023),(.448,.044),(.485,.066),(.499,.081),
               (.500,.089),(.495,.095),(.490,.095),(.453,.075),(.384,.050),
               (.337,.038),(.260,.033),(.001,.031)]
    model = lathe("Paochai collectible plate", profile, ivory, segments=144)
    model.data.materials.append(face)
    model.data.materials.append(back)
    uv = model.data.uv_layers.new(name="Artwork")
    start = 10 * 144
    base_cap = (len(profile)-1)*144
    for polygon in model.data.polygons:
        if polygon.index < 144 or polygon.index == base_cap:
            polygon.material_index = 2
            for i in polygon.loop_indices:
                pos = model.data.vertices[model.data.loops[i].vertex_index].co
                uv.data[i].uv = (.5-pos.x/.596,.5+pos.y/.596)
            continue
        if polygon.index < start or polygon.index == base_cap:
            continue
        polygon.material_index = 1
        for i in polygon.loop_indices:
            pos = model.data.vertices[model.data.loops[i].vertex_index].co
            uv.data[i].uv = (pos.x+.5,pos.y+.5)


def xiaohe():
    glaze = ceramic("Pale glazed ceramic", (.84,.79,.66), .30)
    front = textured("Photographed reference face", OUTPUT / "xiaohe-study-cobalt.png",
                     (.84,.79,.66))
    profile = [(.001,.017),(.129,.017),(.139,.006),(.145,0),(.151,.004),
               (.154,.025),(.151,.060),(.146,.102),(.153,.16),(.181,.24),
               (.22,.34),(.263,.45),(.297,.55),(.321,.64),(.322,.70),
               (.302,.77),(.259,.823),(.20,.86),(.13,.895),(.085,.912),
               (.067,.927),(.064,.96),(.067,.984),(.066,1),(.056,1),
               (.051,.982),(.047,.935),(.073,.904),(.18,.85),(.28,.77),
               (.30,.68),(.27,.50),(.20,.32),(.126,.12),(.001,.049)]
    lathe("Xiao He story meiping reproduction study", profile, glaze,
          segments=160, inner=24, exterior_material=front)


def main():
    flags = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    names = [x for x in flags if not x.startswith("--")]
    for name, h, factory, frame, views in (
        ("chenghua-duck-study", .243, duck, (.1215,.294), [(270,6),(90,8),(317,55),(305,-54)]),
        ("xiaohe-reproduction-study", 1, xiaohe, None, [(0,9),(90,9),(180,9),(35,-52)]),
        ("paochai-plate-study", 1, paochai, (.05,1.2), [(270,86),(270,23),(270,-66)]),
        ("mingyue-qingfeng-pot-study", 1.09, tea_pot, (.54,1.95), [(270,19),(90,19),(320,62),(300,-39)]),
    ):
        if names and name not in names:
            continue
        bpy.ops.wm.read_factory_settings(use_empty=True)
        factory()
        export_and_render(name, h, "--render" in flags, framing=frame, angles=views)


if __name__ == "__main__":
    main()
