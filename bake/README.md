# Rebaking the light

The portfolio builder ships with a finished bake. Only maintainers who change the geometry, light positions or surface chart layout need these steps.

Use the Node dependencies in the root README, Blender 5.3 and FFmpeg with WebP support. From the repository root, substitute a fresh, empty temporary directory for `/path/to/temp` throughout.

```sh
node bake/export.mjs /path/to/temp
blender -b --factory-startup -noaudio --python-exit-code 1 --python bake/light.py -- /path/to/temp 192
ffmpeg -nostdin -f rawvideo -pixel_format rgb24 -video_size 3072x3072 -i /path/to/temp/light.rgb -frames:v 1 -compression_level 5 -quality 94 /path/to/temp/light.webp
```

The exporter runs the same metric floor plan and lightmap layout as the browser. The triangle file carries positions, atlas coordinates and diffuse colors. Cycles uses OptiX when available and otherwise falls back to the CPU. The lightmap stores direct and indirect diffuse illumination in logarithmic RGB. The browser decodes it before applying each material's color and live specular reflections.

Replace `src/textures/light.webp` with the new WebP. Run `node engine.mjs` and test the resulting room. Inspect the signs, cabinet sides, counter and tile borders. Discard the temporary files after verification.

The standard four-cabinet section shares a bake across repeated sections. The room reuses local cabinet lighting when a project changes machines. Variable artwork and props use additional live lights. This keeps the generator independent of Blender and bounds the size of the lightmap.
