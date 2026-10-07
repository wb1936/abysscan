// Derives ui/abyss/assets/index-retro.js from the packaged renderer bundle (left untouched) by adding three hooks that
// let ui/abyss/retro-pixel.js draw billboarded pixel-art sprites in place of the 3D creature meshes and the 3D
// schooling fish. Each replacement must match exactly once, so a repackaged renderer fails loudly instead of silently.
// Usage: node tools/patch-abyss-sprites.mjs

import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const dir = join(dirname(fileURLToPath(import.meta.url)), '../ui/abyss/assets');
const source = join(dir, 'index-D8CplD1t.js');
const target = join(dir, 'index-retro.js');

const hooks = [
  // 1. Hand the renderer's own three.js classes to the theme (module scope, before the first creature is built).
  ['function UO(e){let t=qD(e.c);',
    'window.__retro?.init?.({Sprite:ci,SpriteMaterial:Jr,Texture:Zt,InstancedMesh:$i,PlaneGeometry:Xo,MeshBasicMaterial:hi});function UO(e){let t=qD(e.c);'],
  // 2. Every frame, for every creature: swap its 3D meshes for its sprite.
  ['e.c.group.visible=e.out<.985,',
    'e.c.group.visible=e.out<.985,window.__retro?.creature?.(e,$,n),'],
  // 3. After the schooling-fish instance matrices are written: mirror them as billboards and hide the 3D fish.
  ['fk.geometry.attributes.position.needsUpdate=!0}function bk(e){',
    'fk.geometry.attributes.position.needsUpdate=!0,window.__retro?.flock?.(uk,$)}function bk(e){'],
];

let text = readFileSync(source, 'utf8');
for (const [from, to] of hooks) {
  const count = text.split(from).length - 1;
  if (count !== 1) throw new Error(`Expected exactly one match, found ${count}: ${from.slice(0, 60)}`);
  text = text.replace(from, () => to);
}
writeFileSync(target, text);
console.log(`wrote ${target} (${text.length} bytes)`);
