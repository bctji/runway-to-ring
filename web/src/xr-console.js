// In-world controls for seated WebXR. Nothing on these displays needs a DOM overlay.
import * as THREE from 'three';
import { fdLabel, fdCues } from './fd-hud.js';
import { thrusterCue } from './fd-goal.js';
import { phaseLabel as phaseOfApproach } from './autoland-hud.js';
import { VR_MENU, PANEL, tile } from './xr-seat.js';

function plate(parent,width,height,w,h,x,y,z) {
  const canvas=document.createElement('canvas');
  canvas.width=width;canvas.height=height;
  const map=new THREE.CanvasTexture(canvas);
  map.colorSpace=THREE.SRGBColorSpace;
  map.minFilter=THREE.LinearFilter;map.generateMipmaps=false;
  const mesh=new THREE.Mesh(new THREE.PlaneGeometry(w,h),new THREE.MeshBasicMaterial({map,transparent:true,depthTest:false,depthWrite:false,toneMapped:false}));
  mesh.position.set(x,y,z);
  mesh.renderOrder=2;
  parent.add(mesh);
  return {mesh,g:canvas.getContext('2d'),map};
}
function mark(parent,left) {
  const shell=new THREE.Group(), mat=new THREE.MeshBasicMaterial({color:0x51dfc9,toneMapped:false,depthTest:false,depthWrite:false,transparent:true,opacity:.95});
  const ring=new THREE.Mesh(new THREE.TorusGeometry(.023,.0025,6,20),mat);
  const handle=new THREE.Mesh(new THREE.CylinderGeometry(.014,.017,.090,10),
    new THREE.MeshBasicMaterial({color:0x294357,toneMapped:false,depthTest:false,depthWrite:false,transparent:true,opacity:.9}));
  handle.rotation.x=0.18;handle.position.y=-.034;
  const stripe=new THREE.Mesh(new THREE.BoxGeometry(left ? .062 : .012,.009,left ? .018 : .032),mat);
  stripe.position.set(0,.009,-.013);
  shell.add(ring,handle,stripe);
  const beam=new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(),new THREE.Vector3(0,0,-1)]),
    new THREE.LineBasicMaterial({color:0xffce7c,depthTest:false,depthWrite:false,transparent:true,opacity:.76,toneMapped:false}));
  const point=new THREE.Mesh(new THREE.CircleGeometry(.007,12),mat);
  for(const o of [ring,handle,stripe,beam,point])o.renderOrder=4;
  point.renderOrder=5;
  parent.add(shell,beam,point);
  return {shell,mat,beam,point};
}
const ink='#edf7fc', amber='#ffc067', mint='#72eadc';
function label(g,txt,x,y,size,col=ink,align='left',weight=600,width=1080){
  g.fillStyle=col;g.font=weight+' '+size+'px Arial, sans-serif';g.textAlign=align;g.textBaseline='middle';
  g.fillText(txt,x,y,width);
}
function box(g,x,y,w,h,color,rad=12){
  g.fillStyle=color;g.beginPath();g.roundRect(x,y,w,h,rad);g.fill();
}
export class XRConsole {
  constructor(){
    this.scene=new THREE.Scene();
    this.menu=plate(this.scene,PANEL.pixelsX,PANEL.pixelsY,PANEL.width,PANEL.height,PANEL.x,PANEL.y,PANEL.z);
    this.hud=plate(this.scene,1060,162,1.115,.17,0,-.147,-1.19);
    this.models={left:mark(this.scene,true),right:mark(this.scene,false)};
    this.last=-1e6;
  }
  draw(ctx,xr,now,waiting=''){
    const {s,input}=ctx, paused=xr.menu||!!waiting, manual=Math.round(s.auto)===ctx.AUTO.off;
    const active=xr.user||{}, parked=ctx.core.deck?.onDeck>.5;
    this.hud.mesh.visible=!paused;
    this.menu.mesh.visible=paused;
    const hover=[];
    for(const k of ['left','right']){
      const {shell,beam,point,mat}=this.models[k],hand=xr[k];
      shell.visible=!!hand;point.visible=beam.visible=false;
      if(!hand)continue;
      shell.position.fromArray(hand.pos);shell.quaternion.fromArray(hand.quat);
      mat.color.setHex(hand.squeeze?0xffbb55:0x79e5d6);
      const {hit,ray}=hand;
      if(!paused||!ray)continue;
      beam.visible=true;beam.position.fromArray(ray.pos);beam.quaternion.fromArray(ray.quat);
      beam.scale.z=hit?hit.distance:.72;
      if(hit){
        point.visible=true;point.position.set((hit.x-560)/1000,PANEL.y-(hit.y-340)/1000,PANEL.z+.003);
        hover.push(hit.index);
      }
    }
    const key=[paused,hover.join(','),manual,parked,waiting,xr.note,xr.left!=null,xr.right!=null].join('|');
    if(key===this.key&&(paused||now-this.last<65))return;
    this.key=key;this.last=now;
    const {g,map}=paused?this.menu:this.hud;
    if(paused){
      g.clearRect(0,0,1120,680);
      box(g,0,0,1120,680,'rgba(6,17,28,0.97)',26);
      box(g,28,27,5,60,amber,2);
      label(g,'ZERO-ONE   /   SEATED VR',54,39,24,amber);
      label(g,waiting || xr.note || 'Aim at a switch and press the index trigger.',54,79,25,ink,'left',500,995);
      for(let i=0;i<VR_MENU.length;i++){
        const [id,word,sub]=VR_MENU[i],{x,y,w,h}=tile(i);
        const hi=hover.includes(i);
        box(g,x,y,w,h,hi?amber:id==='resume'?'#265f62':'#192d40');
        const takeoff=id==='approach'&&parked;
        const heading=takeoff?'TAKE OFF':id==='crew'?(manual?'CALL CREW':'TAKE CONTROL'):id==='scene-approach'?'STRIP LANDING':word;
        const legend=takeoff?'Crew departure':id==='scene-approach'?'Pad 2 · One minute':id==='resume'?'Continue at 1×':sub;
        label(g,heading,x+18,y+22,26,hi?'#0b1d2b':ink);
        label(g,legend,x+18,y+49,21,hi?'#183049':mint,'left',400);
      }
      label(g,'RIGHT GRIP   Tilt wrist to fly       LEFT GRIP   Slide to set power',30,596,24,ink);
      label(g,'A   Control      B   Pause / panel      X   Gear      Y   Recenter',30,633,23,amber);
      label(g,'Thumbsticks     Left  ·  ahead / across       Right  ·  yaw / vertical',30,662,20,mint);
    } else {
      const onDeck=ctx.core.deck?.onDeck>.5, reason=s.crashed>0?'FLIGHT ENDED':onDeck?'DECK':manual?'PILOT':'CREW';
      g.clearRect(0,0,1060,162);
      box(g,0,0,1060,162,'rgba(5,15,25,.90)',20);
      label(g,reason,24,35,30,manual?amber:mint);
      label(g,'B   PANEL',24,78,21);
      label(g,(s.gear>.5?'GEAR DOWN':'GEAR UP')+(manual&&input.hands.brake>.5?'   BRK':''),24,120,19);
      const al=ctx.core.autoland, d=ctx.core.deck;
      const warning=ctx.core.guard?.flying>.5 || ctx.cityGuard?.active;
      const onFinal=al?.fdValid>.5 && al.phase>=3 && al.phase<=7;
      const clamp=e=>46*e/(Math.abs(e)+1.35);
      const push=ctx.core.fdo&&manual?thrusterCue(s,ctx.core.fdo,46):null;
      const cue=warning||onDeck?null:onFinal?
        {lateral:clamp(d.across-al.fdAcross),pitch:clamp(d.vertical-al.fdVertical),tag:'PATH'}:
        push?{lateral:push.arrow[0],pitch:push.arrow[1],tag:'RCS'}:
        s.fdValid>.5&&s.fdOn>.5?fdCues(s,46):null;
      const phase=onDeck?'PARKED   /   Pad '+(Math.round(d.pad)+1):onFinal?phaseOfApproach(al.phase)+'   '+Math.max(0,al.height-3).toFixed(0)+' m   ·   '+al.speed.toFixed(0)+' m/s':
        push?'RCS   '+(push.ahead>0?'FWD  ':'BACK  ')+Math.abs(push.ahead).toFixed(2)+' m/s':cue?(fdLabel(s.fdPhase)||'DIRECTOR'):'FREE FLIGHT';
      const text=ctx.cityGuard?.hit?'COLLISION   /   B   New flight':s.crashed>0?'B   Choose a fresh start':warning?'GUARD   /   Recovering':xr.note||ctx.fdAssist?.text||phase;
      label(g,text,244,34,26,amber,'left',600,510);
      label(g,'POWER   '+Math.round((manual?input.hands.throttle:s.throttle)*100)+'%'+(onFinal?'    V/S  '+d.vertical.toFixed(1)+' m/s':Number.isFinite(cue?.throttle)?'    FD   '+Math.round(cue.throttle*100)+'%':''),244,80,24,ink);
      label(g,(!xr.left?'L missing':active.gripL?'L throttle held':'L squeeze for power')+'    /    '+(!xr.right?'R missing':active.gripR?'R stick held':'R squeeze to fly'),244,123,20,mint,'left',500,511);
      g.strokeStyle='#89a9bc';g.lineWidth=2;g.strokeRect(824,20,120,120);
      g.beginPath();g.moveTo(824,80);g.lineTo(944,80);g.moveTo(884,20);g.lineTo(884,140);g.stroke();
      if(cue){
        const x=884+cue.lateral,y=80+cue.pitch;
        g.strokeStyle=amber;g.lineWidth=5;g.beginPath();g.moveTo(x-15,y);g.lineTo(x+15,y);g.moveTo(x,y-15);g.lineTo(x,y+15);g.stroke();
      }
      g.strokeStyle=ink;g.lineWidth=4;g.beginPath();g.arc(884,80,7,0,2*Math.PI);g.stroke();
      label(g,cue?'FD':'—',996,65,25,amber,'center');
      label(g,cue?(cue.tag||(cue.lateralIs==='heading'?'HDG':'BANK')):'',996,101,16,ink,'center');
    }
    map.needsUpdate=true;
  }
  dispose(){
    this.scene.traverse(o=>{o.geometry?.dispose();o.material?.dispose()});
    this.menu.map.dispose();this.hud.map.dispose();
  }
}
