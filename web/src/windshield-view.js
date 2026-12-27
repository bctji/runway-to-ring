// Web 07. A transparent sight above the scene. The four-second PATH stays
// separate. This feature reads the flight and never steers or writes inputs. MIT.
import { fd } from './fd-view.js';
import { WIND, guidance, motion, viewMode } from './windshield-math.js';
import { drawWindshield, layout, vsiRange } from './windshield-draw.js';

const css = `
#windshield { position:absolute; inset:0; width:100%; height:100%; pointer-events:none }
#windshield[hidden], body:is(.first,.clear,.impact,.filming,.replaying,.replay,.walking,.cruising,.ended) #windshield,
body:has(#scenes.shown,#help.shown,#sticks.shown,#score.shown,#buttons.open) #windshield { display:none }
body.ws-view :is(#fd-display,#fd-hands,#readouts,#target,#tv-display,#deck-approach,#fpm,#al-way,#al-fd),
body.ws-view:not(.ws-score) #autoland-panel,
body.ws-route :is(#fd-display,#fd-hands,#goal,#al-fd,#al-way,#autoland-panel,#deck-approach),
body.ws-guard :is(#fd-display,#fd-hands,#al-fd,#goal) { display:none!important }
body.ws-view #goal b { color:#8dd4ff }
body.ws-view #say { top:max(20%,var(--ws-message-top,122px)); padding:5px 9px; font-size:12px }
@media(pointer:fine) and (min-width:1100px) {
  body.ws-view.ws-room #say { top:var(--edge-t); left:auto; right:var(--ws-message-right);
    max-width:var(--ws-message-width); transform:none; text-align:left }
}
#buttons #btn-windshield[aria-pressed=true] { color:#8dd4ff; border-color:#249fff }
@media (pointer:fine) { #buttons #btn-windshield { grid-column:1/-1 } }
@media (pointer:fine) and (max-width:740px) {
  body.ws-view #top { max-width:calc(100vw - 190px) }
}
`;
const blocked = () => document.body.matches('.first,.clear,.walking,.impact,.filming,.replay,.replaying,.cruising,.ended') ||
  document.querySelector('#scenes.shown,#help.shown,#sticks.shown,#score.shown,#buttons.open');

function button(ctx) {
  const group = document.querySelector('#buttons [data-group="view"]');
  if (!group) return null;
  const b = document.createElement('button');
  b.type = 'button';
  b.id = 'btn-windshield';
  b.dataset.cmd = 'windshield';
  b.dataset.key = '⇧B';
  b.title = 'Toggle windshield in cockpit and chase · Shift+B';
  b.addEventListener('click', e => { e.stopPropagation(); if (e.detail) b.blur(); ctx.command('windshield'); });
  group.append(b);
  return b;
}

export const windshield = {
  name: 'windshield',
  init(ctx) {
    ctx.windshield = this;
    this.btn = button(ctx);
    if (ctx.core.m._oc_wind_out && ctx.core.m._oc_wind_out_len?.() === WIND.length)
      ctx.core.addBlock('windshieldWind','_oc_wind_out','_oc_wind_out_len',WIND);
    const style = document.createElement('style');
    style.textContent = css;
    document.head.append(style);
    this.el = document.createElement('canvas');
    this.el.id = 'windshield';
    this.el.setAttribute('role','img');
    this.el.setAttribute('aria-label','Gold nose, green travel, blue guidance, white controls. Power and speed on left, altitude and vertical speed on right, yaw below.');
    this.top = document.getElementById('top');
    this.tools = document.getElementById('controls-strip');
    this.top.before(this.el);
    this.g = this.el.getContext('2d');
    this.touch = matchMedia('(pointer:coarse)');
    const flag = new URLSearchParams(location.search).get('windshield')?.toLowerCase();
    this.guideDefault = !['0','off','false'].includes(flag);
    this.guiding = false;
    this.set(['1','on','true'].includes(flag));
  },

  // A guided run offers the windshield temporarily. A repeat start cannot
  // overwrite the user's previous setting or undo a toggle during the flight.
  guided(active) {
    if (this.guiding === !!active) return;
    this.guiding = !!active;
    if (this.guiding) this.saved = this.on;
    this.set(this.guiding ? this.guideDefault : this.saved);
  },

  set(on) {
    this.on = !!on;
    if (this.btn) {
      this.btn.setAttribute('aria-pressed',String(this.on));
      this.btn.textContent = this.on ? 'WINDSHIELD ON' : 'WINDSHIELD OFF';
    }
    this.hide();
  },

  hide() {
    this.el.hidden = true;
    this.mode = this.cue = this.frame = this.symbols = this.box = this.range = null;
    document.body.classList.remove('ws-view','ws-cockpit','ws-room','ws-score');
  },

  command(c,ctx) {
    if (c === 'windshield') {
      this.set(!this.on);
      ctx.say(this.on ? 'Windshield on · Cockpit and chase' : 'Windshield off · Original instruments');
      return true;
    }
    if (['reset','menu','walk','clear','cinema','replay'].includes(c) || c.startsWith('scene-')) this.hide();
    return false;
  },

  update(ctx) {
    const classes = document.body.classList;
    const route = !!ctx.direct07?.active;
    const guard = !!(ctx.core.guard?.flying || ctx.cityGuard?.active || ctx.cityGuard?.hit);
    classes.toggle('ws-route',route);
    classes.toggle('ws-guard',guard);
    const narrowMenu = classes.contains('controls-open') && innerWidth < 700;
    const mode = viewMode(ctx,this.on && !narrowMenu);
    if (!mode || blocked()) {
      if (!this.el.hidden) this.hide();
      return;
    }
    const cockpit = mode === 'cockpit', controls = classes.contains('controls-open');
    this.mode = mode;
    classes.add('ws-view');
    classes.toggle('ws-cockpit',cockpit);
    classes.toggle('ws-score', !!ctx.autoland?.score);
    const w = innerWidth, h = innerHeight;
    const ratio = Math.min(2,devicePixelRatio || 1);
    if (this.el.width !== Math.round(w*ratio) || this.el.height !== Math.round(h*ratio)) {
      this.el.width = Math.round(w*ratio);
      this.el.height = Math.round(h*ratio);
    }
    const status = this.top.getBoundingClientRect();
    let top = Math.max(57,status.bottom), bottom = 0;
    // The command rail is below the display on desktop, above on touch.
    // Measure either placement, including a second line at the mode gates.
    if (route && !ctx.direct07.ready) {
      const rail = ctx.direct07.panel?.root?.getBoundingClientRect();
      if (rail?.height > 0 && rail.height < h*.34) {
        if (rail.top > h*.5) bottom = Math.max(0,h-rail.top+4);
        else top = Math.max(top,rail.bottom);
      }
    }
    if(ctx.sonic?.active&&!this.touch.matches&&w>880)bottom=Math.max(bottom,55);
    const right = w >= 1100 ? w-(this.tools?.getBoundingClientRect().left || w-200)+12 : w;
    const room = Math.floor(w-right-status.right-36);
    classes.toggle('ws-room',room >= 235);
    if (classes.contains('pad-guiding')) {
      const panel = ctx.padGuide.panel.el;
      if (this.panelTop !== top) {
        panel.style.setProperty('--pad-top',top+5+'px');
        this.panelTop = top;
      }
      top = Math.max(top,panel.getBoundingClientRect().bottom);
    }
    if (room !== this.room || right !== this.right || top !== this.head) {
      this.head = top; this.room = room; this.right = right;
      const css = this.top.parentElement.style;
      css.setProperty('--ws-message-right',right+'px');
      css.setProperty('--ws-message-width',Math.max(1,room)+'px');
      css.setProperty('--ws-message-top',(top+62)+'px');
    }
    const box = this.box = layout(w,h,{ touch:this.touch.matches, controls, chase:!cockpit, top, bottom });
    const m = this.frame = motion(ctx);
    const cue = this.cue = guidance(ctx, fd.state?.shown);
    const range = this.range = vsiRange(m.vertical,m.frame === 'RING' && m.height < 40,this.range);
    this.symbols = drawWindshield(this.g,box,ctx,m,cue,range,ratio);
    this.el.hidden = false;
  },
};
