"""Export a normalized silhouette study of the jar in the supplied photos.

Run with Blender in background mode. The one-unit height is provisional.
"""

from math import cos, sin, tau
from pathlib import Path

import bpy


# Radius and height relative to the visible body height, from foot to rim.
# Foreshortening in the supplied images makes these traced ratios provisional.
PROFILE = (
    (0.001, 0.018), (0.216, 0.018), (0.236, 0.014),
    (0.245, 0.000), (0.262, 0.000), (0.272, 0.010),
    (0.275, 0.032), (0.289, 0.060), (0.321, 0.117),
    (0.362, 0.193), (0.401, 0.278), (0.435, 0.367),
    (0.459, 0.461), (0.468, 0.551), (0.461, 0.628),
    (0.442, 0.701), (0.409, 0.763), (0.363, 0.817),
    (0.312, 0.854), (0.284, 0.872), (0.280, 0.897),
    (0.282, 0.945), (0.287, 0.977), (0.293, 0.988),
    (0.290, 0.998), (0.278, 1.000), (0.266, 0.994),
    (0.263, 0.979), (0.260, 0.904), (0.268, 0.865),
    (0.313, 0.835), (0.385, 0.773), (0.426, 0.702),
    (0.443, 0.628), (0.451, 0.551), (0.441, 0.461),
    (0.400, 0.328), (0.354, 0.219), (0.297, 0.114),
    (0.260, 0.053), (0.223, 0.043), (0.001, 0.043),
)
SEGMENTS = 160


def build_mesh():
    vertices = [
        (radius * cos(tau * i / SEGMENTS), radius * sin(tau * i / SEGMENTS), height)
        for radius, height in PROFILE
        for i in range(SEGMENTS)
    ]
    faces = []
    for row in range(len(PROFILE) - 1):
        for i in range(SEGMENTS):
            current = row * SEGMENTS + i
            adjacent = row * SEGMENTS + (i + 1) % SEGMENTS
            faces.append((current, adjacent, adjacent + SEGMENTS, current + SEGMENTS))
    faces.append(tuple(reversed(range(SEGMENTS))))
    ceiling = (len(PROFILE) - 1) * SEGMENTS
    faces.append(tuple(range(ceiling, ceiling + SEGMENTS)))
    mesh = bpy.data.meshes.new("Guiguzi jar profile study")
    mesh.from_pydata(vertices, [], faces)
    mesh.update()
    for polygon in mesh.polygons:
        polygon.use_smooth = len(polygon.vertices) == 4
    return mesh


def main():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    jar = bpy.data.objects.new("Guiguzi jar silhouette study", build_mesh())
    bpy.context.collection.objects.link(jar)
    bpy.context.view_layer.objects.active = jar
    jar.select_set(True)
    material = bpy.data.materials.new("Neutral ceramic")
    material.diffuse_color = (0.72, 0.70, 0.64, 1)
    jar.data.materials.append(material)
    output = Path(__file__).resolve().parents[2] / "qa" / "guiguzi-silhouette-study.glb"
    bpy.ops.export_scene.gltf(filepath=str(output), export_format="GLB")


if __name__ == "__main__":
    main()
