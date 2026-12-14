import * as three from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { join } from 'node:path';
import { writeFileSync } from 'node:fs';
import '../src/plan.js';
const T = { ...three, RoundedBoxGeometry };
const scene = globalThis.nightPlan(T);
const work = process.argv[2],
  chunks = [];
let count = 0;
for (const part of scene.parts) {
  if (
    part.root === 'soda' ||
    part.root.startsWith('spare') ||
    part.key === 'glassPane' ||
    part.key.startsWith('lamp:') ||
    ['shine', 'glow', 'city'].includes(part.key)
  )
    continue;
  const g = scene.expand(part);
  const p = g.attributes.position,
    uv = g.attributes.bake;
  const data = new Float32Array(p.count * 8);
  const c = new T.Color(part.c);
  if (part.key === 'floor') c.setScalar(0.19);
  if (part.key.includes(':')) c.multiplyScalar(0.41);
  if (['brick', 'plaster', 'oak', 'stone', 'vinyl'].includes(part.key)) c.multiplyScalar(0.52);
  for (let i = 0; i < p.count; i++) {
    data.set([p.getX(i), -p.getZ(i), p.getY(i), uv.getX(i), uv.getY(i), c.r, c.g, c.b], i * 8);
  }
  chunks.push(Buffer.from(data.buffer));
  count += p.count;
}
console.log('Chart height', scene.height, 'parts', scene.parts.length, 'faces', count / 3);
writeFileSync(join(work, 'kit.bin'), Buffer.concat(chunks));
