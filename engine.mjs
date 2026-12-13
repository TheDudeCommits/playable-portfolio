// Maintainer utility. The skill ships with the renderer already compiled.
// Run from the repo root with three@0.186.0 and esbuild@0.28.2 available.
import { build } from 'esbuild';
import { readFileSync, writeFileSync } from 'node:fs';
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
  Matrix4, MathUtils, ACESFilmicToneMapping, WebGLRenderTarget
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
let html = read('src/index.html');
html = html.replace(
  '<link rel="stylesheet" href="room.css">',
  () => '<style>\n' + read('src/room.css') + '\n</style>',
);
html = html.replace('<!-- INSERT STUDIO -->', () => read('src/studio.html'));
html = html.replace(/<script defer src="([a-z]+)\.js"><\/script>/g, (_, name) => {
  const js = name === 'engine' ? engine : read('src/' + name + '.js');
  if (/<\/script/i.test(js)) throw Error('Unexpected script close in ' + name);
  return '<script>\n' + js + '\n</script>';
});
writeFileSync(root + 'playable-portfolio.html', html);
