// Shared chart coordinates for the document's diagrams. Static traces
// redraw on window/size changes. Only the playheads repaint each step. MIT.
export const boxPlots08 = String.raw`
function canvas(id){
 const el=$(id),w=el.clientWidth,h=el.clientHeight,d=Math.min(2,window.devicePixelRatio||1);
 if(!w||!h)return null;
 const pw=Math.round(w*d),ph=Math.round(h*d);
 if(el.width!==pw||el.height!==ph){el.width=pw;el.height=ph;}
 const g=el.getContext('2d');
 g.setTransform(pw/w,0,0,ph/h,0,0);g.clearRect(0,0,w,h);
 g.lineJoin='round';g.lineCap='round';g.textBaseline='middle';g.font='11px "Segoe UI",Arial,"Ring CJK","Microsoft YaHei","PingFang SC",sans-serif';
 return {g,w,h};
}
function stroke(g,x,y,a,b,color,width=1,dash=[]){
 g.beginPath();g.moveTo(x,y);g.lineTo(a,b);g.strokeStyle=color;g.lineWidth=width;g.setLineDash(dash);g.stroke();g.setLineDash([]);
}
function mark(g,x,y,color,r=3){
 g.beginPath();g.arc(x,y,r,0,2*Math.PI);g.fillStyle=color;g.fill();
 g.strokeStyle='#0b1b29';g.lineWidth=1.2;g.stroke();
}
function fitRange(spec){
 let lower=Infinity,upper=-Infinity;
 for(let i=lo;i<=hi;i++){
   const value=get(i,spec.key);
   if(valid(value)){const y=value*spec.k;lower=Math.min(lower,y);upper=Math.max(upper,y);}
 }
 if(spec.key==='drive'||upper!==-Infinity&&spec.key.startsWith('sys')&&spec.unit==='%'){lower=0;upper=100;}
 if(upper===-Infinity){put(spec.lo,missing);put(spec.hi,'');return null;}
 if(spec.key==='vs'||spec.key==='thrust'){lower=Math.min(0,lower);upper=Math.max(0,upper);}
 const range=upper-lower,d=range>=8||!range?0:range>=.8?1:range>=.08?2:3;
 const short=u=>Math.abs(u)>=10000?fmt(u/1000,1)+'k':fmt(u,d);
 put(spec.hi,range?short(upper):'');put(spec.lo,short(lower));
 return {lower,upper,range};
}
function drawPlots(){
 const area=canvas('traces');if(!area)return;
 const {g,w,h}=area;
 const x=i=>hi===lo?w/2:(w-2)*(t(i)-t(lo))/(t(hi)-t(lo))+1;
 const box=$('values').getBoundingClientRect();
 const lane=$('values').firstElementChild.offsetHeight;
 const lanes=graphs.map(spec=>{
   const bounds=spec.cell.parentElement.getBoundingClientRect();
   const top=bounds.top-box.top,bottom=bounds.bottom-box.top;
   const limits=fitRange(spec);
   const y=v=>!limits||!limits.range?bottom-7:
     top+7+(bottom-top-14)*(limits.upper-v)/limits.range;
   return {top,bottom,limits,y};
 });
 const base=lanes[lanes.length-1].bottom;
 shapes={x,lanes,base,lane};
 const ticks=Math.max(1,Math.floor(w/105));
 for(let j=0;j<=ticks;j++){
   const f=j/ticks,at=1+f*(w-2);
   stroke(g,at,lane,at,base,'#274058',1,[2,5]);
   g.textAlign=j===0?'left':j===ticks?'right':'center';
   g.fillStyle='#90a8bd';
   g.fillText(clock((t(lo)+f*(t(hi)-t(lo))-firstTick)/hz,(t(hi)-t(lo))/hz<12?2:1),at,base+(h-base)/2);
 }
 // A band is owned by the actual recorder value, not inferred from a
 // button, warning, requested maneuver or the simulator's saved counter.
 for(let i=lo;i<=hi;){
   const guard=get(i,'taken'),owner=get(i,'owner');
   let j=i;
   while(j<hi&&get(j+1,'owner')===owner&&get(j+1,'taken')===guard&&t(j+1)===t(j)+1)j++;
   const left=i===lo?0:(x(i-1)+x(i))/2,right=j===hi?w:(x(j+1)+x(j))/2;
   if(guard){
     g.fillStyle='#ffc27219';g.fillRect(left,lane,Math.max(right-left,1),base-lane);
   }
   const color=ownerColor(i),label=ownerName(i);
   g.fillStyle=color;g.fillRect(left,4,Math.max(1,right-left-.4),lane-10);
   g.font='600 11px "Segoe UI",Arial,"Ring CJK","Microsoft YaHei","PingFang SC",sans-serif';g.textAlign='center';
   if(right-left>g.measureText(label).width+18){g.fillStyle='#061826';g.fillText(label,(left+right)/2,lane/2-1);}
   i=j+1;
 }
 g.font='11px "Segoe UI",Arial,"Ring CJK","Microsoft YaHei","PingFang SC",sans-serif';
 for(const [k,graph] of graphs.entries()){
   const {top,bottom,y,limits}=lanes[k];
   stroke(g,0,top,w,top,'#284054');
   if(!limits){g.fillStyle='#91a6ba';g.textAlign='center';g.fillText(tr('No reading'),(w-1)/2,(top+bottom)/2);continue;}
   if(limits.lower<0&&limits.upper>0)stroke(g,0,y(0),w,y(0),'#86aac5a0',.8,[4,4]);
   const trace=(name,color,width,dash=[])=>{
     g.beginPath();
     let linked=false,n=0,px=0,py=0;
     // Keep the vertical excursions between plotted pixels. At full span
     // a one-tick burst still contributes two actual line segments.
     for(let i=lo;i<=hi;i++){
       const q=get(i,name);
       if(!valid(q)){linked=false;continue;}
       px=x(i);py=y(q*graph.k);
       // Airspeed, inertial speed and speed against the deck have
       // different references. Do not draw a false acceleration across them.
       const changesFrame=(name==='speed'||name==='vs')&&get(i,'frame')!==get(i-1,'frame');
       if(linked&&!changesFrame&&t(i)===t(i-1)+1){
         if(name==='sysGearDown')g.lineTo(px,y(get(i-1,name)*graph.k));
         g.lineTo(px,py);
       }else g.moveTo(px,py);
       linked=true;n++;
     }
     g.strokeStyle=color;g.lineWidth=width;g.setLineDash(dash);g.stroke();g.setLineDash([]);
     if(n===1)mark(g,px,py,color,2.6);
   };
   if(graph.key==='drive'){
     trace('demand',gold,3.3);
     trace('drive',mint,1.9);
     trace('pLever',ice,1.65,[4,5]);
   }else trace(graph.key,graph.color,1.9);
 }
 stroke(g,0,base,w,base,'#284054');
 for(const ev of inScope){
   if(!['Takeover','Handback','Impact','Dry tank','Touchdown','Parked','Bookmark','Reference','Recovery','Gear damage','Heat damage','Limit','Power'].includes(ev.type))continue;
   const a=x(tickIndex(ev.tick)),tone=eventTone(ev.type);
   stroke(g,a,lane,a,base,tone+'7d',1,[3,5]);
   g.fillStyle=tone;g.beginPath();g.moveTo(a-4,lane-2);g.lineTo(a+4,lane-2);g.lineTo(a,lane+4);g.fill();
 }
}
function paintCursor(){
 const area=canvas('cursor');if(!area||!shapes)return;
 const {g,w}=area,{x,base,lanes}=shapes;
 const a=clamp(x(idx),1,w-1);
 stroke(g,a,0,a,base,'#e7f4ffcc',1.35);
 for(let k=0;k<graphs.length;k++){
   const spec=graphs[k],value=get(idx,spec.key);
   if(!valid(value)||!lanes[k].limits)continue;
   const radius=(a<5||a>w-5)?3.7:3.2;
   mark(g,a,lanes[k].y(value*spec.k),spec.color,radius);
 }
}

// Plan is a scale-preserving East/North projection. The profile uses
// horizontal travel in those same axes and a separate altitude scale.
function drawTrack(){
 const area=canvas('track');if(!area)return;
 const {g,w,h}=area;
 const pts=[],pad=18;
 let left=Infinity,right=-Infinity,bottom=Infinity,top=-Infinity,walk=0,prior=null;
 const useAlt=field.has('alt');
 text('axes',tr(side?'Horizontal travel / '+(useAlt?'altitude MSL':'site up'):'East → / North ↑'));
 text('projection',tr(side?'Axes scaled separately':'Site coordinates'));
 for(let i=lo;i<=hi;i++){
   const x=get(i,'x'),y=get(i,'y'),z=get(i,useAlt?'alt':'z');
   if(!valid(x)||!valid(y)||(side&&!valid(z))){pts.push(null);prior=null;continue;}
   if(prior&&t(i)===t(i-1)+1)walk+=Math.hypot(x-prior[0],y-prior[1]);
   const a=side?walk:x,b=side?z:y;
   pts.push([a,b]);prior=[x,y];
   left=Math.min(a,left);right=Math.max(a,right);bottom=Math.min(b,bottom);top=Math.max(b,top);
 }
 if(left===Infinity){
   g.fillStyle='#8fa5bc';g.textAlign='center';g.fillText(tr('No position samples'),w/2,h/2,w-8);trackMap=null;return;
 }
 const dx=Math.max(1,right-left),dy=Math.max(1,top-bottom),unit=Math.min((w-2*pad)/dx,(h-2*pad)/dy);
 const kx=side?(w-2*pad)/dx:unit,ky=side?(h-2*pad)/dy:unit;
 const points=pts.map(p=>p&&[w/2+(p[0]-(left+right)/2)*kx,h/2-(p[1]-(top+bottom)/2)*ky]);
 trackMap=points;
 for(let i=0;i<=6;i++){
   const x=pad+i*(w-2*pad)/6;
   stroke(g,x,pad,x,h-pad,'#253e53',.7,[2,4]);
 }
 for(let i=0;i<=4;i++){
   const y=pad+i*(h-2*pad)/4;
   stroke(g,pad,y,w-pad,y,'#253e53',.7,[2,4]);
 }
 g.font='10.5px "Segoe UI",Arial,"Ring CJK","Microsoft YaHei","PingFang SC",sans-serif';g.fillStyle='#aac0d4';
 if(side){
  g.textAlign='left';g.fillText(quantity(top,0),pad,9);
  if(top!==bottom)g.fillText(quantity(bottom,0),pad,h-8);
  g.textAlign='right';g.fillText(tr('{0} traveled',quantity(walk,0)),w-pad,h-8,Math.max(20,w*.54-pad));
 }else{
  const target=.22*w/unit,factor=10**Math.floor(Math.log10(target)),size=factor*([5,2,1].find(x=>x*factor<=target)||1);
  stroke(g,pad,h-11,pad+size*unit,h-11,'#abbed6',1.4);g.fillText(quantity(size),pad+size*unit+6,h-11);
 }
 let priorTone='',drawing=false;
 function finish(){if(drawing){g.lineWidth=2.7;g.strokeStyle=priorTone;g.stroke();drawing=false;}}
 for(let j=0;j<points.length;j++){
   const p=points[j],owner=ownerColor(lo+j);
   if(!p){finish();continue;}
   const contiguous=j>0&&points[j-1]&&t(lo+j)===t(lo+j-1)+1;
   if(!drawing||owner!==priorTone||!contiguous){
     finish();priorTone=owner;drawing=true;g.beginPath();g.moveTo(...(contiguous?points[j-1]:p));
   }
   g.lineTo(...p);
 }
 finish();
 if(points[0])mark(g,...points[0],'#e7f3fb',3);
 for(const ev of inScope){
   if(!['Takeover','Handback','Impact','Touchdown','Parked'].includes(ev.type))continue;
   const p=points[tickIndex(ev.tick)-lo];
   if(p)mark(g,...p,eventTone(ev.type),ev.type==='Impact'?5:3.7);
 }
}
function paintBeacon(){
 const area=canvas('beacon'),p=trackMap?.[idx-lo];if(!area||!p)return;
 const {g}=area,[x,y]=p;
 g.beginPath();g.arc(x,y,7.5,0,2*Math.PI);g.fillStyle='#0c1c2b9c';g.fill();
 g.strokeStyle='#edf9ff';g.lineWidth=1.6;g.stroke();
 mark(g,x,y,get(idx,'crash')?red:ownerColor(idx),4.4);
}
`;
