// Seat-relative service desk and scanner. One eye-independent instrument
// update per frame. The host applies the per-eye projection afterwards.
import * as T from 'three';
import {PANEL,inSeat,pointing} from './xr-seat.js';
import {tracked} from './xr-pilot08.js';
import {WalkHands11} from './xr-walk-hands11.js';
import {ink20} from './xr-text20.js';
import {point25} from './advice25-ui-controls.js';

const dark='#061723',glass='#102e40',edge='#456678',ink='#f0f7fb',white='#fff9ea',aqua='#85ecd8',
 amber='#ffcd80',warn='#ffad94',quiet='#b2cbd8',muted='#90a9ba';
const colours={good:aqua,warn,watch:amber,muted,neutral:ink};
const sans='"Segoe UI",Arial,sans-serif',mono='Consolas,monospace';
function box(g,x,y,w,h,fill,stroke,r=13){
  g.beginPath();g.roundRect(x,y,w,h,r);g.fillStyle=fill;g.fill();
  if(stroke){g.lineWidth=2;g.strokeStyle=stroke;g.stroke();}
}
function rule(g,x,y,w,h,c=edge){g.fillStyle=c;g.fillRect(x,y,w,h);}
function text(g,s,x,y,w,size,color=ink,align='left',font=sans){
  if(!s)return;
  g.font='650 '+size+'px '+font;g.fillStyle=color;g.textAlign=align;g.textBaseline='middle';
  ink20(g,s,x,y,w,false);
}
function button(g,b,hot){
  const {x,y,w,h,label,sub,disabled,accent,id}=b;
  const focus=!disabled&&hot.includes(id);
  const mark=accent&&!disabled||id==='resume'&&!disabled;
  const risk=id==='cancel'&&!disabled;
  const fill=disabled?'#102533':focus?amber:mark?'#134949':risk?'#402933':'#183b51';
  const outline=disabled?'#273f4f':focus?amber:mark?aqua:risk?warn:edge;
  box(g,x,y,w,h,fill,outline);
  const name=(id==='resume'?'B   ':'')+label;
  text(g,name,x+w/2,y+h*(sub ? .335 : .5),w-25,sub?31:28,
    disabled?muted:focus?dark:mark?aqua:risk?warn:ink,'center');
  text(g,sub,x+w/2,y+h*.725,w-28,24,disabled?muted:focus?dark:quiet,'center');
}
function badge(g,f){
  box(g,34,25,116,84,'#114145',aqua);
  text(g,'R-25',92,67,102,38,aqua,'center',mono);
  text(g,f.w.title,172,47,371,37,white);
  text(g,f.w.place,172,91,371,25,quiet);
}
function first(g,f){
  const w=f.w;
  text(g,w.choose,36,168,1364,45,white);
  const intro=w.explain.split(/(?<=。|\.)\s*/);
  text(g,intro[0],36,235,1364,30,ink);
  text(g,intro.slice(1).join(' '),36,279,1364,30,aqua);
  [w.brief1,w.brief2,w.brief3].forEach((s,i)=>{
    const y=630+70*i;
    text(g,'0'+(i+1),48,y,70,33,amber,'left',mono);
    text(g,s,129,y,1250,28);
  });
  text(g,f.notice||w.once,37,844,1368,27,f.notice?warn:quiet);
}
function installed(g,f){
  const w=f.w;
  box(g,34,133,1372,147,'#102c3c');
  f.cards.forEach(({title,label,sub,kind},i)=>{
    const x=54+342*i;
    if(i)rule(g,x-20,152,2,108);
    text(g,title,x,164,303,24,quiet);
    text(g,label,x,207,303,34,colours[kind]);
    text(g,sub,x,251,303,23,quiet);
  });
  text(g,f.local,36,314,640,29,aqua);
  text(g,f.rig,1405,314,600,29,quiet,'right');
  text(g,f.notice||f.message,36,361,1368,30,f.notice?warn:amber);
  if(f.task){
    text(g,f.task,36,771,425,30,amber);
    text(g,w.progress+'    '+f.progress,1403,771,820,27,aqua,'right');
    rule(g,39,806,1362,9);rule(g,39,806,1362*f.fraction,9,aqua);
  }else{
    f.geometries.forEach(({label,value},i)=>{
      const x=42+i*343;
      text(g,label,x,770,152,24,quiet);text(g,value,x+316,770,151,28,f.aligned?aqua:ink,'right',mono);
    });
    text(g,f.actor===1?w.xrDrone:w.xrWork,37,821,1365,26,quiet);
  }
  text(g,w.xrHelp,37,862,1365,25,quiet);
}
export function paintService25(g,f,targets,hot,lock){
  g.clearRect(0,0,1440,1024);
  box(g,2,2,1436,1020,dark,edge,24);
  badge(g,f);
  if(f.enabled)installed(g,f);else first(g,f);
  for(const b of targets)button(g,b,hot);
  rule(g,34,888,1372,2);
  text(g,lock?f.w[lock]:f.w.point,35,930,1034,27,lock?amber:aqua);
  text(g,f.w.optional,35,974,1034,23,quiet);
}

function strip(g,f,lock){
  const w=f.w;
  g.clearRect(0,0,1080,174);
  box(g,2,2,1076,170,'rgba(6,22,35,.95)',edge,17);
  text(g,'R-25',25,36,112,32,aqua,'left',mono);
  text(g,f.local,157,36,476,27,white);
  text(g,f.rig,1050,36,334,29,aqua,'right');
  text(g,lock?w[lock]:f.live,26,83,1025,28,lock||f.notice?warn:amber);
  rule(g,26,110,1026,f.task?8:2);
  if(f.task)rule(g,26,110,1026*f.fraction,8,aqua);
  if(f.actor){
    text(g,f.distance+'   '+f.direction,26,143,264,23,f.aligned?aqua:quiet);
    text(g,w.light+'   '+f.light,303,143,158,23,quiet);
    text(g,f.task?w.stickStop:w.trigger,488,143,294,23,quiet);
  }else text(g,f.w.loop+'   '+f.loop,26,143,480,24,quiet);
  text(g,'B   '+w.menu,1050,143,251,25,aqua,'right');
}
function wrist(g,f){
  g.clearRect(0,0,512,320);
  box(g,0,0,512,320,dark);
  text(g,'R-25',23,46,145,44,aqua,'left',mono);
  text(g,f.loop,488,46,272,37,colours[f.cards[0].kind],'right');
  rule(g,20,89,472,3);
  [f.tile,f.lead].forEach((r,i)=>{
    const y=133+63*i;
    text(g,i?f.w.lead:f.w.seam,20,y,158,30,quiet);
    text(g,r.old?f.w.old:r.label,490,y,303,34,colours[r.kind],'right');
  });
  box(g,16,239,480,64,glass);
  text(g,f.task?f.progress:f.rig,256,271,460,35,ink,'center');
}

function screen(parent,s){
  const c=document.createElement('canvas');c.width=s.pixelsX;c.height=s.pixelsY;
  const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;
  map.minFilter=T.LinearMipmapLinearFilter;map.anisotropy=2;
  const mesh=new T.Mesh(new T.PlaneGeometry(s.width,s.height),
    new T.MeshBasicMaterial({map,toneMapped:false,transparent:true,depthWrite:false}));
  mesh.position.set(s.x,s.y,s.z);mesh.renderOrder=2;parent.add(mesh);
  return {mesh,map,g:c.getContext('2d')};
}
function paint(target,key,draw,...args){
  if(target.key===key)return;
  draw(target.g,...args);target.map.needsUpdate=true;target.key=key;
}
function sight(){
  const pixels=document.createElement('canvas');pixels.width=pixels.height=128;
  const g=pixels.getContext('2d');
  for(const offset of [0,1,2,3]){
    const a=offset*Math.PI/2,dx=Math.round(Math.cos(a)),dy=Math.round(Math.sin(a));
    for(const width of [9,5]){
      const colour=width===9?'#05121e':'#ffffff';
      rule(g,64+dx*41-(dx?17:width/2),64+dy*41-(dy?17:width/2),dx?34:width,dy?34:width,colour);
    }
  }
  const map=new T.CanvasTexture(pixels);map.colorSpace=T.SRGBColorSpace;
  const mesh=new T.Mesh(new T.PlaneGeometry(.091,.091),
    new T.MeshBasicMaterial({map,transparent:true,toneMapped:false,depthWrite:false}));
  mesh.renderOrder=3;
  return mesh;
}
export class ServiceGlass25 {
  constructor(group){
    this.group=group;this.hands=new WalkHands11(group);
    this.frame=new T.Group();group.add(this.frame);
    this.panel=screen(this.frame,PANEL);
    this.bar=screen(group,{pixelsX:1080,pixelsY:174,width:1.14,height:.184,x:0,y:-.45,z:-1.24});
    this.reticle=sight();group.add(this.reticle);
  }
  draw(xr,f,pad,targets,signature){
    const hands={},hot=[],frame=pad.frame;
    this.frame.visible=f.paused;
    this.bar.mesh.visible=!f.paused;
    this.reticle.visible=false;
    const lock=pad.lock;
    if(f.paused){
      pad.anchor(xr);
      const mount=frame||pad.frame;
      this.frame.position.fromArray(mount?.pos||[0,0,0]);this.frame.rotation.y=-(mount?.yaw||0);
      for(const k of ['left','right']){
        const hit=hands[k]=point25(xr[k],mount,targets);
        if(hit?.id&&!lock)hot.push(hit.id);else if(hit)hit.id=null;
      }
      paint(this.panel,[signature,hot.join(','),lock].join('|'),paintService25,f,targets,hot,lock);
    }else{
      const t=xr.pose?.transform;
      if(xr.origin&&tracked(t)&&!xr.pose.emulatedPosition){
        const local=inSeat(t,xr.origin),forward=pointing(local.quat);
        // Keep the strip clear when the operator looks down at the work.
        if(forward[1]<-.16)this.bar.mesh.position.y=.42;
        else if(forward[1]>-.06)this.bar.mesh.position.y=-.45;
        if(f.sight&&!lock){
          const d=Math.max(.35,Math.min(3.2,f.range));
          this.reticle.position.set(...local.pos.map((v,i)=>v+forward[i]*d));
          this.reticle.quaternion.fromArray(local.quat).normalize();
          this.reticle.scale.setScalar(d);
          this.reticle.material.color.set(f.aligned?aqua:amber);
          this.reticle.visible=true;
        }
      }
      paint(this.bar,[signature,lock].join('|'),strip,f,lock);
    }
    this.hands.draw(xr,f.paused?'pause':'walk',hands);
    paint(this.hands,[f.lang,f.loop,f.tile.label,f.tile.old,f.lead.label,f.lead.old,f.rig,f.task,f.progress].join('|'),wrist,f);
  }
  dispose(){
    const resources=new Set();
    this.group.traverse(o=>{
      if(o.geometry)resources.add(o.geometry);
      if(o.material){resources.add(o.material);if(o.material.map)resources.add(o.material.map);}
    });
    for(const e of resources)e.dispose();
    this.group.clear();
  }
}
