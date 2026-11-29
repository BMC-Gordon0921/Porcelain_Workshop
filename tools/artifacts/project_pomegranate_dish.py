"""Unproject the exhibition photograph of the candidate pomegranate dish."""

from pathlib import Path

import numpy as np
from PIL import Image


ROOT = Path(__file__).resolve().parents[2]
SOURCE = ROOT / "docs/artifact-references/06-pomegranate-dish-gallery-a.jpeg"
OUTPUT = ROOT / "qa/artifact-art/pomegranate-dish-face.png"

# Measured screen-space ellipses: center and horizontal/vertical radii.
# The varying centers account for the sloping wall above the well.
ELLIPSES = [
    (0.0, 599, 664, 0, 0),
    (0.54, 599, 663, 298, 179),
    (0.62, 600, 654, 353, 206),
    (0.84, 599, 616, 482, 274),
    (0.94, 600, 606, 542, 326),
    (1.00, 600, 606, 567, 341),
]


def main():
    photo = np.asarray(Image.open(SOURCE).convert("RGB"), dtype=np.float32)
    size = 1536
    axis = (np.arange(size) + .5) / size * 2 - 1
    x, y = np.meshgrid(axis, axis)
    radius = np.hypot(x, y)
    safe = np.maximum(radius, 1e-6)
    distances, *ellipses = zip(*ELLIPSES)
    center_x, center_y, ellipse_x, ellipse_y = [
        np.interp(radius, distances, axis_values) for axis_values in ellipses
    ]
    sample_x = np.rint(center_x + x / safe * ellipse_x).astype(int)
    sample_y = np.rint(center_y + y / safe * ellipse_y).astype(int)
    red, green, blue = np.moveaxis(photo[sample_y, sample_x], -1, 0)
    cobalt = np.clip(((blue - red) / np.maximum(blue, 32) + .026) / .43, 0, 1)
    cobalt *= np.clip((blue - green + 12) / 24, 0, 1)
    cobalt *= np.clip((1 - radius) / .012, 0, 1)
    glaze = np.array([237, 232, 214])
    ink = np.array([34, 58, 98])
    result = glaze + cobalt[..., None] * (ink - glaze)
    Image.fromarray(result.astype(np.uint8)).save(OUTPUT)


if __name__ == "__main__":
    OUTPUT.parent.mkdir(parents=True, exist_ok=True)
    main()
