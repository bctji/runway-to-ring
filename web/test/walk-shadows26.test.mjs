// ANGLE on D3D11 can link a vertex comparison sampler and then lose the
// context on the first instanced draw (X4532). Inspect the assembled GLSL
// for each walking material. The hardware check still exercises the draw.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Group, LessEqualCompare } from 'three';
import { NEAR_TIERS } from '../src/ground-near.js';
import { Shades, nearLight } from '../src/ground-light.js';
import { NearTrees } from '../src/ground-trees.js';
import { NearGrass } from '../src/ground-grass.js';
import { NearFalls } from '../src/ground-falls.js';

const clean = source => source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\n]*/g, '');

function body(source, name) {
  const start = new RegExp('\\b(?:void|float)\\s+' + name + '\\s*\\([^)]*\\)\\s*\\{').exec(source);
  assert.ok(start, 'Missing shader function ' + name);
  const from = start.index + start[0].length;
  let depth = 1;
  for (let i = from; i < source.length; i++) {
    if (source[i] === '{') depth++;
    if (source[i] === '}' && --depth === 0) return source.slice(from, i);
  }
  assert.fail('Unclosed shader function ' + name);
}

function checkMaterial(label, material, shades, q) {
  const { defines, uniforms } = material;
  assert.equal(defines.TIER, q.level, label);
  assert.equal(defines.SHADES, q.shades.length, label);
  assert.ok(defines.SHADES > 0, label);
  const vertex = clean(material.vertexShader);
  assert.ok(!/\b(?:sampler\w*Shadow|uShade(?:s|K|M?\d+)|sunOnce|nearSun)\b/.test(vertex),
    label + ' must leave depth comparison to the fragment shader');

  const fragment = clean(material.fragmentShader);
  // Both helpers are present even when unused. Check the active tree
  // branch in main so a disabled shadow cannot satisfy this regression.
  const main = body(fragment, 'main').replace(
    /#if\s+TIER\s*<\s*2\b([\s\S]*?)(?:#else\b([\s\S]*?))?#endif/g,
    (_, medium, high) => q.level < 2 ? medium : high || '');
  const filtered = label === 'trees' && q.level >= 2;
  const helper = filtered ? 'nearSun' : 'sunOnce';
  assert.match(main, new RegExp('\\b' + helper + '\\s*\\(\\s*vPos\\b'), label);
  const shadow = body(fragment, helper);
  if (filtered) assert.match(body(fragment, 'ask'), /\btextureLod\s*\(\s*map\s*,/);
  assert.equal(uniforms.uShades, shades.uniforms.uShades, label);
  for (const [i, map] of shades.maps.entries()) {
    const key = 'uShade' + i;
    assert.equal(uniforms[key].value, map.target.depthTexture, label);
    assert.equal(uniforms[key].value.compareFunction, LessEqualCompare, label);
    assert.match(fragment, new RegExp('\\bsampler2DShadow\\s+' + key + '\\s*;'), label);
    const sample = filtered ? 'ask' : 'textureLod';
    assert.match(shadow, new RegExp('\\b' + sample + '\\s*\\(\\s*' + key + '\\s*,'), label);
  }
}

for (const tier of ['medium', 'high']) {
  test(tier + ' walking trees, grass, waterfalls and mist compare shadows only in fragments', () => {
    const q = NEAR_TIERS[tier], group = new Group(), shades = new Shades();
    shades.set(q.shades);
    const uniforms = nearLight(shades);
    const defines = { TIER: q.level, SHADES: q.shades.length, SOFT: q.soft };
    const trees = new NearTrees(group, shades.casters, uniforms, q, defines);
    const grass = new NearGrass(group, uniforms, q, defines);
    const falls = new NearFalls(group, uniforms, q, defines);
    try {
      checkMaterial('trees', trees.material, shades, q);
      assert.ok(grass.beds.length);
      for (const { mesh } of grass.beds) checkMaterial('grass', mesh.material, shades, q);
      checkMaterial('waterfalls', falls.mesh.material, shades, q);
      checkMaterial('mist', falls.mist.material, shades, q);
    } finally {
      falls.dispose();
      grass.dispose();
      trees.dispose();
      shades.dispose();
    }
  });
}
