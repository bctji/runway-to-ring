import {words26} from './journey26-words.js';
import {w29} from './words29.js';
import {ink20} from './xr-text20.js';
import {revision} from './i18n/index.js';
import {languageHit20,drawLanguage20,drawEntry20} from './xr-language20.js';
// Web 11. The walk has its own surfaces in local seat metres. No DOM
// overlay, flight commands, head-following menu, or playback state. MIT.
import * as THREE from 'three';
import {pointing,surfaceHit} from './xr-seat.js';
import {WalkHands11,watchHit11} from './xr-walk-hands11.js';
import {watchHeader13,watchRead13} from './xr-watch13.js';
export {fingerTip11,wristPose11} from './xr-walk-hands11.js';

const SHEET={width:1.62,height:1.08,x:0,y:-.045,z:-1.20,pixelsX:1440,pixelsY:960};
const STRIP={width:1.302,height:.1848,x:0,y:-.665,z:-1.24,pixelsX:1240,pixelsY:176};
const finite=Number.isFinite;
const clamp=(x,min,max)=>Math.max(min,Math.min(max,x));
const target=(id,x,y,w,h,enabled=true)=>({id,x,y,w,h,enabled:!!enabled});
const seconds=[30,60,120,300];
export function walkPanel11(model){
  if(model?.mode!=='pause'&&model?.mode!=='watch')return STRIP;
  const yaw=model.panelYaw;
  if(!finite(yaw)||!yaw)return SHEET;
  return {...SHEET,x:-Math.sin(yaw)*SHEET.z,z:Math.cos(yaw)*SHEET.z,yaw};
}
function sheetHit(ray,model){
  const yaw=model?.panelYaw,v=pointing(ray.quat);
  if(!finite(yaw)||!yaw)return surfaceHit(ray.pos,v,SHEET);
  const c=Math.cos(yaw),s=Math.sin(yaw),local=([x,y,z])=>[c*x+s*z,y,c*z-s*x];
  return surfaceHit(local(ray.pos),local(v),SHEET);
}

export function walkTargets11(model) {
  const allow=!model?.lock;
  if(model?.mode==='pause'){
    if(model.pack&&model.eva){
      const e=model.eva,go=allow&&!model.pending&&!e.failed;
      const main=e.failed?'retry':e.active?'stow':'arm';
      const use=allow&&!model.pending&&(e.failed||!!(e.active?e.canStow:e.canArm));
      return [
        target('center',817,29,225,88),target('resume',1060,29,338,88,go),
        target('prev',42,300,168,107,!e.failed&&!e.assist),target('next',1230,300,168,107,!e.failed&&!e.assist),
        target('law',42,425,324,109,!e.failed),target('guard',386,425,324,109,!e.failed),
        target('target',730,425,324,109,e.active&&!e.failed&&!e.assist&&(e.canTarget!==false||e.guided)),
        target('assist',1074,425,324,109,go&&e.active&&(e.canTarget!==false||e.assist)),
        target(main,42,553,435,109,use),
        e.active?target('release',495,553,321,109,go&&e.line>0):target('back',495,553,321,109),
        target('sound',834,553,273,109),target('leave',1125,553,273,109),
        target('grab',42,680,666,94,!model.pending),target('roll',732,680,666,94,!model.pending)
      ];
    }
    const actions=['resume'];
    if(model.branch)actions.push('original29');
    if(model.eva?.available&&!model.rescue&&!model.earth)actions.push('pack');
    // Keep End walk in place when a stored clip finishes loading.
    if(model.watch!==false||model.archive)actions.push('watch');
    if(model.rescue)actions.push('finish');
    if(model.delivery)actions.push('delivery');
    if(model.visit24)actions.push('home24');
    const row=(names,y,h)=>names.map((id,i)=>{
      const width=(1356+18)/names.length;
      const enabled=id==='resume'||id==='original29'?allow:id==='watch'?allow&&model.watch!==false:true;
      return target(id,42+i*width,y,width-18,h,enabled);
    });
    return [...row(actions,186,131),
      ...row(model.basis?['turn','basis','teleport']:['turn','nav','sound'],394,122),
      ...row(model.basis?['nav','sound','center','leave']:['center','leave'],535,108)];
  }
  if(model?.mode!=='watch')return [];
  const a=model.arrival||{}, loaded=finite(a.duration)&&a.duration>0,valid=loaded&&!!a.valid&&allow;
  const choices=allow&&a.items?.length>1;
  const contact=finite(a.touch)&&a.touch>=0&&a.touch<=a.duration;
  return [
    target('pause',880,35,212,86),target('resume',1108,35,290,86,allow),
    target('prev',42,183,170,111,choices),target('next',1228,183,170,111,choices),
    target('full',42,378,254,104,valid),
    ...seconds.map((n,i)=>target('lead-'+n,311+i*185,378,170,104,valid&&contact&&a.touch>=n-1e-6)),
    target('pass',1051,378,347,104,valid),
    target('seek',195,544,1050,89,valid),
    target('play',42,715,583,111,allow&&(valid||!!a.playing)),
    target('again',644,715,366,111,valid),target('stop',1029,715,369,111,!!a.playing)
  ];
}

// During the walk, only the deliberate intersection with the left wrist is
// interactive. The regular guide never steals the trigger from a lift or ship.
export function walkHit11(hand,model,xr) {
  const ray=hand?.ray;
  if(ray?.pos?.length!==3 || ray?.quat?.length!==4 || !ray.quat.every(finite) ||
    !ray.pos.every(finite) || Math.abs(Math.hypot(...ray.quat)-1)>.025)return null;
  if(model?.mode==='walk'){
    if(model.eva?.active||model.lock||model.watch===false||model.aiming||!xr?.left||!(hand===xr.right||hand.source?.handedness==='right'))return null;
    return watchHit11(ray,xr);
  }
  if(model?.mode!=='watch'&&model?.mode!=='pause')return null;
  const p=sheetHit(ray,model);
  if(!p)return null;
  const id=languageHit20(p,xr?.languagePage,'walk');
  if(id||xr?.languagePage)return {...p,id};
  for(const t of walkTargets11(model)){
    const extra=t.id==='seek'?14:0;
    if(!t.enabled || p.x<t.x-extra || p.x>=t.x+t.w+extra || p.y<t.y || p.y>=t.y+t.h)continue;
    const hit={id:t.id,distance:p.distance};
    if(t.id==='seek')hit.fraction=clamp((p.x-t.x)/t.w,0,1);
    return hit;
  }
  return null;
}

const INK='#f7fbff',MINT='#7cf1d6',GOLD='#ffce7a',BLUE='#91d7ff',DIM='#b0cbd9';
const NIGHT='#051421',LINE='#466575',GREY='#8197a6';
const MONO='Consolas,"Roboto Mono",monospace',SANS='Arial,sans-serif';
const clean=x=>String(x??'').replace(/[\x00-\x1f\x7f]+/g,' ').replace(/\s+/g,' ').trim().slice(0,150);
const xrOnly=s=>clean(s).replace(/\s*W to walk\.?$/i,'').replace(/\s*Hold W to move\.?$/i,'');
const clipOf=a=>a?.items?.find(t=>t.id===a.id);
const indexOf=a=>a?.items?.findIndex(t=>t.id===a.id)??-1;
const contact=a=>finite(a.touch)&&a.touch>=0&&a.touch<=a.duration;
const hasTrack=a=>finite(a?.duration)&&a.duration>0;
const ended=a=>a.playing&&a.at>=a.duration-1.1e-6;
const state=a=>!a.playing?'READY':ended(a)?'ENDED':a.paused?'PAUSED':'REPLAY';
const time=(v,fine=true)=>{
  if(!finite(v))return '—';
  const ticks=fine?Math.round(Math.max(0,v)*10):Math.ceil(Math.max(0,v))*10;
  return Math.floor(ticks/600)+':'+String(Math.floor(ticks/10)%60).padStart(2,'0')+(fine?'.'+ticks%10:'');
};
function direction(bearing) {
  if(!finite(bearing))return '';
  const deg=Math.round(Math.min(180,Math.abs(bearing)));
  return deg<2?'Ahead':deg===180?'Behind':deg+'° '+(bearing<0?'left':'right');
}
function distance(range) {
  if(!finite(range)||range<0)return '';
  return range>=1000?(range/1000).toFixed(range>=10000?1:2)+' km':range.toFixed(range<10?1:0)+' m';
}
const targetText=o=>[distance(o?.range),direction(o?.bearing)].filter(Boolean).join('   ·   ');
const approach=a=>contact(a)?a.at<a.touch?'Touchdown in '+time(a.touch-a.at):'Touchdown +'+time(a.at-a.touch):
  time(a.at)+'  /  '+time(a.duration);
function unavailable(a) {
  return xrOnly(a.notice)||(!hasTrack(a)?'No recorded Ring flight yet.':'Move farther from the parked aircraft to start.');
}
function text(g,value,x,y,size,col=INK,width=1000,align='left',font=SANS,weight=600) {
  g.textAlign=align;g.textBaseline='middle';g.fillStyle=col;
  g.font=weight+' '+size+'px '+font;
  ink20(g,value,x,y,width);
}
function rect(g,x,y,w,h,fill,r=12,edge=null,weight=2) {
  g.beginPath();g.roundRect(x,y,w,h,r);
  if(fill){g.fillStyle=fill;g.fill();}
  if(edge){g.strokeStyle=edge;g.lineWidth=weight;g.stroke();}
}
function line(g,color,width,...pts){
  g.beginPath();g.moveTo(...pts[0]);
  for(let i=1;i<pts.length;i++)g.lineTo(...pts[i]);
  g.strokeStyle=color;g.lineWidth=width;g.stroke();
}
function circle(g,x,y,r,color,n=0){
  g.beginPath();g.arc(x,y,r,0,Math.PI*2);
  if(n){g.strokeStyle=color;g.lineWidth=n;g.stroke();}
  else{g.fillStyle=color;g.fill();}
}
function triangle(g,col,p,q,r) {
  g.beginPath();g.moveTo(...p);g.lineTo(...q);g.lineTo(...r);g.closePath();g.fillStyle=col;g.fill();
}
function panelBack(g,w,h) {
  g.lineCap=g.lineJoin='round';g.clearRect(0,0,w,h);
  const bg=g.createLinearGradient(0,0,.75*w,h);
  bg.addColorStop(0,'#163447');bg.addColorStop(.46,'#081b2a');bg.addColorStop(1,'#0a1e2b');
  rect(g,2,2,w-4,h-4,bg,32,'#6d8997',3);
  for(const x of [18,w-18])for(const y of [18,h-18])circle(g,x,y,3.5,'#839aa3');
}
function emblem(g,x,y,color) {
  // The strip's three lights, seen through a circular window.
  circle(g,x,y,33,color,4);
  line(g,color,5,[x-25,y+7],[x-8,y+7],[x,y-9],[x+8,y+7],[x+25,y+7]);
  for(const dx of [-10,0,10])circle(g,x+dx,y+18,2.1,color);
}
function arrow(g,x,y,bearing,color,r=47){
  circle(g,x,y,r,'#061926');circle(g,x,y,r,LINE,3);
  if(!finite(bearing)){circle(g,x,y,r*.23,color,4);return;}
  const a=bearing*Math.PI/180,cs=Math.cos(a),sn=Math.sin(a);
  const at=(f,s)=>[x+r*(f*sn+s*cs),y+r*(-f*cs+s*sn)];
  triangle(g,color,at(.84,0),at(-.55,-.54),at(-.26,0));
  triangle(g,color,at(.84,0),at(-.26,0),at(-.55,.54));
}
function header(g,title,subtitle,width,alert=false) {
  panelBack(g,SHEET.pixelsX,SHEET.pixelsY);
  emblem(g,78,64,MINT);
  text(g,title,137,65,43,INK,371,'left',SANS,700);
  text(g,subtitle,44,131,29,alert?GOLD:DIM,width);
}
function button(g,t,hover,name,sub='',key='',primary=false,chosen=false){
  const hot=t.enabled&&hover.has(t.id),bright=hot||primary&&t.enabled;
  const color=!t.enabled?GREY:bright?NIGHT:chosen?MINT:INK;
  const edge=!t.enabled?'#233e4c':hot?GOLD:primary||chosen?MINT:'#567589';
  const base=!t.enabled?'#102330':hot?GOLD:primary?MINT:chosen?'#153e44':'#193448';
  rect(g,t.x,t.y,t.w,t.h,base,16,edge,hot?4:2);
  const cy=t.y+t.h/2;
  let pad=0;
  if(key){
    const x=t.x+46;
    circle(g,x,cy,25,bright?NIGHT:'#0a1e2c');
    text(g,key,x,cy+1,29,bright?base:color,42,'center',MONO,700);
    pad=72;
  }
  const x=t.x+(t.w+pad)/2;
  text(g,name,x,cy-(sub?17:0),sub?33:31,color,t.w-pad-30,'center',SANS,700);
  if(sub)text(g,sub,x,cy+23,25,!t.enabled?GREY:bright?'#173344':DIM,t.w-pad-36,'center');
}

function pausePanel(g,m,targets,hot) {
  const a=m.arrival||{},t=targets;
  const lock=clean(m.lock);
  const message=lock||xrOnly(m.note)||'Point at a control and press either index trigger.';
  header(g,m.rescue?'On foot   /   E-01':'On foot',message,1330,!!lock);
  text(g,clean(m.title)||'GATEWAY',1398,64,29,MINT,570,'right',MONO);
  button(g,t.resume,hot,lock?'Standby':'Resume walk',lock?'Check controllers':m.earth?'Return to Earth':'Return to the Ring','B',true);
  if(t.pack)button(g,t.pack,hot,'Pack flight',m.eva.canArm?'Arm here · Choose a route':'Check launch area','',false,true);
  const sub=a.playing?state(a)+'  ·  '+time(a.at)+' / '+time(a.duration):
    hasTrack(a)?clean(a.title||clipOf(a)?.title)||'Open recordings':
      /checking/i.test(a.notice)?'Checking recordings…':'No saved arrivals';
  if(t.watch)button(g,t.watch,hot,m.watch===false?'Recordings':'Watch my arrival',sub,
    m.watch===false?'':'X',false,!!a.playing);
  if(t.delivery)button(g,t.delivery,hot,m.delivery.label,m.delivery.detail,'',false,!!m.delivery.next);
  if(t.home24)button(g,t.home24,hot,'HOMESTEAD','House · Pool');
  if(t.original29)button(g,t.original29,hot,w29('original'),clean(m.branch));
  if(t.finish)button(g,t.finish,hot,'End walk','Back to rescue panel');
  text(g,'WALK SETTINGS',44,358,24,MINT,350,'left',MONO);
  lineRule(g,300,1398,359);
  button(g,t.turn,hot,m.turn==='smooth'?'Smooth turn':'Snap turn  ·  30°',m.turn==='smooth'?'Switch to 30° steps':'Switch to smooth');
  const body=m.basis==='body';
  if(t.basis)button(g,t.basis,hot,body?'Body heading':'Gaze direction',body?'Look around freely':'Walk where you look');
  if(t.teleport)button(g,t.teleport,hot,m.teleport?'Teleport on':'Teleport off',
    m.teleport?'Hold left trigger to aim':'Enable left trigger','',false,m.teleport);
  button(g,t.nav,hot,m.nav?'Guide on':'Guide off',m.nav?'Hide directions':'Show directions','',false,m.nav);
  button(g,t.sound,hot,m.audio?'Sound on':'Sound off',m.audio?'Mute game audio':'Enable game audio','',false,m.audio);
  button(g,t.center,hot,'Recenter','Face forward','Y');
  button(g,t.leave,hot,'Exit VR',m.rescue?'Leave headset':'Continue on screen');
  text(g,'CONTROLLERS',44,690,24,MINT,350,'left',MONO);
  lineRule(g,286,1398,690);
  const inputs=[
    ['Left stick',body?'Move with body heading':'Move where you look'],['Left grip','Run'],['Left stick click','Jump'],
    ['Left trigger',m.teleport?'Aim, release to move':'Teleport off'],
    ['Right stick',m.turn==='smooth'?'Turn smoothly':'Turn in 30° steps'],
    m.earth?['Y','Recenter']:['A / right trigger',m.rescue?'Use lift':'Use lift or ladder'],
    m.watch===false?['B','Pause or resume walk']:['Right stick click','Pause or resume aircraft'],
    m.teleport?['A or either grip','Cancel teleport']:['Either trigger','Select a menu option'],
  ];
  for(const [i,[key,what]] of inputs.entries()){
    const x=i<4?47:733,y=737+i%4*57;
    text(g,key,x,y,28,BLUE,244);
    text(g,what,x+265,y,28,INK,400);
  }
  line(g,LINE,2,[702,718],[702,922]);
}
function lineRule(g,x,x2,y){line(g,LINE,2,[x,y],[x2,y]);}

// EVA instrumentation uses the same sheet, lettering and ray coordinates
// as the walk. All figures come from the last accepted pack state.
const amount=(v,n=0,suffix='')=>finite(v)?v.toFixed(n)+suffix:'—';
const percent=v=>amount(v*100,0,'%');
const velocity=v=>finite(v)?(v>.05?'+':'')+amount(Math.abs(v)<.05?0:v,1):'—';
const ambient=e=>e.pressure===0?'Vacuum':amount(e.pressure/1000,1,' kPa');
const packNotice=(m,note)=>m.grab?note.replace('Left trigger lifts','Hold the left grip and raise your hand'):note;
const along=e=>[distance(e.distance),finite(e.eta)&&e.eta>=0?'ETA '+time(e.eta,false):''].filter(Boolean).join('   ·   ');
function packAlarm(e){
  return e.failed?'FAILED':e.guard?'GUARD':e.air<=0?'NO AIR':e.air<60?'LOW AIR':
    e.fuel<=0?'NO FUEL':e.charge<=0?'NO POWER':e.heat>=.9?'HOT':e.fuel<1?'LOW FUEL':
    e.charge<.1?'BATTERY':'';
}
function packPanel(g,m,t,hot){
  const e=m.eva,alarm=packAlarm(e);
  const prompt=e.failed?'Select Retry to recover.':!e.active?e.canArm?
    m.grab?'Arm and release the controls. Hold the left grip and raise your hand to lift off.':
      'Choose a route or fly freely. Arm, release both triggers, then squeeze the left trigger to rise.':
    'Walk clear of the ladder and stop on dry, open ground.':
    e.snag?'Snag · Hold X to pay out, or press A to cut the line.':
    e.line>0?'A releases the line. X pays out. Release the trigger, then squeeze again to reel in.':
    e.canStow?'Boots down. Choose Stow to walk, or resume to fly again.':
    'Hold the left stick click to brake. Land and settle before stowing.';
  const plan=e.estimate,hasPlan=finite(plan?.arrivalKg)&&finite(plan?.reserveKg);
  const low=hasPlan&&plan.arrivalKg<plan.reserveKg;
  const prediction=hasPlan?(low?'Below reserve  ·  Arrival fuel  ':'Planned arrival fuel  ')+amount(plan.arrivalKg,2,' kg')+
    '      ·      Landing reserve  '+amount(plan.reserveKg,2,' kg'):'';
  const planNote=e.active?xrOnly(e.planNote):'';
  const note=m.lock||xrOnly(m.note)||planNote||prediction||xrOnly(e.note)||prompt;
  const advice=planNote===note||prediction===note;
  const warn=m.lock||alarm||!e.active&&!e.canArm||advice&&(e.planBlocked||low);
  const status=e.failed?'Recovery':e.active?e.grounded?'On ground':'Paused':e.canArm?'Ready':'Stowed';
  header(g,'EVA pack    /    '+status,'',754);
  text(g,packNotice(m,note),44,141,28,warn?GOLD:advice?MINT:DIM,1352);
  button(g,t.center,hot,'Recenter','','Y');
  button(g,t.resume,hot,e.active?'Resume flight':'Resume walk','','B',e.active);
  const values=[
    ['PROPELLANT',amount(e.fuel,2,' kg'),e.fuel<1],['SUIT AIR',time(e.air,false),e.air<60],
    ['CHARGE',percent(e.charge),e.charge<.1],['PACK HEAT',percent(e.heat),e.heat>=.9],
    ['OUTSIDE',ambient(e),false]
  ];
  rect(g,42,174,1356,106,'#071a28',17,LINE);
  values.forEach(([name,value,low],i)=>{
    const x=42+1356*(i+.5)/5;
    if(i)line(g,LINE,2,[x-135.6,192],[x-135.6,262]);
    text(g,name,x,204,24,low?GOLD:BLUE,242,'center',MONO);
    text(g,value,x,248,39,low?GOLD:INK,242,'center',MONO,700);
  });
  button(g,t.prev,hot,'‹  Prev');button(g,t.next,hot,'Next  ›');
  rect(g,228,300,984,107,'#0b2434',16,LINE);
  arrow(g,292,353,e.active?e.bearing:null,BLUE,40);
  text(g,clean(e.route)||'Free flight',355,335,34,INK,522);
  text(g,along(e)||'Select a landing site',355,379,27,BLUE,562);
  text(g,e.assist?'AUTO BURNS':e.guided?'DIRECTOR':'MANUAL',1182,335,26,e.assist?GOLD:MINT,267,'right',MONO);
  text(g,e.active?direction(e.bearing):'Select route',1182,379,27,DIM,268,'right');
  button(g,t.law,hot,clean(e.law),'Change flight law');
  button(g,t.guard,hot,e.protect?'Guard on':'Guard off',e.guard?'Intervening':'Last-second braking','',false,e.protect);
  button(g,t.target,hot,e.guided?'Director on':'Director off',e.active?'Guidance only':'Arm first','',false,e.guided);
  button(g,t.assist,hot,e.assist?'Stop auto flight':'Fly route',
    !e.active?'Arm first':e.assist?'Return to manual':'Automatic burns','',e.active&&!e.assist,e.assist);
  if(t.arm)button(g,t.arm,hot,'Arm pack',e.canArm?'Release controls to confirm':'Find clear, dry ground','',true);
  if(t.stow)button(g,t.stow,hot,'Stow and walk',e.canStow?'Boots settled':e.line>0?'Release the line':'Land and settle','',false,e.canStow);
  if(t.retry)button(g,t.retry,hot,'Retry','Recover pilot','',true);
  if(t.release)button(g,t.release,hot,'Release line',e.line>0?distance(e.line)+'  ·  '+amount(e.tension,0,' N'):'No tether','A');
  if(t.back)button(g,t.back,hot,'Walk options','Back to menu');
  button(g,t.sound,hot,m.audio?'Sound on':'Sound off');
  button(g,t.leave,hot,'Exit VR');
  button(g,t.grab,hot,m.grab?'Move  ·  Grab Anywhere':'Move  ·  Left stick',
    m.grab?'Switch to left stick':'Switch to Grab Anywhere','',false,m.grab);
  button(g,t.roll,hot,m.stickRoll?'Roll  ·  Grip + stick':'Roll  ·  Wrist twist',
    m.stickRoll?'Switch to wrist twist':'Switch to grip + stick','',false,m.stickRoll);
  const help=[
    m.grab?['Left grip','Hold and move in 3D']:['Left trigger / grip','Rise / descend'],
    ['Left stick click','Hold to brake'],['X  /  A','Pay out / release line'],
    ['Right stick','Yaw / pitch'],['Right grip',m.stickRoll?'Stick sideways to roll':'Hold and twist to roll'],
    ['Right trigger','Fire · Squeeze again to reel']
  ];
  for(const [i,[key,label]] of help.entries()){
    const x=i<3?47:732,y=811+i%3*50;
    text(g,key,x,y,27,BLUE,236);
    text(g,label,x+248,y,28,INK,410);
  }
  line(g,LINE,2,[713,797],[713,928]);
}
function packStrip(g,m){
  const e=m.eva,alarm=packAlarm(e),onCourse=e.assist||e.guided;
  const tether=e.line>0,accent=alarm?GOLD:MINT;
  g.clearRect(0,0,1240,176);g.lineCap=g.lineJoin='round';
  rect(g,5,6,1230,163,'rgba(5,20,33,.95)',23,alarm?GOLD:LINE,alarm?4:2);
  for(const x of [338,875])line(g,LINE,2,[x,25],[x,151]);
  text(g,alarm||[e.law,e.protect?'Guard on':'Guard off'].join(' · '),27,39,26,accent,290);
  text(g,amount(e.speed,1,' m/s'),27,87,38,INK,288,'left',MONO);
  text(g,'V/S '+velocity(e.vertical)+'   '+distance(e.height),27,136,25,BLUE,291,'left',MONO);
  arrow(g,398,86,e.bearing,onCourse?BLUE:GOLD,41);
  text(g,clean(e.route)||'Free flight',459,39,29,INK,395);
  const ground=m.grab?m.grabbing?'Raise hand to rise':'L grip · Raise hand':'Left trigger · Rise';
  const manual=m.grab?m.grabbing?'Move left hand':'L grip · Move hand':'Hold L click · Brake';
  const cue=m.lock||(e.failed?'B · Retry':e.guard?'Guard intervening':
    onCourse?clean(e.cue):e.grounded?ground:packNotice(m,xrOnly(e.note))||manual);
  text(g,cue||'Fly by hand',459,87,31,alarm||m.lock?GOLD:BLUE,395);
  text(g,e.grounded&&!onCourse?'B · Choose route or stow':along(e)||'B · Pack controls',459,136,25,DIM,395);
  const label=m.rollWait?'CENTER STICK':m.rolling?'ROLL':tether?e.snag?'SNAG · PAY OUT':'TETHER':e.assist?'AUTO BURNS':'RIGHT TRIGGER';
  const value=m.rollWait?'Center right stick':m.rolling?m.stickRoll?'R stick · Left / right':'Twist right wrist':
    tether?distance(e.line)+' · '+amount(e.tension,0,' N'):
    e.assist?m.grab?'Brake to take over':'Stick to take over':clean(e.aim)||'Aim at a socket';
  const action=m.rolling?'Release grip to aim':tether?'X · Out     A · Release':e.assist?'B · Stop auto flight':
    e.grounded?'Aim and fire tether':'B · Pack controls';
  text(g,label,898,39,24,e.assist||tether?GOLD:MINT,317,'left',MONO);
  text(g,value,898,87,30,INK,315);
  text(g,action,898,136,25,DIM,317);
}
function packFace(g,m,watch){
  const e=m.eva;
  const color=watchHeader13(g,{time:watch.time,mode:e.assist?'AUTO':'EVA',alarm:packAlarm(e)});
  const supplies=[['FUEL kg',amount(e.fuel,1),e.fuel<1],['AIR',time(e.air,false),e.air<60],
    ['BATT',percent(e.charge),e.charge<.1]];
  supplies.forEach(([label,value,low],i)=>{
    const x=98+158*i;
    text(g,label,x,121,29,BLUE,149,'center',MONO);
    text(g,value,x,171,46,low?GOLD:INK,149,'center',MONO,700);
  });
  lineRule(g,27,485,209);
  text(g,e.line>0?'LINE  '+distance(e.line):ambient(e),32,243,32,INK,232,'left',MONO);
  text(g,e.line>0?amount(e.tension,0,' N'):amount(e.thrust,0,' N'),480,243,32,INK,208,'right',MONO);
  const hint=e.failed?'B · Retry':e.line>0?'X out  ·  A release':m.rollWait?'Center right stick':
    m.rolling?m.stickRoll?'R stick · Roll':'Twist to roll':m.grabbing?'Release to reset':
    e.canStow?'B · Route or stow':'B · Pack controls';
  text(g,hint,256,285,33,color,448,'center');
}

function watchPanel(g,m,t,hot,seekAt){
  const a=m.arrival||{},has=hasTrack(a),current=clipOf(a),i=indexOf(a);
  const valid=has&&a.valid;
  const message=clean(m.lock)||xrOnly(a.notice)||xrOnly(m.note)||(!valid?unavailable(a):'Select a starting point, then keep walking.');
  header(g,'Watch my arrival',message,808,!valid||!!m.lock);
  button(g,t.pause,hot,'Options');
  button(g,t.resume,hot,'Back to walk','','B',true);
  button(g,t.prev,hot,'‹  Prev');button(g,t.next,hot,'Next  ›');
  rect(g,228,183,984,111,'#061725',15,LINE);
  const title=has?clean(a.title||current?.title)||'Recorded flight':'No recorded arrival';
  const number=i>=0?(i+1)+' of '+a.items.length:'';
  const label=[number,current?.cause,has?time(a.duration)+' recorded':'',current?.legacy?'Legacy clip':''].filter(Boolean).join('   ·   ');
  text(g,title,260,218,35,has?INK:GOLD,919);
  text(g,label||'Your recorded flights will appear here.',260,264,26,DIM,915);
  text(g,'START PLAYBACK',44,343,24,MINT,280,'left',MONO);
  const status=has?(contact(a)?'Start this far before touchdown':'No touchdown in this recording'):'Waiting for a recording';
  text(g,status,1396,342,26,DIM,665,'right');
  lineRule(g,320,846,343);
  button(g,t.full,hot,'Full clip','From start','',false,a.mode==='full');
  for(const n of seconds){
    const cur=t['lead-'+n];
    button(g,cur,hot,n<60?n+' s':n/60+' min','','',false,a.mode==='arrival'&&a.lead===n);
  }
  button(g,t.pass,hot,'Closest pass','From where you stand','',false,a.mode==='pass');
  const at=has?clamp(a.at||0,0,a.duration):0,p=has?at/a.duration:0;
  const seek=t.seek,y=seek.y+seek.h/2,marker=seek.x+p*seek.w;
  const aiming=finite(seekAt)&&seek.enabled;
  if(aiming)rect(g,seek.x-18,seek.y+10,seek.w+36,seek.h-20,'#233e47');
  line(g,LINE,13,[seek.x,y],[seek.x+seek.w,y]);
  for(let i=1;i<20;i++){
    const x=seek.x+i*seek.w/20;
    line(g,i%5?LINE:DIM,3,[x,y+13],[x,y+(i%5?18:25)]);
  }
  if(p>0)line(g,seek.enabled?MINT:DIM,11,[seek.x,y],[marker,y]);
  if(has&&contact(a)){
    const x=seek.x+seek.w*a.touch/a.duration;
    triangle(g,GOLD,[x-12,y-32],[x+12,y-32],[x,y-13]);
  }
  if(has){
    circle(g,marker,y,17,NIGHT);circle(g,marker,y,13,INK);
    if(aiming)circle(g,seek.x+seekAt*seek.w,y,12,GOLD);
  }
  text(g,has?time(aiming?seekAt*a.duration:at):'—',42,y,33,aiming?GOLD:INK,136,'left',MONO);
  text(g,has?time(a.duration):'—',1396,y,33,DIM,136,'right',MONO);
  text(g,!has?'NO HISTORY':!t.play.enabled?'STANDBY':state(a),45,664,27,valid?MINT:DIM,205,'left',MONO);
  text(g,has?approach(a):'Playback unavailable',283,664,29,GOLD,535);
  text(g,a.playing?targetText(a):'',1396,664,29,BLUE,550,'right');
  const verb=!a.playing?'Play aircraft':ended(a)?'Replay aircraft':a.paused?'Resume aircraft':'Pause aircraft';
  button(g,t.play,hot,verb,'','',!!t.play.enabled);
  button(g,t.again,hot,'Again');button(g,t.stop,hot,'Stop');
  lineRule(g,43,1396,861);
  text(g,'A, B or X    Back to walk',45,908,28,INK,535);
  text(g,'Right stick click    Pause or resume while walking',1396,908,26,DIM,810,'right');
}

// A heading-relative bearing on a fixed local instrument. The instrument
// never follows or turns the viewer's head, and never changes their aim.
function guideStrip(g,m,wristHot){
  const a=m.arrival||{},guide=m.nav!==false&&m.guide;
  const use=clean(m.action??guide?.action);
  const note=xrOnly(m.note);
  g.clearRect(0,0,1240,176);g.lineCap=g.lineJoin='round';
  if(m.hop){
    const h=m.hop,accent=h.ready?MINT:h.valid?GOLD:'#ff957e';
    rect(g,145,34,950,108,'rgba(5,20,33,.96)',22,accent,3);
    rect(g,162,49,188,78,accent,14);
    text(g,distance(h.range),256,89,36,NIGHT,166,'center',MONO,700);
    text(g,h.label,549,89,39,accent,352,'center',SANS,700);
    line(g,LINE,2,[747,53],[747,122]);
    text(g,'A  /  GRIP',910,69,26,INK,268,'center',MONO);
    text(g,'Cancel teleport',910,106,29,DIM,281,'center');
    return;
  }
  const road=m.route26;
  if(road&&(road.platform||road.ride)){
    const w=words26();
    rect(g,14,10,1212,155,'rgba(7,26,40,.96)',23,LINE);
    if(road.platform){
      text(g,road.exit,43,57,31,MINT,330);
      text(g,w.line,43,115,28,INK,330);
      for(let i=0;i<2;i++){
        const x=589+i*415;
        rect(g,x-196,21,393,133,i?'#163149':'#13504e',15);
        text(g,i?w.trigger:'A',x,56,30,i?BLUE:MINT,343,'center',SANS,700);
        text(g,w[road.choices[i]],x,114,38,INK,365,'center');
      }
    }else{
      text(g,road.line,45,61,36,MINT,1122);
      text(g,'X  ·  '+w.speed+'     /     '+road.hint,45,119,29,INK,863);
      text(g,road.speed+' m/s',1188,119,29,GOLD,264,'right',MONO);
    }
    return
  }
  const showNav=m.nav!==false,showMiddle=showNav||!!use||!!note;
  const playing=!!a.playing;
  if(showNav){
    rect(g,5,6,445,163,'rgba(7,26,40,.93)',23,LINE);
    arrow(g,73,88,guide?.bearing,guide?GOLD:BLUE,49);
    text(g,clean(guide?.label||m.title)||'Ring promenade',143,58,30,INK,285);
    text(g,targetText(guide)||'On foot',143,113,27,guide?GOLD:DIM,284);
  }
  if(showMiddle){
    rect(g,462,6,339,163,use?'#15374a':'rgba(7,26,40,.91)',23,use?BLUE:LINE);
    const pack=m.eva?.available;
    text(g,wristHot?'RIGHT TRIGGER':use?'A  /  R TRIGGER':pack?'B   MENU':'B   MENU     Y   CENTER',632,40,22,wristHot?GOLD:use?BLUE:DIM,302,'center',MONO);
    text(g,wristHot?'Open watch':use||(pack?'Pack flight':m.turn==='smooth'?'Smooth turn':'Snap turn  ·  30°'),632,86,30,INK,307,'center');
    const help=m.teleport?'L trigger · Teleport':m.basis==='body'?'Body heading':'Left grip to run';
    text(g,wristHot&&use?'A   '+use:use&&pack?'B   ·   Pack flight':note||(use?'B   Menu':help),632,132,24,pack&&use?MINT:DIM,308,'center');
  }
  if(playing||showNav){
    rect(g,813,6,422,163,'rgba(7,26,40,.93)',23,playing?MINT:LINE);
    if(road?.inspect){
      text(g,road.readout||words26().status,835,45,27,MINT,365);
      road.inspect.split('  ·  ').forEach((s,i)=>text(g,s,835,89+i*42,25,INK,364));
      return
    }
    if(playing){
      text(g,state(a),835,39,24,MINT,144,'left',MONO);
      text(g,contact(a)&&a.at<a.touch?'T−'+time(a.touch-a.at,false):time(a.at),1213,39,29,INK,205,'right',MONO);
      text(g,targetText(a)||xrOnly(a.notice)||'Recorded flight',835,84,30,INK,376);
      const progress=hasTrack(a)?clamp(a.at/a.duration,0,1):0;
      line(g,LINE,6,[837,115],[1210,115]);
      if(progress>0)line(g,MINT,6,[837,115],[837+373*progress,115]);
      text(g,'X   Watch    ·    R click   '+(a.paused?'Resume':'Pause'),835,144,22,DIM,378);
    }else if(m.rescue){
      text(g,'E-01    /    LANDED',835,44,27,MINT,378,'left',MONO);
      text(g,'B   ·   End walk in options',835,92,26,INK,373);
      text(g,m.watch!==false&&hasTrack(a)?'X   Watch my arrival':'Return to the rescue panel',835,132,23,DIM,378);
    }else{
      text(g,hasTrack(a)?'X   WATCH MY ARRIVAL':'X   RECORDINGS',835,44,27,MINT,378);
      text(g,a.valid?'Point at your left wrist':unavailable(a),835,92,24,a.valid?INK:GOLD,373);
      text(g,a.valid?'Use the right trigger or X':'B   Walk options',835,132,23,DIM,378);
    }
  }
}

function watchFace(g,m,hot,watch) {
  const a=m.arrival||{},active=!!a.playing;
  g.lineCap=g.lineJoin='round';
  if(m.route26?.ride){
    const r=m.route26,w=words26();
    watchHeader13(g,{...watch,mode:w.line},false);
    text(g,r.destination,256,139,46,MINT,458,'center',SANS,700);
    text(g,r.speed+' m/s    '+r.height+' m',256,206,40,INK,455,'center',MONO);
    text(g,'X    '+w.speed+'    '+r.rate+'×',256,276,29,GOLD,451,'center');
    return
  }
  const color=watchHeader13(g,m.eva?.available&&!m.hop?{...watch,mode:'B  PACK'}:watch,hot);
  // Looking to the side can put the fixed strip out of sight. The left
  // watch still shows the decision and the cancel gesture at the pointer.
  if(m.hop){
    const h=m.hop,accent=h.ready?MINT:h.valid?GOLD:'#ff957e';
    text(g,'TELEPORT',35,133,36,accent,229,'left',MONO);
    text(g,distance(h.range),473,133,38,INK,191,'right',MONO);
    text(g,h.label,256,203,51,accent,450,'center',SANS,700);
    text(g,'A or grip to cancel',256,270,34,DIM,455,'center');
    return;
  }
  circle(g,55,133,24,color);
  if(m.watch===false||m.rescue&&!hasTrack(a)){
    text(g,'B',55,135,31,NIGHT,40,'center',MONO,700);
    text(g,'OPTIONS',100,134,37,color,225,'left',SANS,700);
    if(watch.pressure!=null)text(g,Math.round(watch.pressure/1000)+' kPa',476,134,30,INK,172,'right',MONO);
    text(g,m.guide?.label||'E-01',256,204,55,INK,444,'center',SANS,700);
    text(g,targetText(m.guide)||'Landed',256,274,33,DIM,449,'center');
    return;
  }
  text(g,'X',55,135,31,NIGHT,40,'center',MONO,700);
  text(g,active?state(a):hasTrack(a)?'ARRIVAL':'HISTORY',100,134,37,color,252,'left',SANS,700);
  if(watch.pressure!=null)text(g,Math.round(watch.pressure/1000)+' kPa',476,134,30,INK,172,'right',MONO);
  if(active){
    const countdown=contact(a)&&a.at<a.touch;
    const clock=countdown?'T−'+time(a.touch-a.at,false):time(a.at,false);
    text(g,clock,256,198,68,INK,452,'center',MONO,700);
    line(g,LINE,9,[38,245],[474,245]);
    const f=hasTrack(a)?clamp(a.at/a.duration,0,1):0;
    if(f>0)line(g,color,9,[38,245],[38+436*f,245]);
    text(g,hot?'Open controls':targetText(a)||'Open controls',256,279,33,DIM,446,'center');
  }else if(watch.traffic && !hot && !m.rescue && !watch.alarm){
    text(g,watch.traffic.name,256,202,44,INK,444,'center',SANS,700);
    text(g,watch.traffic.status,256,268,35,MINT,439,'center',MONO);
  }else{
    text(g,hot?'OPEN':hasTrack(a)?'WATCH':/checking/i.test(a.notice)?'LOADING':'NO CLIPS',256,205,67,INK,445,'center',SANS,700);
    text(g,hot?'Press trigger':hasTrack(a)?time(a.duration)+' recorded':'X for history',256,273,36,DIM,443,'center',MONO);
  }
}
function surface(scene,s,overlay){
  const c=document.createElement('canvas');
  c.width=s.pixelsX;c.height=s.pixelsY;
  const map=new THREE.CanvasTexture(c);
  map.colorSpace=THREE.SRGBColorSpace;
  const material=new THREE.MeshBasicMaterial({map,transparent:true,depthTest:!overlay,depthWrite:false,toneMapped:false});
  const mesh=new THREE.Mesh(new THREE.PlaneGeometry(s.width,s.height),material);
  mesh.position.set(s.x,s.y,s.z);mesh.renderOrder=3;mesh.visible=false;scene.add(mesh);
  return {mesh,map,g:c.getContext('2d')};
}

export class XRWalkPanel11 {
  constructor(){
    this.scene=new THREE.Scene();
    this.hands=new WalkHands11(this.scene);
    this.panel=surface(this.scene,SHEET,true);
    this.strip=surface(this.scene,STRIP,false);
    this.mode=null;
    this.last=-Infinity;
  }
  draw(xr,model,now){
    const walking=model.mode==='walk',a=model.arrival||{},w=this.hands;
    const e=model.eva,flying=!!e?.active,pack=model.mode==='pause'&&model.pack&&!!e;
    const hits={left:walkHit11(xr.left,model,xr),right:walkHit11(xr.right,model,xr)};
    const hot=new Set([hits.left?.id,hits.right?.id]);
    if(!walking){
      const p=walkPanel11(model);
      this.panel.mesh.position.set(p.x,p.y,p.z);
      this.panel.mesh.rotation.y=-(p.yaw||0);
      // The dot should still locate the pointer over a gap or a disabled
      // control. This neutral position never enters the command path.
      for(const key of ['left','right']){
        const ray=xr[key]?.ray;
        if(!hits[key]&&ray?.pos&&ray.quat)hits[key]=sheetHit(ray,model);
      }
    }
    // A short local sight never participates in UI hit testing. The host
    // owns the real depth-tested hook and line in the station scene.
    if(walking&&flying&&!model.rolling&&!model.waiting&&!e.line&&!e.assist&&!e.aim&&xr.right?.ray)
      hits.right={distance:.57};
    this.hands.draw(xr,model.mode,hits);
    this.panel.mesh.visible=!walking;
    this.strip.mesh.visible=walking&&!!(flying||model.nav!==false||model.action||model.note||a.playing||model.hop);
    // Move the status clear of the floor mark when aiming straight ahead.
    this.strip.mesh.position.y=model.hop?-.13:flying?-.485:STRIP.y;
    const wristHot=walking&&hot.has('watch');
    const watch=watchRead13(xr.ctx,{walk:xr.foot?.v?.core?.o||xr.ctx?.walk?.v?.core?.o||{}});
    if(!flying&&!model.rescue&&!a.playing&&xr.ctx?.traffic15?.enabled){
      const list=xr.ctx.traffic15.ships||[];
      const ship=list.find(s=>s.phase==='go-around')||list.find(s=>s.eta!=null)||list.find(s=>s.phase==='climb')||list[0];
      const visitor=xr.ctx.traffic15.freight?.actors.find(q=>q.visible&&['inbound','braking','final','go-around','transfer','climb','ignition','coast'].includes(q.phase));
      if(visitor)watch.traffic={name:visitor.callsign+' · '+visitor.stand,
        status:visitor.phase==='transfer'?'TRANSFER · '+(visitor.delivered/1000).toFixed(1)+' t':visitor.phase.toUpperCase()+'  '+Math.round(visitor.clearance)+' m'};
      else if(model.delivery?.when!=null&&(ship?.eta==null||ship.eta>model.delivery.when))watch.traffic={
        name:model.delivery.name+' · '+model.delivery.stand,status:'DUE '+time(model.delivery.when,false)};
      else if(ship)watch.traffic={name:ship.callsign+' · P'+ship.pad,
        status:ship.eta!=null?'IN '+time(Math.ceil(ship.eta),false):ship.phase.toUpperCase()};
    }
    const rescueDial=model.watch===false||model.rescue&&!hasTrack(a);
    if(this.revision!==revision()){
      this.revision=revision();
      this.wristKey=this.key=null;
    }
    const wristKey=flying?['eva',packAlarm(e),e.assist,e.line>0,e.canStow,watch.time,
      model.rolling,model.stickRoll,model.rollWait,model.grabbing].join('|'):
      [model.route26?.speed,model.route26?.rate,model.route26?.height,wristHot,model.watch,model.eva?.available,rescueDial&&model.guide?.label,model.hop?.label,/checking/i.test(a.notice),
      state(a),a.id,a.duration,a.touch,watch.time,watch.alarm,watch.traffic?.name,watch.traffic?.status,
      watch.pressure==null?null:Math.round(watch.pressure/1000)].join('|');
    const faceReading=flying?[amount(e.fuel,1),time(e.air,false),percent(e.charge),ambient(e),amount(e.thrust),
      distance(e.line),amount(e.tension)].join('|'):model.hop?distance(model.hop.range):rescueDial?targetText(model.guide):
      [contact(a)&&a.at<a.touch?time(a.touch-a.at,false):time(a.at,false),targetText(a)].join('|');
    if(w.left.group.visible && (this.wristKey!==wristKey ||
      ((flying||a.playing||rescueDial||model.hop)&&this.faceReading!==faceReading&&now-this.faceAt>=85))){
      if(flying)packFace(w.g,model,watch);
      else watchFace(w.g,model,wristHot,watch);
      w.map.needsUpdate=true;
      this.wristKey=wristKey;this.faceReading=faceReading;this.faceAt=now;
    }
    // Paint once per change, shared by both eyes. Changes of mode, tracking,
    // action availability and pointers never wait for the next scale update.
    if(!walking&&xr.languagePage){
      const key='language|'+xr.languagePage+'|'+[...hot].join('|');
      if(this.key!==key){
        drawLanguage20(this.panel.g,[...hot],SHEET.pixelsY,xr.languagePage);
        this.panel.map.needsUpdate=true;
        this.key=key;
      }
      return;
    }
    const seekAt=hits.right?.fraction??hits.left?.fraction;
    const key=JSON.stringify([model.mode,model.title,model.note,model.lock,model.turn,model.nav,
      pack,flying,model.rolling,model.waiting,model.pending,e?.available,e?.canArm,e?.canStow,e?.canTarget,
      model.delivery?.detail,model.grab,model.stickRoll,model.grabbing,model.rollWait,pack&&e.planNote,pack&&e.planBlocked,e?.snag,
      e?.law,e?.assist,e?.guided,e?.protect,e?.guard,e?.route,e?.failed,e?.grounded,e?.line>0,
      flying&&packAlarm(e),pack&&e.estimate?.arrivalKg,pack&&e.estimate?.reserveKg,(pack||flying)&&e.note,
      model.basis,model.teleport,model.rescue,model.earth,model.watch,model.archive,model.branch,model.hop?.label,
      model.route26?.choices,model.route26?.inspect,model.route26?.speed,model.route26?.exit,
      model.guide?.label,model.action,model.visit24,model.audio,...hot,a.id,a.items?.length,a.title,a.notice,a.valid,
      a.playing,a.paused,a.duration,a.touch,a.lead,a.mode]);
    const reading=flying||pack?[along(e),direction(e.bearing),amount(e.speed,1),velocity(e.vertical),distance(e.height),
      distance(e.line),amount(e.tension),e.aim,e.cue,pack&&faceReading,pack&&percent(e.heat)].join('|'):
      [Math.round(a.at*10),Math.round(a.range),Math.round(a.bearing),
      Math.round(model.guide?.range*10),Math.round(model.guide?.bearing),Math.round(model.hop?.range*10),
      Math.round(seekAt*500)].join('|');
    if(key===this.key&&(this.reading===reading||now-this.last<(finite(seekAt)?35:95)))return;
    this.mode=model.mode;this.key=key;this.reading=reading;this.last=now;
    if(walking){
      if(this.strip.mesh.visible){
        if(flying)packStrip(this.strip.g,model);
        else guideStrip(this.strip.g,model,wristHot);
        this.strip.map.needsUpdate=true;
      }
      return;
    }
    const t=Object.fromEntries(walkTargets11(model).map(item=>[item.id,item]));
    if(pack)packPanel(this.panel.g,model,t,hot);
    else if(model.mode==='watch')watchPanel(this.panel.g,model,t,hot,seekAt);
    else pausePanel(this.panel.g,model,t,hot);
    drawEntry20(this.panel.g,'walk',hot.has('language-open'));
    this.panel.map.needsUpdate=true;
  }
  dispose(){
    const unique=new Set();
    this.scene.traverse(o=>{
      if(o.geometry)unique.add(o.geometry);
      if(o.material)unique.add(o.material);
      if(o.material?.map)unique.add(o.material.map);
    });
    for(const obj of unique)obj.dispose();
    this.scene.clear();
  }
}
