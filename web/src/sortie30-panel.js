import {w30 as w,clock30} from './words30.js';
import {w24} from './district24-words.js';
import {w29} from './words29.js';
import {locale} from './i18n/registry.js';
import {pilotOwns} from './xr-pilot08.js';
import {tile} from './xr-seat.js';
import {fit28} from './camera28.js';
import {stylePilot30} from './sortie30-style.js';

const rounded=x=>Number.isFinite(x)?Math.round(x).toLocaleString(locale()):'—';
const as=(n,d=1)=>Number.isFinite(n)?n.toFixed(d):'—';
const when=t=>'T+'+clock30(t);
const stateLabel=state=>w(state==='crashed'?'flightEnd':state==='parked'?'parked':'live');
function options(host){
 const p=host.p,c=host.c,r=host.camera,x=c.xr,s=c.s,hd=x?.active;
 const entries=new Map(),manual=pilotOwns(c),blocked=p.done||!manual;
 const item=(n,id,label=w(id)||w29(id),info='',disabled=false,chosen=false)=>
   entries.set(n,{id,label,info,disabled:disabled||host.busy,chosen});
 const mode=(n,id,on)=>item(n,id,w(id),w(on?'on':'off'),p.done,!!on);
 const active=host.page;
 if(active==='retry'||active==='discard'){
   item(3,'cancel',w29('cancel'),'',false,true);
   const target=host.retry==='guard'?p.guardTick-50:host.retry?p.tick-50*host.retry:p.at;
   if(active==='retry')item(4,'confirm',w('confirm'),when(Math.max(p.at,target)));
   else item(4,'discard');
   return entries
 }
 item(0,'fly',w(p.tick===p.at?'fly':'resume'),'',p.done||!p.remaining,true);
 item(28,'compare',w('compare'),r?.available?w(r.inFrame?'framed':'miss'):'',!r?.available,!!r?.available);
 item(27,'return');
 item(30,'view',w('view'),w(c.VIEWS[c.state.view]==='chase'?'chase':'cockpit'));
 if(hd){item(1,'center',w24('center'));item(2,'exit',w24('leave'))}
 else{
   item(1,'language',w24('language'));
   if(x?.button&&!x.button.disabled)item(2,'enter',w24('enter'))
 }
 if(!p.done)item(3,'seat',w('seat'),'',false,active==='seat');
 item(4,'results',w('results'),'',false,active==='results');
 item(5,'recover',w('recover'),'',!p.canRetry,active==='recover');
 item(6,'speed',w('rates'),host.rate+'×',p.done);
 if(active==='seat'&&!p.done){
   item(7,'crew',s.auto?w('take'):w('auto'),s.auto?(hd?'A':c.front?.touch?'':w('spaceKey')):'',false,!!s.auto);
   item(8,'gear',w('gear'),w(c.input.hands.gear?'down':'up'),blocked);
   mode(9,'guard',c.core.guard?.on);item(10,'brake',w('brake'),w(c.input.hands.brake?'on':'off'),blocked);
   item(11,'hold');item(12,'sas5',w('deck'),'',false,s.sas===5);
   item(13,'autoland');item(14,'approach');
   mode(15,'tv',c.core.tv?.on);mode(16,'hands',c.core.tv?.hands);
   item(17,'full',w('powerUp'),'',blocked);item(18,'cut',w('cut'),'',blocked)
 }else if(active==='recover'){
   const dt=p.tick-p.at;
   item(7,'retry-0',w('startOver'),when(p.at));
   for(const [j,k] of [5,30,120].entries())item(8+j,'retry-'+k,'−'+k+' s',when(Math.max(p.at,p.tick-k*50)),dt<k*50);
   item(11,'retry-guard',w('guardLast'),p.guardTick==null?'':when(Math.max(p.at,p.guardTick-50)),p.guardTick==null);
   if(p.retryGuard)for(const [j,k] of [5,30,120].entries())item(12+j,'armed-'+k,w('protect'),'−'+k+' s',dt<k*50)
 }
 if(r?.error)item(19,'savePhoto');
 if(['storage','checkpoint','changed','invalid'].includes(p.issue))item(20,'discard');
 if(hd)item(21,'language',w24('language'));
 item(22,'sound',w24(c.sound?.on?'audio':'muted'));
 return entries
}

export function report30(p){
 const now=p.summary(),last=p.previous;
 const rows=[
   [w('flight'),q=>stateLabel(q.status)],
   [w('clockLabel'),q=>when(q.tick)],
   [w('used'),q=>as(q.burn,2)+' kg'],
   [w('highest'),q=>as(q.maxG,2)+' g'],
   [w('safety'),q=>String(q.guardCount||0)],
   [w('nearest'),q=>Number.isFinite(q.minClearance)&&q.minClearance<100000?as(q.minClearance)+' m':'—']
 ];
 return rows.map(([key,value])=>[key,value(now),last?value(last):''])
}

export function status30(host){
 const p=host.p,r=host.camera,c=host.c,t=p.tick,ac=c.core,active=ac.guard?.flying||c.cityGuard?.active;
 const left=p.shot-t,remaining=left>0;
 const label=remaining?p.done?w('unexposed'):w('shutterSoon')+'   −'+clock30(left):
   r?.available?w(r.inFrame?'framed':'miss'):r?.pending?w('saving'):r?.error?w('shotFail'):p.done?w('unexposed'):w('captured');
 const brakeHint=ac.deck?.onDeck&&ac.ground17?.reason===5&&!p.done;
 const source=brakeHint?w(c.xr?.active?'brakeHintXR':c.front?.touch?'brakeTouch':'brakeHint'):active?w('guardFly'):!ac.guard?.on?w('guardOff'):c.s.auto?w('auto'):w('guardOn');
 const outcome=p.guardTrial&&host.page==='results'?w('trial'):p.done?stateLabel(p.status):p.tick===p.at?w('ready'):p.paused?w('paused'):w('live');
 const note=host.note||r?.error||p.issue;
 const problem=note==='full'?w('fullLog'):w(note)||w29(note);
 const controls=w(c.xr?.active?'grip':c.front?.touch?'touch':'keys');
 const explanation=host.page==='retry'?w(host.withGuard?'protectHelp':'replaceHelp'):host.page==='discard'?w('discarding'):
    host.page==='results'?w(p.guardCount?'lessonGuard':p.status==='crashed'?'lessonCrash':r?.available?r.inFrame?'lessonShot':'lessonClear':'inProgress'):
    host.page==='recover'?w('replaceHelp'):!ac.guard?.on?w('rearm'):p.at===0&&t<800?w('flyHint'):
    c.s.sas===5?w('holdHint'):w('inProgress');
 return {label,source,outcome,controls,problem,explanation,brakeHint,now:when(t),fuel:rounded(c.s.prop)+' kg',
   power:Math.round((c.s.auto?c.s.throttle:c.input.hands.throttle)*100)+'%',active,remaining}
}

const node=(tag,cl,text)=>{
 const el=document.createElement(tag);if(cl)el.className=cl;if(text)el.textContent=text;return el
};
const set=(e,s)=>{if(e.textContent!==s)e.textContent=s};
export class FlightPanel30{
 constructor(host){
   this.host=host;
   const el=this.el=node('section');el.id='sortie30';el.hidden=true;el.setAttribute('data-i18n-skip','');
   const style=node('style','',stylePilot30);document.head.append(style);
   const bar=this.bar=node('div','live30');
   this.tag=node('span');this.blink=node('i');
   const pause=node('button');pause.dataset.pilot30='pause';this.stop=pause;
   bar.append(this.blink,this.tag,pause);
   const card=this.card=node('article');card.setAttribute('role','dialog');card.setAttribute('aria-modal','true');
   this.name=node('h2');this.top=node('header');this.head=node('small');
   this.top.append(this.head,this.name);
   this.summary=node('div','strip30');this.summary.append(node('div'),node('div'),node('div'));
   this.deck=node('div','board30');
   this.tools=node('div','tools30');this.message=node('p','tip30');this.message.setAttribute('aria-live','polite');
   this.keys=node('footer');this.picture=node('canvas');this.picture.width=548;this.picture.height=262;
   this.photo=node('figure');this.caption=node('figcaption');this.photo.append(this.picture,this.caption);
   this.score=node('div','report30');this.main=node('div','primary30');
   card.append(this.top,this.photo,this.summary,this.message,this.main,this.tools,this.score,this.deck,this.keys);
   el.append(bar,card);document.body.append(el);
   el.addEventListener('pointerdown',event=>event.stopPropagation());
   el.addEventListener('click',event=>{
     const button=event.target.closest('button');if(!button||button.disabled||!host.running||host.c.xr.active)return;
     event.stopPropagation();button.blur();host.action(button.dataset.pilot30)
   })
 }
 enter(){
   this.last=null;
   const g=this.picture.getContext('2d');g.clearRect(0,0,this.picture.width,this.picture.height);
   if(this.host.preview)fit28(g,this.host.preview,0,0,this.picture.width,this.picture.height);
   this.card.scrollTop=0;this.show()
 }
 hide(){this.el.hidden=true;this.card.hidden=true;this.bar.hidden=true;this.last=null}
 show(){this.last=null;this.paint(0)}
 tiles(){return options(this.host)}
 labelXR(){
   const info=status30(this.host);
   return info.active||info.brakeHint?info.source:info.problem||info.label
 }
 paint(now){
   const h=this.host,p=h.p,c=h.c;
   const paused=p.paused||p.done,el=this.el;
   document.body.classList.toggle('stop30',paused);el.hidden=!!c.xr.active;
   if(el.hidden)return;
   const info=status30(h);
   this.card.hidden=!paused;this.bar.hidden=paused;
   if(!paused){
     set(this.stop,(c.front?.touch?'':'Esc  ·  ')+w('pause'));
     set(this.tag,[info.source,info.label,h.rate+'×'].join('    /    '));
     this.bar.classList.toggle('caught',!info.remaining);this.bar.classList.toggle('warning',!!info.active);return
   }
   const options=this.tiles(),state=JSON.stringify([locale(),h.page,h.busy,...options.values(),info,p.attempt]);
   if(this.last===state)return;
   this.last=state;
   this.card.setAttribute('lang',locale());
   this.card.setAttribute('aria-label',info.outcome);
   const brand=p.active.name+'   /   '+w('attempt')+' '+p.attempt;
   set(this.head,'01    /    '+brand);
   set(this.name,h.page==='retry'?w(h.withGuard?'protect':'replace'):h.page==='discard'?w('discarding'):info.outcome);
   set(this.caption,info.label);
   this.photo.hidden=!h.preview||h.page==='results'||h.page==='recover';
   const arr=[[w('clockLabel'),info.now],[w('fuel'),info.fuel],[w(c.s.auto?'drive':'lever'),info.power]];
   for(let j=0;j<3;j++)this.summary.children[j].replaceChildren(node('small','',arr[j][0]),node('strong','',arr[j][1]));
   set(this.message,h.busy?w('saving'):info.problem||info.explanation);
   this.message.classList.toggle('problem',!!info.problem);
   this.deck.replaceChildren();this.tools.replaceChildren();this.main.replaceChildren();this.score.replaceChildren();
   for(const [i,item]of options){
     const btn=node('button','',item.label);btn.type='button';btn.dataset.pilot30=item.id;
     btn.disabled=item.disabled;btn.classList.toggle('chosen',item.chosen);
     if(item.info)btn.append(node('small','',item.info));
     const slot=i===0||i===28||i===27||i===30?this.main:i>=3&&i<=6?this.tools:this.deck;
     slot.append(btn)
   }
   this.score.hidden=h.page!=='results';
   if(!this.score.hidden){
     const table=node('table');const before=p.previous;
     const head=node('tr');head.append(node('th','',w('results')),node('th','',w('now')));
     if(before)head.append(node('th','',w('previous')));table.append(head);
     for(const [key,value,last] of report30(p)){
       const row=node('tr');row.append(node('th','',key),node('td','',value));
       if(before)row.append(node('td','',last));table.append(row)
     }
     this.score.append(table)
   }
   set(this.keys,info.source+'    /    '+(p.f.d?.tower?.cleared?w('hubPermit')+'    /    ':'')+info.controls)
 }
 xr(panel,x){
   const h=this.host,p=h.p,u=status30(h),g=panel.menu.g;
   const hover=[x.left?.hit?.index,x.right?.hit?.index],buttons=this.tiles();
   const sig=JSON.stringify([p.active.id,p.attempt,u,hover,...buttons.values(),locale(),h.page,h.note]);
   if(panel.mode==='pilot30'&&panel.key===sig)return;
   panel.mode='pilot30';panel.key=sig;
   const ink='#eff9ff',amber='#ffcb83',mint='#a2f5df',night='#061928';
   const box=(x,y,w,h,r,c)=>{g.fillStyle=c;g.beginPath();g.roundRect(x,y,w,h,r);g.fill()};
   const text=(s,x,y,width,size=29,col=ink)=>{
     g.fillStyle=col;g.textAlign='left';g.textBaseline='middle';
     g.font='650 '+size+'px "Segoe UI","Ring CJK",sans-serif';g.fillText(s,x,y,width)
   };
   g.clearRect(0,0,1440,1024);box(1,1,1438,1022,34,night);
   text('01   /   '+p.active.name+'    ·    '+u.outcome,42,57,760,42,mint);
   text(u.label,828,57,576,36,amber);
   text([u.now,u.fuel,u.power,u.source,w('attempt')+' '+p.attempt].join('    /    '),42,223,1340,26,mint);
   for(const [i,d] of buttons){
     const b=tile(i),focus=!d.disabled&&hover.includes(i);
     box(b.x,b.y,b.w,b.h,13,focus?amber:d.disabled?'#112839':d.chosen?'#196756':'#173d53');
     text(d.label,b.x+16,b.y+b.h*(d.info?.34:.5),b.w-32,i<3||i>26?26:30,focus?night:d.disabled?'#8196a3':ink);
     if(d.info)text(d.info,b.x+16,b.y+b.h*.74,b.w-32,23,focus?night:'#bcdae6')
   }
   if(h.page==='results'){
     const lines=[[w('results'),w('now'),p.previous?w('previous'):''],...report30(p)];
     for(let i=0;i<lines.length;i++)for(let j=0;j<3;j++)
       text(lines[i][j],52+j*442,368+i*50,426,29,i===0?amber:j===1?mint:ink)
   }
   if(h.page==='retry'||h.page==='discard'){
     text(w(h.page==='retry'?h.withGuard?'protect':'replace':'discarding'),52,449,1325,40,amber)
   }else if(h.preview)fit28(g,h.preview,1068,757,334,139);
   text(u.problem||u.explanation,42,923,1344,28,amber);text(u.controls,42,982,1344,29,mint);
   panel.menu.map.needsUpdate=true
 }
}
