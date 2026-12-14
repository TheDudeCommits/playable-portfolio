# Playable Portfolio

Build a walkable arcade for your games, apps and websites. Each cabinet takes its colors, trim and proportions from its project's own art. Shape the controls around what people actually do in the game or app. The room works offline and can be hosted as a static site.

**[Download the playable demo](https://github.com/TheDudeCommits/playable-portfolio/releases/latest/download/playable-portfolio-demo.html)** and open the HTML file in a browser to explore Night Shift. Explore six machines, each with its own playable game or interactive app.

![Front cabinets and a neon Night Shift sign in the example room](docs/night-shift.jpg)

[Inspect the racing cabinet](docs/cabinet.jpg) · [View the phone layout](docs/mobile.jpg) · [See a 15-project room](docs/collection.jpg)

The demo and your generated room use the same renderer, with warm and cool fluorescent lighting baked in Blender Cycles. Reflections move across the worn tile floor as you walk past the machines. The display cases, capsule toys, paper lanterns and [archival Japanese prints](src/prints/SOURCES.md) are built in. The browser needs WebGL 2 for the 3D room. The directory remains usable without it.

## Start with links

**[Download the offline builder](https://github.com/TheDudeCommits/playable-portfolio/releases/latest/download/playable-portfolio.html)** and open it in a browser. Name the room, add your project URLs and choose a cover or screenshot. Open **Customize this machine** to add a real logo, a full marquee, side art or a raised cutout. Select wall prints and memorabilia, then **Preview room** or **Save arcade**. Open the resulting `arcade.html` or upload it as `index.html`. The editor and renderer are built into the file. There are no accounts, API keys or CDN requests. Linked projects open in new tabs and need their usual network connection.

## Build with an agent

Install the [skill](skills/playable-portfolio/SKILL.md) in a client that supports Agent Skills. With the Skills CLI, run

```sh
npx skills add TheDudeCommits/playable-portfolio --skill playable-portfolio
```

For a manual install, [download the skill ZIP](https://github.com/TheDudeCommits/playable-portfolio/releases/latest/download/playable-portfolio.zip) and extract the `playable-portfolio` folder into your client's skills directory. Start a new session if needed. Then give the agent a folder or project links.

> Use $playable-portfolio to make a room called Night Shift from my games in ./web-builds and the tools in ./apps. Feature my racing game first. Preview the arcade on desktop and mobile.

The skill inspects the project's artwork and controls, prepares the catalog and checks the output. It can capture a clean screen from a trusted project when no cover exists. Each cabinet can have its own sculpture built from simple shapes. No 3D editor is needed.

## Design a collection

- **Use your own art.** An image sample drives the paint, proportions, edge lighting and marquee contrast. A transparent icon can become a raised sign traced around its silhouette. The offline builder never fetches artwork from links. A link without images gets a generated title card.
- **Build the hardware.** Choose from nine control decks, six side profiles, three finishes and 26 modeled ornaments. Mix them per project or design something new. The [design guide](skills/playable-portfolio/references/design.md) explains the fields, including how to create a one-off sculpture like the spirograph on Iris.
- **Curate the room.** Choose among 36 prints, from woodblocks to vintage arcade ads, or hang your own images. Arrange 16 modeled collectibles on stereo stacks and in display cases. The first two prints hang over the aisle. The first four objects sit at the entrance.

[Compare the six machines](docs/cabinets.jpg) · [See the 26 ornaments](docs/crowns.jpg) · [Browse the editor's print and memorabilia picker](docs/workshop.jpg) · [See the complete example catalog](skills/playable-portfolio/assets/examples/catalog.json)

## Try a local build

From the repository root with Python 3.9 or newer, run

```sh
python skills/playable-portfolio/scripts/build.py --demo --serve
```

Open the printed loopback address. Dodge the cones in **Redline**, draw a print in **Iris**, launch a comet in **Moonshot** or sink a basket in **Sky Hook**. Design a record label in **Side B** and feed the fish in **Koi**. Stop the preview with Ctrl+C. Switch to your own builds with

```sh
python skills/playable-portfolio/scripts/build.py ./web-builds --title "My Arcade" --out ./my-arcade --serve
```

Each build uses a fresh output directory. For hosting, upload the contents of that directory. The generator uses the Python standard library. On systems where Python is named `python3`, use that command.

| Input | Cabinet behavior |
| --- | --- |
| A trusted folder with `index.html` and web assets | Opens inside the room. Relative paths are preserved. |
| A folder of exported projects | Creates one cabinet per detected build. Also recognizes `dist`, `build` and `out` inside each project. |
| A single self-contained HTML file | Copies just the file and opens it in the room. |
| A public HTTP(S) URL | Opens a new tab. Good for sites with sign-in or their own backend. |

### Add covers, logos and custom hardware

Put `poster.webp` and optionally `clip.mp4` in each build directory. A 4∶3 cover and a short, silent H.264 loop work well. For a different wrap, add `artwork.webp`. Use `logo.png` for your original wordmark or `marquee.webp` for a finished lightbox. For precise control, give the builder a `portfolio.json` instead of a folder.

```json
{
  "title": "The Workshop",
  "decor": {"posters": "play", "memorabilia": ["robot", "bonsai", "tapes", "camera", "vinyl"]},
  "projects": [
    {
      "title": "Night Drive",
      "path": "racer",
      "controls": "wheel",
      "crown": "road",
      "profile": "slope",
      "finish": "alloy",
      "poster": "racer/poster.webp",
      "clip": "racer/clip.mp4",
      "color": "#ff674e"
    },
    {
      "title": "Palette",
      "kind": "app",
      "url": "https://example.org/palette",
      "style": "color palette editor",
      "controls": "ball",
      "crown": "bloom",
      "color": "#4bead6"
    }
  ]
}
```

Paths are relative to the catalog. Use a six-digit hex color. `kind` defaults to `game`. The first title is on the left as you enter. Each set of four adds a section to the aisle. The generator combines image measurements with the title, optional style hints and explicit selections. The old `cabinet` field is still supported. [View all choices](skills/playable-portfolio/assets/collection.json).

```sh
python skills/playable-portfolio/scripts/build.py ./portfolio.json --out ./showcase
```

Use only trusted static exports and assets you can share. Local apps run on the room's origin. Package production web assets with relative URLs. Keep private files, tokens, source trees and server code out of the input. Review your output before publishing. The generator skips common private filenames and links, but it cannot tell if an ordinary file contains sensitive information. Use hosted links for server-side apps, protected builds or projects that need special headers.

## Explore

| Action | Controls |
| --- | --- |
| Move and look around | W A S D and drag |
| Return to the entrance | Home |
| Change cabinets | Left and right arrows, on-screen arrows or swipe |
| Open | Tap the screen or press Enter |
| Browse every project | Directory or G |
| Leave an embedded project | Arcade, Escape or browser Back |

A links-only room with the default print selection is about 5.4 MB. The editor, optional print library and sample games are stripped from personal rooms. For Python builds, serve the output over HTTP so the browser can read the artwork for WebGL. Static views stop redrawing when the camera settles. Local projects load on launch and release their iframe when you exit. Only the selected cabinet can play a muted preview. Reduced motion and data saver skip previews.

## Development

The offline builder includes the renderer and the editor. Source lives in [src](src). To change the room, edit those files and regenerate the embedded version. Only maintainers rebuilding the renderer need Node.js and these packages.

```sh
npm install --no-save --no-package-lock esbuild@0.28.2 three@0.186.0
node engine.mjs
python -B -m unittest discover -s tests
```

The optional browser test needs Playwright and a WebGL 2 capable Chromium browser. Set `CHROME_PATH` to an installed Chromium executable if needed. On systems that require ANGLE with Vulkan, set `PORTFOLIO_VULKAN=1` for the test. Use an existing temporary directory for the demo.

```sh
node engine.mjs --demo /path/to/temp
node tests/browser.mjs /path/to/temp/playable-portfolio-demo.html
```

See [Rebaking the light](bake/README.md) if changing the geometry or light placement. Adding projects or changing their artwork needs no bake.

[MIT](LICENSE) covers the original kit and examples. Three.js is included under its MIT license. Both license notices and the [surface credits](src/textures/SOURCES.md) and [additional print records](src/prints/SOURCES.md) travel with the HTML. You retain your projects and artwork.
