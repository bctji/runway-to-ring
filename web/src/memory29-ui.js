// The menu, wrist and keys all dispatch the same observer commands.
import {w29 as w,location29} from './words29.js';
import {shortTime28 as time,words28} from './words28.js';
import {speech27} from './words27.js';
import {w24} from './district24-words.js';

const button=(key,info='',disabled=false,chosen=false,title=w(key))=>({id:'m29-'+key,info,disabled,chosen,title});
const blank=i=>({id:'a28-preview-'+i,disabled:true,title:''});
const tick=n=>'T+'+time(n*.02);
export function menu29(h,f){
 const m=h.ctx.mem29;
 if(!m||!h.active)return f;
 const {viewer:v,b,a}=m,active=b?.active,list=f.buttons,vr=f.hd;
 const touch=!vr&&!!(h.ctx.front?.touch||h.ctx.hud?.touch);
 const compareHint=w(vr?'wrist':touch?'touch':'desk');
 const raw=(id,title,disabled=false)=>({id,title,disabled});
 const enter=raw(vr?'leave':'enter',w24(vr?'leave':'enter'),!vr&&(!h.ctx.xr?.button||h.ctx.xr.button.disabled));
 if(v){
   f.paused=false;f.primary=f.trip=null;f.flyby=f.model='';
   f.district=w(v.then?'then':'now')+'   /   '+location29(v.row.memory);
   f.info=[w('view'),v.scene.offset?w('position')+' '+v.scene.offset+' m':'',v.then?v.scene.duration?
     (v.playing?'▶  ':'Ⅱ  ')+(v.at-v.scene.mark).toFixed(1)+' s':w('shotOnly'):w('today')].filter(Boolean).join('   ·   ');
   f.note=v.suspended?w('stale'):w(m.issue);
   f.help=compareHint+(vr&&m.canStay()?'  ·  '+w('rightStick'):vr&&v.scene.duration?'  ·  '+w('leftStick'):'');
   f.mode=w('view');f.clock=time(v.at);f.memory29=true;
   return f
 }
 if(!h.paused){
   if(active)f.district=active.name+'  /  '+f.district;
   if(h.area.pc&&h.area.s.desktop.app==='album')f.help=(vr?'LT':'G')+'   '+w('family')+'   ·   '+f.help;
   return f
 }
 if(h.tab==='memory29'){
   const item=m.list[m.slot],r=m.row;
   f.trip=null;f.note=m.pending?w('working'):w(m.issue);f.album=true;f.district=w('title');
   f.help=w(vr?'headset':'key');f.info=w('protected');
   list.splice(1,list.length,button('back','',false,false,active?w('dispatch'):w('back')),button('slots','',false,m.page==='slots'),enter,raw('language',w24('language')));
   if(m.page==='slots'){
     f.district=w('slots');f.heading=item?item.name+'   /   '+(m.slot+1)+' · '+m.list.length:w('empty');
     f.help=w('protected');
     if(active)list[2]=button('original','',false,true);
     if(!item){f.help=w('none');return f}
     if(m.ask){
       f.heading=w('ask')+'   ·   '+item.name;list.push(button('cancel','',false,true),button('confirm',item.name));return f
     }
     list.push(button('previous','',m.list.length<2),button('resume',tick(item.tick),!!active||!['flying','parked'].includes(item.status),true),
       button('next','',m.list.length<2),button('remove',item.name,active?.id===item.id));
     if(item.status==='ended')f.info=f.help=w('aboard');
     if(item.status==='invalid')f.info=f.help=w('invalid');
     return f
   }
   if(!r||r.id!==m.photoId){f.heading=w('changed');return f}
   f.heading=r.name;f.preview28=r.id;f.photoText=[location29(r.memory), 'T+'+time(r.seconds)].filter(Boolean).join('   /   ');
   const busy=!!m.pending||a.busy;
   if(m.page==='branch'){
     const point=m.points[m.choice];
     if(m.editing&&!vr){
       f.edit28='branch';f.heading=w('custom');f.preview28=null;return f
     }
     f.heading=w('early');f.help=w('protected');
     list.push(blank(0),blank(1),button('choice',w(point.key)+'  ·  '+tick(point.tick),busy||m.points.length<2),
       blank(2),blank(3),button('name',m.title,busy),button('open','',false,false,w('details')),button('start',m.title,busy||!b.canStart,true));
     if(!vr)list.push(button('type','',busy,false,w('custom')));
     return f
   }
   const missing=busy||!r.memory;
   const lead=r.memory?.lead;
   const timing=Number.isFinite(lead)&&lead>0&&lead<6.02?'−'+lead.toFixed(1)+' s   ·   '+w('record'):w('shotOnly');
   f.info=w(vr?'headset':'key');f.help=r.memory?compareHint:w('old');
   list.push(blank(0),blank(1),button('visit',w('today'),missing),
     blank(2),blank(3),button('relive',timing,missing,true));
   if(m.points.length)list.push(button('branch',w(m.points[0].key),busy||!b.canStart,true));
   if(a.linkedFilm&&!a.gated&&!h.area.inLift)list.push(raw('m29-film',words28('revisit')));
   return f
 }
 if(a.on&&a.page==='photo'&&!a.confirm&&!a.edit&&!a.large){
   if(m.staged)f.district=w('title');
   if(m.row){
     list[1]=button('open',w('title'),a.busy,true);
     const tag=location29(m.row.memory);
     if(tag)f.photoText=tag+'   /   T+'+time(m.row.seconds)
   }else f.help=w(vr?'guideXR':touch?'tapCamera':'guide');
   list[4]=button('slots');
   if(!m.row&&list.length<17)list.push(enter);
   return f
 }
 if(h.tab==='dispatch27'||h.tab==='observerTab'&&h.ctx.ferry27?.gate){
   if(active?.finished){
     f.district=w('ready');f.heading=active.name;f.info=f.help=w('aboard');f.note='';f.trip=null;
     list.splice(1,list.length,button('original','',false,true),button('slots'),raw('cancel27',w24('menu')),enter);
     list[0].disabled=true;return f
   }
   if(active){
     f.district=active.name;
     if(active.doorway)f.note=speech27('doorway');
     list[1]=button('original','',h.ctx.ferry27.rebuilding,true);
     list[2]=button('slots')
   }else if(list.length<17)list.push(button('slots'));
   if(m.issue)f.note=w(m.issue)
 }
 return f
}
export const style29=`
#district24 .d24-actions .mem29{display:flex;flex-wrap:wrap;gap:5px;justify-content:flex-end}
#district24[data-observer] .d24-actions>:not(.mem29){display:none!important}
#district24 .d24-actions .mem29 button[data-home24="m29-toggle"],#district24 .d24-panel article button[data-home24="m29-start"],#district24 .d24-actions .mem29 button[data-home24="m29-continue"]{background:#9cead4;color:#062635}
#district24 article[data-album] button[data-home24="m29-start"] small{color:#16394a}
#district24 [data-home24="m29-confirm"]{border-color:var(--honey);color:var(--honey)}
#district24 .d24-actions .mem29 button{padding:7px 11px;min-height:38px}
@media(max-width:680px){
 #district24[data-observer] .d24-id{max-width:47vw}
 #district24 .d24-actions .mem29 button{font-size:12px;min-height:32px}
}
`;
const actions=['toggle','play','restart','mark','stay','continue','leave','pc'];
export const controls29='<div class="mem29" hidden>'+actions.map(k=>'<button type="button" hidden data-home24="m29-'+k+'"></button>').join('')+'</div>';
export function paint29(h,e,a){
 const m=h.ctx.mem29,v=m?.viewer,p=e.querySelector('.mem29');
 const pc=h.area.pc&&h.area.s.desktop.app==='album'&&!m?.b?.active;
 e.toggleAttribute('data-observer',!!v);
 p.hidden=!pc&&!v;if(p.hidden)return;
 const labels=v?{toggle:!v.suspended&&w(v.then?'now':'then'),play:!v.suspended&&v.then&&v.scene.duration&&w(v.playing?'pause':'play'),
   restart:!v.suspended&&v.scene.duration&&w('restart'),mark:!v.suspended&&v.scene.duration&&w('mark'),
   stay:!v.suspended&&m.canStay()&&w('stay'),continue:v.suspended&&w24('resume'),leave:w('leave')}:{pc:w('family')};
 for(let i=0;i<actions.length;i++){
   const label=labels[actions[i]],node=p.children[i];
   node.hidden=!label;if(label&&node.textContent!==label)node.textContent=label
 }
}
