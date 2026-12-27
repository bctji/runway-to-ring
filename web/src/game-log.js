// game-log.js — a job flown on the page (game-jobs.js has the log, orbit_job.h the judge): put where it begins, its name set large for three seconds
// with what the dispatcher says, and then the hands are the pilot's; what to do next in the status line and a mark in the sky; and at its end what
// happened in a sentence, the marks, and the best of it seen again behind, with one key for again. Backspace is again at any moment, and nothing
// stands between two tries. ?job=<id> in the address begins one. MIT.

import { AUTO, RING, SAS } from './core.js';
import { fd } from './fd-view.js';
import { RE, add, dot, length, scale, siteAxes, sub } from './frames.js';
import { game } from './game-view.js';
import { NerveNews, points } from './game-nerve.js';
import { JOB, JOBS, JOB_OUT, JOB_ROWS_OUT, MARKS, RADIO, nerveOf, numberOf, padWay, beginJob, clock, gotWords, jobOf, keepDone, lapClock, lineOf, loadLog, peopleOf, saidOf, noseHand, placeFrom, standOf } from './game-jobs.js';
import { Lap, ahead, keepGhost, loadGhost, poseOf } from './game-ghost.js';
import { GhostView } from './game-ghost-view.js';
import { Gates } from './game-gates.js';
import { Stones } from './game-stones.js';
import { STONES_OUT, stoneHint } from './stones-shape.js';
import { SkyMark } from './game-mark.js';
import { capsOf } from './game-log-page.js';
import { ladderEye } from './game-people.js';
import { Radio } from './game-radio.js';
import { EARTH, STAND_EYE, STONE_EYE, WAVE_EYE, aside, joined, ownShots, reelCamera, reelOf, scratchFor, setUp, standEyeOf, stoneEyeOf, waveEyeOf } from './game-reel.js';
import { handsStatus } from './hands-hud.js';
import { jobHour } from './hours.js';
import { HOVER, hoverStatus } from './hover-hud.js';
import { nextPlayable } from './welcome.js';
import { firstLightGuide, outsidePass } from './welcome-flight.js';
import { coach } from './hud.js';
import { lastTouch } from './replay.js';
import { ret } from './return-view.js';
import { sky } from './sky.js';
import { floorOf, inBand } from './ring-fly.js';
import { deckView } from './ring-deck-view.js';
import { scenes } from './scenes.js';
import { SCENE } from './scenes-cards.js';
import { LEVEL, TO_SHORE, toSite } from './sea-level.js';
import { tour } from './tour.js';
import { LADDER } from './walk-hatch.js';

const NOTICE_S = 6;   // s of the flight, from its first picture, for which a wrong address is said
const CARD_S = 4.2, EXTRAS_S = 15, SETTLE = 1.3;   // s the name stands; until when what one may is told, after which the line is for how to fly; and between the end and what is said of it, to see it happen
const CSS = `
  #job { position: absolute; left: clamp(20px, 6vw, 110px); bottom: 17vh; max-width: min(560px, 33vw); pointer-events: none; opacity: 0; transition: opacity 0.5s; color: #fff; text-shadow: 0 1px 4px rgba(0, 0, 0, 0.8), 0 0 26px rgba(0, 0, 0, 0.55); }
  #job.shown { opacity: 1; }
  #job { isolation: isolate; }
  #job::before { content: ""; position: absolute; inset: -34px -90px -34px -70px; z-index: -1; background: radial-gradient(closest-side, rgba(4, 6, 10, 0.6), rgba(4, 6, 10, 0.42) 58%, rgba(4, 6, 10, 0)); }   /* over a bright lake or a lit deck the words were hard to read */
  #job small { display: block; font: 600 13px/1.4 var(--sans); letter-spacing: 0.14em; text-transform: uppercase; color: var(--target); }
  #job h2 { margin: 2px 0 10px; font: 200 clamp(36px, 4.9vw, 78px)/1.04 var(--sans); letter-spacing: 0.01em; }
  #job p { margin: 0; font: 400 clamp(14.5px, 1.25vw, 18px)/1.5 var(--sans); color: #f0f4f8; max-width: 36em; text-wrap: pretty; }
  #job .caps { margin-top: 16px; font-size: clamp(13px, 1.1vw, 15px); color: #fff; } #job .caps kbd { background: rgba(4, 7, 12, 0.45); text-shadow: none; } #job p.how { margin-top: 13px; font-size: clamp(13px, 1.1vw, 15.5px); color: var(--target); }
  #radio { position: absolute; left: 50%; bottom: 26px; transform: translateX(-50%); width: max-content; max-width: min(640px, calc(100vw - 710px)); pointer-events: none; opacity: 0; transition: opacity 0.35s; display: grid; grid-template-columns: auto 1fr; gap: 0 13px; align-items: baseline; padding: 9px 17px 10px; border-radius: 8px; background: rgba(5, 8, 13, 0.5); color: #fff; font: 400 16.5px/1.42 var(--sans); text-shadow: 0 1px 2px rgba(0, 0, 0, 0.8); text-wrap: balance; }
  #radio.shown { opacity: 1; } #radio b { font: 600 11.5px/1.4 var(--mono); letter-spacing: 0.1em; color: var(--target); }
  @media (max-width: 1040px) { #radio { bottom: 128px; max-width: calc(100vw - 60px); } }
  @media (pointer: coarse) { #radio { bottom: auto; top: calc(var(--edge-t, 10px) + 86px); max-width: calc(100vw - 40px); font-size: 14.5px; } body.told #readouts { opacity: 0; } }   /* on a phone the dispatcher's words stand where the numbers do: the numbers step back while they are said */
  @media (pointer: coarse) and (orientation: landscape) { #radio { left: auto; right: 12px; transform: none; top: calc(var(--edge-t, 10px) + 62px); max-width: calc(100vw - 384px); } }   /* beside the readouts, which stand at the left there: across the middle it was written through them */
  @media (pointer: coarse) and (orientation: portrait) { #radio { top: calc(var(--edge-t, 10px) + 176px); } }   /* and under them */
  #ghost-gap { position: absolute; left: 50%; top: calc(var(--edge-t, 10px) + 64px); transform: translateX(-50%); pointer-events: none; display: none; text-align: center; color: var(--target); text-shadow: 0 1px 3px rgba(0, 0, 0, 0.85), 0 0 18px rgba(0, 0, 0, 0.5); font: 600 11px/1.3 var(--mono); letter-spacing: 0.12em; text-transform: uppercase; }
  #ghost-gap b { display: block; font: 300 clamp(26px, 3vw, 40px)/1.05 var(--sans); letter-spacing: 0; text-transform: none; font-variant-numeric: tabular-nums; color: #fff; }
  #ghost-gap.ahead b { color: #9df0a6; } #ghost-gap.behind b { color: var(--target); } body.naming #ghost-gap, body.ended #ghost-gap { display: none !important; }
  #ghost-mark i { border-style: dashed; }
  body.naming #autoland-panel { opacity: 0; }
  @media (pointer: fine) { body.approach #radio { bottom: 214px; } }
  @media (pointer: coarse) { #ghost-gap { top: calc(var(--edge-t, 10px) + 132px); } #ghost-gap b { font-size: 23px; } }
  @media (pointer: coarse) and (max-height: 520px) { body.naming #top { opacity: 0; } #job p.how { display: none; } }
  body.naming #readouts { opacity: 0; } body.naming #say { visibility: hidden; } body.job-here #target { display: none !important; }
  #ending { position: fixed; inset: 0; z-index: 6; display: none; pointer-events: auto; color: #fff; }
  #ending.shown { display: block; }
  #ending::before { content: ""; position: absolute; inset: 0; background: linear-gradient(to right, rgba(4, 6, 10, 0.86), rgba(4, 6, 10, 0.62) 30%, rgba(4, 6, 10, 0) 62%), linear-gradient(to top, rgba(4, 6, 10, 0.5), rgba(4, 6, 10, 0) 22%); }
  #ending .in { position: absolute; left: clamp(20px, 6vw, 110px); top: 0; bottom: 0; width: min(470px, calc(100vw - 40px)); display: flex; flex-direction: column; justify-content: safe center; overflow-y: auto; touch-action: pan-y; padding: 12px 0; }
  #ending .in > * { flex-shrink: 0; }
  #ending small.name { font: 600 13px/1.4 var(--sans); letter-spacing: 0.14em; text-transform: uppercase; color: var(--target); }
  #ending h2 { margin: 6px 0 14px; font: 200 clamp(30px, 3.6vw, 50px)/1.12 var(--sans); text-wrap: balance; }
  #ending p.last { margin: -4px 0 16px; font: 400 16.5px/1.5 var(--sans); color: #e6ecf3; text-wrap: pretty; } #ending p.last b { font: 600 11.5px/1.4 var(--mono); letter-spacing: 0.1em; color: var(--target); margin-right: 10px; }
  #ending .marks { display: flex; gap: 10px; margin: 0 0 18px; }
  #ending .marks i { width: 15px; height: 15px; border-radius: 50%; border: 1.5px solid rgba(255, 255, 255, 0.55); }
  #ending .marks i.on { background: var(--target); border-color: var(--target); box-shadow: 0 0 14px rgba(255, 179, 92, 0.6); }
  #ending ul { list-style: none; margin: 0 0 18px; padding: 0; display: grid; gap: 6px; font: 400 14.5px/1.4 var(--sans); color: #e6ecf3; }
  #ending li { display: grid; grid-template-columns: 20px auto 1fr; gap: 4px; } #ending li em { padding-left: 10px; }
  #ending li b { font: 600 14px/1.4 var(--sans); color: var(--target); } #ending li.not { color: #93a0ae; } #ending li.not b { color: #6d7a88; }
  #ending li em { font: 500 13px/1.5 var(--mono); font-style: normal; color: #b9c6d4; font-variant-numeric: tabular-nums; }
  #ending .nerve { margin: 0 0 24px; display: flex; gap: 26px; font: 400 13px/1.4 var(--sans); color: #a9b6c4; } #ending .nerve b { display: block; font: 300 27px/1.15 var(--sans); color: #fff; font-variant-numeric: tabular-nums; } #ending .nerve u { text-decoration: none; color: var(--target); }
  #ending .keys { display: grid; grid-template-columns: 1fr 1.45fr; gap: 8px 16px; }
  #ending .keys button.next { color: var(--target); }
  #ending .keys button { font: 500 15px/1.2 var(--sans); color: #fff; background: none; border: 0; border-top: 1px solid rgba(255, 240, 224, 0.42); padding: 9px 0; min-height: 44px; text-align: left; cursor: pointer; }
  #ending .keys button:first-child { border-top: 2px solid var(--target); }
  #ending .keys button:hover, #ending .keys button:focus-visible { border-color: #fff; outline: none; }
  #ending .keys kbd { display: block; margin-top: 3px; font: 500 11.5px/1.4 var(--mono); color: #a9b6c4; }
  body.ended #hud > :not(#ending) { visibility: hidden !important; }
  @media (pointer: coarse) { #ending .keys kbd { display: none; } #job { bottom: auto; top: calc(var(--edge-t, 10px) + 76px); max-width: calc(100vw - 40px); } }
  /* on a phone the name stands over the craft's head, under the line, and not on the craft, which the hands have from the first second; on its side, in the left half */
  @media (pointer: coarse) and (orientation: landscape) { #job { top: calc(var(--edge-t, 10px) + 58px); max-width: 42vw; } #job h2 { font-size: 28px; margin: 0 0 5px; } #job p { font-size: 12.5px; line-height: 1.38; } #job .caps { margin-top: 7px; font-size: 12px; } }
  @media (max-height: 520px) { #job h2 { font-size: 34px; } #ending h2 { font-size: 24px; margin: 2px 0 8px; } #ending .marks, #ending ul, #ending .nerve { margin-bottom: 9px; } #ending ul { font-size: 12.5px; gap: 2px; } #ending .nerve b { font-size: 19px; } }
`;
// Inside the Ring up is the way to its axis and the ground is its floor, for the cameras of what is seen again (game-reel.js).
// And an eye that stands still there stands on the floor, which goes round: kept as how far round the wheel it is, how far from its middle and how high
// (game-ghost.js has the way back from those), by the deck's readouts of that moment. deck: where they are read now, which is the tape's while the reel runs.
const ringFrame = (deck) => ({
  up: (p, s) => floorOf(s, p).up, over: (p, s) => floorOf(s, p).h, level: false,
  hold: (eye, was) => { const f = floorOf(was.s, eye), P = [was.s.siteE, was.s.siteN, was.s.siteU]; return [was.deck.sectorS + RING.floor * angleRound(floorOf(was.s, P), f), f.c, f.h, 0, 0, 0]; },
  place: (held, P, s) => poseOf(held, floorOf(s, P), deck().sectorS, P).at,
});
// The angle about the wheel's axis from one place over its floor to another, spinward positive.
const angleRound = (a, b) => Math.atan2(-(b.up[0] * a.spin[0] + b.up[1] * a.spin[1] + b.up[2] * a.spin[2]), b.up[0] * a.up[0] + b.up[1] * a.up[1] + b.up[2] * a.up[2]);
const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
const eased = (u) => u * u * (3 - 2 * u);

export const log = {
  name: 'log',
  job: null,        // the one being flown, or just over
  result: null,     // how it ended, once it has
  reel: null,       // what is seen again behind that
  done: {},         // the best of each
  foot: {},         // whose the pedals are on the way to a stand over a place (noseHand)

  init(ctx) {
    this.ctx = ctx;
    this.j = ctx.core.addBlock('job', '_oc_job_out', '_oc_job_out_len', JOB_OUT);
    this.rows = ctx.core.addBlock('jobRows', '_oc_job_rows_out', '_oc_job_rows_out_len', JOB_ROWS_OUT);
    this.rocks = ctx.core.addBlock('stones', '_oc_stones_out', '_oc_stones_out_len', STONES_OUT);
    this.touch = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
    this.still = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.done = loadLog(() => window.localStorage);
    scenes.log = this;
    scenes.flown.push(this);
    document.head.append(el('style', { textContent: CSS }));
    const hud = document.getElementById('hud');
    this.card = el('div', { id: 'job' }, (this.where = el('small')), (this.title = el('h2')), (this.text = el('p')), (this.caps = el('div')));
    this.ending = el('div', { id: 'ending' });
    this.ending.setAttribute('role', 'dialog');
    this.ending.setAttribute('aria-label', 'How it went');
    this.mark = new SkyMark(hud, 'job-mark');
    this.told = el('div', { id: 'radio' }, el('b', { textContent: 'RING' }), (this.words = el('span')));
    this.told.setAttribute('role', 'status');
    // against one's own best lap: where it is, marked in the sky as a place is, and how far ahead of it one is, large, where the eye is already
    this.best = new SkyMark(hud, 'ghost-mark');
    this.gap = el('div', { id: 'ghost-gap' }, (this.gapBy = el('b')), 'your best lap');
    this.gap.setAttribute('role', 'status');
    hud.append(this.card, this.told, this.ending, this.gap);
    window.addEventListener('keydown', (e) => { if (this.result && this.shown) this.key(e); }, true);
    const asked = new URLSearchParams(location.search).get('job');
    if (asked !== null) {
      if (jobOf(asked)) this.start(ctx, asked, { fresh: true });
      else this.notice(`No job called ${asked}: there are ${JOBS.map((j) => j.id).join(', ')}`);
    }
  },

  // ---- beginning -----------------------------------------------------------------------------------------------------

  // again: the same once more, with no words and no waiting.
  start(ctx, id, { fresh = false, again = false } = {}) {
    const job = jobOf(id);
    this.end();
    if (!job || !scenes.go(ctx, SCENE[job.scene], { fresh })) return;
    this.job = ctx.game.job = job;
    ctx.game.from = ctx.core.s.t;   // the clock on the screen counts from here (hud.js, mission)
    const { core, input, state } = ctx;
    if (jobHour(job.id) !== null && !sky.fixed) sky.date(core, jobHour(job.id));   // its own hour, where its start point's is another (hours.js); a date in the address holds for all
    if (Math.round(core.s.auto) !== AUTO.off) core.auto(AUTO.off);   // the runway's start has a crew on it
    Object.assign(input.hands, job.ready || {});
    if (job.view) state.view = Math.max(0, ctx.VIEWS.indexOf(job.view));   // where its start point's own view is for something else: the port's is the cockpit's, to dock by
    game.ask(ctx);
    if (!beginJob(core, job)) throw new Error(`the core does not know what ${job.name} asks`);
    // The flight director has another way in mind (quiet, below), and the status line would offer the crew the way home at every moment: asked for, they still get it.
    this.home = ret.homeward;
    ret.homeward = false;
    this.radio = new Radio(job, RADIO, this.radio ? this.radio.tries : 0);
    this.gates = new Gates(ctx, job);
    this.missed = false;   // whether it has been told that where it is down is no pad
    this.people = peopleOf(job);
    this.stones = job.stones ? new Stones(ctx, job.stones.many) : null;   // drawn where the core has them (game-stones.js)
    this.boards = Boolean(this.people) || job.asks.some((q) => q.ask === 'aboard');   // somebody comes aboard in it
    // the best lap there has been, to fly beside; and this one, kept as it is flown, in case it is a better
    this.ghost = job.ghost ? { best: loadGhost(() => window.localStorage, job.id), lap: new Lap(), view: new GhostView(ctx), row: job.asks.findIndex((q) => q.must !== undefined && q.ask === 'lap'), ahead: null } : null;
    this.early = null;
    this.foot = {};
    this.coming = this.near = this.out = this.back = this.high = 0;
    this.stood = false;
    this.rock = null;
    this.low = null;
    this.acts = [];
    this.news = new NerveNews();
    this.news.look(core.nerve, core.nerveCalls);
    this.named = null;
    this.where.textContent = `No. ${numberOf(job)} · ${job.where}`;
    this.title.textContent = job.name;
    this.text.textContent = again ? '' : job.text.join(' ');
    this.caps.replaceChildren(...(again ? [] : [capsOf(job, this.touch), ...(nerveOf(job) ? [el('p', { className: 'how', textContent: nerveOf(job) })] : [])]));
    this.naming = again ? 1.3 : CARD_S;
    document.getElementById('say').textContent = '';
    ctx.say('');
    this.card.classList.add('shown');
    document.body.classList.add('naming');
    document.body.classList.toggle('job-here', !job.asks.some((q) => ['orbit', 'dock', 'pad', 'lap'].includes(q.ask)));   // the Ring's own mark is for whoever is bound for it
    state.cut = true;
  },

  // Nothing of it left on the page, whoever goes on.
  end() {
    this.stopReel();
    if (this.gates) this.gates.dispose(this.ctx);
    if (this.ghost) this.ghost.view.dispose(this.ctx);
    if (this.stones) this.stones.dispose(this.ctx);
    this.best.hide();
    this.gap.style.display = 'none';
    this.gates = this.people = this.ghost = this.stones = null;
    deckView.out = false;
    this.job = this.result = this.ctx.game.job = null;
    this.ctx.game.from = undefined;
    this.shown = false;
    this.ending.classList.remove('shown');
    document.body.classList.remove('ended', 'naming', 'job-here', 'told');
    this.card.classList.remove('shown');
    this.told.classList.remove('shown');
    this.mark.hide();
    if (this.director) { fd.mode = this.director; this.director = ''; }
    if (this.home) ret.homeward = true;
    this.home = false;
  },

  command(c, ctx) {
    if (c.startsWith('job-')) { scenes.show(ctx, false); this.start(ctx, c.slice(4)); return true; }
    if (!this.job || scenes.placing) return false;
    if (tour.issuing) { this.end(); return false; }   // the crew's flight now
    if (c === 'walk' && !this.shown && !(ctx.core.dock.docked > 0.5) && !(ctx.core.deck.onDeck > 0.5)) return true;   // Enter, by whoever has just begun it with that key: there is nowhere to walk to
    if (c === 'reset' || (this.shown && c === 'walk')) { this.start(ctx, this.job.id, { again: true }); return true; }   // Backspace, and Enter on the end's card
    if (this.shown && ['scenes', 'log', 'places', 'challenges'].includes(c)) { this.end(); scenes.show(ctx, true, c === 'scenes' ? 'log' : c); return true; }
    if (c === 'crew' && this.home && !this.result && Math.round(ctx.core.s.auto) === AUTO.off && ctx.core.s.prop > 0) {
      ret.homeward = true;
      ctx.core.auto(AUTO.return);
      ctx.say('The crew has it: home to KDFW 17C from here');
      return true;
    }
    if (this.shown && !['help', 'quality', 'sound'].includes(c)) { this.end(); return c === 'job-on'; }   // flown on: it has been read
    return false;
  },

  // ---- while it is flown -----------------------------------------------------------------------------------------------

  line(ctx) {
    if (!this.job || this.result) return null;
    // (above: with the deck gone there is nothing left to be over, and the wave is there: high enough stays said)
    const q = this.job.asks[Math.round(this.j.next) - 1], place = q && q.close ? placeFrom(q.at, ctx.core.s) : {};
    const line = lineOf(this.job, this.j, this.rows, { ...place, above: q && q.enough && ctx.core.rig ? (ctx.core.rig.gone > 0.5 ? Infinity : ctx.core.rig.above) : 0, people: this.people, coming: this.boards ? this.coming : 0, eta: this.job.wave && ctx.core.sea.wave > 0.5 ? ctx.core.sea.waveEta : 0, hover: this.standing(ctx), stand: this.stand(ctx), own: this.foot.own, air: !(ctx.s.onGround > 0.5), touch: this.touch }), hands = ctx.input.hands, held = hoverStatus(ctx.core.hover, ctx.s, this.touch), own = held || handsStatus(ctx.core.tv, ctx.s, hands, { touch: this.touch });
    if (!line) return null;
    // under it: the wing letting go before anything; how to fly it, on the wheels; what one may, for a while after the card and once all is done; and then the hands
    const extras = this.job.asks.filter((q, i) => (q.may || q.kept) && !(this.j.settled > 0 && this.rows[`stands${i}`] !== 0)).map((q) => q.words).join(' · ');
    // round the Ring's floor, what the lap is flown by is under the line all the way: the height, which is the air there is, and the speed (the ghost has its own place)
    if (this.ghost) { const d = ctx.core.deck, ra = ctx.core.ringAir, f = ctx.P ? floorOf(ctx.s, ctx.P) : null, lap = this.job.asks[this.ghost.row]; return { line, hint: [f && !inBand(f) ? 'out of the wheel: nose down, back between the walls' : !(ra.inside > 0.5) ? `${d.height.toFixed(0)} m up, over the air: there is none from 300 m. Nose down` : d.height > lap.under ? `${d.height.toFixed(0)} m up: over ${lap.under} m does not count` : `${d.height.toFixed(0)} m over the floor`, `${Math.hypot(d.along, d.across).toFixed(0)} m/s`, this.j.t < EXTRAS_S ? extras : ''].filter(Boolean).join(' · ') }; }
    // down to a pad in the deck's hold: when to let go of the stick, all the way; and on the floor beside the pad, that it is not the pad
    const next = Math.round(this.j.next), ask = next > 0 ? this.job.asks[next - 1] : null;
    if (ask && ask.ask === 'pad' && Math.round(ctx.s.sas) === ctx.SAS.deck && Math.round(ctx.s.auto) === AUTO.off) {
      const way = padWay(ctx.core.deck, ask.pad >= 0 ? ask.pad : 1, { touch: this.touch });
      if (way.line && !this.missed && !(this.radio.now && this.j.t < this.radio.now.t + 1.5)) { this.missed = true; this.radio.say(ask.missed || '', this.j.t); }   // once the line before it has had its second and a half: a line that waits is lost to the next that comes
      return { line: way.line || line, hint: this.j.t < 6 ? extras : way.hint || extras };
    }
    const stone = this.stones && !(this.j.settled > 0) ? stoneHint(this.rocks, ctx.s, SAS, { touch: this.touch, lever: ctx.input.hands.throttle }) : '';
    const goes = stone || (held || (own && /WING/.test(own.line)) ? own.hint : ''), wheels = ctx.s.onGround > 0.5 || ctx.s.gear > 0.5;
    if (this.job.id === 'first-light' && !goes && Math.round(ctx.s.auto) === AUTO.off && !(this.j.settled > 0)) {
      const guide = firstLightGuide(ask, ctx.s, hands, this.rows[`got${next - 1}`], this.touch || ctx.input.flown);
      if (guide) return { line: guide.line || line, hint: guide.hint };
    }
    return { line, hint: goes || (wheels && coach(ctx.s, hands, this.touch)) || (this.j.t < EXTRAS_S || this.j.settled > 0 ? extras : '') || (own && own.hint) || extras };
  },

  // Whether the hover holds the craft over a spot, or has set it down: from then on a thing to do may have another line (jobs.json, hover).
  standing(ctx) { const h = ctx.core.hover, phase = Math.round(h.phase); return h.on > 0.5 && (phase === HOVER.hold || phase === HOVER.down); },

  // On the way to a stand over the place that is to be gone to next, for a thing to do that is done on the hover (game-jobs.js, standOf): or null.
  stand(ctx) {
    const q = this.job && !this.result ? this.job.asks[Math.round(this.j.next) - 1] : null;
    return q && q.at && q.hover ? standOf(q.at, ctx.core.hover, [ctx.core.s.siteE, ctx.core.s.siteN, ctx.core.s.siteU]) : null;
  },

  // Each frame, between the hands' being read and the core's having them: on that way the pedals are the page's, which turns the nose to the place, until
  // the pilot's own foot is on them (noseHand).
  steer(ctx) {
    if (!this.job || this.result || this.reel) return;
    const hands = ctx.input.hands;
    hands.yaw = noseHand(this.stand(ctx), hands.yaw, this.foot);
  },

  // Something the address asked for that there is not: said from the first picture on, for six seconds of the flight. Said as the page starts, it was gone before anything was seen
  // (a word stands three and a half seconds, and the page takes longer to come up), and ?job=milk-run opened the runway without a word.
  notice(words) { this.unknown = { words, from: null }; },

  update(ctx) {
    if (this.unknown) {
      const u = this.unknown;
      u.from ??= ctx.core.s.t;   // by the flight's own time: the first pictures of a page can take seconds each
      if (ctx.core.s.t - u.from > NOTICE_S) this.unknown = null; else ctx.say(u.words);
    }
    if (!this.job) return;
    if (fd.mode && fd.mode !== 'off') { this.director = fd.mode; fd.mode = 'off'; }   // kept, and given back at the end
    this.named ??= ctx.now;   // the first drawn frame, including a cold start from a job link
    const naming = ctx.now < this.named + this.naming * 1000;
    if (!naming && this.card.classList.contains('shown')) { this.card.classList.remove('shown'); document.body.classList.remove('naming'); }
    if (this.boards) this.crowd(ctx);
    if (this.ghost) this.haunt(ctx);
    deckView.out = Boolean(this.job.dark) && !this.result && !(this.j.settled > 0);   // the floods are out until the craft is down: then somebody finds the switch
    if (this.stones) this.stones.update(ctx, this.rocks);
    if (this.reel) { this.lens(ctx); return; }   // after those that set the page's own
    const j = this.j, now = Math.round(j.now), next = Math.round(j.next);
    for (const e of this.news.look(ctx.core.nerve, ctx.core.nerveCalls)) if (e.act) this.acts.push(e);
    // what the dispatcher has to say; not while the card is up, which is the dispatcher's
    const words = this.result ? '' : this.radio.hear(j, this.job.asks.map((_, i) => this.rows[`stands${i}`]), this.job.asks.map((_, i) => this.rows[`got${i}`]));
    if (words && this.words.textContent !== words) this.words.textContent = words;
    if (this.told.classList.contains('shown') !== (!!words && !naming)) { this.told.classList.toggle('shown', !!words && !naming); document.body.classList.toggle('told', !!words && !naming); }
    const q = !this.result && next > 0 ? this.job.asks[next - 1] : null;
    this.gates.update(ctx, this.result ? 0 : next, this.job.asks.map((_, i) => Math.round(this.rows[`stands${i}`])));
    const rock = q && q.ask === 'stones' ? Math.round(this.rocks.next) - 1 : -1;
    if (rock >= 0) this.mark.show(ctx, [this.rocks[`e${rock}`], this.rocks[`n${rock}`], this.rocks[`u${rock}`]], q.mark || '', this.rocks[`radius${rock}`]);   // the one to see to next: the ring round it, and not over it
    else if (q && (q.at || q.e !== undefined) && !(this.coming > 0)) this.mark.show(ctx, q.at || [q.e, q.n, q.u], q.mark || '', this.job.id === 'first-light' && q.ask === 'pass' ? q.within : 0);
    else if (q && q.ask === 'pad' && q.mark && ctx.P) this.mark.show(ctx, poseOf([((q.pad >= 0 ? q.pad : 1) - 1) * RING.deck.padSpacing, 0, 0, 0, 0, 0], floorOf(ctx.s, ctx.P), ctx.core.deck.sectorS, ctx.P).at, q.mark);   // a pad goes round with the floor: where it is now (any pad asked: the middle one)
    else this.mark.hide();
    if (!this.result && (now === JOB.done || now === JOB.lost)) {
      const better = now === JOB.done ? keepDone(this.done, this.job.id, { mark: Math.round(j.mark), t: j.t, nerve: j.banked }, () => window.localStorage) : null;
      const stands = this.job.asks.map((_, i) => ({ stands: Math.round(this.rows[`stands${i}`]), got: this.rows[`got${i}`] }));
      this.result = { j: { ...j }, better, stands, ret: { ...ctx.core.ret }, aboard: ctx.core.rig ? ctx.core.rig.aboard : 0 };
      if (this.ghost && better && (better.t || !this.ghost.best)) keepGhost(() => window.localStorage, this.job.id, this.ghost.lap);   // the lap to beat next time
      if (better && ctx.sound && ctx.sound.cue) ctx.sound.cue('chime');
    }
    if (this.result && !this.shown && (ctx.s.t >= this.result.j.overT + SETTLE || ctx.s.crashed > 0)) this.show(ctx);
  },

  // The best lap flown again beside this one, while this one is kept: where it was so long after its start, on the floor as it is under the craft now; and
  // how far ahead of it the craft is. Nothing of it while the reel runs, which shows the lap that was flown.
  haunt(ctx) {
    const g = this.ghost, core = ctx.core, on = !this.result && !this.reel && Math.round(this.j.now) === JOB.on, rounds = this.rows[`got${g.row}`];
    if (on) g.lap.mark(this.j.t, core.deck, core.ringAir, rounds);
    const f = on && g.best && ctx.P ? floorOf(ctx.s, ctx.P) : null, was = f && inBand(f) ? g.best.at(this.j.t) : null;
    const pose = was ? poseOf(was, f, core.deck.sectorS, ctx.P) : null;
    g.view.update(ctx, pose, ctx.P);
    if (pose) this.best.show(ctx, pose.at, 'your best'); else this.best.hide();
    g.ahead = on && g.best ? ahead(g.best, this.j.t, rounds) : null;
    // a first lap has no ghost to show: said once, a little way in, that this one is being kept for the next
    if (on && !g.best && !g.told && this.job.firstLap && this.j.t > 18 && !(this.radio.now && this.j.t < this.radio.now.t + 1.5)) { g.told = true; this.radio.say(this.job.firstLap, this.j.t); }
    // large, and in two colours: ahead of it, or behind; not in the first seconds, when both are where they began
    const by = g.ahead, told = by !== null && this.j.t > 2.5, words = told ? `${Math.abs(by).toFixed(1)} s ${Math.abs(by) < 0.05 ? 'level' : by > 0 ? 'ahead' : 'behind'}` : '';
    if (this.gap.style.display !== (told ? 'block' : 'none')) this.gap.style.display = told ? 'block' : 'none';
    if (told && this.gapBy.textContent !== words) { this.gapBy.textContent = words; this.gap.className = Math.abs(by) < 0.05 ? '' : by > 0 ? 'ahead' : 'behind'; }
  },

  // Who waits for the craft, and comes aboard while it stands: the job's own people, or the platform's nine, who are the sea's (rig-crew.js). It is all the core's readouts,
  // so while the reel runs it is as it was. coming: s they have been at it, 0 while they are not.
  crowd(ctx) {
    const s = ctx.core.s, who = this.people, row = who ? this.job.people.ask : this.job.asks.findIndex((q) => q.ask === 'aboard'), got = this.rows[`got${row}`], left = !(this.rows[`stands${row}`] > 0);
    this.coming = who ? (left && s.onGround > 0.5 ? got : 0) : ctx.core.rig.coming;
    if (!left && !this.reel && !this.early && ctx.replay && ctx.replay.tape) this.early = ctx.replay.tape.cut(s.t - 21, s.t);   // kept for the end, before the tape wears it away
    if (!who) return;
    const list = who.list(got, { P: ctx.P, axes: ctx.axes, ladder: LADDER.foot, standing: this.coming > 0, aboard: (since, q) => ctx.folk.aboard(since, q) });
    if (!list.length) return;
    if (this.coming > 0) ctx.folk.hatch();
    ctx.folk.put(list);
  },

  // The eye, while the reel runs: its shot's. And while the craft stands still for people to come aboard, which is nothing to do but wait: over there,
  // where one sees them run; it goes round and comes back in a second or two, and only from the chase.
  pose(ctx, base, at) {
    const r = this.reel;
    if (!r) {
      // All aboard, and the great wave on its way: the eye goes round to where one sees it come, shoreward of the craft and a little to a side, and looks out to sea
      // over it. Only from the chase, only while the hover has the craft (its keys are height then, and the nose's way is nothing to steer by), and never against a hand
      // that looks about for itself.
      const chase = base;
      base = this.standEye(ctx, base, at);
      const sees = this.waveEye(ctx, base, at) || this.stoneEye(ctx, base, at);
      if (sees) return sees;
      const there = this.boards && this.coming > 0 && !this.result && ctx.input.hands.throttle < 0.6 && ctx.VIEWS[ctx.state.view] === 'chase';
      this.near = Math.min(1, Math.max(0, (this.near || 0) + (there ? ctx.dt / 2.2 : -ctx.dt / 1.2)));
      if (!this.boards || !(this.near > 0) || !this.job.eye) return base === chase ? null : base;
      const u = this.still ? Number(this.near > 0.5) : eased(this.near), to = ladderEye(this.job.eye, this.coming, { ...at, ladder: LADDER.foot }), mix = (a, b) => a.map((x, i) => x + (b[i] - x) * u);
      return { ...base, eye: mix(base.eye, to.eye), target: mix(base.target, to.target), up: mix(base.up, to.up) };
    }
    const seen = r.shots[r.i].cam === 'people' ? { ...ladderEye(this.job.eye, this.coming, { ...at, ladder: LADDER.foot }), fov: 50 } : reelCamera(r.shots[r.i], r.set, ctx.core.s, r.t, r.frame), c = window.innerWidth > 900 ? aside(seen, ctx.camera.aspect) : seen;
    r.fov = c.fov;
    this.lens(ctx);
    return { eye: c.eye, target: c.target, up: c.up };
  },
  // On the way to a stand over a place, down onto it, and while the craft stands there on its wheels, the eye is lifted to where the ring on the ground is seen before
  // the craft (game-reel.js, standEyeOf): only from the chase, and never against a hand that looks about for itself. On the platform's deck the chase's own eye, behind
  // the tail of a craft that came in from the shore, is behind the roof of the quarters.
  standEye(ctx, base, { P, up }) {
    const stand = this.stand(ctx), h = ctx.core.hover, down = this.stood && h.on > 0.5 && Math.round(h.phase) === HOVER.down;
    const on = ((Boolean(stand) && stand.is !== 'stops') || down) && !this.result && ctx.VIEWS[ctx.state.view] === 'chase' && !ctx.input.look.dragging;
    if (stand) this.stood = true;
    else if (!down) this.stood = false;
    this.high = Math.min(1, Math.max(0, (this.high || 0) + (on ? ctx.dt / STAND_EYE.turns : -ctx.dt / 1.2)));
    if (!(this.high > 0)) return base;
    if (on) this.spot = down ? add(P, scale(up, -3)) : [h.spotE, h.spotN, h.spotU];
    return standEyeOf(base, P, up, this.spot || P, this.still ? Number(this.high > 0.5) : eased(this.high));
  },
  waveEye(ctx, base, { P, up }) {
    const row = this.job && this.job.wave ? this.job.asks.findIndex((q) => q.ask === 'aboard') : -1, sea = ctx.core.sea;
    const on = row >= 0 && !this.result && this.rows[`stands${row}`] > 0 && sea.wave > 0.5 && sea.waveEta > -4 && this.standing(ctx) && ctx.VIEWS[ctx.state.view] === 'chase' && !ctx.input.look.dragging;
    this.out = Math.min(1, Math.max(0, (this.out || 0) + (on ? ctx.dt / WAVE_EYE.turns : -ctx.dt / 1.2)));
    if (!(this.out > 0)) return null;
    const shore = this.shore ||= toSite(add(scale(LEVEL.east, TO_SHORE[0]), scale(LEVEL.north, TO_SHORE[1])), siteAxes(ctx.START.lat, ctx.START.lon));
    const high = Math.hypot(P[0], P[1], P[2] + RE) - RE;
    if (on) this.low = Math.min(this.low ?? high, high);
    const to = waveEyeOf(P, up, shore, { climbed: high - (this.low ?? high), rise: Math.min(1, Math.max(0, (WAVE_EYE.rises - sea.waveEta) / (WAVE_EYE.rises - WAVE_EYE.risen))) }), u = this.still ? Number(this.out > 0.5) : eased(this.out), mix = (a, b) => a.map((x, i) => x + (b[i] - x) * u);
    return { ...base, eye: mix(base.eye, to.eye), target: mix(base.target, to.target), up: mix(base.up, to.up) };
  },
  // With the bells turned to a stone and that near, the eye goes beyond the craft from it and looks back at it over the craft (game-reel.js, stoneEyeOf): only from the chase.
  stoneEye(ctx, base, { P, up }) {
    const k = this.rocks, i = this.stones && !this.result ? Math.round(k.next) - 1 : -1;
    const on = i >= 0 && Math.round(ctx.s.sas) === SAS.retrograde && k[`range${i}`] < STONE_EYE.from && k[`closing${i}`] > -30 && ctx.VIEWS[ctx.state.view] === 'chase' && !ctx.input.look.dragging;
    this.back = Math.min(1, Math.max(0, (this.back || 0) + (on ? ctx.dt / STONE_EYE.turns : -ctx.dt / 1.2)));
    if (i >= 0) this.rock = [k[`e${i}`], k[`n${i}`], k[`u${i}`]];
    if (!(this.back > 0) || !this.rock) return null;
    const to = stoneEyeOf(P, this.rock, up), u = this.still ? Number(this.back > 0.5) : eased(this.back), mix = (a, b) => a.map((x, j) => x + (b[j] - x) * u);
    return { ...base, eye: mix(base.eye, to.eye), target: mix(base.target, to.target), up: mix(base.up, to.up) };
  },
  lens(ctx) { if (ctx.camera.fov !== this.reel.fov) { ctx.camera.fov = this.reel.fov; ctx.camera.updateProjectionMatrix(); } },

  // ---- how it went ------------------------------------------------------------------------------------------------------

  show(ctx) {
    const { j, better, stands } = this.result, job = this.job, lost = Math.round(j.now) === JOB.lost, mark = Math.round(j.mark), best = this.done[job.id];
    const rows = job.asks.map((q, i) => ({ q, ...stands[i] })).filter(({ q, stands: st }) => !q.keep || st < 0);
    const detail = (q, st, got) => job.id === 'first-light' && q.ask === 'pass' && st <= 0 ? outsidePass(q, got) : gotWords(q, got, this.result.ret);
    const li = ({ q, stands: st, got }) => el('li', { className: st > 0 ? '' : 'not' }, el('b', { textContent: st > 0 ? '✓' : '–' }), el('span', { textContent: q.words[0].toUpperCase() + q.words.slice(1) }), el('em', { textContent: detail(q, st, got) }));
    const way = (cmd, words, key) => {
      const b = el('button', { type: 'button' }, words, ...(key ? [el('kbd', { textContent: key })] : []));
      b.addEventListener('click', (e) => { e.stopPropagation(); ctx.input.commands.push(cmd); });
      return b;
    };
    // nerve, where some was earned; and the time beside it, or by itself, to the tenth, where the job is against the clock and one's own ghost
    const earned = j.banked > 0 || (best && best.nerve > 0), time = job.ghost ? lapClock : clock;
    const nerve = earned || (job.ghost && !lost) ? [el('div', { className: 'nerve' }, ...(earned ? [el('span', {}, 'Nerve', el('b', { textContent: points(j.banked) }), better && better.nerve && !better.first ? el('u', { textContent: 'your most' }) : best ? `most ${points(best.nerve)}` : '')] : []),
      ...(lost ? [] : [el('span', {}, 'Time', el('b', { textContent: time(j.t) }), better && better.t && !better.first ? el('u', { textContent: 'your best' }) : better && better.first && job.ghost ? 'kept: it flies beside you next time' : best ? `best ${time(best.t)}` : '')]))] : [];
    const marks = el('div', { className: 'marks' }, ...[1, 2, 3].map((k) => el('i', { className: !lost && mark >= k ? 'on' : '' })));
    marks.setAttribute('role', 'img');
    const last = Radio.last(job, RADIO, { done: !lost, mark, why: Math.round(j.why), aboard: this.result.aboard });
    marks.setAttribute('aria-label', lost ? 'not done' : MARKS[mark]);
    const next = !lost && nextPlayable(JOBS, this.done, this.touch, job);
    const onward = next ? way(`job-${next.id}`, `Next · ${next.name}`) : way('scene-approach', 'Land inside the Ring');
    onward.className = 'next';
    this.ending.replaceChildren(el('div', { className: 'in' }, el('small', { className: 'name', textContent: `No. ${numberOf(job)} · ${job.name}` }), el('h2', { textContent: saidOf(job, j) }), ...(last ? [el('p', { className: 'last' }, el('b', { textContent: 'RING' }), last)] : []), marks, el('ul', {}, ...rows.map(li)), ...nerve,
      el('div', { className: 'keys' }, way('reset', 'Again', 'Enter'), onward, way('scenes', 'Flight log', '\\'), way('job-on', 'Fly on', 'Esc'))));
    this.shown = true;
    this.ending.classList.add('shown');
    document.body.classList.add('ended');
    ctx.input.held.clear();
    this.startReel(ctx);
  },

  key(e) {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const ways = [...this.ending.querySelectorAll('.keys button')], at = ways.indexOf(document.activeElement), step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1, Tab: e.shiftKey ? -1 : 1 }[e.key];
    if (step) { e.preventDefault(); e.stopImmediatePropagation(); ways[(at + step + ways.length) % ways.length].focus(); return; }
    if (e.key === 'Escape') { e.stopImmediatePropagation(); this.ctx.input.commands.push('job-on'); return; }
    if (e.key === 'Enter' && at < 0) { e.stopImmediatePropagation(); if (!e.repeat) this.ctx.input.commands.push('reset'); return; }
    if (['w', 'a', 's', 'd', 'q', 'e', ' ', '=', '-', 'z', 'x'].includes(e.key.toLowerCase()) || e.key.startsWith('Arrow')) { e.preventDefault(); if (at < 0) e.stopImmediatePropagation(); }   // a hand still on the stick chooses nothing
  },

  // ---- seen again behind it ---------------------------------------------------------------------------------------------

  // The core stands still, not a step taken, and hands the page the tape's readouts in place of its own, as replay-view.js does.
  startReel(ctx) {
    const { core, state } = ctx, tape = ctx.replay && ctx.replay.tape, over = this.result.j.overT;
    const late = tape && tape.cut(Math.max(over - 45, over - this.result.j.t), over + SETTLE + 0.2), clip = late && joined(this.early, late), done = Math.round(this.result.j.now) === JOB.done;
    if (!clip || clip.to - clip.from < 2) { this.reel = null; this.warp = state.warp; state.warp = 0; this.held = true; return; }
    const touch = this.job.asks.some((q) => ['land', 'pad', 'dock'].includes(q.ask)) ? lastTouch(core) : null, scratch = this.scratch = scratchFor(clip);
    const own = ownShots(clip, Math.min(over, clip.to), scratch, { boards: this.boards && this.job.eye ? (was) => (this.people ? was.jobRows[`got${this.job.people.ask}`] : was.rig.coming) : null, way: this.job.wave && done ? toSite(add(scale(LEVEL.east, TO_SHORE[0]), scale(LEVEL.north, TO_SHORE[1])), siteAxes(ctx.START.lat, ctx.START.lon)) : null });
    // a lap has no acts to see again: its last seconds, by each of the cameras in turn, the line last
    const acts = this.ghost && !this.acts.length ? [11, 6, 1].map((before) => ({ t: over - before, worth: 1 })) : this.acts;
    const shots = [...own, ...(own.length > 1 ? [] : reelOf(late, acts, Math.min(over, clip.to), touch && touch.t > over - this.result.j.t ? touch : null))];
    if (!shots.length) return;
    const was = { state: { warp: state.warp, view: state.view, heading: state.heading, flier: state.flier }, hands: { ...ctx.input.hands }, look: { ...ctx.input.look } };
    const f = ctx.P && ctx.core.ringAir && ctx.core.ringAir.open > 0.5 ? floorOf(core.s, ctx.P) : null, frame = f && inBand(f) ? ringFrame(() => core.deck) : EARTH;   // where it ended
    this.reel = { clip, shots, i: 0, t: shots[0].from, was, frame, set: setUp(shots[0], clip, this.scratch, frame) };
    core.read = () => clip.at(this.reel.t, core).s;
    core.read();
    state.view = ctx.VIEWS.indexOf('from the Ring');   // the one view no other part moves the eye in; the eye is the shot's (pose)
    state.cut = true;
  },

  stopReel() {
    const r = this.reel, ctx = this.ctx;
    if (this.held) { this.held = false; if (ctx.state.warp === 0) ctx.state.warp = this.warp || 1; ctx.state.debt = 0; }
    if (!r) return;
    this.reel = null;
    delete ctx.core.read;   // the core's own again
    ctx.core.read();
    Object.assign(ctx.state, r.was.state, { debt: 0, cut: true });
    Object.assign(ctx.input.hands, r.was.hands);
    Object.assign(ctx.input.look, r.was.look, { dragging: false });
    game.news.reset();
    game.clear();
  },

  // Each frame before the core would step: it takes none while the reel runs, and the reel goes round.
  slow(ctx) {
    const r = this.reel;
    if (!r) return Infinity;
    const shot = r.shots[r.i];
    r.t += Math.min(ctx.dt, 0.1) * shot.speed;
    if (r.t >= shot.to) {
      r.i = (r.i + 1) % r.shots.length;
      r.t = r.shots[r.i].from;
      r.set = setUp(r.shots[r.i], r.clip, this.scratch, r.frame);
      ctx.state.cut = true;
      game.news.reset();
    }
    return 0;
  },
};
// The job's line, for features.js to have before the lines of the ways of flying.
export const jobLine = { name: 'job-line', status: (ctx) => log.line(ctx) };
