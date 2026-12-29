// A complete property belongs to the station. For interiors it moves to
// the near depth pass, then goes back under the same surveyed site root.
// No second house, sky, desktop, operator, save or simulation clock.
import {Detail26} from './detail26.js';
import * as T from 'three';
import {House24} from './house24.js';
import {createCourt24,home24} from './court24.js';
import {grove24} from './district24-wood.js';
import {Riviera24} from './riviera24.js';
import {avenue24} from './site24-plan.js';
import {kit24} from './court24-kit.js';
import {tree24} from './court24-gardens.js';
import {buildModel24} from './model24-view.js';
import {model24Wind} from './model24.js';
import {computer29} from './camera28.js';
import {drawDesktop24} from './desktop24.js';
import {locale} from './i18n/registry.js';
import {bindLight24} from './property24-light.js';

import {updatePrint28,removePrint28} from './camera28.js';
export class Property24{
  constructor(id,compact){
    this.id=id;
    this.group=new T.Group();
    this.materials=new Set();
    if(id==='homestead'){
      this.group.name='Brookhaven Court · property';
      this.court=createCourt24({compact,shadows:false,grove:grove24().trees});
      this.house=new House24();
      this.house.group.position.set(home24.x,0,home24.z);
      this.house.group.rotation.y=home24.yaw;
      this.group.add(this.court.group,this.house.group);
      this.trainer=buildModel24(this.group);
    }else{
      this.group.name='Riviera · property';
      this.hotel=new Riviera24({compact});
      this.group.add(this.hotel.group);
      const kit=kit24({compact,shadows:false,foliage:true});
      for(const p of avenue24)tree24(kit,p.x,p.z,5.48,false);
      this.hotel.group.add(kit.finish())
    }
    this.detail=new Detail26(id,this.group,compact);
    this.group.traverse(o=>{
      if(!o.material)return;
      for(const m of [o.material].flat()){
        m.userData.must=true;
        this.materials.add(m)
      }
    });
    this.lights=bindLight24(this.group,undefined,this.group);
    this.lastFrame=-1;
  }
  terminal(s,immersive){
    if(!s.house.pc||typeof document==='undefined')return;
    if(!this.screen){
      const canvas=document.createElement('canvas');canvas.width=640;canvas.height=480;
      this.screen=new T.CanvasTexture(canvas);this.screen.colorSpace=T.SRGBColorSpace;
      this.screen.minFilter=T.LinearFilter;this.screen.magFilter=T.LinearFilter;this.screen.generateMipmaps=false;
      this.screen.anisotropy=4;this.house.setScreen(this.screen)
    }
    const print=Object.hasOwn(s,'historyPrint29')?s.historyPrint29:computer29.item;
    const roll=Object.hasOwn(s,'historyPrint29')?null:computer29.roll;
    const t=s.time,pc=s.desktop,key=[pc.app,pc.flight.mode,locale(),immersive,print?.id,roll?.[0]?.id,roll?.[1]?.id].join('/');
    if(this.screenStamp!==key||t<this.lastFrame||t>=this.lastFrame+.035){
      this.lastFrame=t;this.screenStamp=key;
      drawDesktop24(this.screen.image.getContext('2d'),pc,{roll,print:print?.image,lang:locale(),model:s.model,house:s.house,xr:immersive});
      this.screen.needsUpdate=true
    }
  }
  show(parent,s,stationTime,sun,eclipse,visit=false,dt=0,immersive=false,eyeLocal,ppr){
    const g=this.group;
    if(g.parent!==parent)parent.add(g);
    g.visible=true;
    if(this.house){
      this.court.update(stationTime,{...model24Wind(s.model.time),sprinkler:s.water});
      this.house.update(s.house,dt,{time:s.time});
      this.trainer.update(s.model);this.terminal(s,immersive)
    }else{
      this.hotel.update(s.hotel,stationTime,visit?s.p:null);
      // Exterior viewers must see the roof and furnished rooms regardless
      // of where the last visitor left the elevator.
      if(!visit){
        for(const layer of Object.values(this.hotel.rooms))layer.visible=true;
        if(s.hotel.level!=='roof'&&s.hotel.target!=='roof')this.hotel.water.update(stationTime,null,s.hotel)
      }
    }
    updatePrint28(this,visit?s.historyPrint29:undefined);
    this.detail.update(eyeLocal,stationTime,ppr);
    g.updateMatrixWorld(true);
    this.lights.update(sun,eclipse)
  }
  dispose(){
    removePrint28(this);
    this.group.removeFromParent();this.lights.dispose();this.detail.dispose();this.materials.clear();
    this.hotel?.dispose();this.trainer?.dispose();this.court?.dispose();this.house?.dispose();
    this.screen?.dispose();this.group.clear()
  }
}
