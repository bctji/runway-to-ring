// OpenRing owns exactly one instance. A local visit temporarily reparents
// the real stop assembly, including its vehicle, for the indoor depth pass.
import * as T from 'three';
import {siteFrame24} from './site24-plan.js';
import {GUIDE26,stops26} from './line26-plan.js';
import {line26} from './line26.js';
import {lineFrame26,cabin26,terminal26,track26} from './line26-art.js';
import {Paint26} from './line26-paint.js';

function frame(root,m){
  root.matrixAutoUpdate=false;
  root.matrix.copy(m);
  root.matrixWorldNeedsUpdate=true;
}
function distanceBand(group,d,near,far){
  group.visible=d<(group.visible?far:near);
}
function anchor26(id){
  const {O,X,Y,Z}=siteFrame24(id);
  return new T.Matrix4().makeBasis(new T.Vector3(...X),new T.Vector3(...Y),
    new T.Vector3(...Z)).setPosition(...O).invert();
}

export class LineScene26 {
  constructor(tier,light,service=line26){
    this.service=service;
    this.tier=tier;
    this.group=new T.Group();this.group.name='ring.line26';
    this.railPaint=new Paint26(light);
    this.track=track26(this.railPaint.opaque);
    this.group.add(this.track);
    this.stations=stops26.map(stop=>{
      const paint=new Paint26(light,false,true),m=lineFrame26(stop.s,stop.c);
      const terminal=terminal26(stop,paint);
      paint.frame(m);paint.words(stop);frame(terminal.group,m);
      this.group.add(terminal.group);
      // Only the persistent station root is borrowed. A changing seat
      // assignment never produces a second cabin in the visit.
      return {...terminal,paint,stop,m};
    });
    this.cars=stops26.map((_,i)=>{
      const paint=new Paint26(light,true,true);
      const car=cabin26(paint,i);
      return {...car,paint};
    });
    this.refresh(new T.Vector3(0,0,0));
  }
  borrow(id,parent){
    if(!this.visitor&&id==='gateway')return;
    if(this.visitor?.stop.id===id&&this.visitor.group.parent===parent)return;
    this.returnVisit();
    const b=this.stations.find(a=>a.stop.id===id);
    if(!b||!parent||this.service.active||id==='gateway')return;
    this.visitor=b;
    frame(b.group,anchor26(id).multiply(b.m));
    parent.add(b.group);
    b.group.updateMatrixWorld(true);
  }
  returnVisit(){
    const b=this.visitor;
    if(!b)return;
    frame(b.group,b.m);
    this.group.add(b.group);
    b.group.updateMatrixWorld(true);
    this.visitor=null;
  }
  refresh(eye){
    const {trip:m,pose,counter}=this.service;
    if(m&&this.visitor)this.returnVisit();
    for(const b of this.stations){
      const {stop,paint,group}=b,d=eye.distanceTo(paint.at);
      distanceBand(group,d,5500,6000);
      distanceBand(b.detail,d,this.tier?235:130,this.tier?287:171);
      if(group.visible)paint.words(stop);
      const i=this.service.cars[stop.id],car=this.cars[i];
      const occupied=m?.car===i,empty=m?.empty===i;
      const q=occupied?pose:empty?counter:null;
      const host=q?this.group:group;
      const reparent=car.group.parent!==host;
      if(reparent)host.add(car.group);
      if(q){
        const x=lineFrame26(q.s,q.c,q.h);
        frame(car.group,x);car.paint.frame(x);
        car.slide(q.face,q.open);
      }else if(reparent||car.berth!==stop.id){
        frame(car.group,new T.Matrix4().makeTranslation(0,GUIDE26.platform,0));
        car.paint.frame(lineFrame26(stop.s,stop.c,GUIDE26.platform));
        car.slide(stop.face,1);
      }
      car.berth=q?null:stop.id;
      const range=eye.distanceTo(car.paint.at);
      distanceBand(car.group,range,2200,2550);
      distanceBand(car.detail,range,this.tier?120:62,this.tier?154:83);
      if(car.group.visible){
        const to=occupied?m.to:empty?m.from:stop;
        const stage=!q?'idle':empty?'empty':m.held?'hold':q.stage;
        car.paint.words(to,stage,to.id,i);
      }
      // OpenRing.see runs after the enclosing graph update. Commit changes
      // here so the two eyes use identical transforms, including the first
      // frame after arrival, a visit handoff or a graphics-tier rebuild.
      if(group.visible)group.updateMatrixWorld(true);
      if(q)car.group.updateMatrixWorld(true);
    }
  }
  dispose(){
    this.returnVisit();
    this.group.traverse(m=>{m.geometry?.dispose();});
    for(const q of [...this.stations,...this.cars])q.paint.dispose();
    this.railPaint.dispose();
    this.group.removeFromParent();this.group.clear();
  }
}
