#!/usr/bin/env python3
"""Package a portfolio from static builds, links, or a small JSON catalog. Python 3.9+."""
import argparse
import base64
import functools
import html
from html.parser import HTMLParser
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import json
import os
from pathlib import Path
import re
import shutil
from tempfile import TemporaryDirectory
from urllib.parse import urlsplit

ASSETS = Path(__file__).resolve().parents[1] / 'assets'
OPTIONS = json.loads((ASSETS / 'collection.json').read_text(encoding='utf-8'))
SKIP = {'node_modules', '__pycache__', 'vendor-private', 'coverage', 'test-results'}
MEDIA = {'.jpg', '.jpeg', '.webp', '.png', '.avif'}
VIDEO = {'.mp4', '.webm'}
STATIC = MEDIA | VIDEO | {
    '.html', '.htm', '.js', '.mjs', '.css', '.json', '.wasm', '.data', '.bin',
    '.svg', '.gif', '.ico', '.wav', '.mp3', '.ogg', '.m4a', '.aac', '.flac', '.opus',
    '.woff', '.woff2', '.ttf', '.otf', '.webmanifest', '.glb', '.gltf', '.obj',
    '.mtl', '.fbx', '.ktx2', '.hdr', '.basis', '.atlas', '.xml', '.txt', '.csv',
    '.wgsl', '.glsl', '.vert', '.frag', '.br', '.gz', '.pck', '.unityweb'
}
SOURCES = {'poster': (MEDIA, ('poster', 'cover', 'screenshot', 'thumbnail')),
           'clip': (VIDEO, ('clip', 'preview')), 'logo': (MEDIA, ('logo', 'wordmark')),
           'artwork': (MEDIA, ('artwork', 'keyart')),
           'marquee': (MEDIA, ('marquee', 'banner')), 'emblem': (MEDIA, ('emblem',))}
PRIVATE = re.compile(r'(?:^|[_.-])(secrets?|credentials?|token|private|password|keyfile)(?:[_.-]|$)', re.I)


class PageTitle(HTMLParser):
    def __init__(self):
        super().__init__()
        self.active = False
        self.text = ''

    def handle_starttag(self, tag, attrs):
        self.active = tag == 'title'

    def handle_endtag(self, tag):
        if tag == 'title':
            self.active = False

    def handle_data(self, text):
        if self.active:
            self.text += text


def linked(p):
    return p.is_symlink() or getattr(p, 'is_junction', lambda: False)() or (
        os.name == 'nt' and getattr(p.lstat(), 'st_file_attributes', 0) & 1024)


def eligible(p):
    return (not p.name.startswith('.') and p.name.lower() not in SKIP
            and p.name.lower() not in {'package.json', 'package-lock.json', 'portfolio.json'}
            and not PRIVATE.search(p.name) and not linked(p))


def asset(root, raw):
    if not isinstance(raw, str) or not raw.strip():
        raise ValueError('Expected a relative path inside the source directory')
    path = Path(raw)
    if path.anchor or '..' in path.parts or ':' in raw:
        raise ValueError(f'Path must stay in the source folder: {raw}')
    child = root
    for name in path.parts:
        child = child / name
        if not child.exists() or not eligible(child):
            raise ValueError(f'Missing, linked or excluded path: {raw}')
    if not child.resolve().is_relative_to(root):
        raise ValueError(f'Outside source folder: {raw}')
    return child


def label(s, default):
    if s is None:
        s = default
    if not isinstance(s, str) or not s.strip():
        raise ValueError('Use a non-empty text label')
    return ' '.join(s.split())[:96]


def web(raw):
    if not isinstance(raw, str) or re.search(r'[\s\\\x00-\x1f\x7f]', raw):
        raise ValueError('Expected an HTTP(S) link')
    url = urlsplit(raw)
    if url.scheme not in ('https', 'http') or not url.hostname or url.username is not None:
        raise ValueError('Only HTTP(S) links without credentials are supported')
    return url.hostname.removeprefix('www.')


def title(p):
    o = PageTitle()
    with p.open(encoding='utf-8', errors='replace') as f:
        o.feed(f.read(65536))
    return o.text.strip() or (p.parent.name if p.stem == 'index' else p.stem).replace('-', ' ').title()


def discover(root):
    for parent in [root, root / 'dist', root / 'build', root / 'out']:
        entry = parent / 'index.html'
        if entry.is_file() and eligible(parent) and eligible(entry):
            return entry
    return None


def scan(root):
    if (root / 'package.json').is_file() and (root / 'src').is_dir():
        for d in ('dist', 'build', 'out'):
            if (root / d / 'index.html').is_file() and eligible(root / d):
                return [{'path': d}]
        raise ValueError('Supply a static export or URL for this source project')
    home = discover(root)
    if home:
        return [{'path': str(home.parent.relative_to(root))}]
    found = []
    for item in sorted(root.iterdir(), key=lambda x: x.name.casefold()):
        if not eligible(item):
            continue
        if item.is_file() and item.suffix.lower() == '.html':
            found.append({'path': item.name})
        elif item.is_dir():
            if (item / 'package.json').exists() and (item / 'src').exists():
                candidate = next((item / d / 'index.html' for d in ('dist', 'build', 'out')
                                  if (item / d / 'index.html').is_file() and eligible(item / d)), None)
            else:
                candidate = discover(item)
            if candidate:
                found.append({'path': str(candidate.parent.relative_to(root))})
    return found


def export_tree(p, dst, block):
    if (p / 'package.json').exists() and (p / 'src').exists():
        raise ValueError(f'Use the static build of {p.name} instead of its source directory')
    dst.mkdir()
    for f in p.iterdir():
        if not eligible(f) or f.resolve() in block:
            continue
        if f.is_dir():
            export_tree(f, dst / f.name, block)
        elif f.is_file() and f.suffix.lower() in STATIC and not f.name.endswith(('.map.gz', '.map.br')):
            shutil.copyfile(f, dst / f.name)


def sculpture(pieces):
    def fits(n, low, high):
        return type(n) in (float, int) and low <= n <= high

    def triple(v, lo, hi):
        return isinstance(v, list) and len(v) == 3 and all(
            fits(n, a, b) for n, a, b in zip(v, lo, hi))

    if not isinstance(pieces, list) or not 1 <= len(pieces) <= 48:
        raise ValueError('Provide 1–48 parts for a custom sculpture')
    for p in pieces:
        if not (isinstance(p, dict)
                and p.keys() <= {'shape', 'at', 'size', 'color', 'surface', 'tilt', 'turn', 'roll'}
                and p.get('shape') in ('box', 'ball', 'drum', 'ring')
                and p.get('surface', 'paint') in ('paint', 'rubber', 'metal', 'litEdge', 'oak')
                and re.fullmatch(r'#[a-fA-F0-9]{6}', str(p.get('color')))
                and triple(p.get('at'), [-.435, 0, -.155], [.435, .345, .155])
                and triple(p.get('size'), [.001] * 3, [.85, .37, .32])
                and all(fits(p.get(key, 0), -360, 360) for key in ('tilt', 'turn', 'roll'))):
            raise ValueError('Invalid sculpture part. Check shape, dimensions, material, angles and color.')
    return pieces


def image_data(path):
    if not path.is_file() or path.suffix.lower() not in MEDIA:
        raise ValueError('Expected a JPG, PNG, AVIF or WebP image')
    mime = path.suffix.lower()[1:].replace('jpg', 'jpeg')
    return f'data:image/{mime};base64,' + base64.b64encode(path.read_bytes()).decode('ascii')


def dress(markup, config, src, count):
    if not isinstance(config, dict) or config.keys() - {'posters', 'memorabilia'}:
        raise ValueError('Use posters and memorabilia in decor')
    posters = config.get('posters', OPTIONS['defaults']['posters'])
    if isinstance(posters, str):
        posters = OPTIONS['sets'].get(posters)
    capacity = 20 + 4 * ((count + 3) // 4)
    if not isinstance(posters, list) or not 1 <= len(posters) <= capacity:
        raise ValueError(f'Choose a poster set or 1–{capacity} prints for this room')
    items = config.get('memorabilia', OPTIONS['defaults']['memorabilia'])
    if not (isinstance(items, list) and len(items) <= 16
            and all(isinstance(x, str) and x in OPTIONS['memorabilia'] for x in items)):
        raise ValueError('Choose up to 16 items from the memorabilia collection')
    tag = '<script type="application/json" id="archive">'
    start = markup.index(tag) + len(tag)
    images = json.loads(markup[start:markup.index('</script>', start)])['images']
    chosen, extra = [], {}
    for n, entry in enumerate(posters):
        if isinstance(entry, dict) and entry.keys() == {'path'}:
            key = f'custom{n}'
            extra[key] = image_data(asset(src, entry['path']))
        elif isinstance(entry, str) and entry in OPTIONS['walls']:
            key = entry
            if key in images:
                extra[key] = images[key]
        else:
            raise ValueError(f'Unknown poster at position {n + 1}')
        chosen.append(key)
    if extra:
        tag = '<script type="application/json" id="stock">'
        pos = markup.index('</script>', markup.index(tag)) - 1
        markup = markup[:pos] + ',' + json.dumps(extra)[1:] + markup[pos + 1:]
    return markup, {'posters': chosen, 'memorabilia': items}


def package(row, i, root, out, block):
    if not isinstance(row, dict) or (('path' in row) == ('url' in row)):
        raise ValueError(f'Project {i} must have either path or url')
    slot = f'p{i:02d}'
    props = {'kind': row.get('kind', 'game')}
    if props['kind'] not in ('game', 'app'):
        raise ValueError('kind must be game or app')
    if 'path' in row:
        p = asset(root, row['path'])
        if p.is_dir():
            page = asset(p, 'index.html')
            export_tree(p, out / slot, block)
        else:
            if p.suffix.lower() not in ('.html', '.htm'):
                raise ValueError('An individual file must be self-contained HTML')
            page = p
            (out / slot).mkdir()
            shutil.copyfile(page, out / slot / 'index.html')
        if not (out / slot / 'index.html').is_file():
            raise ValueError('Missing index.html in build')
        fallback = title(page)
        props.update(url=slot + '/index.html', local=True)
        if p.is_dir():
            for key, (exts, stems) in SOURCES.items():
                if key not in row:
                    candidate = next((p / (stem + ext) for stem in stems for ext in sorted(exts)
                                      if (out / slot / (stem + ext)).is_file()), None)
                    if candidate:
                        props[key] = slot + '/' + candidate.name
    else:
        fallback = web(row['url'])
        props['url'] = row['url']
    props['title'] = label(row.get('title'), fallback)
    if 'cabinet' in row:
        if row['cabinet'] not in ('racing', 'orbit', 'keyboard', 'joystick'):
            raise ValueError('Choose a racing, orbit, keyboard or joystick cabinet')
        props['cabinet'] = row['cabinet']
    for key in ('style', 'variant'):
        if key in row:
            props[key] = label(row[key], None)
    for key, section in [('controls', 'controls'), ('profile', 'profiles'),
                         ('crown', 'crowns'), ('finish', 'finishes')]:
        if key in row:
            if not isinstance(row[key], str) or row[key] not in OPTIONS[section]:
                raise ValueError(f"Choose {key} from {', '.join(OPTIONS[section])}")
            props[key] = row[key]
    if 'sculpture' in row:
        props['sculpture'] = sculpture(row['sculpture'])
    if 'color' in row:
        if not re.fullmatch(r'#[a-fA-F0-9]{6}', str(row['color'])):
            raise ValueError('Expected a six-digit hex color')
        props['color'] = row['color']
    for key, (exts, stems) in SOURCES.items():
        if key not in row:
            continue
        media = asset(root, row[key])
        if not media.is_file() or media.suffix.lower() not in exts:
            raise ValueError(f'Unexpected {key} file: {media.name}')
        if 'path' in row and p.is_dir() and media.is_relative_to(p):
            from urllib.parse import quote
            props[key] = slot + '/' + quote(media.relative_to(p).as_posix())
        else:
            props[key] = slot + '-' + key + media.suffix.lower()
            shutil.copyfile(media, out / props[key])
    return props


def build(args):
    dest = args.out.absolute()
    if dest.exists() or dest.is_symlink():
        raise ValueError('Output already exists. Choose a fresh --out directory.')
    src = args.source.resolve() if args.source else Path.cwd()
    if args.demo:
        src = ASSETS / 'examples'
        data = json.loads((src / 'catalog.json').read_text(encoding='utf-8'))
    elif args.url and not args.source:
        data = {'projects': []}
    else:
        if src.is_file() and src.suffix.lower() in ('.html', '.htm'):
            data = {'projects': [{'path': src.name}]}
            src = src.parent
        else:
            manifest = src / 'portfolio.json' if src.is_dir() else src
            if manifest.is_file() and manifest.suffix.lower() == '.json' and not linked(manifest):
                data = json.loads(manifest.read_text(encoding='utf-8-sig'))
                src = manifest.parent
            elif src.is_dir():
                data = {'projects': scan(src)}
            else:
                raise ValueError('Provide a folder, static page, JSON catalog, --url or --demo')
    if not isinstance(data, dict) or not isinstance(data.get('projects'), list):
        raise ValueError('Expected a projects array')
    for s in args.url:
        name, _, url = s.partition('=')
        row = {'url': s} if s.startswith(('http:', 'https:')) else {'title': name, 'url': url}
        data['projects'].append(row)
    if not data['projects']:
        raise ValueError('No static builds found. Choose a project folder or use --demo to try the room.')
    name = label(args.title or data.get('title'), 'After Hours')
    dest.parent.mkdir(parents=True, exist_ok=True)
    with TemporaryDirectory(prefix='.room-', dir=dest.parent) as tmp:
        out = Path(tmp) / 'site'
        out.mkdir()
        block = {Path(tmp).resolve(), ASSETS.resolve()}
        if not args.demo and src.is_relative_to(ASSETS):
            raise ValueError('Use --demo for the included examples')
        projects = [package(item, i, src, out, block) for i, item in enumerate(data['projects'], 1)]
        if args.demo:
            for project in projects:
                for key in ('poster', 'logo', 'marquee', 'emblem', 'artwork'):
                    if key in project:
                        image = out / project[key]
                        project[key] = image_data(image)
                        image.unlink()
        page = out / 'index.html'
        markup = (ASSETS / 'playable-portfolio.html').read_text(encoding='utf-8')
        markup, decor = dress(markup, data.get('decor', {}), src, len(projects))
        catalog = json.dumps({'title': name, 'projects': projects, 'decor': decor}, ensure_ascii=True)
        start, end = markup.index('<!-- studio -->'), markup.index('<!-- /studio -->')
        markup = markup[:start] + markup[end + len('<!-- /studio -->'):]
        tag = '<script id="data" type="application/json">'
        markup = markup.replace(tag + 'null', tag + catalog.replace('<', r'\u003c'), 1)
        markup = markup.replace('<title>Playable Portfolio</title>',
                                '<title>' + html.escape(name) + '</title>', 1)
        page.write_text(markup, encoding='utf-8')
        out.rename(dest)
    print(f'Built {len(projects)} cabinets in {dest}')
    return dest


def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument('source', nargs='?', type=Path, help='Directory, catalog or standalone HTML')
    p.add_argument('--demo', action='store_true', help='Use six playable examples')
    p.add_argument('--url', action='append', default=[], help='Add a URL or Name=https://...')
    p.add_argument('--title', help='Neon sign text')
    p.add_argument('--out', type=Path, default=Path('playable-room'))
    p.add_argument('--serve', action='store_true', help='Preview on an available loopback port')
    args = p.parse_args()
    if args.demo and args.source:
        p.error('Choose --demo or a source')
    try:
        dest = build(args)
        if args.serve:
            handler = functools.partial(SimpleHTTPRequestHandler, directory=str(dest))
            with ThreadingHTTPServer(('127.0.0.1', 0), handler) as server:
                print(f'http://127.0.0.1:{server.server_port}/', flush=True)
                server.serve_forever()
    except (ValueError, OSError) as e:
        p.error(str(e))
    except KeyboardInterrupt:
        pass


if __name__ == '__main__':
    main()
