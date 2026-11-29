"""Validate the GLBs and assemble the six-angle comparison sheet."""

import json
from pathlib import Path
from struct import unpack_from

import numpy as np
from PIL import Image, ImageDraw


ROOT = Path(__file__).resolve().parents[2] / "qa/artifact-art"
HEX_VASE = "guyao-qianlong-hexagonal-vase"
MODELS = [
    "qianlong-flambe-double-ear-vase", "kangxi-cloud-ear-vase", "qianlong-celadon-garlic-vase",
    "yongle-connected-vessels", "chenghua-duck-study", "hongwu-pomegranate-dish",
    HEX_VASE, "guiguzi-photo-study", "xiaohe-reproduction-study",
    "paochai-plate-study", "mingyue-qingfeng-pot-study", "mingyue-qingfeng-flower-cup",
]
REPLACEMENTS = {
    "qianlong-flambe-double-ear-vase": "replacement-flambe-glaze.png",
    "qianlong-celadon-garlic-vase": "replacement-garlic-glaze.png",
    "guyao-dark-glazed-fluted-vase": "replacement-guyao-fluted-glaze.png",
    "mingyue-qingfeng-flower-cup": "replacement-flower-cup-glaze.png",
}


def validate_glb(path):
    blob = path.read_bytes()
    assert unpack_from("<4sII", blob) == (b"glTF", 2, len(blob)), path
    size, kind = unpack_from("<II", blob, 12)
    assert kind == 0x4E4F534A, path
    model = json.loads(blob[20:20+size])
    assert all("uri" not in b for b in model["buffers"]), path
    assert all("bufferView" in i for i in model.get("images", [])), path
    assert model["meshes"], path
    if path.stem in REPLACEMENTS or path.stem == HEX_VASE:
        assert len(model["images"]) == 1, path
        decorated = [p for mesh in model["meshes"] for p in mesh["primitives"]
                     if "baseColorTexture" in model["materials"][p["material"]].get(
                         "pbrMetallicRoughness", {})]
        expected = 3 if path.stem == HEX_VASE else 1
        assert len(decorated) == expected, path
        assert all("TEXCOORD_0" in p["attributes"] for p in decorated), path
    return sum(model["accessors"][p["indices"]]["count"] // 3
               for mesh in model["meshes"] for p in mesh["primitives"])


def main():
    width, height = 228, 224
    sheet = Image.new("RGB", (6*width+32, len(MODELS)*height+60), "#e9e1d2")
    draw = ImageDraw.Draw(sheet)
    for i, title in enumerate(("Reference side", "Quarter turn", "Opposite", "Quarter turn",
                               "Above", "Below")):
        draw.text((20+i*width, 22), title, fill="#282219")
    for row, name in enumerate(MODELS):
        triangles = validate_glb(ROOT / f"{name}.glb")
        top = 50+height*row
        for angle in range(1, 7):
            with Image.open(ROOT / f"{name}-{angle}.png") as png:
                image = png.convert("RGBA")
                bounds = image.getchannel("A").getbbox()
                assert bounds, (name, angle)
                assert all(value > 1 for value in (bounds[0], bounds[1],
                           image.width-bounds[2], image.height-bounds[3])), (name, angle)
                image.thumbnail((width-4,height-22), Image.Resampling.LANCZOS)
                x = 16+(angle-1)*width+(width-image.width)//2
                sheet.paste(image,(x,top),image)
        draw.text((20,top+height-19), name, fill="#282219")
        print(name, triangles)
    sheet.save(ROOT / "review-sheet-360.webp", quality=88)
    top = 50 + height*MODELS.index(HEX_VASE)
    vase = Image.new("RGB", (sheet.width, height+55), "#e9e1d2")
    vase.paste(sheet.crop((0,0,sheet.width,50)), (0,0))
    vase.paste(sheet.crop((0,top,sheet.width,top+height)), (0,50))
    vase.save(ROOT / f"{HEX_VASE}-review.webp", quality=93)
    with Image.open(ROOT / "guyao-hex-vase-atlas.png") as texture:
        pixels = np.asarray(texture.convert("RGB"))
    assert pixels.shape == (1536,1024,3)
    assert np.array_equal(pixels[:,0],pixels[:,767])
    assert np.array_equal(pixels[64:448,800],pixels[64:448,927])
    assert np.mean(pixels[:, :768, 0] < 145) > .12
    print(f"{len(MODELS)} GLBs and {6 * len(MODELS)} review angles verified")


def review_replacements():
    width, height = 208, 216
    sheet = Image.new("RGB", (6*width+32, len(REPLACEMENTS)*height+44), "#e9e1d2")
    draw = ImageDraw.Draw(sheet)
    for i, direction in enumerate(("0 degrees", "90 degrees", "180 degrees",
                                    "270 degrees", "Above", "Below")):
        draw.text((20+i*width,16),direction,fill="#282219")
    for row,(model,texture) in enumerate(REPLACEMENTS.items()):
        validate_glb(ROOT / f"{model}.glb")
        with Image.open(ROOT/texture) as image:
            pixels = np.asarray(image.convert("RGB"),dtype=np.int16)
        assert pixels.min() > 0 and np.max(np.abs(pixels[:,0]-pixels[:,-1])) <= 6, texture
        top = 35+row*height
        for col in range(6):
            with Image.open(ROOT/f"{model}-{col+1}.png") as png:
                image = png.convert("RGBA")
                image.thumbnail((200,190),Image.Resampling.LANCZOS)
                x = 16+col*width+(width-image.width)//2
                sheet.paste(image,(x,top),image)
        label = model + " (study only)" if model == "guyao-dark-glazed-fluted-vase" else model
        draw.text((20,top+194),label,fill="#282219")
        print(f"{model}: full-width glaze, embedded map and UV seam verified")
    sheet.save(ROOT/"review-single-reference-replacements.webp",quality=90)


if __name__ == "__main__":
    main()
    review_replacements()
