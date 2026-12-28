import { words20 } from './i18n/canvas20.js';
// Four-second stick forecast. Pure flight copy in orbit_core.cpp. The page
// places future station coordinates on the station as drawn at this instant.
import { AUTO } from './core.js';
import { add, sub, scale, cross, three } from './frames.js';

export function forecast(c,h) {
  if(!c.m._oc_preview || c.s.auto!==AUTO.off || c.s.crashed || c.guard?.flying)return null;
  const i=c.m._oc_preview(h.pitch,h.roll,h.yaw,h.throttle,h.tx,h.ty,h.tz,h.gear?1:0,h.brake)/8;
  if(!i)return null;
  const heap=c.m.HEAPF64,n=heap[i];
  if(!Number.isInteger(n)||n<2||n>41)return null;
  const raw=heap.slice(i+2,i+2+n*3);
  return raw.every(Number.isFinite)?{ring:!!heap[i+1],raw,n,time:c.s.t}:null;
}

export function framePoints(record,s){
  const {ring,raw,n}=record;
  const X=[s.ringRefE,s.ringRefN,s.ringRefU],Y=[s.ringAxE,s.ringAxN,s.ringAxU];
  const Z=cross(X,Y),O=[s.ringE,s.ringN,s.ringU];
  const points=[];
  for(let i=0;i<n;i++){
    const a=raw[3*i],b=raw[3*i+1],c=raw[3*i+2];
    points.push(ring?add(O,add(scale(X,a),add(scale(Y,b),scale(Z,c)))):[a,b,c]);
  }
  return points;
}

// Apply the camera matrix after subtracting the eye at double precision.
// Clip line segments to the frustum *before* perspective division.
export function projected(a,b,width,height){
  let from=0,to=1;
  for(const [i,sign] of [[0,1],[0,-1],[1,1],[1,-1],[2,0]]){
    const p=a[2]+sign*a[i]-(sign===0 ? .35 : 0),q=b[2]+sign*b[i]-(sign===0 ? .35 : 0);
    if(p<0&&q<0)return null;
    if(p<0)from=Math.max(from,p/(p-q));
    if(q<0)to=Math.min(to,p/(p-q));
    if(from>=to)return null;
  }
  const at=t=>{
    const z=a[2]+t*(b[2]-a[2]);
    return [width*.5*(1+(a[0]+t*(b[0]-a[0]))/z),height*.5*(1-(a[1]+t*(b[1]-a[1]))/z)];
  };
  return [at(from),at(to),to===1];
}
export function localScreen(ctx,p){
  const [x,y,z]=three(sub(p,ctx.cam)),v=ctx.camera.matrixWorldInverse.elements;
  const m=ctx.camera.projectionMatrix.elements;
  return [(v[0]*x+v[4]*y+v[8]*z)*m[0],(v[1]*x+v[5]*y+v[9]*z)*m[5],-(v[2]*x+v[6]*y+v[10]*z)];
}

export const flightPath={
  name:'flight-path',
  init(ctx){
    ctx.flightPath=this;
    const g=document.querySelector('#buttons [data-group="view"]');
    this.btn=document.createElement('button');this.btn.type='button';this.btn.id='btn-path';
    this.btn.dataset.key='⇧P';this.btn.dataset.cmd='flight-path';this.btn.textContent='PATH';
    this.btn.title='Estimated path for held inputs · Shift+P';
    this.btn.addEventListener('click',e=>{e.stopPropagation();if(e.detail)this.btn.blur();ctx.command('flight-path')});
    g?.append(this.btn);
    this.el=document.createElement('canvas');this.el.id='held-path';this.el.setAttribute('aria-hidden','true');
    this.el.style.cssText='position:absolute;inset:0;width:100%;height:100%;pointer-events:none';
    const style=document.createElement('style');
    style.textContent='body:is(.filming,.walking,.first,.replaying,.impact,.clear) #held-path,body:has(#scenes.shown,#sticks.shown,#help.shown) #held-path{display:none}#buttons #btn-path[aria-pressed=true]{color:#99f6ee;border-color:#78ecde}';
    document.head.append(style);document.querySelector('#hud').prepend(this.el);
    this.g=this.el.getContext('2d');this.set(['1','on','true'].includes(new URLSearchParams(location.search).get('path')));
  },
  set(on){this.on=!!on;this.record=null;this.el.hidden=true;this.btn.setAttribute('aria-pressed',String(this.on));},
  command(c,ctx){
    if(c==='flight-path'){
      this.set(!this.on);ctx.say(this.on?'Path on · Up to 4 s at held inputs in manual flight':'Path off');return true;
    }
    if(c==='reset'||c.startsWith('scene-')||c.startsWith('tour')||c==='menu'||c==='walk'){this.record=null;this.el.hidden=true}
    return false;
  },
  update(ctx){
    if(!this.on)return;
    const {core:c,s}=ctx,h=ctx.input.hands;
    if(ctx.xr?.active||ctx.front?.first||ctx.cinema?.playing||ctx.replay?.playing||ctx.autoland?.film?.on||
       ctx.cityGuard?.active||ctx.cityGuard?.hit||ctx.cruise?.active||ctx.loopPractice?.ready||ctx.padGuide?.ready||
       ctx.walk?.v?.on||s.crashed||s.auto!==AUTO.off||c.guard?.flying||c.deck?.onDeck||s.onGround||c.dock?.docked){
      this.el.hidden=true;this.record=null;return;
    }
    const signature=[h.pitch,h.roll,h.yaw,h.throttle,h.tx,h.ty,h.tz,h.gear,h.brake,s.sas,c.tv?.on,c.tv?.hands,c.ringAir?.wind];
    const prev=this.record;
    if(!prev||prev.time>s.t||s.t-prev.time>=.0799||signature.some((v,i)=>this.last[i]!==v)){
      this.record=forecast(c,h);this.last=signature;
    }
    const rec=this.record;
    if(!rec){this.el.hidden=true;return;}
    const points=framePoints(rec,s);
    const w=innerWidth,H=innerHeight,dpr=Math.min(2,devicePixelRatio||1);
    const W=Math.round(w*dpr),height=Math.round(H*dpr);
    if(this.el.width!==W||this.el.height!==height){this.el.width=W;this.el.height=height;}
    const g=this.g;g.setTransform(dpr,0,0,dpr,0,0);g.clearRect(0,0,w,H);
    const delay=Math.max(0,s.t-rec.time),start=Math.floor(delay*10)+1;
    // Interpolate only the displayed polyline. Never write into flight data.
    const line=[localScreen(ctx,ctx.P),...points.slice(start).map(p=>localScreen(ctx,p))];
    let visible=0,fromNose=0;
    g.lineCap='round';g.textAlign='center';g.font='600 11px ui-monospace,Consolas,monospace';
    for(let i=1;i<line.length;i++){
      const f=projected(line[i-1],line[i],w,H);
      if(!f)continue;
      const [a,b,end]=f,dx=b[0]-a[0],dy=b[1]-a[1],length=Math.hypot(dx,dy);
      if(!Number.isFinite(length)||length<.01)continue;
      fromNose+=length;
      const knot=i+start-1;
      if(knot<3)continue;
      visible++;
      const pulse=knot%10===0;
      const alpha=.94-.32*knot/40;
      g.beginPath();g.moveTo(...a);g.lineTo(...b);
      g.lineWidth=5;g.strokeStyle='rgba(3,24,35,.42)';g.stroke();
      g.lineWidth=2.3;g.strokeStyle='rgba(117,251,237,'+alpha+')';g.stroke();
      if(pulse&&end && b[0]>22 && b[0]<w-22 && b[1]>28 && b[1]<H-32){
        g.save();g.translate(...b);g.rotate(Math.atan2(dy,dx));
        g.beginPath();g.moveTo(-4,-6);g.lineTo(3,0);g.lineTo(-4,6);
        g.lineWidth=4;g.strokeStyle='#0a2838';g.stroke();g.lineWidth=2;g.strokeStyle='#bdfff5';g.stroke();g.restore();
        const label=Math.round(knot*.1)+' s';
        if(fromNose>38){
          const x=Math.round(b[0]),y=Math.round(b[1]+20);
          g.fillStyle='rgba(7,24,38,.84)';g.beginPath();g.roundRect(x-16,y-11,32,16,4);g.fill();
          g.fillStyle='#c4fff7';words20(g,'fillText',label,x,y+1);fromNose=0;
        }
      }
    }
    this.el.hidden=!visible;this.segments=visible;
  }
};
