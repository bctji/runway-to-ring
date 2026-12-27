// Flight and replay overlays, tour ownership, capped maps and the ship's skyline reflection.
// Exercise the actual three.js material hooks, without a browser or GPU. MIT.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { AUTO } from '../src/core.js';
import { AL_PH } from '../src/autoland-hud.js';
import { FLOOD, floodAt, floodLight } from '../src/craft-flood.js';
import { SETTINGS } from '../src/quality.js';
import { why } from './three-here.mjs';

test('the approach leaves the desktop controls to the page, with no hover or focus overrides', () => {
  const view = readFileSync(new URL('../src/autoland-view.js', import.meta.url), 'utf8');
  assert.doesNotMatch(view, /#buttons[^{}\n]*:(?:hover|focus|focus-within|:before)\b/);
});

test('a tour stops its own clock on Help and distinguishes ending the tour from taking control', { skip: why }, async () => {
  const { tour } = await import('../src/tour.js');
  const ctx = { state: { warp: 0, debt: 0 }, AUTO, core: { s: { auto: AUTO.crew } } };
  let note;
  const show = { ...tour, on: true, wall: 9, help: { classList: { contains: (key) => key === 'shown' } }, stop: (_, why) => { note = why; } };
  show.tick(ctx, 0.25);
  assert.equal(show.wall, 9);
  assert.equal(ctx.state.warp, 0);
  for (const key of ['help', 'clear', 'numbers', 'more']) assert.equal(show.command(key, ctx), false);
  assert.equal(note, undefined);
  ctx.state.warp = 100;
  show.takeOver(ctx, null);
  assert.equal(ctx.state.warp, 1);
  assert.match(note, /crew is still flying.*Space/);
  show.touch = true;
  show.takeOver(ctx, null);
  assert.match(note, /crew is still flying.*CREW/);
  show.takeOver(ctx, 'crew');
  assert.equal(note, null, 'the command itself reports which pilot has control');
});

test('clear view hides the crew road and gates on approach and replay, and manual guidance returns at once', { skip: why }, async (t) => {
  const { autoland } = await import('../src/autoland-view.js');
  const classes = new Set(), ctx = { quiet: 1, dt: 0.1, camera: { fov: 42 }, s: { auto: AUTO.autoland, t: 4 }, core: { deck: { onDeck: 0 } } };
  const before = globalThis.document;
  t.after(() => { if (before === undefined) delete globalThis.document; else globalThis.document = before; });
  globalThis.document = { body: { classList: { contains: (key) => classes.has(key) } } };
  const recorder = () => ({ update(_, o) { this.shown = o.shown; } });
  const a = { ...autoland, path: recorder(), solved: recorder(), panel: { el: { style: {} } }, lens: 42,
    o: { phase: AL_PH.final, toGo: 2800, pad: 1 }, film: { on: true, tick() {}, ways: { see() {} }, tape: { ways: [1] } } };
  const live = (watching) => a.guidance(ctx, { shown: 1 }, { shown: 1 }, watching);
  const both = (expected) => { assert.equal(a.path.shown, expected); assert.equal(a.solved.shown, expected); };
  live(true); both(1);
  classes.add('clear');
  live(true); both(0);
  a.again(ctx); both(0);
  classes.delete('clear');
  a.again(ctx); both(1);
  classes.add('touring');
  live(true); both(0);
  assert.equal(a.panel.el.style.opacity, '0');
  live(false); both(1);
  assert.equal(a.panel.el.style.opacity, '');
});

test('worker requests and open Ring map dimensions agree on the hardware limit without changing any tier', { skip: why }, async () => {
  const { OpenRing, openWork, OPEN_TIERS } = await import('../src/ring-open.js');
  for (const [name, maxTextureSize, width] of [['low', 2048, 2048], ['medium', 4096, 4096], ['high', 4096, 4096], ['medium', 8192, 8192], ['ultra', 0, 8192]]) {
    const q = { ...SETTINGS[name], maxTextureSize };
    const job = openWork(q).find(([task]) => task === 'ringLand');
    const open = new OpenRing(q, [1, 0], { value: 1 });
    assert.equal(open.q.map[0], width);
    assert.deepEqual(open.q.map, job.slice(1));
    assert.equal(OPEN_TIERS[name].map[0], name === 'low' ? 4096 : 8192);
    open.dispose();
  }
});

test('the ship borrows the open Ring skyline only under the walls, at medium and above', { skip: why }, async () => {
  const THREE = await import('three');
  const { craftMaterial, glassMaterial } = await import('../src/craft-skin.js');
  const { deckView } = await import('../src/ring-deck-view.js');
  for (const detail of [0, 1, 2]) {
    const { uniforms, material, textures } = craftMaterial(detail), glass = glassMaterial(uniforms);
    for (const m of [material, glass]) {
      const shader = { ...THREE.ShaderLib.standard, uniforms: {} };
      m.onBeforeCompile(shader);
      assert.equal(shader.uniforms.uCityLine, uniforms.uCityLine);
      assert.equal(m.defines.DETAIL > 0, detail > 0);
      assert.match(shader.fragmentShader, /textureLod\(uCityLine/);
    }
    const skyline = {}, v = (...xyz) => new THREE.Vector3(...xyz);
    const craft = { uniforms, materials: [material, glass], lamps: [] };
    const ctx = { craft, ring: { sunLocal: v(1, 0, 0), open: { skyline }, deck: {} } };
    const c = { at: v(0, 0, 4800), nose: v(1, 0, 0), wing: v(0, 1, 0) };
    const flight = { near: true, h: 200, sc: 3000, cc: 0, c, A: { x: [1, 0, 0], y: [0, 1, 0], z: [0, 0, 1] }, open: true, floods: [0, 1, 0], daylight: 0 };
    deckView.lightCraft(ctx, flight);
    if (detail === 0) assert.equal(uniforms.uCity, undefined);
    else {
      assert.equal(uniforms.uCityLine.value, skyline);
      assert.ok(uniforms.uCity.value.w > 0.99);
      assert.deepEqual(v(2, 3, -4).applyMatrix3(uniforms.uToRing.value).toArray(), [2, 4, 3]);
      deckView.lightCraft(ctx, { ...flight, h: 360 });
      assert.equal(uniforms.uCity.value.w, 0.5);
      for (const change of [{ open: false, sc: 0 }, { h: 450 }, { near: false }]) {
        deckView.lightCraft(ctx, { ...flight, ...change });
        assert.equal(uniforms.uCityLine.value, null);
        assert.equal(uniforms.uCity.value.w, 0);
      }
      ctx.game = { job: { dark: true } };
      deckView.lightCraft(ctx, flight);
      assert.equal(uniforms.uCity.value.w, 0);
    }
    for (const part of [glass, material, ...textures]) part.dispose();
  }
});

test('the trees, fields and lake track the same moving light, isolated by Ring and cleared on departure', { skip: why }, async () => {
  const { Vector3 } = await import('three');
  const { OpenRing } = await import('../src/ring-open.js');
  const { CRAFT_FLOOD, Ground } = await import('../src/ring-ground.js');
  const { Trees } = await import('../src/ring-trees.js');
  const craft = { at: new Vector3(0, 0, 4800), nose: new Vector3(1, 0, 0), wing: new Vector3(0, 1, 0), flood: floodLight(200, 1) };
  let previous;
  for (const tier of Object.values(SETTINGS)) {
    const open = new OpenRing(tier, [1, 0], { value: 1 });
    try {
      const { light, q } = open;
      open.ground = new Ground(light, {}, q, q.level);
      open.trees = new Trees(light, { trees: [null, null] }, q, q.level);
      const trees = open.trees.material, ground = open.ground.material;
      assert.notEqual(trees.uniforms.uFlood, previous);
      previous = trees.uniforms.uFlood;
      for (const key of ['uCraft', 'uNose', 'uFlood']) assert.equal(trees.uniforms[key], ground.uniforms[key]);
      assert.equal(ground.uniforms.uSkyline.value, open.skyline);
      assert.ok(ground.fragmentShader.includes(CRAFT_FLOOD) && trees.vertexShader.includes(CRAFT_FLOOD));
      assert.match(trees.vertexShader, /vFill = [^;]+floodFill\(aFoot/);
      assert.doesNotMatch(trees.fragmentShader, /craftFlood|floodFill/);
      assert.match(ground.fragmentShader, /waterLight\(vPos,[^;]+beam\)/);
      assert.match(ground.fragmentShader, /land \+= albedo \* beam/);
      assert.match(ground.fragmentShader, /windows = wallGlow\(/);
      assert.equal(open.ground.group.children.length, 3);
      assert.equal(open.trees.mesh.geometry.index.count, 6);
      open.update({ craft, t: 1, daylight: 0 });
      assert.deepEqual(trees.uniforms.uFlood.value.toArray(), FLOOD.light);
      craft.at.x += 20;
      open.update({ craft, t: 1.2, daylight: 0 });
      assert.equal(trees.uniforms.uCraft.value.x, craft.at.x);
      open.update({ craft: null, t: 2, daylight: 0 });
      assert.equal(trees.uniforms.uFlood.value.lengthSq(), 0);
    } finally { open.dispose(); }
  }
});

test('the low-tier pool keeps a dark leaf and a bright meadow distinct without clipping their greens', { skip: why }, async () => {
  const { CRAFT_FLOOD } = await import('../src/ring-ground.js');
  const knee = Number(CRAFT_FLOOD.match(/light \/= 1\.0 \+ ([\d.]+) \* max\(light\.r - 1\.0/)?.[1]);
  const strength = (h) => floodAt(h) * FLOOD.land * floodLight(h, 1)[0] / Math.PI;
  assert.ok(knee > 0 && knee < 1);
  for (const h of [200, 140, 100, 50]) {
    const hot = strength(h), visible = hot / (1 + knee * Math.max(hot - 1, 0));
    assert.ok(0.1 * visible > 0.20 && 0.175 * visible < 1);
  }
});
