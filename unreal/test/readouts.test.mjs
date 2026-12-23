// Every block of readouts the core has is in the plugin's snapshot (Bridge/Readouts.h): a part added to the core brings a
// header with an oc_..._out in it, and is otherwise missed in silence. MIT.
//
//     node --test flight/orbit/unreal/test/readouts.test.mjs

import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';

const orbit = join(dirname(fileURLToPath(import.meta.url)), '..', '..'), bridge = join(orbit, 'unreal/RunwayToRing/Source/RunwayToRing');
const headers = readdirSync(join(orbit, 'core')).filter((f) => /^orbit_\w+\.h$/.test(f)).map((f) => [f, readFileSync(join(orbit, 'core', f), 'utf8')]);

// what a header gives that is no block of a step's readouts, and why
const APART = { oc_walk_boxes: 'the town\'s plan, which never changes' };

test('every block of the core\'s is copied into the snapshot, and its length looked at', () => {
  const source = readFileSync(join(bridge, 'Private/Bridge/Readouts.cpp'), 'utf8');
  const blocks = headers.flatMap(([f, text]) => [...text.matchAll(/const double\*\s*(oc_\w+)\(void\)/g)].map((m) => [f, m[1]])).filter(([, n]) => !APART[n]);
  assert.ok(blocks.length >= 13, `${blocks.length} blocks`);
  for (const [f, name] of blocks) {
    assert.match(source, new RegExp(`memcpy\\(s->\\w+, ${name}\\(\\)`), `${f} has ${name}, and Readouts.cpp does not copy it`);
    assert.match(source, new RegExp(`${name}_len\\(\\)`), `nobody looks at how long ${name} is`);
  }
});

test('every header of the core\'s that has readouts is one the plugin includes', () => {
  const included = readFileSync(join(bridge, 'Public/Bridge/Readouts.h'), 'utf8');
  for (const [f] of headers) assert.ok(included.includes(`"${f}"`), `${f} is not in Readouts.h`);
});
