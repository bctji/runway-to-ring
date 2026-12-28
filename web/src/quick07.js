import { sourceText } from './i18n/dom20.js';
// Right-hand flight switches. Every indication comes from live readouts.
// Buttons use the ordinary command route, including any refusal. MIT.
import { AUTO } from './core.js';
import { HANDS } from './hands-hud.js';
import { gearLabel12 } from './systems12.js';

const LABELS = {crew:'AP', guard:'GUARD', hands:'LAW', gear:'GEAR'};
const TITLES = {crew:'Autopilot', guard:'Flight guard', hands:'Control law', gear:'Landing gear'};
const PANEL = '.first,.clear,.controls-open,.walking,.walk-reading,.replay,.replaying,.filming,.cruising,.impact,.ended';
const MODAL = '#help.shown,#sticks.shown,#scenes.shown,#score.shown,#buttons.open,#btn-map[aria-pressed="true"],dialog[open]';

export function switchesVisible(ctx) {
  return !(ctx.front?.first || ctx.xr?.active || ctx.renderer?.xr?.isPresenting ||
    ctx.walk?.v?.on || ctx.cruise?.active || ctx.cinema?.playing || ctx.replay?.playing ||
    ctx.autoland?.film?.on || ctx.atlas?.box?.open || ctx.input?.pads?.quiet || ctx.cityGuard?.hit || ctx.core.s.crashed);
}

// Direct07 dispatches the regular crew and law requests again once a trip
// has failed or finished. Until then Space and AP toggle its software pilot.
const guided = ctx => !!(ctx.direct07?.active && !ctx.direct07.j?.fail && !ctx.direct07.j?.finished);
const isDemo = ctx => guided(ctx) && !!ctx.direct07.demo;
const weight = core => core.s.onGround > .5 || core.deck?.onDeck > .5;

// The page toggles the gear lever. Inhibit a retraction before the change can
// persist into the first airborne step. An existing UP request can be undone.
export function gearInhibit(ctx) {
  const {core,input} = ctx;
  return weight(core) && core.s.gear > .5 && !!input?.hands?.gear;
}

export function switchStates(ctx) {
  const {core} = ctx, {s,guard,tv} = core;
  const route = guided(ctx), demo = isDemo(ctx), crewKnown = Number.isFinite(s.auto);
  const ap = demo || (crewKnown && s.auto !== AUTO.off);
  const protectedNow = !!(guard?.flying || ctx.cityGuard?.active);
  const guardKnown = Number.isFinite(guard?.on), guardOn = guard?.on > .5;
  const formation = core.m?._oc_form_active?.() || 0, stable = formation > 0;
  const reference = formation === 2 ? 'Rolling frame' : 'Relative velocity';
  const lawKnown = Number.isFinite(tv?.hands), free = tv?.hands === HANDS.free;
  const gearKnown = Number.isFinite(s.gear), down = s.gear > .5, locked = down && weight(core);
  // The weight interlock applies to the lever. Only valid downlocks light
  // the equipment indication green, even while the lever stays down.
  const physical=gearLabel12(core.systems??s.equipment12);
  return {
    crew: {
      value: ctx.sonic?.active?'LVL':demo ? 'DEMO' : !crewKnown ? '—' : ap ? 'ON' : 'OFF', pressed:ap, tone:ap ? 'blue' : 'idle',
      disabled:!demo && !crewKnown,
      action: ctx.sonic?.active?'Take manual control from level assist':demo ? 'Take control from the demo' : route ? 'Start demo pilot · Space to take over' :
        ap ? 'Take manual control' : 'Request crew control',
    },
    guard: {
      value: !guardKnown ? '—' : protectedNow ? 'FLY' : guardOn ? 'ON' : 'OFF', pressed:guardOn,
      tone: !guardKnown ? 'idle' : protectedNow || !guardOn ? 'amber' : 'green', disabled:!guardKnown,
      action: protectedNow ? 'Guard flying · select to turn protection off' :
        guardOn ? 'Turn protection off' : 'Turn protection on',
    },
    hands: {
      value: stable ? 'STAB' : !lawKnown ? '—' : free ? 'FREE' : 'CALM', pressed:stable || lawKnown && !free,
      tone: stable ? 'blue' : free || !lawKnown ? 'idle' : 'aqua',
      disabled:route || stable || !lawKnown,
      action: stable ? reference+' · exit guide to change law' :
        route ? 'Exit guide to change control law' : free ? 'Select calm control' : 'Select free control',
    },
    gear: {
      value:physical||(!gearKnown ? '—' : down ? 'DOWN' : 'UP'), pressed:down,
      tone:physical ? physical==='LOCKED'?'green':physical==='UP'?'idle':physical==='MOVING'?'blue':'amber' : down ? 'green' : 'idle',
      locked, disabled:locked || ap || protectedNow || !gearKnown || !crewKnown,
      action: locked ? physical?'Retraction blocked on the ground':'Locked with weight on wheels' : demo ? 'Take over from the demo to change gear' :
        ap ? 'Take manual control to change gear' : protectedNow ? 'Guard has control' :
        down ? 'Retract landing gear' : 'Lower landing gear',
    },
  };
}

const css = `
#quick07[hidden],#quick07 [hidden],body:is(${PANEL}) #quick07,body:has(${MODAL}) #quick07 {display:none!important}
#quick07 {
  --q-width:82px; --q-right:10px; --q-height:49px; --q-gap:6px;
  position:absolute; z-index:2; box-sizing:border-box;
  top:50%; right:calc(var(--q-right) + env(safe-area-inset-right,0px)); transform:translateY(-50%);
  width:var(--q-width); padding:3px 5px 6px; display:grid; gap:4px;
  border-radius:10px; border:1px solid #a9c9e54a; color:#e1edfc;
  background:linear-gradient(105deg,#152537ee,#09121df5 65%);
  box-shadow:inset 0 1px #fcffff15,0 4px 12px #030c1650;
  font:650 11px/1 var(--sans,system-ui); user-select:none;
}
#quick07-bank {display:grid; gap:var(--q-gap)}
#quick07 button {
  appearance:none; border:0; border-radius:5px; cursor:pointer; color:inherit; box-sizing:border-box;
  font:inherit; line-height:1; padding:0; touch-action:manipulation; pointer-events:auto;
  -webkit-tap-highlight-color:transparent; white-space:nowrap;
}
#quick07-bank button {
  --lamp:#c7d7e7; position:relative; display:grid; align-content:center; gap:4px;
  width:100%; height:var(--q-height); border:1px solid #7390aa77;
  background:linear-gradient(#394d62,#25374a 50%,#192938 51%,#213146);
  box-shadow:inset 0 1px #fff3,0 2px #050910,0 0 0 2px #010812b0;
}
#quick07-bank button[aria-pressed=true] {
  background:linear-gradient(#1b2d40,#22354a 50%,#101c28 51%,#132032);
  box-shadow:inset 0 2px 3px #02091399,0 1px #0008,0 0 0 2px #02091399;
}
#quick07-bank button[data-tone=blue] {--lamp:#74caff}
#quick07-bank button[data-tone=green] {--lamp:#77ffbb}
#quick07-bank button[data-tone=aqua] {--lamp:#71ecff}
#quick07-bank button[data-tone=amber] {--lamp:#ffc467}
#quick07-bank span {
  display:flex; align-items:center; justify-content:center; gap:4px;
  font-size:11px; letter-spacing:.095em; color:#e7f2fd; text-shadow:0 1px 2px #04070d;
}
#quick07-bank b {
  display:flex; align-items:center; justify-content:center; gap:5px;
  color:var(--lamp); font:700 14px/1.05 var(--mono,monospace); letter-spacing:.03em;
}
#quick07-bank b::before {
  content:''; display:block; width:5px; height:5px; border-radius:50%; background:var(--lamp);
  box-shadow:0 0 6px var(--lamp);
}
#quick07-gear[data-long=true] b {font-size:12px;letter-spacing:0;gap:3px}
#quick07-bank [data-tone=idle] b::before {background:#090f19; box-shadow:0 0 0 1px #8ba1b4}
#quick07-bank [aria-disabled=false] svg {display:none}
#quick07-bank svg {width:10px; height:11px; color:#afffd5}
#quick07-gear[data-tone=amber] svg,#quick07-gear[data-tone=blue] svg {color:var(--lamp)}
#quick07-bank button[aria-disabled=true] {cursor:help}
#quick07-fold {
  height:25px; display:flex; justify-content:center; align-items:center; gap:6px;
  background:transparent; color:#c0d3e4;
}
#quick07-fold svg {width:16px; height:16px}
#quick07-fold svg:last-child {width:13px}
#quick07[data-folded=true] {
  width:36px; padding:0; border-radius:7px; background:#0f1f30e8;
}
#quick07[data-folded=true] #quick07-fold {height:42px; gap:0}
#quick07[data-folded=true] #quick07-fold svg:last-child {transform:rotate(180deg); width:10px}
#quick07 button:focus-visible {outline:2px solid #ffd572; outline-offset:1px}
#quick07 button:not([aria-disabled=true]):active {transform:translateY(1px); filter:brightness(1.35)}
@media (hover:hover) {
  #quick07-bank button[aria-disabled=false]:hover {border-color:var(--lamp); filter:brightness(1.18)}
  #quick07-fold:hover {color:white; background:#a3d8ff23}
}
@media (max-width:1099px) {
  #quick07 {--q-width:62px; --q-right:8px; --q-height:45px; padding-inline:3px; --q-gap:5px}
  #quick07-bank span {font-size:10px; letter-spacing:.04em; gap:2px}
  #quick07-bank b {font-size:12px; gap:4px}
  #quick07-bank b::before {width:4px; height:4px}
  #quick07-gear[data-long=true] b {font-size:10px;gap:2px}
}
@media (max-height:480px) {
  #quick07 {--q-height:40px; --q-gap:4px}
}
@media (max-width:789px) and (pointer:fine) {
  #quick07[data-folded=true] {top:calc(var(--edge-t,10px) + 51px); transform:none}
}
@media (pointer:coarse) {
  #quick07 {
    --q-height:44px; --q-gap:5px;
    top:calc(var(--edge-t,10px) + 62px); transform:none;
    max-height:calc(100% - var(--edge-t,10px) - var(--edge-b,12px) - 222px);
    min-height:48px; overflow-y:auto; overscroll-behavior:contain; scrollbar-width:none;
  }
  #quick07-fold {height:36px; position:sticky; top:0; z-index:1; background:#102031}
  #quick07[data-folded=true] {width:40px; min-height:0; max-height:none}
  #quick07[data-folded=true] #quick07-fold {height:44px}
  #quick07 button {touch-action:pan-y}
  #hud:has(#sound-invite:not([hidden])) #quick07 {top:calc(var(--edge-t,10px) + 108px)}
  #hud:has(#sound-invite:not([hidden])) #quick07[data-folded=false] {
    max-height:calc(100% - var(--edge-t,10px) - var(--edge-b,12px) - 268px)}
}
/* On a short phone put the opened bank on one row above the throttle.
   The folded tab stays just below the top tools. */
@media (pointer:coarse) and (max-height:540px) {
  #hud #quick07[data-folded=false] {
    width:min(292px,calc(100vw - 24px)); height:55px; min-height:55px;
    grid-template-columns:minmax(0,1fr) 40px; padding:4px; align-items:center;
  }
  #quick07-bank {grid-row:1; grid-template-columns:repeat(4,minmax(0,1fr))}
  #quick07-fold {height:44px; gap:2px}
  #quick07-bank button {min-width:0}
}
@media (pointer:coarse) and (max-height:350px) and (min-width:455px) {
  #hud:has(#sound-invite:not([hidden])) #quick07 {
    top:calc(var(--edge-t,10px) + 58px);
    right:calc(144px + env(safe-area-inset-right,0px));
  }
}
`;

const foldIcon = '<svg aria-hidden="true" viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="1.4"><rect x="2" y="2" width="5" height="5" rx="1"/><rect x="11" y="2" width="5" height="5" rx="1"/><rect x="2" y="11" width="5" height="5" rx="1"/><rect x="11" y="11" width="5" height="5" rx="1"/></svg><svg aria-hidden="true" viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="1.75"><path d="m4 2 4 4-4 4"/></svg>';
const lockIcon = '<svg aria-hidden="true" viewBox="0 0 12 14" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M3 6V4a3 3 0 1 1 6 0v2"/><rect x="1.5" y="6" width="9" height="6.5" rx="1" fill="currentColor"/></svg>';

export const quick07 = {
  name:'quick07',

  init(ctx) {
    const hud = document.getElementById('hud');
    const style = document.createElement('style');
    style.textContent = css;
    document.head.append(style);
    const panel = this.el = document.createElement('div');
    panel.id = 'quick07';
    panel.hidden = true;
    panel.setAttribute('role','group');
    panel.setAttribute('aria-label','Cockpit switches');
    const fold = this.fold = document.createElement('button');
    fold.id = 'quick07-fold';
    fold.type = 'button';
    fold.innerHTML = foldIcon;
    const bank = this.bank = document.createElement('div');
    bank.id = 'quick07-bank';
    fold.setAttribute('aria-controls',bank.id);
    panel.append(fold,bank);

    this.buttons = {};
    for (const [id,label] of Object.entries(LABELS)) {
      const b = this.buttons[id] = document.createElement('button');
      b.type = 'button';
      b.id = 'quick07-'+id;
      b.dataset.switch = id;
      b.innerHTML = '<span>'+label+(id==='gear'||id==='hands'?lockIcon:'')+'</span><b></b>';
      bank.append(b);
    }
    this.compact = matchMedia('(pointer: coarse), (max-width: 789px), (max-height: 380px)');
    const query = new URLSearchParams(location.search);
    this.guidedStart = query.has('guided') && !['off','false','0'].includes(query.get('guided'));
    this.choice = this.open = null;
    this.previous = {};
    hud.append(panel);
    ctx.quick07 = this;
    let from;
    panel.addEventListener('pointerdown', e => {
      from = [e.clientX,e.clientY];
      e.stopPropagation();
    });
    panel.addEventListener('pointercancel', () => {from=null;});
    panel.addEventListener('pointerup', e => e.stopPropagation());
    panel.addEventListener('click', e => {
      e.stopPropagation();
      const b = e.target.closest('button');
      if (!b) return;
      if (e.detail) b.blur();
      if (ctx.input?.look?.dragging || (e.detail && from && Math.hypot(e.clientX-from[0],e.clientY-from[1])>6)) return;
      if (!switchesVisible(ctx) || !panel.getClientRects().length) return;
      if (b===fold) {
        this.choice = !this.open;
      } else {
        const id = b.dataset.switch;
        // State may have changed between pointer-down and release.
        if (!this.open) return;
        const current = switchStates(ctx)[id];
        if (current.disabled) {
          // Keep an unavailable switch focusable. A tap, click or keyboard
          // activation explains its lock without issuing the flight command.
          ctx.say(TITLES[id]+' · '+(current.value==='—' ? 'Readout unavailable' : current.action));
        } else {
          const notice = document.getElementById('say'), message = sourceText(notice);
          const gear = ctx.input.hands.gear;
          ctx.command(id);
          const actual = switchStates(ctx)[id];
          const accepted = actual.value!==current.value || actual.pressed!==current.pressed ||
            (id==='gear' && ctx.input.hands.gear!==gear);
          if (!accepted && (sourceText(notice)===message || (id==='crew' && sourceText(notice)==='The crew has it'))) {
            ctx.say(TITLES[id]+' unchanged · '+actual.value);
          }
        }
      }
      this.update(ctx);
    });
    this.update(ctx);
  },

  command(c,ctx) {
    if (c!=='gear' || !ctx.direct07?.active || ctx.core.s.auto!==AUTO.off || !switchesVisible(ctx)) return false;
    if (isDemo(ctx)) {
      ctx.say('Take over from the demo to change gear');
      return true;
    }
    if (!gearInhibit(ctx)) return false;
    ctx.say(ctx.core.systems?'Gear retraction blocked on the ground':'Landing gear locked · weight on wheels');
    return true;
  },

  update(ctx) {
    const hidden = !switchesVisible(ctx);
    if (hidden !== this.el.hidden) this.el.hidden = hidden;
    if (hidden) return;
    if (ctx.direct07?.active) this.guidedStart = false;
    const open = this.choice ?? (!!(ctx.direct07?.active || this.guidedStart) && !this.compact.matches);
    if (open!==this.open) {
      this.open = open;
      this.el.dataset.folded = String(!open);
      this.bank.hidden = !open;
      this.fold.setAttribute('aria-expanded',String(open));
      this.fold.title = (open?'Hide':'Show')+' cockpit switches';
      this.fold.setAttribute('aria-label',this.fold.title);
      this.el.scrollTop = 0;
    }
    if (!open) return;
    const states = switchStates(ctx);
    for (const id in states) {
      const s = states[id], b = this.buttons[id], was = this.previous[id];
      if (was && was.value===s.value && was.action===s.action && was.disabled===s.disabled && was.pressed===s.pressed) continue;
      b.lastElementChild.textContent = s.value;
      if(id==='gear')b.dataset.long=String(s.value.length>5);
      b.dataset.tone = s.tone;
      b.dataset.locked = String(!!s.locked);
      b.setAttribute('aria-disabled',String(s.disabled));
      b.title = TITLES[id]+' · '+(s.value==='—' ? 'Readout unavailable' : s.value+' · '+s.action);
      b.setAttribute('aria-label',b.title);
      b.setAttribute('aria-pressed',String(s.pressed));
      this.previous[id] = s;
    }
  },
};
