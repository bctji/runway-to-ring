import { sourceText } from './i18n/dom20.js';
// walk-view.js — a walk inside the ring, on the page. The walk's core (orbit_walk.h) runs on the same fixed steps
// as the flight's, which goes on underneath (docked, or standing on the deck, the craft rides with the ring), so the
// ring keeps turning and keeps its orbit. While walking this feature draws the whole frame, first person from the
// walker's eye: the real sky first (the flight's far scene, the ray-cast Earth and the stars, from where the eye is in
// the site frame), then the ring's inside over it in two passes, far and near. Under the roof that is walk-world.js's
// alone; in the open world it is the Ring as the flight sees it, the craft where it stands, and what walk-world.js has
// of the near world (walk-open.js). Keyboard, mouse, gamepad and touch. MIT.
//
// Out in the open world a walk starts at the foot of the craft's ladder: Enter, landed on a pad with the drive off. The
// flight's hands are kept as they were and given back at the hatch, so that it flies on from exactly where it was.

import * as THREE from 'three';
import {DT} from './core.js';
import {sampleWalk29} from './memory29-world-path.js';
import {XREvaBody16} from './xr-eva16-body.js';
import {Suit16} from './eva16.js';
import {EvaScene16} from './eva-scene16.js';
import {bindPack16} from './eva-desktop16.js';
import { FEATURES } from './features.js';
import { NO, PLACE, USE, WALK, WALK_OUT, WHERE, WalkCore } from './walk-core.js';
import { districtAt } from './districts.js';
import { onStreet } from './city-lanes.js';
import {words26} from './journey26-words.js';
import {parkedCraft26} from './fx-now.js';
import {withHold27} from './clear27-deck.js';
import {withClearance26} from './clearance26.js';
import {withLine26} from './line26-plan.js';
import {line26} from './line26.js';
import { ringLine } from './transit-view.js';
import { visit, withVisit } from './visit-walk.js';
import { gait } from './visit-gait.js';
import { LandTeller, withDeck } from './walk-land.js';
import {
  DOWN_S, RF, W, airWords, between, clamp, feltUp, inHall, ladderView, moving, outside, outward, ringDirToSite, ringFrame, ringToSite, siteDirToRing, skyWindow, spinward,
  readingFov, sunFor, surfaceAt, surfaceOn, throwSpeed, viewAxes, walkLines, FIRST_S, firstSteps, walkFew, walkLinesNarrow, walkStatus, wayOut,
} from './walk-math.js';
import {equipmentEye25} from './service25-scene.js';
import { walkView11,drawWalk11 } from './xr-walk-render11.js';
import {move14,ringSite14,besideCell14,placeCell14} from './xr-steps14.js';
import { WatchArrival } from './arrival-view.js';
import { OpenStage } from './walk-open.js';
import { airAt } from './ring-air.js';
import { BallPlay } from './walk-ball.js';
import { Terminal } from './terminal.js';
import { helpHtml } from './input.js';
import { WalkWorld } from './walk-world.js';
import { within } from './cut.js';

const WARPS = [1, 2, 5, 10, 25, 50];
const TURN_RATE = 1.8;     // rad/s: the arrow keys and a gamepad's right stick at full
const MOUSE = 0.0022;      // rad per pixel, the mouse held
const DRAG = 0.005;        // rad per pixel, dragged
const LEAN = 0.25;         // how far the view leans toward the felt up: the inner ear's share (chosen)
const NEAR_SPLIT = 40;     // m: the interior's two passes meet here

export const HELP_WALK = [
  ['W S / ↑ ↓', 'walk forward / back'],
  ['A D', 'step left / right'],
  ['← →', 'turn'],
  ['drag, or click', 'look; a click holds the mouse, Esc lets go'],
  ['Shift', 'run'],
  ['T', 'Ring Line · select a district, Enter to arrive early, Esc to return'],
  ['P', 'arm or stow the EVA pack on dry open ground. B opens Pack flight in VR'],
  ['J', 'walking motion · Natural, Reduced or Steady'],
  ['I', 'Watch my arrival · open or fold the recording controls'],
  ['K / L / U', 'play or pause the ship, look at it, or restore the parked aircraft'],
  ['E', 'use the glass lift at the amber Gateway entrance'],
  ['Space', 'jump'],
  ['E, Enter', 'use: a lift, its call, the hatch or the ladder to the craft'],
  ['F  G', 'drop a ball; throw one, harder the longer G is held'],
  [', .', 'time slower / faster'],
  ['Backspace', 'back to where the walk began'],
  ['H', 'this help'],
];

// The same on a touch screen.
export const HELP_WALK_TOUCH = [
  ['Watch my arrival', 'step away from the aircraft, then choose your recording'],
  ['the stick', 'walk; to the sides, step aside'],
  ['drag', 'turn and look'],
  ['RUN', 'run, or walk again'],
  ['JUMP', 'jump'],
  ['USE', 'a lift, its call, the hatch or the ladder to the craft'],
  ['BALL', 'a tap drops a ball; held, it throws one, harder the longer'],
  ['TIME − +', 'time slower / faster'],
  ['RESTART', 'back to where the walk began'],
  ['', 'a tap on this help puts it away'],
];

// While walking, the flight's own overlays go: the markers, the throttle, and the canvases the flight's features
// draw in their update hooks (the docking reticle, the flight director's display, the deck's approach display,
// the map), which do not run while the walk draws the frame and would stay on the screen as last drawn.
export const FLIGHT_OVERLAYS = ['fpm', 'target', 'throttle', 'dock-reticle', 'fd-display', 'deck-approach', 'map'];

// On a touch screen the walk's own four (JUMP, USE, RUN, BALL) stand where the throttle was, under the right
// thumb, and the page's few the walk keeps (TIME − +, HELP, RESTART) go in a row over them and the stick, clear
// of both; the page's USE is the walk's USE there, so it goes.
const CSS = `
  ${FLIGHT_OVERLAYS.map((id) => `body.walking #${id}`).join(', ')} { display: none !important; }
  body.walking #buttons button { display: none; }
  body.walking #buttons button[data-cmd="walk"], body.walking #buttons button[data-cmd="slower"], body.walking #buttons button[data-cmd="faster"],
  body.walking #buttons button[data-cmd="help"], body.walking #buttons button[data-cmd="reset"] { display: block; }
  #walk-touch { display: none; position: absolute; right: var(--edge-r); bottom: var(--edge-b); grid-template-columns: repeat(2, 62px);
    gap: 10px; pointer-events: auto; }
  @media (pointer: coarse) {
    body.walking #walk-touch { display: grid; }
    body.walking #buttons, body.walking #buttons.open { left: var(--edge-l); right: var(--edge-r); top: auto; bottom: calc(var(--edge-b) + 146px);
      max-width: none; margin: 0; padding: 0; background: none; border: 0; grid-template-columns: repeat(4, minmax(0, 1fr)); align-content: end; }
    body.walking #buttons button[data-cmd="walk"] { display: none; }
  }
  #walk-touch button { width: 62px; height: 62px; border-radius: 50%; font: 600 11px/1 var(--sans); letter-spacing: 0.06em; color: var(--ink);
    background: var(--glass); border: 1px solid var(--line); touch-action: none; -webkit-user-select: none; user-select: none; }
  #walk-touch button.on { border-color: var(--vector); color: var(--vector); }
  @media (pointer: coarse) {   /* before the hangar's screen: its two keys, a way back, and nothing over the glass or under it */
    body.walking.walk-reading #buttons, body.walking.walk-reading #stick, body.walking.walk-reading #walk-touch .ball, body.walking.walk-reading #walk-dot { display: none !important; }
    body.walking.walk-reading #walk-touch { left: var(--edge-l); grid-template-columns: 2fr 1fr 1fr; }
    body.walking.walk-reading #walk-touch button { width: auto; border-radius: 12px; }
  }
  #walk-dot { display: none; position: absolute; left: 50%; top: 50%; width: 4px; height: 4px; margin: -2px 0 0 -2px; border-radius: 50%;
    background: rgba(232, 238, 244, 0.75); box-shadow: 0 0 2px #000; }
  body.walking #walk-dot { display: block; }
  #walk-power { display: none; position: absolute; left: 50%; top: calc(50% + 16px); width: 88px; height: 3px; margin-left: -44px; border-radius: 2px;
    background: rgba(232, 238, 244, 0.22); overflow: hidden; }
  #walk-power i { display: block; height: 100%; width: 100%; transform-origin: 0 50%; background: #ffb35c; }
  #walk-air { display: none; position: absolute; inset: 0; pointer-events: none; background: radial-gradient(ellipse at 50% 50%, rgba(4, 6, 12, 0) 26%, rgba(4, 6, 12, 0.92) 78%); }
`;

// The page's commands the walk's own keys also give (input.js): Space the crew's, F the Moon's, G the gear's; the
// screen's throttle, hidden while walking. Taken by the walk without a word.
const WALK_KEYS = new Set(['crew', 'moon', 'gear', 'hand-throttle']);

// Where ?walk starts the walk, for a look and for the page's tests: ?walk (the hatch), ?walk=lift, ?walk=floor, and with
// ?world=open, ?walk=craft (on the deck beside the craft, which the core sets down there).
function urlPlace() {
  try {
    const q = new URLSearchParams(location.search);
    if (!q.has('walk')) return null;
    return { lift: PLACE.lift, floor: PLACE.floor, craft: PLACE.craft }[q.get('walk')] ?? PLACE.hatch;
  } catch {
    return null;
  }
}
const SCENE_DECK = 8;   // orbit_scene.h's OC_SCENE_DECK, as scenes.js has it

const v = {
  on: false, core: null, world: null, cam: null, warp: 1, debt: 0, look: { heading: 0, pitch: 0 },
  prev: null, cur: null, drag: null, was: {}, usePulse: false, touchJump: false, jumpTap: false, touchRun: false, touchBall: false,
  pressed: new Set(),   // keys pressed since the last frame: a tap shorter than a frame still counts
  hudNext: 0, sayUntil: 0, saved: null, lean: null, toEcef: null, sun: null, ballMark: null, quality: null,
  // the open world's: where this walk began; the way down the ladder still to be seen, s; the land and who tells the core
  // of it; its frame; the ball's path; a throw being wound up; what was last said of the air
  began: null, down: null, land: null, stage: null, play: null, wind: null, airSaid: '', place: null, throwAt: 0,
  hall: -1,             // how far the eye has settled to the hangar's light, 0 to 1; under nought, not yet
  hub: -1,              // the same for the hub's hall, which has one exposure of its own
  terminal: null, readingOn: false, reading: 0, useHeld: false, worldOpen: false,   // the hangar's screen, and how far the eye has leant in to it
};

// What the open land's plan says is where the walker is (walk-world.js's plan), or null.
const placeNow = () => (v.world && v.world.plan && v.world.plan.placeAt && v.core && outside(v.core.o) ? v.world.plan.placeAt(v.core.o.s, v.core.o.c) : null);

function say(ctx, text) {
  ctx.say(text);
  v.sayUntil = performance.now() + 3500;
}

function makeCore(ctx) {
  if (v.core) return;
  v.core = new WalkCore(ctx.core.m);
  // what the walk says of itself, read with the flight's readouts after every step: ctx.core.walk (sound's footsteps)
  if (!ctx.core.walk && ctx.core.addBlock) ctx.core.addBlock('walk', '_oc_walk_out', '_oc_walk_out_len', WALK_OUT);
}

function makeWorld(ctx, open, boxes) {
  v.world = new WalkWorld(boxes, ctx);
  v.worldOpen = open;
  v.quality = null;
  v.cam = new THREE.PerspectiveCamera(60, 1, 0.05, NEAR_SPLIT);
  v.world.camera = v.cam;
  v.toEcef = ctx.frames.threeToEcef(ctx.START.lat, ctx.START.lon);
}

// What a walk in the open world will need, made on the way in to the Ring, a step at a time (features.js, ahead): some seconds of
// it, which stood between the key and the first step. A walk begun before it is done takes over what there is.
const AHEAD_M = 30000;
function* ahead(ctx) {
  while (!ctx.ring.open) yield;
  if (v.on) return;
  const boxes = (v.core || new WalkCore(ctx.core.m)).boxes();
  if (v.world && !v.worldOpen) leaveWorld(ctx);   // the last walk was in the other world
  if (!v.world) makeWorld(ctx, true, boxes);
  v.world.setQuality(ctx.quality);
  yield;
  if (!v.on && !v.stage) v.stage = new OpenStage(boxes);
  yield;
  if (!v.on && !v.play) v.play = new BallPlay();
  if (!v.on && !v.terminal) v.terminal = new Terminal();
  yield;
  watch(ctx);
  for (const step of v.world.nearAhead()) { yield; if (v.on) return; }
}
// Its scenes looked after as the flight's are: nothing in them is drawn before its shader is there (warm.js).
function watch(ctx) { for (const part of [v.world, v.stage, v.play, v.terminal]) if (part && ctx.warmer) ctx.warmer.watch(part.scene, v.cam); }
function leaveWorld(ctx) {
  if (ctx.warmer) ctx.warmer.unwatch(v.world.scene);
  if (v.world.dispose) v.world.dispose();
  v.world = null;
}

function start(ctx, place, rescue=null) {
  const site=rescue&&ringSite14(ctx,rescue);
  if(rescue&&!site)return false;
  makeCore(ctx);
  const why = v.core.refusal(place);
  if (why !== NO.none) {   // the core will not: say so rather than show the last walk
    say(ctx, wayOut({ refusal: why, docked: false, touch: ctx.hud && ctx.hud.touch }).say || 'A walk cannot start there');
    return false;
  }
  v.arrival?.destroy();v.arrival=null;
  if(!rescue&&!ctx.ferry27?.gate&&!ctx.ferry27?.branch?.active)ctx.blackbox?.pinArrival?.();
  visit.reset();
  const o = v.core.reset(place), open = o.open > 0.5;
  if (v.world && v.worldOpen !== open) leaveWorld(ctx);   // the last walk was in the other world
  if (!v.world) makeWorld(ctx, open, v.core.boxes());
  if (open) {
    if (!v.stage) v.stage = new OpenStage(v.core.boxes());
    if (!v.play) v.play = new BallPlay();
    if (!v.terminal) v.terminal = new Terminal();
    v.play.clear();
    if(o.craft&&!rescue)parkedCraft26(ctx);
    const floor=withLine26(withVisit(withDeck(v.world.plan,()=>ctx.port17?.freight)));
    v.land = new LandTeller(v.core, floor?withHold27(withClearance26(floor,v.core,ctx.craft,ctx),ctx):null);
    if(site){
      const seat=besideCell14(v,site);
      if(!seat)return false;
      v.rescue14=seat;v.cell14=placeCell14(v,rescue);
    }else v.land.round(o.s, o.c, Infinity);
    v.core.step(0);
  }
  if(open&&!rescue&&typeof ctx.core.m._oc_eva_arm==='function')v.eva=new Suit16(ctx,v,visit,ringLine,()=>again(ctx));
  v.step14=(ds,dc,commit)=>!line26.active&&!ctx.ferry27?.gate&&!ctx.home24?.active&&!v.eva?.active&&move14(v,visit,gait,ds,dc,commit);
  watch(ctx);
  v.look = { heading: o.heading, pitch: o.pitch };
  v.prev = { ...v.core.o };
  v.cur = { ...v.core.o };
  Object.assign(v, { on: true, debt: 0, warp: 1, lean: null, ballMark: null, began: place, wind: null, airSaid: '', readingOn: false, reading: 0, hall: -1, hub: -1 });
  v.down = place === PLACE.craft && !ctx.xr?.active && !stillness() ? { t: 0 } : null;
  if (v.world.markAt) v.world.markAt(null);
  if (v.world.jump) v.world.jump();   // the eye is somewhere else at once: nothing it had settled to carries over
  if (!v.saved) {
    const help = document.getElementById('help'), button = document.querySelector('#buttons button[data-cmd="walk"]');
    v.saved = { look: { ...ctx.input.look }, hands: { ...ctx.input.hands }, fov: ctx.camera.fov, exposure: ctx.renderer.toneMappingExposure, help: help ? [...help.childNodes] : [], label: sourceText(button) || '' };
    if (help) help.innerHTML = helpHtml(ctx.hud && ctx.hud.touch ? HELP_WALK_TOUCH : HELP_WALK);
    if (button) button.textContent = 'USE';
  }
  document.body.classList.add('walking');
  if(open&&ctx.blackbox)v.arrival=new WatchArrival(ctx,v);
  const use = ctx.hud && ctx.hud.touch ? 'USE' : 'E';
  const words = {
    [PLACE.hatch]: 'Aboard the Ring: the hub\'s hall, at three hundredths of a g. The blue line leads out onto glass: look down. The yellow one leads to the lift, round the far side.', [PLACE.lift]: `In lift 1's car, at the hub. ${use}: ride down.`,
    [PLACE.floor]: 'On the floor, at one g, by lift 1.', [PLACE.craft]: `Down on the deck, in the open air. The ladder, and ${use}, take you back aboard`,
  };
  if(!ctx.home24?.active)say(ctx,rescue?'On foot beside E-01 · B for walk options':words[place]);
  return true;
}

// Whoever asks their system for less motion is not flown down a ladder.
const stillness = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

function stop(ctx, text) {
  if(ctx.ferry27?.active&&!ctx.ferry27.gate&&!ctx.ferry27.branch?.active)ctx.ferry27.release();
  ctx.journey26?.reset(v);
  v.evaBody?.dispose();v.evaBody=null;
  v.evaScene?.dispose();v.evaScene=null;v.eva=null;
  if(ctx.traffic15)ctx.traffic15.walker16=null;
  if(v.desktop16)v.desktop16();
  v.arrival?.destroy();v.arrival=null;
  ringLine.reset(v);
  visit.reset();
  v.on = false;
  v.cell14?.dispose();v.cell14=v.rescue14=v.finish14=v.step14=null;
  if (ctx.sound && ctx.sound.set) {   // the sound is the flight's again
    ctx.sound.set('lift', 0);
    ctx.sound.set('walk', NaN);
  }
  document.body.classList.remove('walking');
  relabel(false);
  for (const id of ['walk-power', 'walk-air']) { const el = document.getElementById(id); if (el) el.style.display = 'none'; }
  if (document.pointerLockElement) document.exitPointerLock();
  if (v.stage) v.stage.leave(ctx);
  if (v.saved) {
    Object.assign(ctx.input.look, v.saved.look, { dragging: false });
    // the pilot's hands as they were left: the walk's keys are the flight's too, and the throttle's would have moved it
    Object.assign(ctx.input.hands, v.saved.hands);
    ctx.camera.fov = v.saved.fov;
    ctx.camera.updateProjectionMatrix();
    ctx.renderer.toneMappingExposure = v.saved.exposure;
    const help = document.getElementById('help'), button = document.querySelector('#buttons button[data-cmd="walk"]');
    if (help) help.replaceChildren(...v.saved.help);
    if (button) button.textContent = v.saved.label;
    v.saved = null;
  }
  if (text) say(ctx, text);
}

// ---- the hands --------------------------------------------------------------------------------

function bindPointer(canvas) {
  canvas.addEventListener('pointerdown', (e) => {
    if (!v.on) return;
    v.drag = { id: e.pointerId, x: e.clientX, y: e.clientY, moved: 0, mouse: e.pointerType === 'mouse' };
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!v.on||v.eva?.active) return;
    if (document.pointerLockElement === canvas) {
      v.look.heading += e.movementX * MOUSE;
      v.look.pitch -= e.movementY * MOUSE;
    } else if (v.drag && v.drag.id === e.pointerId) {
      const dx = e.clientX - v.drag.x, dy = e.clientY - v.drag.y;
      v.look.heading += dx * DRAG;
      v.look.pitch -= dy * DRAG;
      v.drag.x = e.clientX;
      v.drag.y = e.clientY;
      v.drag.moved += Math.abs(dx) + Math.abs(dy);
    }
    v.look.pitch = clamp(v.look.pitch, -1.45, 1.45);
  });
  const up = (e) => {
    if (!v.on || !v.drag || v.drag.id !== e.pointerId) return;
    if (v.drag.mouse && v.drag.moved < 4 && canvas.requestPointerLock) {
      try { const p = canvas.requestPointerLock(); if (p && p.catch) p.catch(() => {}); } catch { /* a frame may refuse it: dragging still looks */ }
    }
    v.drag = null;
  };
  canvas.addEventListener('pointerup', up);
  canvas.addEventListener('pointercancel', up);
}

function bindKeys(ctx) {
  window.addEventListener('keydown', (e) => {
    if (!v.on || e.repeat) return;
    const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    if (v.readingOn && v.terminal) {   // at the screen: its keys are its own, and Esc steps back
      if (k === 'Escape') lean(ctx);
      else if (k === 'e' || k === 'Enter') v.pressed.add('e');
      else v.terminal.key(k);
      return;
    }
    if (k==='j' && !e.ctrlKey && !e.altKey && !e.metaKey) {
      const gain=['natural','reduced','steady'];
      gait.mode=gain[(gain.indexOf(gait.mode)+1)%gain.length];
      try {localStorage.setItem('ring-02.gait',gait.mode);} catch {}
      say(ctx,'Walking motion · '+gait.mode.toUpperCase()+'   /   J to cycle');
      return;
    }
    if ([' ', 'e', 'f'].includes(k)) v.pressed.add(k);
    if (k === 'g' && !v.wind) v.wind = { from: performance.now(), key: true };
  });
  window.addEventListener('keyup', (e) => {
    if (e.key.toLowerCase() === 'g' && v.wind && v.wind.key) letGo();
  });
  window.addEventListener('blur', () => { v.wind = null; });
}

// A key of the hangar's screen, pressed while leant in to it; false when not.
function atScreen(k) {
  if (!v.readingOn || !v.terminal) return false;
  v.terminal.key(k);
  return true;
}

// A throw let go: how hard, by how long it was wound up.
function letGo() {
  if (v.wind) v.throwAt = throwSpeed((performance.now() - v.wind.from) / 1000);
  v.wind = null;
}

function bindTouch() {
  const hud = document.getElementById('hud');
  if (!hud || document.getElementById('walk-touch')) return;
  const style = document.createElement('style');
  style.textContent = CSS;
  document.head.appendChild(style);
  const dot = document.createElement('div');
  dot.id = 'walk-dot';
  hud.appendChild(dot);
  const power = document.createElement('div');   // how hard the throw being wound up is
  power.id = 'walk-power';
  power.appendChild(document.createElement('i'));
  hud.appendChild(power);
  const thin = document.createElement('div');    // sight closing in as the breath goes
  thin.id = 'walk-air';
  hud.prepend(thin);
  const box = document.createElement('div');
  box.id = 'walk-touch';
  const button = (label, down, upFn) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.dataset.walkAction=label; b.textContent = label;
    b.addEventListener('pointerdown', (e) => { e.stopPropagation(); down(b); });
    if (upFn) for (const ev of ['pointerup', 'pointercancel', 'pointerleave']) b.addEventListener(ev, () => upFn(b));
    box.appendChild(b);
    return b;
  };
  // held, it jumps again on landing, as Space held does; tapped, it jumps once, however short the tap was against
  // a frame (a tap shorter than a slow device's frame was lost)
  button('JUMP', () => { if (atScreen(' ')) return; v.touchJump = true; v.jumpTap = true; }, () => { v.touchJump = false; });
  button('USE', () => { v.usePulse = true; });
  button('RUN', (b) => { if (atScreen('r')) return; v.touchRun = !v.touchRun; b.classList.toggle('on', v.touchRun); });
  // tapped, it drops a ball; held, it winds up a throw
  const ball = button('BALL', () => { v.wind = { from: performance.now(), key: false }; }, () => {
    if (!v.wind || v.wind.key) return;
    if (performance.now() - v.wind.from < 220) { v.wind = null; v.touchBall = true; } else letGo();
  });
  ball.className = 'ball';
  hud.appendChild(box);
}

// The touch screen's buttons as the hangar's screen has them, or as the walk does.
const KEYS_THERE = { JUMP: 'SPACE', RUN: 'R', USE: 'BACK' };
function relabel(reading) {
  document.body.classList.toggle('walk-reading', reading);
  for (const b of document.querySelectorAll('#walk-touch button')) {
    for (const [walk, there] of Object.entries(KEYS_THERE)) if (b.dataset.walkAction === walk) { b.textContent = reading ? there : walk; break; }
  }
}

// What the walker means to do this frame: from the keys, a gamepad, the screen's stick and buttons.
function hands(ctx, dt) {
  const held = ctx.input.held, on = (...keys) => keys.some((k) => held.has(k));
  let fwd = (on('w', 'ArrowUp') ? 1 : 0) - (on('s', 'ArrowDown') ? 1 : 0);
  let right = (on('d') ? 1 : 0) - (on('a') ? 1 : 0);
  let turn = (on('ArrowRight') ? 1 : 0) - (on('ArrowLeft') ? 1 : 0), tilt = 0;
  const tapped = (k) => v.pressed.has(k);
  let run = on('Shift') || v.touchRun, jump = on(' ') || tapped(' ') || v.touchJump || v.jumpTap, use = on('e') || tapped('e') || v.usePulse;
  let drop = tapped('f'), toss = v.throwAt || 0;
  v.throwAt = 0;
  v.pressed.clear();
  v.jumpTap = false;
  if (v.touchBall) { drop = true; v.touchBall = false; }
  v.usePulse = false;
  const t = ctx.input.touch;
  if (t && t.active) { fwd -= t.pitch; right += t.roll; }
  let pads = [];
  try { pads = navigator.getGamepads ? navigator.getGamepads() : []; } catch { pads = []; }
  for (const pad of pads) {
    if (!pad || pad.mapping !== 'standard') continue;
    const dz = (x) => (Math.abs(x) < 0.15 ? 0 : x);
    right += dz(pad.axes[0]);
    fwd -= dz(pad.axes[1]);
    turn += dz(pad.axes[2]);
    tilt -= dz(pad.axes[3]);
    const b = (i) => !!pad.buttons[i]?.pressed;
    jump = jump || b(0);
    run = run || b(1) || b(10);
    use = use || b(2);
    // the pad's Y as G: held, it winds up a throw
    const y = b(3), was = v.was[`pad${pad.index}y`];
    if (y && !was) v.wind = { from: performance.now(), key: false, pad: true };
    if (!y && was && v.wind && v.wind.pad) { letGo(); toss = v.throwAt; v.throwAt = 0; }
    v.was[`pad${pad.index}y`] = y;
  }
  // a flight stick, as input.js reads it: over and back to walk, its twist and its hat to turn and look; its buttons do here
  // what the same keys do (Space the crew's and a jump, G the gear and a throw)
  const st = ctx.input.stick, given = ctx.input.given || [];
  if (st) { right += st.roll; fwd -= st.pitch; turn += st.yaw + st.lookX; tilt += st.lookY; }
  jump = jump || given.includes('crew');
  use = use || given.includes('brake') || given.includes('walk');
  toss = toss || given.includes('gear');
  v.look.heading += turn * TURN_RATE * dt;
  v.look.pitch = clamp(v.look.pitch + tilt * TURN_RATE * 0.7 * dt, -1.45, 1.45);
  v.look.heading -= Math.round(v.look.heading / (2 * Math.PI)) * 2 * Math.PI;
  if (v.down) {   // coming down the ladder: a look round, and any other key is down it at once
    if (v.down.t > 0.5 && (fwd || right || jump || use || drop || toss)) v.down = null;
    return { fwd: 0, right: 0, heading: v.look.heading, pitch: v.look.pitch, run: false, jump: false, use: false, drop: false, toss: 0 };
  }
  return { fwd: clamp(fwd, -1, 1), right: clamp(right, -1, 1), heading: v.look.heading, pitch: v.look.pitch, run, jump, use, drop, toss };
}

// ---- the frame --------------------------------------------------------------------------------

// Two ways of looking, k of the way from the first to the second: unit { fwd, up } each, ring frame.
function towards(a, b, k) {
  const mix = (p, q) => { const m = p.map((x, i) => x + (q[i] - x) * k), n = Math.hypot(...m); return m.map((x) => x / n); };
  return { fwd: mix(a.fwd, b.fwd), up: mix(a.up, b.up) };
}

// Where the eye is and how it looks, f of the way through the step in hand: the ring's frame at that moment, the eye in it,
// the way it looks and its up, leaning a little toward the felt up.
function viewNow(ctx, o, f) {
  const s = ctx.core.s, F0 = ringFrame(s), F = { ...F0 };
  // the ring has turned on since the drawn moment: turn its frame back to it
  const back = v.rescue14?0:-W * DT * (1 - f), axis = F.y;
  const turn = (x) => { const c = Math.cos(back), sn = Math.sin(back), d = ctx.frames.dot(axis, x), cr = ctx.frames.cross(axis, x); return [0, 1, 2].map((i) => x[i] * c + cr[i] * sn + axis[i] * d * (1 - c)); };
  F.x = turn(F.x);
  F.z = ctx.frames.cross(F.x, F.y);
  if(ctx.service25?.active){
    const pose=ctx.service25.poseLocal();
    const base={F0,F,...equipmentEye25(s,F0,pose)};
    return ctx.xr?.active?walkView11(ctx.xr,base):base
  }
  if(v.eva?.active){
    const a={F0,F,...v.eva.pose(f)};
    return ctx.xr?.foot?walkView11(ctx.xr,a):a;
  }
  const ax = viewAxes(o.upTheta, v.look.heading, v.look.pitch);
  const up0 = outward(o.upTheta).map((x) => -x), felt = feltUp(o);
  if(ctx.xr?.foot){
    return walkView11(ctx.xr,{ F0, F, eye:[o.eyeX,o.eyeY,o.eyeZ], fwd:ax.fwd, lean:up0 });
  }
  const want = [0, 1, 2].map((i) => up0[i] + LEAN * gait.scale * (felt[i] - up0[i]));
  v.lean = v.lean ? v.lean.map((x, i) => x + (want[i] - x) * Math.min(1, ctx.dt * 4)) : want;
  let look = { fwd: ax.fwd, up: [0, 1, 2].map((i) => ax.up[i] + (v.lean[i] - up0[i])) };
  let eye = [o.eyeX, o.eyeY, o.eyeZ];
  if (!v.down && !ringLine.active && !line26.active && !v.reading && !ctx.xr?.active) ({eye,look}=gait.pose(eye,look,o.upTheta,v.look.heading,f));
  if (v.down) {   // coming down the craft's ladder, from its sill: in is toward the craft, its right
    const l = ladderView(v.down.t), sp = spinward(o.upTheta), t = o.craftTurn;
    eye = eye.map((x, i) => x + up0[i] * l.up + (-Math.sin(t) * sp[i] + (i === 1 ? Math.cos(t) : 0)) * l.in);
  }
  if (v.reading > 0 && v.terminal) {   // leaning in to the hangar's screen
    const p = v.terminal.pose, k = v.reading * v.reading * (3 - 2 * v.reading);
    look = towards(look, { fwd: p.face.map((x) => -x), up: p.top }, k);
    eye = eye.map((x, i) => x + (p.eye[i] - x) * k);
  }
  return { F0, F, eye, fwd: look.fwd, lean: look.up };
}

function draw(ctx, o, f) {
  const renderer = ctx.renderer, canvas = renderer.domElement;
  const s = ctx.core.s, view = viewNow(ctx, o, f), { F, eye, lean } = view;
  const aspect = view.aspect || canvas.width / Math.max(1,canvas.height);
  const wide = Math.min(100, Math.max(60, (2 * Math.atan(Math.tan((37.5 * Math.PI) / 180) / aspect) * 180) / Math.PI));
  const fov = view.fov || (v.reading > 0 ? wide + (readingFov(aspect) - wide) * v.reading : wide);
  // the light: the Sun in the ring's frame, and whether the Earth hides it
  const fr = ctx.frames, eyeSite = ringToSite(F, eye), sunSite = [s.sunE, s.sunN, s.sunU];
  const sun = siteDirToRing(F, sunSite);
  v.sun = sun;
  const lit = fr.inSight(fr.add(eyeSite, fr.scale(sunSite, 2e7)), eyeSite, 0);
  // the Earth: where it is from the ring, and how much of the face it turns to the ring the Sun lights
  const toEarth = fr.unit(fr.sub([0, 0, -fr.RE], eyeSite)), litPart = 0.5 * (1 - fr.dot(sunSite, toEarth)), earth = siteDirToRing(F, toEarth);
  const L = v.world.light;
  if (v.world.setLight) v.world.setLight({ sun, lit, earth, litPart, t: s.t });
  else if (L && L.uSun) {
    L.uSun.value.set(...sun);
    L.uSunLight.value.set(...(lit ? [1.75, 1.65, 1.5] : [0, 0, 0]));
    L.uHaze.value.set(...(lit ? [0.34, 0.38, 0.44] : [0.2, 0.22, 0.26]));
    L.uEarth.value.set(...earth);
    L.uEarthLight.value.set(...[0.10, 0.13, 0.19].map((x) => x * litPart));
  }
  const open = outside(o) || (o.open > 0.5 && Math.round(o.where) === WHERE.lift && o.liftR > WALK.lobby + 1);
  const t = v.core.o.t - DT * (1 - f);   // the walk's own clock, at the drawn moment
  const ring=ctx.ring?.open;
  if(ring){
    ring.walk26=!v.rescue14&&!ctx.service25?.active&&!v.eva?.active&&!line26.active&&
      !ringLine.active&&!v.arrival?.clock?.playing?o:null;
    ring.sites24.ppr=ctx.xr?.foot?920:canvas.height/(2*Math.tan(fov*Math.PI/360))
  }
  v.world.update(o, ctx.dt, eye, ctx.now / 1000, { open, sun, sunLit: lit ? 1 : 0, earth, earthLit: litPart, F, breeze: (sm, c) => v.core.breeze(t, sm, c) });

  const where = Math.round(o.where), enclosed = where === WHERE.hub || (where === WHERE.lift && o.liftR < WALK.lobby + 1);
  const camera = ctx.camera, rel = (p) => fr.three(fr.sub(p, eyeSite)), alt = fr.heightOf(eyeSite);
  // the sky's camera: the page's own, at the eye's place in the site frame, looking where the walker looks
  const aimSky = () => {
    camera.position.set(0, 0, 0);
    camera.up.set(...fr.three(ringDirToSite(F, lean)));
    camera.lookAt(new THREE.Vector3(...fr.three(ringDirToSite(F, view.fwd))));
    camera.fov = fov;
    camera.near = 1e4;
    camera.far = 1e8;
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
  };
  aimSky();
  // What the sky keeps in the far scene (the Moon, its stars, the Sun's glare) is placed for this eye and this
  // view, and so is what the Ring's drawing is told of the scene (ring-view.js). The other features' update hooks are the
  // flight's, and wait while the walk draws the frame (features.js): sound, for one, plays the walk's own sound only while
  // its update is not called.
  const P = [s.siteE, s.siteN, s.siteU];
  Object.assign(ctx, { cam: eyeSite, rel, up: fr.unit(fr.add(eyeSite, [0, 0, fr.RE])), alt, sunSite, P, axes: fr.bodyAxes([s.qw, s.qx, s.qy, s.qz]) });
  const near = open && v.world.open ? v.world : null;   // the near world, where it draws the open one
  const observed=ctx.service25?.active?null:v.arrival?.frame(o,view,open);
  if (open) v.stage.place(ctx, view, { sun, lit, litPart, earth, o, world: near });
  if(ctx.service25?.active)ctx.showHardware25();
  if(v.eva?.active&&!v.evaScene)v.evaScene=new EvaScene16(v.stage.scene);
  v.evaScene?.draw(v.eva,view);
  if(v.eva?.active&&ctx.xr?.foot&&!v.evaBody)v.evaBody=new XREvaBody16(v.stage.scene);
  v.evaBody?.draw(v.eva,f,ctx.xr?.foot?ctx.xr:null);
  v.cell14?.update(ctx.now);
  if (!enclosed || v.world.hallSky) {   // from the hub's hall the sky is seen through the wells in its floor
    // The renderer reuses one ship. Only the rendering passes see the
    // substitute pose. Crew, guard and walker still read the parked state.
    const visual=observed ? { ...ctx, P:ringToSite(view.F0,observed.at),
      axes:{ fwd:ringDirToSite(view.F0,observed.fwd), down:ringDirToSite(view.F0,fr.scale(observed.up,-1)),
        right:ringDirToSite(view.F0,observed.right) }, flood:null, boomRings:[] } : ctx;
    for (const feature of FEATURES) if (SEEN.has(feature.name) && feature.update) feature.update(visual);
    aimSky();   // as it was, should the sky have turned it (its telescope is the flight's)
  }
  aimWalk(eye, view.fwd, lean, fov, aspect);
  const beacon=open&&!observed&&!ctx.service25?.active&&!v.eva?.active&&ctx.ferry27?.live?ctx.ferry27.beacon:null;
  if(beacon){
    beacon.walk(ctx.dt,view,{inside:line26.active||!!inHall(o.s,o.c),paused:!ctx.dt||v.warp!==1||!!ctx.xr?.menu||!!ctx.journey26?.paused||ctx.xr?.foot?.mode==='pause'});
    beacon.drawWalk(ctx,v,view)
  }else if(ctx.ferry27?.live){ctx.ferry27.beacon?.quiet?.();ctx.ferry27.beacon?.hide()}
  if (open) v.play.seen(eye);
  if(observed&&!ctx.xr?.foot)v.stage.arrival?.before(renderer,v.cam);
  if (v.world.before) v.world.before(renderer, v.cam);   // what it draws for itself first: its shadows, its mirrors
  // an eye that opens in the dark: as the near world has it out of doors, and further in the hangar
  const indoors = open ? inHall(o.s, o.c) : 0;
  v.hall += (indoors - v.hall) * (v.hall < 0 ? 1 : 1 - Math.exp(-ctx.dt / 0.9));
  if (v.hall < 0) v.hall = indoors;
  // and in the hub's hall, which has its own lamps and no day: one exposure, whatever the land below is having
  v.hub += ((enclosed ? 1 : 0) - v.hub) * (v.hub < 0 ? 1 : 1 - Math.exp(-ctx.dt / 0.9));
  if (v.hub < 0) v.hub = enclosed ? 1 : 0;
  if (v.saved) {
    const out = (Number.isFinite(v.world.exposure) ? v.world.exposure : v.saved.exposure) * (1 + 0.75 * v.hall);
    renderer.toneMappingExposure = out + (HALL_EXPOSURE - out) * v.hub;
  }
  // the passes, through the page's pipeline: at low straight to the canvas, above it into a multisampled
  // half-float picture that glows where it is brighter than white and is tone-mapped once (pipeline.js)
  sampleWalk29(ctx,v.cam,{o,open});
  if(ctx.xr?.foot||ctx.xr?.active&&ctx.service25?.active){
    if(!ctx.service25?.active)ctx.xr.foot.draw(ctx.now,view);
    if(ctx.mem29?.requested)ctx.mem29.walk={o,view,open,fov};
    drawWalk11(ctx,v,view,{open,near,enclosed,observed,beacon,o,sunSite,alt,rel,now:ctx.now});
    return;
  }
  const passes = () => { drawPasses(ctx, { open, near, enclosed, camera, rel, alt, eye, sunSite, fov, aspect }); };
  if (ctx.pipeline) ctx.pipeline.render(passes);
  else {
    renderer.setRenderTarget(null);
    renderer.clear();
    passes();
  }
  if(ctx.mem29?.requested)ctx.mem29.expose(renderer,v.cam,{o,view,open,fov});
}
const HALL_EXPOSURE = 1.4;   // the page's own (main.js)
const SEEN = new Set(['sky', 'ringView', 'flightDeck']);   // the features whose update is of what is seen, whoever looks

// The walk's own camera, in the ring's frame.
function aimWalk(eye, fwd, lean, fov, aspect) {
  const cam = v.cam;
  cam.position.set(...eye);
  cam.up.set(...lean);
  cam.lookAt(eye[0] + fwd[0], eye[1] + fwd[1], eye[2] + fwd[2]);
  cam.fov = fov;
  cam.aspect = aspect;
  cam.near = 0.05;
  cam.far = 16000;
  cam.updateProjectionMatrix();
  cam.updateMatrixWorld();
}

function drawPasses(ctx, { open, near, enclosed, camera, rel, alt, eye, sunSite, fov, aspect }) {
  const renderer = ctx.renderer, canvas = renderer.domElement, fr = ctx.frames, s = ctx.core.s, cam = v.cam;
  // where in the picture the sky can be seen is worked out along the walk's camera's axes: under the roof in a part of it,
  // in the open over everything but where the near world says it is not
  const m = cam.matrixWorld.elements, axes = { right: [m[0], m[1], m[2]], up: [m[4], m[5], m[6]], fwd: [-m[8], -m[9], -m[10]] };
  // (from the hub's hall, through the wells in its floor: a box for each lot of them, below)
  const wells = enclosed && v.world.hallSky ? v.world.hallSky(eye, axes, fov, aspect) : [];
  const win = enclosed ? (wells.length ? wells.reduce((a, b) => ({ x0: Math.min(a.x0, b.x0), x1: Math.max(a.x1, b.x1), y0: Math.min(a.y0, b.y0), y1: Math.max(a.y1, b.y1) })) : null) : !open ? skyWindow(eye, axes, fov, aspect) : near && near.skyWindow ? near.skyWindow(eye, axes, fov, aspect) : WHOLE;
  v.skyWindow = win;
  // the sky, from the eye's place in the site frame, where it can be seen
  if (win) {
    const t = s.t, ll = [ctx.START.lat, ctx.START.lon];
    ctx.stars.update({
      x: fr.ecefToThree(fr.inertialToEcef([1, 0, 0], t), ...ll),
      y: fr.ecefToThree(fr.inertialToEcef([0, 1, 0], t), ...ll),
      z: fr.ecefToThree(fr.inertialToEcef([0, 0, 1], t), ...ll),
    }, 1);
    ctx.earth.update(camera, canvas.height, rel([0, 0, -fr.RE]), alt, fr.three(sunSite), v.toEcef);
    const hidden = [ctx.ring && ctx.ring.group, ctx.craft && ctx.craft.group].filter((g) => g && g.visible && g.parent === ctx.far);   // seen from outside, not from in
    for (const g of hidden) g.visible = false;
    if (win === WHOLE) renderer.render(ctx.far, camera);
    else for (const box of wells.length ? wells : [win]) within(renderer, box, () => renderer.render(ctx.far, camera));
    for (const g of hidden) g.visible = true;
  }
  // the ring's inside: far, then near
  for (const [from, to] of [[NEAR_SPLIT, 16000], [0.05, NEAR_SPLIT + 0.5]]) {
    renderer.clearDepth();
    cam.near = from;
    cam.far = to;
    cam.updateProjectionMatrix();
    if (!open || near) renderer.render(v.world.scene, cam);
    if (!open) continue;
    v.stage.render(renderer, cam, from === NEAR_SPLIT);
    renderer.render(v.play.scene, cam);
    if (v.terminal && from < NEAR_SPLIT && Math.hypot(...v.terminal.pose.at.map((x, i) => x - eye[i])) < NEAR_SPLIT) renderer.render(v.terminal.scene, cam);   // from further off it is a spot of light, which the bench has already
  }
}
const WHOLE = { x0: 0, x1: 1, y0: 0, y1: 1 };

function hud(ctx, o, now) {
  const wound = v.wind ? clamp((now - v.wind.from) / 1000, 0, 9) : -1, power = document.getElementById('walk-power'), thin = document.getElementById('walk-air');
  if (power) {   // how hard the throw being wound up is
    power.style.display = wound > 0.18 ? 'block' : 'none';
    if (wound > 0.18) power.firstChild.style.transform = `scaleX(${clamp((throwSpeed(wound) - 7) / 17, 0.02, 1)})`;
  }
  if (thin) {    // sight closing in as the breath goes
    const k = outside(o) ? clamp((0.8 - o.breath) / 0.8, 0, 1) : 0;
    thin.style.display = k > 0 ? 'block' : 'none';
    thin.style.opacity = String(k);
  }
  if (now < v.hudNext) return;
  v.hudNext = now + 100;
  const h = ctx.hud, touch = h.touch;
  let place = placeNow();
  if(place && outside(o) && place.kind!=='deck' && place.kind!=='water'){
    const street = onStreet(o.s,o.c);
    place={...place, name:districtAt(o.s).name};
    if(street){place.kind='path';place.path='street';}
  }
  const route=ctx.journey26?.guide(v);
  if(route?.ride||route?.platform)place={name:route.ride?route.destination:route.label,kind:'path',path:'street'};
  else if(route&&!route.inspect&&place&&place.kind!=='deck')place={...place,kind:'path',path:'street'};
  v.place = place;
  ctx.journey26?.panel?.paint(route);
  const st = route || ringLine.status(v,touch) || (v.reading > 0.5 && v.terminal ? v.terminal.status(touch) : visit.status(o,touch) || walkStatus(o, v.warp, touch, place));
  const lineButton=document.getElementById('ring-line');
  if(lineButton){
    lineButton.hidden=!v.land||v.readingOn||(!ringLine.active&&!ringLine.canBoard(v));
    lineButton.textContent=ringLine.active?'Arrive now':touch?'Ring Line':'Ring Line · T';
  }
  h.top.textContent = st.line;
  h.hint.textContent = !route && !ringLine.active && o.t < FIRST_S && !(v.reading > 0.5) ? firstSteps(st.hint, touch) : st.hint;
  const lines = walkLines(o, v.warp, v.sun && Math.round(o.where) !== WHERE.hub ? sunFor(o, v.sun) : null, place);
  if(route?.ride){
    const p=words26();
    lines[0]=route.line;
    lines[1]=p.outside+'  '+(o.outsidePa/1000).toFixed(1)+' kPa   ·   '+p.height+'  '+o.h.toFixed(1)+' m';
    lines[3]=p.cabin+'  '+(o.pressure/1000).toFixed(1)+' kPa'
  }
  h.lines.textContent = (!h.everything() ? walkFew(lines) : window.innerWidth < 560 ? walkLinesNarrow(lines) : lines).join('\n');
  h.mark();
  h.place(h.fpm, null);
  h.place(h.tgt, null);
  if (outside(o)) {   // what the air says, once as it changes
    const words = route?.ride?'':airWords(o);
    if (words && words !== v.airSaid && !(o.pressure >= WALK.breathPa && visit.status(o,touch))) say(ctx, words);
    v.airSaid = words;
  }
}

// Start the walk again where it began.
function again(ctx) {
  ctx.journey26?.reset(v);
  const began = v.began ?? PLACE.hatch;
  if (v.core.refusal(began) !== NO.none) return;
  ringLine.reset(v);
  visit.reset();
  v.core.reset(began);
  v.eva?.reset();
  if (v.land) { v.land.round(v.core.o.s, v.core.o.c, Infinity); v.core.step(0); }
  v.prev = { ...v.core.o };
  v.cur = { ...v.core.o };
  v.look = { heading: v.core.o.heading, pitch: 0 };
  Object.assign(v, { down: null, readingOn: false, reading: 0, wind: null, ballMark: null, hall: -1, hub: -1 });
  relabel(false);
  if (v.play) v.play.clear();
  if (v.world.markAt) v.world.markAt(null);
  if (v.world.jump) v.world.jump();
  say(ctx, began === PLACE.craft ? 'Back at the craft\'s ladder' : 'Back at the hatch');
}

export const walk = {
  name: 'walk',

  init(ctx) {
    v.ctx26=ctx;
    v.desktop16=bindPack16(ctx,v);
    bindTouch();
    bindKeys(ctx);
    bindPointer(ctx.renderer.domElement);
    // for the page's tests and its timing: the state, start and stop, and one frame of the walk on demand
    let pref=null;
    try { pref=localStorage.getItem('ring-02.gait'); } catch {}
    gait.mode=['natural','reduced','steady'].includes(pref)?pref:stillness()?'steady':'natural';
    window.addEventListener('blur',()=>gait.reset());
    ctx.walk = { v, gait, visit, ringLine, stepOut14:cell=>start(ctx,PLACE.floor,cell), start: (place) => start(ctx, place), stop: (text) => stop(ctx, text), frame: (dt) => walk.frame(ctx, dt) };
    ctx.walk.drawService25=()=>{
      if(!ctx.service25?.active||!v.on)return;
      // The walker is only a rendering host. No independent walk.step().
      draw(ctx,{...v.core.o,t:ctx.core.s.t},1)
    };
    const place = urlPlace();
    if (place === PLACE.craft && ctx.core.m._oc_scene) { ctx.core.m._oc_scene(SCENE_DECK); ctx.core.enableSurface17?.(); ctx.core.read(); }   // the craft is set down on the deck first
    if (place !== null) start(ctx, place);
  },

  command(c, ctx) {
    if (!v.on) {
      if (c !== 'walk') return false;
      makeCore(ctx);
      const touch = ctx.hud && ctx.hud.touch, s = ctx.core.s;
      const way = wayOut({
        refusal: v.core.refusal(PLACE.craft), docked: (ctx.core.dock && ctx.core.dock.docked > 0.5) || (urlPlace() !== null && urlPlace() !== PLACE.craft),
        settling: Math.round(s.auto) !== ctx.AUTO.off, touch,
      });
      if (way.say) say(ctx, way.say);
      else start(ctx, way.place);
      return true;
    }
    if (v.readingOn && v.terminal && c !== 'walk' && c !== 'quality') return true;   // at the screen the keys are the screen's (bindKeys)
    switch (c) {
      case 'walk': v.usePulse = true; break;
      case 'slower': v.warp = WARPS[Math.max(0, WARPS.indexOf(v.warp) - 1)]; say(ctx, `Time ${v.warp}×`); break;
      case 'faster': v.warp = WARPS[Math.min(WARPS.length - 1, WARPS.indexOf(v.warp) + 1)]; say(ctx, `Time ${v.warp}×`); break;
      case 'reset': v.arrival?.stop();again(ctx); break;
      case 'help': return false;      // the page shows the help, which is the walk's while walking
      case 'clear': case 'numbers': return false;
      case 'quality': return false;   // the graphics tier: the walk follows it (frame)
      case 'scenes': case 'log': case 'places': case 'challenges': return false;    // the menu: choosing from it ends the walk (scenes.js)
      default:
        if (/^(scene|job|task)-/.test(c)) return false;
        // the flight's commands wait until the walk is over; said, rather than nothing, for those that are not
        // also the walk's own keys (Space, Enter, F and G are its jump, use and ball)
        if (!WALK_KEYS.has(c)) {
          const touch = ctx.hud && ctx.hud.touch, use = touch ? 'USE' : 'E', out = v.core.o.craft > 0.5;
          say(ctx, `${out ? 'Out of the craft' : 'Aboard the Ring'}: the flight's ${touch ? 'buttons wait' : 'keys wait'} until you are back aboard (${use} at the ${out ? 'craft\'s ladder' : 'hatch'})`);
        }
        break;
    }
    return true;
  },

  // Once for each Ring, tier and world: when the craft is near enough that somebody may want to get out.
  ahead(ctx) {
    const ring = ctx.ring.open, open = Boolean(ctx.core.ringAir && ctx.core.ringAir.open > 0.5);
    if (v.on || !open || !(ctx.s.ringRange < AHEAD_M) || (v.madeFor && v.madeFor.ring === ring && v.madeFor.quality === ctx.quality)) return null;
    v.madeFor = { ring, quality: ctx.quality };
    return ring ? ahead(ctx) : null;
  },

  owns() { return v.on; },

  frame(ctx, dt) {
    const now = performance.now(), wc = v.core;
    if (ctx.quality && v.quality !== ctx.quality) {   // the graphics tier, set or changed
      v.quality = ctx.quality;
      v.world.setQuality(ctx.quality);
    }
    if (v.down && (v.down.t += dt) >= DOWN_S) v.down = null;
    const foot=ctx.xr?.foot;
    const journey=ctx.journey26;
    if(ctx.ferry27?.branch?.active)ctx.ferry27.branch.controls?.paint();
    if(foot)journey?.panel?.hide();
    if(foot?.mode==='pause'||(!foot&&journey?.paused&&(line26.active||ctx.ferry27?.active))){
      const f=Math.min(1,v.debt/DT);
      draw(ctx,line26.view(v,between(v.prev,v.cur,f),f),f);
      return;
    }
    v.desktop16?.();
    if(v.eva?.active){
      const e=v.eva;
      v.debt=Math.min(.12,v.debt+Math.max(0,dt));
      while(v.debt+1e-10>=DT){
        v.debt-=DT;
        v.prev=v.cur;e.step();v.cur={...wc.o};
      }
      const f=Math.max(0,Math.min(1,v.debt/DT));
      draw(ctx,between(v.prev,v.cur,f),f);
      if(!foot&&ctx.hud){
        const h=ctx.hud,o=e.info();
        h.top.textContent='EVA   /   '+(o.assist?'AUTO':o.law.toUpperCase())+'   ·   '+o.cue;
        h.hint.textContent=o.failed?'P to retry at the ladder':o.assist?'V or steer to take over':
          o.canStow?'Space to rise · V to fly route · P to stow':'Hold Ctrl to brake · Land upright to stow';
        h.lines.textContent='';h.mark();h.place(h.fpm,null);h.place(h.tgt,null);
        const line=document.getElementById('ring-line');if(line)line.hidden=true;
      }
      return;
    }
    const c = foot?foot.controls(dt):hands(ctx,dt);
    journey?.before(v,c);
    if(ctx.ferry27?.active&&(wc.o.use===USE.hatch||ctx.ferry27.gate&&wc.o.use===USE.board))c.use=false;
    if(v.rescue14 && (wc.o.use===USE.board||wc.o.use===USE.hatch))c.use=false;
    if(c.use&&wc.o.use===USE.board&&ctx.ferry27?.active&&!ctx.ferry27.ownsJournal())return;
    if(c.use && wc.o.use===USE.board)v.arrival?.stop();
    if(ctx.atlas?.box.open) Object.assign(c,{fwd:0,right:0,jump:false,use:false,drop:false,toss:0});
    // the hangar's screen: E leans in to it, E again leans out
    const boarding=ringLine.controls(v,c);
    if(boarding?.message)say(ctx,boarding.message);
    const using = c.use;   // held: one press leans in or out once
    if (using && !v.useHeld && (v.readingOn || Math.round(wc.o.use) === USE.screen)) { lean(ctx); c.use = false; }
    v.useHeld = using;
    if (v.readingOn) Object.assign(c, { fwd: 0, right: 0, jump: false, use: false, drop: false, toss: 0 });
    v.reading = clamp((v.reading || 0) + (v.readingOn ? dt : -dt) / 0.7, 0, 1);
    visit.controls(wc,v.land,c);
    wc.controls(c);
    if (c.drop || c.toss) letBallGo(c.toss);
    // the steps: both cores, the same number, so the ring turns as the walker walks; the land told first, ahead of the feet
    if(v.warp>1&&ctx.ferry27?.airborne){
      // Walking and the train keep their own controls. Stop an accelerated
      // approach once before the landing so a visitor can see touchdown.
      const trip=ctx.ferry27;
      if(!trip.slowWalk&&trip.time>=trip.spec.touch-12){
        v.warp=1;v.debt=0;trip.slowWalk=true
      }
    }
    v.debt += dt * v.warp;
    let n = Math.floor(v.debt / DT);
    const cap = Math.max(5, Math.ceil((v.warp * 0.1) / DT));   // past this the debt is dropped, not run
    if (n > cap) { n = cap; v.debt = 0; } else v.debt -= n * DT;
    if (v.land && outside(wc.o)) {
      if(wc.o.craft&&!v.rescue14&&!v.arrival?.pose&&!v.stage?.arrival?.savedPose)parkedCraft26(ctx);
      v.land.plan?.sync26?.(v.land);
      v.land.round(wc.o.s, wc.o.c)
    }
    if (n > 0) {
      const before = { ...wc.o };
      // out in the open a long run of steps is cut, so that the land is told ahead of whoever walks through it at speed
      const trip=ctx.ferry27?.active?ctx.ferry27:null;
      const coupled=!!trip||!!(ctx.port17?.freight?.enabled&&wc.o.open&&!v.rescue14);
      const most = coupled?1:v.land ? 100 : n;
      let o = before;
      for (let left = n; left > 0; left -= most) {
        o = visit.step(wc,v.land,Math.min(left, most));
        if(trip){
          if(!trip.walkStep()||trip.d.failed){n=n-left+1;break}
        }else if(coupled)ctx.core.step(1);
        if (left > most && outside(o)&&(!coupled||(left%30===0)))v.land.round(o.s,o.c);
      }
      // A rescue walk explores the landing outcome. The aircraft branch
      // and its final recorder frame stay sealed, even after a hull loss.
      if(!v.rescue14&&!trip){if(!coupled)ctx.core.step(n);ctx.traffic15?.stationStep(ctx.core);}
      v.prev = n > 1 ? between(before, o, (n - 1) / n) : before;
      v.cur = { ...o };
      if (v.play && outside(o)) v.play.watch(o, (text) => say(ctx, text));
    }
    // A continuation owns the physical cabin cursor as well as the ship.
    // Commit only after both have consumed this same batch of steps.
    const alternate=ctx.ferry27?.branch?.active&&!ctx.ferry27.d.failed;
    if(n>0&&ctx.ferry27?.active&&!alternate){
      ctx.ferry27.afterWalk(v,n);
      if(ctx.home24?.active)return
    }
    if(n>0&&journey?.after(v,n))return;
    if(n>0&&alternate)ctx.ferry27.afterWalk(v,n);
    if (v.terminal && v.stage) { v.terminal.update(dt, v.reading, v.stage.room); v.stage.tube = v.terminal.shine(); }
    if (wc.o.aboard > 0.5) {
      if(ctx.ferry27?.branch?.board(v))return;
      if(ctx.ferry27?.active)ctx.ferry27.release(true);
      stop(ctx, wc.o.craft > 0.5 ? 'Back aboard, and the craft is as you left it' : 'Back aboard the craft');
      return;
    }
    if (ctx.sound && ctx.sound.set) {   // the walk's sound: its lift, its footsteps and what they fall on
      const o = wc.o, onFloor = Math.round(o.where) === WHERE.floor;
      ctx.sound.set('lift', line26.active || ringLine.active || visit.moving() || moving(o) ? 1 : 0);
      ctx.sound.set('walk', !line26.active&&o.ground > 0.5 ? o.speed : 0);
      ctx.sound.set('surface', outside(o) ? surfaceOn(o, v.place) : onFloor && surfaceAt(o.s, o.c) === 'grass' ? 'grass' : 'paving');
    }
    const arrival=ringLine.update(v,n);
    if(arrival?.message)say(ctx,arrival.message);
    const drawn=ringLine.view(v,between(v.prev,v.cur,Math.min(1,v.debt/DT)),Math.min(1,v.debt/DT));
    const fraction=Math.min(1,v.debt/DT);
    const rider=line26.view(v,drawn,fraction);
    if(line26.active){
      const air=airAt(ctx.core,rider.h+WALK.eye,rider.c);
      rider.outsidePa=air.pressure;
      // Both doors are interlocked while airborne. Keep the platform
      // sample for the passenger and show actual local pressure separately.
      // Measured air outside, no open-air breeze through the cabin.
      // A seated passenger has no running footfalls.
    }
    if(journey)journey.rider=line26.active?rider:null;
    draw(ctx,rider,fraction);
    if(!foot)hud(ctx,line26.active||ringLine.active?rider:wc.o,now);
    if (v.sayUntil && now > v.sayUntil) {
      const el = document.getElementById('say');
      if (el) el.textContent = '';
      v.sayUntil = 0;
    }
  },
};

// The hangar's screen, leant in to or away from.
function lean(ctx) {
  v.readingOn = !v.readingOn;
  if (v.readingOn && document.pointerLockElement) document.exitPointerLock();
  if (v.readingOn && v.terminal) v.terminal.wake();
  relabel(v.readingOn);
}

// A ball let go: dropped (speed nothing), or thrown.
function letBallGo(speed) {
  const wc = v.core;
  wc.ball(1.5, speed);
  const o = wc.o, where = Math.round(o.where);
  if (outside(o)) { v.play.launch(o, { speed, air: (h) => airAt(wc, h).rho, wind: [o.windS, o.windC] }); v.ballMark = null; return; }
  if (where === WHERE.lift) return;
  // straight below where it was let go, on the floor it fell toward
  const p = [o.ballX, o.ballY, o.ballZ], th = Math.atan2(p[0], p[2]), R = where === WHERE.hub ? WALK.lobby : RF;
  v.ballMark = speed ? null : [R * Math.sin(th) - 0.001 * Math.sin(th), p[1], R * Math.cos(th) - 0.001 * Math.cos(th)];
  if (v.world.markAt) v.world.markAt(v.ballMark, outward(th).map((x) => -x));
}
