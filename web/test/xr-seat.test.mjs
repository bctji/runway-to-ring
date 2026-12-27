import test from 'node:test';
import assert from 'node:assert/strict';
import { VR_MENU, PANEL, tile, tileAt, pointerHit, layerDepth, seatOrigin, inSeat, pointing, xrButtons, pressEdges } from '../src/xr-seat.js';
import { SCENE } from '../src/scenes-cards.js';

const close = (x,y=0) => assert(Math.abs(x-y)<1e-7, x+' != '+y);
const view = (angle,x=0,y=0,z=0) => ({
  position:{x,y,z}, orientation:{x:0,y:Math.sin(angle/2),z:0,w:Math.cos(angle/2)}
});

test('seated origin cancels yaw, preserves IPD, lean and controller directions',()=>{
  const turn=Math.PI*.6, a=view(turn,2,1.3,-1), seat=seatOrigin(a);
  const at=inSeat(a,seat);
  at.pos.forEach(x=>close(x));close(at.quat[3],1);
  for(const dx of [-.032,.032]){
    const v=inSeat(view(turn,2+dx*Math.cos(turn),1.4,-1-dx*Math.sin(turn)),seat);
    close(v.pos[0],dx);close(v.pos[1],.1);close(v.pos[2]);
    close(pointing(v.quat)[2],-1);
  }
  const right=inSeat(view(turn-Math.PI/2,2,1.3,-1),seat);
  close(pointing(right.quat)[0],1);
});

test('stereo remains asymmetric through Earth, Ring, grip and instrument passes',()=>{
  const projection=[1,0,0,0, 0,1.2,0,0, -.013,.051,-1,-1,0,0,-.08,0];
  for(const [n,f] of [[1e4,1e8],[.055,360000],[.02,5]]){
    const e=[...projection];
    layerDepth(e,n,f);
    for(let k=0;k<16;k++)if(k!==10&&k!==14)assert.equal(e[k],projection[k]);
    const depth = d => (-d*e[10]+e[14])/d;
    close(depth(n),-1);close(depth(f),1);
  }
  assert.throws(()=>layerDepth(projection,0,100));
});
test('each switch has a unique reachable interior, including recenter, strip and exit',()=>{
  const seen = new Set();
  VR_MENU.forEach(([name],i)=>{
    assert(!seen.has(name));seen.add(name);
    if(name.startsWith('scene-'))assert(Object.hasOwn(SCENE,name.slice(6)));
    const {x,y,w,h}=tile(i);
    const o = [PANEL.x+((x+w/2)/PANEL.pixelsX-.5)*PANEL.width,
               PANEL.y+(.5-(y+h/2)/PANEL.pixelsY)*PANEL.height,-.25];
    const hit=pointerHit(o,[0,0,-1]);
    assert.equal(hit.index,i);close(hit.distance,-PANEL.z-.25);
    assert.equal(tileAt(x+w+1,y+1),-1);
  });
  for(const key of ['resume','leave','center','scene-approach'])assert(seen.has(key));
  for(const ray of [[0,0,1],[0,1,0],[0,0,NaN],[1,0,-.05]])assert.equal(pointerHit([0,0,0],ray),null);
});
test('tracked gamepad profile and edges prevent switch repeats and re-entry presses',()=>{
  const down = xrButtons({buttons:[{pressed:true},{value:.9},{},{},{pressed:true},{}],axes:[0,0,.5,-.75]});
  const up=xrButtons();
  assert(down.squeeze&&down.trigger&&down.primary&&!down.secondary);
  assert.deepEqual(down.axes,[.5,-.75]);
  assert(!pressEdges(null,down).trigger);
  assert(pressEdges(up,down).trigger);
  assert(!pressEdges(down,down).primary);
  assert(!pressEdges(down,null).primary);
  assert(!pressEdges(null,down).primary);
});
