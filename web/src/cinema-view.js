// Flight Film · main.js renders these readouts instead of polling or stepping.
// The live core, manual inputs, guard and flight clocks never become the film. MIT.
import { lastTouch } from './replay.js';
import { ANGLES_OF_VIEW, Player, Recorder } from './cinema.js';
import { CinemaPanel } from './cinema-panel.js';

export const isScenery = f => scenery.has(f.name) || (!f.name && f.under);
const scenery = new Set(['ringView', 'flightDeck', 'sky', 'sea', 'shore', 'airfield', 'folk', 'fx']);
const isFilmKey = e => e.shiftKey && (e.code === 'BracketLeft' || e.key === '{' || e.key === '[');
const unavailable = ctx => ctx.xr?.active || ctx.atlas?.box?.open || ctx.input.pads?.quiet ||
  document.body.matches('.walking,.first,.ended,.replay,.replaying') ||
  document.querySelector('#scenes.shown,#sticks.shown,#help.shown');
const viewing = ctx => ctx.replay?.playing || ctx.autoland?.film?.on || document.body.classList.contains('ended');

function button(parent, id, text, title, onClick) {
  if (!parent) return null;
  const b = document.createElement('button');
  Object.assign(b, { type: 'button', id, textContent: text, title });
  b.onclick = e => {
    e.stopPropagation();
    if (e.detail) b.blur();
    onClick();
  };
  parent.append(b);
  return b;
}

// A few renderers cache a pointer to their own readouts at init. Replace
// those pointers just for the duration of the draw, including on exceptions.
function withReadouts(feature, values) {
  const saved = {};
  for (const key of Object.keys(values)) saved[key] = feature[key];
  return {
    name: feature.name,
    update(ctx) {
      Object.assign(feature, values);
      try { feature.update(ctx); }
      finally { Object.assign(feature, saved); }
    },
  };
}

export const cinema = {
  name: 'cinema',
  playing: null,
  recorder: null,

  init(ctx) {
    this.ctx = ctx;
    ctx.cinema = this;
    this.panel = new CinemaPanel(() => this.stop());
    const start = () => ctx.command('cinema');
    this.button = button(document.querySelector('#buttons [data-group="view"]'), 'btn-cinema', 'FLIGHT FILM',
      'Replay this flight · Shift+[', start);
    if (this.button) {
      this.button.dataset.cmd = 'cinema';
      this.button.dataset.key = '⇧[';
    }
    this.crash = button(document.querySelector('#city-crash div'), 'cinema-crash', 'Watch film',
      'Review the flight up to impact', start);
    if (this.crash) this.crash.hidden = true;

    // Registered before other features' shortcuts. Leave browser navigation
    // and dialog focus alone. No film interaction is a flight command.
    window.addEventListener('keydown', e => this.key(e), true);
    window.addEventListener('keyup', e => {
      if (!this.playing) return;
      // Release any flying key actually let go during playback.
      ctx.input.held.delete(e.key.length === 1 ? e.key.toLowerCase() : e.key);
      e.stopImmediatePropagation();
    }, true);
  },

  key(e) {
    if (!this.playing) {
      if (e.ctrlKey || e.metaKey || e.altKey || e.repeat || !isFilmKey(e) ||
          e.target?.matches?.('input,textarea,select,[contenteditable]') || unavailable(this.ctx)) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      this.ctx.command('cinema');
      return;
    }
    const p = this.playing;
    if (e.key === 'F2') return;
    e.stopImmediatePropagation();
    if (e.key === 'Tab' || e.ctrlKey || e.metaKey || e.altKey ||
        (e.key === 'Enter' && e.target?.tagName === 'BUTTON')) return;
    e.preventDefault();
    if (e.repeat && !['ArrowLeft', 'ArrowRight'].includes(e.key)) return;
    if (e.key === 'Escape' || isFilmKey(e)) this.stop();
    else if (e.key === ' ') p.toggle();
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') p.seek(p.at + (e.key === 'ArrowLeft' ? -1 : 1) * (e.shiftKey ? 0.1 : 5));
    else if (e.key === 'Home') p.seek(0);
    else if (e.key === 'End') p.seek(p.film.duration);
    else if (e.key === 'v' || e.key === 'V') p.angle = (p.angle + 1) % ANGLES_OF_VIEW.length;
    else if (['1','2','3','4'].includes(e.key)) p.angle = Number(e.key) - 1;
    else if (e.key === ',' || e.key === '.') this.panel.speed(e.key === ',' ? -1 : 1);
    else if (e.key === ']') this.panel.box.classList.toggle('clean');
  },

  reset() {
    this.recorder?.reset();
    this.world = null;
    if (this.crash) this.crash.hidden = true;
  },

  update(ctx) {
    if (this.playing || viewing(ctx) || ctx.front?.first) return;
    this.observe(ctx, false);
    const ready = this.recorder.size > 1;
    if (this.crash && this.crash.hidden === ready) this.crash.hidden = !ready;
    const walk = Boolean(ctx.walk?.v?.on);
    if (this.button && this.button.hidden !== walk) this.button.hidden = walk;
  },

  observe(ctx, force) {
    const { core } = ctx, open = core.ringAir?.open;
    this.recorder ||= new Recorder(core);
    if (this.world != null && open !== this.world) this.reset();
    this.world = open;
    this.recorder.keep(core, ctx.input.hands, {
      force, arrival: lastTouch(core), impact: Boolean(ctx.cityGuard?.hit || core.s.crashed),
    });
  },

  command(c, ctx) {
    if (this.playing) {
      if (c === 'cinema' || c === 'cinema-exit') this.stop();
      return true;
    }
    if (c !== 'cinema') return false;
    if (!unavailable(ctx) && !viewing(ctx)) this.start(ctx);
    return true;
  },

  start(ctx, archive=null, returnToLibrary=null) {
    if(!archive)this.observe(ctx, true);
    const film = archive || this.recorder.film();
    if (!film) {
      ctx.say('Flight film starts when the flight moves.');
      return;
    }
    const p = this.playing = this.prepare(ctx, film);
    if(archive){p.start=0;p.seek(0);p.returnToLibrary=returnToLibrary;}
    document.body.classList.add('filming');
    this.panel.open(p);
  },

  // The seated and desktop viewers share the same scratch readouts. Only
  // desktop owns this.playing, the browser dialog and the flat-screen lens.
  prepare(ctx, film) {
    const p = new Player(film);
    // Terrain and waves may look up a height. No control, step, reset, or
    // read functions from the live core are available to the film.
    const m = ctx.core.m;
    p.core.m = { _oc_shore_by: m._oc_shore_by, _oc_shore_at: m._oc_shore_at, _oc_sea_level_at: m._oc_sea_level_at };
    p.render = { ...ctx, core: p.core, s: p.core.s, state: { ...ctx.state, view: ctx.VIEWS.indexOf('from the Ring'), skipping: false },
      input: { hands: p.core.pilot }, range: ctx.range && Object.create(ctx.range), command: () => {}, say: () => {} };
    p.before = { fov: ctx.camera.fov, exposure: ctx.renderer.toneMappingExposure };
    p.hidden = new Set();
    for (const obj of [ctx.autoland?.path?.group, ctx.autoland?.solved?.group]) this.hide(obj, p);
    return p;
  },

  hide(object, p) {
    if (object?.visible) { object.visible = false; p.hidden.add(object); }
  },

  restore(ctx, p) {
    for (const obj of p.hidden) obj.visible = true;
    ctx.camera.fov = p.before.fov;
    ctx.camera.updateProjectionMatrix();
    ctx.renderer.toneMappingExposure = p.before.exposure;
  },

  stop() {
    const p = this.playing, ctx = this.ctx;
    if (!p) return;
    this.playing = null;
    this.panel.close();
    document.body.classList.remove('filming');
    this.restore(ctx, p);
    // Don't defer any queued film actions into the first live tick.
    ctx.input.commands.length = 0;
    ctx.input.look.dragging = false;
    ctx.state.last = performance.now();
    if(p.returnToLibrary)p.returnToLibrary();
  },

  // Only scenery and vehicle art can run. In particular no flight director,
  // guard, sound triggers, scoring, tour cues, pilot or other replay updates.
  views(features, p = this.playing) {
    if (!p.views) {
      p.views = [];
      for (const f of features) {
        if (f.name === 'fd') this.hide(f.gates, p);
        if (!isScenery(f)) continue; // the mountains have no name
        if (f.name === 'sky') p.views.push(withReadouts(f, { k: p.core.sky, telescope: false, narrowed: false }));
        else if (f.name === 'sea') p.views.push(withReadouts(f, { k: p.core.sea, r: p.core.rig, h: p.core.ship, button: null }));
        else p.views.push(f);
      }
    }
    return p.views;
  },

  frame(ctx, p = this.playing) {
    p.advance(ctx.dt);
    const frame = p.render;
    frame.now = ctx.now;
    frame.dt = p.paused ? 0 : ctx.dt * p.rate;
    frame.quality = ctx.quality;
    frame.state.running = p.paused ? 0 : p.rate;
    frame.state.whole = ctx.state.whole;
    return frame;
  },

  pose(ctx) {
    if (!this.playing) return null;
    const pose = this.playing.pose({ aspect: ctx.camera.aspect, ground: ctx.groundUnder });
    if (ctx.camera.fov !== pose.fov) {
      ctx.camera.fov = pose.fov;
      ctx.camera.updateProjectionMatrix();
    }
    this.panel.refresh(pose.label);
    return pose;
  },
};
