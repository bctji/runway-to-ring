// Isolated 2D fixture textures. No game, recorder, XR session or WebGL context.
import {createRequire} from 'node:module';
import {mkdirSync} from 'node:fs';
import {resolve} from 'node:path';
import {build} from 'esbuild';
if(import.meta.main&&!process.env.NODE_TEST_CONTEXT){
  const root=resolve(import.meta.dirname,'../..'),out=resolve(root,'proof/xr-review09');
  const {chromium}=createRequire(import.meta.url)(resolve(root,'qa/node_modules/playwright'));
  const result=await build({stdin:{resolveDir:import.meta.dirname,contents:`
    export {fixture08} from './xr-hud08-cases.mjs';
    export {VR_MENU,PANEL} from '../src/xr-seat.js';
    export {panel08,drawPanel08} from '../src/xr-hud08-draw.js';
    export {reviewPanel} from '../src/xr-review-ui09.js';
    export {drawReview09} from '../src/xr-review-paint09.js';
  `},bundle:true,write:false,format:'iife',globalName:'VR'});
  mkdirSync(out,{recursive:true});
  const browser=await chromium.launch({channel:'chrome',headless:true,args:['--disable-webgl','--mute-audio','--disable-background-networking']});
  try{
    const page=await browser.newPage({viewport:{width:1440,height:1024}});
    page.on('pageerror',e=>console.error(e));
    await page.setContent('<style>body{margin:0;background:#050b10}canvas{display:block}</style><canvas></canvas>');
    await page.addScriptTag({content:result.outputFiles[0].text});
    for(const name of ['seat','impact','list','more','empty','film','seek','compact']){
      await page.evaluate(name=>{
        const {fixture08,panel08,drawPanel08,reviewPanel,drawReview09,PANEL,VR_MENU}=VR;
        const {ctx,xr}=fixture08('launch');
        const items=[
          ['Impact','The Ring · Over the floor','Just now',23.72],
          ['Bookmark','DFW 17C to Pad 2','Dec 27, 2026 · 12:04 PM',30],
          ['Stop','Pad 2 arrival','Dec 27, 2026 · 11:52 AM',30],
          ['Impact','Roll over the river','Dec 27, 2026 · 11:32 AM',11.2],
          ['Bookmark','Free flight over Dallas','Dec 27, 2026 · 11:14 AM',21.6],
          ['Impact','Mach 1 pass','Dec 27, 2026 · 10:40 AM',0],
        ].map(([cause,title,when,duration])=>({cause,title,when,duration,available:duration>0}));
        const seat=name==='seat'||name==='impact',list=['list','more','empty'].includes(name);
        const v={mode:list?'list':'film',items:name==='empty'?[]:name==='more'?items.slice(-1):items,
          at:8.6,duration:23.72,rate:name==='seek'?.25:1,paused:name!=='compact',angle:'Chase',
          title:'The Ring · Over the floor',reading:'182 m/s   ·   102 m FLOOR   ·   75% PWR',
          controls:name!=='compact',more:list&&name!=='empty',page:name==='more'?1:0,selected:list?1:0};
        const plane=seat?PANEL:reviewPanel(v);
        const c=document.querySelector('canvas');
        c.width=plane.pixelsX;c.height=plane.pixelsY;
        const g=c.getContext('2d');
        if(seat){
          xr.menu=true;ctx.direct07.active=false;
          if(name==='impact')ctx.s.crashed=1;
          drawPanel08(g,panel08(ctx,xr,'',name==='impact'?'IMPACT':'PILOT',ctx.blackbox.summary()),[]);
        }else drawReview09(g,v,name==='list'?'clip-0':name==='seek'?'seek':null,.73);
      },name);
      await page.locator('canvas').screenshot({path:resolve(out,name+'.png')});
      console.log('Display fixture',name);
    }
  } finally {await browser.close();}
}
