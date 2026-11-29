"""Project the visible face of two museum vessels without filling the unseen back."""

from pathlib import Path

import numpy as np
from PIL import Image


ROOT = Path(__file__).resolve().parents[2]
REFERENCES = ROOT / "docs/artifact-references"
OUTPUT = ROOT / "qa/artifact-art"

# Each row is height from the top, image center x, center-front y, and radius.
SUBJECTS = [
    ("yuan-peony-meiping", "01-yuan-meiping-gallery.jpg",
     [(0, 541, 70, 91), (.116, 542, 190, 166), (.23, 541, 326, 334),
      (.36, 542, 500, 361), (.55, 539, 733, 306), (.72, 545, 938, 241),
      (.90, 540, 1168, 209), (1, 530, 1274, 215)],
     [236, 229, 212], [18, 47, 92], False),
    ("ming-dragon-vat", "03-dragon-vat-cns.jpg",
     [(0, 391, 95, 201), (.065, 391, 121, 225), (.17, 390, 184, 299),
      (.32, 387, 272, 302), (.53, 384, 392, 280), (.74, 386, 511, 258),
      (.90, 392, 614, 235), (1, 393, 665, 209)],
     [241, 226, 185], [15, 35, 63], True),
]


def make_texture(marks, photo, glaze, blue, keep_repairs):
    theta = (np.arange(2048) + .5) / 2048 * np.pi * 2
    v = (np.arange(896) + .5) / 896
    anchors, *measurements = zip(*marks)
    cx, cy, radius = [np.interp(v, anchors, measurement) for measurement in measurements]
    cosine = np.cos(theta)
    x = np.clip(np.rint(cx[:, None] + radius[:, None] * np.sin(theta)),
                0, photo.shape[1] - 1).astype(int)
    y = np.clip(np.rint(cy[:, None] - radius[:, None] * .1 * (1 - cosine)),
                0, photo.shape[0] - 1).astype(int)
    red, green, b = np.moveaxis(photo[y, x], -1, 0)
    ink = np.clip((b - red + 8) / np.maximum(b, 40) / .54, 0, 1)
    ink *= np.clip((b - green + 13) / 23, 0, 1)
    if keep_repairs:
        # The dense cobalt in this photograph approaches neutral black.
        # Recover its ink from value while excluding warm exposed repairs.
        dark_cobalt = np.clip((148 - (red * .26 + green * .60 + b * .14)) / 113, 0, 1)
        dark_cobalt *= np.clip((b - red + 30) / 25, 0, 1)
        ink = np.maximum(ink, dark_cobalt)
    visible = np.clip((cosine - .51) / .22, 0, 1)
    border = np.clip(v / .016, 0, 1) * np.clip((1 - v) / .012, 0, 1)
    area = visible * border[:, None]
    result = glaze + (ink * area)[..., None] * (blue - glaze)
    if keep_repairs:
        # Preserve conspicuous warm-toned repair traces from the source image.
        repair = np.clip((red - b - 55) / 150, 0, .42) * area
        result = result * (1 - repair[..., None]) + [204, 146, 69] * repair[..., None]
    return Image.fromarray(np.uint8(result))


if __name__ == "__main__":
    OUTPUT.mkdir(parents=True, exist_ok=True)
    for name, filename, marks, glaze, blue, repairs in SUBJECTS:
        source = np.asarray(Image.open(REFERENCES / filename).convert("RGB"), dtype=np.float32)
        make_texture(marks, source, np.array(glaze), np.array(blue), repairs).save(
            OUTPUT / f"{name}-visible-face.png"
        )
