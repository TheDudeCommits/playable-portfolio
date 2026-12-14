// Maintainer utility. The skill ships with the renderer already compiled.
// Run from the repo root with three@0.186.0 and esbuild@0.28.2 available.
import { build } from 'esbuild';
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join, dirname } from 'node:path';
const root = 'skills/playable-portfolio/assets/';
const entry = `export {
  WebGLRenderer, Scene, FogExp2, Color, PerspectiveCamera, Group, Mesh,
  PlaneGeometry, BoxGeometry, CylinderGeometry, SphereGeometry, CircleGeometry,
  MeshBasicMaterial, MeshStandardMaterial, MeshLambertMaterial, ShaderMaterial,
  AmbientLight, HemisphereLight, DirectionalLight, PointLight, Raycaster, Vector2, Vector3,
  Object3D, CanvasTexture, TextureLoader, VideoTexture, SRGBColorSpace, AdditiveBlending,
  RepeatWrapping, LinearFilter, DoubleSide, FrontSide, BackSide, BufferAttribute,
  Euler, Quaternion, Shape, ExtrudeGeometry, TorusGeometry, TubeGeometry, CatmullRomCurve3, DepthTexture, HalfFloatType, UnsignedByteType, CubeCamera, WebGLCubeRenderTarget, LinearMipmapLinearFilter, Matrix4, MathUtils, ACESFilmicToneMapping, WebGLRenderTarget
} from 'three';
export { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
export { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';`;
const result = await build({
  stdin: { contents: entry, resolveDir: process.cwd() },
  write: false,
  globalName: 'RoomEngine',
  bundle: true,
  format: 'iife',
  target: 'es2020',
  minify: true,
  legalComments: 'inline',
  banner: { js: '/*! Three.js r186. MIT license below */' },
});
const src = createRequire(join(process.cwd(), 'build.js')).resolve('three');

const read = (path) => readFileSync(path, 'utf8').replaceAll('\r\n', '\n');
const license = read(join(dirname(src), '../LICENSE'));
const engine = result.outputFiles[0].text + '\n/*\n' + license + '\n' + read('LICENSE') + '*/';
const stock = {};
for (const name of readdirSync('src/textures').sort()) {
  if (!name.endsWith('.webp')) continue;
  stock[name.slice(0, -5)] =
    'data:image/webp;base64,' + readFileSync('src/textures/' + name).toString('base64');
}
let html = read('src/index.html').replace(
  '<!-- FILM -->',
  () =>
    '<!--\n' +
    read('src/textures/SOURCES.md') +
    '\n-->\n<script type="application/json" id="stock">' +
    JSON.stringify(stock) +
    '</script>',
);
html = html.replace(
  '<link rel="stylesheet" href="room.css">',
  () => '<style>\n' + read('src/room.css') + '\n</style>',
);
const example = JSON.parse(read(root + 'examples/catalog.json'));
example.projects = example.projects.map(({ path, ...project }) => ({
  ...project,
  local: true,
  example: read(root + 'examples/' + path),
}));
const demoData = JSON.stringify(example).replaceAll('<', '\\u003c');
html = html.replace('<!-- INSERT STUDIO -->', () =>
  read('src/studio.html').replace(
    '<!-- EXAMPLES -->',
    () => '<script id="examples" type="application/json">' + demoData + '</script>',
  ),
);
html = html.replace(/<script defer src="([a-z]+)\.js"><\/script>/g, (_, name) => {
  const js = name === 'engine' ? engine : read('src/' + name + '.js');
  if (/<\/script/i.test(js)) throw Error('Unexpected script close in ' + name);
  return '<script>\n' + js + '\n</script>';
});
writeFileSync(root + 'playable-portfolio.html', html);

if (process.argv[2] === '--demo') {
  const demo = html
    .replace(/<!-- studio -->[\s\S]*?<!-- \/studio -->/, '')
    .replace('<title>Playable Portfolio</title>', '<title>Night Shift</title>')
    .replace(
      '<script id="data" type="application/json">null',
      () => '<script id="data" type="application/json">' + demoData,
    );
  writeFileSync(join(process.argv[3], 'playable-portfolio-demo.html'), demo);
}
