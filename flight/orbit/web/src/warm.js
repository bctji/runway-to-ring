// What the flight will need, made ready while nobody waits for it. The first time a thing is drawn its shader is compiled, its
// textures and its vertices sent to the card, and until that is done the picture stands still: a few milliseconds a shader on
// some machines, and on Windows, where the browser hands every shader to Direct3D's compiler, a second and more for each of the
// large ones, one after another, for whatever comes into sight together. The Ring coming over the horizon at Mach 1.1 brought
// twenty-three. So everything the page has is gone through here from the first picture on, a little in each frame: its shader is
// asked for ahead and left to the browser's other threads (KHR_parallel_shader_compile), and once that is there the thing
// is drawn once, out of sight, into one pixel of the picture about to be cleared, which sends the rest.
//
// And should something still come into sight before its shader is there, it is left out of the picture until it is, for a frame
// or for fifty: a picture that lacks a thing for a moment, and not one that stops. What the picture cannot be without (the
// Earth) says so (userData.must) and is waited for. Where the browser cannot say whether a shader is ready, nothing is left
// out. MIT.

import * as THREE from 'three';

const quiet = () => {};
export const WARM = {
  ahead: 6,          // shaders asked for and not yet there, at most: the browser compiles on its other threads, and those are few
  lookMs: 700,       // how often the scenes are gone through for things not seen yet
  spareMs: 3,        // a frame's time for this: past it, no second thing
  tiredMs: 9,        // one thing took so long: the next waits
  restMs: 60,        // so long
};

export class Warmer {
  // renderer, and target(): what the frame is drawn into (a render target, or null for the canvas).
  constructor(renderer, target = () => null) {
    this.renderer = renderer;
    this.target = target;
    this.scenes = [];            // { scene, camera, off: things its own hook would do, not wanted here }
    this.known = new WeakMap();  // a thing -> the scenes and materials it has been made ready with
    this.queue = [];
    this.waiting = [];           // asked for: { thing, scene, material }
    this.jobs = [];              // whatever else is to be made ahead, a step at a time (add)
    this.made = 0;
    this.leftOut = 0;            // draws left out for want of a shader, so far
    this.lookedAt = -1e9;
    this.rest = 0;
    this.parallel = Boolean(renderer.extensions.get('KHR_parallel_shader_compile'));
    this.on = false;             // the guard: whether what is not ready is left out
    this.guard();
  }

  // A scene whose things are to be ready before they are in sight, seen by camera.
  watch(scene, camera) {
    if (!this.scenes.some((s) => s.scene === scene)) this.scenes.push({ scene, camera });
  }

  // What is drawn in passes of its own and may be wanted later: [thing, camera, screen], its shaders asked for in their turn.
  also(asides) { for (const [root, camera, screen] of asides) root.traverse((o) => { if (o.material) for (const material of [o.material].flat()) this.queue.push({ thing: o, scene: root, camera, material, screen, aside: true }); }); }

  // A new tier: nearly every shader is another, and the picture is a first one again.
  again() { Object.assign(this, { known: new WeakMap(), queue: [], waiting: [], jobs: [], wanted: null, lookedAt: -1e9 }); }

  // Something to make ahead that is not a thing in a scene yet: step() is called once a frame, at most, until it returns true.
  add(name, step) { if (!this.jobs.some((j) => j.name === name)) this.jobs.push({ name, step }); }

  // Every draw of a watched scene goes by here: one whose shader is still being made is left out.
  guard() {
    const r = this.renderer, draw = r.renderBufferDirect;
    r.renderBufferDirect = (camera, scene, geometry, material, object, group) => {
      if (this.on && this.parallel && scene && !material.userData.must && !this.ready(material) && this.scenes.some((s) => s.scene === scene)) {
        if (!r.properties.get(material).currentProgram) this.ask({ thing: object, scene, camera, material });
        if (!this.ready(material)) { this.leftOut++; return; }
      }
      draw.call(r, camera, scene, geometry, material, object, group);
    };
  }

  // Whether a material has been drawn with, or its shader is there: what has been drawn once needs no asking again.
  ready(material) {
    const p = this.renderer.properties.get(material).currentProgram;
    if (p === undefined) return false;
    if (p.warmReady) return true;
    if (!p.isReady()) return false;
    p.warmReady = true;
    return true;
  }
  // Its shader asked for, for the scene it stands in, and not waited for. aside: it is drawn in a pass of its own, into a target
  // of its own, or, screen, straight to the canvas.
  ask({ thing, scene, camera, aside = false, screen = false }) {
    const r = this.renderer, was = r.getRenderTarget(), children = thing.children;
    thing.children = [];        // the thing alone, and not what hangs on it
    r.setRenderTarget(aside ? (screen ? null : this.anywhere()) : this.target());
    try { r.compile(thing, camera, scene); } finally { thing.children = children; r.setRenderTarget(was); }
  }
  // Some target that is not the canvas: a shader drawn into one is written another way than one for the screen.
  anywhere() { return this.spare || (this.spare = new THREE.WebGLRenderTarget(1, 1, { depthBuffer: false })); }

  // The first picture. All it takes is asked for at once, so that a browser that compiles on other threads does it side by
  // side, and then asked after; true when it is all there. asides: what is drawn in passes of its own, [thing, camera, screen].
  first(asides = []) {
    if (!this.wanted) {
      this.look();
      const now = this.queue.filter((w) => w.shown), later = this.queue.filter((w) => !w.shown);
      this.queue = later;
      for (const [root, camera, screen] of asides) root.traverse((o) => { if (o.material) for (const material of [o.material].flat()) now.push({ thing: o, scene: root, camera, material, screen, aside: true }); });
      for (const w of now) this.ask(w);
      this.wanted = now;
    }
    if (!this.parallel) return true;                          // nobody to ask: it is waited for as it is drawn
    this.wanted = this.wanted.filter((w) => !this.ready(w.material));
    return this.wanted.length === 0;
  }

  // The scenes gone through: what is new in them joins the queue, what is in sight first.
  look() {
    for (const { scene, camera } of this.scenes) {
      const seen = [], unseen = [];       // in sight now, and not
      const go = (o, shown) => {
        shown = shown && o.visible;
        if ((o.isMesh || o.isPoints || o.isLine) && o.geometry) for (const material of [o.material].flat()) {
          if (!material || material.userData.cold) continue;
          let by = this.known.get(o);
          if (!by) this.known.set(o, by = new Map());
          if (by.get(scene) === material) continue;
          by.set(scene, material);
          (shown ? seen : unseen).push({ thing: o, scene, camera, material, shown });
        }
        for (const c of o.children) go(c, shown);
      };
      go(scene, true);
      this.queue.push(...seen, ...unseen);
    }
  }

  get left() { return this.queue.length + this.waiting.length + this.jobs.length; }

  // Once a frame, before the picture is begun (its target is cleared after). now: ms.
  step(now) {
    if (now < this.rest) return;
    if (now - this.lookedAt > WARM.lookMs) { this.lookedAt = now; this.look(); }
    const from = performance.now(), spent = () => performance.now() - from;
    // what has its shader now is drawn once, out of sight
    const k = this.waiting.findIndex((w) => this.ready(w.material) && (w.thing.userData.needs || []).every((m) => this.ready(m)));   // needs: materials of the passes it draws of itself
    if (k >= 0) {
      const [w] = this.waiting.splice(k, 1);
      if (!w.aside) this.draw(w);
      this.made++;
    }
    // (one that is there, and waits for what it needs, holds up no other: it might be what it waits for)
    while (this.queue.length && this.waiting.filter((x) => !this.parallel || !this.ready(x.material)).length < (this.parallel ? WARM.ahead : 3) && spent() < WARM.spareMs) {
      const w = this.queue.shift();
      if (!w.aside && !w.thing.parent) continue;   // taken away since
      this.ask(w);
      this.waiting.push(w);
    }
    if (this.jobs.length && spent() < WARM.spareMs) { const j = this.jobs.shift(); if (j.step() !== true) this.jobs.push(j); }   // turn and turn about
    if (spent() > WARM.tiredMs) this.rest = now + WARM.restMs;
  }

  // One thing of a scene drawn alone into one pixel of the frame's own target: its vertices, its textures and its place in
  // the card's own bookkeeping, sent.
  draw({ thing, scene, camera }) {
    const r = this.renderer, path = [], put = [];
    for (let o = thing; o; o = o.parent) path.push(o);
    if (path[path.length - 1] !== scene) return;               // it stands in another scene now, and is made ready there
    const show = (o, visible) => { if (o.visible !== visible) { put.push([o, o.visible]); o.visible = visible; } };
    for (let i = path.length - 1; i > 0; i--) for (const c of path[i].children) if (c !== path[i - 1] && !c.isLight) show(c, false);
    for (const o of path) show(o, true);
    for (const c of thing.children) show(c, false);
    const culled = thing.frustumCulled, hook = scene.onBeforeRender, world = scene.matrixWorldAutoUpdate, shadows = r.shadowMap.autoUpdate, was = r.getRenderTarget(), target = this.target(), on = this.on;
    const cut = target || r, size = new THREE.Vector4(), test = target ? target.scissorTest : r.getScissorTest();
    if (target) size.copy(target.scissor); else r.getScissor(size);
    thing.frustumCulled = false;
    scene.onBeforeRender = quiet;
    scene.matrixWorldAutoUpdate = false;
    if (!thing.castShadow) r.shadowMap.autoUpdate = false;
    this.on = false;
    try {
      if (target) { target.scissor.set(0, 0, 1, 1); target.scissorTest = true; } else { r.setScissor(0, 0, 1, 1); r.setScissorTest(true); }
      r.setRenderTarget(target);
      r.render(scene, camera);
    } finally {
      if (target) { target.scissor.copy(size); target.scissorTest = test; } else { cut.setScissor(size); cut.setScissorTest(test); }
      r.setRenderTarget(was);
      this.on = on;
      r.shadowMap.autoUpdate = shadows;
      scene.matrixWorldAutoUpdate = world;
      scene.onBeforeRender = hook;
      thing.frustumCulled = culled;
      for (const [o, v] of put) o.visible = v;
    }
  }

  // For the frame meter and the tests.
  describe() { return { left: this.left, made: this.made, waiting: this.waiting.length, leftOut: this.leftOut, parallel: this.parallel }; }
}
