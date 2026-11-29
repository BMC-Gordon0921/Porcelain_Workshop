"""Extract cobalt strokes from four photographs into a registered jar UV study."""

from pathlib import Path

import numpy as np
from PIL import Image


ROOT = Path(__file__).resolve().parents[2]
REFERENCE = ROOT / "docs/artifact-references/08-guiguzi-user-reference.png"
OUTPUT = ROOT / "qa/artifact-art/guiguzi-cobalt.png"
BOTTOM = OUTPUT.with_name("guiguzi-foot-photo.png")

# Top to bottom: rim, lower neck, separator below shoulder, separator below
# story, bottom of panels. Each sample is (image x, image y, apparent radius).
# The two cropped left frames only contribute their central field.
REGISTERED_VIEWS = [
    (0, [(162, 54, 132), (162, 90, 138), (157, 145, 164),
         (168, 343, 166), (160, 408, 119)]),
    (90, [(477, 35, 92), (477, 63, 98), (477, 103, 136),
          (477, 235, 132), (477, 273, 101)]),
    (180, [(478, 310, 93), (478, 335, 102), (480, 378, 145),
           (477, 513, 126), (476, 554, 98)]),
    (270, [(161, 478, 131), (161, 518, 140), (159, 575, 164),
           (162, 780, 158), (160, 828, 116)]),
]
HEIGHT_MARKS = [0.028, 0.126, 0.259, 0.814, 0.970]


def project(width, height):
    photos = np.asarray(Image.open(REFERENCE).convert("RGB"), dtype=np.float32)
    u = (np.arange(width) + 0.5) / width * 360
    v = (np.arange(height) + 0.5) / height
    pigment = np.zeros((height, width))
    weight = np.zeros_like(pigment)
    for yaw, marks in REGISTERED_VIEWS:
        cx, cy, radius = [np.interp(v, HEIGHT_MARKS, axis) for axis in zip(*marks)]
        angle = np.deg2rad((u - yaw + 180) % 360 - 180)
        facing = np.cos(angle)
        px = cx[:, None] + radius[:, None] * np.sin(angle)
        py = cy[:, None] - radius[:, None] * 0.15 * (1 - facing)
        px = np.clip(px, 0, photos.shape[1] - 1.001)
        py = np.clip(py, 0, photos.shape[0] - 1.001)
        ix, iy = px.astype(int), py.astype(int)
        fx, fy = (px - ix)[..., None], (py - iy)[..., None]
        top = photos[iy, ix] * (1 - fx) + photos[iy, ix + 1] * fx
        bottom = photos[iy + 1, ix] * (1 - fx) + photos[iy + 1, ix + 1] * fx
        red, green, blue = np.moveaxis(top * (1 - fy) + bottom * fy, -1, 0)
        # Favor chromatic blue over shadows, wood, flash reflections and base glaze.
        chroma = (blue - red) / np.maximum(blue, 28)
        ink = np.clip((chroma - 0.07) / 0.56, 0, 1)
        ink *= np.clip((blue - green + 13) / 24, 0, 1)
        contribution = np.clip((facing - 0.52) / 0.48, 0, 1) ** 4
        contribution = contribution * ((v >= HEIGHT_MARKS[0]) & (v <= HEIGHT_MARKS[-1]))[:, None]
        pigment += ink * contribution
        weight += contribution
    depth = np.divide(pigment, weight, out=np.zeros_like(pigment), where=weight > 0)
    porcelain = np.array([229, 233, 220])
    cobalt = np.array([15, 42, 87])
    return Image.fromarray(np.uint8(porcelain + depth[..., None] * (cobalt - porcelain)))


if __name__ == "__main__":
    OUTPUT.parent.mkdir(parents=True, exist_ok=True)
    project(2048, 768).save(OUTPUT)
    # The lower-right photograph shows the unglazed base. Rectify its
    # central field, leaving the sidewall correction to the exterior map.
    with Image.open(REFERENCE) as photo:
        source = photo.convert("RGB")
        source.transform((512, 512), Image.Transform.EXTENT,
                         (375, 591, 570, 785),
                         resample=Image.Resampling.BICUBIC).save(BOTTOM)
