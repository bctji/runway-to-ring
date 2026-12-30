import {w31} from './words31.js';
import {ink20} from './xr-text20.js';
import {drawEntry20,replayEntry20} from './xr-language20.js';
// Presentation only. A single texture is shared by both headset eyes.
// Only the recorded video's time is shown here. The live flight is paused. MIT.
import {reviewTargets, reviewPanel} from './xr-review-ui09.js';

const ink='#f6fbff',dark='#061621',mint='#76ead6',blue='#78caff',amber='#ffce70',red='#ff9b85';
const muted='#bbd4e2',dim='#84a0b3',line='#476578';
const mono='Consolas,"Roboto Mono",monospace',sans='Arial,sans-serif';
const clean=v=>String(v??'').replace(/[\x00-\x1f\x7f]+/g,' ').replace(/\s+/g,' ').trim().slice(0,120);
const colorFor=c=>/impact|collision|crash/i.test(c)?red:/stop|park|land/i.test(c)?mint:/bookmark/i.test(c)?blue:amber;
const clamp=(n,a,b)=>Math.min(b,Math.max(a,n));
const durationOf=v=>Number.isFinite(v.duration)?Math.max(0,v.duration):0;
const elapsedOf=v=>Number.isFinite(v.at)?clamp(v.at,0,durationOf(v)):0;
const rateOf=v=>[.25,.5,1,2,4].includes(v.rate)?v.rate+'×':'—';
export function clipTime09(t,fine=true) {
  if(!Number.isFinite(t)||t<0)return '—';
  const ticks=fine?Math.round(t*10):Math.floor(t)*10;
  const minutes=Math.floor(ticks/600),s=String(Math.floor(ticks/10)%60).padStart(2,'0');
  return minutes+':'+s+(fine?'.'+ticks%10:'');
}
function text(g,s,x,y,size,color,max,align='left',font=sans,weight=600){
  g.font=weight+' '+size+'px '+font;g.textAlign=align;g.textBaseline='middle';g.fillStyle=color;
  ink20(g,s,x,y,max);
}
function fit(g,s,x,y,size,col,max,weight=600){
  text(g,clean(s),x,y,size,col,max,'left',sans,weight);
}
function rect(g,x,y,w,h,color,border=null,rad=12){
  g.beginPath();g.roundRect(x,y,w,h,rad);
  if(color){g.fillStyle=color;g.fill();}
  if(border){g.strokeStyle=border;g.lineWidth=2.5;g.stroke();}
}
function rule(g,x,y,x2,y2,col,width=2){
  g.strokeStyle=col;g.lineWidth=width;g.beginPath();g.moveTo(x,y);g.lineTo(x2,y2);g.stroke();
}
function dot(g,x,y,r,col){
  g.beginPath();g.arc(x,y,r,0,2*Math.PI);g.fillStyle=col;g.fill();
}
function playGlyph(g,x,y,col,paused=true){
  if(!paused) {
    for(const sign of [-1,1])rect(g,x+sign*8-4,y-14,8,28,col,null,2);
  } else {
    g.beginPath();g.moveTo(x-9,y-15);g.lineTo(x+14,y);g.lineTo(x-9,y+15);g.closePath();
    g.fillStyle=col;g.fill();
  }
}
function card(g,w,h) {
  const grad=g.createLinearGradient(0,0,w,h);
  grad.addColorStop(0,'#122f44');grad.addColorStop(.55,'#071826');grad.addColorStop(1,'#10273b');
  rect(g,2,2,w-4,h-4,grad,'#648499',26);
}
function key(g,r,label,hover,accent=false,short=''){
  const hot=r.enabled && r.id===hover;
  const bg=!r.enabled?'#0b1f2c':hot?amber:accent?mint:'#1c394f';
  const fg=!r.enabled?dim:hot||accent?dark:ink;
  rect(g,r.x,r.y,r.w,r.h,bg,!r.enabled?'#2c4554':hot?amber:accent?mint:'#54738a',14);
  const y=r.y+r.h/2;
  if(short){
    const size=short.length>1?60:43;
    rect(g,r.x+17,y-22,size,44,hot?'#f9e1a5':'#0b2233',null,9);
    text(g,short,r.x+17+size/2,y+1,25,hot?dark:blue,size-4,'center',mono,700);
    const avail=r.w-size-42;
    text(g,label,r.x+size+26+avail/2,y+1,28,fg,avail,'center',sans,700);
  } else {
    text(g,label,r.x+r.w/2,y+1,28,fg,r.w-24,'center',sans,700);
  }
}
function clips(g,v,targets,hover){
  const items=(v.items||[]).slice(0,6);
  card(g,1440,1024);
  rect(g,38,39,71,65,'#103d48',mint,14);
  playGlyph(g,72,71,mint);
  text(g,v.more?'Black box 3D':'Black box',133,72,50,ink,296,'left',sans,700);
  if(v.more)key(g,targets.at(-1),v.page===1?'First six':'More clips',hover);
  else text(g,'FLIGHT PAUSED',978,71,26,muted,229,'right',mono);
  key(g,targets[0],'Return to seat',hover,false,'B');
  rule(g,39,140,1401,140,line);
  if(!items.length){
    rect(g,76,230,1288,532,'#0c2232',line,24);
    rect(g,659,331,122,89,'#14384d',blue,16);
    playGlyph(g,720,376,blue);
    text(g,v.notice?clean(v.notice):'No recordings yet',720,505,41,ink,1140,'center');
    text(g,'Choose Bookmark from the seat panel to save a flight.',720,579,31,muted,1140,'center');
  }else{
    for(const [x,name] of [[70,'EVENT'],[332,'FLIGHT'],[819,'RECORDED'],[1169,'LENGTH']])
      text(g,name,x,172,23,muted,260,'left',mono);
    for(const [i,item] of items.entries()){
      const row=targets[i+1],y=row.y+row.h/2;
      const cause=clean(item?.cause)||'Recording';
      const title=clean(item?.title)||'Flight '+(i+1);
      const hot=hover===row.id&&row.enabled, selected=v.selected===i;
      const col=row.enabled?colorFor(cause):dim;
      const bg=hot?'#27425b':selected?'#123747':row.enabled?'#123046':'#0c1d2a';
      rect(g,row.x,row.y,row.w,row.h,bg,hot?amber:selected?mint:row.enabled?'#3c637d':'#203b4c',15);
      rect(g,51,y-30,6,60,hot?amber:col,null,3);
      fit(g,cause.toUpperCase(),75,y,26,col,230,700);
      fit(g,title,332,y,32,row.enabled?ink:dim,461,700);
      fit(g,item?.when||'—',819,y,26,row.enabled?muted:dim,319);
      text(g,row.enabled?clipTime09(item.duration):'Unavailable',1169,y,28,row.enabled?ink:dim,188,'left',row.enabled?mono:sans);
      if(row.enabled){
        dot(g,1350,y,28,hot?amber:'#235069');
        playGlyph(g,1349,y,hot?dark:ink);
      }
    }
  }
  rule(g,39,892,1401,892,line);
  const msg=!items.length?'Press B to return to the paused seat.':
    clean(v.notice) || (!targets.some(t=>t.enabled&&t.id.startsWith('clip-'))?
      'No playable clips on this page.':'Choose a recording with the index trigger. Playback opens paused.');
  fit(g,msg,41,929,29,v.notice&&items.length?amber:ink,v.box31?947:1357);
  if(v.box31)key(g,targets.find(t=>t.id==='history31'),w31('history'),hover,true);
  text(g,'A   Play / pause      X   Change view      Left stick   Seek      Right stick click   Controls      Y   Recenter',41,978,25,muted,v.box31?952:1357);
}

function small(g,v,t,hover){
  const hot=hover===t.id,fg=hot?dark:ink;
  const y=t.y+t.h/2;
  rect(g,t.x,t.y,t.w,t.h,hot?amber:'rgba(5,18,29,.94)',hot?amber:line,24);
  text(g,v.paused?'REPLAY PAUSED':'REPLAY',t.x+25,y,25,hot?dark:mint,208,'left',mono,700);
  text(g,clipTime09(elapsedOf(v),false)+' / '+clipTime09(durationOf(v),false),t.x+252,y,27,fg,201,'left',mono);
  rule(g,t.x+462,t.y+22,t.x+462,t.y+t.h-22,hot?dark:line);
  text(g,'R3   Controls',t.x+588,y,27,fg,214,'center');
}

function film(g,v,targets,hover,fraction){
  if(v.controls===false){small(g,v,targets[0],hover);return;}
  const [back,seat,seek,reset,play,slower,faster,angle,hide]=targets;
  card(g,1440,336);
  const state=v.paused?'PAUSED':'PLAYING';
  const branch=targets.find(t=>t.id==='history31');
  if(branch){
    key(g,branch,w31('branch'),hover,true);
    fit(g,v.title||v.items?.[v.selected]?.title||'Recorded flight',344,31,28,ink,224);
    text(g,'REPLAY  /  '+state,456,64,22,mint,224,'center',mono);
  }else{
    rect(g,28,22,292,48,'#143c49',null,10);
    text(g,'REPLAY  /  '+state,174,47,25,mint,273,'center',mono,700);
    fit(g,v.title||v.items?.[v.selected]?.title||'Recorded flight',345,47,33,ink,v.paused?228:508,700);
  }
  fit(g,v.notice||v.reading||'Left stick to seek    ·    Y to pause and recenter',35,branch?100:90,branch?24:26,v.notice?amber:muted,v.paused?537:818);
  key(g,back,'Recordings',hover);
  key(g,seat,'To seat',hover,false,'B');
  const duration=durationOf(v),at=elapsedOf(v);
  const center=seek.y+seek.h/2;
  const active=hover==='seek' && Number.isFinite(fraction);
  const pos=seek.x+seek.w*(duration?at/duration:0);
  if(active)rect(g,seek.x-18,seek.y+9,seek.w+36,seek.h-18,'#2e3e43',null,18);
  rule(g,seek.x,center,seek.x+seek.w,center,'#38566b',12);
  for(let i=1;i<20;i++){
    const x=seek.x+i*seek.w/20,major=!(i%5);
    rule(g,x,center+(major?12:10),x,center+(major?22:15),major?muted:line,major?3:2);
  }
  if(pos>seek.x)rule(g,seek.x,center,pos,center,mint,10);
  dot(g,pos,center,16,dark);dot(g,pos,center,12,ink);
  if(active)dot(g,seek.x+seek.w*clamp(fraction,0,1),center,11,amber);
  text(g,clipTime09(active?duration*clamp(fraction,0,1):at),30,center,29,active?amber:ink,111,'left',mono);
  text(g,clipTime09(duration),1410,center,29,muted,111,'right',mono);
  key(g,reset,'Restart',hover);
  const hot=play.id===hover;
  rect(g,play.x,play.y,play.w,play.h,hot?amber:mint,null,15);
  playGlyph(g,play.x+39,play.y+play.h/2,dark,!!v.paused);
  text(g,v.paused?'A   Play':'A   Pause',play.x+134,play.y+play.h/2,30,dark,157,'center',sans,700);
  key(g,slower,'Slower',hover);
  text(g,rateOf(v),680,262,29,ink,101,'center',mono,700);
  key(g,faster,'Faster',hover);
  key(g,angle,clean(v.angle)||'View',hover,false,'X');
  key(g,hide,'Hide',hover,false,'R3');
}

export function drawReview09(g,view,hover=view.hover,fraction=null) {
  const plane=reviewPanel(view);
  if(!plane)return;
  g.clearRect(0,0,plane.pixelsX,plane.pixelsY);
  g.lineCap=g.lineJoin='round';
  const targets=reviewTargets(view);
  if(view.mode==='list')clips(g,view,targets,hover);
  else film(g,view,targets,hover,fraction);
  drawEntry20(g,replayEntry20(view),hover==='language-open');
}
