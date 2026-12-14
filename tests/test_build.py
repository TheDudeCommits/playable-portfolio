"""Run from the repository root with python -B -m unittest discover -s tests."""
import json
from pathlib import Path
import re
from subprocess import run
import sys
from tempfile import TemporaryDirectory
from unittest import TestCase

CLI = Path(__file__).resolve().parents[1] / 'skills/playable-portfolio/scripts/build.py'


class RoomTest(TestCase):
    def setUp(self):
        temp = TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.path = Path(temp.name).resolve()
        self.root = self.path / 'builds'
        self.root.mkdir()
        self.out = self.path / 'room'

    def create(self, *args, fails=False):
        result = run([sys.executable, '-B', '-X', 'utf8', CLI, *args, '--out', self.out],
                     cwd=self.path, capture_output=True, text=True, encoding='utf-8')
        if fails:
            self.assertNotEqual(result.returncode, 0)
            return
        self.assertEqual(result.returncode, 0, result.stderr)
        self.page = (self.out / 'index.html').read_text(encoding='utf8')
        self.assertNotIn('<!-- studio -->', self.page)
        self.assertNotIn('<script src=', self.page)
        self.assertNotIn(str(self.path), self.page)
        m = re.search('<script id="data" type="application/json">(.+?)</script>', self.page)
        self.catalog = json.loads(m.group(1))
        return self.catalog['projects']

    def manifest(self, *items):
        (self.root / 'portfolio.json').write_text(json.dumps({'projects': items}), encoding='utf8')
        return self.root

    def test_demo(self):
        items = self.create('--demo')
        self.assertEqual([p['kind'] for p in items], ['game', 'app', 'game', 'game', 'app', 'app'])
        self.assertTrue(all((self.out / p['url']).is_file() for p in items))

    def test_embedded_room(self):
        import base64
        self.create('--demo')
        stock = json.loads(re.search('<script type="application/json" id="stock">(.+?)</script>',
                                     self.page).group(1))
        for key in ('light', 'brick', 'tile', 'wood', 'vinyl', 'district', 'rain'):
            self.assertIn(key, stock)
            binary = base64.b64decode(stock[key].split(',', 1)[1], validate=True)
            self.assertEqual(binary[8:12], b'WEBP')
        self.assertNotIn('id="examples"', self.page)
        self.assertNotIn('id="maker"', self.page)
        self.assertIn('nightPlan', self.page)
        self.assertIn('roomLens', self.page)
        self.assertIn('commons.wikimedia.org', self.page)

    def test_curated_collection(self):
        (self.root / 'custom.png').write_bytes(b'print')
        manifest = {
            'projects': [{'url': 'https://example.org'}],
            'decor': {'posters': ['wave', {'path': 'custom.png'}, 'club'],
                      'memorabilia': ['bonsai', 'camera', 'globe']}
        }
        (self.root / 'portfolio.json').write_text(json.dumps(manifest))
        self.create(self.root)
        stock = json.loads(re.search('<script type="application/json" id="stock">(.+?)</script>',
                                     self.page).group(1))
        self.assertNotIn('id="archive"', self.page)
        self.assertNotIn('psx', stock)
        self.assertTrue(stock['wave'].startswith('data:image/webp;base64,'))
        self.assertEqual(stock['custom1'], 'data:image/png;base64,cHJpbnQ=')
        self.assertEqual(self.catalog['decor']['posters'], ['wave', 'custom1', 'club'])
        self.assertEqual(self.catalog['decor']['memorabilia'], manifest['decor']['memorabilia'])

    def test_workshop(self):
        (self.root / 'index.html').write_text('<title>Sampler</title>')
        for key in ('logo', 'marquee', 'emblem', 'artwork'):
            (self.root / f'{key}.webp').write_bytes(b'art')
        fields = dict(controls='pads', profile='steps', crown='sound', finish='satin',
                      style='Custom beat machine', variant='red edition')
        self.manifest({'path': '.', **fields})
        project = self.create(self.root)[0]
        for key, value in fields.items():
            self.assertEqual(project[key], value)
        for key in ('logo', 'marquee', 'emblem', 'artwork'):
            self.assertEqual(project[key], f'p01/{key}.webp')

    def test_sculpture(self):
        piece = dict(shape='ring', at=[.03, .17, 0], size=[.3, .011, .01],
                     color='#ffe2ae', surface='litEdge', tilt=35, turn=-23)
        self.manifest({'url': 'https://example.org', 'sculpture': [piece]})
        self.assertEqual(self.create(self.root)[0]['sculpture'], [piece])

    def test_invalid_design(self):
        piece = dict(shape='box', at=[0, .2, 0], size=[.13, .03, .03], color='#ffcc99')
        for fields in [dict(controls='unknown'), dict(finish='?'), dict(profile='?'),
                       dict(crown='?'), dict(sculpture=[piece] * 49),
                       dict(sculpture=[dict(piece, at=[0, -7, 0])]),
                       dict(sculpture=[dict(piece, turn=float('nan'))]),
                       dict(sculpture=[dict(piece, surface='lamp:unknown')]),
                       dict(emblem='../escape.png')]:
            self.manifest({'url': 'https://example.org', **fields})
            self.create(self.root, fails=True)
            self.assertFalse(self.out.exists())

    def test_invalid_decor(self):
        for decor in [dict(posters=['bad']), dict(posters=[]), dict(posters=['club'] * 25),
                      dict(posters=[{'path': '../art.webp'}]), dict(memorabilia=['missing'])]:
            data = {'projects': [{'url': 'https://example.org'}], 'decor': decor}
            (self.root / 'portfolio.json').write_text(json.dumps(data))
            self.create(self.root, fails=True)
            self.assertFalse(self.out.exists())

    def test_cabinet_style(self):
        self.manifest({'title':'Grand Prix', 'url':'https://example.com/', 'cabinet':'racing'})
        self.assertEqual(self.create(self.root)[0]['cabinet'], 'racing')

    def test_unknown_cabinet(self):
        self.manifest({'url':'https://example.com/', 'cabinet':'unknown'})
        self.create(self.root, fails=True)
        self.assertFalse(self.out.exists())

    def test_discovery(self):
        game = self.root / 'game' / 'dist'
        game.mkdir(parents=True)
        (game / 'index.html').write_text('<title>A &amp; B</title>', encoding='utf8')
        (game / 'assets').mkdir()
        (game / 'assets/client.js').touch()
        (game / 'poster.webp').touch()
        (game / 'clip.mp4').touch()
        (self.root / 'other.html').write_text('<title>空</title>', encoding='utf8')
        rows = self.create(self.root)
        self.assertEqual([r['title'] for r in rows], ['A & B', '空'])
        self.assertEqual(rows[0]['clip'], 'p01/clip.mp4')
        self.assertEqual(rows[0]['poster'], 'p01/poster.webp')
        self.assertTrue((self.out / 'p01/assets/client.js').exists())
        self.assertEqual([p.name for p in (self.out / 'p02').iterdir()], ['index.html'])

    def test_private_files(self):
        (self.root / 'index.html').touch()
        for name in ['.env', '.git/config.json', 'secrets.js', 'node_modules/demo/index.js',
                     'id_rsa', 'package.json', 'a.map', 'a.js.map.gz', 'x.key', 'credentials.json']:
            file = self.root / name
            file.parent.mkdir(parents=True, exist_ok=True)
            file.touch()
        self.create(self.root)
        self.assertEqual([p.name for p in (self.out / 'p01').iterdir()], ['index.html'])

    def test_source_not_exported(self):
        (self.root / 'src').mkdir()
        (self.root / 'index.html').touch()
        (self.root / 'package.json').touch()
        self.create(self.root, fails=True)
        self.assertFalse(self.out.exists())

    def test_escaping(self):
        title = '</title><script>oops()</script>'
        rows = self.create('--title', title, '--url', title+'=https://example.org/?a=4&b=3')
        self.assertEqual(rows[0]['title'], title)
        self.assertEqual(rows[0]['url'], 'https://example.org/?a=4&b=3')
        self.assertEqual(self.catalog['title'], title)
        self.assertNotIn(title, self.page)

    def test_mixed_catalog(self):
        (self.root / 'hero.png').touch()
        (self.root / 'art.html').touch()
        self.manifest({'path':'art.html','kind':'app'}, {'url':'https://example.org','poster':'hero.png'})
        local, remote = self.create(self.root)
        self.assertTrue(local['local'])
        self.assertNotIn('local', remote)
        self.assertTrue((self.out / remote['poster']).exists())

    def test_invalid_catalog(self):
        for row in [{'url':'javascript:void(0)'}, {'url':'https://a:b@example.org'},
                    {'url':'https://example.org','color':'invalid'}, {'path':'../private.html'},
                    {'path':'missing'}, {'path':'x','url':'https://example.org'},
                    {'url':'https://example.org','clip':'../secret.mp4'}]:
            self.create(self.manifest(row), fails=True)
            self.assertFalse(self.out.exists())

    def test_symlink(self):
        page = self.path / 'private.html'
        page.touch()
        try:
            (self.root / 'link.html').symlink_to(page)
        except OSError:
            self.skipTest('Symlinks unavailable on this host')
        self.create(self.manifest({'path':'link.html'}), fails=True)
        self.assertFalse(self.out.exists())

    def test_unchanged_output(self):
        self.out.mkdir()
        (self.out / 'index.html').write_text('keep')
        self.create('--demo', fails=True)
        self.assertEqual((self.out / 'index.html').read_text(), 'keep')
