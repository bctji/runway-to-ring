// The effects in the built page: at every tier every shader of theirs compiles, seen from outside and from within, which
// a flight that never pulls hard or never comes home would not show; and flown, the drive lights, the trail is laid, the
// wing pulled hard streams, an entry burns, and in a frame that is not the flight's nothing bends the light. Build first
// (tools/build.mjs). Skipped without a built page or without Playwright and its Chromium. MIT.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const page = new URL('../../build-web/index.html', import.meta.url);
let chromium = null;
try { ({ chromium } = require('playwright')); } catch { /* not installed here */ }
const why = !existsSync(fileURLToPath(page)) ? 'no built page: run tools/build.mjs' : !chromium ? 'Playwright is not installed' : false;
const ARGS = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'];

async function open(browser, query) {
  const p = await browser.newPage({ viewport: { width: 160, height: 90 } }), said = [];
  p.on('pageerror', (e) => said.push(e.message));
  p.on('console', (m) => { if (m.type() === 'error' || /THREE\./.test(m.text())) said.push(m.text().slice(0, 700)); });
  await p.goto(`${page.href}?res=fixed&${query}`, { timeout: 300000 });
  await p.waitForFunction(() => window.orbitSketch || /^Failed/.test((document.querySelector('#status') || {}).textContent || ''), null, { timeout: 300000 });
  await p.evaluate(() => {
    const o = window.orbitSketch;
    Object.defineProperty(o.state, 'debt', { get: () => 0, set: () => {} });   // the flight goes when the test says
    window.frame_ = () => new Promise((d) => requestAnimationFrame(() => requestAnimationFrame(d)));
    window.fly = async (seconds, k = 2) => { for (let i = 0; i < Math.round((seconds * 50) / k); i++) { o.core.step(k); await new Promise((d) => requestAnimationFrame(d)); } };
  });
  return { p, said };
}

test('every effect\'s shader compiles at every tier, from outside and from within', { skip: why, timeout: 900000 }, async () => {
  const browser = await chromium.launch({ args: ARGS });
  try {
    for (const q of ['low', 'medium', 'high', 'ultra']) {
      const { p, said } = await open(browser, `q=${q}&at=30`);
      const drawn = await p.evaluate(async () => {
        const o = window.orbitSketch, fx = o.ctx.fx, names = [];
        await window.frame_();
        for (const [name, part] of Object.entries(fx.parts)) {
          if (!part) continue;
          const all = part.volume ? [part.volume.outside, part.volume.inside] : [part.mesh.material];
          for (const m of all) {   // drawn on its own into nothing much: what is asked is whether it compiles
            const scene = part.mesh.parent, was = part.mesh.material, v = part.mesh.visible;
            part.mesh.material = m;
            Object.defineProperty(part.mesh, 'visible', { get: () => true, set: () => {}, configurable: true });
            o.renderer.compile(scene, o.ctx.camera);
            await window.frame_();
            Object.defineProperty(part.mesh, 'visible', { value: v, writable: true, configurable: true, enumerable: true });
            part.mesh.material = was;
            names.push(name);
          }
        }
        return names;
      });
      assert.deepEqual(said, [], `at ${q}, having drawn ${drawn}`);
      assert.ok(drawn.length >= (q === 'low' ? 9 : 11), `${q}: ${drawn}`);
      await p.close();
    }
  } finally {
    await browser.close();
  }
});

test('flown, the effects come when the flight calls for them and go when it does not', { skip: why, timeout: 900000 }, async () => {
  const browser = await chromium.launch({ args: ARGS });
  const now = (p) => p.evaluate(async () => {
    await window.frame_();
    const o = window.orbitSketch, f = o.ctx.fx, out = { t: o.core.s.t, bent: o.pipeline.output.material.uniforms.uBent.value, skinMeshes: 0 };
    for (const [k, v] of Object.entries(f.parts)) out[k] = Boolean(v && v.mesh.visible);
    o.craft.body.traverse((m) => { if (m.isSkinnedMesh) out.skinMeshes++; });
    out.trail = f.trails[0].points.length;
    out.gear = o.craft.state.gear;
    out.tiles = f.skin[2];
    out.elevon = [...o.craft.state.elevon];
    return out;
  });
  // the share of the picture that is black to the bit: by day nothing is, but what some sum has made not a number
  const black = (p) => p.evaluate(async () => {
    const o = window.orbitSketch, pipe = o.pipeline, gl = o.renderer.getContext(), was = pipe.render;
    let n = -1;
    pipe.render = function render(draw) {
      was.call(this, draw);
      const W = o.renderer.domElement.width, H = o.renderer.domElement.height, px = new Uint8Array(4 * W * H);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, px);
      n = 0;
      for (let i = 0; i < px.length; i += 4) if (px[i] + px[i + 1] + px[i + 2] === 0) n++;
      n /= W * H;
    };
    await window.frame_();
    delete pipe.render;
    return n;
  });
  try {
    const { p, said } = await open(browser, 'q=medium');
    let s = await now(p);
    assert.ok(!s.plumes && !s.sheath && !s.mist && !s.ports && s.bent === 0 && s.gear === 1, `waiting on the runway: ${JSON.stringify(s)}`);
    assert.equal(s.skinMeshes, 1, 'the whole craft is one mesh');
    await p.evaluate(() => { window.orbitSketch.core.step(1400); });
    s = await now(p);
    assert.ok(s.plumes && s.haze && s.bent === 1 && !s.sheath, `on the roll: ${JSON.stringify(s)}`);
    await p.evaluate(async () => { const o = window.orbitSketch; while (o.core.s.t < 101) o.core.step(50); await window.fly(4, 10); });
    s = await now(p);
    assert.ok(s.gear === 0 && s.trail > 8 && s.ribbons, `a trail at 10 km: ${JSON.stringify(s)}`);
    // the flyby: its own lens and its own place, and the chase camera's own again after it
    const lens = await p.evaluate(async () => {
      const o = window.orbitSketch, v = o.ctx.VIEWS.indexOf('flyby'), out = {};
      o.state.view = v;
      await window.fly(1.5, 1);
      out.fov = o.ctx.camera.fov; out.far = o.craft.group.position.length();
      o.state.view = 0;
      await window.frame_();
      out.back = o.ctx.camera.fov; out.chase = o.craft.group.position.length();
      return out;
    });
    assert.ok(lens.fov < 50 && lens.far > 60 && lens.back === 60 && Math.abs(lens.chase - 70) < 8, JSON.stringify(lens));
    await p.evaluate(async () => { const o = window.orbitSketch; while (o.core.s.t < 330) o.core.step(100); await window.frame_(); });
    s = await now(p);
    assert.ok(s.plumes && s.bent === 0 && !s.mist && s.trail === 0, `above the air: ${JSON.stringify(s)}`);
    assert.deepEqual(said, []);
    await p.close();
    // the wing pulled hard in damp air
    const b = await open(browser, 'q=medium&at=66');
    await b.p.evaluate(async () => {
      const o = window.orbitSketch;
      o.core.auto(0);
      for (let i = 0; i < 40; i++) {   // the stick held back against the page, which reads its own each frame
        o.core.controls({ pitch: 1, roll: 0, yaw: 0, throttle: 1, tx: 0, ty: 0, tz: 0, gear: false, brake: 0 });
        o.core.step(2);
        await new Promise((d) => requestAnimationFrame(d));
      }
    });
    s = await now(b.p);
    assert.ok(s.mist && s.ribbons, `pulled hard: ${JSON.stringify(s)}`);
    const dark = await black(b.p);
    assert.ok(dark >= 0 && dark < 0.002, `${(100 * dark).toFixed(1)} % of the picture through the mist is black: something in it is not a number`);
    assert.deepEqual(b.said, []);
    await b.p.close();
    // coming home
    const c = await open(browser, 'q=low&at=775');
    await c.p.evaluate(() => { const o = window.orbitSketch; o.command('return'); while (!(o.core.ret.phase >= 5 && o.core.ret.heat > 330000)) o.core.step(50); });
    s = await now(c.p);
    assert.ok(s.sheath && !s.plumes && s.tiles > 1000, `the entry: ${JSON.stringify(s)}`);
    await c.p.evaluate(() => { const o = window.orbitSketch; while (o.core.s.alt > 20000) o.core.step(50); });
    s = await now(c.p);
    assert.ok(!s.sheath && s.tiles < 700, `below it: ${JSON.stringify(s)}`);
    assert.deepEqual(c.said, []);
  } finally {
    await browser.close();
  }
});

test('a crash is more than a stop, on the ground and on the Ring\'s deck, from outside and from the seat, and a start again clears it', { skip: why, timeout: 900000 }, async () => {
  const browser = await chromium.launch({ args: ARGS });
  try {
    const { p, said } = await open(browser, 'q=low&guard=off');   // nor the guard to save it
    // struck: by hand, with these controls, from this start point
    const strike = (scene, hands) => p.evaluate(async ([scene, hands]) => {
      const o = window.orbitSketch, F = o.ctx.fx, H = { pitch: 0, roll: 0, yaw: 0, throttle: 0, tx: 0, ty: 0, tz: 0, gear: false, brake: 0, ...hands };
      o.command(`scene-${scene}`); await window.frame_();
      const clear = F.crash === null && o.craft.state.wreck === null;
      o.core.auto(0);
      o.core.sas(0);   // no hold to catch it
      let last = 1e9;
      for (let i = 0; i < 2500 && !(o.core.s.crashed > 0); i++) {
        Object.assign(o.ctx.input.hands, H); o.core.controls(H);
        const h = scene === 'hover' ? o.core.ringAir.height : o.core.s.alt;
        o.core.step(h > 60 ? 10 : 1);
        if (h < 60) await new Promise((d) => requestAnimationFrame(d));
        last = h;
      }
      const crashed = o.core.s.crashed;
      for (let i = 0; i < 25; i++) { o.core.step(5); await new Promise((d) => requestAnimationFrame(d)); }
      const c = F.crash, at = [o.ctx.P[0], o.ctx.P[1]];
      const out = { clear, crashed, last, seen: Boolean(c), pieces: c ? c.run.bodies.length : 0, blow: c ? c.run.blow : 0, floor: Boolean(c && c.floor), air: c ? c.air : -1, wreck: o.craft.state.wreck !== null, smoke: (scene === 'hover' ? F.parts.spray : F.parts.smoke).mesh.visible, jets: F.parts.plumes.mesh.visible };
      o.state.view = o.ctx.VIEWS.indexOf('cockpit');   // the crew's seat goes with the cabin
      for (let i = 0; i < 8; i++) { o.core.step(5); await new Promise((d) => requestAnimationFrame(d)); }
      out.eye = Math.hypot(...o.ctx.cam.map((v, k) => v - o.ctx.P[k])) - Math.hypot(10.5, 1.45);
      o.state.view = 0;
      await window.frame_();
      out.went = scene === 'hover' ? 0 : Math.hypot(o.ctx.P[0] - at[0], o.ctx.P[1] - at[1]);
      return out;
    }, [scene, hands]);
    const ground = await strike('final', { pitch: -0.25 });
    assert.ok(ground.clear && ground.crashed === 1 && ground.seen && ground.wreck, JSON.stringify(ground));
    assert.ok(ground.pieces >= 6 && ground.floor && ground.air > 0.9 && ground.smoke && !ground.jets, JSON.stringify(ground));
    assert.ok(ground.went < 0.05, `the wreck slides away over the ground: ${ground.went.toFixed(1)} m in a second`);
    assert.ok(Number.isFinite(ground.eye) && Math.abs(ground.eye) > 0.5, 'the seat stays where the craft struck and not with the cabin');
    const deck = await strike('hover', { gear: true });
    assert.ok(deck.clear && deck.crashed === 1 && deck.seen && deck.pieces >= 2 && deck.floor && deck.air > 0.8, `dropped on the deck: ${JSON.stringify(deck)}`);
    assert.ok(deck.blow > 14 && deck.blow < 19, `twenty metres' fall is ${deck.blow.toFixed(1)} m/s, not the 17 it comes down at`);
    const after = await p.evaluate(async () => { const o = window.orbitSketch; o.command('reset'); await window.frame_(); return { crash: o.ctx.fx.crash === null, whole: o.craft.state.wreck === null, soot: o.craft.uniforms.uChar.value }; });
    assert.deepEqual(after, { crash: true, whole: true, soot: 0 });
    assert.deepEqual(said, []);
  } finally {
    await browser.close();
  }
});
