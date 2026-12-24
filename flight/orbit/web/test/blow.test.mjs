// The blast wave's pass (pipeline-blow.js). In numbers: light is turned most along a shell's rim and not at all through its
// middle, and a blow is over in a tenth of a second. On the page, at low and at medium: nothing asked for costs nothing and
// changes nothing, to the bit; what is asked for is there for its frame and no longer; a shell's rim is where a sphere's edge
// is seen; what is under the ground is not seen; and an eye the shell has gone over sees no rim. MIT.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { BLOW_LASTS, graze, kick } from '../src/fx-math.js';

test('a shell turns light most at its rim, not at all through its middle, and soon nothing outside', () => {
  const r = 120, w = 3;
  assert.ok(graze(0, r, w) < 1e-4 && graze(r, r, w) === 1);
  let was = 0;
  for (let b = 0; b <= r; b += 1) { const g = graze(b, r, w); assert.ok(g >= was, `it turns light less at ${b} m than further in`); was = g; }
  assert.ok(graze(r + 2 * w, r, w) < 0.01);
});

test('a blow is hardest as it lands, all but gone in 0.12 s, and nothing before or after', () => {
  const k0 = kick(0);
  for (const k of ['smear', 'lift']) { let was = Infinity; for (let a = 0; a <= BLOW_LASTS; a += 0.01) { const v = kick(a)[k]; assert.ok(v <= was && v >= 0); was = v; } }
  assert.ok(kick(0.12).smear < 0.1 * k0.smear && kick(0.12).lift < 0.1 * k0.lift);
  for (const a of [-0.01, BLOW_LASTS + 0.01]) assert.deepEqual(kick(a), { throw_: 0, smear: 0, lift: 0 });
  assert.ok(Math.abs(kick(BLOW_LASTS).throw_) < 0.001, 'it stops with a jump');
});

const require = createRequire(import.meta.url), PAGE = fileURLToPath(new URL('../../build-web/index.html', import.meta.url));
const chromium = (() => { for (const m of ['playwright', process.env.NODE_PATH && `${process.env.NODE_PATH}/playwright`]) try { return require(m).chromium; } catch { /* the next */ } return null; })();
const why = !chromium ? 'no playwright here' : !existsSync(PAGE) ? 'no page built' : false;

test('on the page: free and unseen until asked for, one pass when it is, the rim where a sphere\'s edge is seen', { skip: why, timeout: 300000 }, async () => {
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  try {
    await Promise.all(['low', 'medium'].map(async (tier) => {
      const p = await browser.newPage({ viewport: { width: 640, height: 360 } }), errors = [];
      p.on('pageerror', (e) => errors.push(e.message));
      await p.goto(`${pathToFileURL(PAGE)}?q=${tier}&res=fixed&at=95`);
      await p.waitForFunction(() => window.orbitSketch, null, { timeout: 120000 });
      const got = await p.evaluate(async () => {
        const o = window.orbitSketch, pipe = o.ctx.pipeline, gl = o.renderer.getContext(), frame = () => new Promise((d) => requestAnimationFrame(d));
        o.state.warp = 0;
        Object.assign(o.ctx.input.look, { az: 0.4, el: 0.25, dist: 70 });
        for (let i = 0; i < 4; i++) await frame();
        // one picture drawn over and over: the scenes of one frame, with whatever is asked for of the pass
        let drawn = null;
        const was = pipe.render.bind(pipe);
        pipe.render = (draw) => { drawn = draw; was(draw); };
        await frame();
        pipe.render = was;
        const c = o.ctx.camera, W = o.renderer.domElement.width, H = o.renderer.domElement.height;
        const shot = (ask = {}) => {
          Object.assign(pipe, ask, { eye: c });
          pipe.render(drawn);
          gl.bindFramebuffer(gl.FRAMEBUFFER, null);
          const px = new Uint8Array(4 * W * H);
          gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, px);
          return { px, calls: o.renderer.info.render.calls };
        };
        const apart = (a, b) => { const d = new Float32Array(W * H); let most = 0; for (let i = 0; i < W * H; i++) { d[i] = Math.abs(a.px[4 * i] - b.px[4 * i]) + Math.abs(a.px[4 * i + 1] - b.px[4 * i + 1]) + Math.abs(a.px[4 * i + 2] - b.px[4 * i + 2]); most = Math.max(most, d[i]); } return { d, most }; };
        shot();
        const plain = shot(), again = shot(), before = { wrung: pipe.wrung === null, blown: pipe.blown === null };
        // a shell straight ahead, its middle 300 m off and 100 m in radius: seen, its edge is asin(1 / 3) from the picture's middle
        const V = o.ctx.camera.position.constructor, ahead = new V(0, 0, -300).applyQuaternion(c.quaternion).toArray(), up = new V(0, 1, 0).applyQuaternion(c.quaternion).toArray();
        const shell = { c: ahead, r: 100, k: 1, w: 3 }, on = shot({ shells: [shell] }), after = shot();
        const high = Math.tan((c.fov * Math.PI) / 360), edge = Math.tan(Math.asin(100 / 300)) / high, d = apart(plain, on).d, at = (x, y) => d[Math.floor((y * 0.5 + 0.5) * H) * W + Math.floor(((x * H) / W * 0.5 + 0.5) * W)];
        // out along sixteen ways from the middle: how far off the last of the change is, in shares of half the height
        const rims = [];
        for (let k = 0; k < 16; k++) { const a = (k * Math.PI) / 8; let where = 0; for (let r = 0.1; r < 0.97; r += 0.004) if (at(r * Math.cos(a), r * Math.sin(a)) > 24) where = r; rims.push(where); }
        let outside = 0;
        for (let k = 0; k < 64; k++) { const a = (k * Math.PI) / 32; outside = Math.max(outside, at(1.3 * edge * Math.cos(a), 1.3 * edge * Math.sin(a) * 0.9)); }
        // the ground laid level with the eye, its up the picture's: the lower half of the shell is under it
        const half = apart(plain, shot({ shells: [shell], ground: { up, h: 0.001 } })).d;
        let below = 0, above = 0;
        for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (y < H / 2 - 12) below = Math.max(below, half[y * W + x]); else if (y > H / 2 + 12) above = Math.max(above, half[y * W + x]);
        const inside = apart(plain, shot({ shells: [{ c: [0, 0, 0], r: 100, k: 1, w: 3 }] })).most;
        const blow = apart(plain, shot({ blow: { x: 0, y: 0, age: 0.02, k: 1 } })).most, over = apart(plain, shot({ blow: { x: 0, y: 0, age: 0.6, k: 1 } })).most;
        return { same: apart(plain, again).most, before, calls: [plain.calls, on.calls, after.calls], after: apart(plain, after).most, edge, rims, outside, below, above, inside, blow, over };
      });
      assert.deepEqual(errors, []);
      assert.equal(got.same, 0, `${tier}: one frame drawn twice is not the same picture, and this test can say nothing`);
      assert.deepEqual(got.before, { wrung: true, blown: true }, `${tier}: it has made something before anything was asked for`);
      assert.deepEqual([got.calls[1] - got.calls[0], got.calls[2] - got.calls[0], got.after], [1, 0, 0], `${tier}: one pass more while it is asked for, and then as if it had never been`);
      for (const where of got.rims) assert.ok(Math.abs(where - got.edge) < 0.045, `${tier}: the shell ends at ${where.toFixed(3)} of half the height, where a sphere's edge is seen at ${got.edge.toFixed(3)}`);
      assert.ok(got.outside <= 3, `${tier}: the picture is changed by ${got.outside} well outside the shell`);
      assert.ok(got.above > 60 && got.below <= 3, `${tier}: under the ground it changes the picture by ${got.below}, over it by ${got.above}`);
      assert.ok(got.inside < 45, `${tier}: from its very middle a shell still draws a line, ${got.inside}`);
      assert.ok(got.blow > 60 && got.over === 0, `${tier}: a blow changes the picture by ${got.blow}, and once over by ${got.over}`);
      await p.close();
    }));
  } finally { await browser.close().catch(() => {}); }
});
