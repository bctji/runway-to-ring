import {ink20} from './xr-text20.js';
import {drawEntry20} from './xr-language20.js';
import {panelPort17,portSlot17} from './port17.js';
// Seated WebXR glass. One texture per instrument, reused across both eyes. MIT.
import { pct08, signed08, direction08, GATE08, liveIndicator10 } from './xr-hud08.js';
import { systemsPanel12,gearLabel12 } from './xr-systems12.js';
import { VR_MENU, PANEL, tile, tileEnabled } from './xr-seat.js';
import { needle, stickXY } from './windshield-draw.js';

const WHITE='#f6fbff', BLUE='#63c4ff', BEAM='#139aff', GREEN='#5bffb2', GOLD='#ffce67';
const MUTED='#b1cbd9', LINE='#516f80', DARK='#071523', RED='#ff987e', MINT='#78e1d1';
const mono='Consolas,"Roboto Mono",monospace', sans='Arial,sans-serif';
function text(g,value,x,y,size,color=WHITE,width=400,align='center',font=sans,weight=600){
  g.fillStyle=color;g.textAlign=align;g.textBaseline='middle';
  g.font=weight+' '+size+'px '+font;
  ink20(g,value,x,y,width);
}
function rect(g,x,y,w,h,fill,r=10,stroke=null){
  g.beginPath();g.roundRect(x,y,w,h,r);
  if(fill){g.fillStyle=fill;g.fill();}
  if(stroke){g.lineWidth=2;g.strokeStyle=stroke;g.stroke();}
}
function line(g,col,n,...points){
  g.beginPath();g.moveTo(...points[0]);
  for(let i=1;i<points.length;i++)g.lineTo(...points[i]);
  g.strokeStyle=col;g.lineWidth=n;g.stroke();
}
function dot(g,x,y,r,color,n=0){
  g.beginPath();g.arc(x,y,r,0,Math.PI*2);
  if(n){g.strokeStyle=color;g.lineWidth=n;g.stroke();}
  else{g.fillStyle=color;g.fill();}
}
function back(g,w,h){
  g.clearRect(0,0,w,h);g.lineCap=g.lineJoin='round';
  const grad=g.createLinearGradient(0,0,w,h);
  grad.addColorStop(0,'#112d40');grad.addColorStop(.44,'#071826');grad.addColorStop(1,'#102537');
  rect(g,2,2,w-4,h-4,grad,28,'#608298');
}
const ownerColor=who=>who==='PILOT'?MINT:who==='GUARD'||who==='IMPACT'?RED:who==='PARKED'?GREEN:GOLD;
const value=(n,d=0)=>Number.isFinite(n)?(+n.toFixed(d)).toFixed(d):'—';
function pair(g,x,y,name,n,color=WHITE,width=154){
  text(g,name,x,y,24,MUTED,width);
  text(g,n,x,y+36,34,color,width,'center',mono,700);
}

// Fixed scales. Every demand has its own blue mark, independent of the
// white command sent to the craft and the engine output on the thin rail.
function power(g,v){
  const x=82,top=143,end=342,y=a=>end-(end-top)*a;
  const {hand:h,command:c}=v,goal=c?.aim.throttle;
  text(g,c?.velocityMode&&!c.stop?'LIFT':'PWR',x,104,28,WHITE);
  line(g,MUTED,3,[x,top],[x,end]);
  for(let i=0;i<=10;i++){
    const ty=y(i/10);
    line(g,MUTED,3,[x-(i%5?8:15),ty],[x,ty]);
    if(!(i%5))text(g,i*10,x-27,ty,21,MUTED,46,'right',mono);
  }
  line(g,LINE,7,[x+10,end],[x+10,top]);
  if(v.drive>.001)line(g,MINT,7,[x+10,end],[x+10,y(v.drive)]);
  if(Number.isFinite(h.throttle))line(g,WHITE,7,[x-23,y(h.throttle)],[x+1,y(h.throttle)]);
  if(Number.isFinite(goal)){
    const u=y(goal);
    line(g,BEAM,8,[x+36,u-11],[x+18,u],[x+36,u+11]);
    line(g,BLUE,3,[x+38,u],[x+19,u]);
  }
  pair(g,202,106,'LEVER',pct08(h.throttle,c?.trim),WHITE,139);
  pair(g,202,194,'AIM',pct08(goal,c?.trim),BLUE,139);
  pair(g,202,282,'ENGINE',v.drive>0&&v.drive<.005?'<1%':pct08(v.drive),MINT,139);
}

function climb(g,v){
  const box={vsX:1322,start:137,end:302,heightTape:165,slim:false};
  const {tip,pivot:[,cy]}=needle(box,v.vertical,v.range),pivot=[1428,cy];
  text(g,'V/S   m/s',1356,102,25,WHITE);
  line(g,MUTED,3,[box.vsX,box.start],[box.vsX,box.end]);
  for(let i=-5;i<=5;i++){
    const major=!(i%5),y=cy-i*box.heightTape/10;
    line(g,MUTED,3,[box.vsX-(major?12:7),y],[box.vsX,y]);
    if(major){
      const n=i*v.range/5;
      text(g,Math.abs(n)>=1000?signed08(n/1000,0)+'k':signed08(n,0),box.vsX-18,y,22,MUTED,70,'right',mono);
    }
  }
  // Output only. There is deliberately no climb demand needle.
  line(g,WHITE,5,pivot,tip);
  dot(g,...pivot,7,MUTED);dot(g,...tip,8,WHITE);
  const precision=Math.abs(v.vertical)<2?2:Math.abs(v.vertical)<100?1:0;
  text(g,signed08(v.vertical,precision),1356,341,35,WHITE,205,'center',mono,700);
}

function steering(g,v){
  const hand=v.hand,c=v.command,aim=c?.aim||{};
  const box={stickX:740,stickY:181,radius:81};
  const x=box.stickX,y=box.stickY,R=box.radius;
  rect(g,x-R-9,y-R-9,2*R+18,2*R+18,'#04111c',20,LINE);
  for(const a of [-1,1]){
    line(g,LINE,2,[x+a*12,y],[x+a*R,y]);
    line(g,LINE,2,[x,y+a*12],[x,y+a*R]);
    line(g,MUTED,2,[x+a*R*.62,y-4],[x+a*R*.62,y+4]);
    line(g,MUTED,2,[x-4,y+a*R*.62],[x+4,y+a*R*.62]);
  }
  if(c?.stick){
    const goal=stickXY(box,aim);
    dot(g,...goal,16,BEAM,7);dot(g,...goal,16,BLUE,2);
  }
  if(Number.isFinite(hand.roll)&&Number.isFinite(hand.pitch)&&!c?.stop){
    const actual=stickXY(box,hand);
    dot(g,...actual,10,DARK);dot(g,...actual,8,WHITE);
  }
  const row=(xx,axis,name,neg,pos)=>{
    text(g,name,xx,113,22,MUTED,144);
    text(g,direction08(hand[axis],neg,pos,c?.trim),xx,157,28,WHITE,149,'center',mono);
    text(g,direction08(aim[axis],neg,pos,c?.trim),xx,204,28,BLUE,149,'center',mono);
  };
  row(564,'pitch',c?.velocityMode?'FORE / AFT':'PITCH','↓','↑');
  row(916,'roll',c?.velocityMode?'SIDE':'ROLL','←','→');
  text(g,v.owner==='DEMO'?'●  DEMO':v.owner==='PILOT'?'●  YOU':'STICK',564,249,21,WHITE,142);
  text(g,c?.stick?'○  AIM':'—',916,249,21,BLUE,142);
  const r=92, yy=312;
  line(g,MUTED,3,[x-r,yy],[x+r,yy]);
  for(let i=-10;i<=10;i++){
    const u=x+r*i/10;
    line(g,MUTED,2,[u,yy-(i%5?4:9)],[u,yy+2]);
  }
  text(g,'L',x-r-27,yy,22,MUTED);text(g,'R',x+r+27,yy,22,MUTED);
  if(Number.isFinite(aim.yaw)){
    const tx=x+r*aim.yaw;
    line(g,BEAM,7,[tx-10,yy-19],[tx,yy-8],[tx+10,yy-19]);
  }
  if(Number.isFinite(hand.yaw))line(g,WHITE,7,[x+r*hand.yaw,yy-4],[x+r*hand.yaw,yy+10]);
  text(g,'YAW',x,349,23,MUTED,118);
  text(g,direction08(hand.yaw,'L','R',c?.trim),605,349,25,WHITE,148,'center',mono);
  text(g,direction08(aim.yaw,'L','R',c?.trim),875,349,25,BLUE,148,'center',mono);
}

function translation(g,jets){
  for(let i=0;i<jets.length;i++){
    const j=jets[i],y=105+i*87;
    const name=j.k==='tx'?'FWD / AFT':j.k==='ty'?'SIDE':'VERT';
    text(g,j.thumb+' THUMB  ·  '+name,1114,y,20,MUTED,197);
    text(g,j.actual,1114,y+28,25,WHITE,196,'center',mono);
    text(g,j.want,1114,y+56,25,BLUE,196,'center',mono);
  }
}

// A small progress indication in the existing panel, never over a steering
// cue or safety message. In Chase the selected view stays visible.
export function drawLiveBadge10(g,live,x,y,w,compact=false){
  const held=live.hold>0, accent=held||live.changed;
  const col=accent?GOLD:live.chase?MINT:MUTED;
  if(compact){
    text(g, held?'HOLD Y FOR '+live.next.toUpperCase():'B  PANEL   ·   '+live.name.toUpperCase(),
      x,y,21,col,w,'left');
  }else{
    if(accent)rect(g,x,y-28,w,56,'#2f3336',10,GOLD);
    text(g,held?'HOLD Y FOR':'B   PANEL',x+w/2,y-11,21,WHITE,w-10);
    text(g,(held?live.next:live.name).toUpperCase(),x+w/2,y+13,22,col,w-12);
  }
  if(held){
    const yy=y+(compact?18:32);
    line(g,LINE,5,[x,yy],[x+w,yy]);
    line(g,GOLD,5,[x,yy],[x+w*live.hold,yy]);
  }
}

export function draw08(g,v){
  back(g,1480,450);
  const col=ownerColor(v.owner);
  rect(g,22,16,178,46,col,12);
  text(g,v.owner,111,40,27,DARK,154,'center',sans,800);
  text(g,v.title,224,40,28,WHITE,372,'left',sans,700);
  if(v.urgent)rect(g,610,14,685,50,'#144d79',10,BLUE);
  text(g,v.action,952,40,27,v.urgent?WHITE:v.owner==='GUARD'||v.owner==='IMPACT'?RED:BLUE,660);
  drawLiveBadge10(g,v.live,1312,38,146);
  line(g,LINE,2,[22,76],[1458,76]);
  line(g,LINE,2,[22,374],[1458,374]);
  for(const x of [286,475,1005,1226])line(g,LINE,2,[x,94],[x,353]);
  power(g,v);
  const km=Math.abs(v.height)>=10000 && v.frame!=='RING';
  pair(g,381,106,v.frame==='RING'?'REL  m/s':'SPD  m/s',value(v.speed,v.speed<100?1:0));
  pair(g,381,194,v.frame==='RING'?'FLOOR  m':km?'ALT  km':'ALT  m',value(km?v.height/1000:v.height,km||v.height<100?1:0));
  pair(g,381,282,'NOSE',signed08(v.pitch)+'°',GOLD);
  steering(g,v);
  if(v.jets.length)translation(g,v.jets);
  else {
    pair(g,1114,106,v.frame,v.heading+'°');
    pair(g,1114,194,'FUEL  kg',value(v.prop));
  }
  if(v.jets.length<3)pair(g,1114,282,'TRAVEL',Number.isFinite(v.path)?signed08(v.path)+'°':'—',GREEN);
  climb(g,v);
  text(g,'GEAR '+v.gear,117,411,24,WHITE,191);
  text(g,v.brake==null?'BRK —':v.brake?'BRK ON':'BRK OFF',301,411,24,v.brake?GOLD:MUTED,140);
  const grip=(x,n,side,col)=>text(g,n+' GRIP   '+side,x,411,23,
    side==='MISSING'?RED:side==='RE-GRIP'?GOLD:side==='RELEASED'?MUTED:col,276);
  grip(536,'L',v.left,MINT);
  grip(824,'R',v.right,MINT);
  text(g,v.yawFine?'FINE YAW':v.command?.trim?'TRIM':'STICK',1085,411,22,v.yawFine?MINT:MUTED,175);
  text(g,v.lead.toFixed(1)+' s  LEAD',1334,411,23,MUTED,211);
  for(const x of [224,384,680,975,1200])line(g,LINE,2,[x,395],[x,426]);
}

// Transparent, static sight symbols. Their seat-space direction and bank
// change without repainting or allocating a full windshield texture.
export function glyph08(g,id){
  g.clearRect(0,0,192,192);g.lineCap=g.lineJoin='round';
  const edge='#06131e';
  const stroke=(col,n,...p)=>{line(g,edge,n+6,...p);line(g,col,n,...p);};
  if(id==='nose'){
    stroke(GOLD,6,[90,96],[102,96]);stroke(GOLD,6,[96,90],[96,102]);
    for(const s of [-1,1])stroke(GOLD,7,[96+83*s,96],[96+49*s,96],[96+49*s,108]);
  }else if(id==='travel'){
    dot(g,96,96,15,edge,12);dot(g,96,96,15,GREEN,6);
    for(const s of [-1,1])stroke(GREEN,6,[96+16*s,96],[96+26*s,96]);
    stroke(GREEN,6,[96,80],[96,70]);
  }else{
    for(const s of [-1,1]){
      stroke(BEAM,10,[96+29*s,96],[96+40*s,96]);
      stroke(BEAM,10,[96,96+29*s],[96,96+40*s]);
      line(g,BLUE,3,[96+29*s,96],[96+40*s,96]);
      line(g,BLUE,3,[96,96+29*s],[96,96+40*s]);
    }
  }
}

const maxLine=(s,n)=>String(s||'').replace(/\s+/g,' ').trim();
export function panel08(ctx,xr,waiting,owner,summary){
  const d=ctx.direct07,route=!!d?.active,j=d?.j,s=ctx.s;
  const live=liveIndicator10(xr,ctx.now);
  const lock=xr.holdReason?.()||'';
  const note=waiting||lock||xr.note||'Aim at a switch and press the index trigger.';
  const gate=j?.pending||j?.armed;
  const clips=Number.isFinite(summary?.clips)?summary.clips:0;
  const state=owner==='IMPACT'?'FLIGHT ENDED':route?
    (d.ready?'STANDBY':j?.fail?'GUIDE STOPPED':owner==='DEMO'?'DEMO PAUSED':'PAUSED  /  GUIDE'):'PAUSED  /  CLASSIC';
  const entries=VR_MENU.map(([id,name,sub])=>{
    const enabled=tileEnabled(id,ctx,xr);
    if(id==='resume'){
      if(owner==='IMPACT'){name='FLIGHT ENDED';sub='Black box or retry';}
      else if(lock){name='STANDBY';sub='Check controllers';}
      else if(route && d.ready){name='FLY BY HAND';sub='B  ·  Start guided flight';}
      else if(owner==='DEMO'){name='RUN DEMO';sub='B  ·  Demo pilot flies';}
      else if(owner==='CREW'){name='RESUME CREW';sub='B  ·  Crew flies';}
    }
    if(id==='guide-arm' && gate){
      name=(j.armed?'ARMED  ':'ARM  ')+gate;
      sub=GATE08[gate]||'Mode change';
    }
    if(id==='guide-watch' && !route)sub='Choose guide first';
    if(id==='guide-watch' && d?.demo){name='DEMO PILOT';sub='Selected';}
    if(id==='guide-resume' && route && !d.demo){name='HAND FLIGHT';sub='Pilot selected';}
    if(id==='reset')sub=route?(d.initial==='transfer'?'Restart from orbit':'Restart from 17C'):'Reset current flight';
    if(id==='gear')name=ctx.core.systems?'GEAR '+gearLabel12(ctx.core.systems):s.gear>.95?'GEAR DOWN':s.gear<.05?'GEAR UP':'GEAR MOVING';
    if(id==='brake')name=ctx.input.hands.brake?'BRAKES ON':'BRAKES OFF';
    if(id==='crew' && s.auto){name='TAKE CONTROL';sub='Pilot flies';}
    if(id==='crew' && route)sub='Exit guide first';
    if(id==='approach' && ctx.core.deck?.onDeck){name='TAKE OFF';sub='Crew departure';}
    if(id==='bookmark')sub=summary?clips+' clip'+(clips===1?'':'s')+'  ·  Save last '+Math.floor(summary.seconds||0)+' s':'Recorder unavailable';
    if(id==='black-box' && owner==='IMPACT')sub='Review recordings';
    if(id==='step-out'&&!enabled)sub=owner==='IMPACT'?'Flight ended':ctx.core.deck?.onDeck?'Await shutdown':'Land on a pad';
    if(id==='live-view'){
      name='Switch to '+live.next;
      sub='In flight    Hold Y 0.55 s   ·   Tap Y to recenter';
    }
    return {id,name,sub,enabled};
  });
  const top=route?'DFW → PAD 2  ·  '+(d.lead??.6).toFixed(1)+' s LEAD':'SEATED VR';
  const log=summary?'BLACK BOX   '+(summary.note && summary.note!=='Ready' ?
    maxLine(summary.note,30):Math.floor(summary.seconds||0)+' s    /    '+clips+' clips'):'';
  const base={state,top,note:maxLine(note,98),owner,entries,log,lock,route,demo:route&&d.demo,live:live.name};
  if(xr.escape?.active){
    const e=xr.escape.current;
    base.state=e.status.toUpperCase();
    base.top='RESCUE CELL  /  E-01';
    base.owner='CELL';base.demo=false;
    base.note=lock||'Hull '+(s.crashed?'lost':Math.round(e.range)+' m away')+'  ·  '+Math.ceil(e.reserve)+' s reserve';
    base.entries[0]={id:'resume',name:e.terminal?'END OF FLIGHT':'CONTINUE',sub:e.terminal?'Choose a new flight':'B  ·  Follow cell',enabled:!e.terminal};
    Object.assign(base.entries[29],{name:'Rescue cell',sub:'Independent view · head tracking on',enabled:false});
    const recovery=xr.escape.recovery14,ready=base.entries[30].enabled;
    Object.assign(base.entries[30],{name:e.phase===5?'STEP OUT':'SEPARATED',
       sub:ready?(e.region===1?'Walk on Ring':'Walk on Earth'):e.phase===5?'No clear exit':'Pilot aboard E-01'});
    if(e.phase===5){
      base.entries[0].name='LANDED';base.entries[0].sub=ready?'Beside E-01':'Exit unavailable';
      base.note=maxLine(waiting||xr.escape.notice14||recovery?.reason||
        'Step out beside E-01   ·   Black box to review   ·   Retry for a new flight',95);
      base.lock=!ready;
    }
    const a=xr.escape.advice14,events=xr.escape.history||[];
    // A pilot report compares the last requested release with its actual
    // outcome. It never reads the abandoned hull's velocity as pilot data.
    base.cell14={
      forecast:a?.label||'PATH UNKNOWN',warn:a?.level==='danger'||a?.level==='caution',
      prediction:a?.level==='danger'?value(a.seconds,2)+' s':a?.level==='limited'?'3 s window':'',
      age:value(e.age,2)+' s',region:['Earth','Ring','Space'][e.region]||'Unknown',
      obstacle:events.find(x=>x.type==='Obstacle contact')?.detail,
      peak:events.find(x=>x.type==='Top of climb')?.height,
      open:events.find(x=>x.phase===4)?.age,impact:e.impact,terminal:e.terminal,
      action:e.phase===5?(ready?'STEP OUT':'NO EXIT'):e.terminal?'REVIEW':'CONTINUE'
    };
    base.telemetry=[['CELL','E-01   ·   Pilot 1'],['HEIGHT',Math.round(e.height)+' m'],
      ['RESERVE',Math.ceil(e.reserve)+' s'],['HULL',s.crashed?'Lost':'Separated']];
    return base;
  }
  if(xr.portPage&&ctx.port17?.d)return panelPort17(ctx,base);
  return xr.systemsPage?systemsPanel12(ctx,base):base;
}

export function drawPanel08(g,p,hover) {
  back(g,PANEL.pixelsX,PANEL.pixelsY);
  const cell=p.cell14;
  rect(g,30,22,172,43,cell?(p.state==='LANDED'?MINT:cell.terminal?RED:BLUE):ownerColor(p.owner),11);
  text(g,p.owner,116,44,25,DARK,158);
  text(g,p.state,218,45,26,WHITE,207,'left');
  text(g,p.top,619,44,21,MINT,179,'right',mono);
  text(g,p.note,32,87,25,p.lock?GOLD:WHITE,586,'left',sans,600);
  drawEntry20(g,'seat',hover.includes('language-open'));
  if(cell){
    // Keep the existing controller tile coordinates and replace dormant
    // flight switches with the release assessment and measured result.
    rect(g,922,15,488,88,'#102a3b',12,LINE);
    text(g,cell.region.toUpperCase()+'   /   E-01',948,42,24,MINT,190,'left',mono);
    text(g,'SINCE RELEASE',948,76,21,MUTED,200,'left',mono);
    text(g,cell.age,1386,59,38,WHITE,220,'right',mono);
    rect(g,30,342,1380,169,'#0b2030',14,'#315268');
    const report=[
      ['AT RELEASE',cell.forecast,cell.prediction+(cell.warn?(cell.prediction?'   ·   ':'')+'Override':'')],
      ['PILOT',p.state,cell.obstacle|| (cell.impact>0?value(cell.impact,1)+' m/s contact':'E-01  /  '+cell.region)],
      ['MAIN CANOPY',cell.open!=null?value(cell.open,2)+' s':'—',cell.open!=null?'Deployment began':'No deployment'],
      ['TOP OF CLIMB',cell.peak!=null?value(cell.peak,1)+' m':'—',cell.peak!=null?'Local height':'No peak recorded']
    ];
    for(const [i,[title,note,info]] of report.entries()){
      const x=54+i*347;
      if(i)line(g,LINE,1.5,[x-24,365],[x-24,488]);
      text(g,title,x,377,23,MUTED,285,'left',mono);
      text(g,note,x,423,33,i===0&&cell.warn?RED:i===1?(p.state==='LANDED'?MINT:cell.terminal?RED:GOLD):WHITE,294,'left',sans,700);
      text(g,info,x,471,24,BLUE,293,'left');
    }
    rect(g,724,655,686,85,'#122d3b',9);
    text(g,'The aircraft and pilot have separate outcomes.',747,698,25,MINT,637,'left');
    const tip=cell.action==='STEP OUT'?'Step out beside E-01. Use B to end the walk.':cell.terminal?'Black box shows the aircraft replay and E-01 bookmark.':'Press B to continue the descent.';
    text(g,tip,34,791,28,WHITE,1368,'left');
  }
  if(p.port17){
    p={...p,entries:[...p.entries]};
    const port=p.port17;
    text(g,'01   /   TARGET LOAD',32,225,23,MINT,460,'left',mono);
    text(g,'Select target, then REFUEL. Press B to run the pump.',1400,225,23,MUTED,880,'right');
    const fuelX=33,fuelY=515;
    rect(g,fuelX,fuelY,1374,6,'#395468',7);
    rect(g,fuelX,fuelY,Math.max(2,1374*port.ship/port.capacity),6,MINT,7);
    const targetX=fuelX+1374*port.target/port.capacity;
    line(g,GOLD,4,[targetX,510],[targetX,525]);
    text(g,'02   /   NEW FLIGHTS',32,542,20,MINT,385,'left',mono);
    text(g,'A new start replaces this aircraft',1405,542,20,MUTED,580,'right');
    const q=port.flight;
    const metrics=q&&q.h!=null?[[q.name,q.phase],['Foot clearance',value(q.h,1)+' m'],['Climb',value(q.v,1)+' m/s'],['Miss',value(q.range,1)+' m'],['Mode',q.mode],['Thrust',q.thrust],['Received',value(q.delivery/1000,2)+' t'],['Rocket fuel',value(q.prop/1000,2)+' t']]:[...port.heads,...port.loads.flatMap(([a,b,c,d])=>[[a,b],[c,d]])];
    metrics.forEach(([label,n],i)=>{
       const x=33+348*(i%4),y=686+129*Math.floor(i/4);
       if(i>=8)return;
       text(g,label.toUpperCase(),x,y-8,23,MUTED,320,'left',mono);
       text(g,n,x,y+36,37,i===0?MINT:WHITE,315,'left',mono);
    });
    const m=port.loads;
    text(g,q?q.status:'Peak wash '+m[2][1]+'   /   Wheel load '+m[2][3]+'   /   Tire work '+m[3][1],32,887,23,BLUE,1080,'left',mono);
    text(g,port.armed?'B   RESUME PUMP':'B   RESUME FLIGHT',32,947,24,MINT,276,'left',mono);
    text(g,'Sink '+m[4][3]+'   Roll '+m[4][1],32,985,23,WHITE,276,'left',mono);
    for(let j=3;j<=26;j++)p.entries[j]=null;
    port.keys.forEach((row,i)=>{p.entries[portSlot17(i)]=row;});
  }
  if(!p.port17)for(const [y,left,right] of cell?[[226,'01    /    GUIDED FLIGHT','Choose a new flight or retry'],[538,'02    /    CLASSIC FLIGHT','New starts replace this flight']]:p.systems?[[226,'01    /    EQUIPMENT','Commands apply on resume'],[538,'02    /    FLIGHTS & FAULTS','New starts replace this flight']]:[[226,'01    /    GUIDED FLIGHT','White controls   →   Blue targets'],[538,'02    /    CLASSIC FLIGHT','New starts replace this flight']]){
    text(g,left,32,y,23,MINT,350,'left',mono);
    text(g,right,1406,y,23,MUTED,396,'right');
    line(g,LINE,2,[389,y],[993,y]);
  }
  for(const [i,target] of p.entries.entries()){
    if(!target)continue;
    const {id,name,sub,enabled}=target;
    if(cell&&(i>=31||i===29||i>=7&&i<=14||i>=21&&i<=26))continue;
    const {x,y,w,h}=tile(i);
    const focus=enabled&&hover.includes(i),start=id==='guide-start'||id==='guide-orbit',
      arm=id==='guide-arm'&&enabled,primary=id==='resume'&&enabled,leave=id==='leave';
    if(id==='live-view'){
      rect(g,x,y,w,h,focus?GOLD:enabled?'#123d56':'#101f2c',12,focus?GOLD:enabled?BLUE:LINE);
      rect(g,x+14,y+10,164,34,focus?DARK:enabled?BLUE:LINE,8);
      text(g,p.live.toUpperCase(),x+96,y+28,23,focus?GOLD:enabled?DARK:MUTED,148,'center',mono,700);
      text(g,name,x+200,y+27,28,focus?DARK:enabled?WHITE:MUTED,w-214,'left',sans,700);
      text(g,sub,x+16,y+65,23,focus?DARK:enabled?'#d8f1ff':MUTED,w-32,'left');
      continue;
    }
    if((id==='step-out'||id==='start'||id==='port17'||id==='moon19'||id==='home24'||id==='copilot25'||id.startsWith('fill-')&&name.includes('✓'))&&enabled){
      rect(g,x,y,w,h,focus?GOLD:MINT,12,focus?GOLD:'#d4fff7');
      text(g,name,x+w/2,y+25,25,DARK,w-19,'center',sans,800);
      text(g,sub,x+w/2,y+57,23,DARK,w-16,'center',sans,600);
      continue;
    }
    if(id==='black-box'){
      const impact=p.owner==='IMPACT';
      rect(g,x,y,w,h,focus?GOLD:impact?'#582c2a':'#17384c',12,focus?GOLD:impact?RED:MINT);
      text(g,name,x+17,y+25,28,focus?DARK:impact?RED:MINT,w-34,'left',sans,700);
      text(g,sub,x+17,y+57,24,focus?DARK:WHITE,w-34,'left');
      continue;
    }
    const base=!enabled?'#101f2c':primary?'#1e5b59':start||arm?'#104775':'#1a3449';
    const border=!enabled?'#213646':primary?MINT:start||arm?BLUE:'#36566c';
    rect(g,x,y,w,h,focus?GOLD:base,12,focus?GOLD:border);
    const col=focus?DARK:enabled?leave?GOLD:WHITE:'#7895a8';
    text(g,name,x+17,y+25,28,col,w-34,'left',sans,700);
    text(g,sub,x+17,y+57,24,focus?DARK:enabled?'#c6e7f2':'#829fb4',w-34,'left',sans,600);
  }
  if(p.port17)return;
  line(g,LINE,2,[32,839],[1406,839]);
  const left=p.telemetry||[
    ['LEFT GRIP','Slide for power   ·   Thumb steers jets'],
    ['RIGHT GRIP','Tilt to fly   ·   Thumb for yaw and vertical jets'],
    ['FINE','Trigger then grip · R for yaw'],
    ['TRIM','Modes 2, 3 hold on release'],
  ];
  for(const [i,[key,what]] of left.entries()){
    if(i>=2&&!cell){
      // Keep the full trim hints and equipment readings clear of Copilot.
      const y=935+43*(i-2);
      text(g,key,32,y,17,MINT,278,'left',mono);
      text(g,what,32,y+20,21,WHITE,278,'left');
    }else{
      const y=870+38*i;
      text(g,key,32,y,24,MINT,165,'left',mono);
      text(g,what,213,y,25,WHITE,580,'left',sans,600);
    }
  }
  if(cell){
    text(g,'Y   Recenter     ·     Trigger   Select',824,871,25,GOLD,554,'left');
    text(g,p.log||'Black box',824,915,24,MINT,550,'left',mono);
    text(g,'3D replay follows the aircraft.',824,965,25,WHITE,532,'left');
    return;
  }
  const a=p.demo?'A   Take over':p.route?'A   Arm mode 2, 3 or 6':'A   Pilot / crew';
  text(g,a+'      X   Gear      Y   Recenter',828,870,25,GOLD,575,'left');
  text(g,'B   Pause / fly     ·     Stick clicks   Brake / idle',828,908,25,WHITE,575,'left');

}
