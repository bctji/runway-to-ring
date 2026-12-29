// Headless physical survey with Quest-like tracked inputs. No browser or GPU.
import test from 'node:test';
import assert from 'node:assert/strict';
import {Quaternion,Vector3} from 'three';
import {create21,action21,step21,nav21} from '../src/moon21.js';
import {MoonPad21,radial21} from '../src/moon-ui21-controls.js';
import {frame21,hit21,tile21} from '../src/moon-ui21-xr.js';
import {panelIds21} from '../src/moon-ui21-fields.js';
import {PANEL,xrButtons,seatOrigin} from '../src/xr-seat.js';
import {MoonUI21} from '../src/moon-ui21.js';

const head=()=>({transform:{position:{x:0,y:0,z:0},orientation:{x:0,y:0,z:0,w:1}}});
function controller(side){
  const p=[side==='left'?-.24:.24,-.23,-.29],q=[0,0,0,1];
  const gamepad={connected:true,buttons:Array.from({length:6},()=>({pressed:false,value:0})),axes:[0,0,0,0]};
  return {pos:p,quat:q,ray:{pos:p,quat:q},source:{handedness:side,gamepad},
    stick(x,y){gamepad.axes[2]=x;gamepad.axes[3]=y;},
    press(i,value=1){gamepad.buttons[i]={pressed:value>.65,value};},
    sample(){Object.assign(this,xrButtons(gamepad));this.rawSqueeze=this.squeeze;}};
}
function tracker(){
  const pose=head(),left=controller('left'),right=controller('right');
  return {left,right,pose,origin:seatOrigin(pose.transform),active:true,
    session:{visibilityState:'visible'},ctx:{state:{whole:true}}};
}
function aim(hand,id,frame){
  const b=tile21(id);
  const x=PANEL.x+((b.x+b.w/2)/PANEL.pixelsX-.5)*PANEL.width;
  const y=PANEL.y+(.5-(b.y+b.h/2)/PANEL.pixelsY)*PANEL.height;
  const target=new Vector3(x,y,PANEL.z);
  if(frame)target.applyAxisAngle(new Vector3(0,1,0),-frame.yaw).add(new Vector3(...frame.pos));
  const d=target.sub(new Vector3(...hand.pos)).normalize();
  hand.ray={pos:hand.pos,quat:new Quaternion().setFromUnitVectors(new Vector3(0,0,-1),d).toArray()};
}
function rig(){
  const xr=tracker(),s=create21();
  let now=0,paused=false;
  const events=[];
  const ui=new MoonUI21({xr},id=>{
    events.push(id);
    if(['menu','resume'].includes(id)){paused=id==='menu';ui.reset();}
    else if(id!=='language'&&id!=='save'&&action21(s,id))paused=false;
  });
  ui.open(s);
  function read(ms=20){
    now+=ms;
    xr.left.sample();xr.right.sample();
    const cmd=ui.read(s,ms/1000,now,paused);
    ui.draw(s,null,now,{paused,lang:'en'});
    return cmd;
  }
  function tap(hand,i){
    hand.press(i);const first=read();
    hand.press(i,0);read();return first;
  }
  read();
  return {xr,s,ui,read,tap,events,paused:()=>paused};
}
test('all panel cells accept both pointers after off-axis opening and have non-overlapping bounds',()=>{
  const xr=tracker();
  const cells=['resume',...panelIds21];
  for(const a of cells){
    const r=tile21(a);
    assert(r.x>=0&&r.x+r.w<=1440&&r.y>=0&&r.y+r.h<=1024);
    for(const b of cells)if(a!==b){
      const q=tile21(b);
      assert(r.x+r.w<=q.x||q.x+q.w<=r.x||r.y+r.h<=q.y||q.y+q.h<=r.y,a+' vs '+b);
    }
  }
  for(const yaw of [0,-1.05,.75]){
    xr.pose.transform.position={x:.08,y:-.17,z:.09};
    xr.pose.transform.orientation={x:0,y:-Math.sin(yaw/2),z:0,w:Math.cos(yaw/2)};
    const frame=frame21(xr);
    assert(Math.abs(frame.yaw-yaw)<1e-6);
    for(const hand of [xr.left,xr.right])for(const id of cells){
      aim(hand,id,frame);
      assert.equal(hit21(hand,frame).id,id);
    }
  }
});
test('dead zone and snap hysteresis are independent of head motion and cannot steer a rover',()=>{
  assert.deepEqual(radial21(.11,.10),{right:0,forward:0});
  const {forward,right}=radial21(1,-1);
  assert(Math.abs(Math.hypot(forward,right)-1)<1e-9);
  const {s,xr,read,ui}=rig();
  const {left:l,right:r}=xr;
  r.stick(1,0);assert.equal(read().snap,Math.PI/6);assert.equal(read().snap,0);
  r.stick(-1,0);assert.equal(read().snap,0);
  r.stick(0,0);read();r.stick(-1,0);assert.equal(read().snap,-Math.PI/6);
  l.stick(0,-1);l.press(1,.72);
  const cmd=read();assert(cmd.fast&&cmd.forward===1&&cmd.turn===0);
  l.stick(0,0);r.stick(0,0);l.press(1,0);read();
  l.press(4);read();assert(ui.pad.smooth);
  l.press(4,0);read();r.stick(.63,0);
  const turn=read();assert(turn.turn>0&&turn.snap===0);
  r.stick(0,0);s.mode='rover';s.rover={power:1,speed:0};read();
  r.stick(.95,0);r.press(1,.65);l.stick(.4,-.8);
  const drive=read();
  assert.equal(drive.turn,0);assert.equal(drive.snap,0);
  assert(drive.forward>0&&drive.right>0&&drive.brake&&!drive.fast);
  ui.close();
});
test('fresh menu selection cannot transfer its trigger, grip or stick to movement or another menu action',()=>{
  const {xr,read,ui,tap,events,paused}=rig(),{left:l,right:r}=xr;
  r.press(0);r.press(5);read();
  assert(paused());assert.deepEqual(events,['menu']);
  aim(r,'jet');read();assert.equal(ui.pad.lock,'releaseAll');
  r.press(0,0);r.press(5,0);l.press(1,.12);read();assert.equal(ui.pad.lock,'releaseGrip');
  l.press(1,0);l.stick(.16,0);read();assert.equal(ui.pad.lock,'centerStick');
  tap(r,0);assert.deepEqual(events,['menu']);
  l.stick(0,0);read();
  aim(l,'save');l.press(0);r.press(0);read();
  assert.deepEqual(events,['menu','jet']);assert(!paused());
  assert(read().paused);assert.equal(read().vertical,0);
  l.press(0,0);r.press(0,0);read();
  l.press(0,.84);assert(read().vertical>.8);
  l.press(0,0);l.press(1,.58);assert(read().vertical<-.5);
  l.press(1,0);read();tap(r,3);tap(l,0);
  assert.deepEqual(events,['menu','jet','jet','jump']);
  ui.close();
});
test('controller swap, invalid pointer, disconnected gamepad, hidden session and stale head all block action',()=>{
  for(const breakTracking of [
    xr=>{xr.left.source={...xr.left.source};},
    xr=>{xr.right.ray=null;},
    xr=>{xr.left.source.gamepad.connected=false;},
    xr=>{xr.right.source.gamepad.buttons[0].value=NaN;},
    xr=>{xr.right.source.gamepad.axes[2]=NaN;},
    xr=>{xr.pose.transform.orientation.x=NaN;},
    xr=>{xr.session.visibilityState='hidden';}
  ]){
    const {xr,read,events,paused}=rig();
    xr.right.press(4);breakTracking(xr);
    assert(read().paused&&paused());assert.deepEqual(events,['menu']);
    read();assert.deepEqual(events,['menu']);
  }
  const {read,xr,events}=rig();
  xr.right.press(0);assert(read(600).paused);assert.deepEqual(events,['menu']);
});
test('reset while B and a trigger are held, then a controller change, require fresh controls',()=>{
  const {ui,xr,read,events}=rig();
  ui.reset();xr.right.press(0);xr.right.press(5);
  assert(read().paused);xr.right=controller('right');read();
  assert.deepEqual(events,['menu']);read();
  aim(xr.left,'resume');xr.left.press(0);read();
  assert.deepEqual(events,['menu','resume']);assert(read().paused);
  xr.left.press(0,0);read();assert.equal(read().paused,false);
  ui.close();ui.close();
});
test('controller-only path reaches sample, installs the four kits and recovers and boards the same ship',()=>{
  const {ui,xr,s,read,tap,events}=rig(),{left:l,right:r}=xr;
  function run(seconds){
    for(let i=0;i<Math.round(50*seconds);i++){
      const cmd=read();
      assert(!cmd.paused);
      step21(s,cmd,.02);
    }
  }
  for(let i=0;i<5;i++){r.stick(-1,0);s.yaw+=read().snap;r.stick(0,0);read();}
  assert(Math.abs(s.yaw+Math.PI/3)<1e-6);
  l.stick(0,-1);run(3.3);l.stick(0,0);run(.7);
  for(const note of ['cache','deploy','drive']){tap(r,4);assert.equal(s.note,note);}
  l.stick(0,-1);run(6.8);l.stick(0,0);r.press(1);run(4.2);r.press(1,0);
  assert.equal(s.rover.speed,0);
  for(const note of ['park','sample','science','solar','beacon','habitat']){
    tap(r,0);assert.equal(s.note,note);
  }
  assert.equal(nav21(s).id,'board');
  const inventory=[s.oxygen,s.power,s.prop,s.samples,s.builds.length];
  tap(r,5);aim(l,'recover');tap(l,0);
  assert.deepEqual([s.oxygen,s.power,s.prop,s.samples,s.builds.length],inventory);
  tap(r,4);assert.equal(s.mode,'boarded');
  assert.deepEqual(events.slice(-3),['menu','recover','use']);
  ui.close();
});
test('a frame may be sampled only once',()=>{
  const xr=tracker(),pad=new MoonPad21(),s=create21();
  xr.left.sample();xr.right.sample();xr.readCount=7;
  pad.read(xr,s,false,20);
  assert.equal(pad.read(xr,s,false,40).action,'menu');
});
