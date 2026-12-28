// The Pad 2 instrument takes the regular approach panel's place while active.
// White dot = the pilot. Blue ring = suggested position. MIT.
const css = `
body.pad-guiding :is(#autoland-panel,#readouts,#al-fd,#al-way,#goal,#fd-display,#fd-hands,#deck-approach) { display:none!important }
#pad-flight {
  --pg-hand:#fcfeff; --pg-cue:#6ec6ff; --pg-soft:#b6c8da; --pg-good:#8fe4b6;
  --pg-rule:#a4c8e333;
  position:absolute; left:50%; bottom:var(--edge-b); transform:translateX(-50%);
  width:min(678px,calc(100vw - 24px)); box-sizing:border-box; overflow:hidden;
  color:#eef5ff; background:linear-gradient(105deg,#0b1929f5,#0b1624ee); box-shadow:0 5px 20px #050b1340;
  border:1px solid #accbe043; border-radius:10px; font:600 12px/1.3 var(--mono);
  font-variant-numeric:tabular-nums;
}
#pad-flight[hidden], body:is(.first,.clear,.cruising,.walking,.replay,.replaying,.ended) #pad-flight,
body:has(#sticks.shown,#scenes.shown,#help.shown,#buttons.open) #pad-flight { display:none }
#pad-flight * { box-sizing:border-box }
#pad-flight .pg-head { display:flex; align-items:center; padding:6px 10px 6px 14px; gap:12px;
  font:600 13px/1.2 var(--sans); border-bottom:1px solid var(--pg-rule); background:#94c9ff09; }
#pad-flight .pg-head strong { flex:1; font-weight:600; }
#pad-flight button { pointer-events:auto; cursor:pointer; color:var(--pg-soft); font:600 12px/1 var(--sans);
  background:#87baf711; border:1px solid var(--pg-rule); border-radius:5px; height:27px; padding:0 10px }
#pad-flight button:hover, #pad-flight button:focus-visible { color:white; border-color:var(--pg-hand) }
#pad-flight #pad-fly { min-width:82px; background:#a9dfff; color:#081724; font-weight:700 }
#pad-flight .pg-grid { display:grid; grid-template-columns:122px minmax(0,1fr) 188px; padding:10px 0 11px; gap:0 }
#pad-flight .pg-stick { width:92px; height:92px; border-radius:50%; border:1px solid #90b4d381; position:relative;
  align-self:center; justify-self:center; background:radial-gradient(circle,#32455a4f 0 15%,transparent 16% 57%,#a3c8ed16 58% 59%,transparent 60%) }
#pad-flight .pg-stick::before,#pad-flight .pg-stick::after { position:absolute; content:''; top:50%; left:0; right:0; border-top:1px solid #a4c8e355 }
#pad-flight .pg-stick::after { transform:rotate(90deg) }
#pad-flight .pg-stick b,#pad-flight .pg-stick i,#pad-flight .pg-track b,#pad-flight .pg-track i {
  display:block; position:absolute; transform:translate(-50%,-50%); z-index:1; border-radius:50%; top:50%;
}
#pad-flight .pg-stick b,#pad-flight .pg-track b { width:20px; height:20px; border:3px solid #249fff; box-shadow:0 0 0 1px #031220 }
#pad-flight .pg-stick i,#pad-flight .pg-track i { width:10px; height:10px; background:var(--pg-hand); box-shadow:0 0 0 1px #0a1826 }
#pad-flight .pg-action { display:grid; gap:4px; align-content:center; padding:0 18px; border-inline:1px solid var(--pg-rule); min-width:0 }
#pad-flight .pg-label { display:flex; align-items:center; justify-content:space-between; gap:4px; color:var(--pg-soft); font-size:11px }
#pad-flight .pg-order { color:var(--pg-cue); font:650 16px/1.2 var(--sans); margin-bottom:4px }
#pad-flight .pg-hand { color:var(--pg-hand) }
#pad-flight .pg-aim { color:var(--pg-cue) }
#pad-flight .pg-lever { position:relative; padding:0 7px; height:23px }
#pad-flight .pg-track { position:relative; top:10px; height:4px; border-radius:6px; background:#71859a85 }
#pad-flight .pg-track::before { content:''; position:absolute; left:44%; right:44%; top:-3px; bottom:-3px; border-radius:2px; background:#8fe4b680 }
#pad-flight .pg-track b { width:18px; height:18px; border-radius:3px }
#pad-flight .pg-lever input { pointer-events:auto; appearance:none; position:absolute; cursor:ew-resize; inset:0; background:transparent;
  width:100%; height:100%; margin:0; z-index:2; touch-action:none; }
#pad-flight .pg-lever input::-webkit-slider-thumb { appearance:none; width:14px; height:18px; background:transparent }
#pad-flight .pg-lever input::-moz-range-thumb { border:none; background:transparent; width:14px; height:18px }
#pad-flight .pg-lever input:focus-visible { outline:1px solid var(--pg-hand) }
#pad-flight .pg-read { display:grid; align-content:center; gap:3px; padding:0 15px; font-weight:500 }
#pad-flight .pg-read div { display:flex; justify-content:space-between; gap:2px; color:var(--pg-soft) }
#pad-flight .pg-read span { color:#f3f8ff; font-weight:600 }
#pad-flight .pg-read b { font-weight:600; color:var(--pg-cue) }
#pad-flight .pg-read em { font-style:normal }
#pad-flight .pg-read [data-good="true"] { color:var(--pg-good) }
@media (pointer:fine) and (max-width:1200px) {
  body.controls-open #pad-flight { left:12px; transform:none; width:min(678px,calc(100vw - 270px)) }
}
@media (pointer:coarse) and (orientation:portrait) { #pad-flight { bottom:calc(var(--edge-b) + 163px) } }
@media (max-width:650px), (pointer:coarse) and (orientation:landscape), (max-height:520px) {
  #pad-flight { font-size:11px }
  #pad-flight .pg-head { font-size:12px; gap:5px; padding:5px 8px }
  #pad-flight button { padding:0 6px }
  #pad-flight #pad-fly { min-width:46px }
  #pad-flight .pg-grid { grid-template-columns:74px minmax(0,1fr) 126px; padding:8px 0 }
  #pad-flight .pg-stick { width:57px; height:57px }
  #pad-flight .pg-order { font-size:13px; margin-bottom:0 }
  #pad-flight .pg-label { font-size:10px }
  #pad-flight .pg-action { padding:0 9px; gap:2px }
  #pad-flight .pg-read { padding:0 7px; gap:2px }
  #pad-flight .pg-wide { display:none }
}
@media (pointer:coarse) and (orientation:landscape) {
  #pad-flight { top:72px; bottom:auto; left:12px; transform:none; width:min(396px,70vw) }
  #pad-flight .pg-grid { padding:5px 0 }
  #pad-flight .pg-read .pg-height { display:none }
  #pad-flight .pg-label { font-size:9.5px }
}
@media (max-width:390px) {
  #pad-flight .pg-grid { grid-template-columns:58px minmax(0,1fr) 110px }
  #pad-flight .pg-stick { width:45px; height:45px }
  #pad-flight .pg-order { font-size:12px }
  #pad-flight .pg-read { padding:0 4px; font-size:10px }
}
/* The windshield already has the control dot, lever and engine power.
   Keep the physical slider, action buttons and local pad distances. */
body.ws-view #pad-flight { top:var(--pad-top,75px); bottom:auto; width:min(624px,calc(100vw - 24px)) }
body.ws-view #pad-flight .pg-grid { grid-template-columns:1fr 1fr; padding:4px 0 5px }
body.ws-view #pad-flight :is(.pg-stick,.pg-label,.pg-read div:nth-child(n+4)) { display:none }
body.ws-view #pad-flight .pg-action { grid-template-columns:1fr 90px; align-items:center; padding:0 9px }
body.ws-view #pad-flight .pg-order { margin:0; font-size:12px }
body.ws-view #pad-flight .pg-read { grid-template-columns:repeat(3,1fr); padding:0 8px; font-size:11px }
body.ws-view #pad-flight .pg-read div { display:block; text-align:center }
body.ws-view #pad-flight .pg-head { padding:4px 7px 4px 12px }
@media(max-width:680px),(max-height:520px) {
  body.ws-view #pad-flight .pg-grid { grid-template-columns:1fr }
  body.ws-view #pad-flight .pg-action { display:flex; justify-content:center; gap:14px }
  body.ws-view #pad-flight .pg-lever { width:112px }
  body.ws-view #pad-flight .pg-read { display:none }
}
`;

const percentage = v => Math.round(v * 100) + '%';
const val = x => Math.abs(x).toFixed(Math.abs(x) >= 100 ? 0 : 1);
const coord = (x, positive, negative) => Math.abs(x)<.1 ? '0 m' : val(x)+' m '+(x>0?positive:negative);
const clip = x => Math.min(1,Math.max(-1,x));
const deflect = h => [clip(h.roll + h.ty/10), clip(h.pitch - h.tx/10)];
// Expand the first 10% so that a fine movement can still be seen.
const scale = x => 50 + 39*Math.sign(x)*Math.sqrt(Math.abs(x));
const text = (node,value) => { if(node.textContent !== value) node.textContent = value; };

export function stickCue(g) {
  const a = g.aim;
  const main = a.pitch ? (a.pitch < 0 ? 'W · Push fully' : 'S · Pull fully') :
    a.roll ? (a.roll < 0 ? 'A · Full left' : 'D · Full right') : '';
  const fine = [a.tx && (a.tx>0?'I ↑':'K ↓'),a.ty && (a.ty>0?'L →':'J ←')].filter(Boolean);
  if (main) return [main, ...fine].join(' + ');
  if (fine.length) return fine.join('  ') + ' · Nudge 10%';
  return 'Center stick';
}

export function pilotHint(g) {
  const { hand, aim } = g;
  if (!hand.gear) return 'Lower the gear · G';
  if(g.phase==='Capture'&&g.gearState&&g.gearState!=='LOCKED')
    return g.gearState==='MOVING'?'Gear moving · Hold above the pad':'Gear '+g.gearState+' · Hold and check systems';
  if (Math.abs(hand.yaw) > .1) return 'Release yaw · Use the stick for side movement';
  if (g.down) return hand.throttle > .03 ? 'Press X for descent · Keep the stick centered' : 'Lever at 0% · Deck hold eases the sink';
  const [x,y] = deflect(hand), [u,v] = deflect(aim);
  const stick = Math.hypot(x-u,y-v)>.055;
  const lever = aim.throttle === .5 ? Math.abs(hand.throttle-.5)>.058 : Math.abs(hand.throttle-aim.throttle)>.03;
  if (stick || lever) return [stick && stickCue(g), lever && ((aim.throttle>hand.throttle?'= Raise':'− Lower')+' lever to '+percentage(aim.throttle))].filter(Boolean).join(' · ');
  if (aim.pitch || aim.roll || aim.tx || aim.ty) return 'Hold until the ring returns to center';
  if (g.phase === 'Capture') return 'Let drift settle before descending';
  return g.v>g.speed+3 ? 'Stay centered · Let the deck hold slow you' : 'Stay centered · Watch for the next push';
}

export class PadPanel {
  constructor(ctx) {
    // Input.bindTouch ran before features were initialized. Only a newly
    // created button needs a listener. A static one already has its own.
    const group = document.querySelector('#buttons [data-group="view"]');
    this.button = document.querySelector('#buttons button[data-cmd="pad-guide"]');
    if (group && !this.button) {
      const b = this.button = document.createElement('button');
      b.id = 'btn-pad-guide';
      b.type = 'button';
      b.dataset.cmd = 'pad-guide';
      b.dataset.key = '⇧6';
      b.textContent = 'PAD GUIDE';
      b.title = 'Take the controls on the Pad 2 approach or hide the hand cues · Shift+6';
      b.setAttribute('aria-pressed','false');
      b.addEventListener('click', e => { e.stopPropagation(); b.blur(); ctx.command('pad-guide'); });
      group.append(b);
    }
    const style = document.createElement('style');
    style.textContent = css;
    document.head.append(style);
    this.el = document.createElement('section');
    this.el.id = 'pad-flight';
    this.el.hidden = true;
    this.el.setAttribute('aria-label','Pad 2 flight director');
    this.el.innerHTML = `
      <div class="pg-head"><strong></strong>
        <button type="button" id="pad-fly">Fly</button>
        <button type="button" id="pad-retry">Retry</button>
        <button type="button" id="pad-hide" title="Hide the director and continue by hand">Hide</button>
      </div>
      <div class="pg-grid">
        <div class="pg-stick" role="img" aria-label="Stick and fine thrust"><b></b><i></i></div>
        <div class="pg-action">
          <div class="pg-label"><span class="pg-hand pg-actual">● YOU</span><span class="pg-aim">○ TARGET</span></div>
          <div class="pg-order"></div>
          <div class="pg-label"><span class="pg-hand"></span><span>LEVER</span><span class="pg-aim"></span></div>
          <div class="pg-lever"><div class="pg-track"><b></b><i></i></div>
            <input type="range" min="0" max="100" step="1" aria-label="Manual deck lever in percent" title="Click or drag to set the lever · 44–56% holds height">
          </div>
          <div class="pg-label pg-wide"><span>− / = or drag</span><span>44–56% hold</span><span class="pg-engine"></span></div>
        </div>
        <div class="pg-read">
          <div>Pad <span></span></div>
          <div>Line <span></span></div>
          <div class="pg-height"><em></em> <span></span></div>
          <div>Wheels <span></span></div>
          <div class="pg-rate"><em></em> <span></span><b></b></div>
          <div><em>Sink <small class="pg-wide">m/s</small></em><span></span><b></b></div>
        </div>
      </div>`;
    document.getElementById('hud').append(this.el);
    const get = sel => this.el.querySelector(sel);
    this.title = get('strong');
    this.fly = get('#pad-fly');
    this.again = get('#pad-retry');
    for (const [button,c] of [[this.fly,'pad-fly'],[this.again,'reset'],[get('#pad-hide'),'pad-guide']]) {
      button.addEventListener('click', e => { e.stopPropagation(); button.blur(); ctx.input.commands.push(c); });
    }
    this.dots = [get('.pg-stick i'),get('.pg-stick b')];
    this.rails = [get('.pg-track i'),get('.pg-track b')];
    this.levers = [get('.pg-action .pg-label:nth-child(3) .pg-hand'),get('.pg-action .pg-label:nth-child(3) .pg-aim')];
    this.read = [...this.el.querySelectorAll('.pg-read span')];
    this.engine = get('.pg-engine');
    this.actual = get('.pg-actual');
    this.sink = get('.pg-read div:last-child b');
    this.rate = get('.pg-rate em');
    this.goal = get('.pg-rate b');
    this.glide = get('.pg-height em');
    this.order = get('.pg-order');
    const slider = this.slider = get('input');
    slider.addEventListener('input',() => {
      if (this.el.hidden || !ctx.padGuide.out || ctx.core.s.auto || ctx.cityGuard?.active || ctx.core.guard?.flying) return;
      ctx.input.hands.throttle = slider.valueAsNumber/100;
      ctx.input.throttleOnScreen = true;
    });
    slider.addEventListener('pointerup',()=>slider.blur());
  }

  pressed(on) {
    this.button?.setAttribute('aria-pressed',String(on));
  }

  hide() {
    if (this.el.hidden) return;
    this.el.hidden = true;
    document.body.classList.remove('pad-guiding');
  }

  show(g, ready, lesson) {
    if (this.el.hidden) {
      this.el.hidden = false;
      document.body.classList.add('pad-guiding');
    }
    this.fly.hidden = !ready;
    this.again.hidden = !lesson || ready;
    text(this.title,ready ? 'Fly by hand · Match your dot to the ring' : pilotHint(g));
    text(this.order,stickCue(g));
    text(this.engine,'Drive '+percentage(g.thrust));
    this.slider.value = Math.round(g.hand.throttle*100);
    for(const [j,pos] of [g.hand,g.aim].entries()){
      const [x,y] = deflect(pos);
      if (j===0) text(this.actual,'● YOU '+percentage(Math.max(Math.abs(x),Math.abs(y))));
      this.dots[j].style.left = scale(x)+'%';
      this.dots[j].style.top = scale(y)+'%';
      this.rails[j].style.left = 100*pos.throttle+'%';
      text(this.levers[j],percentage(pos.throttle));
    }
    const capture = g.down || g.phase==='Capture';
    text(this.read[0],coord(g.arc,'↑','↓'));
    text(this.read[1],coord(g.across,'→','←'));
    this.read[1].dataset.good = String(Math.abs(g.across)<2);
    text(this.glide,capture?'Gear':'Glide');
    text(this.read[2],capture?(g.gearState||(g.hand.gear?'Down':'Up · G')):coord(g.glide,'↓','↑'));
    this.read[2].dataset.good = String(capture ? g.hand.gear&&(!g.gearState||g.gearState==='LOCKED') : Math.abs(g.glide)<5);
    text(this.read[3],val(g.height)+' m');
    text(this.rate,capture?'Drift':'Speed');
    text(this.read[4],capture?val(g.drift):g.v.toFixed(1));
    text(this.goal,'→ '+(capture?'0':Math.round(g.speed)));
    text(this.read[5],g.actualSink.toFixed(1));
    text(this.sink,'→ '+g.sink.toFixed(1));
  }
}
