// flat.mjs — the craft for the guest plugin's own reader, by itself and quickly, from the page's lowest level: what its test plays with.
//
//     node flight/orbit/unreal/tools/craft/flat.mjs <folder>        writes <folder>/Shapes/craft.glb
//
// The package's own is the finest (make.mjs). MIT.

import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import * as C from './craft.mjs';
import { sources } from './make.mjs';

const out = process.argv[2], s = await sources();
if (!out) { console.error('node flat.mjs <folder>'); process.exit(2); }
if (!s) { console.error('three.js is not installed: npm ci in flight/web'); process.exit(1); }
mkdirSync(join(out, 'Shapes'), { recursive: true });
writeFileSync(join(out, 'Shapes', 'craft.glb'), C.flatGlb(C.level(s.P, s.S, C.LEVELS[2]), s.S));
