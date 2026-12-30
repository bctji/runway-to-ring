// A single set of choices for the two-eye panel and desktop.
import {t as project} from './i18n/index.js';
const title=r=>r.kind==='original'||r.kind==='report'?project(r.title,'report'):r.title;
import {time31 as time,w31 as w,kind31,event31} from './words31.js';
import {pose31,end31} from './path31.js';
const fmt=(x,u='')=>Number.isFinite(x)?x.toFixed(1)+u:'—';
const label=q=>q.kind==='report'?w('old'):kind31(q.kind);
function data(a){
 if(!a)return [];
 return [[w('speedNow'),fmt(a.speed,' m/s')],[w('altitude'),fmt(a.altitude,' m')],
 [w('vertical'),fmt(a.vertical,' m/s')],[w('fuel'),fmt(a.fuel,' kg')],[w('load'),fmt(a.g,' g')]]
}
function comparison(r,p){
 const diff=(a,b,u)=>fmt(a,u)+' / '+fmt(b,u);
 return [[w('speedNow'),diff(r?.speed,p.speed,' m/s')],[w('vertical'),diff(r?.vertical,p.vertical,' m/s')],
 [w('fuel'),diff(r?.fuel,p.fuel,' kg')],[w('peak'),diff(r?.peak,p.peak,' g')],
 [w('touch'),diff(r?.touch?.vertical,p.touch?.vertical,' m/s')],[w('actions'),(r?.guard??'—')+' / '+p.guard]]
}
function measured(r,t,first=r.first){
 if(!r||t<r.first)return null;
 const x=pose31(r,Math.min(t,r.last));
 let peak=0;
 const {loads,interventions,contacts}=r.data;
 for(let n=first;n<=Math.min(r.last,t);n++)peak=Math.max(peak,Math.abs(loads[n-r.first]));
 return {...x,peak,guard:interventions.filter(n=>n>=first&&n<=t).length,
   touch:contacts.findLast(q=>q.tick>=first&&q.tick<=t)}
}
export function view31(b){
 const r=b.row,p=b.take,t=b.tick,c=b.c,host=c.pilotHost30,rows=[],v={page:b.page,title:w('history'),subtitle:'',note:'',rows};
 const add=(id,name,detail='',enabled=true,main=false)=>rows.push({id,label:name||w(id),detail,enabled,main});
 const value=k=>w(k?'on':'hide');
 const live=b.archive.current();
 if(b.busy){
   v.title=w(b.process);v.page='busy';
   v.subtitle=b.progress||'Zero-One';
   if(b.process==='guardTrial'){
     v.subtitle=(b.results.length+1)+'   ·   '+v.subtitle;v.note=w('roll')
   }
   if(['busy','preparing','guardTrial'].includes(b.process))add('cancel');
   return v
 }
 if(b.page==='library'){
   v.subtitle=w('selections');const end=Math.max(1,Math.ceil(b.items.length/4));
   if(!live&&!b.items.length&&c.front.first&&!c.xr?.active&&c.blackbox.tape.enabled)add('practice',null,w('practiceNote'),true,true);
   if(live)add('live',null,time(live.last)+' · '+project(live.title,'report'),true,true);
   b.items.slice(b.index*4,b.index*4+4).forEach((q,i)=>{
     const depth=b.depth?.get(q.id)||0,branch=q.parent?(depth>1?'↳ '+depth+'   ':'↳  '):'';
     add('row'+i,branch+title(q),label(q)+'   ·   '+time(q.fork??q.last)+'   ·   '+(q.data?.impact||q.cause==='Impact'?w('impact'):new Date(q.updated||q.created).toLocaleDateString()))
   });
   if(b.items.length>1)add('tree',w(b.grouped?'recent':'tree'),b.items.length+' / 48');
   if(end>1){add('prev',w('newer'),'',b.index>0);add('next',w('older'),'',b.index<end-1)}
   add('duration',w('full')+' · '+value(b.archive.extended),b.archive.extended?w('duration'):w('window'),c.blackbox.tape.enabled);
   v.note=(b.archive.vault.temporary?w('temporary')+' · ':'')+(end>1?b.index+1+' / '+end+' · ':'')+
     (!c.blackbox.tape.enabled?w('offHelp'):b.archive.failed?w(b.archive.failed):!live&&!b.items.length?w('empty'):w('scope'))
 }else if(b.page==='report'){
   v.title=w('old');v.subtitle=title(r)+' · '+time(r.first)+' – '+time(r.last);
   add('recover',null,w('oldCheck'),true,true);if(!c.xr?.active)add('read');add('back');v.note=w('report')
 }else if(b.page==='remove'){
   v.title=w('remove');v.subtitle=title(r);v.note=w('confirmText');add('confirm');add('select',w('cancel'))
 }else if(b.page==='trials'){
   v.title=w('guardTrial');
   const best=b.results.findLast(q=>q.outcome==='recovered');
   const survived=b.results.findLast(q=>q.step>=q.stop&&['survived','intervened','recovered'].includes(q.outcome));
   const selected=best||survived,from=(b.trialPage||0)*8;
   v.subtitle=selected?w(best?'latest':'latestSafe')+' · '+time(selected.at)+'  /  −'+((selected.stop-selected.at)/50).toFixed(2)+' s':w('notFound');
   for(const [i,q] of b.results.slice(from,from+8).entries())add('case'+(i+from),'−'+((q.stop-q.at)/50).toFixed(2)+' s · '+w(q.outcome),
     time(q.at)+'   /   '+fmt(q.peak,' g')+'   /   '+fmt(q.burn,' kg'),true,q===selected);
   if(b.results.length>8)add('cases',w('moreTrials'),(b.trialPage+1)+' / '+Math.ceil(b.results.length/8));
   v.note=w('testNote')
 }else if(p&&b.page==='discard'){
   v.title=w('confirmExit');v.subtitle=p.title;add('discardOK',w('discard'));add('flight',w('cancel'))
 }else if(p&&b.page==='controls'){
   const s=p.core.s,h=c.input.hands;
   v.title=w('panel');v.subtitle=time(t);
   add('guard',w('guardMode'),value(p.core.guard.on));add('crew',w('crewSwitch'),w(s.auto?'crewMode':'manual'));
   add('gear',null,value(h.gear));add('brake',null,value(h.brake));add('tv',null,value(p.core.tv.on));
   add('autoland');add('return-flight',w('returnFlight'));add('hold',w('level'));add('flight',w('back'));v.note=w('held')
 }else if(p&&b.page==='metrics'){
   v.title=w('result');v.subtitle=w('source')+'  /  '+p.title+'  ·  '+time(t);
   const q=p.path.report(),d=p.core.ringAir?.inside&&p.core.deck;
   v.metrics=comparison(measured(b.reference,t,p.at),{...q,speed:d?Math.hypot(d.along,d.across,d.vertical):q.speed,fuel:q.remaining,vertical:p.path.previous});
   v.note=t>b.reference.last?w('ended')+' '+time(b.reference.last):w('lamp');
   add('compare',null,'',p.tick>p.at,true);add('flight',w('back'))
 }else if(p){
   const live=p.core.s;
   v.title=p.done?w(p.status):p.review?w('play'):w('seat');
   v.subtitle=(p.title.endsWith(' · '+time(t))?p.title:p.title+'  ·  '+time(t))+'  ·  '+w(p.core.guard?.on?'guarded':'unarmed');
   const d=p.core.ringAir?.inside&&p.core.deck;
   v.metrics=data({speed:d?Math.hypot(d.along,d.across,d.vertical):live.tas,altitude:d?d.height:live.alt,vertical:d?d.vertical:live.vs,g:live.g,fuel:live.prop});
   const gap=b.separation();if(gap!=null)v.metrics.push([w('gap'),fmt(gap,' m')]);
   if(!p.done||p.review)add('fly',p.review?w(p.done?'first':'play'):w('fly'),'B  /  Enter',true,true);
   if(p.review){
     add('pilot',null,time(t),t<=end31(r));add('retry',w('choose'))
   }else{
     add('save',null,p.serial&&!p.dirty?w('saved'):'',!p.issue);
     add('metrics',w('result'));
     if(!p.done)add('controls',w('panel'));
     add('retry',null,'',p.tick>p.at&&!p.issue)
   }
   if(b.reference)add('ghost',null,value(b.showGhost));
   add('view',null,'V');add('speed',w(p.review?'speed':'rates'),host.rate+'×');add('return');
   v.note=p.issue?w(p.issue):p.review?w('lamp'):p.done?w('keep'):w(p.at===p.tick?'held':'input')+(c.xr?.active?'':' '+w('hidePanel'));
   if(p.repeat)v.note=w('matching');
   if(hint(host.note))v.note=w(host.note)
 }else if(b.page==='select'&&r?.data){
   v.title=w('choose');v.subtitle=title(r)+(b.reference?'  ·  '+w('branchOf')+' '+title(b.reference):'');
   const info=pose31(r,t),eligible=t<=end31(r);
   const e=r.data.events.findLast(x=>x.tick<=t&&x.tick>=b.first);
   v.slider={value:(t-b.first)/Math.max(1,r.last-b.first),label:time(t)+'  ·  '+w('tick')+' '+t+
     (e?'   ·   '+event31(e.id):''),marks:r.data.events.map(e=>(e.tick-b.first)/Math.max(1,r.last-b.first)).filter(a=>a>=0)};
   v.metrics=data(info);
   add('pilot',null,time(t),eligible,true);add('guard',null,w('guardMode')+' '+w('on'),eligible);
   add('crew',null,'',eligible);add('original',b.reference?w('compare'):null,'',r.last>b.first);
   add('trials',null,'',r.last>b.first);add('previousEvent',null,'',t>b.first);add('nextEvent',null,'',t<r.last);
   if(!r.serial)add('bookmark');else add('remove');
   add('back',w('library'));
   v.note=!eligible?w('terminal'):r.legacy?w('legacy'):w('begin')+' '+w('ratesHint')
 }
 if(b.notice)v.note=w(b.notice);
 return v
}
const hint=k=>['neutral','locked','declined','invalid'].includes(k);
