"""Build four complete glaze studies, one visual reference per object."""

from math import cos, sin, tau, tanh
from pathlib import Path
import sys

import bpy
import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parent))
from build_artifact_art_studies import OUTPUT, ceramic, export_and_render
from build_remaining_artifact_studies import bezier, ellipsoid


def glaze(name, bottom, middle, top, roughness, *, ribbing=0, amount=0.012):
    """Bake a continuous all-angle glaze map. Colors are scene-linear RGB."""
    width, height = 384, 256
    pixels = []
    for y in range(height):
        v = y / (height - 1)
        low, high = (bottom, middle) if v < .57 else (middle, top)
        t = v/.57 if v < .57 else (v-.57)/.43
        for x in range(width):
            angle = x / width * tau
            streak = cos(angle*ribbing+.2*sin(v*11)) if ribbing else 0
            variation = amount*(.58*streak + .22*sin(angle*23+v*40)
                                + .12*cos(angle*31-v*53))
            pixels.extend([max(0,min(1,(a*(1-t)+b*t)*(1+variation)))
                           for a,b in zip(low,high)])
            pixels.append(1)
    # Float texture pixels are encoded as sRGB before PNG packing.
    for i in range(0,len(pixels),4):
        for c in range(3):
            v = pixels[i+c]
            pixels[i+c] = 12.92*v if v <= .0031308 else 1.055*v**(1/2.4)-.055
    return baked_glaze(name, width, height, pixels, middle, roughness)


def baked_glaze(name, width, height, pixels, color, roughness):
    OUTPUT.mkdir(parents=True, exist_ok=True)
    image = bpy.data.images.new(name, width=width, height=height, alpha=False)
    image.colorspace_settings.name = "sRGB"
    image.pixels.foreach_set(pixels)
    image.file_format = "PNG"
    image.filepath_raw = str(OUTPUT / f"{name}.png")
    image.save()
    image.pack()
    material = ceramic(name,color,roughness)
    nodes = material.node_tree.nodes
    tex = nodes.new("ShaderNodeTexImage")
    tex.image = image
    material.node_tree.links.new(tex.outputs["Color"],nodes.get("Principled BSDF").inputs["Base Color"])
    return material


def shaped(name, profile, material, *, lobes=0, segments=160):
    vertices = []
    for radius,z,depth,lift in profile:
        for i in range(segments):
            a = tau*i/segments
            flute = cos(lobes*a) if lobes else 0
            # Rounded convex lobes separated by narrower recessed grooves.
            wave = tanh(flute*1.25)/tanh(1.25)
            r = radius + depth*wave
            vertices.append((r*cos(a),r*sin(a),z+lift*wave))
    faces = []
    for row in range(len(profile)-1):
        for i in range(segments):
            a,b = row*segments+i,row*segments+(i+1)%segments
            faces.append((a,b,b+segments,a+segments))
    faces.append(tuple(reversed(range(segments))))
    end = (len(profile)-1)*segments
    faces.append(tuple(end+i for i in range(segments)))
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(vertices,[],faces)
    mesh.update()
    obj = bpy.data.objects.new(name,mesh)
    bpy.context.collection.objects.link(obj)
    mesh.materials.append(material)
    uv = mesh.uv_layers.new(name="Continuous glaze")
    for polygon in mesh.polygons:
        polygon.use_smooth = len(polygon.vertices)==4
        if len(polygon.vertices)!=4:
            for loop in polygon.loop_indices:
                height = profile[0][1] if polygon.index == len(faces)-2 else profile[-1][1]
                uv.data[loop].uv = (.5,height)
            continue
        row,i = divmod(polygon.index,segments)
        u0,u1 = i/segments,(i+1)/segments
        v0,v1 = profile[row][1],profile[row+1][1]
        for loop,p in zip(polygon.loop_indices,[(u0,v0),(u1,v0),(u1,v1),(u0,v1)]):
            uv.data[loop].uv = p
    return obj


def flambe_glaze():
    """Paint periodic glaze flows from the single archived front photograph."""
    width, height = 2048, 1536
    u = np.linspace(0, 1, width, dtype=np.float32)[None, :]
    angle = u * tau
    v = np.linspace(0, 1, height, dtype=np.float32)[:, None]
    reds = [(.074,.007,.020),(.096,.009,.025),(.128,.011,.030),
            (.220,.021,.047),(.469,.045,.070),(.519,.045,.070),
            (.298,.030,.061),(.143,.012,.038),(.085,.008,.025),(.127,.030,.051)]
    heights = [0,.075,.18,.33,.434,.49,.61,.74,.88,.969]
    red = np.stack([np.interp(v,heights,values) for values in zip(*reds)], axis=-1)
    warp = .066*np.sin(9*v+angle*3)+.025*np.cos(v*23-angle*5)
    rng = np.random.default_rng(831)

    def glaze_noise(columns, rows, bend):
        seed = rng.uniform(-1,1,(rows+1,columns)).astype(np.float32)
        x, y = (u + bend*warp/tau)*columns, v*rows
        left, below = np.floor(x).astype(np.int32), np.minimum(y.astype(np.int32),rows-1)
        s, t = x-left, y-below
        s, t = s*s*(3-2*s), t*t*(3-2*t)
        a = seed[below,left%columns]*(1-s) + seed[below,(left+1)%columns]*s
        b = seed[below+1,left%columns]*(1-s) + seed[below+1,(left+1)%columns]*s
        return a*(1-t) + b*t

    streaks = .61*glaze_noise(159,9,1) + .39*glaze_noise(403,24,.83)
    mottling = .21*glaze_noise(17,9,1) + .12*glaze_noise(38,30,.63)
    rgb = red*(1 + streaks[...,None]*.14 + mottling[...,None])
    for center, spread, high, low, strength in (
            (-.94,.24,.93,.31,.94), (1.02,.27,.91,.37,.80),
            (2.43,.35,.94,.22,.65), (-2.60,.29,.76,.20,.67),
            (.44,.076,.74,.28,.32)):
        flow_angle = center + .19*np.sin(v*6.6+center) + warp
        arc = np.arctan2(np.sin(angle-flow_angle),np.cos(angle-flow_angle))
        plume = np.exp(-.5*(arc/(spread*(.85+.29*np.sin(5*v))))**2)
        ends = np.clip((v-low)/.15,0,1)*np.clip((high-v)/.13,0,1)
        mix = (plume*ends*strength*(.89+.26*streaks))[...,None]
        blue = np.array([.055,.124,.262])*(.88+.36*streaks[...,None])
        rgb = rgb*(1-mix) + blue*mix
    belly = np.exp(-((v-.34)/.082)**2)*(.49+.11*np.cos(angle*4+.1))
    rgb *= 1-belly[...,None]
    lip_edge = .977 + .0012*np.sin(angle*7) + .0011*np.sin(angle*19)
    rim = np.clip((v-lip_edge)/.012,0,1)[...,None]
    rgb = rgb*(1-rim) + np.array([.68,.59,.31])*rim
    specks = np.maximum(0, rng.random((height,width),dtype=np.float32)-.984)*62.5
    rgb += (specks * (.005+.032*np.exp(-((v-.48)/.21)**2)))[...,None]
    rgb = np.clip(rgb,.001,1)
    pixels = np.ones((height,width,4),dtype=np.float32)
    pixels[:,:,:3] = np.where(rgb <= .0031308,12.92*rgb,1.055*rgb**(1/2.4)-.055)
    pixels[:,-1] = pixels[:,0]
    return baked_glaze("replacement-flambe-glaze",width,height,pixels.ravel(),
                       (.22,.021,.047),.235)


def flambe_vase():
    profile = [(.001,.025),(.107,.025),(.118,.019),(.124,.005),(.135,.004),
               (.140,.010),(.137,.027),(.130,.053),(.124,.078),(.130,.089),
               (.151,.102),(.180,.126),(.204,.155),(.224,.189),(.243,.233),
               (.258,.279),(.268,.322),(.273,.371),(.276,.403),(.276,.423),
               (.271,.434),(.256,.450),(.228,.474),(.201,.502),(.175,.532),
               (.150,.563),(.129,.596),(.113,.627),(.103,.660),(.096,.701),
               (.091,.746),(.087,.791),(.087,.847),(.088,.897),(.092,.945),
               (.097,.966),(.110,.975),(.114,.984),(.113,.994),(.106,1),
               (.097,1),(.089,.992),(.087,.969),(.079,.932),(.075,.871),
               (.076,.802),(.079,.736),(.087,.685),(.099,.634),(.119,.593),
               (.145,.551),(.172,.519),(.219,.468),(.253,.430),(.253,.392),
               (.247,.332),(.229,.268),(.200,.211),(.158,.164),(.100,.129),
               (.001,.121)]
    shaped("Plate mouth and angular shoulder",[(r,z,0,0) for r,z in profile],
           flambe_glaze(),segments=192)
    olive = ceramic("Pale olive glaze on relief ears",(.305,.310,.152),.24)
    ear = [(.087,.865,1.04),(.119,.869,1.19),(.149,.842,1.12),(.158,.805,.96),
           (.152,.768,.88),(.136,.733,.74),(.132,.697,.72),(.141,.656,.69),
           (.156,.624,.83),(.145,.603,.89),(.130,.612,.76)]
    for side in (-1,1):
        handle = bezier("Pierced S-curve ear",
                        [((0,side*y,z),r) for y,z,r in ear],.017,olive)
        handle.scale.x = .87
        for x in (-.013,.013):
            ellipsoid("Scrolled upper attachment",(x,side*.118,.855),
                      (.009,.017,.015),olive)


def garlic():
    green = glaze("replacement-garlic-glaze",(.192,.232,.115),(.35,.40,.21),
                  (.45,.49,.28),.23,ribbing=12,amount=.15)
    scroll = ceramic("Celadon relief glaze",(.35,.40,.21),.24)
    profile = [(.001,.014,0,0),(.146,.014,0,0),(.161,.004,0,0),
            (.176,.004,0,0),(.196,.027,0,0),(.206,.057,.002,0),
            (.208,.083,.008,0),(.246,.119,.015,0),(.285,.182,.019,0),
            (.296,.251,.019,0),(.284,.317,.018,0),(.254,.372,.017,0),
            (.216,.423,.013,0),(.178,.476,.010,0),(.146,.532,.008,0),
            (.130,.597,.004,0),(.127,.655,.003,0),(.129,.703,.005,0),
            (.144,.747,.008,0),(.161,.807,.010,0),(.171,.855,.011,0),
            (.164,.910,.010,0),(.150,.952,.008,0),(.140,.987,.003,0),
            (.134,1,.002,0),(.121,1,0,0),(.116,.985,0,0),
            (.126,.923,.003,0),(.143,.853,.007,0),(.131,.788,.006,0),
            (.108,.70,.002,0),(.107,.60,.001,0),(.128,.526,.002,0),
            (.194,.424,.006,0),(.253,.318,.010,0),(.271,.251,.010,0),
            (.249,.170,.008,0),(.181,.104,.006,0),(.001,.065,0,0)]
    shaped("Fluted garlic-mouth body",profile,green,lobes=12)
    for sign in (-1,1):
        outline = [( .128,.714),( .183,.747),(.216,.711),(.218,.677),(.192,.652),
                   (.237,.626),(.231,.593),(.195,.579),(.171,.553),(.203,.534),
                   (.197,.503),(.171,.491),(.157,.514),(.158,.550)]
        bezier("Paired scroll ear", [((sign*x,0,z),1) for x,z in outline],.021,scroll)
        for x,z,s in ((.209,.690,.017),(.231,.632,.016),(.205,.577,.015)):
            ellipsoid("Handle relief boss",(sign*x,.013,z),(s,.010,s*.76),scroll)


def guyao():
    blue = glaze("replacement-guyao-fluted-glaze",(.025,.029,.025),(.032,.058,.074),
                 (.066,.113,.155),.24,ribbing=22,amount=.30)
    profile = [(.001,.014,0,0),(.148,.014,0,0),(.158,.004,0,0),(.171,.002,0,0),
            (.182,.018,.001,0),(.185,.051,.003,0),(.192,.12,.006,0),
            (.202,.216,.009,0),(.211,.329,.010,0),(.221,.459,.010,0),
            (.233,.589,.010,0),(.238,.690,.010,0),(.233,.766,.007,0),
            (.214,.823,.004,0),(.172,.873,.001,0),(.123,.914,0,0),
            (.104,.943,0,0),(.105,.968,0,0),(.116,.980,0,0),
            (.120,.993,0,0),(.115,1,0,0),(.103,1,0,0),(.094,.987,0,0),
            (.092,.945,0,0),(.143,.881,0,0),(.194,.812,0,0),(.211,.705,.001,0),
            (.202,.575,.001,0),(.185,.375,.001,0),(.165,.14,0,0),
            (.14,.061,0,0),(.001,.045,0,0)]
    shaped("Vertically ribbed dark blue vase",profile,blue,lobes=22)


def flower_cup():
    ivory = glaze("replacement-flower-cup-glaze",(.57,.565,.49),(.78,.79,.74),
                  (.86,.87,.83),.25,ribbing=6,amount=.056)
    profile = [(.001,.032,0,0),(.303,.032,0,0),(.320,.008,0,0),
             (.363,.004,0,0),(.391,.027,0,0),(.388,.062,0,0),
             (.361,.107,0,0),(.339,.175,0,0),(.350,.220,0,0),
             (.445,.254,.016,.006),(.533,.346,.030,.01),
             (.596,.463,.041,.016),(.650,.61,.049,.022),
             (.691,.778,.052,.030),(.745,.935,.043,.050),
             (.761,.965,.042,.050),(.746,.977,.041,.050),
             (.716,.967,.041,.050),(.704,.937,.042,.050),
             (.661,.78,.043,.032),(.608,.616,.040,.024),
             (.557,.474,.033,.016),(.484,.367,.026,.008),
             (.401,.297,.019,.004),(.289,.270,.009,0),(.001,.265,0,0)]
    shaped("Flower-mouthed tasting cup",profile,ivory,lobes=6)


def main():
    flags = sys.argv[sys.argv.index("--")+1:] if "--" in sys.argv else []
    wanted = {flag for flag in flags if not flag.startswith("--")}
    for slug,factory,framing in [
        ("qianlong-flambe-double-ear-vase",flambe_vase,(.50,1.23)),
        ("qianlong-celadon-garlic-vase",garlic,(.50,1.25)),
        ("guyao-dark-glazed-fluted-vase",guyao,(.50,1.25)),
        ("mingyue-qingfeng-flower-cup",flower_cup,(.49,1.86)),
    ]:
        if wanted and slug not in wanted:
            continue
        bpy.ops.wm.read_factory_settings(use_empty=True)
        factory()
        export_and_render(slug,1, "--render" in flags, framing=framing)


if __name__ == "__main__":
    main()
