import {ink20} from './xr-text20.js';
import {revision} from './i18n/index.js';
import {languageHit20,drawLanguage20,replayEntry20} from './xr-language20.js';
// In-world controls for seated WebXR. Nothing on these displays needs a DOM overlay.
import {SeatPilot19} from './xr-suit19.js';
import {Switches13} from './xr-switches13.js';
import {CellView13} from './xr-cell-view13.js';
import {SeatFeel13} from './xr-feel13.js';
import {drawLunarPanel19,drawLunarStrip19,lunarPanel19,lunarHit19} from './xr-lunar19.js';
import { gearLabel12 } from './xr-systems12.js';
import {systemCondition12} from './systems12.js';
import * as THREE from 'three';
import { fdLabel, fdCues } from './fd-hud.js';
import { thrusterCue } from './fd-goal.js';
import { phaseLabel as phaseOfApproach } from './autoland-hud.js';
import { PANEL,pointing,pointerHit } from './xr-seat.js';
import {boxHit31,boxWord31,panel31,playback31,drawBox31,owner31} from './xr-box31.js';
import { reviewPanel,reviewHit,TRANSPORT09 } from './xr-review-ui09.js';
import { drawReview09 } from './xr-review-paint09.js';
import { HUD08, owner08, read08, liveIndicator10 } from './xr-hud08.js';
import { draw08, drawPanel08, panel08, glyph08, drawLiveBadge10 } from './xr-hud08-draw.js';

function plate(parent,width,height,w,h,x,y,z,filter=false) {
  const canvas=document.createElement('canvas');
  canvas.width=width;canvas.height=height;
  const map=new THREE.CanvasTexture(canvas);
  map.colorSpace=THREE.SRGBColorSpace;
  // A coarse headset view can sample one display texel in three. Filter
  // the fine lettering and reticle strokes before the two eye passes.
  map.minFilter=filter?THREE.LinearMipmapLinearFilter:THREE.LinearFilter;map.generateMipmaps=filter;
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
  ink20(g,txt,x,y,width);
}
function box(g,x,y,w,h,color,rad=12){
  g.fillStyle=color;g.beginPath();g.roundRect(x,y,w,h,rad);g.fill();
}
export class XRConsole {
  constructor(){
    this.scene=new THREE.Scene();
    this.menu=plate(this.scene,PANEL.pixelsX,PANEL.pixelsY,PANEL.width,PANEL.height,PANEL.x,PANEL.y,PANEL.z,true);
    this.hud=plate(this.scene,1060,162,1.115,.17,0,-.147,-1.19,true);
    this.guide=plate(this.scene,HUD08.pixelsX,HUD08.pixelsY,HUD08.width,HUD08.height,HUD08.x,HUD08.y,HUD08.z,true);
    // A grip at armrest height can cross the lower end of the power tape.
    // Keep the guided readings in front. Paused rays stay above their menu.
    this.guide.mesh.renderOrder=6;
    this.sight=new THREE.Group();
    this.scene.add(this.sight);
    this.glyphs={};
    for(const key of ['nose','attitude','travel']){
      const item=this.glyphs[key]=plate(this.sight,192,192,.45,.45,0,0,-3.5,true);
      glyph08(item.g,key);
      item.mesh.renderOrder=1;
      item.mesh.visible=false;
    }
    // A three-dimensional compass direction has zero parallax. Cancel just
    // the translation of the active eye for these three distant symbols. The
    // menu, hands and glass retain the physical disparity of their distances.
    this.scene.onBeforeRender=(_renderer,_scene,eye)=>{
      if(!this.sight.visible)return;
      this.sight.position.copy(eye.position);
      this.sight.updateMatrixWorld(true);
    };
    this.feel13=new SeatFeel13();
    this.models={left:mark(this.scene,true),right:mark(this.scene,false)};
    this.last=-1e6;
  }
  reviewDraw(v,now,hit,waiting){
    // Reuse the large, normally paused menu texture for the library. A
    // smaller transport uploads only when the visible reading changes.
    this.snapshot=null;
    const list=v.mode==='list',compact=v.controls===false;
    const hover=v.hover??hit?.id??null;
    const fraction=hover==='seek'?hit?.fraction:null;
    const notice=waiting||v.notice;
    const key=JSON.stringify([v.mode,v.box31,v.page,v.more,v.selected,v.title,v.paused,v.rate,v.angle,v.duration,
      notice,hover,compact,list?v.items?.slice(0,6).map(o=>[o.title,o.cause,o.duration,o.when,o.available]):null]);
    const tick=list?'':compact?Math.floor(v.at):[Math.round(v.at*20),v.reading,Math.round(fraction*1000)].join('|');
    if(this.mode===v.mode&&this.key===key && (this.tick===tick||(!v.paused&&now-this.last<50)))return;
    this.key=key;this.tick=tick;this.last=now;this.mode=v.mode;
    const surface=list?this.menu:this.transport;
    drawReview09(surface.g,notice===v.notice?v:{...v,notice},hover,fraction);
    surface.map.needsUpdate=true;
  }
  draw(ctx,xr,now,waiting=''){
    if(this.revision!==revision()){
      this.revision=revision();
      this.mode=null;
    }
    const language=xr.languagePage;
    const view=language?null:xr.review?.view?.();
    const plane=reviewPanel(view),review=!!plane,film=review&&view.mode==='film';
    if(film&&!this.transport){
      const t=TRANSPORT09;
      this.transport=plate(this.scene,t.pixelsX,t.pixelsY,t.width,t.height,t.x,t.y,t.z,true);
    }
    if(this.transport)this.transport.mesh.visible=film;
    // Review's own player must never inspect the live vehicle, even
    // when a pilot branch is available elsewhere in the same session.
    const b=!review&&ctx.box31?.active?ctx.box31:null;
    const history=b&&!language&&panel31(b)?b.view():null;
    const playing=b?.reviewing&&!panel31(b);
    const paused=review||xr.menu||!!waiting||!!history;
    const op=!review&&!b&&ctx.moon19,lunar=!!op?.m?.owns;
    const lunarMenu=!language&&paused&&op?.m&&(lunar||xr.moonPage);
    const chart=lunar&&!paused&&op.m.camera==='chart';
    const moonSeat=lunar&&!paused&&op.m.camera==='cockpit'&&!xr.foot&&!xr.escape?.active;
    const guided=!review&&!b&&!lunar&&!!ctx.direct07?.active;
    this.hud.mesh.visible=!paused&&!guided;
    // A raised gauntlet lies nearer than the strip. Restore the ordinary
    // flight display's original compositing as soon as we leave this seat.
    this.hud.mesh.material.depthTest=moonSeat;
    this.guide.mesh.visible=this.sight.visible=!paused&&guided;
    this.menu.mesh.visible=chart||paused&&!film;
    const seated=!!xr.touch&&!paused&&!playing&&!lunar&&!xr.foot&&!ctx.port17?.freight?.remote&&(xr.liveView==='cockpit'||xr.escape?.active);
    this.feel13.update(ctx,xr,now,seated);
    if(moonSeat){
      this.controls13?.hide();this.cell13?.hide();
      this.pilot13??=new SeatPilot19(this.scene);
      this.pilot13.drawMoon(op.m,xr,now);
    }else if(seated){
      this.pilot13??=new SeatPilot19(this.scene);
      this.controls13??=new Switches13(this.scene);
      this.cell13??=new CellView13(this.scene);
      const f=xr.touch.presentation(ctx,xr);
      this.pilot13.draw(ctx,xr,f,now);
      this.controls13.draw(ctx,xr,f,now);
      this.cell13.draw(ctx,xr,f,now);
      if(f.ejected){
        this.hud.mesh.visible=this.guide.mesh.visible=this.sight.visible=false;
      }
    }else{
      this.pilot13?.hide();this.controls13?.hide();this.cell13?.hide();
    }
    const hover=[];
    let focus=null;
    for(const k of ['left','right']){
      const {shell,beam,point,mat}=this.models[k],hand=xr[k];
      shell.visible=!!hand&&!film&&!playing&&!seated&&(!lunar||paused);point.visible=beam.visible=false;
      if(!hand)continue;
      shell.position.fromArray(hand.pos);shell.quaternion.fromArray(hand.quat);
      mat.color.setHex(hand.squeeze?0xffbb55:0x79e5d6);
      const {ray}=hand;
      if(!paused||!ray)continue;
      // Re-test the current plane after a trigger changes screens. A hit
      // on the previous surface must never mark a different control here.
      const hit=language?pointerHit(ray.pos,pointing(ray.quat)):review?reviewHit(ray.pos,pointing(ray.quat),view):
        history?boxHit31(ray.pos,pointing(ray.quat),history):
        lunarMenu?lunarHit19(ray.pos,pointing(ray.quat)):
        hand.hit && ('id' in hand.hit||hand.hit.lunar)?pointerHit(ray.pos,pointing(ray.quat)):hand.hit;
      const choice=languageHit20(hit,language,review?replayEntry20(view):history?'box31':lunarMenu?'lunar':'seat');
      if(film&&!hit?.id&&!choice)continue;
      beam.visible=true;beam.position.fromArray(ray.pos);beam.quaternion.fromArray(ray.quat);
      beam.scale.z=hit?hit.distance:.72;
      if(hit){
        const surface=plane||PANEL;
        point.visible=true;point.position.set(surface.x+(hit.x/surface.pixelsX-.5)*surface.width,
          surface.y+(.5-hit.y/surface.pixelsY)*surface.height,surface.z+.003);
        if(review&&(choice||hit.id)&&(!focus||choice||hit.id===view.hover))focus=choice?{...hit,id:choice}:hit;
        if(history&&hit.id&&(!focus||hand.trigger||!focus.trigger))focus={...hit,trigger:hand.trigger};
        if(choice)hover.push(choice);
        else if(hit.index>=0)hover.push(hit.index);
      }
    }
    if(language){
      const key=language+'|'+hover.join('|');
      if(this.mode==='language'&&this.key===key)return;
      this.mode='language';this.key=key;
      drawLanguage20(this.menu.g,hover,1024,language);
      this.menu.map.needsUpdate=true;
      return;
    }
    if(history){
      const tip=xr.boxInput31?.prompt,notice=tip?boxWord31(tip):waiting;
      const key=JSON.stringify([history.page,history.title,history.subtitle,history.note,history.slider,
        history.rows,history.metrics,focus?.id,focus?.id==='seek'?Math.round(focus.fraction*1000):null,notice,!!b.flying,!!b.reviewing,!!b.busy]);
      if(this.mode==='box31'&&this.key===key)return;
      this.mode='box31';this.key=key;this.snapshot=null;
      drawBox31(this.menu.g,b,history,focus?.id,focus?.fraction,notice);
      this.menu.map.needsUpdate=true;
      return;
    }
    if(playing){
      this.menu.mesh.visible=this.guide.mesh.visible=this.sight.visible=false;
      this.hud.mesh.visible=true;
      playback31(this,b,now);
      return;
    }
    if(seated&&xr.escape?.active)return;
    if(review){this.reviewDraw(view,now,focus,waiting);return;}
    // Recorded film owns its own controls and does not have a live flight.
    if(paused&&ctx.pilotHost30?.running){ctx.pilotHost30.ui.xr(this,xr);return}
    if(lunarMenu){
      this.snapshot=null;
      const data=lunarPanel19(op,xr,waiting),stamp=JSON.stringify([data,hover,op.review,op.labChart,op.labVersion]);
      if(this.mode==='lunar-menu'&&this.key===stamp)return;
      this.mode='lunar-menu';this.key=stamp;
      drawLunarPanel19(this.menu.g,data,hover,op);
      this.menu.map.needsUpdate=true;
      return;
    }
    if(lunar){
      this.snapshot=null;
      this.hud.mesh.position.y=chart?-.69:op.m.camera==='cockpit'?-.124:-.705;
      this.hud.mesh.scale.setScalar(1.2);this.hud.mesh.renderOrder=6;
      const m=op.m,r=m.result,mode=chart?'lunar-chart':'lunar';
      const key=[m.camera,m.map,m.running,m.rate,m.lost,r?.phase,r?.done,xr.note].join('|');
      const stamp=[r?.t,m.wait].join('|');
      if(this.mode===mode&&this.key===key&&(this.tick===stamp||now-this.last<(chart?120:65)))return;
      this.mode=mode;this.key=key;this.tick=stamp;this.last=now;
      drawLunarStrip19(this.hud.g,m,xr.note);this.hud.map.needsUpdate=true;
      if(chart){
        op.chart(this.menu.g,PANEL.pixelsX,PANEL.pixelsY);
        this.menu.map.needsUpdate=true;
      }
      return;
    }
    const {s,input}=ctx,manual=Math.round(s.auto)===ctx.AUTO.off;
    const active=xr.user||{}, parked=ctx.core.deck?.onDeck>.5;
    if(paused){
      this.snapshot=null;
      if(this.logAt==null||now-this.logAt>180||this.logNote!==xr.note||this.mode!=='menu'){
        this.record=ctx.blackbox?.summary?.();
        this.logAt=now;this.logNote=xr.note;
      }
      const data=panel08(ctx,xr,waiting,owner08(ctx),this.record);
      const stamp=JSON.stringify([data,hover]);
      if(this.mode==='menu'&&this.key===stamp)return;
      this.key=stamp;this.mode='menu';
      drawPanel08(this.menu.g,data,hover);
      this.menu.map.needsUpdate=true;
      return;
    }
    if(ctx.port17?.freight?.remote){
      this.hud.mesh.position.y=-.58;
      this.hud.mesh.scale.setScalar(1.13);this.hud.mesh.renderOrder=6;
      if(this.mode==='freight'&&now-this.last<66)return;
      this.mode='freight';this.last=now;
      const q=ctx.port17.freight.info(),{g,map}=this.hud;
      g.clearRect(0,0,1060,162);box(g,0,0,1060,162,'rgba(4,19,31,.9)',18);
      label(g,q.name+'  /  '+q.mode,25,34,26,mint,'left',650,357);
      label(g,q.phase,420,34,26,amber,'left',650,276);
      label(g,q.stand||'FREIGHT',1030,34,24,ink,'right',600,180);
      if(q.h!=null)label(g,'HEIGHT  '+q.h.toFixed(1)+' m      V/S  '+q.v.toFixed(1)+' m/s      MISS  '+q.range.toFixed(1)+' m      THR  '+q.thrust,25,80,25,ink,'left',550,1000);
      label(g,q.status,25,128,23,mint,'left',600,629);label(g,'A  Auto   ·   B  Controls',1030,128,21,ink,'right',500,334);
      map.needsUpdate=true;return;
    }
    if(guided){
      const v=this.snapshot=read08(ctx,xr,this.snapshot?.range,now);
      // The sight rides the 50 Hz flight. Only text/scale canvas uploads
      // are rate limited. An ownership change always redraws immediately.
      for(const [name,{mesh}] of Object.entries(this.glyphs)){
        const at=v.sights[name];
        mesh.visible=!!at;
        if(!at)continue;
        mesh.scale.setScalar(v.live.chase ? .77 : 1);
        mesh.position.set(at.x*3.5,at.y*3.5,-3.5);
        mesh.rotation.z=at.angle;
      }
      const stamp=[v.owner,v.title,!!v.command,v.command?.stop,v.left,v.right,v.urgent,ctx.direct07.j?.pending,ctx.direct07.j?.armed,
        v.live.name,v.live.changed,Math.ceil(v.live.hold*12)].join('|');
      if(this.mode==='guide'&&this.key===stamp&&now-this.last<48)return;
      this.key=stamp;this.last=now;this.mode='guide';
      draw08(this.guide.g,v);
      this.guide.map.needsUpdate=true;
      return;
    }
    this.snapshot=null;
    // The cockpit strip sits at the dash. In Chase lower it clear of the
    // centered airframe, at the same comfortable depth as the live panel.
    const live=liveIndicator10(xr,now);
    this.hud.mesh.position.y=live.chase?-.59:-.147;
    this.hud.mesh.scale.setScalar(live.chase?1.19:1);
    this.hud.mesh.renderOrder=live.chase?6:2;
    const key=[b?.active,b?.take?.kind,manual,parked,xr.note,xr.left!=null,xr.right!=null,owner08(ctx),live.name,live.changed,Math.ceil(live.hold*12)].join('|');
    if(this.mode==='classic'&&key===this.key&&now-this.last<65)return;
    this.mode='classic';this.key=key;this.last=now;
    const {g,map}=this.hud;
    {
      const onDeck=ctx.core.deck?.onDeck>.5, reason=s.crashed>0||ctx.cityGuard?.hit?'FLIGHT ENDED':
        ctx.core.guard?.flying||ctx.cityGuard?.active?'GUARD':onDeck?'DECK':manual?'PILOT':'CREW';
      g.clearRect(0,0,1060,162);
      box(g,0,0,1060,162,'rgba(5,15,25,.90)',20);
      label(g,reason,24,35,30,manual?amber:mint,'left',600,198);
      drawLiveBadge10(g,live,24,75,198,true);
      label(g,(ctx.core.systems?'GEAR '+gearLabel12(ctx.core.systems):s.gear>.5?'GEAR DOWN':'GEAR UP')+(manual&&input.hands.brake>.5?'   BRK':''),24,120,19,ink,'left',600,198);
      const al=ctx.core.autoland, d=ctx.core.deck;
      const warning=ctx.core.guard?.flying>.5 || ctx.cityGuard?.active || ctx.cityGuard?.hit || s.crashed;
      const onFinal=al?.fdValid>.5 && al.phase>=3 && al.phase<=7;
      const clamp=e=>46*e/(Math.abs(e)+1.35);
      const push=ctx.core.fdo&&manual?thrusterCue(s,ctx.core.fdo,46):null;
      const cue=warning||onDeck||ctx.sonic?.active?null:onFinal?
        {lateral:clamp(d.across-al.fdAcross),pitch:clamp(d.vertical-al.fdVertical),tag:'PATH'}:
        push?{lateral:push.arrow[0],pitch:push.arrow[1],tag:'RCS'}:
        s.fdValid>.5&&s.fdOn>.5?fdCues(s,46):null;
      const phase=onDeck?'PARKED   /   Pad '+(Math.round(d.pad)+1):onFinal?phaseOfApproach(al.phase)+'   '+Math.max(0,al.height-3).toFixed(0)+' m   ·   '+al.speed.toFixed(0)+' m/s':
        push?'RCS   '+(push.ahead>0?'FWD  ':'BACK  ')+Math.abs(push.ahead).toFixed(2)+' m/s':cue?(fdLabel(s.fdPhase)||'DIRECTOR'):'FREE FLIGHT';
      const sonic=ctx.sonic?.active?(ctx.sonic.ready?'LEFT GRIP  /  Full power to start':'LEVEL ASSIST  /  MACH '+s.mach.toFixed(2)+'  ·  '+Math.round(d.height)+' m'):'';
      const service=onDeck&&ctx.core.depot17?.open?'REFUEL   /   '+(s.prop/1000).toFixed(2)+' t  →  '+(ctx.core.depot17.target/1000).toFixed(0)+' t':'';
      const mission=xr.moonPage&&op?.m;
      const transit=mission&&(mission.staging||mission.fueling)?
        op.panel().title+'   ·   '+(op.fast?'FAST':'1×')+'   ·   B   Lunar':
        mission?.message?mission.message+'   ·   B   Lunar':'';
      const text=b?owner31(b):ctx.pilotHost30?.running?ctx.pilotHost30.ui.labelXR():ctx.cityGuard?.hit?'COLLISION   /   B   New flight':s.crashed>0?'B   Choose a fresh start':warning?'GUARD   /   Recovering':service||transit||sonic||(xr.noteDevice!=='desktop'&&xr.note)||ctx.fdAssist?.text||phase;
      label(g,text,244,34,26,amber,'left',600,510);
      label(g,'POWER   '+Math.round((manual&&!warning?input.hands.throttle:s.throttle)*100)+'%'+(onFinal?'    V/S  '+d.vertical.toFixed(1)+' m/s':Number.isFinite(cue?.throttle)?'    FD   '+Math.round(cue.throttle*100)+'%':''),244,80,24,ink);
      label(g,ctx.core.systems?'SYS   '+systemCondition12(ctx.core.systems)+'  ·  '+Math.round(ctx.core.systems.maxSkinK)+' K':(!xr.left?'L missing':active.gripL?'L throttle held':'L squeeze for power')+'    /    '+(!xr.right?'R missing':active.gripR?'R stick held':'R squeeze to fly'),244,123,20,mint,'left',500,511);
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
    this.pilot13?.dispose();this.controls13?.dispose();this.cell13?.dispose();this.feel13?.dispose();
    this.scene.traverse(o=>{o.geometry?.dispose();o.material?.dispose()});
    for(const obj of [this.menu,this.hud,this.guide,this.transport,...Object.values(this.glyphs)])obj?.map.dispose();
  }
}
