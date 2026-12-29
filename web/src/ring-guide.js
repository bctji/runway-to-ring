// The atlas belongs to the player. It never pops up on a hover or controller axis.
// The track and station spacing are derived from the same coordinates as the city.
import { DISTRICTS, CIRCUIT, delta, districtAt, sectorAt } from './districts.js';
const ns='http://www.w3.org/2000/svg';
const polar=(angle,r)=>[200+r*Math.sin(angle),200-r*Math.cos(angle)];
const bearing=s=>s*Math.PI*2/CIRCUIT;
const index=d=>DISTRICTS.indexOf(d);
const arc=(angle,end,r)=>{
 const [x,y]=polar(angle,r),[u,v]=polar(end,r);
 return 'M'+x+' '+y+' A'+r+','+r+' 0 0 1 '+u+' '+v;
};
const pressed=(node,on)=>node.setAttribute('aria-pressed',String(on));
const n2=i=>('0'+(i+1)).slice(-2);
function element(tag,parent,attr,txt){
  const n=document.createElementNS(ns,tag);parent.append(n);
  for(const [key,v] of Object.entries(attr))n.setAttribute(key,v);
  if(txt)n.textContent=txt;
  return n;
}

export class RingGuide {
  constructor(ctx){
    this.ctx=ctx;
    const box=this.box=document.createElement('dialog');
    box.id='city-guide';box.setAttribute('aria-labelledby','city-title');
    box.innerHTML='<header><div><small>ZERO-ONE &nbsp; / &nbsp; CITY GUIDE</small><h2 id="city-title">Explore the Ring</h2></div><button class="close" aria-label="Close guide">×</button></header>'+
     '<main><div class="atlas"><svg viewBox="0 0 400 400" aria-hidden="true"></svg><div class="pin"><b></b><span></span></div></div><div class="list"></div></main>'+
     '<footer><span></span><button class="stroll">Walk from Pad 2</button><button class="go"></button></footer>';
    document.body.append(box);
    const get=k=>box.querySelector(k),svg=get('svg');
    const ring=(r,color,width,dots='none')=>element('circle',svg,{cx:200,cy:200,r,fill:'none',stroke:color,'stroke-width':width,'stroke-dasharray':dots});
    ring(156,'#627387',.8);ring(109,'#52647a',1,'2 5');ring(83,'#2e4557',1);
    ring(165,'#879aab',6,'1 10.519');
    for(let i=0;i<6;i++)element('path',svg,{d:'M'+polar(i*Math.PI/3,89).join(' ')+' L'+polar(i*Math.PI/3,144).join(' '),stroke:'#516373','stroke-width':2});
    this.station=DISTRICTS.map((d,i)=>{
      const a=bearing(d.s),prev=DISTRICTS[(i+7)%8],next=DISTRICTS[(i+1)%8];
      const g=element('g',svg,{'data-stop':d.id});
      const from=a+bearing(delta(prev.s,d.s))/2,to=a+bearing(delta(next.s,d.s))/2;
      element('path',g,{d:arc(from+.015,to-.015,133),fill:'none',stroke:d.color,'stroke-width':24,'stroke-opacity':.26});
      element('path',g,{d:arc(from+.015,to-.015,148),fill:'none',stroke:d.color,'stroke-width':3});
      const [x,y]=polar(a,133),[u,v]=polar(a,182);
      element('circle',g,{cx:x,cy:y,r:5,fill:d.color});
      element('text',g,{x:u,y:v+5,fill:d.color,'text-anchor':'middle'},n2(i));
      g.addEventListener('click',()=>this.choose(d));
      const b=document.createElement('button');b.dataset.place=d.id;
      b.style.setProperty('--zone',d.color);
      b.innerHTML='<span>'+n2(i)+'</span><div><b>'+d.name+'</b><small>'+d.about+'</small></div><i>›</i>';
      b.addEventListener('click',()=>this.choose(d));
      get('.list').append(b);return {g,b};
    });
    get('.close').onclick=()=>this.close();
    get('.stroll').onclick=()=>this.openWalk();
    get('.go').onclick=()=>this.go();
    box.addEventListener('cancel',e=>{e.preventDefault();this.close();});
    box.addEventListener('click',e=>{if(e.target===box)this.close()});
    this.trigger=document.getElementById('open-atlas');
    this.line=document.getElementById('ring-line');
    this.line.onclick=()=>{this.line.blur(); if(ctx.walk.ringLine.active)this.ride('skip');else this.show();};
    this.trigger.disabled=false;
    this.trigger.addEventListener('click',e=>{e.preventDefault();e.stopPropagation();this.show()});
    // Capture before the normal key handlers on the window. Always return
    // keyboard ownership when the dialog closes, including Escape.
    window.addEventListener('keydown',e=>{
      if(e.ctrlKey||e.altKey||e.metaKey||ctx.xr?.active)return;
      if(this.box.open){
        e.stopImmediatePropagation();
        if(e.key==='Escape'){e.preventDefault();this.close();}
        if(e.key.startsWith('Arrow')){
          e.preventDefault();
          this.choose(DISTRICTS[(index(this.chosen)+(['ArrowDown','ArrowRight'].includes(e.key)?1:7))%8]);
          this.station[index(this.chosen)].b.focus();
        }
        return;
      }
      if(!ctx.walk?.v.on||ctx.walk.v.readingOn||ctx.front.help.classList.contains('shown'))return;
      const line=ctx.walk.ringLine;
      if(line?.active && ['Enter','Escape'].includes(e.key)){
        e.preventDefault();e.stopImmediatePropagation();
        if(!e.repeat)this.ride(e.key==='Enter'?'skip':'cancel');
      }else if(e.key.toLowerCase()==='t'&&!e.repeat&&!line?.active){
        e.preventDefault();e.stopImmediatePropagation();this.show();
      }
    },true);
  }

  choose(d){
    this.chosen=d;
    const box=this.box;
    this.station.forEach(({g,b},i)=>{
      const hot=d===DISTRICTS[i];
      pressed(b,hot);g.classList.toggle('on',hot);
    });
    box.style.setProperty('--focus',d.color);
    box.querySelector('.pin b').textContent=d.name;
    box.querySelector('.pin span').textContent='KM '+(d.s/1000).toFixed(1)+'  /  31.4';
    box.querySelector('.go').textContent=this.foot?'Ride to '+d.name:'Cruise by '+d.name;
    box.querySelector('footer span').textContent=this.foot?'Select a stop · Enter skips the ride':this.ctx.cruise?.active?'Starts a fresh cruise':'Choose where to start a low pass';
  }
  show(){
    const c=this.ctx,v=c.walk.v;
    if(this.box.open||c.ferry27?.gate||c.xr?.active||v.readingOn||c.cruise?.seeking||c.journey26?.busy||c.home24?.active)return;
    this.foot=!!v.on;
    if(this.foot&&!c.walk.ringLine)return;
    if(document.pointerLockElement)document.exitPointerLock();
    this.clock=this.foot?v:c.state;
    this.rate=this.clock.warp;this.clock.warp=0;
    c.input.commands.length=0;c.input.held.clear();
    this.box.querySelector('h2').textContent=this.foot?'Ring Line':'Explore the Ring';
    this.box.querySelector('.stroll').hidden=this.foot;
    this.choose(this.foot?districtAt(v.core.o.s):c.cruise?.active?districtAt(sectorAt(c.core.deck)):DISTRICTS[1]);
    this.box.showModal();
    this.station[index(this.chosen)].b.focus({preventScroll:true});
  }
  close(){
    if(!this.box.open)return;
    this.clock.warp=this.rate;
    this.clock.debt=0;
    const c=this.ctx;
    c.state.last=performance.now();
    this.box.close();
    this.trigger.blur();
    c.input.commands.length=0;c.input.held.clear();
    if(c.cruise?.active)c.cruise.show(true);
  }
  openWalk(){
    const c=this.ctx;
    this.close();
    if(c.cruise.active)c.cruise.leave();
    c.command('scene-deck');
    c.command('walk');
  }
  ride(what){
    const c=this.ctx,walk=c.walk;
    const r=walk.ringLine[what](walk.v,this.chosen?.id);
    if(r?.message){c.say(r.message);walk.v.sayUntil=performance.now()+3500;}
    walk.v.hudNext=0;walk.v.pressed.clear();
    c.input.commands.length=0;c.input.held.clear();
  }
  go(){
    const d=this.chosen,c=this.ctx;
    this.close();
    if(this.foot){this.ride('board');return;}
    if(c.cruise.active)c.cruise.leave();
    c.cruise.enter(d);
  }
}
