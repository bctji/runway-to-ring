import {ink20} from './xr-text20.js';
import {revision} from './i18n/index.js';
// The same left gauntlet on the flight deck and on the promenade. The dial
// shares its physical plane with watchHit11, and its time with oc_out. MIT.
import * as THREE from 'three';
import {AUTO} from './core.js';
import {WALK} from './walk-core.js';
import {PROP_LOW,PROP_LAST} from './sound-alerts.js';
import {Shell13,seal,heel,graphite,nickel,alloy,amber,mint} from './xr-body13-mesh.js';

export const WRIST13=new THREE.Vector3(.007,.064,.082);
export const FACE13=new THREE.Quaternion().setFromEuler(new THREE.Euler(-.70,.79,0,'YXZ'));
export const WIDTH13=.112,HEIGHT13=.070;
const finite=Number.isFinite;
const valid=x=>finite(x)&&x>=0?x:null;
const pad=x=>String(x).padStart(2,'0');
const dash='—';
const distance=x=>x==null?dash:x<1000?Math.round(x)+' m':(x/1000).toFixed(x<10000?1:0)+' km';
const clock=x=>x==null?dash:[pad(Math.floor(x/3600)),pad(Math.floor(x/60)%60),pad(Math.floor(x)%60)].join(':');
const remaining=x=>x==null?dash:pad(Math.floor(Math.ceil(x)/60))+':'+pad(Math.ceil(x)%60);
const elapsed=x=>x==null?dash:remaining(Math.floor(x));
const labels=['PILOT','CREW','APPROACH','RETURN','DOCK','DECK','LIFTOFF','AUTOLAND','SHOW'];
const phases=['SEATED','RELEASE','COAST','DROGUE','CANOPY','LANDED','FAILED'];

const thin=kpa=>kpa!=null&&kpa*1000<WALK.breathPa;
function warning(ctx,s,o,cabin){
  if(s.crashed||ctx.cityGuard?.hit)return 'IMPACT';
  if(ctx.cityGuard?.active||ctx.core?.guard?.flying)return 'GUARD';
  if(o){
    if(o.fault&8192)return 'POWER FAULT';
    if(o.control===0)return 'NO CONTROL';
    if(o.fault&64||o.sensors&&!o.sensors.some(Boolean))return 'NO DATA';
    if(thin(cabin))return 'LOW CABIN';
    if(o.legs?.some(g=>g.valid&&g.state>=3)||o.fault&7168)return 'GEAR FAULT';
    if(o.maxSkinK>900)return 'HIGH HEAT';
    if(o.fault&128)return 'COOLING';
    if(o.fault&12)return 'BUS FAULT';
    if(o.authority<.99)return 'DRIVE LIMIT';
    if(o.inhibit)return 'GEAR INHIBIT';
    if(o.legs?.some(g=>g.valid&&g.state===2))return 'GEAR STALL';
    if(o.fault&3)return 'SOURCE TRIP';
    if(o.online?.some(x=>!x))return 'SOURCE OFF';
  }
  if(valid(s.prop)!=null&&s.prop<PROP_LOW)return s.prop<PROP_LAST?'FUEL CRIT':'LOW FUEL';
  return '';
}

// No predicted time from closing speed. Only the active approach has a
// planned time to touchdown. The Ring distance is measured to its center.
// Only an equipped, valid telemetry channel supplies cabin pressure.
export function watchRead13(ctx={},options={}){
  const core=ctx.core||{},s=core.s||ctx.s||{},o=core.systems??s.equipment12;
  const walk=options.walk,rescue=ctx.xr?.escape;
  const elapsed=walk&&rescue?.terminal?(valid(rescue.walkTime14)||0)+(valid(walk.t)||0):0;
  const at=valid(s.t),time=clock(at==null?null:at+elapsed);
  if(walk){
    const pressure=valid(walk.pressure);
    return {time,mode:'ON FOOT',alarm:pressure!=null&&pressure<WALK.breathPa?'THIN AIR':'',pressure};
  }
  if(options.ejected){
    // After release only the cell's own instruments follow the pilot.
    // The abandoned aircraft may be lost while the pilot is still flying.
    const c=options.cell??ctx.xr?.escape?.current;
    const mode=phases[c?.phase]||'E-01';
    const alarm=c?.phase===6?'CELL LOST':!c?'NO DATA':'';
    return {time,mode,alarm,cell:true,reserve:valid(c?.reserve),age:valid(c?.age),
      height:valid(c?.height),vertical:finite(c?.vertical)?c.vertical:null,
      range:valid(c?.range),destination:'HULL'};
  }
  const down=!!core.deck?.onDeck;
  const mode=down?'PARKED':ctx.direct07?.demo?'DEMO':labels[s.auto]||'FLIGHT';
  const cabin=core.systems&&core.cabin13?.valid?valid(core.cabin13.kpa):null;
  const alarm=warning(ctx,s,o,cabin);
  const failed=!!s.crashed||!!ctx.cityGuard?.hit||!!(o?.fault&(8192|64))||o?.control===0;
  const drive=!failed&&o?.sensors?.[0]!==false,nav=!failed&&o?.sensors?.[1]!==false;
  const al=core.autoland;
  const approach=nav&&!down&&s.auto===AUTO.autoland&&al?.phase>=1&&al.phase<=7;
  const pad=down?core.deck?.pad:approach&&al.phase>=3?al.pad:null;
  const onPad=Number.isInteger(pad)&&pad>=0&&pad<=2&&nav;
  const eta=approach&&al.time>0?valid(al.time):null;
  const range=onPad?(down?valid(core.deck.tdOff):finite(al.toGo)?Math.abs(al.toGo):null):nav?valid(s.ringRange):null;
  const battery=drive&&o?.battery<=1?valid(o.battery):null;
  return {time,mode,alarm,fuel:drive?valid(s.prop):null,battery,cabin,
    destination:onPad?'PAD '+(pad+1):nav?'RING':'RANGE',range,eta};
}

const white='#f2fbff',blue='#a6d2ee',aqua='#76f7d9',gold='#ffd076',dark='#061521';
const mono='Consolas, "Roboto Mono", monospace',sans='Arial, sans-serif';
function ink(g,text,x,y,size,c,w,align='left',face=mono){
  g.fillStyle=c;g.font='700 '+size+'px '+face;g.textAlign=align;g.textBaseline='middle';
  ink20(g,text,x,y,w,'xr-watch');
}
function surface(g,x,y,w,h,r,c){
  g.fillStyle=c;g.beginPath();g.roundRect(x,y,w,h,r);g.fill();
}
function band(g,x,y,w,h,c){
  g.fillStyle=c;g.fillRect(x,y,w,h);
}

// This chronograph never changes to tape time. The secondary pane on foot
// carries the separate aircraft playback clock and its trigger affordance.
export function watchHeader13(g,v,hot=false){
  const accent=v.alarm||hot?gold:aqua;
  g.clearRect(0,0,512,320);
  band(g,0,0,512,320,dark);
  surface(g,2,2,508,316,18,hot||v.alarm?gold:'#2f6376');
  surface(g,7,7,498,306,14,dark);
  surface(g,18,19,59,56,11,accent);
  ink(g,'T+',48,49,35,dark,51,'center');
  ink(g,v.time,89,49,53,white,252);
  surface(g,351,19,142,56,10,v.alarm?gold:'#143845');
  ink(g,v.alarm||v.mode,422,49,28,v.alarm?dark:accent,128,'center',sans);
  band(g,22,88,468,3,'#376174');
  return accent;
}

export function watchFace13(g,v){
  const accent=watchHeader13(g,v);
  const fuel=v.fuel==null?dash:String(Math.round(v.fuel));
  const battery=v.battery==null?dash:Math.round(v.battery*100)+'%';
  const fields=v.cell?[
    [110,171,'HEIGHT',distance(v.height),white],
    [280,135,'V/S m/s',v.vertical==null?dash:v.vertical.toFixed(1),white],
    [424,124,'RESERVE',remaining(v.reserve),gold]
  ]:[
    [110,171,'FUEL kg',fuel,v.fuel!=null&&v.fuel<PROP_LOW?gold:white],
    [280,135,'BATT',battery,white],
    [424,122,'CAB kPa',v.cabin==null?dash:Math.round(v.cabin),v.cabin==null?blue:thin(v.cabin)?gold:white]
  ];
  for(const [x,w,name,value,color] of fields){
    ink(g,name,x,120,29,blue,w,'center',sans);
    ink(g,value,x,170,55,color,w,'center');
  }
  for(const x of [202,355])band(g,x,106,3,85,'#294857');
  surface(g,18,211,476,89,10,'#102c3e');
  ink(g,v.destination,34,234,26,accent,197,'left',sans);
  ink(g,distance(v.range),34,273,44,white,260);
  ink(g,v.cell?'E-01':'ETA',476,234,26,accent,157,'right',sans);
  ink(g,v.cell?elapsed(v.age):remaining(v.eta),476,273,44,white,163,'right');
}

function case13(){
  const b=new Shell13();
  // The curved pressure cuff is narrower than the face. A sloped saddle,
  // backing gasket and side lugs carry the wide glass clear of the fold.
  b.pad(heel,-5,0,-23,90,62,20,13);
  b.pad(seal,0,0,-14,121,80,16,11);
  b.pad(alloy,0,0,-9,130,88,12,11);
  b.pad(nickel,0,0,-5,127,85,6,9);
  b.pad(graphite,0,0,-3,125,83,4,9);
  b.pad(seal,0,0,-2,116,74,3,5);
  for(const x of [-59,59])for(const y of [-37,37]){
    b.loft(seal,[[x,y,-2,3.6],[x,y,.2,3.4],[x,y,.8,2.5,2.5,nickel]],8);
    b.pad(heel,x,y,1,3.5,.8,.5,.35,[0,0,Math.sign(x*y)*.75]);
  }
  for(const y of [-14,14])b.pad(heel,65,y,-7,6,6,12,2);
  b.pad(amber,66,0,-7,7,20,9,2);
  for(const y of [-17,17])b.pad(heel,-65,y,-7,7,19,9,2);
  for(const x of [-38,38])b.pad(mint,x,39,-.7,19,2,1.5,.9);
  return b.geometry();
}

export function wrist13(parent,material){
  const mount=new THREE.Group();
  mount.name='Gauntlet · chronograph';
  mount.position.copy(WRIST13);mount.quaternion.copy(FACE13);
  parent.add(mount);
  mount.add(new THREE.Mesh(case13(),material));
  const c=document.createElement('canvas');
  c.width=512;c.height=320;
  const map=new THREE.CanvasTexture(c);
  map.colorSpace=THREE.SRGBColorSpace;
  map.minFilter=THREE.LinearMipmapLinearFilter;
  map.anisotropy=2;
  const dial=new THREE.Mesh(new THREE.PlaneGeometry(WIDTH13,HEIGHT13),
    new THREE.MeshBasicMaterial({map,toneMapped:false}));
  mount.add(dial);
  return {mount,map,g:c.getContext('2d'),dial};
}

export class FlightWatch13 {
  constructor(parent,material){
    Object.assign(this,wrist13(parent,material));
    this.at=-Infinity;
  }
  draw(ctx,frame,now){
    const v=watchRead13(ctx,frame),signal=revision()+'|'+v.alarm+'|'+v.mode+'|'+(v.cabin==null);
    // Redraw at once for a new alarm or mission second. Limit changing
    // quantities to ten uploads/second regardless of the stereo eye rate.
    if(signal===this.signal&&v.time===this.time&&now>=this.at&&now-this.at<100)return;
    this.at=now;
    const code=[signal,v.time,v.fuel==null?'-':Math.round(v.fuel),v.battery==null?'-':Math.round(100*v.battery),
      v.destination,distance(v.range),remaining(v.eta),remaining(v.reserve),elapsed(v.age),
      distance(v.height),v.vertical?.toFixed(1),v.cabin==null?'-':Math.round(v.cabin)].join('|');
    if(this.code===code)return;
    this.code=code;this.signal=signal;this.time=v.time;this.reading=v;
    watchFace13(this.g,v);this.map.needsUpdate=true;
  }
}
