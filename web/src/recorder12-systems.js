// Only ordinary numbers from committed observations cross the archive boundary.
// The 08 envelope stays at v1. Systems has its own schema and a fixed suffix
// of the numeric row. Older readers can keep indexing the original fields.
import {EQUIPMENT12 as provider,ZONES12 as zones,LEGS12 as legs,ACTION12} from './systems12.js';
const states=['Normal','Inhibited','Stalled','Bent','Jammed','Separated','Collapsed','No power'];
const reasons=['Unspecified','Air load','Contact','Heat'];
const inhibits=['None','Dynamic pressure','Invalid pressure'];
const faults=['Left trip','Right trip','Left short','Right short','Left feed loss','Right feed loss',
 'Sensor loss','Pump loss','Left isolated','Right isolated','Nose motor trip','Left motor trip','Right motor trip',
 'Power solution unavailable','Left drive cut','Right drive cut'];
const powerEvents=['Left source change','Right source change','Left short','Right short','Tie closed','Tie opened',
 'Load shed','Load restored','Nose motor trip','Left motor trip','Right motor trip','Battery exhausted',
 'Ground connected','Ground disconnected','Command rejected','Protection operated','Pump pulse ended',
 'Data lost','Data restored'];
const commandText={
 isolateL:'Isolate left',isolateR:'Isolate right',resetL:'Reset left',resetR:'Reset right',
 tripL:'Trip left',tripR:'Trip right',shortL:'Short left',shortR:'Short right',
 shed:'Shed load',restore:'Restore load',connect:'Connect ground',disconnect:'Disconnect ground',
 resetGear:'Reset gear motors',pulse:'Pulse pump',tieOpen:'Open tie',tieAuto:'Automatic tie',
 override:'Override gear protection',protect:'Restore gear protection',dataOff:'Data off',dataOn:'Restore data',
 pumpOff:'Pump off',pumpOn:'Pump on',cutL:'Cut left drive',runL:'Run left drive',cutR:'Cut right drive',runR:'Run right drive'
};
const commands=Object.fromEntries(Object.entries(ACTION12).map(([name,id])=>[id,commandText[name]??name]));
const numeric=x=>Number.isFinite(x)?x:NaN;
const flag=x=>x===true||x===1?1:x===false||x===0?0:NaN;
const unit=x=>Number.isFinite(x)&&x>=0&&x<=1;
const known=Number.isFinite;

// One definition for writing the row, reading it back and decoding the
// visual poses. The public names include SI units or use a 0..1 fraction.
const columns=[];
const add=(name,key,i=null,part=null,boolean=false)=>columns.push({name:'sys'+name,key,i,part,boolean});
const scalar=(name,key,boolean=false)=>add(name,key,null,null,boolean);
scalar('Tick','tick');
for(const [i,side] of ['L','R'].entries()){
  add('Feed'+side+'V','feed',i);
  add('Current'+side+'A','amps',i);
  add('Source'+side,'source',i);
  add('Sensor'+side,'sensors',i,null,true);
  add('Display'+side,'displays',i,null,true);
  add('Online'+side,'online',i,null,true);
  add('Source'+side+'W','sourceW',i);
  add('Source'+side+'K','sourceK',i);
}
scalar('Battery','battery');
scalar('Tie','tie',true);
scalar('Shed','shed',true);
scalar('Fault','fault');
scalar('LoadKW','load');
scalar('Authority','authority');
scalar('Control','control');
scalar('Cooling','cooling');
scalar('Ground','ground',true);
scalar('GearDown','gear',true);
scalar('Override','override',true);
scalar('Inhibit','inhibit');
scalar('TieW','tieW');
scalar('GroundW','groundW');
scalar('BatteryW','batteryW');
scalar('TieOpen','tieOpen',true);
scalar('Heater','heater',true);
scalar('GroundRequested','groundRequested',true);
scalar('PumpUs','pumpUs');
scalar('Switches','switches');
scalar('Command','command');
scalar('Serial','serial');
scalar('Denied','denied');
scalar('Events','events');
scalar('LostKg','lostKg');
scalar('MaxSkinK','maxSkinK');
scalar('MaxDamage','maxDamage');
scalar('Started','started');
scalar('Bias','bias');
const legParts=[
  ['Pos','pos'],['Door','door'],['Inner','inner'],['Locked','locked',true],['State','state'],
  ['Valid','valid',true],['DoorLost','doorLost',true],['Reason','reason'],['QPa','q'],
  ['ForceN','force'],['HingeNm','hinge'],['Strain','strain'],['MotorK','motorK'],
  ['MotorW','watts'],['HeatSet','heatSet']
];
for(const [i,leg] of legs.entries())for(const [name,key,boolean] of legParts)add(leg+name,'legs',i,key,boolean);
for(const [i,zone] of zones.entries()){
  const key=zone.replace(' b','B');
  add(key+'K','heat',i);
  add(key+'Damage','hurt',i);
  add(key+'EquipmentK','equipment',i);
  add(key+'FluxWm2','flux',i);
}
export const systemsFields12=Object.freeze(columns.map(c=>c.name));
const index=Object.fromEntries(systemsFields12.map((n,i)=>[n,i]));
export function systemsHeader12(trimmedThrough){
  return {version:1,schema:1,provider,zones:[...zones],legs:[...legs],states:[...states],
    reasons:[...reasons],inhibits:[...inhibits],faultBits:[...faults],
    ...(Number.isSafeInteger(trimmedThrough)&&trimmedThrough>=0?{trimmedThrough}:{}),
    eventBits:[...powerEvents],commands:{...commands}};
}
export function hasSystems12(clip){
  const h=clip?.systems,a=clip?.fields;
  if(h?.version!==1||h.schema!==1||h.provider!==provider||!Array.isArray(a))return false;
  const start=a.length-columns.length;
  return start>=1&&a[0]==='tick'&&systemsFields12.every((key,i)=>a[start+i]===key);
}
export function writeSystems12(s,data,start,tick){
  if(s?.schema!==1||s.tick!==tick){
    data.fill(NaN,start,start+columns.length);
    return;
  }
  let n=start;
  for(const {key,i,part,boolean} of columns){
    let x=s[key];
    if(i!==null)x=x?.[i];
    if(part!==null)x=x?.[part];
    data[n++]=boolean?flag(x):numeric(x);
  }
}

// Absolute flight tick, in either the binary browser clip or its expanded
// report. Missing observations stay null. Never return the original objects.
export function systemsAt12(clip,tick){
  if(!hasSystems12(clip)||!Number.isSafeInteger(tick))return null;
  const width=clip.fields.length,first=clip.first??clip.rows?.[0]?.[0],i=tick-first;
  if(!Number.isSafeInteger(i)||i<0)return null;
  const data=clip.samples??clip.rows?.[i],base=clip.samples?i*width:0,start=base+width-columns.length;
  if(data?.[base]!==tick||data[start]!==tick||data.length<base+width)return null;
  const result={schema:1};
  let n=start;
  for(const {key,i,part,boolean} of columns){
    let value=data[n++];
    if(!known(value))value=null;
    else if(boolean)value=value===1?true:value===0?false:null;
    if(i===null)result[key]=value;
    else {
      const list=result[key]??=[];
      if(part===null)list[i]=value;
      else (list[i]??={})[part]=value;
    }
  }
  return result;
}

// Derive events only from transitions between two accepted samples.
// Preserve real instrument validity independently of the physical values.
const authority=x=>x===0?0:x<1?1:2;
const show=(x,d,unit)=>known(x)?x.toFixed(d)+unit:'—';
const pct=x=>x>0&&x<.001?'<0.1%':x>.999&&x<1?'>99.9%':show(x*100,1,'%');
export function systemsEvents12(tape,row,start,prior){
  const tick=tape.last;
  if(row[start]!==tick){
    if(prior===null||known(row[prior]))tape.event('Systems','Observation unavailable');
    return;
  }
  if(prior===null||row[prior]!==tick-1){
    tape.event('Systems',prior===null?'Systems recording · '+provider:'Observations resumed');
    return;
  }
  const get=k=>row[start+index[k]];
  const changed=k=>{
    const i=index[k],a=row[prior+i],b=row[start+i];
    return a!==b&&known(a)&&known(b);
  };
  if(changed('sysSerial')){
    const command=get('sysCommand'),serial=get('sysSerial'),denied=get('sysDenied');
    const name=commands[command]??('Command '+command);
    tape.event('Switch',name+' · #'+serial+(denied&command?' · denied':' · requested'));
  }
  if(changed('sysGearDown'))tape.event('Gear command',get('sysGearDown')?'Extend requested':'Retract requested');
  if(changed('sysOverride'))tape.event('Gear command','Override '+(get('sysOverride')?'on':'off'));
  if(changed('sysInhibit'))tape.event('Gear limit',get('sysInhibit')?
    'Travel inhibited · '+(inhibits[get('sysInhibit')]??'Unspecified'):'Travel inhibition cleared');
  if(changed('sysFault')){
    const now=get('sysFault'),diff=now^row[prior+index.sysFault];
    for(let i=0;i<faults.length;i++){
      if(diff&(1<<i))tape.event('Power',faults[i]+(now&(1<<i)?'':' cleared'));
    }
  }
  if(changed('sysTie'))tape.event('Power','Bus tie '+(get('sysTie')?'closed':'open'));
  if(changed('sysShed'))tape.event('Power',get('sysShed')?'Load shed':'Load shedding off');
  if(changed('sysGround'))tape.event('Power','Ground supply '+(get('sysGround')?'on':'off'));
  const events=get('sysEvents');
  if(events&2048)tape.event('Power','Battery exhausted');
  if(events&65536)tape.event('Power','Pump pulse ended');
  for(const side of ['L','R']){
    const name=side==='L'?'Left':'Right';
    if(changed('sysOnline'+side))tape.event('Power',name+' source '+(get('sysOnline'+side)?'online':'offline'));
    if(changed('sysSensor'+side))tape.event('Sensor',name+' channel '+(get('sysSensor'+side)?'valid':'invalid'));
    if(changed('sysDisplay'+side))tape.event('Display',name+' display '+(get('sysDisplay'+side)?'powered':'unpowered'));
  }
  for(const key of ['sysAuthority','sysControl','sysCooling']){
    if(!changed(key))continue;
    const now=get(key);
    if(authority(now)===authority(row[prior+index[key]]))continue;
    const name=key==='sysAuthority'?'Thrust authority':key==='sysControl'?'Control authority':'Cooling';
    tape.event('Limit',name+(now>=1?' restored':now===0?' lost':' limited')+' · '+pct(now));
  }
  for(const leg of legs){
    const base='sys'+leg,state=get(base+'State'),reason=get(base+'Reason');
    const load=()=>[reasons[reason]??'Unspecified',show(get(base+'QPa')/1000,2,' kPa'),
      'Contact '+show(get(base+'ForceN'),0,' N'),'Hinge '+show(get(base+'HingeNm'),0,' N·m')].join(' · ');
    if(changed(base+'State')){
      const label=leg+' · '+(states[state]??'Unknown')+' · '+pct(get(base+'Pos'));
      if(state>=3&&state<=6)tape.event('Gear damage',label+' · '+load());
      else tape.event('Gear travel',label);
    }
    if(changed(base+'DoorLost')&&get(base+'DoorLost'))tape.event('Gear damage',leg+' door separated · '+load());
    if(changed(base+'Locked'))tape.event('Gear lock',leg+' downlock '+(get(base+'Locked')?'engaged':'released'));
    if(changed(base+'Valid'))tape.event('Sensor',leg+' gear indication '+(get(base+'Valid')?'valid':'invalid'));
  }
  for(const zone of zones){
    const base='sys'+zone.replace(' b','B'),key=base+'Damage';
    if(!changed(key))continue;
    const x=get(key),y=row[prior+index[key]];
    if((y===0&&x>0)||(y<1&&x>=1))
      tape.event('Heat damage',zone+(x>=1?' · full damage':' · first damage')+' · '+show(get(base+'K'),1,' K'));
  }
}

// Visual copies for in-tab film, archived 3D replay and the walking
// observer. Three continuous channels and a compact word per leg. Discrete
// states always come from the last available tick, including between marks.
const visualKeys=['bias','inhibit','feed','heat','hurt'];
const visualColumns=columns.map((c,n)=>({...c,n})).filter(c=>visualKeys.includes(c.key));
export const gearWidth12=12+visualColumns.length;
function pack(a,k,pos,door,inner,state,locked,valid,doorLost,reason){
  if(!unit(pos)||!unit(door)||!unit(inner)||!Number.isInteger(state)||!states[state]||
    !known(flag(locked))||!known(flag(valid))||!known(flag(doorLost))||
    !Number.isInteger(reason)||!reasons[reason])return false;
  a[k]=pos;a[k+1]=door;a[k+2]=inner;
  a[k+3]=state|(locked<<3)|(valid<<4)|(doorLost<<5)|(reason<<6);
  return true;
}
export function writeGear12(s,a,k,tick){
  if(s?.schema!==1||s.tick!==tick){a[k]=NaN;return;}
  for(let i=0;i<3;i++){
    const l=s.legs?.[i];
    if(!l||!pack(a,k+4*i,l.pos,l.door,l.inner,l.state,l.locked,l.valid,l.doorLost,l.reason)){
      a[k]=NaN;
      return;
    }
  }
  let p=k+12;
  for(const {key,i} of visualColumns)a[p++]=numeric(i===null?s[key]:s[key]?.[i]);
}
export function readGear12(a,k,tick){
  if(!known(a[k]))return null;
  const legs=[];
  for(let i=0;i<3;i++,k+=4){
    const word=a[k+3];
    legs.push({pos:a[k],door:a[k+1],inner:a[k+2],state:word&7,locked:!!(word&8),
      valid:!!(word&16),doorLost:!!(word&32),reason:word>>6});
  }
  const out={schema:1,tick,legs};
  for(const {key,i} of visualColumns){
    const x=a[k++];
    if(!known(x))continue;
    if(i===null)out[key]=x;
    else (out[key]??=[])[i]=x;
  }
  // A missing field in a damaged recording must never invent a cold or
  // perfectly healthy zone. Omit incomplete vectors as a whole.
  for(const key of ['feed','heat','hurt']){
    const size=key==='feed'?2:8;
    if(out[key]?.length!==size||out[key].includes(undefined))delete out[key];
  }
  return out;
}
// The optional ring offset is used only for the immediate egress pin. Do
// not keep a live tape or the full archive alive in the returned function.
export function gearFrames12(clip,first,last,origin=0){
  if(!hasSystems12(clip)||!(clip.samples instanceof Float64Array)||
    !Number.isSafeInteger(first)||!Number.isSafeInteger(last)||last<first||last-first>15000||
    first<clip.first||last>clip.last)return null;
  const {fields,samples}=clip,width=fields.length,stride=legParts.length;
  if(samples.length%width||samples.length/width<clip.last-clip.first+1)return null;
  const data=new Float64Array((last-first+1)*gearWidth12);
  for(let tick=first,k=0;tick<=last;tick++,k+=gearWidth12){
    const row=((origin+tick-clip.first)*width)%samples.length;
    const sys=row+width-columns.length;
    if(samples[row]!==tick||samples[sys]!==tick){data[k]=NaN;continue;}
    let p=sys+index.sysNosePos;
    for(let i=0;i<3;i++,p+=stride){
      if(!pack(data,k+4*i,samples[p],samples[p+1],samples[p+2],samples[p+4],
        samples[p+3],samples[p+5],samples[p+6],samples[p+7])){data[k]=NaN;break;}
    }
    let j=k+12;
    for(const {n} of visualColumns)data[j++]=samples[sys+n];
  }
  return data;
}
export function gearTrack12(clip,first,last,origin=0){
  const data=gearFrames12(clip,first,last,origin);
  if(!data)return null;
  return tick=>{
    const t=Math.floor(tick+1e-7);
    return t>=first&&t<=last?readGear12(data,(t-first)*gearWidth12,t):null;
  };
}
