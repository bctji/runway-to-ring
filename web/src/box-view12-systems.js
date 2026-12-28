// Standalone report controls. Uses the same playhead and tick selection as
// the flight plots. The input is the portable numerical recording only. MIT.
export const boxSystems12 = String.raw`
const systemEventTypes=new Set(['Systems','Switch','Power','Sensor','Display','Gear command','Gear limit','Gear travel','Gear lock','Gear damage','Heat damage','Limit']);
const zoneKey=name=>'sys'+name.replace(' b','B');
const sysTables={bus:[],legs:[],heat:[],power:[],charts:new Map()};
const sysMode=(x,on,off)=>valid(x)?tr(x?on:off):missing;
const sysPct=x=>x>0&&x<.001?'<0.1%':x>.999&&x<1?'>99.9%':pct(x);
function registerCharts(){
 const add=(key,name,specs,help)=>{
   $('sysChart').append(new Option(tr(name),key));
   sysTables.charts.set(key,{name:tr(name),specs,help:tr(help)});
 };
 const percent=(label,id,tone)=>meter(label,id,tone,1,'%',100);
 const thrust=percent('Thrust limit','sysAuthority',mint);
 const controls=percent('Control','sysControl',lilac);
 const cooling=percent('Cooling','sysCooling',ice);
 const load=meter('Load','sysLoadKW',gold,2,'kW');
 add('flight','Flight',flightGraphs,'');
 add('power','Power and control',[
   meter('Left feed','sysFeedLV',ice,1,'V'),meter('Right feed','sysFeedRV',lilac,1,'V'),load,thrust,controls
 ],'Available thrust and control are fractions of full authority. The flight chart shows measured thrust.');
 add('sources','Sources and current',[
   percent('Left source','sysSourceL',ice),percent('Right source','sysSourceR',lilac),
   meter('Left amps','sysCurrentLA',mint,1,'A'),meter('Right amps','sysCurrentRA',gold,1,'A'),
   percent('Battery','sysBattery',ice)
 ],'Compare the two source reserves, current and remaining battery charge.');
 add('transfer','Power transfer',[
   meter('Left source','sysSourceLW',ice,2,'kW',.001),meter('Right source','sysSourceRW',lilac,2,'kW',.001),
   meter('Bus tie','sysTieW',mint,2,'kW',.001),meter('Ground','sysGroundW',gold,2,'kW',.001),
   meter('Battery','sysBatteryW',ice,2,'kW',.001)
 ],'Positive tie power flows from right to left. Positive battery power means discharge. Negative means charging.');
 add('gear','Gear travel',[
   percent('Request','sysGearDown',gold),percent('Nose','sysNosePos',ice),
   percent('Left','sysLeftPos',mint),percent('Right','sysRightPos',lilac),load
 ],'The request is 100% for down and 0% for up. Travel and downlock are recorded separately.');
 for(const leg of rec.systems.legs){
   const base='sys'+leg;
   add(leg,leg+' gear',[
     percent('Travel',base+'Pos',mint),meter('Local q',base+'QPa',ice,2,'kPa',.001),
     meter('Contact',base+'ForceN',gold,1,'kN',.001),meter('Hinge',base+'HingeNm',lilac,2,'kN·m',.001),
     percent('Strain',base+'Strain',red)
   ],tr('Local dynamic pressure and loads at the {0}. Inspect systems for lock and sensor states.',tr(leg+' gear').toLowerCase()));
   add(base+'Motor',leg+' motor',[
     percent('Travel',base+'Pos',mint),meter('Motor',base+'MotorW',gold,2,'kW',.001),
     meter('Motor heat',base+'MotorK',red,1,'K'),percent('Heat set',base+'HeatSet',lilac),load
   ],'Compare motor input with gear travel, motor temperature and permanent thermal weakening.');
 }
 for(const zone of rec.systems.zones){
   const base=zoneKey(zone);
   add(base,tr('{0} heat',tr(zone)),[
     meter('Heat flux',base+'FluxWm2',gold,2,'kW/m²',.001),meter('Skin',base+'K',ice,1,'K'),
     meter('Equipment',base+'EquipmentK',lilac,1,'K'),percent('Damage',base+'Damage',red),cooling
   ],tr('{0} incoming heat, skin and equipment temperatures, barrier damage and available cooling.',tr(zone)));
 }
}
function systemChart(key){
 const chart=sysTables.charts.get(key);if(!chart)return;
 $('sysChart').value=key;graphs=chart.specs;
 $('flightLegend').hidden=key!=='flight';$('sysPlots').hidden=key==='flight';
 text('sysPlots',chart.help);
 $('traces').setAttribute('aria-label',tr('{0} history. Use the slider or arrow keys to inspect a tick.',chart.name));
 $('plot').title=chart.help||tr('Select a point to inspect a tick.');
 setupGraphs();drawPlots();refresh();
}
function setupSystems(){
 $('sysTools').hidden=$('systems').hidden=false;
 for(const kind of systemEventTypes)eventTones.set(kind,kind.endsWith('damage')?red:
   kind==='Power'||kind==='Limit'||kind==='Gear limit'?gold:kind==='Gear lock'?mint:ice);
 registerCharts();
 $('sysChart').onchange=e=>systemChart(e.target.value);
 const jump=id=>{const b=$(id);b.focus({preventScroll:true});b.scrollIntoView({block:'center'});};
 $('inspectSystems').onclick=()=>jump('backToChart');
 $('backToChart').onclick=()=>jump('sysChart');
 for(const [i,side] of ['L','R'].entries()){
   const tableRow=elem('tr'),cells=Array.from({length:5},()=>elem('td'));
   tableRow.append(elem('th',tr(i?'Right':'Left')),...cells);$('sysBus').append(tableRow);
   sysTables.bus.push({side,cells});
 }
 for(const [name,key,format] of [
   ['Bus tie','sysTie',x=>sysMode(x,'Closed','Open')],['Shed','sysShed',yes],
   ['Battery','sysBattery',sysPct],['Load','sysLoadKW',x=>val(x,2,' kW')],
   ['Ground','sysGround',yes],['Cooling','sysCooling',sysPct],
   ['Thrust limit','sysAuthority',sysPct],['Control','sysControl',sysPct],
   ['Tie flow','sysTieW',x=>valid(x)?val(x/1000,2,' kW'):missing],
   ['Detached','sysLostKg',x=>val(x,1,' kg')]
 ]){
   const row=elem('div'),cell=elem('dd');
   row.append(elem('dt',tr(name)),cell);$('sysPower').append(row);
   sysTables.power.push({key,format,cell});
 }
 for(const leg of rec.systems.legs){
   const item=elem('div',null,'sys-leg'),heading=elem('div',null,'sys-row');
   const title=elem('b'),status=elem('output'),bar=elem('i'),door=elem('p'),loads=elem('p'),motor=elem('p');
   heading.append(title,status);item.append(heading,bar,door,loads,motor);$('sysLegs').append(item);
   sysTables.legs.push({leg,item,title,status,bar,door,loads,motor});
 }
 for(let i=0;i<8;i+=4){
   const table=elem('table'),head=elem('thead'),row=elem('tr'),body=elem('tbody');
   row.append(...['Zone','Skin K','Inside K','Damage'].map(key=>elem('th',tr(key))));
   head.append(row);
   table.append(head,body);$('sysHeat').append(table);
   for(const zone of rec.systems.zones.slice(i,i+4)){
     const tableRow=elem('tr'),temp=elem('td'),inside=elem('td'),damage=elem('td');
     tableRow.append(elem('th',tr(zone)),temp,inside,damage);body.append(tableRow);
     sysTables.heat.push({zone,key:zoneKey(zone),tableRow,temp,inside,damage});
   }
 }
}
// Search actual samples in the selected span, including a fault which
// already exists at the left edge or an earlier event no longer in the list.
function spanSystems(){
 let first=null,damage=null,hot=null;
 for(let i=lo;i<=hi;i++){
   if(get(i,'sysTick')!==t(i))continue;
   if(!first&&get(i,'sysFault'))first={i,key:'power',name:tr('Fault flag')};
   if(!damage)for(const leg of rec.systems.legs){
     const state=get(i,'sys'+leg+'State');
     if(state>=3&&state<=6||get(i,'sys'+leg+'DoorLost')){
       damage={i,key:leg,name:language==='en'?leg+' gear damage':tr('{0} gear damage',tr(leg+' gear'))};break;
     }
   }
   for(const {zone,key} of sysTables.heat){
     const k=get(i,key+'K');
     if(valid(k)&&(!hot||k>hot.k))hot={i,key,k,name:tr(zone)};
     if(!damage&&get(i,key+'Damage')>0)damage={i,key,name:tr('{0} heat damage',tr(zone))};
   }
 }
 const cue=(id,point)=>{
   const b=$(id);b.disabled=!point;
   b.title=point?tr('{0} at {1}',point.name+(valid(point.k)?' · '+val(point.k,1,' K'):''),offset(t(point.i)))+
     (point.i===lo?' · '+tr('present at start of view'):''):tr('No matching reading in this view');
   b.onclick=point?()=>{seek(point.i);systemChart(point.key);}:null;
 };
 cue('sysFirst',first);cue('sysDamage',damage);cue('sysPeak',hot);
 text('sysHot',hot?tr('Peak in view')+' · '+hot.name+' · '+tr('{0} at {1}',val(hot.k,1,' K'),offset(t(hot.i))):tr('No temperature in view'));
}
function drawSystems(i,pieces){
 const sys=rec.systems,read=key=>get(i,key),tick=t(i),absent=read('sysTick')!==tick;
 text('sysStamp',sys.provider+' · '+tr('Tick')+' '+tick);
 $('sysGrid').hidden=absent;
 if(absent){
   text('sysNote',tr('No systems observation at this tick.'));$('sysNote').dataset.warn='true';return;
 }
 const issues=[],fault=read('sysFault');
 const command=read('sysCommand'),serial=read('sysSerial'),refused=read('sysDenied');
 text('sysReceipt',command?tr('Last switch')+' · #'+serial+' · '+tr(sys.commands[command]??command)+
   ' · '+tr(refused&command?'denied':'requested'):tr('No recorded switch request'));
 $('sysReceipt').dataset.bad=String(!!(refused&command));
 const flags=sys.eventBits.filter((_,n)=>read('sysEvents')&(1<<n));
 text('sysChanges',flags.length?tr('This interval')+' · '+flags.map(k=>tr(k)).join(' · '):'');
 const active=sys.faultBits.filter((_,n)=>fault&(1<<n)).map(k=>tr(k));
 const other=fault&~((1<<sys.faultBits.length)-1);
 if(other)active.push(tr('Other flags')+' '+other);
 text('sysFaults',!valid(fault)?tr('Fault flags unavailable'):active.length?active.join(' · '):tr('No fault flags set'));
 $('sysFaults').dataset.bad=String(!!active.length);
 if(active.length)issues.push(...active);
 for(const {side,cells} of sysTables.bus){
   const sensor=read('sysSensor'+side);
   put(cells[0],fmt(read('sysFeed'+side+'V'),1));put(cells[1],fmt(read('sysCurrent'+side+'A'),1));
   put(cells[2],sysPct(read('sysSource'+side)));put(cells[3],sysMode(read('sysDisplay'+side),'On','Off'));
   put(cells[4],sysMode(sensor,'Valid','Invalid'));
   cells[3].dataset.bad=String(read('sysDisplay'+side)===0);cells[4].dataset.bad=String(sensor===0);
   if(sensor===0)issues.push(tr('{0} sensor invalid',tr(side==='L'?'Left':'Right')));
 }
 for(const {cell,key,format} of sysTables.power)put(cell,format(read(key)));
 for(const [key,name] of [['sysAuthority','Thrust'],['sysControl','Control'],['sysCooling','Cooling']]){
   const x=read(key);if(valid(x)&&x<1)issues.push(tr('{0} at {1}',tr(name),sysPct(x)));
 }
 const inhibit=read('sysInhibit'),request=read('sysGearDown');
 text('sysCommand',tr('Request')+' '+sysMode(request,'down','up')+' · '+tr('Override')+' '+yes(read('sysOverride')).toLowerCase()+
   ' · '+tr('Inhibit')+' '+code(sys.inhibits,inhibit).toLowerCase());
 if(inhibit)issues.push(tr('Gear inhibited')+' · '+code(sys.inhibits,inhibit));
 for(const {leg,item,title,status,bar,door,loads,motor} of sysTables.legs){
   const value=k=>read('sys'+leg+k);
   const state=value('State'),reason=value('Reason'),lost=value('DoorLost'),pos=value('Pos');
   const damage=state>=3&&state<=6||lost,signal=value('Valid'),lock=value('Locked');
   const stateName=lost&&state===5?tr('Gear and door separated'):lost&&state===0?tr('Door separated'):
     code(sys.states,state)+(lost?' · '+tr('Door separated').toLowerCase():'');
   const description=stateName+(damage&&reason?' · '+code(sys.reasons,reason):'');
   const part=language==='en'?leg:tr(leg+' gear');
   put(title,part+' · '+description);title.dataset.bad=item.dataset.bad=String(!!damage);
   put(status,state===5?tr('Lost at')+' '+sysPct(pos):sysPct(pos)+' · '+sysMode(lock,'Locked','Unlocked'));
   bar.style.setProperty('--w',valid(pos)?clamp(pos*100,0,100)+'%':'0');
   put(door,(lost?tr('Door separated'):tr('Door')+' '+sysPct(value('Door')))+' · '+tr('Inner')+' '+sysPct(value('Inner'))+
     ' · '+tr('Sensor')+' '+sysMode(signal,'Valid','Invalid').toLowerCase());
   door.dataset.bad=String(signal===0||!!lost);
   const q=value('QPa');
   put(loads,(valid(q)?val(q/1000,2,' kPa'):missing)+' · '+tr('Contact')+' '+val(value('ForceN'),0,' N')+
     ' · '+tr('Hinge')+' '+val(value('HingeNm'),0,' N·m'));
   put(motor,tr('Motor')+' '+val(value('MotorW'),0,' W')+' · '+val(value('MotorK'),0,' K')+
     ' · '+tr('Strain')+' '+sysPct(value('Strain'))+' · '+tr('Heat set')+' '+sysPct(value('HeatSet')));
   if(state>=2||lost)issues.unshift(part+' '+description.toLowerCase());
   if(signal===0)issues.push(tr('{0} sensor invalid',tr(leg+' gear')));
 }
 let hottest=null,affected=0;
 for(const {zone,key,tableRow,temp,inside,damage} of sysTables.heat){
   const k=read(key+'K'),d=read(key+'Damage');
   put(temp,fmt(k,1));put(inside,fmt(read(key+'EquipmentK'),1));
   put(damage,sysPct(d));damage.dataset.bad=String(d>0);
   tableRow.dataset.peak='false';
   if(d>0)affected++;
   if(valid(k)&&(!hottest||k>hottest.k))hottest={k,tableRow,zone};
 }
 if(hottest)hottest.tableRow.dataset.peak='true';
 if(affected)issues.push(language==='en'&&affected===1?'1 heat-damaged zone':tr('{0} heat-damaged zones',affected));
 $('sysNote').dataset.warn=String(!!issues.length);
 text('sysNote',issues.length?issues.join(' · '):tr('Compare the gear request with each leg’s travel, lock and sensor reading.'));
 if(issues.length)pieces.push(issues.slice(0,2).join(' · ')+(issues.length>2?' · '+tr('See systems below.'):language==='zh-Hans'?'。':'.'));
}
`;
