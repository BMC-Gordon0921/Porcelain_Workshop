"""Rectify the decorated panel and ear from the user-supplied photograph."""

from pathlib import Path

import numpy as np
from PIL import Image, ImageFilter

ROOT = Path(__file__).resolve().parents[2]
REFERENCE = ROOT / "docs/artifact-references/07-guyao-hex-vase-user-reference.png"
OUTPUT = ROOT / "qa/artifact-art/guyao-hex-vase-atlas.png"
PANEL_WIDTH = 768
ATLAS_WIDTH, ATLAS_HEIGHT = 1024, 1536

# Each row follows an observed break in the central hexagonal facet.
# (center y, left x, left y, right x, right y)
FACET = [
    (37, 337, 37, 452, 36),
    (49, 340, 48, 450, 47),
    (68, 345, 65, 446, 64),
    (99, 347, 97, 443, 96),
    (138, 347, 138, 447, 136),
    (165, 342, 163, 452, 162),
    (194, 331, 192, 465, 191),
    (228, 311, 221, 485, 220),
    (247, 307, 239, 490, 238),
    (264, 307, 256, 491, 255),
    (294, 311, 289, 490, 288),
    (344, 321, 342, 481, 341),
    (372, 333, 372, 469, 370),
    (403, 347, 401, 455, 401),
    (410, 342, 408, 462, 408),
    (428, 337, 424, 467, 423),
    (441, 334, 436, 470, 436),
    (446, 337, 442, 467, 442),
]


def sample(photo, x, y):
    x0, y0 = x.astype(int), y.astype(int)
    tx, ty = (x-x0)[..., None], (y-y0)[..., None]
    upper = photo[y0, x0]*(1-tx) + photo[y0, x0+1]*tx
    lower = photo[y0+1, x0]*(1-tx) + photo[y0+1, x0+1]*tx
    return upper*(1-ty) + lower*ty


def pigment(rgb):
    # Blue chroma retains the brushwork and downweights photographic shading.
    red, green, blue = np.moveaxis(rgb, -1, 0)
    chroma = blue - .76*red - .24*green
    density = np.clip((chroma-4)/36, 0, 1)
    density *= .53 + .47*np.clip((232-green)/146, 0, 1)
    porcelain = np.array([239, 241, 234], dtype=float)
    cobalt = np.array([16, 32, 77], dtype=float)
    return porcelain + density[..., None]*(cobalt-porcelain)


def sharpen(rgb):
    pixels = Image.fromarray(np.rint(rgb).astype(np.uint8))
    return np.array(pixels.filter(ImageFilter.UnsharpMask(
        radius=2.2, percent=120, threshold=2)), dtype=float)


def close_edges(rgb, width=16):
    midpoint = (rgb[:, :1] + rgb[:, -1:])/2
    blend = np.linspace(1, 0, width)[None, :, None]**2
    rgb[:, :width] += (midpoint-rgb[:, :width])*blend
    rgb[:, -width:] += (midpoint-rgb[:, -width:])*blend[:, ::-1]


def main():
    photo = np.asarray(Image.open(REFERENCE).convert("RGB"), dtype=float)
    levels, left, yl, right, yr = np.asarray(FACET).T
    y = np.linspace(levels[0], levels[-1], ATLAS_HEIGHT)[:, None]
    x = np.linspace(0, 1, PANEL_WIDTH)[None, :]
    px = np.interp(y, levels, left)*(1-x) + np.interp(y, levels, right)*x
    py = np.interp(y, levels, yl)*(1-x) + np.interp(y, levels, yr)*x
    panel = sharpen(pigment(sample(photo, px, py)))
    close_edges(panel)

    # Rectify the outward face of the right tubular ear. Its far half repeats
    # the observed scroll decoration from the same photograph.
    angle = np.linspace(-np.pi, np.pi, 128)[None, :]
    ey = np.linspace(91, 153, 384)[:, None]
    ex = 481 + 9.8*np.sin(angle)
    ex = np.broadcast_to(ex, (384, 128))
    ey = np.broadcast_to(ey, ex.shape)
    ear = sharpen(pigment(sample(photo, ex, ey)))
    close_edges(ear, 7)

    atlas = np.full((ATLAS_HEIGHT, ATLAS_WIDTH, 3), (239, 241, 234), dtype=np.uint8)
    atlas[:, :PANEL_WIDTH] = np.rint(panel).astype(np.uint8)
    atlas[:, PANEL_WIDTH:PANEL_WIDTH+8] = atlas[:, PANEL_WIDTH-1:PANEL_WIDTH]
    atlas[64:448, 800:928] = np.rint(ear).astype(np.uint8)
    atlas[64:448, 797:800] = atlas[64:448, 800:801]
    atlas[64:448, 928:931] = atlas[64:448, 927:928]
    atlas[61:64, 797:931] = atlas[64:65, 797:931]
    atlas[448:451, 797:931] = atlas[447:448, 797:931]
    OUTPUT.parent.mkdir(parents=True, exist_ok=True)
    Image.fromarray(atlas).save(OUTPUT)


if __name__ == "__main__":
    main()
