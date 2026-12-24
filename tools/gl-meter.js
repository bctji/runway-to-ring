// What a page asks of the graphics card, counted at the only door there is to it: WebGL's own calls. Put into the page before
// any script of its own (tools/speed.mjs does it), it wraps the context's functions and keeps, for each frame, the draws, the
// triangles, the passes and their pixels, and, for the whole time, every program made, every texture, target and vertex buffer
// with its bytes, and when each came: what comes after the first picture is a hitch waiting for its player. It knows nothing of
// the page but one thing: window.orbitSketch, once set, names the object and the material that each draw is for.
//
// dry: every draw is left out (the calls round it stay), so that a frame costs what the page's own JavaScript costs and no more,
// on a machine that draws in software. Nothing here changes what is drawn while dry is off. MIT.

(() => {
  if (window.glMeter) return;
  const now = () => performance.now();
  const M = window.glMeter = {
    dry: false,          // leave the draws out
    stacks: false,       // with each thing made late, who asked for it
    frame: 0,            // frames begun
    frames: [],          // what each of the last frames asked for, newest last
    keep: 400,
    log: [],             // programs, textures, targets and buffers as they were made: { frame, t, kind, name, bytes, ms }
    who: null,           // the object and material being drawn
    js: 0,               // ms of the page's own callbacks this frame
    contexts: 0,
    first: null,         // when the first frame with a draw in it had been asked for
  };
  let S = null;          // the state of the page's context: the last one made that draws

  const fresh = () => ({ draws: 0, triangles: 0, points: 0, lines: 0, instances: 0, passes: 0, pixels: 0, samples: 0, clears: 0, blits: 0, uploads: 0, uploadBytes: 0,
    subs: 0, subBytes: 0, programs: 0, textures: 0, buffers: 0, uniforms: 0, uses: 0, binds: 0, mips: 0, reads: 0, js: 0, gl: 0, list: [] });
  let F = fresh();

  // bytes a texel, by sized internal format: what a card keeps (three channels are kept as four)
  const BYTES = {
    0x8229: 1, 0x822B: 2, 0x8051: 4, 0x8058: 4, 0x8C43: 4, 0x8C41: 4,             // R8 RG8 RGB8 RGBA8 SRGB8_ALPHA8 SRGB8
    0x822D: 2, 0x822F: 4, 0x881B: 8, 0x881A: 8, 0x822E: 4, 0x8230: 8, 0x8815: 16, 0x8814: 16,   // half floats, floats
    0x8C3A: 4, 0x8C3D: 4, 0x8059: 4, 0x8D62: 2, 0x8056: 2, 0x8057: 2,
    0x8232: 1, 0x8233: 2, 0x8234: 2, 0x8235: 4, 0x8236: 4, 0x8238: 2, 0x823A: 4, 0x823C: 8, 0x8D7C: 4, 0x8D70: 16, 0x8D76: 8, 0x8231: 1, 0x8237: 2, 0x8F94: 1, 0x8F95: 2, 0x8F97: 4,
    0x81A5: 2, 0x81A6: 4, 0x8CAC: 4, 0x88F0: 4, 0x8CAD: 8, 0x84F9: 4, 0x8D48: 1,
    0x1908: 4, 0x1907: 4, 0x1903: 1, 0x8227: 2, 0x1902: 4, 0x190A: 2, 0x1909: 1, 0x1906: 1,
  };
  const NAMES = { 0x8229: 'R8', 0x822B: 'RG8', 0x8051: 'RGB8', 0x8058: 'RGBA8', 0x8C43: 'SRGBA8', 0x822D: 'R16F', 0x822F: 'RG16F', 0x881A: 'RGBA16F', 0x822E: 'R32F', 0x8814: 'RGBA32F', 0x8C3A: 'R11G11B10F',
    0x81A5: 'D16', 0x81A6: 'D24', 0x8CAC: 'D32F', 0x88F0: 'D24S8', 0x8CAD: 'D32FS8', 0x8D7C: 'RGBA8UI', 0x8236: 'R32UI', 0x8D70: 'RGBA32UI' };
  M.formatName = (f) => NAMES[f] || `0x${Number(f).toString(16)}`;

  const stateOf = (gl) => {
    if (!gl.__meter) {
      M.contexts++;
      gl.__meter = { gl, programs: new Map(), textures: new Map(), renderbuffers: new Map(), buffers: new Map(), framebuffers: new Map(), program: null, fbo: null, read: null, bound: new Map(), unit: 0,
        buffer: new Map(), rbo: null, vao: null, vaos: new Map(), view: [0, 0, 0, 0], pass: null, n: 0 };
    }
    return gl.__meter;
  };

  const stack = () => (M.stacks ? String(new Error().stack).split('\n').slice(3, 14).map((l) => l.trim().replace(/^at /, '').replace(/\(?file:\/\/[^)]*?:(\d+:\d+)\)?/, '$1')).join(' < ') : undefined);
  const note = (kind, what) => { const e = { frame: M.frame, t: now(), kind, who: M.who ? M.describe(M.who) : '', stack: stack(), ...what }; M.log.push(e); return e; };

  // who is being drawn: an object's name or its nearest named parent's, its shape's size and its material
  M.describe = (w) => {
    if (typeof w === 'string') return w;
    const path = [];
    for (let o = w.object; o; o = o.parent) if (o.name) path.unshift(o.name);
    const m = w.material, own = !path.length && !m?.name && m?.uniforms ? ` ${Object.keys(m.uniforms).slice(-3).join(',')}` : '';   // a thing with no name goes by the last of what it is told
    return `${w.scene ? `${w.scene}: ` : ''}${path.join('/') || w.object?.type || '?'} [${m?.name || m?.type || ''}${own}]`;
  };

  // ---- the frame: the first callback of each animation frame begins one
  const raf = window.requestAnimationFrame.bind(window);
  let stamp = -1;
  const begin = () => {
    if (M.frame > 0) { F.js = M.js; M.frames.push(F); if (M.frames.length > M.keep) M.frames.shift(); }
    F = fresh();
    M.js = 0;
    M.frame++;
    if (S) S.pass = null;
  };
  let kept = null;       // while the frames are held: the callbacks asked for, for run() to call
  const call = (cb, t) => { const from = now(); try { cb(t); } finally { M.js += now() - from; } };
  window.requestAnimationFrame = (cb) => {
    if (kept) return kept.push(cb);
    return raf((t) => {
      if (kept) { kept.push(cb); return; }
      if (t !== stamp) { stamp = t; begin(); }
      call(cb, t);
    });
  };
  // The page's frames stopped, and run by hand: run(n) draws n of them and gives each one's milliseconds, its drawing waited for.
  M.hold = () => { kept = kept || []; };
  M.caught = async () => { M.hold(); while (!kept.length) await new Promise((done) => setTimeout(done, 5)); };   // and the next one is in hand
  M.run = (n, step = 1000 / 60) => {
    const out = [];
    if (step > 0 || !(stamp > 0)) stamp = Math.max(stamp, now());   // a step of nought: the page's clock stands
    for (let k = 0; k < n; k++) {
      const cbs = kept;
      kept = [];
      M.sync();
      const from = now();
      begin();
      stamp += step;
      for (const cb of cbs) call(cb, stamp);
      M.sync();
      out.push(now() - from);
    }
    return out;
  };

  // ---- WebGL's calls
  const P = WebGL2RenderingContext.prototype;
  // Everything asked for so far, waited for: a pixel read back from a target of the meter's own. (finish() does not wait here.)
  const real = { bind: P.bindFramebuffer, read: P.readPixels, param: P.getParameter, tex: P.bindTexture };
  M.sync = () => {
    const gl = S && S.gl;
    if (!gl) return;
    if (!S.own) {
      const was = real.param.call(gl, gl.TEXTURE_BINDING_2D), t = gl.createTexture(), at = real.param.call(gl, gl.DRAW_FRAMEBUFFER_BINDING);
      S.own = gl.createFramebuffer();
      real.tex.call(gl, gl.TEXTURE_2D, t);
      realImage.call(gl, gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      real.tex.call(gl, gl.TEXTURE_2D, was);
      real.bind.call(gl, gl.DRAW_FRAMEBUFFER, S.own);
      realAttach.call(gl, gl.DRAW_FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
      real.bind.call(gl, gl.DRAW_FRAMEBUFFER, at);
      S.px = new Uint8Array(4);
    }
    const was = real.param.call(gl, gl.READ_FRAMEBUFFER_BINDING), pack = real.param.call(gl, gl.PIXEL_PACK_BUFFER_BINDING);
    if (pack) gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
    real.bind.call(gl, gl.READ_FRAMEBUFFER, S.own);
    real.read.call(gl, 0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, S.px);
    real.bind.call(gl, gl.READ_FRAMEBUFFER, was);
    if (pack) gl.bindBuffer(gl.PIXEL_PACK_BUFFER, pack);
  };
  const realImage = P.texImage2D, realAttach = P.framebufferTexture2D;
  const wrap = (name, make) => { const real = P[name]; if (typeof real === 'function') P[name] = make(real); };

  const count = (mode, n, inst) => {
    F.draws++;
    F.instances += inst > 1 ? inst : 0;
    if (mode === 4) F.triangles += (n / 3) * inst;
    else if (mode === 5 || mode === 6) F.triangles += Math.max(0, n - 2) * inst;
    else if (mode === 0) F.points += n * inst;
    else F.lines += n * inst;
  };
  const passOf = (s) => {
    const key = s.fbo;
    if (!s.pass || s.pass.key !== key || s.pass.w !== s.view[2] || s.pass.h !== s.view[3]) {
      const fb = key ? s.framebuffers.get(key) : null;
      s.pass = { key, w: s.view[2], h: s.view[3], samples: fb ? fb.samples || 0 : -1, format: fb ? fb.format : 0, draws: 0 };
      F.passes++;
      F.pixels += s.view[2] * s.view[3];
      F.samples += s.view[2] * s.view[3] * Math.max(1, fb ? fb.samples || 1 : 1);
      F.list.push(s.pass);
    }
    return s.pass;
  };
  const drew = (gl, mode, n, inst) => {
    const s = S = stateOf(gl);
    if (!s.program) return;
    if (M.compiler) wait(gl, s.program);
    count(mode, n, inst);
    passOf(s).draws++;
    const p = s.programs.get(s.program);
    if (p) { p.draws++; if (p.first === undefined) { p.first = M.frame; p.who = M.who ? M.describe(M.who) : ''; if (M.log.length < 20000) note('first draw', { name: p.name }); } }
    if (M.first === null) M.first = now();
    if (M.onDraw) M.onDraw(s, mode, n, inst);
  };
  // onDraw may ask for the draw itself to be timed: tools/speed.mjs --deep
  const DRAWS = {
    drawArrays: (a) => [a[0], a[2], 1], drawElements: (a) => [a[0], a[1], 1], drawRangeElements: (a) => [a[0], a[3], 1],
    drawArraysInstanced: (a) => [a[0], a[2], a[3]], drawElementsInstanced: (a) => [a[0], a[1], a[4]],
  };
  for (const [name, read] of Object.entries(DRAWS)) wrap(name, (real) => function (...a) {
    drew(this, ...read(a));
    if (M.dry) return undefined;
    if (M.around) return M.around(this, () => real.apply(this, a), read(a));
    return real.apply(this, a);
  });

  wrap('clear', (real) => function (mask) { const s = S = stateOf(this); F.clears++; passOf(s); return real.call(this, mask); });
  wrap('blitFramebuffer', (real) => function (...a) { F.blits++; return M.dry ? undefined : real.apply(this, a); });
  wrap('viewport', (real) => function (x, y, w, h) { stateOf(this).view = [x, y, w, h]; return real.call(this, x, y, w, h); });
  wrap('readPixels', (real) => function (...a) { F.reads++; note('read', { name: `${a[2]}x${a[3]}` }); return real.apply(this, a); });

  // programs
  wrap('shaderSource', (real) => function (sh, text) { sh.__source = text; return real.call(this, sh, text); });
  wrap('attachShader', (real) => function (p, sh) { (p.__shaders || (p.__shaders = [])).push(sh); return real.call(this, p, sh); });
  const nameOf = (p) => {
    const text = (p.__shaders || []).map((s) => s.__source || '').join('\n');
    const named = text.match(/#define SHADER_NAME (\S+)/), type = text.match(/#define SHADER_TYPE (\S+)/);
    return (named && named[1] !== 'ShaderMaterial' ? named[1] : type && type[1]) || 'shader';
  };
  wrap('linkProgram', (real) => function (p) {
    const s = stateOf(this), t = now();
    const out = real.call(this, p);
    F.programs++;
    const texts = (p.__shaders || []).map((x) => (x.__source || '').length);
    s.programs.set(p, { id: ++s.n, name: nameOf(p), draws: 0, made: M.frame, sizes: texts });
    note('program', { name: nameOf(p), id: s.n, ms: now() - t, chars: texts });
    return out;
  });
  wrap('deleteProgram', (real) => function (p) { stateOf(this).programs.delete(p); return real.call(this, p); });
  wrap('useProgram', (real) => function (p) { stateOf(this).program = p; F.uses++; return real.call(this, p); });
  wrap('getProgramParameter', (real) => function (p, what) {
    const t = now(), out = real.call(this, p, what), ms = now() - t;
    const e = stateOf(this).programs.get(p);
    if (e) e.waited = (e.waited || 0) + ms;
    if (ms > 4) note('waited', { name: e ? e.name : '?', ms });
    return out;
  });
  for (const name of Object.getOwnPropertyNames(P)) if (/^uniform\d|^uniformMatrix/.test(name)) wrap(name, (real) => function (...a) { F.uniforms++; return real.apply(this, a); });

  // textures
  const TARGET = (t) => (t >= 0x8515 && t <= 0x851A ? 0x8513 : t);   // a cube's faces to the cube
  wrap('activeTexture', (real) => function (u) { stateOf(this).unit = u; return real.call(this, u); });
  wrap('bindTexture', (real) => function (target, tex) { const s = stateOf(this); F.binds++; s.bound.set(`${s.unit}:${target}`, tex); return real.call(this, target, tex); });
  const texOf = (s, target) => {
    const t = s.bound.get(`${s.unit}:${TARGET(target)}`);
    if (!t) return null;
    let e = s.textures.get(t);
    if (!e) { e = { id: ++s.n, target: TARGET(target), levels: new Map(), bytes: 0, made: M.frame, w: 0, h: 0, d: 1, format: 0, gl: t }; s.textures.set(t, e); }
    return e;
  };
  const size = (e, key, w, h, d, format) => {
    const b = w * h * d * (BYTES[format] ?? 4);
    e.bytes += b - (e.levels.get(key) || 0);
    e.levels.set(key, b);
    if (w > e.w || !e.format) Object.assign(e, { w, h, d, format });
    return b;
  };
  const made = (s, e, bytes, verb) => {
    F.textures++;
    if (e.logged !== M.frame) { e.logged = M.frame; e.note = note('texture', { name: '', id: e.id, size: `${e.w}x${e.h}${e.d > 1 ? `x${e.d}` : ''}`, format: M.formatName(e.format), bytes: 0, verb }); if (M.who) (M.pending || (M.pending = [])).push(e); }
    e.note.bytes += bytes;
    e.note.size = `${e.w}x${e.h}${e.d > 1 ? `x${e.d}` : ''}`;
    e.note.format = M.formatName(e.format);
  };
  wrap('texStorage2D', (real) => function (target, levels, format, w, h) {
    const s = stateOf(this), e = texOf(s, target);
    if (e) {
      const faces = target === 0x8513 ? 6 : 1;
      let b = 0;
      for (let l = 0; l < levels; l++) b += size(e, `s${l}`, Math.max(1, w >> l), Math.max(1, h >> l), faces, format);
      e.w = w; e.h = h; e.d = faces; e.mips = levels;
      made(s, e, b, 'storage');
    }
    return real.call(this, target, levels, format, w, h);
  });
  wrap('texStorage3D', (real) => function (target, levels, format, w, h, d) {
    const s = stateOf(this), e = texOf(s, target);
    if (e) {
      let b = 0;
      for (let l = 0; l < levels; l++) b += size(e, `s${l}`, Math.max(1, w >> l), Math.max(1, h >> l), target === 0x806F ? Math.max(1, d >> l) : d, format);
      e.w = w; e.h = h; e.d = d; e.mips = levels;
      made(s, e, b, 'storage');
    }
    return real.call(this, target, levels, format, w, h, d);
  });
  wrap('texImage2D', (real) => function (...a) {
    const s = stateOf(this), e = texOf(s, a[0]);
    const src = a.length <= 6 ? a[5] : null;
    const w = a.length > 6 ? a[3] : (src && (src.naturalWidth || src.videoWidth || src.width)) || 0, h = a.length > 6 ? a[4] : (src && (src.naturalHeight || src.videoHeight || src.height)) || 0;
    const data = a.length > 6 ? a[8] : src;
    if (e && w > 0) { const b = size(e, `${a[0]}:${a[1]}`, w, h, 1, a[2]); made(s, e, b, data ? 'image' : 'empty'); if (data) { F.uploads++; F.uploadBytes += b; } }
    return real.apply(this, a);
  });
  wrap('texImage3D', (real) => function (...a) {
    const s = stateOf(this), e = texOf(s, a[0]);
    if (e) { const b = size(e, `${a[0]}:${a[1]}`, a[3], a[4], a[5], a[2]); made(s, e, b, a[9] ? 'image' : 'empty'); if (a[9]) { F.uploads++; F.uploadBytes += b; } }
    return real.apply(this, a);
  });
  const sub = (name, dims) => wrap(name, (real) => function (...a) {
    const s = stateOf(this), e = texOf(s, a[0]), t = now();
    const out = real.apply(this, a);
    if (e) {
      const [w, h, d] = dims(a), b = w * h * d * (BYTES[e.format] ?? 4);
      F.uploads++; F.uploadBytes += b;
      if (e.note && e.logged === M.frame) { e.note.up = (e.note.up || 0) + b; e.note.ms = (e.note.ms || 0) + now() - t; }
      else note('update', { id: e.id, name: e.name || '', size: `${w}x${h}${d > 1 ? `x${d}` : ''}`, bytes: b, ms: now() - t });
    }
    return out;
  });
  sub('texSubImage2D', (a) => (a.length > 7 ? [a[4], a[5], 1] : [(a[6] && (a[6].naturalWidth || a[6].width)) || 0, (a[6] && (a[6].naturalHeight || a[6].height)) || 0, 1]));
  sub('texSubImage3D', (a) => [a[5], a[6], a[7]]);
  wrap('generateMipmap', (real) => function (target) { const s = stateOf(this), e = texOf(s, target); F.mips++; if (e && !e.mips) { e.bytes *= 4 / 3; e.mips = 99; } if (e && M.frame > 0) e.mipped = (e.mipped || 0) + 1; return M.dry && e && e.mipped > 1 ? undefined : real.call(this, target); });
  wrap('deleteTexture', (real) => function (t) { stateOf(this).textures.delete(t); return real.call(this, t); });

  // targets
  wrap('bindRenderbuffer', (real) => function (target, rb) { stateOf(this).rbo = rb; return real.call(this, target, rb); });
  const rb = (gl, samples, format, w, h) => {
    const s = stateOf(gl), b = w * h * (BYTES[format] ?? 4) * Math.max(1, samples);
    if (s.rbo) { s.renderbuffers.set(s.rbo, { bytes: b, w, h, samples, format }); note('target', { name: M.formatName(format), size: `${w}x${h}${samples > 1 ? ` x${samples}` : ''}`, bytes: b }); }
  };
  wrap('renderbufferStorage', (real) => function (t, f, w, h) { rb(this, 0, f, w, h); return real.call(this, t, f, w, h); });
  wrap('renderbufferStorageMultisample', (real) => function (t, n, f, w, h) { rb(this, n, f, w, h); return real.call(this, t, n, f, w, h); });
  wrap('deleteRenderbuffer', (real) => function (r) { stateOf(this).renderbuffers.delete(r); return real.call(this, r); });
  wrap('bindFramebuffer', (real) => function (target, fb) { const s = stateOf(this); if (target !== 0x8CA8) s.fbo = fb; else s.read = fb; return real.call(this, target, fb); });
  const fbOf = (s) => { let e = s.framebuffers.get(s.fbo); if (!e) { e = { samples: 0, format: 0 }; s.framebuffers.set(s.fbo, e); } return e; };
  wrap('framebufferRenderbuffer', (real) => function (t, at, rt, r) { const s = stateOf(this); if (s.fbo && r) { const e = fbOf(s), x = s.renderbuffers.get(r); if (x) { e.samples = Math.max(e.samples, x.samples); if (at === 0x8CE0) e.format = x.format; } } return real.call(this, t, at, rt, r); });
  wrap('framebufferTexture2D', (real) => function (t, at, tt, tx, l) { const s = stateOf(this); if (s.fbo && tx) { const e = fbOf(s), x = s.textures.get(tx); if (x) { if (at === 0x8CE0) e.format = x.format; e.tex = x.id; } } return real.call(this, t, at, tt, tx, l); });
  wrap('deleteFramebuffer', (real) => function (f) { stateOf(this).framebuffers.delete(f); return real.call(this, f); });

  // vertices
  wrap('bindBuffer', (real) => function (target, b) { stateOf(this).buffer.set(target, b); return real.call(this, target, b); });
  wrap('bufferData', (real) => function (...a) {
    const s = stateOf(this), b = s.buffer.get(a[0]), n = typeof a[1] === 'number' ? a[1] : a.length > 3 ? (a[4] || a[1].length - a[3]) * (a[1].BYTES_PER_ELEMENT || 1) : a[1] ? a[1].byteLength : 0, t = now();
    const out = real.apply(this, a);
    if (b) { const again = s.buffers.has(b); s.buffers.set(b, n); F.buffers++; F.subBytes += n; note(again ? 'buffer again' : 'buffer', { name: a[0] === 0x8893 ? 'index' : 'vertices', bytes: n, ms: now() - t }); }
    return out;
  });
  wrap('bufferSubData', (real) => function (...a) { F.subs++; F.subBytes += a[2] ? (a.length > 3 ? (a[4] || a[2].length - a[3]) * a[2].BYTES_PER_ELEMENT : a[2].byteLength) : 0; return real.apply(this, a); });
  wrap('deleteBuffer', (real) => function (b) { stateOf(this).buffers.delete(b); return real.call(this, b); });
  wrap('createVertexArray', (real) => function () { const v = real.call(this); stateOf(this).vaos.set(v, M.frame); return v; });
  wrap('deleteVertexArray', (real) => function (v) { stateOf(this).vaos.delete(v); return real.call(this, v); });

  // ---- a slow compiler, pretended
  // On Windows a browser gives each shader to Direct3D's compiler, on a few threads of its own, and whoever asks anything of a
  // program not yet compiled, or draws with it, waits. Here that is acted out: slow({ costs, threads, share }) gives every program
  // linked from now on the milliseconds that the real compiler took for the same text (costs: by M.key of it; tools/d3d.mjs measures
  // them), times share, on so many threads; says so by KHR_parallel_shader_compile, as such a browser does; and whoever does not ask
  // first is kept waiting in earnest. blocked: each wait: { frame, name, who, ms }, ms in the real compiler's time.
  M.key = (text) => { let a = 0xdeadbeef, b = 0x41c6ce57; for (let i = 0; i < text.length; i++) { const c = text.charCodeAt(i); a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677); } a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909); b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909); return (4294967296 * (2097151 & b) + (a >>> 0)).toString(36); };
  M.blocked = [];
  M.slow = ({ costs = {}, threads = 4, share = 1, other = (chars) => 10 + chars / 60 } = {}) => { M.compiler = { costs, share, other, free: new Array(threads).fill(0), unknown: 0, total: 0 }; };
  const DONE = 0x91B1;
  const due = (p) => {
    const C = M.compiler, text = p.__shaders.map((s) => (s.__source || '').trimStart()).join('');
    let ms = C.costs[M.key(text)];
    if (ms === undefined) { ms = C.other(text.length); C.unknown++; }
    C.total += ms;
    const k = C.free.indexOf(Math.min(...C.free)), at = Math.max(now(), C.free[k]) + ms * C.share;
    C.free[k] = at;
    p.__due = at;
    p.__cost = ms;
  };
  const wait = (gl, p) => {
    if (!M.compiler || !p || !(p.__due > now())) return;
    const from = now(), left = p.__due - from, e = stateOf(gl).programs.get(p);
    M.blocked.push({ frame: M.frame, name: e ? e.name : '?', who: M.who ? M.describe(M.who) : '', ms: left / M.compiler.share, stack: stack() });
    while (now() < p.__due) { /* the main thread stands still, as it would */ }
  };
  {
    const link = P.linkProgram;
    P.linkProgram = function (p) { const out = link.call(this, p); if (M.compiler) due(p); return out; };
    const ext = P.getExtension;
    P.getExtension = function (name) { return M.compiler && name === 'KHR_parallel_shader_compile' ? { COMPLETION_STATUS_KHR: DONE } : ext.call(this, name); };
    const param = P.getProgramParameter;
    P.getProgramParameter = function (p, what) { if (M.compiler) { if (what === DONE) return !(p.__due > now()); wait(this, p); } return param.call(this, p, what); };
    for (const name of ['getProgramInfoLog', 'getActiveUniform', 'getUniformLocation', 'getActiveAttrib', 'getAttribLocation', 'getUniformBlockIndex', 'getActiveUniforms']) { const f = P[name]; P[name] = function (p, ...a) { wait(this, p); return f.call(this, p, ...a); }; }
  }

  // ---- the page's names: three.js's own renderBufferDirect says which object and material each draw is for
  const texNames = (material, properties) => {
    const pending = M.pending;
    if (!pending || !pending.length) return;
    M.pending = [];
    const look = (name, v) => {
      if (!v) return;
      if (Array.isArray(v)) { v.forEach((x, i) => look(`${name}[${i}]`, x)); return; }
      const tex = v.isTexture ? v : v.texture && v.texture.isTexture ? v.texture : null;
      if (!tex) return;
      const g = properties.get(tex).__webglTexture, e = pending.find((x) => x.gl === g);
      if (e) { e.name = tex.name || name; e.note.name = e.name; }
    };
    for (const [k, u] of Object.entries(material.uniforms || {})) look(k, u && u.value);
    for (const k of ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'emissiveMap', 'aoMap', 'alphaMap', 'bumpMap', 'envMap', 'lightMap', 'customDepthMaterial']) look(k, material[k]);
  };
  let sketch;
  Object.defineProperty(window, 'orbitSketch', {
    configurable: true, enumerable: true,
    get() { return sketch; },
    set(v) {
      sketch = v;
      const r = v && v.renderer;
      if (!r || r.__metered) return;
      r.__metered = true;
      M.up = now();
      const direct = r.renderBufferDirect, named = new Map();
      const sceneName = (scene) => {
        if (!scene) return '';
        if (named.has(scene)) return named.get(scene);
        const c = v.ctx || {};
        const n = scene.name || (scene === c.far ? 'far' : scene === c.near ? 'near' : v.pipeline && scene === v.pipeline.bend ? 'bend' : scene.isScene && scene.children.length === 1 && scene.children[0] === (v.ring && v.ring.group) ? 'mid' : '');
        if (n && n !== 'mid') named.set(scene, n);
        return n;
      };
      let top = '';
      const render = r.render;
      r.render = function (scene, camera) { const was = top; top = sceneName(scene) || top; try { return render.call(this, scene, camera); } finally { top = was; } };
      r.renderBufferDirect = function (camera, scene, geometry, material, object, group) {
        const was = M.who;
        M.who = { object, material, geometry, scene: sceneName(scene) || top };
        try { return direct.call(this, camera, scene, geometry, material, object, group); } finally { texNames(material, r.properties); M.who = was; }
      };
    },
  });

  // ---- what it says
  M.last = () => M.frames[M.frames.length - 1] || F;
  M.held = () => {
    const s = S || (sketch && stateOf(sketch.renderer.getContext()));
    if (!s) return null;
    const sum = (m, f) => [...m.values()].reduce((a, x) => a + f(x), 0);
    return {
      programs: s.programs.size, textures: s.textures.size, textureBytes: sum(s.textures, (x) => x.bytes),
      renderbuffers: s.renderbuffers.size, renderbufferBytes: sum(s.renderbuffers, (x) => x.bytes),
      buffers: s.buffers.size, bufferBytes: sum(s.buffers, (x) => x), framebuffers: s.framebuffers.size, vaos: s.vaos.size,
    };
  };
  M.textures = () => {
    const s = S || stateOf(sketch.renderer.getContext());
    return [...s.textures.values()].map((e) => ({ id: e.id, name: e.name || (e.note && e.note.name) || '', who: e.note ? e.note.who : '', size: `${e.w}x${e.h}${e.d > 1 ? `x${e.d}` : ''}`, format: M.formatName(e.format), bytes: Math.round(e.bytes), frame: e.made })).sort((a, b) => b.bytes - a.bytes);
  };
  M.programs = () => [...(S || stateOf(sketch.renderer.getContext())).programs.values()].map((p) => ({ id: p.id, name: p.name, who: p.who || '', made: p.made, first: p.first, draws: p.draws, chars: p.sizes, waited: p.waited }));
  M.sources = () => [...(S || stateOf(sketch.renderer.getContext())).programs.entries()].map(([p, e]) => ({ id: e.id, name: e.name, who: e.who || '', vertex: p.__shaders[0].__source, fragment: p.__shaders[1].__source }));
  M.since = (frame) => M.log.filter((e) => e.frame > frame);
  // One held frame drawn with every draw waited for by itself: what each cost here, most first, those of one name together.
  M.deep = (n = 2) => {
    const by = new Map();
    M.around = (gl, go, [mode, count_, inst]) => {
      M.sync();
      const from = now();
      go();
      M.sync();
      const ms = now() - from, s = stateOf(gl), p = s.programs.get(s.program), who = M.who ? M.describe(M.who) : '?', name = `${who}${/\[\w*\]$/.test(who) && !/^[^[]*Mesh \[ShaderMaterial\]$/.test(who) ? '' : ` #${p ? p.id : '?'}`}`;
      const e = by.get(name) || { name, ms: 0, draws: 0, triangles: 0, view: `${s.view[2]}x${s.view[3]}`, program: p ? p.id : 0 };
      e.ms += ms / n; e.draws += 1 / n; e.triangles += (mode === 4 ? (count_ / 3) * inst : 0) / n;
      by.set(name, e);
      return undefined;
    };
    try { M.run(n); } finally { M.around = null; }
    return [...by.values()].sort((a, b) => b.ms - a.ms);
  };
})();
