# Playable Portfolio

Turn your games, apps and websites into a small, walkable arcade. Each project gets its own light box, controls and screen. The room runs locally in a browser and can be hosted as a static site.

![Three cabinets and a neon Night Shift sign in the example room](docs/night-shift.jpg)

[View the phone layout](docs/mobile.jpg)

## Start with links

**[Download the offline builder](https://github.com/TheDudeCommits/playable-portfolio/releases/latest/download/playable-portfolio.html)** and open it in a browser. Name the room, add your project URLs and choose **Save arcade**. Open the resulting `arcade.html` or upload it as `index.html`. The editor and renderer are built into the file. There are no accounts, API keys or CDN requests. Linked projects open in new tabs and need their usual network connection.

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

Put `poster.webp` and optionally `clip.mp4` in each build directory. A 4∶3 cover and a short, silent H.264 loop work well. A cabinet without media gets illustrated artwork. For precise control, give the builder a `portfolio.json` instead of a folder.

```json
{
  "title": "The Workshop",
  "projects": [
    {
      "title": "Night Drive",
      "path": "racer",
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

Paths are relative to the catalog. Use a six-digit hex color. `kind` defaults to `game`. The first title gets the center spot. Each additional group of three adds a bay.

```sh
python skills/playable-portfolio/scripts/build.py ./portfolio.json --out ./showcase
```

Use only trusted static exports and assets you can share. Local apps run on the room's origin. Package production web assets with relative URLs. Keep private files, tokens, source trees and server code out of the input. Review your output before publishing. The generator skips common private filenames and links, but it cannot tell if an ordinary file contains sensitive information. Use hosted links for server-side apps, protected builds or projects that need special headers.

## Explore

| Action | Controls |
| --- | --- |
| Move and look around | W A S D and drag |
| Change cabinets | Left and right arrows, on-screen arrows or swipe |
| Open | Tap the screen or press Enter |
| Browse every project | Directory or G |
| Leave an embedded project | Arcade, Escape or browser Back |

The room draws nearby bays, pauses while a project is open and loads at most one muted preview at a time. Reduced motion and data saver skip video previews. A simple directory is available without WebGL 2.

## Development

The offline builder includes the renderer and the editor. Source lives in [src](src). To change the room, edit those files and regenerate the embedded version. Only maintainers rebuilding the renderer need Node.js and these packages.

```sh
npm install --no-save --no-package-lock esbuild@0.28.2 three@0.186.0
node engine.mjs
python -B -m unittest discover -s tests
```

[MIT](LICENSE). Three.js is bundled under its MIT license. Both notices travel with the HTML. The license covers this kit and its original examples. You retain your own projects and artwork.
