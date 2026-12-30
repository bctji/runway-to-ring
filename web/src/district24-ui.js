// The same labelled positions and command gates drive both eyes, touch
// and mouse. The headset shows an instrument attached to the user’s hand.
import {style30,buttons30,panel30,live30,sheet30} from './gallery30.js';
import {menu29,paint29,style29,controls29} from './memory29-ui.js';
import {speech27} from './words27.js';
import {albumMenu28,paint28,panel28,sheet28,cameraKeys28,style28} from './album28-ui.js';
import {menu27} from './board27.js';
import {panel27,style27,show27} from './pool27-display.js';
import * as T from 'three';
import {HomeControls24,tileHome24,tabs24,pointHome24} from './district24-controls.js';
import {PANEL} from './xr-seat.js';
import {frame21} from './moon-ui21-xr.js';
import {WalkHands11} from './xr-walk-hands11.js';
import {w24 as w} from './district24-words.js';
import {locale} from './i18n/registry.js';
import {homeTheme24} from './district24-style.js';
const mix=(...p)=>p.filter(Boolean).join('  ·  ');
const n=(s,d=0)=>Number.isFinite(s)?s.toFixed(d):'—';
const pad=t=>String(Math.floor(t)).padStart(2,'0');
const clock=t=>pad(t/60%60)+':'+pad(t%60);
const label=(e,v)=>{if(e.textContent!==v)e.textContent=v};
export function desk24(h,lock=''){
 const a=h.area,xr=h.ctx.xr,hd=xr?.active,s=a.s,m=s.model,q=h.pass,act=a.actions(),record=q.items[h.track];
 const district=w(a.home?'address':'riviera');
 const mode=a.pc?w('desk'):a.rc?w('radio'):a.sleeping?w('bed'):a.inLift?w('ride'):a.swimming>.26?w('swim'):a.home?w(a.sheltered?'inside':'walk'):w(s.hotel.level);
 const id=(cmd,title,info='',disabled=false,chosen=false)=>({id:cmd,title:title||w(cmd),info,disabled,chosen});
 const options=act.filter(k=>!['desktop','release','land','auto'].includes(k)).slice(0,3);
 const meaning=k=>k==='bed'&&a.sleeping?w('wake'):w(k);
 const action=k=>id(k,meaning(k),Object.hasOwn(s.house.doors,k)?w(s.house.doors[k]?'close':'open'):'');
 const buttons=[id('resume','B   '+w('resume')), ...tabs24.map(t=>id(t,'','',false,t===h.tab))];
 const spot=k=>id('go-'+k,w(k),w('sight'),a.inLift||a.sleeping);
 const note=lock?w(lock):h.note?w(h.note):'';
 const indicator=m.mode==='hit'?w('hit'):m.stalled?w('stalled'):m.low?w('low'):m.edge?w('range'):w(m.phase);
 const model=mix(indicator,n(m.speed,1)+' m/s',n(m.agl,1)+' m',n(100*m.charge)+'%');
 const sound=!!h.ctx.sound?.on;
 const passMode=w(q.mode==='demo'?'show':q.mode),eta=q.eta;
 const flyby=!q.playing?'':mix(passMode,q.wait?w('scheduled')+' '+n(q.wait)+' s':eta>0?w('pass')+' '+n(eta,1)+' s':
     q.shocks.length?w('boom')+' '+q.shocks.length:w('sky'));
 const guide=h.ctx.journey26?.inDistrict(h);
 const info=mix(mode,flyby||guide||((a.rc||a.home&&m.mode!=='bench')?model:''));
 let help=w(a.pc?hd?'deskXR':'deskHint':a.rc?hd?'flightXR':'flightHint':hd?'footXR':'footHint');
 if(a.swimming>.3)help=w(hd?'splash':'splashDesk');
 let heading=w('welcome');
 switch(h.tab){
   case 'radioTab':
    heading=model;
    buttons.push(id('demo','',w('cruise')),id('launch','',w('pilot')),id(a.rc?'release':'rc'),
      id('auto','',m.auto?w('on'):w('off'),m.mode!=='air'),id('land','',w('auto'),m.mode!=='air'),id('cut'),
      id('retrieve','',n(100*m.charge)+'%'),id('reset',w('field'),w('ready')),spot('field'));
    if(!a.home){for(const b of buttons.slice(5))b.disabled=true;buttons.at(-1).disabled=false}
    break;
   case 'observerTab':
    heading=flyby||w('soundHint');
    buttons.push(id('show','','Mach 1.26'),id('delay','','+'+h.delay+' s'),id('audio',w(sound?'audio':'muted')),
      id('original','',record?.title||w('none'),!record),id('local','',record?.title||w('none'),!record),
      id('next','',record?(h.track+1)+' / '+q.items.length:w('none'),q.items.length<2),
      id('pause',w(q.paused?'unpause':'pause'),clock(Math.max(0,q.at)),!q.playing),id('end','','',!q.playing),id('hide'));
    break;
   case 'settingsTab':
    heading=h.lastSaved?w('saved'):w('unsaved');
    buttons.push(id('language'),id('audio',w(sound?'audio':'muted')),id('turn','',h.smooth?'∿':'30°'),id('center','','',!hd),
      id(hd?'leave':'enter','','',!hd&&(!xr?.button||xr.button.disabled)),id('hide'),
      id('water','',w(s.water?'on':'off')),id('exit',w(h.foot?'exit':'cockpit')));
    if(a.pc)buttons.push(id('power'),id('leaveDesk'));
    break;
   default:
    heading=a.pc?w('desk'):act.length?w('nearTitle'):w('choose');
    if(a.pc)buttons.push(id('power'),id('leaveDesk'));
    else if(a.rc)buttons.push(id('release'),id('land'),id('auto'));
    else buttons.push(...options.map(action));
    buttons.push(...['street','porch','lounge','study','field','roof','pool','suite'].map(spot));
    if(!a.pc&&buttons.length<16)buttons.push(id('train',w('train'),w('streetTrain'),a.inLift||a.sleeping));
    if(buttons.length<17)buttons.push(id('exit',w(h.foot?'exit':'cockpit')));
 }
 const primary=a.pc?'ok':a.rc?'release':act[0]||'menu';
 return menu29(h,albumMenu28(h,menu27(h,{buttons,district,mode,info,heading,help,clock:clock(s.time),note,model,flyby,
    primary:primary==='menu'?null:meaning(primary),sound,hd,lang:locale(),active:h.active,paused:h.paused})))
}
function make(group,width,height,x,y,z,w,h){
 const canvas=document.createElement('canvas');canvas.width=width;canvas.height=height;
 const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;
 const mesh=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map,transparent:true,depthWrite:false,toneMapped:false}));
 mesh.position.set(x,y,z);group.add(mesh);
 return {g:canvas.getContext('2d'),map,mesh}
}
const gold='#ffd190',ice='#9cead4',paper='#eff9ff',blue='#aac6d8',navy='#071b2b';
function box(g,x,y,w,h,f,r=19){
 g.fillStyle=f;g.beginPath();g.roundRect(x,y,w,h,r);g.fill()
}
function write(g,str,x,y,size,colour,max,mono=false){
 g.fillStyle=colour;g.font='650 '+size+'px '+(mono?'Consolas,':'')+'"Segoe UI","Ring CJK",sans-serif';
 g.textBaseline='middle';g.textAlign='left';g.fillText(str,x,y,max)
}
function sheet(g,a,hot){
 g.clearRect(0,0,1440,1024);box(g,2,3,1436,1017,navy,39);box(g,39,41,7,97,ice,3);
 write(g,a.district,73,64,46,ice,810);write(g,a.clock,889,64,38,paper,180,true);
 write(g,a.note||a.heading,73,117,29,gold,999);
 for(const [i,k] of a.buttons.entries()){
   const t=tileHome24(i),on=hot.includes(k.id)&&!k.disabled,col=on?gold:k.chosen?'#237365':k.disabled?'#122839':'#183c51';
   box(g,t.x,t.y,t.w,t.h,col,14);
   write(g,k.title,t.x+22,t.y+t.h*(k.info?.35:.5),i?33:32,on?navy:k.disabled&&!k.id?.startsWith('log-row-')?'#829eae':paper,t.w-44);
   if(k.info)write(g,k.info,t.x+22,t.y+t.h*.716,25,on?navy:blue,t.w-44)
 }
 write(g,a.help,48,922,29,blue,1336);
 write(g,a.info,48,978,30,ice,1336)
}
class Glass24{
 constructor(group){
   this.group=group;this.hands=new WalkHands11(group);
   const p=PANEL;this.frame=new T.Group();group.add(this.frame);
   this.panel=make(this.frame,p.pixelsX,p.pixelsY,p.x,p.y,p.z,p.width,p.height);
   this.bar=make(group,1080,112,0,-.462,-1.2,1.15,.119)
 }
 draw(h,a,controls){
   const x=h.ctx.xr;
   this.panel.mesh.visible=this.frame.visible=a.paused;
   this.bar.mesh.visible=!a.paused&&!h.hidden&&(!h.area.pc||!!a.note);
   const hits={},hot=[];
   if(a.paused){
     const f=controls.frame??=frame21(x);
     this.frame.position.fromArray(f?.pos||[0,0,0]);this.frame.rotation.y=-(f?.yaw||0);
     for(const k of ['left','right']){
       const hit=hits[k]=pointHome24(x[k],f,a.buttons);if(hit?.id)hot.push(hit.id)
     }
     const key=JSON.stringify([a,hot,h.album?.card?.id]);
     if(this.key!==key){sheet(this.panel.g,a,hot);sheet28(this.panel.g,a,h.album);sheet30(this.panel.g,a,h.ctx.gallery30);this.panel.map.needsUpdate=true;this.key=key}
   }
   this.hands.draw(x,a.paused?'pause':'walk',hits);
   const sig=[a.trip?.state,a.trip?.range,a.trip?.eta,a.trip?.cue,a.trip?.feed,a.trip?.speed,a.lang,a.info,a.note,a.primary,a.clock,a.help,a.district].join('/');
   if(sig===this.sig)return;
   this.sig=sig;
   const wrist=this.hands.g,c=h.area.s;
   const m=a.trip;
   if(m&&!m.suppressed&&!h.area.pc&&!h.area.rc){
     box(wrist,0,0,512,320,navy);write(wrist,'01   /   '+m.state,21,49,33,ice,468);
     write(wrist,m.clock,22,126,56,gold,285,true);write(wrist,m.speed,351,125,38,paper,142,true);
     write(wrist,m.range+'    '+m.fuel,24,193,32,paper,463,true);
     write(wrist,m.cue,24,259,32,m.aim?gold:blue,459);this.hands.map.needsUpdate=true;
     const g=this.bar.g;g.clearRect(0,0,1080,112);box(g,0,0,1080,112,'rgba(4,20,33,.93)');
     write(g,a.note||m.issue||[m.feed?'◉  01':m.state,m.cue,m.aim?m.range:m.ready?m.hint:m.status].filter((s,i,a)=>s&&a.indexOf(s)===i).join('   /   '),29,32,31,ice,1001);
     write(g,[a.primary?'A  '+a.primary:'','R3  '+m.view,'B  '+w('menu')].filter(Boolean).join('     '),29,80,29,paper,1003);
     this.bar.map.needsUpdate=true;return
   }
   box(wrist,0,0,512,320,navy);write(wrist,a.district,21,49,39,ice,471);write(wrist,a.clock,22,126,66,gold,295,true);
   write(wrist,n(c.model.charge*100)+'%',340,128,42,paper,149,true);
   write(wrist,a.mode,25,202,38,blue,460);write(wrist,a.flyby||a.model,25,271,29,paper,466);this.hands.map.needsUpdate=true;
   const g=this.bar.g;g.clearRect(0,0,1080,112);box(g,0,0,1080,112,'rgba(4,20,33,.93)');
   write(g,a.note||a.info,29,32,31,ice,999);
   write(g,a.primary?'A   '+a.primary+'    /    B   '+w('menu'):a.help,29,80,29,paper,1003);
   this.bar.map.needsUpdate=true
 }
 dispose(){
   const all=new Set();this.group.traverse(o=>{if(o.geometry)all.add(o.geometry);if(o.material){all.add(o.material);if(o.material.map)all.add(o.material.map)}});
   for(const x of all)x.dispose();this.group.clear()
 }
}
const b=(k,text='')=>'<button type="button" data-home24="'+k+'">'+text+'</button>';
const d=(k,text)=>'<button type="button" data-press="'+k+'">'+text+'</button>';
const ctrl=(u,l,b,r)=>'<div class="d24-keys">'+d(u,'▲')+d(l,'◀')+d(b,'▼')+d(r,'▶')+'</div>';
export class DistrictUI24{
 constructor(host){
  const el=this.el=document.createElement('div');this.group=new T.Group();this.host=host;
  el.id='district24';el.setAttribute('data-i18n-skip','');
  el.innerHTML='<style>'+homeTheme24+style27+style28+style29+style30+'</style><div class="d24-live"><div class="d24-id"><strong></strong><span></span></div><div class="d24-actions">'+
   b('enter')+b('audio')+b('use')+b('menu')+cameraKeys28+controls29+'<button type="button" class="time30" data-home24="p30-timeline" hidden></button></div><div class="notice28" role="status" hidden></div>'+panel27+buttons30+'<p></p><div class="d24-touch">'+ctrl('KeyW','KeyA','KeyS','KeyD')+
   '<div>'+d('KeyR','R')+d('KeyF','F')+'</div>'+ctrl('ArrowUp','ArrowLeft','ArrowDown','ArrowRight')+'</div></div>'+
   '<div class="d24-panel"><article><header><div><small></small><h2></h2></div>'+b('resume')+'</header><nav></nav><h3></h3><main></main><footer></footer></article></div>';
  // Cold entry builds the shared Ring before drawing the first
  // property view. Keep unpopulated buttons out of that interval.
  el.setAttribute('aria-busy','true');
  this.opening=document.createElement('div');this.opening.className='opening27';
  this.opening.setAttribute('role','status');
  const heading=document.createElement('strong'),line=document.createElement('span');
  const calling=host.ctx.ferry27?.active;
  heading.textContent=calling?speech27('title'):w(host.area.home?'homestead':'riviera');
  line.textContent=speech27(calling?'readyPool':'readySite');
  this.opening.append(heading,line);el.append(this.opening);
  document.body.classList.add('district24');document.body.append(el);this.controls=new HomeControls24(host,el)
 }
 reset(){this.controls.reset();this.last=''}
 fields(){const f=desk24(this.host,this.controls.lock);return this.host.ctx.gallery30?.menu(f)??f}
 read(now){return this.controls.read(now,this.fields().buttons)}
 draw(host,camera,time,a){
   const e=this.el,x=k=>e.querySelector(k),set=(selector,value)=>label(x(selector),value);
   if(this.opening){this.opening.remove();this.opening=null;e.removeAttribute('aria-busy')}
   e.hidden=!!a.hd;
   show27(e,host,a,camera);
   if(a.hd){
    this.glass??=new Glass24(this.group);
    this.glass.draw(host,a,this.controls);return
   }
   paint28(host,e,a);paint29(host,e,a);live30(e,host,a);
   x('.d24-live').hidden=a.paused||host.hidden;
   x('.d24-panel').hidden=!a.paused;
   if(a.paused){
     const sig=JSON.stringify([a.buttons,a.lang,a.edit28,a.preview28,a.photoText,a.timeline30,a.ver30,a.pair30,a.flip30,host.album?.card?.id]);
     if(this.last!==sig){
       const sections=[x('nav'),x('main')];sections.forEach(el=>el.replaceChildren());
       for(const [i,k] of a.buttons.entries()){
         let item;
         if(i===0)item=x('header button');
         else{item=document.createElement('button');item.type='button';item.dataset.home24=k.id;sections[+(i>4)].append(item)}
         item.textContent=k.title;item.disabled=!!k.disabled;
         if(k.info){const sub=document.createElement('small');sub.textContent=k.info;item.append(sub)}
         item.className=k.chosen?'chosen':''
       }
       if(a.album)panel28(host,sections[1],a);
       panel30(host,sections[1],a);
       this.last=sig;
     }
     set('header small',(a.album?'ZERO-ONE    /    31':'HOMESTEAD   /   '+a.clock));set('h2',a.district);set('h3',a.note||a.heading);set('footer',a.help);return
   }
   const live='.d24-live ';
   set(live+'strong',a.district);set(live+'span',a.info);
   const key=k=>x(live+'[data-home24="'+k+'"]');
   const vr=host.ctx.xr;
   key('enter').hidden=!host.through26||!vr?.button||vr.button.disabled||vr.busy||vr.active;
   label(key('enter'),w('enter'));
   label(key('audio'),w(a.sound?'audio':'muted'));label(key('menu'),'B   '+w('menu'));
   key('use').hidden=!a.primary||!!(a.trip?.primary&&a.primary===a.trip.primary);
   if(a.primary)label(key('use'),(host.area.pc?'↵  ':'E   ')+a.primary);
   set(live+'p',a.note||a.help)
 }
 dispose(){this.controls.dispose();this.el.remove();document.body.classList.remove('district24');this.glass?.dispose()}
}
