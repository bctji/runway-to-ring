// Shared wording, indications and choices for desktop, touch and the wrist.
import {speech27 as w,clock27} from './words27.js';
import {w24} from './district24-words.js';
import {locale} from './i18n/registry.js';

const {abs,round,floor,max,min}=Math;
export const distance27=r=>!Number.isFinite(r)?'—':r>999?((r/1000).toFixed(r<15000?1:0)+' km'):round(r)+' m';
const timeOf=t=>'T+'+clock27(t);
const title=k=>w(k==='fuel'?'nofuel':k)||'—';
export function model27(f){
  if(!f?.active)return null;
  const d=f.d,c=d.core,t=c.s.t,plan=d.plan,b=f.beacon,q=b?.track;
  const hasFlight=!d.ready&&!f.rebuilding;
  const late=d.pilot.aborting||d.events.some(e=>e.kind==='hold');
  const incoming=hasFlight&&d.authority&&!late;
  const aim=incoming&&t>=plan.look&&t<=plan.end;
  const seen=!!q?.visible&&q.range<13000;
  const pass=t<=plan.pass&&!d.pilot.passed;
  const waves=incoming&&f.returns;
  const listening=!!waves?.listening;
  const pulse=b?.shocks?.at(-1);
  const impact=pulse&&t>=pulse.at&&t-pulse.at<3.5?
    (pulse.at>plan.end?w('back27'):w('wave27'))+(pulse.kind==='tail'&&b.shocks.at(-2)?.kind==='nose'&&pulse.at-b.shocks.at(-2).at<.8?'  ·  '+w('pair27'):''):'';
  const time=waves?waves.start:pass?plan.pass:plan.touch;
  const label=f.rebuilding?w('rebuilding'):f.settled?w('own'):d.ready?w('before'):
    d.failed?title(d.issue):late?w('coast'):aim?w('aim'):listening?w('listenNow'):waves?w('window27'):w(pass?'passIn':'touchIn');
  const clock=clock27(t);
  const eta=f.rebuilding?round(100*round(t*50)/max(1,f.rebuild.state.tick))+'%':
    !incoming||aim||listening?'':clock27(Math.ceil(max(0,time-t)));
  const bearing=q&&Number.isFinite(q.bearing)?String(round(q.bearing)%360).padStart(3,'0')+'°':'—';
  const turn=q&&Number.isFinite(q.turn)?q.turn:0,tilt=q&&Number.isFinite(q.tilt)?q.tilt:0;
  const arrows=(abs(turn)>5?(turn>0?'→':'←')+' '+round(abs(turn))+'°':'')+
    (abs(tilt)>4?' '+(tilt>0?'↑':'↓')+' '+round(abs(tilt))+'°':'')||'◎ '+w('ahead');
  const delay=b?.sound?.delay;
  const state=f.rebuilding?w('rebuilding'):w(d.phase)||w('pilot');
  const distance=distance27(q?.range??c.s.ringRange),fuel=round(c.s.prop)+' kg';
  const cue=impact?impact:aim&&seen?arrows:label+(eta?'  '+eta:'');
  const elev=Number.isFinite(q?.elevation)?round(q.elevation)+'°':'—';
  const outside=aim&&!q?.delay&&!b?.sound?.voices?.length;
  const sub=seen&&q.range<4000?bearing+'  /  '+elev:
    c.s.ringRange<17000?w('range')+' '+distance:w('altitude')+' '+distance27(max(0,c.s.alt));
  const audio=Number.isFinite(delay)?w('delay')+' '+delay.toFixed(2)+' s':outside?w('outside'):'';
  const reason=f.reason||d.tower.reason||f.ledger.issue;
  const stage=d.parked?5:d.pilot.contact?4:d.pilot.cleared?3:d.tower.transfer?2:d.tower.runwayClear||c.s.t>20?1:0;
  const main=f.mainAct,wide=f.zoom;
  const view=f.feed?w(f.ctx.home24?.area?.s.location==='riviera'?'poolView':'localView'):w('camera27');
  const primary=main==='camera27'?view:main==='follow27'?f.ctx.xr?.active?w(f.focus?'plain27':'locator27'):w(f.follow?'release27':'follow27'):
     main==='wait27'&&waves?w('listenWait'):main==='wait27'&&!pass?w('approachWait'):w(main);
  const key=main==='camera27'?'V':main==='follow27'?'L':'E';
  const tower=d.tower.arrival;
  const status=f.rebuilding?w('rebuilding'):f.settled?w('parked'):tower==='lost'?w('clearance'):tower==='hold'?title(d.tower.reason):
    d.tower.protected?w('atc-corridor'):tower==='cleared'?w('atc-final'):d.tower.transfer?w('atc-request'):
    d.tower.runwayClear?w('runway-clear'):!d.ready?w('runway'):w('ready');
  return {impact,listening,time:t,routes:f.routes,route:f.route,height:distance27(max(0,c.s.alt)),recovering:f.rebuilding,clock,eta,label,cue,state,range:distance,fuel,sub,turn,tilt,bearing,elev,arrows,aim,seen,
    phase:d.phase,speed:f.rate+'×',stage,primary,main,key,view,status,audio,show:f.focus,zoom:wide,following:f.follow,issue:reason?title(reason):'',
    hint:w(f.route),queued:f.prompt==='previous',ready:d.ready,parked:f.settled,feed:f.feed,failed:d.failed,
    key27:d.id,lang:locale(),suppressed:!!f.ctx.home24?.pass?.playing}
}

export function menu27(h,fields){
  const f=h.ctx.ferry27,tab=h.tab,buttons=fields.buttons;
  const button=(id,name=w(id),info='',disabled=false,chosen=false)=>({id,title:name,info,disabled,chosen});
  if(!f)return fields;
  if(!f.active){
    if(tab==='observerTab'&&f.safeStart)buttons.push(button('new27',w('new27'),w('title')));
    else if(tab==='confirm27'&&f.safeStart){
      fields.heading=w('newInfo');
      buttons.splice(5,buttons.length,button('new27',w('begin'),w('title')),button('resume','B   '+w24('resume')))
    }
    return fields
  }
  const q=fields.trip=model27(f);
  const blocked=f.gate,observer=buttons.find(b=>b.id==='observerTab');
  if(observer&&blocked){observer.title=w('section');observer.chosen=['dispatch27','log27','end27'].includes(tab)}
  for(const b of buttons){
    if(f.rebuilding&&['homeTab','radioTab','settingsTab'].includes(b.id))b.disabled=true;
    if(b.id==='train'){b.title=w('walkToLine');b.info=w24('lobby')}
    if(blocked&&['show','original','local','demo','launch','rc','bed','pc'].includes(b.id))b.disabled=true;
    if(b.id==='exit'&&(blocked||!h.foot))b.title=w(f.ready||f.d.failed?'exit':'cancel27')
  }
  if(f.active&&!h.paused&&(!fields.primary||f.feed||h.area.swimming>.3)&&!h.area.pc&&!h.area.rc){
    if(q.primary)fields.primary=q.primary;
  }
  if(!h.paused){
    if(q.feed){fields.district=w('feed27');fields.info=w('pilot');fields.help=w('feedHelp')}
    else if(h.area.swimming>.1&&!fields.hd)fields.help=w('help');
    return fields
  }
  if(tab==='end27'||tab==='dispatch27'||tab==='log27'||tab==='observerTab'&&blocked){
    buttons.splice(5);
    fields.district=w('title');
    fields.info=q.issue||[q.status,q.fuel,q.speed].join('   ·   ');
    fields.help=[q.state,timeOf(q.time),q.cue].join('   ·   ');
    fields.clock=q.clock;
    fields.heading=q.issue||q.hint;
    const back=button('dispatch27'),log=button('report27'),exit=button('cancel27',w(f.d.failed||f.ready?'exit':'cancel27'));
    if(tab==='end27'){
      fields.heading=w('end');
      buttons.push(button('leave27',w('exit')),back,button('resume',w24('resume')));
      fields.help=f.ledger.issue||f.ready||f.d.failed?w('notice'):w('keep');
    }else if(tab==='log27'){
      const all=f.d.events.filter(e=>w(e.kind));
      const pages=Math.max(1,Math.ceil(all.length/9)),page=Math.min(pages-1,f.logPage||0);
      fields.heading=w('log')+'   ·   '+(pages-page)+' / '+pages;
      const end=all.length-page*9;
      for(const [i,e] of all.slice(Math.max(0,end-9),end).entries()){
        const when=clock27(e.tick/50)+'.'+String((e.tick%50)*2).padStart(2,'0');
        buttons.push(button('log-row-'+i,w(e.kind),when+'    '+round(e.prop)+' kg',true))
      }
      buttons.push(button('older27',w('older27'),'',page===pages-1),back,button('newer27',w('newer27'),'',page===0));
    }else if(f.rebuilding){
      buttons.push(button('resume',w24('resume'),q.eta),exit)
    }else if(f.prompt==='replace'&&f.ready){
      fields.heading=w('replace');
      buttons.push(button('replace27'));
      if(f.ledger.open)buttons.push(button('resume27'));
      buttons.push(button('confirm27'))
    }else{
      if(f.ready){
        if(f.ledger.open)buttons.push(button('resume27',w('resume27'),f.ledger.open.away?w('doorway'):timeOf(f.ledger.open.state.tick*.02)));
        buttons.push(button('call27',w('call27'),w('ready'),!!f.d.pilot.fail),button('route27',q.hint,w(f.nextRoute)))
      }else if(f.airborne){
        buttons.push(button(q.main,q.primary,q.cue),button('rate27',w('rate27'),q.speed))
      }
      if(!f.d.failed){
        if(q.main!=='camera27')buttons.push(button('camera27',q.view,w('live'),h.area.pc||h.area.rc));
        if(!q.feed&&!h.ctx.xr?.active&&q.main!=='scope27')buttons.push(button('scope27',w(f.zoom?'wide':'scope27')));
        if(!h.area.inLift&&!h.area.sleeping)buttons.push(button('go-pool',w24('pool')),button('go-roof',w24('roof')));
      }
      buttons.push(log,button('audio',w24(h.ctx.sound?.on?'audio':'muted')),exit);
      if(!h.area.inLift&&!h.area.sleeping)buttons.push(button('train',w('walkToLine'),w24('lobby')))
    }
  }
  return fields
}
