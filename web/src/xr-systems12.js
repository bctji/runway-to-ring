// One source of truth for the highlighted and actionable seated switches.
import { flights12, actionFor12 } from './systems-panel12.js';
import { ACTION12,systemCondition12,gearLabel12 } from './systems12.js';

export {gearLabel12} from './systems12.js';
export function equipmentTiles12(ctx){
 const c=ctx.core,o=c.systems||null;
 const active=!!o&&!ctx.s.crashed&&!ctx.cityGuard?.hit;
 const row=(id,name,sub,ok=active)=>({id:'sys:'+id,name,sub,enabled:!!ok});
 const sw=(flag)=>!!(o?.switches&ACTION12[flag]),source=(i,label)=>{
   const reset=o?.fault&(257<<i);
   return row('source'+label,(reset?'RESET ':'ISOLATE ')+label,
     !o?'Source':(o.online[i]?'Live':'Offline')+'   '+Math.round(o.feed[i])+' V');
 };
 const drive=label=>row('drive'+label,(sw('cut'+label)?'START ':'CUT ')+label+' DRIVE','Independent fuel cutoff');
 const entries=[
   source(0,'L'),source(1,'R'),
   row('tie',o?.tieOpen?'AUTO TIE':'OPEN TIE',o?.tie?'Closed  ·  '+(o.tieW/1000).toFixed(1)+' kW':'Protected crossfeed'),
   row('heater',o?.heater?'SHED HEATER':'HEATER ON',o?.shed?'Shed':'Priority load control'),
   row('handle','GEAR  /  '+(o?.gear?'UP':'DOWN'),o?gearLabel12(o):'Gear handle',active&&!ctx.s.auto&&!ctx.direct07?.active),
   row('bypass',o?.override?'REARM LIMIT':'OVERRIDE','16 kPa  ·  Damage possible'),
   row('resetGear','RESET MOTORS','When cool'),
   row('pulse','PUMP PULSE',o?.pumpUs?'Pulse requested':'One second'),
   drive('L'),drive('R'),
   row('pump',sw('pumpOff')?'START PUMP':'STOP PUMP',o?'Cooling '+Math.round(o.cooling*100)+'%':'Cooling'),
   row('service',o?.groundRequested?'DISCONNECT':'GROUND POWER','Parked with brakes',active&&(o.groundRequested||c.m?._oc_service_available?.())),
   ...flights12.map(([k,title,where])=>row('new-'+k,title.toUpperCase(),where,true)),
   row('tripL','TRIP LEFT','Source protection'),row('shortL','SHORT LEFT','Fault lasts all flight'),
   row('sensor',sw('dataOff')?'RESTORE DATA':'DROP DATA','Test sensor loss'),
   row('current',o?'EQUIPPED':'EQUIP FLIGHT',o?'Active for this flight':'Keep current position',!o&&!ctx.s.crashed&&!ctx.cityGuard?.hit)
 ];
 return entries;
}
export function systemsPanel12(ctx,base){
 const o=ctx.core.systems;
 base.systems=true;
 base.top='SHIP SYSTEMS';
 base.entries.splice(3,24,...equipmentTiles12(ctx));
 base.entries[31].name='FLIGHT PANEL';
 base.entries[31].sub='Return to controls';
 base.state=o?'PAUSED  /  SYSTEMS':'CHOOSE A FLIGHT';
 base.telemetry=o?[
   ['GEAR',gearLabel12(o)+'   ·   '+(o.gear?'Handle down':'Handle up')],
   ['BUS V',o.feed.map(Math.round).join('   /   ')+'     Reserve '+(100*o.battery).toFixed(1)+'%'],
   ['HEAT','Skin '+Math.round(o.maxSkinK)+' K   ·   Dorsal bay '+Math.round(o.equipment[2])+' K'],
   ['POWER',(o.load).toFixed(1)+' kW   ·   Drive limit '+Math.round(100*o.authority)+'%']
 ]:null;
 if(o&&!base.lock)base.note=systemCondition12(o)+'   ·   B resumes flight and advances time';
 return base;
}
export function pressSystem12(ctx,xr,index,now){
 const tile=equipmentTiles12(ctx)[index-3];
 if(!tile?.enabled)return;
 const id=tile.id.slice(4);
 if(id.startsWith('new-')){
    if(!ctx.equipment.start(id.slice(4)))return;
    xr.outcome=null;xr.wasAirborne=false;
    xr.reset(tile.name+' · Choose Fly when ready.');
    return;
 }
 if(id==='current')ctx.equipment.begin(1,'power','');
 else if(id==='handle')xr.dispatch('gear',now);
 else{
    const name=actionFor12(id,ctx.core.systems);
    ctx.core.equipmentAction(name);
 }
 ctx.state.warp=ctx.state.debt=0;
}
