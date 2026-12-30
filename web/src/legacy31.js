// Recover a pre-31 internal clip only by re-flying a known opening. The
// stored observations are equality checks, never poses to install. A clip
// with an unknown start, a gap, or any disagreement stays review-only. MIT.
import {AUTO,SAS} from './core.js';
import {FlightTape08,fields08} from './flight-tape08.js';
import {systemsFields12,hasSystems12} from './recorder12-systems.js';
import {ACTION12} from './systems12.js';
import {SCENE,handsFor} from './scenes-cards.js';
import {WIND_SEED} from './ring-air.js';
import {hourOf} from './hours.js';

const keys=[...fields08,...systemsFields12];
const ix=Object.fromEntries(keys.map((k,i)=>[k,i]));
const controls=['pitch','roll','yaw','throttle','tx','ty','tz'];
const commands=new Map(Object.entries(ACTION12).map(([k,v])=>[v,k]));
const int=(n,limit)=>Number.isSafeInteger(n)&&n>=0&&n<=limit;
const same=(a,b)=>a===b||Number.isNaN(a)&&Number.isNaN(b);
const require31=ok=>{if(!ok)throw Error('invalid')};
const tick=c=>Math.round(c.s.t*50);
// These are UI choices, suggested instruments, or traffic information a
// historic clip never stored enough of to recreate. Keep the original tape
// available as the record of them. Compare every physical channel instead.
const annotations=new Set(['phase','device','clearance','sweepError','view','dPitch','dRoll','dYaw','dLever','dX','dY','dZ']);
const physical=keys.flatMap((key,i)=>annotations.has(key)?[]:[i]);

// Fixed opening times from core/scene.cpp only narrow the search. The
// engine must independently produce the exact initial position and motion.
const scenes=t=>{
  switch(t){
    case 0:return ['runway'];
    case 495000:return ['aerobatics','streets'];
    case 465000:return ['final'];
    case 55000:return ['port'];
    case 61500:return ['approach','floor','loop','loops'];
    case 56250:return ['hover','deck'];
    case 239000:return ['entry'];
    case 475000:return ['glide'];
    case 45000:return ['range'];
    case 630000:return ['gulf'];
    default:return t>0&&t<45000?[t<25000?'edge':'orbit']:[]
  }
};

function readFilm(clip){
  const m=clip.movie;
  // Without these controls a replay can match a trajectory by accident.
  // For example, another Ring wind gives identical readings over Dallas.
  require31(m);
  require31(m.data instanceof Float64Array&&int(m.width,4096)&&m.width>0&&m.data.length>=m.width&&
    m.data.length%m.width===0&&m.data.length<=m.width*751&&Array.isArray(m.parts)&&m.parts.length<=32);
  const offsets=new Map();
  let col=0;
  for(const part of m.parts){
    require31(Array.isArray(part.names)&&part.names.length<=m.width);
    for(const n of part.names){
      const k=part.key+'.'+n;
      require31(typeof n==='string'&&!offsets.has(k));
      offsets.set(k,col++)
    }
  }
  require31(col===m.width&&offsets.get('s.t')===0);
  const at=(name,offset=0)=>offsets.has(name)?m.data[offset+offsets.get(name)]:undefined;
  const marks=new Map();
  let previous;
  for(let i=0;i<m.data.length;i+=m.width){
    const t=at('s.t',i),n=Math.round(t*50);
    require31(n>=clip.first&&n<=clip.last&&Math.abs(n-t*50)<1e-5);
    if(i)require31(n-previous===2||n-previous===1&&n===clip.last);
    previous=n;marks.set(n,i)
  }
  require31(previous===clip.last);
  const epoch=at('sky.jd')==null?null:at('sky.jd')-at('s.t')/86400;
  const law=at('tv.hands'),wind=at('ringAir.wind'),tv=at('tv.on');
  require31(typeof m.world==='boolean'&&int(law,2)&&int(wind,3)&&int(tv,1));
  const changes=[];
  let prior={law,wind,tv};
  for(const [t,i] of marks){
    const next={law:at('tv.hands',i),tv:at('tv.on',i),wind:at('ringAir.wind',i)};
    require31(int(next.law,2)&&int(next.tv,1)&&int(next.wind,3));
    if(next.law!==prior.law||next.tv!==prior.tv||next.wind!==prior.wind)
      changes.push({t,earliest:prior.t+1,...next});
    prior={t,...next}
  }
  return {marks,at,epoch,law,wind,tv,changes,first:marks.keys().next().value,world:m.world}
}
function check(clip){
  const {first,last,samples,fields,motion}=clip;
  require31(clip.version===1&&clip.hz===50&&int(first,Number.MAX_SAFE_INTEGER)&&int(last,Number.MAX_SAFE_INTEGER)&&
    last>first&&last-first<=15000&&!clip.separatedAt13&&samples instanceof Float64Array&&
    Array.isArray(fields)&&(fields.length===fields08.length||fields.length===keys.length&&hasSystems12(clip))&&
    fields.every((v,i)=>v===keys[i])&&samples.length===fields.length*(1+last-first));
  // Only a real first sample lacks both command and pre-burn fuel.
  require31(Number.isNaN(samples[ix.fuelBefore])&&Number.isNaN(samples[ix.aPitch]));
  for(let i=0;i<samples.length;i+=fields.length){
    require31(samples[i]===first+i/fields.length&&int(samples[i+ix.guard],1)&&int(samples[i+ix.sas],5)&&
      int(samples[i+ix.auto],9)&&int(samples[i+ix.owner],5)&&int(samples[i+ix.crash],1)&&
      (i+fields.length===samples.length||!samples[i+ix.crash]))
  }
  if(motion){
    require31(motion.version===1&&motion.hz===50&&motion.width===30&&Number.isSafeInteger(motion.first)&&
      motion.first>=first&&motion.first<=motion.last&&(motion.last===last||motion.last===last-1)&&
      motion.data instanceof Float32Array&&motion.data.length===30*(1+motion.last-motion.first))
  }
  return readFilm(clip)
}
function intent(row,held){
  const request=Number.isFinite(row[ix.pPitch]),submitted=Number.isFinite(row[ix.aPitch]);
  function decode(first){
    const h={...held};
    for(let j=0;j<7;j++){
      const v=row[first+j];
      require31(Number.isFinite(v)&&v>=(j===3?0:-1)&&v<=1);
      h[controls[j]]=v
    }
    return h
  }
  const hands=request?decode(ix.pPitch):{...held};
  if(request){
    require31(int(row[ix.gearRequest],1)&&row[ix.brakeRequest]>=0&&row[ix.brakeRequest]<=1);
    hands.gear=!!row[ix.gearRequest];hands.brake=row[ix.brakeRequest]
  }
  const actual=submitted?decode(ix.aPitch):hands;
  if(submitted){
    require31(row[ix.brake]>=0&&row[ix.brake]<=1);
    actual.gear=request?hands.gear:!!row[ix.gear];actual.brake=row[ix.brake]
  }
  return {hands,actual}
}
function modes(c,r){
  const m=c.m;
  if(c.guard.on!==r[ix.guard])m._oc_guard(r[ix.guard]);
  if(c.s.auto!==r[ix.auto])c.auto(r[ix.auto]);
  if(c.s.sas!==r[ix.sas])c.sas(r[ix.sas]);
  const goal=r[ix.goal];
  if(Number.isFinite(goal)&&c.fdo?.goal!==goal){
    require31(int(goal,5));m._oc_fd_goal(goal)
  }
  if(c.systems&&c.systems.serial!==r[ix.sysSerial]){
    const action=commands.get(r[ix.sysCommand]);
    require31(action&&c.systems.serial+1===r[ix.sysSerial]);
    c.equipmentAction(action,r[ix.sysSerial])
  }
  c.read()
}
function changeModes(c,event){
  const m=c.m;
  if(c.tv.hands!==event.law)m._oc_hands(event.law);
  if(c.tv.on!==event.tv)m._oc_tv(event.tv);
  if(c.ringAir.wind!==event.wind)m._oc_ring_wind(WIND_SEED,event.wind);
  c.read()
}
function initialise(c,recipe,r){
  const {name,world,law,tv,wind,epoch,equipment}=recipe;
  const m=c.m;
  c.reset();m._oc_world(+world);
  if(m._oc_scene(SCENE[name])!==1)return false;
  if(c.surface17)c.enableSurface17();
  if(m._oc_sky_set_epoch(epoch)!==1)return false;
  m._oc_step(0);
  m._oc_hands(law);
  if(tv)m._oc_tv(1);
  if(world&&wind)m._oc_ring_wind(WIND_SEED,wind);
  c.read();
  if(equipment&&!c.equip(equipment))return false;
  modes(c,r);
  return tick(c)===r[ix.tick]&&c.s.prop===r[ix.fuel]
}
const filmState=['t','siteE','siteN','siteU','qw','qx','qy','qz','tas','vs','prop','gear','sas','phase','onGround'];
function verify(c,probe,row,clip,film,actual,hands){
  const t=row[ix.tick],initial=t===clip.first,owner=row[ix.owner];
  const ctx=probe.ctx;
  ctx.input.hands=hands;
  ctx.cityGuard.active=owner===4||owner===5;
  ctx.cityGuard.message=owner===5?'Airport':'City';
  probe.input(actual);
  probe.write(c,initial);
  const off=((probe.next+probe.capacity-1)%probe.capacity)*row.length;
  const external=t===clip.last&&row[ix.crash]===1&&clip.cause==='Impact'&&
    clip.events?.some(e=>e.tick===t&&e.type==='Impact');
  for(const j of physical){
    if(j>=row.length)break;
    if(j===ix.crash&&external)continue;
    if(!same(row[j],probe.buf[off+j]))return false
  }
  const m=clip.motion;
  if(m&&m.first<=t&&t<=m.last){
    const live=probe.motion;
    if(!live.count||live.last!==t)return false;
    const a=30*((live.next+live.capacity-1)%live.capacity),b=30*(t-m.first);
    for(let k=0;k<30;k++)if(!same(live.data[a+k],m.data[b+k]))return false
  }
  const at=film.marks.get(t);
  if(at!=null){
    for(const key of filmState)if(!same(c.s[key],film.at('s.'+key,at)))return false;
    if(film.at('tv.hands',at)!==c.tv?.hands)return false;
    if(film.at('tv.on',at)!==c.tv?.on)return false;
    if(film.at('ringAir.wind',at)!==c.ringAir?.wind)return false
  }
  return true
}

async function sequence(clip,c,film,recipe,options,publish){
  const {start,beforeStep,step,cancel,progress}=options,{samples,fields,first}=clip;
  if(!initialise(c,recipe,samples))return false;
  const ctx={core:c,cityGuard:{},input:{}};
  const probe=new FlightTape08(ctx,null,1);
  let held=handsFor(c.s,c.deck,SAS),deadline=performance.now()+9;
  for(let i=0;i<samples.length;i+=fields.length){
    if(cancel?.())return false;
    const row=samples.subarray(i,i+fields.length),owner=row[ix.owner],t=row[ix.tick];
    const {actual,hands}=intent(row,held);
    if(recipe.changes.has(t))changeModes(c,recipe.changes.get(t));
    if(i)modes(c,row);
    c.controls(actual);
    if(i){
      if(publish)beforeStep?.(c,{...hands});
      if(owner===4&&c.s.ringRange<10500)c.bankStep();
      else c.step(1)
    }
    if(!verify(c,probe,row,clip,film,actual,hands)){recipe.miss=t;return false}
    if(publish){
      const info={owner,impact:!!row[ix.crash]};
      if(t===first)start?.(c,{...hands},info);
      else step?.(c,{...hands},info)
    }
    held=hands;
    if(performance.now()>=deadline){
      if(publish)progress?.(t);
      await new Promise(ok=>setTimeout(ok,0));
      deadline=performance.now()+9
    }
  }
  if(publish)progress?.(clip.last);
  return !cancel?.()
}

// The caller supplies an isolated core with the original block layout.
// Capture hooks begin only after an entire independent physical replay has
// passed, including every odd tick between positional movie frames.
export async function recoverLegacy31(clip,core,options={}){
  if(!core||core.recorder||options.cancel?.())return false;
  try{
    const film=check(clip);
    for(const name of scenes(clip.first)){
      const equip=clip.fields.length!==keys.length?[0]:name==='approach'?[1,3,4,5]:name==='entry'?[1,2]:[1];
      for(const equipment of equip){
        if(options.cancel?.())return false;
        const recipe={name,equipment,law:film.law,tv:film.tv,wind:film.wind,
          world:film.world,epoch:film.epoch??hourOf(name),changes:new Map(film.changes.map(e=>[e.t,e]))};
        // The page can apply its wind preference after the first frame.
        // Movie marks are 40 ms apart. Only the full 20 ms observations
        // can disambiguate the transition. Re-fly each candidate from zero.
        let delayed=false;
        for(let attempt=0;attempt<=8;attempt++){
          recipe.miss=null;
          if(await sequence(clip,core,film,recipe,options,false)){
            if(options.cancel?.())return false;
            return await sequence(clip,core,film,recipe,options,true)
          }
          const t=recipe.miss;
          if(t==null||options.cancel?.())break;
          const change=recipe.changes.get(t+1);
          if(change&&change.earliest===t){
            recipe.changes.delete(t+1);recipe.changes.set(t,change)
          }else if(film.first>clip.first&&film.wind>0&&t===clip.first&&recipe.wind!==0){
            delayed=true;recipe.wind=0
          }else if(delayed&&t>clip.first&&t<=Math.min(clip.first+250,film.first)){
            delayed=false;recipe.changes.set(t,{law:film.law,tv:film.tv,wind:film.wind})
          }else break
        }
      }
    }
  }catch{}
  return false
}
