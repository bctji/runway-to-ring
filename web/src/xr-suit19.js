import {ink20} from './xr-text20.js';
import {revision} from './i18n/index.js';
// The pilot sits in the same metre frame on both legs. Only the authority
// for the wrist instrument changes. There is one mesh and one dial texture.
import {Body13} from './xr-body13.js';
import {elapsed19,EVENTS19} from './expedition19.js';

const dark='#061521',white='#f2fbff',dim='#a6d2ee',mint='#76f7d9',gold='#ffd076';
const mono='Consolas, "Roboto Mono", monospace';
const integer=n=>Number.isFinite(n)&&n>=0?String(Math.round(n)):'—';
const time=t=>Number.isFinite(t)&&t>=0?elapsed19(t):'—';

export function wristRead19(m){
  const r=m.result||{},wait=m.wait>0;
  const lost=m.lost||r.phase==='failed',gate=r.done&&r.success&&!lost;
  const mode=lost?'STOPPED':gate?'AT GATE':m.running?integer(m.rateNow())+'×':'PAUSED';
  const next=wait?'Injection':EVENTS19[r.nextEvent?.kind];
  return {mode,time:(wait?'T− ':'T+ ')+time(wait?m.wait:r.t),
    fuel:integer(r.prop),thrust:Number.isFinite(r.throttle)?integer(100*r.throttle):'—',
    label:lost?'FLIGHT ENDED':gate?'EARTH ENTRY':'NEXT',
    event:lost?'Review':gate?'17C':next||'—',
    eta:gate||lost?'B  Panel':next?time(wait?m.wait:r.eta):'—'};
}

function wristPaint19(g,v){
  const accent=v.mode==='STOPPED'||v.mode==='PAUSED'?gold:mint;
  const ink=(s,x,y,size,w,color=white,face=mono)=>{
    g.fillStyle=color;g.textAlign='center';g.textBaseline='middle';
    g.font='700 '+size+'px '+face;ink20(g,s,x,y,w,'xr-watch');
  };
  const panel=(x,y,w,h,c,r=11)=>{
    g.fillStyle=c;g.beginPath();g.roundRect(x,y,w,h,r);g.fill();
  };
  g.fillStyle=dark;g.fillRect(0,0,512,320);
  panel(2,2,508,316,'#326079',17);
  panel(7,7,498,306,dark,14);
  ink(v.time,178,48,46,310);
  panel(346,18,144,59,accent);
  ink(v.mode,418,48,29,130,dark,'Arial, sans-serif');
  g.fillStyle='#315b70';g.fillRect(22,88,468,3);g.fillRect(255,103,3,88);
  ink('FUEL kg',136,119,30,216,dim);
  ink('THRUST %',376,119,30,216,dim);
  ink(v.fuel,136,170,56,216);
  ink(v.thrust,376,170,56,216);
  panel(18,208,476,94,'#102c3e');
  ink(v.label,145,232,25,234,mint);
  ink(v.event,145,271,36,234,white,'Arial, sans-serif');
  ink(v.eta,378,257,39,205,white);
}

// The original wrist solver still positions the case and glass on the
// tracked arm. Only the ink comes from the live expedition snapshot.
class MoonDial19 {
  constructor({mount,dial,map,g}){
    Object.assign(this,{mount,dial,map,g});
  }
  draw(_,frame,now){
    const m=frame.mission,r=m.result;
    const key=[revision(),m.running,m.rate,m.lost,m.wait>0,r?.phase,r?.done,r?.nextEvent?.kind].join('|');
    // Always acknowledge a pause, event or mode switch. Bound texture
    // uploads during accelerated coasts independently of headset refresh.
    if(this.key===key&&now>=this.at&&now-this.at<100&&m.running)return;
    this.key=key;this.at=now;
    const reading=wristRead19(m),stamp=revision()+'|'+Object.values(reading).join('|');
    if(this.code===stamp)return;
    this.code=stamp;this.reading=reading;
    wristPaint19(this.g,reading);this.map.needsUpdate=true;
  }
}

export class SeatPilot19 extends Body13 {
  constructor(scene){
    super(scene);
    this.aircraftWatch=this.watch;
    this.moonWatch=new MoonDial19(this.watch);
  }
  useWatch(watch){
    if(this.watch===watch)return;
    this.hide();
    // The shared canvas may have been repainted by the other instrument
    // even if the current reading is identical to the previous one.
    this.watch=watch;
    watch.code=watch.signal=watch.key=null;watch.at=-Infinity;
  }
  draw(ctx,xr,frame,now){
    this.useWatch(this.aircraftWatch);
    super.draw(ctx,xr,frame,now);
  }
  drawMoon(m,xr,now){
    this.useWatch(this.moonWatch);
    const {pose,origin,left,right}=xr;
    // Hands are physical poses only. Supply neither aircraft inputs nor
    // capture targets, switch contacts or the escape loop. This cockpit
    // does not change the player's saved native chase/cockpit preference.
    super.draw({},{pose,origin,left,right,liveView:'cockpit'},{mission:m},now);
    for(const arm of [this.left,this.right]){
      arm.pedal.visible=false;
      if(!arm.hand.visible)continue;
      // Flight switches use a pointing finger. In transfer there is no
      // panel to touch. Rest the index on the trigger and follow its
      // travel, without shifting the tracked palm or its cuff.
      const pressure=xr[arm.side].source?.gamepad?.buttons?.[0]?.value;
      const pull=Number.isFinite(pressure)?Math.min(1,Math.max(0,pressure)):0;
      const curl=arm.skin.morphTargetInfluences;
      curl[1]=Math.max(curl[1],.26+.74*pull);
    }
  }
}
