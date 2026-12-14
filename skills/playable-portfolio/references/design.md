# Design each machine

Use the [example catalog](../assets/examples/catalog.json) for a finished six-project room. [collection.json](../assets/collection.json) lists every valid choice and its display name. Put original files in temporary staging beside the catalog. Never edit the project's export to fit the arcade.

## Read the work before picking hardware

1. Open the real title art and a screenshot of the main interaction. Look at the silhouette, typography, texture, signature object and foreground colors. Identify what the visitor does. For apps, look at the tool being used and the work it produces. A sampler, a type editor and a camera app deserve different desks.
2. Prefer a legible action frame for the screen, clean key art for the wrap, and an original wordmark for the lightbox. Inspect the files. A contact sheet, transparent spacer, loading spinner, cookie dialog or login screen makes a poor cover. If needed, take a clean frame of the creator's accessible project in a muted headless browser. Wait for the content to settle, interact with it if safe and crop away browser chrome. Do not export user data or third-party embeds.
3. Give **each** project a visible design decision tied to that work. Carry a repeated curve into the profile, a control used in the app onto the deck, or a motif into a sculpture. Draw a new sculpture when the existing forms miss the reference. A transparent mark can become a contour-cut sign. Aim for a distinctive silhouette even in grayscale.
4. Review a grid of the cabinets in order. If two read as twins, change the physical features that repeat. Distinguish neighboring projects, including games from the same series. Keep a shared identity where appropriate. Check logo contrast, collisions and the top edge of the framing on desktop and mobile.

## Material and image fields

Each project needs one of `path` or `url`. Image fields are optional relative paths to PNG, JPEG, WebP or AVIF files. Folder mode detects the listed names at the root of each static build. Keep alpha for lettering. Rasterize a creator's vector mark to a transparent PNG if necessary.

| Field | Use | Auto-detected stems |
| --- | --- | --- |
| `poster` | CRT still. Around 960 × 693 is ideal. Other aspect ratios fit intact. | poster, cover, screenshot, thumbnail |
| `artwork` | A separate key visual for the wrap, palette and marquee edges. Defaults to the still. | artwork, keyart |
| `logo` | Actual lettering across the marquee and side panels. Trim blank margins. | logo, wordmark |
| `marquee` | A finished illuminated sign, ideally 1024 × 238. Takes priority on the header. | marquee, banner |
| `emblem` | A backlit raised sign cut around a transparent icon. A square icon works well. | emblem |
| `clip` | Optional short local silent MP4 or WebM loop. Include a representative still as well. | clip, preview |

The browser reads a 48 × 48 sample of local art. Color clusters drive paint and accent colors. Brightness bands shape the light strip. Edge direction, image proportions, contrast and the stable project seed vary the joinery, trim and proportions. The renderer uses title and style keywords as hints. It cannot identify objects from pixels. Make the semantic decisions while preparing the catalog.

| Optional field | Values |
| --- | --- |
| `style` | Short visual and genre description, such as “vinyl DJ”, “basketball” or “photo editor”. Set controls and crown explicitly for ambiguous names. |
| `profile` | sweep, arch, steps, spines, curve, slope |
| `controls` | wheel, keys, sticks, solo, mix, piano, pads, dials, ball |
| `finish` | alloy, satin, enamel |
| `crown` | road, orbit, bloom, hoops, pitch, vinyl, sound, lens, sail, peaks, pixel, lattice, metro, gem, arc, garden, signal, circuit, reel, racket, gridiron, rink, net, gate, water, dice |
| `color` | Optional six-digit hex accent. Leave out to derive it from the logo and art. |
| `variant` | Optional stable text to rework the details while keeping the source art. |

The visible hardware is decorative. Actual inputs stay with the embedded project. A wheel adds pedals, shifter and vents. A mixer adds twin turntables and speaker stacks. A sampled color may be lifted slightly for visibility in the dark room.

## One-off sculptures

Use `sculpture` for a new object. This takes priority over `emblem` and `crown`. Author 1–48 primitives in local meters, with the origin in the center of the plinth, X to the right, Y up and Z toward the visitor. Use supports and a shared color motif. Small highlights read better than an entirely emissive object.

- `shape` is `box`, `ball` (ellipsoid), `drum` (cylinder or taper) or `ring` (torus facing the visitor).
- `at` is [x, y, z] for the center of a part. Keep centers within ±0.435, 0 to 0.345 and ±0.155 respectively. Allow room for the part itself.
- `size` is [width, height, depth], each at least 0.001 and at most [0.85, 0.37, 0.32]. For a drum use [top diameter, height, bottom diameter]. For a ring use [centerline diameter, tube diameter, 0.01].
- `color` is a six-digit hex string. Optional `surface` is `paint`, `metal`, `rubber`, `oak` or `litEdge`. Optional `tilt`, `turn`, `roll` are X, Y and Z rotations in degrees between −360 and 360.

This example makes a rising sun for a horizon-themed journal. Replace the shapes with the project's own motif. See Iris in the example catalog for a more complex piece made from interlocking rings.

```json
{
  "title": "Daybreak",
  "kind": "app",
  "url": "https://example.org/journal",
  "style": "Dawn journal and text editor",
  "profile": "curve",
  "controls": "keys",
  "sculpture": [
    {"shape":"box","at":[0,0.04,0],"size":[0.56,0.08,0.16],"color":"#1c244e","surface":"metal"},
    {"shape":"drum","at":[0,0.13,0],"size":[0.25,0.04,0.25],"tilt":90,"color":"#ff934e"},
    {"shape":"ring","at":[0,0.13,0.02],"size":[0.26,0.012,0.01],"color":"#ffeab9","surface":"litEdge"},
    {"shape":"box","at":[0,0.08,0.055],"size":[0.4,0.016,0.024],"color":"#ffca9a","surface":"litEdge"}
  ]
}
```

## Curate the room

Place `decor` alongside `projects`. Select prints by ID, use one set name (`mix`, `edo`, `tokyo`, `play`), or interleave the creator's own images by relative path. There are 20 fixed print positions plus four per group of up to four projects. Start with the two aisle banners, then the entrance, rear wall and side frames. Short lists repeat. Select at least one print. The first four objects sit on the stereos and the next twelve go in the rear cases. Use an empty memorabilia array to remove these extras.

```json
{
  "decor": {
    "posters": ["rain","travel",{"path":"prints/launch-night.jpg"},"monaco","sharaku","psx"],
    "memorabilia": ["vinyl","camera","daruma","bonsai","film","tapes","robot","pocket"]
  }
}
```

Open the bundled HTML editor to browse thumbnails. The editor saves only requested optional scans with the common room textures. The Python build also removes the editor, example games and unused optional scans. For link-only projects without authorized imagery, use a descriptive style and hardware, then disclose that the cabinet has a generated title card.
