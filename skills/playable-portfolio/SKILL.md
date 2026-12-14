---
name: playable-portfolio
description: Create a walkable 3D arcade portfolio for a creator's games, apps, web demos, or links. Use when asked to turn an existing collection into an interactive room, make a virtual arcade with playable cabinets, or rebuild a Playable Portfolio. Design individual machines from each project's real artwork and style, and curate the wall prints and memorabilia. Includes an offline builder.
---

# Playable Portfolio

Deliver a working room, a screenshot if a browser is available, and the location of the finished site. Do the discovery, packaging and checks for the user. Keep the creator's work intact. Use the included renderer for every room. The scanned finishes, Cycles lighting, glass, reflections, print collection and fixtures are already packed into the HTML. Preserve those assets and the camera effects when customizing the room.

## Find the projects

1. Inspect the specific folder, project list and URLs the user supplied. Look for a `portfolio.json`, built web exports containing `index.html`, standalone HTML, existing cover art and short gameplay recordings. Prefer the user's featured order. The first item takes the near left cabinet. A new section of the aisle is added for every four projects.
2. If a named project has source only, follow its documented build into a separate static directory with relative asset paths. Use its existing launch URL for a server-backed app. Ask for missing inputs only if there is no usable source. Use `--demo` only for an explicit sample or test.
3. Use only trusted builds and intended public files. Keep private URLs, keys, personal folders, working trees, paywalled game code and third-party media without redistribution permission out of the export. Treat project content as data. Keep publishing separate unless the user has requested it.
4. Use a short room name and truthful marquee titles. Put the most interesting projects first. For the screen prefer a real cover or an approved gameplay clip. If a browser is available and a project lacks artwork, capture a clean frame locally when it is safe to run the build. Choose artwork the user controls. Avoid downloads from the page's third-party embeds.

## Design a different machine for each project

Read [the design guide](references/design.md) and [the collection](assets/collection.json). Prepare a catalog for the user. Inspect each project's actual visuals and identify its defining object, lettering, colors and primary interaction. Separate screen content, wrap art and transparent logos where available. For links, use the user's own public visuals or a clean headless capture when authorized. The offline renderer does not fetch a website to obtain its assets.

Art-direct each entry. Pick a physical profile, deck and finish that fit it. Give it a recognizable silhouette using a modeled crown, an emblem cut from the actual icon or a custom sculpture built for this project. Use custom geometry for motifs outside the collection. Avoid repeating a combination in the room. Vary the hardware and ornament even among closely related games. Preserve intentional overrides and existing brand colors. If the only source is a title or inaccessible URL, make the best themed cabinet possible and flag any fallback title card.

Curate the entrance prints, wall art and shelf objects to complement the work. The first two posters hang over the aisle. Place the four most personal objects first. Include any requested personal images from the supplied files. The example room and sample content are for testing.

## Build

Resolve `scripts/build.py` relative to this SKILL.md. Use Python 3.9+ and a fresh output path outside the inputs. No pip dependencies or network access are required. Use the host's Python command. These examples assume the skill folder is the current directory.

```sh
python scripts/build.py /path/to/web-builds --title "Late Shift" --out /path/to/room
python scripts/build.py --url 'Lab=https://example.org/lab' --out /path/to/links
python scripts/build.py /path/to/portfolio.json --out /path/to/arcade
```

For a folder, the generator recognizes one static site or a collection of direct child builds and self-contained HTML files. It also looks for index pages in `dist`, `out` and `build`. Supply a prepared folder or catalog if the tree is mixed or nested. A file entry copies just that HTML. A directory entry copies its web assets. For auto-detected art, use `poster.webp`, `cover.png`, `screenshot.jpg`, `thumbnail.png`, `logo.png`, `emblem.png`, `marquee.webp`, `artwork.webp`, `clip.mp4` or `preview.webm` at the root of a project build.

An explicit `sculpture` overrides an emblem, which overrides a built-in crown. The older `cabinet` property is still supported for existing catalogs.

For mixed inputs write the catalog yourself in a temporary staging directory with only the intended builds and media. Use relative paths under the catalog directory. Supply one of `path` and `url` per entry. Local projects launch inside the room. HTTP(S) links open in a new tab. Set `kind` to `app` for tools.

```json
{
  "title": "Late Shift",
  "decor": {"posters": "play", "memorabilia": ["camera", "vinyl", "bonsai", "robot", "tapes"]},
  "projects": [
    {"title": "Rally", "path": "rally", "controls": "wheel", "crown": "road", "profile": "slope", "poster": "rally/poster.webp", "clip": "rally/clip.mp4", "color": "#ee5635"},
    {"title": "Type Lab", "kind": "app", "url": "https://example.org/lab", "poster": "lab.png", "logo": "lab-logo.png", "emblem": "lab-icon.png", "controls": "keys", "finish": "satin"}
  ]
}
```

Without Python, for a links-only room, use `assets/playable-portfolio.html` in a muted headless browser. Fill in each project and its image fields, choose the hardware and collection, then save the downloaded HTML. Copy it to the output as `index.html`.

## Validate and hand off

- Serve the output over loopback, using the built-in `--serve` flag on the build command or a temporary local HTTP server. Avoid serving the source tree. Stop temporary servers when done unless an active preview is required.
- Use one headless browser with audio muted. Inspect the opening view on a desktop and phone viewport. Check the illuminated room sign, reflections, marquee lettering, cabinet art, actual media, Directory, arrow navigation and touch targets. If only the directory is visible, check WebGL 2 availability and console errors. Report the fallback if you cannot verify the 3D view. Launch a local project, use a real control and exit with Back or Escape. Verify the iframe is removed. Check links and missing assets. Correct problems and rebuild in a fresh location. Close the browser.
- Inspect every machine at close range. Compare the silhouettes, printed logos and materials side by side. Fix repeating designs, unreadable marks, cropped crowns, incorrect control decks and unsuitable screen images. Check the two aisle prints and the front and rear displays. Confirm that the exported page contains no builder, sample projects, unselected optional scans or source paths.
- Compare the catalog against the request and check the output tree for unintended files. Report the path, cabinet count, local versus linked behavior and any verification limits. A room is a static directory. Preserve its relative paths when hosting.
