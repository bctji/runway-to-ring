// Reproducible display-only instrument checks. Synthetic states, no flight claims.
// Run from the Web 07 tree after installing QA and flight/web dependencies.
import { createRequire } from 'node:module';
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import assert from 'node:assert/strict';
if (import.meta.main && !process.env.NODE_TEST_CONTEXT) {
  const root = resolve(import.meta.dirname,'../..');
  const require = createRequire(import.meta.url);
  const {chromium} = require(resolve(root,'qa/node_modules/playwright'));
  const {build} = require(resolve(root,'node_modules/esbuild'));
  const out = resolve(root,'proof/windshield07');
  mkdirSync(out,{ recursive:true });
  const checks = {};
  const result = await build({ stdin: { resolveDir: import.meta.dirname, contents:`
    export { drawWindshield, layout, vsiRange, needle, powerY, yawX } from '../src/windshield-draw.js';
    export { motion, guidance } from '../src/windshield-math.js';
    export { PerspectiveCamera, Vector3 } from '../../node_modules/three/build/three.module.js';
  ` }, bundle:true, write:false, format:'iife', globalName:'WS' });
  const browser = await chromium.launch({channel:'chrome',headless:true,args:['--disable-webgl','--mute-audio','--disable-background-networking']});
  try {
    const page = await browser.newPage();
    page.on('pageerror', e => console.error(e));
    await page.setContent('<style>body{margin:0;background:linear-gradient(155deg,#183747,#86b2ca 36%,#bdb9a4 60%,#25444c 75%,#112937);color:white;font:13px system-ui}span{position:absolute;top:10px;left:10px;background:#091925de;padding:9px;border-radius:6px;letter-spacing:.08em}canvas{display:block}</style><span>INSTRUMENT CHECK · SIMULATED DATA</span><canvas></canvas>');
    await page.addScriptTag({content:result.outputFiles[0].text});
    for (const [name,w,h,rate,pitch,options] of [
      ['climb',1440,900,5.1,7,{}],['level',1280,720,0,4,{}],['descent',1440,900,-5.1,15,{}],
      ['compact',800,540,-5.1,15,{}],['narrow',390,844,5.1,5,{touch:true}],
      ['landscape',853,393,-5.1,15,{touch:true}],['controls',1024,600,0,4,{controls:true}],
      ['aligned',1280,720,0,0,{aligned:true}],['chase',1280,720,0,4,{chase:true}],
    ]) {
      await page.setViewportSize({width:w,height:h});
      const record = await page.evaluate(({w,h,rate,pitch,options})=>{
        const { PerspectiveCamera,Vector3,motion,guidance,layout,drawWindshield,vsiRange,needle,powerY,yawX } = WS;
        const canvas = document.querySelector('canvas'), g = canvas.getContext('2d');
        canvas.width=w; canvas.height=h;
        const camera = new PerspectiveCamera(60,w/h,.1,1000);
        const rad=Math.PI/180, p=pitch*rad, v=94;
        const axes={ fwd:[0,Math.cos(p),Math.sin(p)],right:[1,0,0],down:[0,Math.sin(p),-Math.cos(p)] };
        camera.lookAt(new Vector3(0,axes.fwd[2]+.12*axes.down[2],-(axes.fwd[1]+.12*axes.down[1])));
        camera.updateMatrixWorld();
        const s={t:127,auto:0,tas:v,alpha:pitch-Math.asin(rate/v)/rad,beta:0,vs:rate,alt:200,throttle:.68,hdg:0};
        const aim={ throttle:.6, yaw:-.13, pitch:.15, roll:-.25 };
        const ctx={ s, axes, P:[0,0,200], camera, START:{lat:32.91}, state:{warp:1,running:1},
          input:{hands:{roll:-.1,pitch:0,yaw:.04,throttle:.70}}, core:{},
          direct07:{active:true,cue:{t:127,aim,pitchDeg:pitch+6,bankDeg:-8,headingDeg:7}} };
        if (options.aligned) Object.assign(ctx.direct07.cue,{pitchDeg:0,bankDeg:0,headingDeg:0,aim:ctx.input.hands});
        if (options.chase) {
          ctx.cam=[0,-70,214];
          camera.lookAt(new Vector3(0,-14,-70));camera.updateMatrixWorld();
        }
        const box=layout(w,h,options), m=motion(ctx), cue=guidance(ctx,true), range=vsiRange(rate,false);
        const symbols=drawWindshield(g,box,ctx,m,cue,range);
        return {needle:needle(box,rate,range),power:[powerY(box,0),powerY(box,1)],yaw:yawX(box,1)-yawX(box,-1),
          w:box.w,symbols,pitch:m.pitch,path:m.path};
      },{w,h,rate,pitch,options});
      const {pivot,tip}=record.needle;
      assert(pivot[0] > tip[0] && Math.sign(pivot[1]-tip[1])===Math.sign(rate));
      assert(record.yaw<=record.w*.36 && record.yaw<record.power[0]-record.power[1]);
      assert(Math.abs(record.pitch-pitch)<1e-7);
      assert(Math.abs(record.path-Math.asin(rate/94)*180/Math.PI)<1e-7);
      assert(record.symbols.travel && record.symbols.nose && record.symbols.command);
      const file=resolve(out,'instrument-'+name+'.png');
      await page.screenshot({path:file});
      checks[name]={width:w,height:h,rate,...record};
      console.log(name, JSON.stringify(record));
    }
    writeFileSync(resolve(out,'instrument-checks.json'),JSON.stringify({synthetic:true,checks},null,2));
  } finally { await browser.close(); }
}
