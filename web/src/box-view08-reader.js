// Runs in the read-only HTML, not in the game. The two script strings
// share a closure in that document and require no parent window or store. MIT.
export const boxReader08 = String.raw`
const $=id=>document.getElementById(id);
let language=document.documentElement.lang;
let {tr,detail,fieldLabel}=project20(catalog20,language);
// Save only template text, never numbers, keys or text supplied by a clip.
const copy20=[];
const walker20=document.createTreeWalker(document.querySelector('main'),4);
while(walker20.nextNode()){
 const node=walker20.currentNode,original=node.nodeValue,key=original.trim();
 if(key)copy20.push(()=>{node.nodeValue=original.replace(key,()=>tr(key));});
}
for(const node of document.querySelectorAll('[title],[aria-label]'))for(const attr of ['title','aria-label']){
 const key=node.getAttribute(attr);
 if(key)copy20.push(()=>node.setAttribute(attr,tr(key)));
}
function localizeTemplate(){
 document.documentElement.lang=language;
 $('reportLanguage').value=language;
 for(const apply of copy20)apply();
}
const rec=JSON.parse($('recording').textContent),rows=rec.rows,hz=rec.hz,end=rows.length-1;
const field=new Map(rec.fields.map((name,i)=>[name,i]));
const get=(i,key)=>{
 if(rec.systems&&key.startsWith('sys')&&rows[i]?.[field.get('sysTick')]!==rows[i]?.[field.get('tick')])return null;
 return rows[i]?.[field.get(key)]??null;
};
const t=i=>get(i,'tick');
const missing='—',valid=Number.isFinite,clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const fmt=(x,d=1)=>valid(x)?(Math.abs(x)<.5/10**d?0:x).toFixed(d):missing;
const val=(x,d=1,u='')=>valid(x)?fmt(x,d)+u:missing;
const pct=x=>valid(x)?fmt(100*x,1)+'%':missing;
const quantity=(x,d=1)=>valid(x)?Math.abs(x)>=1000?fmt(x/1000,2)+' km':fmt(x,d)+' m':missing;
const code=(names,n)=>valid(n)?(names[n]?detail(names[n]):tr('Code')+' '+n):missing;
const yes=x=>valid(x)?tr(x?'On':'Off'):missing;
const put=(el,text)=>{if(el.textContent!==String(text))el.textContent=text;};
const text=(id,v)=>put($(id),v);
const elem=(tag,content=null,cls='')=>{
 const e=document.createElement(tag);if(content!==null)put(e,content);if(cls)e.className=cls;return e;
};
const clock=(seconds,d=2)=>{
 if(!valid(seconds))return missing;
 const scale=10**d,n=Math.round(Math.abs(seconds)*scale);
 return (seconds<0?'−':'')+String(Math.floor(n/(60*scale))).padStart(2,'0')+':'+
  (n%(60*scale)/scale).toFixed(d).padStart(d?d+3:2,'0');
};
const mint='#67e7c5',gold='#ffc272',ice='#82caff',red='#ff8c80',lilac='#c0a3ff';
const tones=[mint,ice,lilac,gold,'#ff9a76','#ffd99d','#91afe7'];
const ownerColor=i=>tones[get(i,'owner')]||'#a9b8c9';
const ownerName=i=>code(rec.owners,get(i,'owner'));
const actionNames=['None','Roll','Pull','Stand','Flare','Ease','Glide','Brake','Away','Hover'];
const eventTones=new Map(Object.entries({Takeover:gold,Handback:mint,Impact:red,Touchdown:mint,'Dry tank':red,Parked:mint,Guard:gold,Bookmark:lilac,Recovery:red,Reference:'#b2c5da'}));
const eventTone=type=>eventTones.get(type)||ice;
const events=rec.events.slice().sort((a,b)=>a.tick-b.tick);
const firstTick=t(0),lastTick=t(end);
const offset=tick=>clock((tick-firstTick)/hz);
const axes=[['Pitch','Pitch'],['Roll','Roll'],['Yaw','Yaw'],['Lever','Lever'],['Forward','X'],['Right','Y'],['Down','Z']];
const meter=(name,key,color,d,unit,k=1)=>({name,key,color,d,unit,k});
const flightGraphs=[meter('Drive','drive',mint,1,'%',100),meter('Main thrust','thrust','#8fd7fa',1,'kN',.001),
 meter('Fuel','fuel',lilac,1,'kg'),meter('Speed','speed','#a1df9e',1,'m/s'),meter('Climb','vs','#ffb589',1,'m/s')];
let graphs=flightGraphs;
const hold=i=>get(i,'form')===1?tr('Relative'):get(i,'form')===2?tr('Rolling'):
  language!=='en'&&get(i,'sas')===4?tr('Stability port'):code(['Hold','Prograde','Retrograde','Target','Port','Deck'],get(i,'sas'));
const terms=[['aeroUp','Air'],['mainUp','Main engine'],['jetsUp','Small jets'],['gravityUp','Gravity'],['wheelsUp','Wheels'],['netUp','Net']];
function forces(i){
  const ref=get(i,'upBasis');
  $('balance').hidden=!valid(ref);
  if(!valid(ref))return;
  text('upref',tr(ref===1?'UP TO RING AXIS':'UP FROM EARTH'));
  const max=Math.max(1,...terms.map(([field])=>Math.abs(get(i,field)||0)));
  for(const term of terms){
    if(!term[2]){
      const box=elem('div');term[2]=elem('b');term[3]=elem('i');
      box.append(elem('span',tr(term[1])),term[2],term[3]);$('vectors').append(box);
    }
    const v=get(i,term[0]);
    put(term[2],valid(v)?(v>.0005?'+':'')+val(Math.abs(v)<.0005?0:v,3,' m/s²'):missing);
    const w=(v||0)*50/max;
    term[3].style.setProperty('--x',(50+Math.min(0,w))+'%');
    term[3].style.setProperty('--w',Math.abs(w)+'%');
    term[3].style.setProperty('--tone',v<0?'#ffb589':'#72e6c5');
  }
}
const state=[
 ['Pitch',i=>val(get(i,'pitch'),1,'°')],['Bank',i=>val(get(i,'roll'),1,'°')],['Heading',i=>val(get(i,'heading'),1,'°')],
 ['Altitude MSL',i=>quantity(get(i,'alt'))],['Frame height',i=>quantity(get(i,'height'))],
 ['Local Mach',i=>val(get(i,'localMach'),3,'')],['Sound speed',i=>val(get(i,'sound'),1,' m/s')],
 ['Air temperature',i=>valid(get(i,'airK'))?val(get(i,'airK')-273.15,1,' °C'):missing],
 ['Ring density',i=>pct(get(i,'ringDensityRatio'))],['Through Ring air',i=>val(get(i,'ringAirSpeed'),1,' m/s')],
 ['Load',i=>val(get(i,'g'),2,' g')],['Clearance',i=>quantity(get(i,'clearance'))],
 ['Main thrust available',i=>val(get(i,'available'),0,' N')],['Fuel before tick',i=>val(get(i,'fuelBefore'),2,' kg')],
 ['Translation jets',i=>val(get(i,'rcs'),3,' m/s²')],['Nozzle',i=>val(get(i,'nozzle'),1,'°')],
 [rec.systems?'Gear request':'Gear',i=>valid(get(i,rec.systems?'sysGearDown':'gear'))?tr(get(i,rec.systems?'sysGearDown':'gear')?'Down':'Up'):missing],['Brake to core',i=>pct(get(i,'brake'))],
 ['Stability mode',hold],['Guard action',i=>code(actionNames,get(i,'action'))],['Native warning',i=>yes(get(i,'hopeless'))],
 ...[['Pitch request','wantPitchNm'],['Pitch limit ±','maxPitchNm'],['Pitch applied','torqueY']].map(([label,key])=>
   [label,i=>valid(get(i,key))?val(get(i,key)*1e-6,2,' MN·m'):missing])
];
let lo=0,hi=end,idx=0,span=0,activeEvent=-1,lastMark=-1,side=false;
let inScope=[],eventList=[],page=-1,highlight=null,shapes=null,trackMap=null;
let playing=false,raf=0,fromStamp=0,fromTick=0,dragging=false;
const tickIndex=target=>{
 let a=0,b=end;
 while(a<b){const m=(a+b)>>1;if(t(m)<target)a=m+1;else b=m;}
 return a;
};
const pick=target=>{
 let i=tickIndex(target);
 if(i&&Math.abs(target-t(i-1))<Math.abs(t(i)-target))i--;
 return clamp(i,lo,hi);
};
const label=(name,tone)=>{
 const e=elem('span',null,'marker');e.style.setProperty('--tone',tone);e.append(elem('i'),document.createTextNode(name));
 return e;
};
function setupGraphs() {
 for(const id of ['values','scales']){
   const node=$(id);
   node.replaceChildren(node.firstElementChild);
 }
 for(const spec of graphs) {
   const box=elem('div'),num=elem('b'),place=elem('span'),unit=elem('small',spec.unit);
   place.id='m-'+spec.key;num.style.setProperty('--tone',spec.color);
   num.append(place,unit);box.append(elem('span',tr(spec.name)),num);$('values').append(box);
   spec.cell=num;spec.place=place;spec.unitNode=unit;spec.label=box.firstElementChild;
   const band=elem('div');spec.hi=elem('span');spec.lo=elem('span');band.append(spec.hi,spec.lo);$('scales').append(band);
 }
}
function setup() {
 localizeTemplate();
 const title=detail(rec.title||'Recorded flight');
 if(rec.rescue?.length){
   $('cell13').hidden=false;
   const zero=rec.rescue.find(e=>e.type==='Separation')?.tick??rec.rescue[0].tick;
   for(const e of rec.rescue){
     const row=elem('div');
     const when=((e.tick-zero)/hz).toFixed(2)+' s    ';
     row.append(elem('b',when+detail(e.type)+'    '),elem('span',detail(e.detail)));row.title=e.detail;
     $('cell13-list').append(row);
   }
 }
 text('cause',detail(rec.cause||'Log'));$('cause').dataset.impact=String(rec.cause==='Impact');
 text('title',title);document.title=title+' · '+tr('Flight recorder');
 const date=new Date(rec.created);
 text('date',valid(date.getTime())?date.toISOString().replace('T',' ').slice(0,19)+' UTC':rec.created);
 $('date').dateTime=rec.created;
 const gaps=lastTick-firstTick+1-rows.length;
 text('meta',[detail(rec.cause||'Recording'),tr('{0} samples',rows.length.toLocaleString(language)),hz+' Hz',tr('Schema')+' '+rec.version,
   rec.systems?tr('Systems')+' v'+rec.systems.version:'',gaps?tr('{0} missing ticks',gaps):''].filter(Boolean).join(' · '));
 setupGraphs();
 if(rec.systems)setupSystems();
 for(const [title,suffix] of axes){
   const row=elem('tr');row.append(elem('th',tr(title==='Down'&&language!=='en'?'Axis down':title)));
   for(const prefix of ['p','a','d']){
     const cell=elem('td');cell.id=prefix+suffix;row.append(cell);
   }
   $('inputs').append(row);
 }
 for(const metric of state){
   const div=elem('div');metric[2]=elem('dd');div.append(elem('dt',tr(metric[0])),metric[2]);$('summary').append(div);
   if(metric[0]==='Native warning')div.title=tr('The simulator’s hopeless estimate. It does not establish the outcome.');
 }
 for(const key of rec.fields){
   const row=elem('div');row.append(elem('dt',fieldLabel(key)),elem('dd'));$('allvalues').append(row);
 }
 const key=$('key'),seen=new Set();
 for(let i=0;i<=end;i++){
   const owner=get(i,'owner');if(seen.has(owner))continue;
   seen.add(owner);key.append(label(ownerName(i),ownerColor(i)));
 }
 $('scrub').step=1;
}
function updateRaw(){
 if(!$('raw').open)return;
 const list=$('allvalues').children;
 for(let n=0;n<rec.fields.length;n++)put(list[n].lastElementChild,rows[idx][n]??missing);
}
function instruments(){
 const read=k=>get(idx,k),tick=t(idx),drive=read('drive'),power=read('demand'),lever=read('pLever');
 const active=read('taken'),on=read('guard'),before=read('fuelBefore'),fuel=read('fuel'),thrust=read('thrust');
 const name=ownerName(idx),phase=code(rec.phases,read('phase'));
 text('position',offset(tick));text('tick',tr('Tick')+' '+tick);
 $('scrub').value=String(tick);
 $('scrub').setAttribute('aria-valuetext',tr('Tick')+' '+tick+' · '+offset(tick)+' · '+name);
 $('before').disabled=idx<=lo;$('after').disabled=idx>=hi;
 text('owner',name);$('owner').style.color=ownerColor(idx);
 text('phase',phase);text('frame',code(rec.frames,read('frame')));
 const armed=active?'Guard in control':on===1?'Guard armed':on===0?'Guard off':'Guard unknown';
 text('watch',tr(armed)+(active&&read('action')?' · '+code(actionNames,read('action')):''));
 $('watch').style.color=active?gold:'';
 for(const graph of graphs){
   const x=read(graph.key),v=valid(x)?x*graph.k:null;
   const newtons=graph.key==='thrust'&&x>0&&x<1000;
   const fraction=rec.systems&&graph.key.startsWith('sys')&&graph.unit==='%'&&valid(x);
   put(graph.place,fraction?sysPct(x).slice(0,-1):newtons?fmt(x,x<1?3:1):fmt(v,Math.abs(v)>=1000?0:graph.d));
   put(graph.unitNode,newtons?'N':graph.unit);
   if(graph.key==='speed')put(graph.label,tr(['Airspeed','Orbit speed','Deck speed'][read('frame')]||'Speed'));
   if(graph.key==='vs')put(graph.label,tr(read('frame')===2?'Deck climb':'Climb'));
   graph.place.style.color=graph.color;
   graph.unitNode.hidden=!valid(v);
 }
 forces(idx);
 text('lever',pct(lever));text('request',pct(power));text('delivered',pct(drive));
 text('device',code(['Desktop','XR','Controller'],read('device')));
 text('simtime',valid(read('time'))?'T+ '+clock(read('time')):missing);
 for(const [,suffix] of axes)for(const prefix of ['p','a','d']){
   const key=prefix+suffix;const v=read(key);
   text(key,suffix==='Lever'?pct(v):fmt(v,3));
 }
 for(const [,fn,node] of state)put(node,fn(idx));
 const pieces=[];
 if(rec.systems)drawSystems(idx,pieces);
 if(read('crash'))pieces.push('Impact recorded.');
 if(before===0)pieces.push('Tank empty at the start of this tick.');
 else if(fuel===0)pieces.push('Tank empty at the recorded state.');
 if(power>0&&thrust===0)pieces.push(tr('Drive requested at {0} with 0 N of measured thrust.',pct(power)));
 else if(active&&power!==null)pieces.push(tr('Drive request {0} · measured thrust {1}.',pct(power),val(thrust,0,' N')));
 if(valid(read('wantPitchNm'))&&valid(read('maxPitchNm'))&&Math.abs(read('wantPitchNm'))>read('maxPitchNm')+.001&&active){
   pieces.push(tr('Pitch torque limited to {0}.',val(read('maxPitchNm')*1e-6,2,' MN·m')));
 }
 if(read('hopeless'))pieces.push('The native guard raised a warning. This is an estimate.');
 if(!pieces.length)pieces.push('The pilot lever and the drive request can differ. Thrust is measured at the start of the integrated interval.');
 $('note').dataset.warn=String(!!read('crash')||!!read('hopeless')||fuel===0||before===0);
 text('note',pieces.map(piece=>tr(piece)).join(' '));updateRaw();
}

// Navigate individual records, including several events on the same tick.
// Page long event lists without dropping any underlying sample or event.
function filterEvents(){
 const type=$('filter').value;
 eventList=inScope.filter(e=>!type||e.type===type||rec.systems&&type==='@systems'&&systemEventTypes.has(e.type));
 activeEvent=-1;page=-1;lastMark=-1;highlight=null;
 eventStats();
}
function eventStats(){
 const stats=key=>inScope.reduce((n,e)=>n+Number(e.type===key),0);
 const takes=stats('Takeover'),returns=stats('Handback');
 text('count',eventList.length);
 const warning=rec.systems?.trimmedThrough>=t(lo)?' · '+tr('Some earlier markers dropped. Tick readings retained.'):'';
 text('eventstats',(language==='en'?takes+' takeover'+(takes===1?'':'s')+' · '+returns+' handback'+(returns===1?'':'s')+' in view':tr('{0} takeovers · {1} handbacks in view',takes,returns))+warning);
}
function goEvent(i){
 const ev=eventList[i];if(!ev)return;
 activeEvent=i;seek(tickIndex(ev.tick));
}
const batch=100;
function renderEvents(p){
 page=p;
 const root=$('events');root.replaceChildren();root.scrollTop=0;
 if(!eventList.length){
   const li=elem('li',tr('No matching event in this time span.'),'empty');root.append(li);return;
 }
 for(let i=p*batch;i<Math.min(eventList.length,(p+1)*batch);i++){
   const e=eventList[i],b=elem('button',null,'entry');
   b.style.setProperty('--tone',eventTone(e.type));
   b.dataset.tick=String(e.tick);b.dataset.id=String(i);
   b.append(elem('strong',detail(e.type||'Event')),elem('time',offset(e.tick)));
   b.append(elem('small',e.detail?detail(e.detail):tr('Tick')+' '+e.tick));
   b.title=tr('Tick')+' '+e.tick+' · '+tr('Recorded text')+' · '+e.detail;
   b.onclick=()=>goEvent(i);
   const li=elem('li');li.append(b);root.append(li);
 }
}
function syncEvents(){
 const tick=t(idx);
 if(eventList[activeEvent]?.tick!==tick){
   let a=0,b=eventList.length;
   while(a<b){const m=(a+b)>>1;if(eventList[m].tick<tick)a=m+1;else b=m;}
   activeEvent=a;
 }
 const match=eventList[activeEvent]?.tick===tick;
 const current=match?activeEvent:-1,at=Math.max(0,Math.min(activeEvent,eventList.length-1));
 const p=Math.floor(at/batch),newPage=p!==page;
 if(newPage)renderEvents(p);
 if(current!==lastMark||newPage){
   if(highlight)highlight.removeAttribute('aria-current');
   const root=$('events');
   highlight=current>=0?root.querySelector('[data-id="'+current+'"]'):null;
   if(highlight){
     highlight.setAttribute('aria-current','true');
     const box=highlight.getBoundingClientRect(),visible=root.getBoundingClientRect();
     if(box.top<visible.top||box.bottom>visible.bottom)root.scrollTop+=box.top-(visible.top+visible.height*.33);
   }
   else if(idx===lo)root.scrollTop=0;
   lastMark=current;
 }
 const prev=activeEvent-1,next=activeEvent+Number(match);
 $('prevEvent').disabled=prev<0;$('nextEvent').disabled=next>=eventList.length;
 $('prevEvent').onclick=()=>goEvent(prev);$('nextEvent').onclick=()=>goEvent(next);
 text('near',(match?String(activeEvent+1):'·')+'/'+eventList.length);
}
function refresh(){
 instruments();syncEvents();paintCursor();paintBeacon();
}
function controls(){
 text('playWord',tr(playing?'Pause':idx===hi?'Replay':'Play'));
 $('playIcon').setAttribute('d',playing?'M3 2h3v12H3zM10 2h3v12h-3z':'M4 2 14 8 4 14Z');
 $('play').disabled=lo===hi;
}
function pause(){
 playing=false;cancelAnimationFrame(raf);controls();
}
function seek(i){
 idx=clamp(i,lo,hi);
 pause();refresh();
}
function play(){
 if(playing){pause();return;}
 if(lo===hi)return;
 if(idx===hi)idx=lo;
 playing=true;fromTick=t(idx);fromStamp=performance.now();
 controls();refresh();
 function step(ms){
   if(!playing)return;
   const target=fromTick+Math.floor(Math.max(0,ms-fromStamp)*hz*Number($('rate').value)/1000);
   let i=tickIndex(target);
   if(t(i)>target&&i>lo)i--;
   i=clamp(i,lo,hi);
   if(i!==idx){idx=i;refresh();}
   if(idx===hi)pause();else raf=requestAnimationFrame(step);
 }
 raf=requestAnimationFrame(step);
}
function spanSummary(){
 let dryRequest=0,pairs=0,engine=null,jets=null,load=null;
 for(let i=lo;i<=hi;i++){
   const d=get(i,'demand'),f=get(i,'fuelBefore'),n=get(i,'thrust'),j=get(i,'rcs'),g=get(i,'g');
   if(valid(d)&&valid(f)&&valid(n)){
     pairs++;
     if(d>0&&f===0&&n===0)dryRequest++;
   }
   if(valid(n))engine=Math.max(engine??n,n);
   if(valid(j))jets=Math.max(jets??j,j);
   if(valid(g))load=Math.max(load??g,g);
 }
 const count=n=>n.toLocaleString(language);
 const label=dryRequest?count(dryRequest)+' tick'+(dryRequest===1?'':'s')+' with drive requested, empty tank and 0 N thrust.':
   count(hi-lo+1)+' recorded tick'+(hi===lo?'':'s')+'.';
 text('evidence',language==='en'?label:dryRequest?tr('{0} ticks with drive requested, empty tank and 0 N thrust.',count(dryRequest)):tr('{0} recorded ticks.',count(hi-lo+1)));
 text('maxthrust',engine===null?missing:engine<1000?val(engine,0,' N'):val(engine/1000,1,' kN'));
 text('maxjets',val(jets,3,' m/s²'));
 text('maxload',val(load,2,' g'));
 $('evidence').title=tr('{0} samples with recorded drive request, fuel before the tick and thrust.',count(pairs));
}
function pickSpan(n){
 pause();span=n;
 const range=lastTick-firstTick,step=Math.round(span*hz);
 const from=span===0?firstTick:span===30?Math.max(firstTick,lastTick-step):
   clamp(t(idx)-Math.floor(step/2),firstTick,firstTick+Math.max(0,range-step));
 lo=tickIndex(from);
 hi=span===0||step>=range?end:tickIndex(from+step);
 if(hi>lo&&span>0&&t(hi)>from+step)hi--;
 if(span===30)idx=lo;
 else idx=clamp(idx,lo,hi);
 inScope=events.filter(e=>e.tick>=t(lo)&&e.tick<=t(hi)&&t(tickIndex(e.tick))===e.tick);
 fillFilter();
 filterEvents();
 if(span===0&&idx===end){
   const matching=eventList.findIndex(e=>e.type===rec.cause&&e.tick===lastTick);
   if(matching>=0)activeEvent=matching;
 }
 for(const b of document.querySelectorAll('[data-window]'))b.setAttribute('aria-pressed',String(Number(b.dataset.window)===span));
 const scrub=$('scrub');scrub.min=t(lo);scrub.max=t(hi);scrub.disabled=lo===hi;
 text('first',offset(t(lo)));text('last',offset(t(hi)));text('duration','/ '+offset(lastTick));
 spanSummary();if(rec.systems)spanSystems();drawPlots();drawTrack();controls();refresh();
}
function fillFilter(){
 const filter=$('filter');
 const types=[...new Set(events.map(e=>e.type))].filter(Boolean);
 const was=filter.value;
 filter.replaceChildren(new Option(tr('All events'),''));
 if(rec.systems)filter.append(new Option(tr('Systems only'),'@systems'));
 for(const type of types)filter.append(new Option(detail(type),type));
 if(types.includes(was)||rec.systems&&was==='@systems')filter.value=was;
}
function pathView(profile){
 side=profile;
 $('plan').setAttribute('aria-pressed',String(!profile));
 $('side').setAttribute('aria-pressed',String(profile));
 drawTrack();paintBeacon();
}
function move(direction,seconds=false){
 seek(seconds?pick(t(idx)+direction*hz):idx+direction);
}
function changeLanguage(next){
 if(next===language||!['en','es','zh-Hans'].includes(next))return;
 const scroll=$('events').scrollTop,chart=$('sysChart').value;
 language=next;({tr,detail,fieldLabel}=project20(catalog20,language));
 // Keep the active event ID (even multiple events on one tick), chart,
 // time range, rate, RAF clock, cursor and open disclosure controls.
 for(const id of ['cell13-list','inputs','summary','allvalues','key','vectors'])$(id).replaceChildren();
 for(const term of terms)term.length=2;
 if(rec.systems){
   for(const id of ['sysBus','sysPower','sysLegs','sysHeat','sysChart'])$(id).replaceChildren();
   for(const key of ['bus','power','legs','heat'])sysTables[key].length=0;
   sysTables.charts.clear();
 }
 setup();fillFilter();eventStats();spanSummary();
 page=-1;lastMark=-1;highlight=null;
 if(rec.systems){spanSystems();systemChart(chart);}
 else {drawPlots();refresh();}
 drawTrack();paintBeacon();controls();
 $('events').scrollTop=scroll;
}
setup();
$('reportLanguage').onchange=e=>changeLanguage(e.target.value);
const important=events.filter(e=>/^(Impact|Parked|Touchdown|Bookmark)$/i.test(e.type)&&e.tick>=firstTick&&e.tick<=lastTick);
idx=important.length?pick(important[important.length-1].tick):0;
side=field.has('alt');
$('plan').setAttribute('aria-pressed',String(!side));$('side').setAttribute('aria-pressed',String(side));
pickSpan(0);
$('raw').ontoggle=updateRaw;
$('play').onclick=play;
$('rate').onchange=()=>{fromStamp=performance.now();fromTick=t(idx);};
$('before').onclick=()=>move(-1);$('after').onclick=()=>move(1);
$('scrub').oninput=e=>seek(pick(Number(e.target.value)));
$('filter').onchange=()=>{filterEvents();syncEvents();};
$('side').onclick=()=>pathView(true);$('plan').onclick=()=>pathView(false);
for(const b of document.querySelectorAll('[data-window]'))b.onclick=()=>pickSpan(Number(b.dataset.window));
const plot=$('plot');
function scrubTo(e){
 const box=plot.getBoundingClientRect();
 const f=clamp((e.clientX-box.left)/Math.max(1,box.width),0,1);
 seek(pick(t(lo)+f*(t(hi)-t(lo))));
}
plot.onpointerdown=e=>{
 if(!e.isPrimary||e.button!==0)return;
 dragging=true;plot.setPointerCapture(e.pointerId);scrubTo(e);
};
plot.onpointermove=e=>{if(dragging&&e.isPrimary)scrubTo(e);};
plot.onlostpointercapture=plot.onpointercancel=()=>{dragging=false;};
document.addEventListener('visibilitychange',()=>{if(document.hidden)pause();});
document.addEventListener('keydown',e=>{
 if(e.ctrlKey||e.altKey||e.metaKey||e.target.tagName==='SELECT')return;
 if(e.key==='ArrowLeft'||e.key==='ArrowRight'){
   e.preventDefault();move(e.key==='ArrowRight'?1:-1,e.shiftKey);
 }else if(e.code==='Space'&&!e.repeat&&e.target.tagName!=='BUTTON'&&e.target.tagName!=='SUMMARY'){
   e.preventDefault();play();
 }
});
const observer=new ResizeObserver(()=>{drawPlots();drawTrack();paintCursor();paintBeacon();});
observer.observe(plot);observer.observe($('spatial'));
document.fonts?.load?.('12px "Ring CJK"','飞行').then(()=>{drawPlots();drawTrack();paintCursor();paintBeacon();}).catch(()=>{});
`;
