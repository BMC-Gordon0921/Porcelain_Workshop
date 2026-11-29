"""Stitch circumferential decorations from registered photographs and scan frames."""

from pathlib import Path
import numpy as np
from PIL import Image


ROOT = Path(__file__).resolve().parents[2]
REF = ROOT / "docs/artifact-references"
OUT = ROOT / "qa/artifact-art"
WIDTH, HEIGHT = 2048, 896
U = (np.arange(WIDTH) + .5) / WIDTH * 360
V = (np.arange(HEIGHT) + .5) / HEIGHT


def paint(rgb, glaze, mode):
    red, green, blue = np.moveaxis(rgb, -1, 0)
    light = .25*red + .57*green + .18*blue
    if mode == "doucai":
        vivid = (rgb.max(-1)-rgb.min(-1))/np.maximum(light,40)
        ink = np.maximum(np.clip((vivid-.12)/.46, 0, 1),
                         np.clip((112-light)/103, 0, .87))
        tint = np.clip(rgb*1.13 - [0,6,5], 0, 255)
    else:
        ink = np.clip((blue-red+5)/np.maximum(blue,35)/.57,0,1)
        if mode == "scan":
            chroma = (blue-red)/np.maximum(blue,35)
            ink = np.clip((chroma-.12)/.41,0,1)
        if mode == "dragon":
            dark = np.clip((148-light)/113,0,1)
            ink = np.maximum(ink, dark*np.clip((blue-red+30)/25,0,1))
        tint = np.array([12,36,76]) + np.clip((light-26)/180,0,1)[...,None]*[45,56,65]
    result = glaze + ink[...,None]*(tint-glaze)
    if mode == "dragon":
        repair = np.clip((red-blue-65)/155,0,.30)
        result = result*(1-repair[...,None]) + [213,161,92]*repair[...,None]
    return result


def view(filename, yaw, marks, span, glaze, mode):
    photo = np.asarray(Image.open(REF/filename).convert("RGB"),dtype=np.float32)
    keys, *anchors = zip(*marks)
    center, rows, radius = [np.interp(V,keys,values) for values in anchors]
    relative = (U-yaw+180)%360-180
    # Normalize perspective foreshortening independently from winding placement.
    phase = np.radians(np.clip(relative/span,-1,1)*62 if mode!="scan"
                       else np.clip(relative,-62,62))
    x = center[:,None] + radius[:,None]*np.sin(phase)
    y = rows[:,None] - radius[:,None]*.12*(1-np.cos(phase))
    x = x.clip(0,photo.shape[1]-1.01)
    y = y.clip(0,photo.shape[0]-1.01)
    ix,iy = x.astype(int),y.astype(int)
    ax,ay = (x-ix)[...,None],(y-iy)[...,None]
    p = photo[iy,ix]*(1-ax)*(1-ay) + photo[iy+1,ix]*(1-ax)*ay
    p += photo[iy,ix+1]*ax*(1-ay) + photo[iy+1,ix+1]*ax*ay
    # Slight overlap blends seams without allowing a faded bare section.
    w = np.clip((span-np.abs(relative))/16,0,1)
    if mode=="scan":
        w *= np.exp(-(relative/32)**4)
    allowed = ((V>=keys[0]) & (V<=keys[-1])).astype(float)
    if mode == "scan" and keys[-1] < .95:
        allowed *= np.clip((keys[-1]-V)/.052,0,1)
    return paint(p,glaze,mode), allowed[:,None]*w


def compose(name, views, glaze, mode="blue", bands=(), foot_pattern=None):
    glaze = np.array(glaze)
    total = np.zeros((HEIGHT, WIDTH, 3))
    weights = np.zeros((HEIGHT, WIDTH))
    for filename,yaw,marks,span in views:
        color,alpha = view(filename,yaw,marks,span,glaze,mode)
        total += color*alpha[...,None]
        weights += alpha
    final = np.divide(total,weights[...,None],out=np.broadcast_to(glaze,total.shape).astype(float).copy(),
                      where=weights[...,None]>0)
    # Continue documented bands with a registered strip from the same source
    # in rows obscured by a stand, cropping or another part of the vessel.
    for start, stop, donor_start, donor_stop in bands:
        rows = np.arange(HEIGHT)[(V>=start)&(V<=stop)]
        donor = np.rint(np.linspace(donor_start*HEIGHT,donor_stop*HEIGHT,len(rows))).astype(int)
        for row, source in zip(rows, donor):
            gaps = weights[row] <= 0
            if gaps.any():
                original = final[source]
                occupied = np.flatnonzero(weights[source]>0)
                if occupied.size:
                    begin = occupied[len(occupied)//4]
                    end = occupied[len(occupied)*3//4]
                    final[row,gaps] = original[begin+(np.where(gaps)[0]%(max(1,end-begin)))]
    if foot_pattern:
        filename, marks = foot_pattern
        sample,_ = view(filename,180,marks,60,glaze,mode)
        # Rectify a complete painted panel and re-use its visible rhythm. The
        # exact number and sequence of panels cannot be read past the crop.
        period = WIDTH/6
        local = (np.arange(WIDTH)+period*.5)%period/period
        columns = np.rint(WIDTH*(.5+(local-.5)*.178)).astype(int)
        blend = (np.clip((V-.722)/.055,0,1)*np.clip((.982-V)/.012,0,1))[:,None,None]
        final = final*(1-blend)+sample[:,columns]*blend
    Image.fromarray(np.uint8(np.clip(final,0,255))).save(OUT/name)
    section = weights[int(.39*HEIGHT):int(.70*HEIGHT)]
    print(name, f"belly photo coverage {100*np.mean(section>0):.1f}%")


def scan_marks(filename, top, height, stop=.985, lip=0):
    a = np.asarray(Image.open(REF/filename).convert("RGB"))
    columns = np.arange(300,660)
    active = a[:,columns].max(axis=2)>35
    measured = []
    keys = [.035,.071,.105,.148,.20,.255,.34,.43,.53,.63,.73,.83,.93,.98]
    keys = [k for k in keys if .036 > k or k < stop] + [stop]
    for key in keys:
        row = min(a.shape[0]-2,round(top+key*height))
        hit = columns[active[row]]
        if len(hit)<6:
            continue
        x0,x1 = hit.min(), hit.max()
        measured.append((key,(x0+x1)*.5+lip,row,(x1-x0)*.5*.98))
    return measured


def main():
    scans = [
        ("b-007",0,116,664,.595),("b-019",52,77,584,.77),
        ("b-031",118,56,565,.845),("b-043",162,41,546,.903),
        ("b-057",186,38,509,.966),("b-066",191,48,481,.978),
        ("a-012",230,61,436,.979),("a-036",273,61,433,.979),
        ("a-058",313,61,432,.979),
    ]
    views = []
    for label,yaw,top,height,stop in scans:
        filename=f"09-xiaohe-cctv-{label}.jpg"
        marks=scan_marks(filename,top,height,stop)
        views.append((filename,yaw,marks,53))
    foot = "09-xiaohe-cctv-a-036.jpg"
    compose("xiaohe-study-cobalt.png",views,[235,232,216],"scan",
            bands=[(.60,.78,.60,.78)],
            foot_pattern=(foot,scan_marks(foot,61,433,.979)))


if __name__ == "__main__":
    main()
