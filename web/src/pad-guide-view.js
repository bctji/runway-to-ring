// Pad 2 practice. No steering hook. The only changes to the pilot's lever
// are the existing handover and a direct gesture on the percentage scale. MIT.
import { AUTO, SAS } from './core.js';
import { AL_PH } from './autoland-hud.js';
import { DECK_V } from './deck-hud.js';
import { scenes } from './scenes.js';
import { PAD, PadDirector, onCourse, padContact } from './pad-guide.js';
import { PadPanel } from './pad-guide-panel.js';

const playing = ctx => ctx.autoland?.film?.on || ctx.replay?.playing || ctx.cinema?.playing;
const blocked = ctx => playing(ctx) || ctx.walk?.v.on || ctx.cruise?.active || ctx.state.skipping ||
  ctx.input.pads.quiet || ctx.xr?.active;
const guarding = ctx => ctx.cityGuard?.active || ctx.core.guard?.flying;

export const padGuide = {
  name: 'pad-guide',
  active: false, ready: false, lesson: false,

  init(ctx) {
    ctx.padGuide = this;
    this.director = new PadDirector();
    this.panel = new PadPanel(ctx);
  },

  clear() {
    this.director.reset();
    this.out = null;
    this.panel.hide();
  },

  close() {
    this.active = this.ready = this.lesson = false;
    this.clear();
    this.panel.pressed(false);
  },

  start(ctx, lesson) {
    if (blocked(ctx)) { ctx.say('Return to live flight to start the Pad 2 guide'); return; }
    if (lesson) {
      this.close();
      ctx.command('scene-approach');
    }
    const core = ctx.core, s = core.read(), a = core.autoland;
    const takeover = s.auto === AUTO.autoland && a.pad === PAD && a.phase >= AL_PH.capture && a.phase <= AL_PH.descend;
    if (!onCourse(core) || padContact(core.deck) || guarding(ctx) || ctx.cityGuard?.hit || ctx.game?.job ||
        (a.fdValid && a.pad !== PAD) ||
        (!takeover && !(s.auto === AUTO.off && s.sas === SAS.deck))) {
      ctx.say('Choose Pad 2 practice from the menu, or use Pad Guide on the open Ring approach');
      return;
    }
    if (takeover) ctx.autoland.take(ctx);
    this.director.reset();
    this.active = true;
    this.ready = this.lesson = lesson;
    this.assisted = false;
    this.at = s.t;
    this.initialLever = ctx.input.hands.throttle;
    this.panel.pressed(true);
    if (ctx.state.warp > 1) ctx.state.warp = 1;
    ctx.say(lesson ? '' : 'Your controls · Deck hold · Match white to blue');
  },

  command(c, ctx) {
    if (c === 'pad-start') { this.start(ctx, true); return true; }
    if (c === 'pad-guide') {
      if (this.active) { this.close(); ctx.say('Pad Guide off · Your controls'); }
      else this.start(ctx, false);
      return true;
    }
    if (!this.active) return false;
    if (c === 'pad-fly' || (c === 'faster' && this.ready)) {
      this.ready = false;
      ctx.state.warp = 1;
      ctx.state.debt = 0;
      return true;
    }
    if (c === 'reset' && this.lesson && !scenes.placing && !playing(ctx)) {
      this.start(ctx, true); return true;
    }
    if (c === 'reset' || c.startsWith('scene-') || c.startsWith('tour') || c.startsWith('job-') ||
        c.startsWith('task-') || c === 'walk' || c === 'takeoff' || c === 'menu') this.close();
    // Leave all normal controls alone, in particular Space / AUTOLAND.
    return false;
  },

  slow(ctx) {
    if (!this.active || blocked(ctx) || ctx.s.auto !== AUTO.off || ctx.s.sas !== SAS.deck || ctx.s.crashed ||
        ctx.core.deck.onDeck || guarding(ctx)) return Infinity;
    if (this.ready) {
      const h = ctx.input.hands;
      if (Math.max(Math.abs(h.pitch),Math.abs(h.roll),Math.abs(h.yaw),Math.abs(h.tx),Math.abs(h.ty)) > .25 ||
          Math.abs(this.initialLever - h.throttle) > .025) this.ready = false;
      else return 0;
    }
    return 1;
  },

  update(ctx) {
    if (!this.active) return;
    const { core, input, s } = ctx, d = core.deck;
    if (blocked(ctx)) { this.clear(); return; }
    if (s.auto !== AUTO.off || s.sas !== SAS.deck || s.t < this.at) { this.close(); return; }
    if (guarding(ctx)) { this.assisted = true; this.clear(); return; }
    if (s.crashed || ctx.cityGuard.hit || padContact(d) || !onCourse(core)) {
      this.clear();
      return;
    }
    this.out = this.director.sample(core,input.hands);
    if (this.out) this.panel.show(this.out, this.ready, this.lesson);
    else this.clear();
  },

  status(ctx) {
    if (!this.active || blocked(ctx) || guarding(ctx)) return null;
    const d = ctx.core.deck, retry = this.lesson ? 'Backspace retries' : 'Shift+6 hides cues';
    if (ctx.s.crashed || ctx.cityGuard.hit) return null;
    if (padContact(d)) {
      const ok = d.tdPad === PAD && d.tdVerdict === DECK_V.landed;
      return {
        line: ok ? 'PAD 2 · ' + (this.assisted ? 'LANDED WITH GUARD HELP' : 'MANUAL TOUCHDOWN') : 'TOUCHDOWN · CHECK THE LANDING REPORT',
        hint: 'Offset ' + d.tdOff.toFixed(1) + ' m · Sink ' + d.tdSink.toFixed(2) + ' m/s · ' + retry,
      };
    }
    const g = this.out;
    if (!g) return { line: 'PAD 2 · OUTSIDE GUIDE RANGE', hint: retry };
    if (this.ready) return { line: 'PAD 2   /   MANUAL PRACTICE   ·   READY', hint: 'Click Fly or tap I to start · Match white to blue' };
    return {
      line: 'PAD 2   /   ' + g.phase.toUpperCase() + '   ·   DECK HOLD',
      hint: 'White is yours · Follow blue · Space calls the crew · ' + retry,
    };
  },
};
