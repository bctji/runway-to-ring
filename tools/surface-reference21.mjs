// Bake a practice view from real accepted descent samples. Never used to operate or reset the player's flight.
import {planLunar19,startLunar19,advanceLunar19} from '../web/src/lunar19.js';
import {descent21} from '../web/src/descent21.js';
import {writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const sites={};
for(const site of ['near','far']){
 const plan=planLunar19({epoch:0,route:'land',site,prop:30000,entryMode:'brake-interface',minimumReserve:500});
 const f=startLunar19(plan),tape=descent21();
 const s=advanceLunar19(f,plan.landingTime+.001,tape.record);
 const frames=tape.film(f);
 assert(s.phase==='surface'&&frames?.length>100);
 assert.equal(s.earthVisible,site==='near');
 const {x,y,mx,my,moonAlt,absoluteTime,gear,throttle,heading,nozzle,earthAlt,earthVisible,t}=s;
 sites[site]={plan:{siteLongitude:plan.siteLongitude,landingTime:plan.landingTime},result:{site,phase:'surface',x,y,mx,my,moonAlt,absoluteTime,gear,throttle,heading,nozzle,earthAlt,earthVisible,t,epoch:0},frames:frames.map(row=>row.map(v=>+v.toFixed(6)))};
}
writeFileSync(new URL('../web/src/reference21.js',import.meta.url),'// Practice records only. Rebuild via node tools/surface-reference21.mjs. MIT.\nexport const practice21='+JSON.stringify(sites)+';\n');
