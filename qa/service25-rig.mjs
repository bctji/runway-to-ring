// A probe on the simulated XR runtime. The app owns both input readers,
// the vessel, the walk, and every clock after the compositor's timestamp.
// No click handlers, host actions, commands or state setters are called here.
export function instrument25(panel){
  const r=window.rig;
  r.stepMS=100;
  r.lock25=()=>{
    const c=orbitSketch.core,d=c.depot17,m=c.m,g=d?.generation;
    r.same25=()=>c===orbitSketch.ctx.core&&c.m===m&&c.depot17===d&&d?.generation===g;
  };
  r.read25=()=>{
    const {ctx,core:c,state}=orbitSketch,x=ctx.xr,a=ctx.advice25,v=ctx.service25;
    const u=a?.active?a.ui:v?.active?v.ui:null,f=u?.field,p=u?.pad||u?.pointer;
    const glass=u?.glass,hands=glass?.hands;
    const glove=k=>({tracked:!!x[k]?.ray,shown:hands?.[k].group.visible,
      beam:hands?.[k].beam.visible,grip:hands?.[k].group.position.toArray()});
    // Keep the raw public block for clock/identity comparisons. The desk
    // also displays a detached preflight check before installation.
    const o=v?.active?v.details():null,h=v?.op?.readHull(),b=ctx.input.hands;
    // Only inspect presentation ownership, never the fault bits, materials
    // or private diagnostic state. The UI must use its own measured reports.
    const fixture=ctx.craft.group.getObjectByName('Pad 2 · exterior service');
    const mount=fixture?.getObjectByName('R-25');
    const scene={walk:!!ctx.walk?.v?.on,installed:!!fixture?.visible&&fixture.parent===ctx.craft.group,
      marker:!!mount?.visible,drone:!!fixture?.getObjectByName('EM-2')?.visible,
      tools:mount?.children.filter(m=>m.name==='R-25 · magnetic tool'&&m.visible).length||0};
    // Measure the rendered camera in the actual craft basis. This camera
    // is the walker's midpoint for visibility, with the two eye offsets
    // applied only during the separate XR passes.
    if(o?.tech?.actor&&mount&&scene.walk&&ctx.walk.v.cam){
      const camera=ctx.walk.v.cam,toShip=ctx.craft.group.matrixWorld.clone().invert();
      const eye=camera.position.clone().applyMatrix4(toShip),p=o.tech.eye;
      const front=eye.clone().set(0,0,-1).applyQuaternion(camera.quaternion).transformDirection(toShip);
      const sight=eye.clone().set(Math.sin(p.yaw)*Math.cos(p.pitch),Math.sin(p.pitch),-Math.cos(p.yaw)*Math.cos(p.pitch));
      const marker=mount.position.clone().sub(eye);
      Object.assign(scene,{camera:eye.toArray(),front:front.toArray(),range:marker.length(),
        offset:Math.hypot(eye.x-p.x,eye.y-p.y,eye.z-p.z),pointing:front.dot(sight),
        aim:front.dot(marker.normalize()),visible:ctx.craft.group.visible,
        stage:ctx.craft.group.parent===ctx.walk.v.stage.scene});
    }
    const positions=x.pose?.views?.map(eye=>eye.transform.position);
    const [l,q]=positions||[];
    return {n:r.n,clock:r.clock,reads:x.readCount,xr:x.active,menu:x.menu,drawn:x.drawn,
      ready:state.whole&&!state.held,held:state.held?.words,
      eyes:x.pose?.views?.map(eye=>eye.eye),ipd:l&&q&&Math.hypot(l.x-q.x,l.y-q.y,l.z-q.z),
      left:glove('left'),right:glove('right'),heading:r.heading,pitch:r.pitch||0,lean:r.lean,back:r.back||0,
      lock:p?.lock,neutral:p?.neutral,armed:p?.armed,lang:f?.lang,
      targets:u?.targets?.map(({id,label,disabled,x,y,w,h})=>({id,label,disabled,x,y,w,h})),
      copilot:a?.active,goal:a?.ui?.goal,card:f?.card,rows:f?.rows,reason:f?.reason,
      advice:a?.active?a.ui.snapshot?.service:undefined,desk:u?.group.visible,
      service:v?.active,paused:v?.paused,camera:v?.camera,actor:o?.tech?.actor,tech:o?.tech,
      hull:h,displayGate:o?.hull.eligible,pending:o?.pending,branch:o?.branch,notice:o?.notice,
      display:f?.cards&&{choice:f.choice,help:f.help,message:f.message,task:f.task,
        aligned:f.aligned,fraction:f.fraction,progress:f.progress,cards:f.cards,
        panel:glass?.frame.visible,bar:glass?.bar.mesh.visible,reticle:glass?.reticle.visible},
      scene,same:r.same25?.(),onDeck:!!c.deck?.onDeck,pad:c.deck?.pad,height:c.deck?.height,
      fuel:c.s.prop,tank:c.depot17?.stock,gear:c.s.gear,brake:b.brake,auto:c.s.auto,
      hit:!!(c.s.crashed||ctx.cityGuard?.hit),station:c.s.t,throttle:c.s.throttle,guard:c.guard?.on,
      controls:[b.pitch,b.roll,b.yaw,b.tx,b.ty,b.tz,b.throttle,b.gear,b.brake],
      other:!!(ctx.moon21?.active||ctx.pilot22?.active||ctx.home24?.active||x.escape?.active||
        x.review?.active||ctx.cinema?.playing||ctx.replay?.playing||ctx.walk?.v?.arrival?.clock?.playing),
      triangles:ctx.renderer.info.render.triangles,calls:ctx.renderer.info.render.calls};
  };
  // Rotate a tracked wrist to point from the actual hand, instead of
  // teleporting a ray origin over a target. The resting ray misses the sheet.
  r.point25=(side,button)=>{
    const controller=r[side],p=controller.gripSpace.position;
    const x=button?panel.x+((button.x+button.w/2)/panel.pixelsX-.5)*panel.width-p.x:0;
    const y=button?panel.y+(.5-(button.y+button.h/2)/panel.pixelsY)*panel.height-p.y:-1;
    const z=button?panel.z-p.z:-.4;
    const w=Math.hypot(x,y,z)-z,n=Math.hypot(x,y,w);
    const rotation={x:y/n,y:-x/n,z:0,w:w/n};
    controller.gripSpace.orientation={...rotation};
    controller.targetRaySpace={position:{...p},orientation:rotation};
  };
  for(const side of ['L','R']){
    // Rest the gloves just below the desk's translated hint row.
    r[side].gripSpace.position.y=-.38;
    r.point25(side,null);
  }

  // Test the application's previous accepted frame *before* the next
  // controller sample. Observe one readback and its matching state together.
  // No action during loading counts towards an event budget.
  r.observe25=({event,limit,shot,op,start})=>new Promise((resolve,reject)=>{
    if(r.before)return reject(Error('Unfinished controller sequence'));
    const first=performance.now();
    let last=first,count=0,armed=false,pressed=false,cut=null;
    const timer=setInterval(()=>{
      const now=performance.now();
      if(r.s.ended||now-last>45000||now-first>165000)done('XR stalled');
    },1000);
    function done(reason){
      clearInterval(timer);r.before=null;r.grab=false;
      if(pressed)r.R.gamepad.buttons[0].pressed=false;
      if(reason){reject(Error(event+' at XR frame '+r.n+' · '+reason));return}
      try{
        const state=r.read25(),{advice25:a,service25:s}=orbitSketch.ctx;
        const g=a.active?a.ui.glass?.g:s.active&&s.paused?s.ui.glass?.panel?.g:null;
        resolve({state,cut,img:shot?r.img:null,stats:shot?r.stats:null,panel:shot&&g?g.canvas.toDataURL():null});
      }catch(e){reject(e)}
    }
    r.img=null;r.grab=false;
    r.before=()=>{
      try{
        last=performance.now();
        if(armed&&r.img)return done();
        const {ctx,core,state}=orbitSketch,x=ctx.xr,s=ctx.service25,a=ctx.advice25;
        if(!state.whole||state.held||!x.drawn)return;
        if(++count>limit)return done('missed event in '+limit+' ready frames');
        if(armed)return;
        const f=s?.ui?.field,p=s?.ui?.pad,h=s?.op?.readHull();
        if(start&&count===1){r.R.gamepad.buttons[0].pressed=pressed=true;return}
        if(pressed&&count>=3&&event!=='loss'){r.R.gamepad.buttons[0].pressed=pressed=false;}
        if(event==='loss'&&!cut&&h.op===1&&h.elapsedMs>=300){
          cut=r.read25();r.loss=r.L.gripSpace;
        }
        const ready=()=>{
          switch(event){
            case 'seat':return x.menu&&!a.active&&!s.active&&!x.release25&&x.left?.ray&&x.right?.ray;
            case 'advice':return a.active&&a.ui.field&&a.ui.pointer.armed;
            case 'panel':return s.active&&s.paused&&f?.paused&&p.frame&&!p.neutral&&!p.lock;
            case 'live':return s.active&&!s.paused&&f&&!f.paused&&!p.neutral;
            case 'aligned':return s.active&&!s.paused&&f?.aligned&&s.op.tech.mode==='hold'&&!p.neutral;
            case 'loss':return cut&&s.paused&&p.lock==='focus'&&!s.op.pending&&!h.op;
            case 'work':return h.op===op&&h.elapsedMs>=h.targetMs*.4;
            case 'done':return h.lastOp===op&&!h.op&&!s.op.pending;
            case 'aboard':return f?.actor===0&&!s.paused&&!p.neutral;
            case 'air':return !core.deck.onDeck&&core.deck.height>12;
            case 'frame':return true;
            default:throw Error('Unknown event '+event);
          }
        };
        if(count<2||!ready())return;
        if(!shot)return done();
        r.grab=armed=true;
      }catch(e){done(String(e))}
    };
  });
}

// Check variations within each eye, not just differing sums between two
// halves. Decode the exact PNG being saved, without a second WebGL read.
export async function inspectStereo25(){
  const image=new Image();image.src=rig.img;await image.decode();
  const c=document.createElement('canvas');
  c.width=image.naturalWidth;c.height=image.naturalHeight;
  const g=c.getContext('2d',{willReadFrequently:true});
  g.drawImage(image,0,0);
  const pixels=g.getImageData(0,0,c.width,c.height).data,w=c.width/2;
  const colours=[new Set(),new Set()],bands=[];
  let delta=0;
  for(let y=40;y<c.height-40;y+=5)for(let x=40;x<w-40;x+=5){
    const i=4*(y*c.width+x);
    for(let side=0;side<=1;side++){
      const k=i+4*side*w;
      colours[side].add(((pixels[k]>>4)<<8)+((pixels[k+1]>>4)<<4)+(pixels[k+2]>>4));
    }
    if(Math.abs(pixels[i]-pixels[i+4*w])+Math.abs(pixels[i+1]-pixels[i+4*w+1])+
      Math.abs(pixels[i+2]-pixels[i+4*w+2])>18)delta++;
  }
  // At the centred 0.94 m lens view this band crosses the R-25 serial
  // plate, orange indices and lead. Exclude the reticle in the middle.
  for(let side=0;side<2;side++){
    const tones=new Set();
    let warm=0;
    for(let dy=-18;dy<=18;dy++)for(let dx=-165;dx<=165;dx++){
      if(Math.abs(dx)<38)continue;
      const k=4*((c.height/2+dy)*c.width+w*(side+.5)+dx);
      const red=pixels[k],green=pixels[k+1],blue=pixels[k+2];
      tones.add((red>>4)*256+(green>>4)*16+(blue>>4));
      if(red>110&&green>40&&red>1.04*green&&green>1.28*blue&&red-blue>55)warm++;
    }
    bands.push({warm,tones:tones.size});
  }
  return {width:c.width,height:c.height,colours:colours.map(s=>s.size),delta,bands};
}
