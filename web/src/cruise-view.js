import { districtAt,delta,sectorAt,CIRCUIT } from './districts.js';
// Ring cruise is a live flight. It owns the inputs at 50 Hz, never the view.
// A tap (not a drag, hover or mouse move) toggles the little strip. MIT.
import { RingCruise } from './ring-cruise.js';

const OUTSIDE = {az: .19, el: .092, dist: 48};
const title = (el, txt) => {if(el.textContent!==txt)el.textContent=txt;};
export class CruiseView {
  constructor(ctx){
    this.ctx=ctx;
    this.active=false;
    this.pilot=null;
    this.strip=document.createElement('section');
    this.strip.id='cruise-tools';
    this.strip.setAttribute('aria-label','Ring cruise controls');
    const info=document.createElement('div');
    this.where=document.createElement('strong');
    this.guide=document.createElement('small');
    info.append(this.where,this.guide);
    this.strip.append(info);
    const add=(which,text,hint)=>{
      const b=document.createElement('button');
      b.type='button';b.textContent=text;b.title=hint;
      b.dataset.cruise=which;
      b.addEventListener('click',e=>{
        e.stopPropagation();
        if(e.detail)b.blur();
        this.press(which);
      });
      this.strip.append(b);
      return b;
    };
    add('atlas','Districts','Start a new cruise by a landmark');
    this.lens=add('view','Cockpit','V · Switch camera');
    this.pause=add('pause','Pause','P · Pause or continue');
    this.sound=add('sound','Sound','Y · Toggle sound');
    this.full=add('full','Full screen','Use the entire display');
    this.full.hidden=!document.fullscreenEnabled;
    add('crew','Fly','Space · Take the controls here');
    add('land','Land','Start the one-minute approach to Pad 2');
    add('menu','Menu','Home · Return to the flight menu');
    add('hide','Hide','] or click the view to restore');
    document.body.append(this.strip);
    const view=ctx.renderer.domElement;
    let from=null;
    view.addEventListener('pointerdown',e=>{from=this.active?[e.clientX,e.clientY]:null;});
    view.addEventListener('pointercancel',()=>{from=null;});
    view.addEventListener('pointerup',e=>{
      if(this.active&&from&&Math.hypot(e.clientX-from[0],e.clientY-from[1])<6)this.press('hide');
      from=null;
    });
    window.addEventListener('keydown',e=>{
      if(!this.active || ctx.atlas?.box.open || e.ctrlKey||e.metaKey||e.altKey)return;
      if(e.key==='Escape'||e.key.toLowerCase()==='p'){
        e.preventDefault();
        e.stopImmediatePropagation();
        if(!e.repeat)this.press(e.key==='Escape'?'menu':'pause');
      }
    },true);
  }

  enter(district=null){
    if(this.active||this.ctx.xr?.active)return;
    const c=this.ctx;
    c.front.clear(false);
    document.getElementById('btn-controls')?.blur();
    c.front.leave();
    c.command('scene-floor');
    this.pilot=new RingCruise();
    c.cityGuard.observe(c.core);
    this.active=true;
    this.orbit={...OUTSIDE};
    Object.assign(c.input.look,this.orbit,{dragging:false});
    Object.assign(c.input.hands,this.pilot.hands);
    Object.assign(c.state,{view:0,warp:1,skipping:false,debt:0,cut:true});
    c.input.held.clear();
    c.input.pads.letGo();
    c.say('');
    document.body.classList.add('cruising');
    this.show(true);
    this.firstPicture=false;
    this.until=Infinity;
    this.update();
    if(district)this.startBy(district);
  }

  startBy(d) {
    const c=this.ctx;
    // A new cruise starts from the original floor flight. Advance the actual
    // controller to the upstream viewing point in bounded slices, no position writes.
    const lead={exchange:610,spectacle:610,gateway:760,arcades:830,academy:750,conservatory:650};
    const arc=delta(sectorAt(c.core.deck),d.s+(lead[d.id]||620));
    if(d.id==='spectacle'&&arc<0&&arc>-500)return;
    this.seeking=true;
    this.show(false);
    const target=this.pilot.distance+((arc+CIRCUIT)%CIRCUIT);
    const seek={words:'Preparing '+d.name+'…',until:()=>{
      if(!this.active){this.seeking=false;return true;}
      const until=performance.now()+12;
      while(this.pilot.distance<target&&this.active){
        this.step(Math.max(1,Math.min(28,Math.ceil((target-this.pilot.distance)/2.43))));
        if(performance.now()>until)return false;
      }
      this.seeking=false;
      if(this.active){this.firstPicture=false;this.show(true);this.until=Infinity;c.state.debt=0;c.state.last=performance.now();}
      return true;
    }};
    c.state.held=seek;
  }

  show(on){
    this.visible=on;
    this.strip.inert=!on;
    document.body.classList.toggle('show-cruise',on);
    this.until=performance.now()+5700;
  }

  leave(){
    const c=this.ctx;
    this.active=false;
    this.show(false);
    document.body.classList.remove('cruising');
    if(this.strip.contains(document.activeElement))document.activeElement.blur();
    c.input.pads.letGo();
    c.input.held.clear();
    c.input.commands.length=0;
    c.input.throttleBy=null;
    Object.assign(c.input.hands,this.pilot.hands);
    c.input.throttleWas=c.input.hands.throttle;
    Object.assign(c.state,{debt:0,warp:1,skipping:false,last:performance.now()});
    c.say('');
  }

  press(which){
    if(!this.active)return;
    const c=this.ctx;
    if(which==='atlas'){c.atlas.show();return;}
    if(which==='hide'){this.show(!this.visible);return;}
    if(which==='menu' || which==='crew' || which==='land'){
      this.leave();
      if(which==='menu')c.command('menu');
      if(which==='land')c.command('scene-approach');
      if(which==='crew')c.say('Your controls · Wings level · 2–3% power to hold speed');
      return;
    }
    if(which==='pause'){c.state.debt=0;c.state.warp=c.state.warp?0:1;}
    if(which==='sound')c.sound.mute(c.sound.on);
    if(which==='full'){
      const change=document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen();
      change.catch(()=>{this.full.hidden=true;});
    }
    if(which==='view'){
      const look=c.input.look;
      if(c.state.view===0){
        this.orbit={az:look.az,el:look.el,dist:look.dist};
        c.state.view=1;
        look.az=0;
      }else{
        c.state.view=0;
        Object.assign(look,this.orbit);
      }
    }
    if(this.visible||which==='pause')this.show(true);
    this.update();
  }

  command(cmd){
    if(cmd==='cruise'){this.enter();return true;}
    if(!this.active)return false;
    if(cmd==='quality'||cmd==='music'||cmd==='sound')return false;
    if(['view','crew','menu'].includes(cmd))this.press(cmd);
    else if(['clear','help','more'].includes(cmd))this.press('hide');
    else if(cmd==='reset'){this.leave();this.enter();}
    else if(cmd.startsWith('scene-')||cmd.startsWith('job-')||cmd.startsWith('tour')){
      this.leave();return false;
    }
    // Keyboard flight axes and noisy controllers do not cancel a sightseeing loop.
    return true;
  }

  step(n){
    const {core,input}=this.ctx;
    for(let i=0;i<n;i++){
      this.pilot.step(core);
      if(this.ctx.cityGuard.observe(core)||core.s.crashed||core.guard?.flying>.5){
        this.leave();
        this.ctx.say('Cruise ended · Check flight status');
        break;
      }
    }
    Object.assign(input.hands,this.pilot.hands);
    this.update();
    return core.s;
  }

  update(){
    const c=this.ctx;
    if(!this.active)return;
    if(!this.firstPicture && c.state.whole&&!c.state.held){
      this.firstPicture=true;
      this.until=performance.now()+6000;
    }
    const paused=!c.state.warp;
    if(this.visible&&performance.now()>this.until&&!paused&&!this.strip.contains(document.activeElement))this.show(false);
    if(!this.visible)return;
    title(this.where,districtAt(sectorAt(c.core.deck)).name+'   /   '+(paused?'Paused':'Lap '+(this.pilot.laps+1))+'   ·   '+Math.round(c.core.deck.height)+' m');
    title(this.guide,c.front.touch?'Drag to look around · Tap for controls':c.state.view?'Drag to look · V for exterior':'Drag to orbit · Scroll to zoom · Click for controls');
    title(this.lens,c.state.view?'Outside':'Cockpit');
    title(this.pause,paused?'Resume':'Pause');
    title(this.sound,c.sound.on?'Mute':'Sound on');
    title(this.full,document.fullscreenElement?'Window':'Full screen');
  }
}
