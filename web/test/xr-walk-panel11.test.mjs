// Web 11 instrument checks use actual Three transforms and synthetic poses.
// No game, GPU, WebGL context, microphone or headset is needed. MIT.
import test from 'node:test';
import assert from 'node:assert/strict';
import {PerspectiveCamera,Quaternion,Vector3} from 'three';
import {XRWalkPanel11,walkPanel11,walkTargets11,walkHit11,wristPose11,fingerTip11} from '../src/xr-walk-panel11.js';

const near=(a,b,tol=1e-7)=>assert(Math.abs(a-b)<tol,a+' vs '+b);
const vec=a=>new Vector3().fromArray(a);
const device=side=>({
  pos:[side==='left'?-.24:.24,-.26,-.35],quat:[0,0,0,1],source:{handedness:side},axes:[0,0]
});
const session=()=>({left:device('left'),right:device('right')});
function model(mode='walk'){
  return {mode,title:'Gateway Lookout',action:'Ride up',hint:'A or trigger · Ride up',turn:'snap',nav:true,audio:true,
    guide:{label:'Glass lift',range:2.5,bearing:-29,action:'Ride up'},
    arrival:{valid:true,title:'DFW to Pad 2',items:[
      {id:'a',title:'DFW to Pad 2',cause:'Parked',duration:300,touch:292.6},
      {id:'b',title:'Ring flight',cause:'Bookmark',duration:70,touch:null}],
      playing:false,paused:false,at:232.6,duration:300,touch:292.6,bearing:32.5,range:1236,id:'a',mode:'arrival',lead:60}};
}
const find=(m,id)=>walkTargets11(m).find(t=>t.id===id);
function aim(hand,p){
  const u=vec(p).sub(vec(hand.pos)),distance=u.length();
  const q=new Quaternion().setFromUnitVectors(new Vector3(0,0,-1),u.normalize());
  hand.ray={pos:hand.pos.slice(),quat:q.toArray()};return distance;
}
function ray(hand,m,t,u=.5,v=.5){
  const f=walkPanel11(m);
  return aim(hand,[f.x+((t.x+u*t.w)/f.pixelsX-.5)*f.width,
    f.y+(.5-(t.y+v*t.h)/f.pixelsY)*f.height,f.z]);
}
function mockCanvas(){
  const check=(...v)=>assert(v.every(Number.isFinite),'Invalid canvas coordinate');
  const g={texts:[],clearRect(){this.texts.length=0;},fillRect:check,
    fillText(s,x,y,w){check(x,y,w);assert(!/NaN|undefined|Infinity/.test(s));this.texts.push(String(s));},
    createLinearGradient(){return {addColorStop(){}}},moveTo:check,lineTo:check,roundRect:check,
    arc:check,beginPath(){},closePath(){},stroke(){},fill(){}};
  return g;
}
function fixture(fn){
  const old=globalThis.document;
  globalThis.document={createElement(tag){assert.equal(tag,'canvas');return {getContext:mockCanvas};}};
  const ui=new XRWalkPanel11();
  try{fn(ui);}finally{ui.dispose();if(old)globalThis.document=old;else delete globalThis.document;}
}

test('The paused and playback surfaces give both hands the identical named targets',()=>{
  const xr=session();
  for(const mode of ['watch','pause']){
    const m=model(mode),surface=walkPanel11(m);
    m.arrival.playing=true;m.arrival.touch=300;
    const list=walkTargets11(m);
    const names=mode==='pause'?['resume','turn','nav','watch','center','sound','leave']:
      ['full','lead-30','lead-60','lead-120','lead-300','pass','play','again','stop','seek','prev','next','resume','pause'];
    assert.deepEqual(list.map(t=>t.id).sort(),names.sort());
    for(const t of list){
      assert(t.enabled,t.id);
      assert(t.w*surface.width/surface.pixelsX>.09 && t.h*surface.height/surface.pixelsY>.09);
      for(const hand of [xr.left,xr.right])for(const u of [.05,.5,.95])for(const v of [.05,.5,.95]){
        const distance=ray(hand,m,t,u,v);
        const hit=walkHit11(hand,m,xr);
        assert.equal(hit?.id,t.id);near(hit.distance,distance);
        if(t.id==='seek')near(hit.fraction,u);
      }
    }
    const blank={x:4,y:5,w:4,h:5};ray(xr.right,m,blank);assert.equal(walkHit11(xr.right,m,xr),null);
    for(const h of [null,{}, {ray:{pos:[0,0,0],quat:[NaN,1,0,0]}}])assert.equal(walkHit11(h,m,xr),null);
  }
});

test('Seek reaches exact endpoints, duration and touchdown are distinct, disabled rows are inert',()=>{
  const m=model('watch'),a=m.arrival,xr=session(),hit=(id,u=.5)=>{
    ray(xr.right,m,find(m,id),u);return walkHit11(xr.right,m,xr);
  };
  for(const u of [-.005,0,.25,.8,1,1.005])near(hit('seek',u).fraction,Math.max(0,Math.min(1,u)));
  assert(hit('lead-120'));assert(!hit('lead-300'));assert(hit('full'));assert(!hit('stop'));
  a.touch=29.98;
  assert(!hit('lead-30'));assert(hit('full'));
  a.touch=null;assert(hit('pass'));assert(!hit('lead-30'));
  a.valid=false;a.playing=true;
  assert(!hit('seek'));assert(hit('play'));assert(hit('stop'));assert(!hit('again'));
  Object.assign(a,{items:[],valid:false,playing:false,title:'',duration:0});
  for(const id of ['full','play','seek','pass','next','prev','again','stop'])assert(!hit(id));
  assert(hit('pause'));assert(hit('resume'));
  m.arrival={};
  for(const id of ['stop','again','play','pass','full','lead-30','seek'])assert(!hit(id));
  m.arrival={duration:4};
  assert(!hit('full'));
  m.lock='Restore both controllers';
  assert(!hit('resume'));m.mode='pause';assert(!hit('resume'));assert(!hit('watch'));assert(hit('center'));assert(hit('leave'));
});

test('The watch belongs to the left wrist, and accepts only its visible front from the right ray',()=>fixture(ui=>{
  const xr=session(),m=model(),w=wristPose11(xr.left);
  const dist=aim(xr.right,w.pos);
  const hit=walkHit11(xr.right,m,xr);assert.equal(hit?.id,'watch');near(hit.distance,dist);
  ui.draw(xr,m,11);
  const b=ui.hands.mount;
  const origin=b.getWorldPosition(new Vector3());
  near(origin.distanceTo(vec(w.pos)),0);
  near(b.getWorldDirection(new Vector3()).distanceTo(vec(w.normal)),0);
  assert(ui.hands.right.tip.visible);assert(ui.hands.g.texts.includes('OPEN'));
  const off=b.localToWorld(new Vector3(w.width*.59,0,0));
  aim(xr.right,off.toArray());assert(!walkHit11(xr.right,m,xr));
  aim(xr.left,w.pos);assert(!walkHit11(xr.left,m,xr));
  xr.right.pos=vec(w.pos).addScaledVector(vec(w.normal),-.2).toArray();
  aim(xr.right,w.pos);assert(!walkHit11(xr.right,m,xr));
  xr.left=null;ui.draw(xr,m,20);
  assert(!ui.hands.left.group.visible&&!ui.hands.right.tip.visible&&!ui.hands.right.beam.visible);
  assert.equal(wristPose11(null),null);
}));

test('Index contact follows the full grip transform and the visible fingertip surface',()=>fixture(ui=>{
  const xr=session();
  const q=new Quaternion().setFromAxisAngle(new Vector3(.45,.7,-.5).normalize(),.85);
  for(const s of ['left','right'])xr[s].quat=q.toArray();
  ui.draw(xr,model(),0);ui.scene.updateMatrixWorld(true);
  for(const s of ['left','right']){
    const actual=vec(fingerTip11(xr[s]));
    const goal=new Vector3(s==='left' ? .020 : -.020,.035,-.105).applyQuaternion(q).add(vec(xr[s].pos));
    near(goal.distanceTo(actual),0);
    const mesh=ui.hands[s].group.children[0].children[0],attr=mesh.geometry.attributes.position;
    let nearest=Infinity;
    for(let i=0;i<attr.count;i++){
      const point=new Vector3().fromBufferAttribute(attr,i).applyMatrix4(mesh.matrixWorld);
      nearest=Math.min(nearest,point.distanceTo(actual));
    }
    assert(nearest<.00001);
  }
  assert.equal(fingerTip11({pos:[1,2,3],quat:[0,0,0,0]}),null);
  assert.equal(fingerTip11(null),null);
}));

test('Walk card, menu, guide-off and playback states never issue a command or show two panels',()=>fixture(ui=>{
  const xr=session(),m=model(),copy=structuredClone(m);
  ui.draw(xr,m,0);
  assert(ui.strip.mesh.visible&&!ui.panel.mesh.visible);
  assert.deepEqual(m,copy);
  const labels=ui.strip.g.texts.join(' ');
  assert.match(labels,/Glass lift/);assert.match(labels,/29° left/);assert.match(labels,/Ride up/);
  const initial=ui.strip.map.version;ui.draw(xr,m,10);
  assert.equal(ui.strip.map.version,initial);
  m.nav=false;m.action='';m.guide.action='';ui.draw(xr,m,20);assert(!ui.strip.mesh.visible);
  m.arrival.playing=true;ui.draw(xr,m,30);
  assert(ui.strip.mesh.visible);assert(ui.strip.g.texts.includes('REPLAY'));
  assert(ui.strip.g.texts.some(w=>w.includes('33° right')));
  m.arrival.paused=true;ui.draw(xr,m,31);
  assert(ui.strip.g.texts.includes('PAUSED'));assert(!ui.strip.g.texts.includes('REPLAY'));
  m.mode='watch';ui.draw(xr,m,32);
  assert(ui.panel.mesh.visible&&!ui.strip.mesh.visible);
  assert(ui.panel.g.texts.includes('Resume aircraft'));
  assert(ui.panel.g.texts.includes('Full clip'));assert(ui.panel.g.texts.includes('Closest pass'));
  Object.assign(m.arrival,{valid:false,notice:'Walk 11 m farther from the ship. W to walk',playing:false,paused:false});
  ui.draw(xr,m,33);assert(!ui.panel.g.texts.join(' ').includes('W to walk'));
  m.mode='pause';m.lock='Center both sticks';ui.draw(xr,m,34);
  assert(ui.panel.g.texts.includes(m.lock));assert(ui.panel.g.texts.includes('Standby'));
  const version=ui.panel.map.version;ui.draw(xr,m,35);assert.equal(ui.panel.map.version,version);
  assert(!('commands' in xr));
}));

test('Both eyes see the stationary sheet, with head translation, and the walking guide stays low',()=>{
  for(const mode of ['walk','watch','pause']){
    const p=walkPanel11(model(mode));near(p.width/p.height,p.pixelsX/p.pixelsY);
    for(const side of [-.032,.032])for(const lean of [-.06,.06]){
      const cam=new PerspectiveCamera(2*Math.atan(1/1.1)*180/Math.PI,1,.02,5);
      cam.position.set(lean+side,-lean,-.055);cam.projectionMatrix.elements[8]=.015*Math.sign(side);
      cam.updateMatrixWorld();
      for(const x of [-1,1])for(const y of [-1,1]){
        const loc=new Vector3(p.x+x*p.width/2,p.y+y*p.height/2,p.z).project(cam);
        assert(Math.abs(loc.x)<.94&&Math.abs(loc.y)<.94&&Math.abs(loc.z)<1);
        if(mode==='walk')assert(loc.y<-.43);
      }
    }
  }
});

test('Instrument textures and both shared glove meshes dispose once and only once',()=>fixture(ui=>{
  const seen=new Set(),counts=[];
  ui.scene.traverse(o=>{
    for(const obj of [o.geometry,o.material,o.material?.map])if(obj&&!seen.has(obj)){
      seen.add(obj);
      const i=counts.length;counts.push(0);
      obj.addEventListener('dispose',()=>counts[i]++);
      if(obj.isBufferGeometry){
        for(const a of Object.values(obj.attributes))assert(a.array.every(Number.isFinite));
      }
    }
  });
  ui.dispose();ui.dispose();
  assert(counts.length>10&&counts.every(n=>n===1));
  assert.equal(ui.scene.children.length,0);
}));

// Optional isolated proofs run without WebGL or the game. The glove proof
// projects the actual triangles into an orthographic 2D canvas in software.
if(import.meta.main && !process.env.NODE_TEST_CONTEXT && process.argv.includes('--preview')){
  const {createRequire}=await import('node:module');
  const {mkdirSync}=await import('node:fs');
  const {resolve}=await import('node:path');
  const {build}=await import('esbuild');
  const root=resolve(import.meta.dirname,'../..'),out=resolve(root,'proof/xr-walk-panel11');
  const {chromium}=createRequire(import.meta.url)(resolve(root,'qa/node_modules/playwright'));
  const result=await build({stdin:{resolveDir:import.meta.dirname,contents:`
    export {XRWalkPanel11,walkPanel11,walkTargets11} from '../src/xr-walk-panel11.js';
    export {Vector3,Quaternion,Color,Matrix3} from 'three';
  `},bundle:true,write:false,format:'iife',globalName:'VR'});
  mkdirSync(out,{recursive:true});
  const launch=await chromium.launch({channel:'chrome',headless:true,args:['--disable-webgl','--disable-gpu','--mute-audio','--disable-background-networking']});
  try{
    const page=await launch.newPage({viewport:{width:1440,height:960}});
    page.on('pageerror',e=>console.error(e));
    await page.setContent('<style>body{margin:0;background:#05111c}canvas{display:block}</style>');
    await page.addScriptTag({content:result.outputFiles[0].text});
    for(const key of ['pause','locked','watch','no-history','clearance','short','pass','guide','approach','wrist','gloves']){
      const m=model(['pause','locked'].includes(key)?'pause':['guide','approach','wrist','gloves'].includes(key)?'walk':'watch');
      if(key==='locked')m.lock='Center both sticks and release both grips';
      if(key==='no-history')m.arrival={valid:false,items:[],notice:'Land on the strip or bookmark a Ring flight first.'};
      if(key==='clearance')Object.assign(m.arrival,{valid:false,notice:'Walk 11 m farther from the ship. W to walk'});
      if(key==='short')Object.assign(m.arrival,{duration:29.98,touch:21.4,at:0,lead:60});
      if(key==='pass')Object.assign(m.arrival,{title:'Ring flight',id:'b',duration:70,playing:true,touch:null,at:27.5,mode:'pass',paused:true});
      if(['approach','wrist','gloves'].includes(key)){
        Object.assign(m.arrival,{playing:true,at:272.6});
        m.guide={label:'Pad 2 window',range:1.8,bearing:12};m.action='';
      }
      await page.evaluate(({m,xr,key})=>{
        const {XRWalkPanel11,Vector3:V,Color,Matrix3}=VR;
        const ui=new XRWalkPanel11();ui.draw(xr,m,0);
        let canvas=m.mode==='walk'?ui.strip.g.canvas:ui.panel.g.canvas;
        if(key==='wrist')canvas=ui.hands.g.canvas;
        if(key==='gloves'){
          canvas=document.createElement('canvas');canvas.width=1320;canvas.height=870;
          const g=canvas.getContext('2d');
          g.fillStyle='#102134';g.fillRect(0,0,1320,870);
          g.fillStyle='#9cc8da';g.font='600 20px Consolas,monospace';
          g.fillText('GLOVE MESH   /   SOFTWARE PROJECTION',38,43);
          const image=g.getImageData(0,0,canvas.width,canvas.height);
          const depth=new Float32Array(canvas.width*canvas.height).fill(-Infinity);
          const sun=new V(-.42,.74,.59).normalize();
          function fill(a,b,c,tex){
            const area=(b.y-c.y)*(a.x-c.x)+(c.x-b.x)*(a.y-c.y);
            if(Math.abs(area)<1e-8)return;
            const x0=Math.max(0,Math.floor(Math.min(a.x,b.x,c.x))),x1=Math.min(canvas.width-1,Math.ceil(Math.max(a.x,b.x,c.x)));
            const y0=Math.max(0,Math.floor(Math.min(a.y,b.y,c.y))),y1=Math.min(canvas.height-1,Math.ceil(Math.max(a.y,b.y,c.y)));
            for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){
              const i=((b.y-c.y)*(x-c.x)+(c.x-b.x)*(y-c.y))/area;
              const j=((c.y-a.y)*(x-c.x)+(a.x-c.x)*(y-c.y))/area;
              const k=1-i-j;
              if(i<0||j<0||k<0)continue;
              const id=y*canvas.width+x,z=i*a.z+j*b.z+k*c.z;
              if(z<depth[id])continue;
              depth[id]=z;
              if(tex){
                const u=Math.min(511,Math.floor(512*(a.u*i+b.u*j+c.u*k)));
                const v=Math.min(319,Math.floor(320*(1-a.v*i-b.v*j-c.v*k)));
                const off=4*(v*512+u);
                for(let t=0;t<3;t++)image.data[4*id+t]=tex[off+t];
              }else for(let t=0;t<3;t++)
                image.data[4*id+t]=255*(i*a.col[t]+j*b.col[t]+k*c.col[t]);
            }
          }
          for(const [side,cx,rot] of [['left',386,[.72,-.66,.47]],['right',945,[.84,.88,-.49]]]){
            const group=ui.hands[side].group;
            group.position.set(0,0,0);group.rotation.set(...rot);group.updateMatrixWorld(true);
            group.traverse(obj=>{
              if(!obj.isMesh)return;
              const a=obj.geometry.attributes,ix=obj.geometry.index.array;
              const nmat=new Matrix3().getNormalMatrix(obj.matrixWorld);
              const tex=obj.material.map?.image?.getContext('2d').getImageData(0,0,512,320).data;
              const pts=[];
              for(let k=0;k<a.position.count;k++){
                const p=new V().fromBufferAttribute(a.position,k).applyMatrix4(obj.matrixWorld);
                const n=new V().fromBufferAttribute(a.normal,k).applyNormalMatrix(nmat);
                const v={x:cx+p.x*2510,y:399-p.y*2510,z:p.z};
                if(tex){
                  v.u=a.uv.getX(k);v.v=a.uv.getY(k);
                }else {
                  v.col=new Color().fromBufferAttribute(a.color,k).multiplyScalar(.4+.77*Math.max(0,sun.dot(n))).convertLinearToSRGB().toArray();
                }
                pts.push(v);
              }
              for(let i=0;i<ix.length;i+=3)fill(pts[ix[i]],pts[ix[i+1]],pts[ix[i+2]],tex);
            });
          }
          g.putImageData(image,0,0);
        }
        document.body.replaceChildren(canvas);ui.dispose();
      },{m,xr:session(),key});
      await page.locator('canvas').screenshot({path:resolve(out,key+'.png')});
    }
  }finally{await launch.close();}
}
