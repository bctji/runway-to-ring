// Disposable Web 22 orbital lab. A snapshot is copied once. Only an explicit
// burn/fuel edit repropagates it. Chart redraw, view and survey never do.
import {CAP,RM,RE,DIST} from './lunar-dynamics19.js';
import {practice21} from './reference21.js';
import {survey22} from './pilot22-ground.js';
import {DEG,HOUR,initial22,predictNav22,signature22,coords22,lunarFixed22,ground22,
  spherical22,arc22,wrap22} from './nav22-orbit.js';
import {say22,status22,num22,dist22,angle22,mass22} from './nav22-labels.js';
import {paint22} from './nav22-chart.js';
import {locale} from './i18n/registry.js';

const pages=['system','moon','earth'],angles=[0,20,40,60,80,-60,-40,-20];
const modes=['near','far','polar'],steps=[.1,1,10,100,.01],anglesStep=[.001,.01,.1,1,5,15,.0001];
const next=(arr,n)=>arr[(arr.indexOf(n)+1)%arr.length];
const clamp=(n,a,b)=>Math.min(b,Math.max(a,n));
const sitePosition=site=>site==='polar'?{lat:-90,lon:0}:{lat:0,lon:practice21[site].plan.siteLongitude/DEG};
const baseline=i=>({dv:i.dv,normal:0,radial:0,trimDv:0,trimNormal:0,trimRadial:0,delay:24*HOUR,brake:true});

function survey(lat,lon,pass){
 const target=spherical22(lat,lon);
 // Unit lunar XYZ, +X pointing to Earth. Compute the actual apparent Earth
 // limb at the surface of the model sphere, not the far hemisphere alone.
 const range=Math.hypot(DIST-RM*target[0],RM*target[1],RM*target[2]);
 const elevation=Math.asin((DIST*target[0]-RM)/range);
 const visible=elevation+Math.asin(RE/range)>0;
 const arc=RM*arc22(target,spherical22(pass.lat,pass.lon));
 let terrain=null;
 for(const site of ['near','far']){
   const d=(sitePosition(site).lon-lon)*DEG;
   if(Math.cos(d)<0)continue;
   // The surveyed apron faces retrograde. West is +X, north is +Z.
   const x=RM*Math.cos(lat*DEG)*Math.sin(d),z=RM*Math.sin(lat*DEG);
   if(Math.hypot(x,z)<=500)terrain={site,...survey22(site,x,z)};
 }
 return {lat,lon,arc,visible,elevation:elevation/DEG,terrain};
}
function fixSite(lab){
 lab.site=survey(lab.lat,lab.lon,lab.pass);
}
function solve(lab){
 const i=lab.initial,f=lab.forecast=predictNav22(i,lab.config);
 if(f.reason)return;
 lab.pass=coords22(lunarFixed22(f.closest));
 const v=ground22(f.final,i.frame);
 lab.ground={...coords22(v),mapped:!!i.frame,arc:i.frame?RE*arc22(v,spherical22(i.frame.lat,i.frame.lon)):null};
 fixSite(lab);
}
// SI burn components, B delay in seconds. Site, tilt and yaw are degrees.
// Independent defaults are only for a laboratory without a live snapshot.
export function createNav22(options={}){
 const o=options??{},initial=initial22(o);
 const cfg={...baseline(initial),refinement:1};
 for(const k of Object.keys(cfg))if(o[k]!==undefined)cfg[k]=o[k];
 const sourceSite=o.site??o.snapshot?.site??o.plan?.site??'near';
 const preset=modes.includes(sourceSite)?sourceSite:'near',p=sitePosition(preset);
 const lat=o.latitude??p.lat,lon=o.longitude??p.lon;
 const yaw=o.yaw??0,tilt=o.tilt??40;
 if(![yaw,tilt,lat,lon].every(Number.isFinite)||Math.abs(lat)>90||Math.abs(lon)>180||
    Math.abs(tilt)>90||Math.abs(yaw)>360||!modes.includes(sourceSite))initial.reason='invalid';
 const lab={initial,config:cfg,originalFuel:initial.fuel,originalSource:initial.source,
   page:pages.includes(o.page)?o.page:'system',lat,lon,preset:lat===p.lat&&lon===p.lon?preset:'custom',
   tilt,yaw,step:1,angleStep:.001,burn:'A',axis:'normal',focus:'target'};
 solve(lab);
 return lab;
}
export function staleNav22(lab,snapshot){
 const sig=lab.initial.signature;
 if(!sig)return !!snapshot;
 if(snapshot===undefined)return false;
 return !snapshot||signature22(snapshot).some((v,i)=>v!==sig[i]);
}
const ids=['page','rotate','tilt','burn','delay','brake','step','less','more','axis','down','up','reset','fuel'];
const manualA=l=>Math.hypot(l.config.dv,l.config.normal,l.config.radial)>1e-9;
const lockedA=l=>!!(l.initial.braking&&l.config.brake&&l.burn==='A');
const lockedC=l=>l.initial.pastBrake||!!(l.initial.braking&&manualA(l));
const key22=(l,second)=>l.burn==='A'?second?l.axis:'dv':
 second?l.axis==='normal'?'trimNormal':'trimRadial':'trimDv';

export function actionNav22(lab,id){
 if(typeof id!=='string'||!id.startsWith('nav22-')||lab.forecast.reason)return false;
 const k=id.slice(6),moon=lab.page==='moon',c=lab.config,i=lab.initial;
 if(!ids.includes(k))return false;
 switch(k){
  case 'page':lab.page=next(pages,lab.page);return true;
  case 'rotate':lab.yaw=wrap22(lab.yaw+30);return true;
  case 'tilt':lab.tilt=next(angles,lab.tilt);return true;
  case 'burn':
   if(!moon){lab.burn=lab.burn==='A'?'B':'A';return true;}
   lab.preset=next(modes,lab.preset);Object.assign(lab,sitePosition(lab.preset));fixSite(lab);return true;
  case 'delay':
   if(!moon){c.delay=next([1,6,12,24,36,48,60,72],c.delay/HOUR)*HOUR;if(!c.trimDv&&!c.trimRadial&&!c.trimNormal)return true;break;}
   if(!lab.forecast.encounter)return false;
   Object.assign(lab,lab.pass);lab.preset='custom';fixSite(lab);return true;
  case 'axis':
   if(moon)lab.focus=lab.focus==='target'?'close':'target';
   else lab.axis=lab.axis==='normal'?'radial':'normal';
   return true;
  case 'brake':if(lockedC(lab))return false;c.brake=!c.brake;break;
  case 'step':
   if(moon)lab.angleStep=next(anglesStep,lab.angleStep);else lab.step=next(steps,lab.step);
   return true;
  case 'reset':Object.assign(c,baseline(i));lab.burn='A';break;
  case 'fuel':
   if(i.source==='snapshot')return false;
   i.fuel=next([...new Set([lab.originalFuel,CAP,14000,8000,0])],i.fuel);
   i.source=i.fuel===lab.originalFuel?lab.originalSource:'study';break;
  default:{
    const second=k==='down'||k==='up',sign=k==='down'||k==='less'?-1:1;
    if(moon){
      if(!second&&sign*lab.lat>=90)return false;
      if(second)lab.lon=wrap22(lab.lon+sign*lab.angleStep);
      else lab.lat=clamp(lab.lat+sign*lab.angleStep,-90,90);
      lab.preset='custom';fixSite(lab);return true;
    }
    if(lockedA(lab))return false;
    const key=key22(lab,second);
    if(Math.abs(c[key]+sign*lab.step)>15000)return false;
    c[key]+=sign*lab.step;break;
  }
 }
 solve(lab);
 return true;
}

export function panelNav22(lab,lang=locale(),snapshot){
 const w=k=>say22(lang,k),i=lab.initial,f=lab.forecast,c=lab.config;
 const fresh=f.reason||staleNav22(lab,snapshot)&&'stale';
 const heads=[[w('first'),mass22(i.fuel)],[w('left'),mass22(f.final?.prop)],
   [w('closest'),dist22(f.closest?.moonAlt)],[w('total'),num22(f.dv,1)+' m/s']];
 const p={title:w('lab'),sub:w(i.source)+' · '+w('forecast'),heads,note:w(fresh||status22(f)),keys:[]};
 if(fresh){p.heads=heads.map(([k])=>[k,'—']);return p;}
 function key(name,sub,enabled=true){
   const id='nav22-'+ids[p.keys.length];
   p.keys.push({id,name,sub,enabled,primary:false});
 }
 const moon=lab.page==='moon',dv=key22(lab,false),cross=key22(lab,true);
 const along=w(i.tli&&lab.burn==='A'?'tli':'dv');
 const axis=i.tli&&lab.burn==='A'&&lab.axis==='radial'?'inPlane':lab.axis;
 const value=k=>num22(c[k],2)+' m/s';
 key(w('chart'),'→ '+w(next(pages,lab.page)));
 key(w('rotate'),'↻ '+angle22(lab.yaw,0));
 key(w('tilt'),angle22(lab.tilt,0));
 if(moon){
   key(w('preset'),w(lab.preset));key(w('pass'),w('close'),f.encounter);
 }else{
   key(w('burn'),lab.burn+' → '+(lab.burn==='A'?'B':'A'));
   key(w('when'),'+'+num22(c.delay/HOUR)+' h');
 }
 key(w('brake'),w(i.pastBrake?'paid':c.brake?i.braking?'continue':'on':'off'),!lockedC(lab));
 key(w('step'),moon?lab.angleStep+'°':lab.step+' m/s');
 for(const sign of [-1,1])key((sign<0?'− ':'+ ')+(moon?w('lat'):along),moon?angle22(lab.lat,4):value(dv),
   moon?sign*lab.lat<90:!lockedA(lab)&&Math.abs(c[dv]+sign*lab.step)<=15000);
 key(w(moon?'focus':'axis'),w(moon?lab.focus:axis));
 for(const sign of [-1,1])key((sign<0?'− ':'+ ')+w(moon?'lon':axis),moon?angle22(lab.lon,4):value(cross),
   moon||!lockedA(lab)&&Math.abs(c[cross]+sign*lab.step)<=15000);
 key(w('baseline'),w('same'));
 key(w(i.source==='snapshot'?'fixed':'fuel'),mass22(i.fuel),i.source!=='snapshot');
 return p;
}
export function describeNav22(lab,snapshot){
 const {initial:i,forecast:f}=lab;
 const reason=f.reason||staleNav22(lab,snapshot)&&'stale'||'';
 const view={source:i.source,epoch:i.epoch,page:lab.page,reason,studyOnly:true};
 if(reason)return view;
 const {path,...report}=f;
 return structuredClone({...view,...report,status:status22(f),count:path.length,config:lab.config,
   reserve:i.reserve,ground:lab.ground,site:lab.site,pass:lab.pass,tilt:lab.tilt,yaw:lab.yaw,edit:lab.burn});
}
export function drawNav22(g,{lab,lang=locale(),width=1440,height=840,snapshot}={}){
 if(!lab||!Number.isFinite(width)||!Number.isFinite(height)||width<=0||height<=0)return;
 paint22(g,lab,lang,width,height,lab.forecast.reason||staleNav22(lab,snapshot)&&'stale');
}
