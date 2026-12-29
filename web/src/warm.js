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

const quiet = () => {}, CAST = [THREE.BackSide, THREE.FrontSide, THREE.DoubleSide];   // the side of a thing that throws its shadow, by the side that is drawn
export const WARM = {
  ahead: 6,          // shaders asked for and not yet there, at most: the browser compiles on its other threads, and those are few
  lookMs: 700,       // how often the scenes are gone through for things not seen yet
  spareMs: 3,        // a frame's time for this: past it, no second thing
  hastyMs: 4,        // and for what comes into sight unasked for
  tiredMs: 9,        // one thing took so long: the next waits
  restMs: 60,        // so long
};

// Something made in steps, and once: ahead() is the steps, for whoever has time for one now and then (features.js, ahead), and null
// when they are all done; now() runs through whatever of them is left. make: a generator function.
export function inSteps(make) {
  let steps = null, done = false;
  const begun = (ctx) => (steps ||= (function* () { yield* make(ctx); done = true; })());
  return { ahead: (ctx) => (done ? null : begun(ctx)), now(ctx) { if (!done) for (const step of begun(ctx)) void step; }, get done() { return done; }, again() { steps = null; done = false; } };
}

// Whether a thing is drawn at all: it has a material, and a shape with something in it. (One whose shape is still to come would be
// asked for as another shader than it is drawn with.)
const DRAWN = (o) => { if (o.material && o.geometry) for (const k in o.geometry.attributes) return Boolean(k); return false; };
// What three.js has another shader for, though the material is the same.
const KIND = (o) => (o.isInstancedMesh ? 1 : 0) + (o.isInstancedMesh && o.instanceColor ? 2 : 0) + (o.isSkinnedMesh ? 4 : 0) + (o.isBatchedMesh ? 8 : 0);

export class Warmer {
  // renderer, and target(): what the frame is drawn into (a render target, or null for the canvas).
  constructor(renderer, target = () => null) {
    this.renderer = renderer;
    this.target = target;
    this.asked = new WeakMap();  // a material -> for each kind of thing it is on (KIND), what was asked for: { version, there }
    this.scenes = [];            // { scene, camera, drawn }: those whose things are looked after
    this.known = new WeakMap();  // a thing -> the scenes and materials it has been made ready with
    this.queue = [];
    this.waiting = [];           // asked for: { thing, scene, material }
    this.jobs = [];              // whatever else is to be made ahead, a step at a time (add)
    this.casts = new Map();      // a kind of thing that throws a shadow -> the shader it does it with (cast)
    this.made = 0;
    this.leftOut = 0;            // draws left out for want of a shader, so far
    this.lookedAt = -1e9;
    this.rest = 0;
    this.hastyMs = 0;
    this.took = 0;               // ms of the frame at hand this had
    this.parallel = renderer.extensions.has('KHR_parallel_shader_compile');
    this.on = false;             // the guard: whether what is not ready is left out
    this.guard();
  }

  // A scene whose things are to be ready before they are in sight, seen by camera; drawn(): whether the tier draws it at all.
  watch(scene, camera, drawn = null) {
    if (!this.scenes.some((s) => s.scene === scene)) this.scenes.push({ scene, camera, drawn });
  }
  unwatch(scene) {
    this.scenes = this.scenes.filter((s) => s.scene !== scene);
    for (const key of ['queue', 'waiting', 'wanted']) if (this[key]) this[key] = this[key].filter(w => {
      if (w.scene !== scene) return true;
      this.known.get(w.thing)?.delete(scene);
      return false;
    });
  }

  // A film can retire a mesh, a whole subtree, or just the material on it
  // between compile and upload. Never warm a new owner via an old request.
  current({ thing, scene, material }) {
    const m = thing.material;
    if (m === material || (Array.isArray(m) && m.includes(material))) {
      for (let p = thing; p; p = p.parent) if (p === scene) return true;
    }
    this.known.get(thing)?.get(scene)?.delete(material);
    return false;
  }

  // What is drawn in passes of its own and may be wanted later: [thing, camera, screen], its shaders asked for in their turn.
  also(asides) { for (const [root, camera, screen] of asides) root.traverse((o) => { if (o.material) for (const material of [o.material].flat()) this.queue.push({ thing: o, scene: root, camera, material, screen, aside: true }); }); }

  // A new tier: nearly every shader is another, and the picture is a first one again.
  again() { Object.assign(this, { asked: new WeakMap(), known: new WeakMap(), queue: [], waiting: [], jobs: [], casts: new Map(), wanted: null, lookedAt: -1e9, on: false }); }
  // Somewhere else at once: what comes into sight there is waited for as the first picture is, and not left out.
  cut() { this.wanted = null; }

  // Something to make ahead that is not a thing in a scene yet: step() is called once a frame, at most, until it returns true.
  add(name, step) { if (!this.jobs.some((j) => j.name === name)) this.jobs.push({ name, step }); }

  // Every draw of a watched scene goes by here: one whose shader is still being made is left out.
  guard() {
    const r = this.renderer, draw = r.renderBufferDirect;
    r.renderBufferDirect = (camera, scene, geometry, material, object, group) => {
      if (this.on && this.parallel) {
        if (scene === null && material.isMeshDepthMaterial) { if (!this.ready(this.cast(object, material), object)) { this.leftOut++; return; } }   // no shadow yet
        else if (scene && !material.userData.must && !this.fit(material, object) && this.scenes.some((s) => s.scene === scene)) {
          const e = this.asked.get(material)?.[KIND(object)];
          if (!(e && this.fresh(e, material)) && this.hastyMs < WARM.hastyMs) { const from = performance.now(); this.ask({ thing: object, scene, camera }); this.hastyMs += performance.now() - from; }
          if (!this.fit(material, object)) { this.leftOut++; return; }
        }
      }
      draw.call(r, camera, scene, geometry, material, object, group);
    };
  }

  // Whether the shader of a material is there, for such a thing as this; or, with no thing, whichever was asked for last.
  ready(material, thing = null) {
    const by = this.asked.get(material), e = by && (thing ? by[KIND(thing)] : by.last);
    if (!e || !this.fresh(e, material)) return false;
    // Three deletes the map on dispose. Even a ready material can later
    // reacquire a different map at the same material.version.
    const programs = this.renderer.properties.get(material).programs;
    if (!programs || programs !== by.programs) {
      this.asked.set(material, null); // schedule even previously known meshes on reuse
      return false;
    }
    if (!e.there) { e.there = true; for (const program of programs.values()) if (!program.isReady()) e.there = false; }
    return e.there;
  }
  // And whatever the thing draws of itself first, in passes of its own (userData.needs: their materials).
  fit(material, thing) {
    if (!this.ready(material, thing)) return false;
    const needs = thing.userData.needs;
    if (needs) for (const m of needs) if (!this.ready(m)) return false;
    return true;
  }
  // Whether that was asked of the material as it is now. (three.js draws a see-through thing of two sides in two passes, and marks its
  // material as changed for each of them, every time: that is no change.)
  fresh(e, material) { return e.version === material.version || e.twice; }
  // The shader a thing throws its shadow with, asked for when first met. three.js draws every shadow with one material of its own,
  // set to each thing's side, picture and holes in turn, and has a shader for each kind of thing it meets so: here a stand-in for
  // each kind asks for the same one, in a scene lit as that thing's is and with no haze, as the pass itself has none.
  cast(thing, material) {
    const kind = KIND(thing) + 16 * material.side + (material.map ? 64 : 0) + (material.alphaMap ? 128 : 0) + (material.alphaTest > 0 ? 256 : 0) + (material.displacementMap ? 512 : 0) + (thing.geometry.attributes.normal ? 1024 : 0);
    let stand = this.casts.get(kind);
    if (!stand) {
      this.casts.set(kind, stand = material.clone());
      let scene = thing;
      while (scene.parent) scene = scene.parent;
      const was = thing.material, fog = scene.fog;
      thing.material = stand;
      scene.fog = null;
      try { this.ask({ thing, scene, camera: this.scenes[0].camera, aside: true }); } finally { thing.material = was; scene.fog = fog; }
    }
    return stand;
  }
  // Its shader asked for, for the scene it stands in, and not waited for. aside: it is drawn in a pass of its own, into a target
  // of its own, or, screen, straight to the canvas.
  ask({ thing, scene, camera, aside = false, screen = false }) {
    const r = this.renderer, was = r.getRenderTarget(), children = thing.children;
    thing.children = [];        // the thing alone, and not what hangs on it
    r.setRenderTarget(aside ? (screen ? null : this.anywhere()) : this.target());
    try { r.compile(thing, camera, scene); } finally { thing.children = children; r.setRenderTarget(was); }
    for (const material of [thing.material].flat()) {
      const programs = r.properties.get(material).programs;
      if (!programs) continue;
      let by = this.asked.get(material);
      if (by?.programs !== programs) this.asked.set(material, by = { programs });
      by.last = by[KIND(thing)] = { version: material.version, there: false, twice: material.transparent && material.side === THREE.DoubleSide && !material.forceSinglePass };
    }
  }
  // Some target that is not the canvas: a shader drawn into one is written another way than one for the screen.
  anywhere() { return this.spare || (this.spare = new THREE.WebGLRenderTarget(1, 1, { depthBuffer: false })); }

  // The first picture, and the first from somewhere else. All that is in sight and has no shader yet is asked for at once, so that a
  // browser that compiles on other threads does it side by side, and then asked after; true when it is all there. asides: what is
  // drawn in passes of its own, [thing, camera, screen].
  first(asides = []) {
    if (!this.wanted) {
      this.look();
      const now = this.wanted = [], want = (w) => { if (!this.ready(w.material, w.thing)) { this.ask(w); now.push(w); } };
      const go = (thing, scene, camera, more) => {
        if (!thing.visible) return;
        if (DRAWN(thing)) for (const material of [thing.material].flat()) if (!material.userData.cold) want({ thing, scene, camera, material, ...more });
        for (const c of thing.children) go(c, scene, camera, more);
      };
      for (const { scene, camera, drawn } of this.scenes) if (!drawn || drawn()) go(scene, scene, camera, {});
      for (const [root, camera, screen] of asides) go(root, root, camera, { screen, aside: true });
    }
    if (!this.parallel) return true;                          // nobody to ask: it is waited for as it is drawn
    const pending = [];
    for (const w of this.wanted) {
      const live = this.current(w);
      if (live && this.ready(w.material, w.thing)) continue;
      if (!live || !this.asked.get(w.material)?.[KIND(w.thing)]) {
        this.wanted = null; // rescan the live scene, including any replacement, on the next frame
        return false;
      }
      pending.push(w);
    }
    this.wanted = pending;
    return this.wanted.length === 0 && [...this.casts.values()].every((m) => this.ready(m));
  }

  // The scenes gone through: what is new in them joins the queue, what is in sight first.
  look() {
    for (const { scene, camera, drawn } of this.scenes) {
      if (drawn && !drawn()) continue;
      const required = [], seen = [], unseen = [];       // in sight now, and not
      const go = (o, shown) => {
        shown = shown && o.visible;
        if (DRAWN(o)) for (const material of [o.material].flat()) {
          if (!material || material.userData.cold) continue;
          let by = this.known.get(o);
          if (!by) this.known.set(o, by = new Map());
          if (!by.has(scene)) by.set(scene, new Map());
          const request = this.asked.get(material), e = request?.[KIND(o)];
          if (request !== null && by.get(scene).has(material) && (by.get(scene).get(material) === material.version || (e && this.fresh(e, material)))) continue;
          by.get(scene).set(material, material.version);
          if (o.castShadow && this.parallel && this.renderer.shadowMap.enabled && scene.children.some((l) => l.isDirectionalLight && l.castShadow)) this.cast(o, o.customDepthMaterial || new THREE.MeshDepthMaterial({ side: material.shadowSide ?? CAST[material.side], map: material.map, alphaMap: material.alphaMap, alphaTest: material.alphaTest, displacementMap: material.displacementMap }));
          (material.userData.must ? required : shown ? seen : unseen).push({ thing: o, scene, camera, material, shown });
        }
        for (const c of o.children) go(c, shown);
      };
      go(scene, true);
      // Give the opaque shell a head start even before it comes into view.
      if(required.length)this.queue.unshift(...required);
      this.queue.push(...seen, ...unseen);
    }
  }

  // Whether everything that hangs on these has its shader. What the scenes have not been gone through for since is asked for next.
  whole(roots) {
    let all = true;
    if (this.parallel) for (const root of roots) root.traverse((o) => {
      if (DRAWN(o)) for (const material of [o.material].flat()) if (!material.userData.cold && !this.ready(material, o)) { all = false; if (!this.known.has(o)) this.lookedAt = -1e9; }
    });
    return all;
  }

  get left() { return this.queue.length + this.waiting.length + this.jobs.length; }

  // Once a frame, before the picture is begun (its target is cleared after). now: ms.
  step(now) {
    this.took = this.hastyMs = 0;
    if (now < this.rest) return;
    if (now - this.lookedAt > WARM.lookMs) { this.lookedAt = now; this.look(); }
    const from = performance.now(), spent = () => performance.now() - from;
    // what has its shader now is drawn once, out of sight
    if (this.waiting.length) this.waiting = this.waiting.filter(w => this.current(w) &&
      (this.ready(w.material, w.thing) || this.asked.get(w.material)?.[KIND(w.thing)]));
    const k = this.waiting.findIndex((w) => this.fit(w.material, w.thing));
    if (k >= 0) {
      const [w] = this.waiting.splice(k, 1);
      if (!w.aside) this.draw(w);
      this.made++;
    }
    // (one that is there, and waits for what it needs, holds up no other: it might be what it waits for)
    while (this.queue.length && this.waiting.filter((x) => !this.parallel || !this.ready(x.material, x.thing)).length < (this.parallel ? WARM.ahead : 3) && spent() < WARM.spareMs) {
      const w = this.queue.shift();
      if (!this.current(w)) continue;
      this.ask(w);
      this.waiting.push(w);
    }
    if (this.jobs.length && spent() < WARM.spareMs) { const j = this.jobs.shift(); if (j.step() !== true) this.jobs.push(j); }   // turn and turn about
    this.took = spent();
    if (this.took > WARM.tiredMs) this.rest = now + WARM.restMs;
  }

  // One thing of a scene drawn alone into one pixel of the frame's own target: its vertices, its textures and its place in
  // the card's own bookkeeping, sent.
  draw({ thing, scene, camera }) {
    const r = this.renderer, path = [], put = [];
    for (let o = thing; o; o = o.parent) path.push(o);
    if (path[path.length - 1] !== scene) return;               // it stands in another scene now, and is made ready there
    // Walking shaders can be compiled in flight. Their shadow data belongs
    // to the first walking view. Never force hidden ground into a dummy
    // draw while walk-world is still assembling the near meshes and maps.
    if (path.some(o=>o.userData.deferHiddenDraw && !o.visible)) return;
    const show = (o, visible) => { if (o.visible !== visible) { put.push([o, o.visible]); o.visible = visible; } };
    for (let i = path.length - 1; i > 0; i--) for (const c of path[i].children) if (c !== path[i - 1] && !c.isLight) show(c, false);
    for (const o of path) show(o, true);
    for (const c of thing.children) show(c, false);
    const culled = thing.frustumCulled, hook = scene.onBeforeRender, after = scene.onAfterRender, world = scene.matrixWorldAutoUpdate, shadows = r.shadowMap.autoUpdate, was = r.getRenderTarget(), target = this.target(), on = this.on;
    const cut = target || r, size = new THREE.Vector4(), test = target ? target.scissorTest : r.getScissorTest();
    if (target) size.copy(target.scissor); else r.getScissor(size);
    thing.frustumCulled = false;
    scene.onBeforeRender = scene.onAfterRender = quiet;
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
      scene.onAfterRender = after;
      thing.frustumCulled = culled;
      for (const [o, v] of put) o.visible = v;
    }
  }

  // For the frame meter and the tests.
  describe() { return { left: this.left, made: this.made, waiting: this.waiting.length, leftOut: this.leftOut, parallel: this.parallel }; }
}
