# Playable Portfolio

Build a walkable arcade for your games, apps and websites. Each project gets a curved screen, cabinet artwork and controls. The room works offline and can be hosted as a static site.

**[Download the playable demo](https://github.com/TheDudeCommits/playable-portfolio/releases/latest/download/playable-portfolio-demo.html)** and open the HTML file in a browser to explore Night Shift. The three examples are inside.

![Three cabinets and a neon Night Shift sign in the example room](docs/night-shift.jpg)

[Inspect the racing cabinet](docs/cabinet.jpg) · [View the phone layout](docs/mobile.jpg) · [See a 15-project room](docs/collection.jpg)

The demo and your generated room use the same renderer, with warm and cool fluorescent lighting baked in Blender Cycles. Reflections move across the worn tile floor as you walk past the machines. The display cases, capsule toys, paper lanterns and [archival Japanese prints](src/textures/SOURCES.md) are built in. The browser needs WebGL 2 for the 3D room. The directory remains usable without it.

## Start with links

**[Download the offline builder](https://github.com/TheDudeCommits/playable-portfolio/releases/latest/download/playable-portfolio.html)** and open it in a browser. Name the room, add your project URLs, optionally choose cover images and select **Save arcade**. Open the resulting `arcade.html` or upload it as `index.html`. The editor and renderer are built into the file. There are no accounts, API keys or CDN requests. Linked projects open in new tabs and need their usual network connection.

## Build with an agent

Install the [skill](skills/playable-portfolio/SKILL.md) in a client that supports Agent Skills. With the Skills CLI, run

```sh
npx skills add TheDudeCommits/playable-portfolio --skill playable-portfolio
```

For a manual install, [download the skill ZIP](https://github.com/TheDudeCommits/playable-portfolio/releases/latest/download/playable-portfolio.zip) and extract the `playable-portfolio` folder into your client's skills directory. Start a new session if needed. Then give the agent a folder or project links.

> Use $playable-portfolio to make a room called Night Shift from my games in ./web-builds and the tools in ./apps. Feature my racing game first. Preview the arcade on desktop and mobile.

The skill finds static builds, prepares the catalog and checks the output. No 3D editor is needed.

## Try a local build

From the repository root with Python 3.9 or newer, run

```sh
python skills/playable-portfolio/scripts/build.py --demo --serve
```

Open the printed loopback address. Dodge the cones in **Redline**, draw a print in **Iris** or launch a comet in **Moonshot**. Stop the preview with Ctrl+C. Switch to your own builds with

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

### Add covers, clips and custom colors

Put `poster.webp` and optionally `clip.mp4` in each build directory. A 4∶3 cover and a short, silent H.264 loop work well. Your cover also appears on the side panels and in the marquee. A cabinet without media gets illustrated artwork. For precise control, give the builder a `portfolio.json` instead of a folder.

```json
{
  "title": "The Workshop",
  "projects": [
    {
      "title": "Night Drive",
      "path": "racer",
      "cabinet": "racing",
      "poster": "racer/poster.webp",
      "clip": "racer/clip.mp4",
      "color": "#ff674e"
    },
    {
      "title": "Palette",
      "kind": "app",
      "url": "https://example.org/palette",
      "color": "#4bead6"
    }
  ]
}
```

Paths are relative to the catalog. Use a six-digit hex color. `kind` defaults to `game`. The first title is on the left as you enter. Each set of four adds a section to the aisle. The generator chooses a keyboard and trackball for apps, a wheel for recognizable racing titles and twin sticks for other games. Set `cabinet` to `racing`, `keyboard`, `joystick` or `orbit` to choose a specific machine.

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

Room lighting and materials are included in the HTML, about 4.4 MB before adding your own media. Static views stop redrawing when the camera settles. Local projects load on launch and release their iframe when you exit. Only the selected cabinet can play a muted preview. Reduced motion and data saver skip previews.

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

[MIT](LICENSE) covers the original kit and examples. Three.js is included under its MIT license. Both license notices and the [scan and print credits](src/textures/SOURCES.md) travel with the HTML. You retain your projects and artwork.
