"""Prepare photographic surfaces for the second set of review models."""

from pathlib import Path

import numpy as np
from PIL import Image, ImageFilter


ROOT = Path(__file__).resolve().parents[2]
REF = ROOT / "docs/artifact-references"
OUT = ROOT / "qa/artifact-art"
GLAZE = np.array([238, 233, 218])


def projected(filename, target, registrations, *, color=False, grayscale=False):
    source = np.asarray(Image.open(REF / filename).convert("RGB"), dtype=np.float32)
    u = (np.arange(1536) + .5) / 1536 * 360
    v = (np.arange(640) + .5) / 640
    accumulated = np.zeros((640, 1536, 3))
    weights = np.zeros((640, 1536))
    coverage = np.zeros_like(weights)
    for yaw, marks in registrations:
        height, *axes = zip(*marks)
        cx, cy, radius = [np.interp(v, height, axis) for axis in axes]
        angle = np.radians((u - yaw + 180) % 360 - 180)
        facing = np.cos(angle)
        x = np.rint(cx[:, None] + radius[:, None] * np.sin(angle)).astype(int)
        y = np.rint(cy[:, None] - radius[:, None] * .12 * (1-facing)).astype(int)
        pixels = source[y.clip(0,source.shape[0]-1),x.clip(0,source.shape[1]-1)]
        r,g,b = np.moveaxis(pixels, -1, 0)
        value = .26*r + .58*g + .16*b
        if color:
            vivid = (pixels.max(axis=-1)-pixels.min(axis=-1)) / np.maximum(value, 40)
            ink = np.clip((vivid-.17)/.39, 0, 1)
            ink = np.maximum(ink, np.clip((118-value)/100, 0, .89))
            paint = np.clip((pixels-np.array([0, 10, 8]))*1.25, 0, 255)
        elif grayscale:
            ink = np.clip((208-value)/130, 0, 1)
            paint = np.array([20,47,92])
        else:
            ink = np.clip((b-r+4)/np.maximum(b,40)/.36, 0, 1)
            tint = np.clip((value - 20)/145, 0, 1)
            paint = np.array([14,40,68]) + tint[...,None]*[99,118,127]
        painted = GLAZE + ink[..., None]*(paint-GLAZE)
        w = np.clip((facing-.30)/.70, 0, 1)**2
        shell = np.clip((v-height[0])/.013, 0, 1) * np.clip((height[-1]-v)/.013, 0, 1)
        w = w * shell[:, None]
        coverage = np.maximum(coverage, np.clip(w*5, 0, 1))
        weights += w
        accumulated += painted*w[..., None]
    base = np.divide(accumulated, weights[..., None], out=np.zeros_like(accumulated),
                     where=weights[..., None]>0)
    result = GLAZE + coverage[..., None]*(base-GLAZE)
    Image.fromarray(np.uint8(result)).save(OUT / target)


def main():
    projected("09-xiaohe-jiangning-copy.jpg", "xiaohe-study-cobalt.png", [
        (0, [(.033,213,38,17),(.16,214,55,51),(.25,214,78,61),
             (.39,210,111,63),(.58,212,151,55),(.78,213,195,44),(.968,212,251,28)]),
    ], grayscale=True)
    original = Image.open(REF / "10-paochai-front.jpg").convert("RGB")
    face = original.crop((20, 23, 696, 699))
    size = face.width
    xy = (np.arange(size)+.5)/size*2-1
    radius = np.hypot(xy[:,None],xy)
    pixels = np.asarray(face)
    weight = np.clip((.996-radius)/.013,0,1)
    Image.fromarray(np.uint8(GLAZE+weight[...,None]*(pixels-GLAZE))).save(
        OUT/"paochai-face.png")
    back = Image.open(REF / "10-paochai-back-detail.jpg").convert("RGB")
    pixels = np.asarray(back, dtype=np.float32)
    xy = (np.arange(back.width)+.5)/back.width*2-1
    radius = np.hypot(xy[:,None],xy)
    luminance = back.convert("L")
    diffuse = np.asarray(luminance.filter(ImageFilter.GaussianBlur(10)), dtype=np.float32)
    ink = np.clip((diffuse-np.asarray(luminance)-3)/91, 0, 1)
    ink *= np.clip((1.04-radius)/.13,0,1)
    paper = np.array([222, 219, 203])
    Image.fromarray(np.uint8(paper+ink[...,None]*(pixels-paper))).save(
        OUT/"paochai-back.png")


if __name__ == "__main__":
    OUT.mkdir(parents=True, exist_ok=True)
    main()
