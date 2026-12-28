import {t,style,locale} from './i18n/index.js';
import {ink20} from './xr-text20.js';
// One persistent sRGB atlas. The faces are printed onto the hardware, in
// depth, with a gutter between inscriptions for stereo minification. MIT.
export const atlas13={width:1024,height:640};
const tiles=['crew','guard','hands','tv','fd','coverL','coverR','cutL','cutR','shellL','shellR'];
export const rect13={
  ...Object.fromEntries(tiles.map((k,i)=>[k,[8+256*(i%4),8+144*(i>>2),240,128]])),
  gear:[20,438,140,56],brake:[276,438,194,56],tie:[776,296,100,128],
  gearState:[8,508,240,56],brakeState:[264,508,240,56],
  port:[520,438,496,50],starboard:[520,508,496,50]
};
export const names13={
  crew:'AP',guard:'GUARD',hands:'LAW',tv:'VECTOR',fd:'DIRECTOR',tie:'TIE',
  gear:'GEAR',brake:'BRAKE',coverL:'L COVER',coverR:'R COVER',cutL:'L DRIVE',cutR:'R DRIVE'
};
const purposes={
  crew:'Toggle autopilot',guard:'Toggle collision protection',hands:'Change control law',
  tv:'Toggle thrust vectoring',fd:'Toggle flight director',tie:'Connect or isolate buses',
  gear:'Raise or lower gear',brake:'Set or release brakes',coverL:'Open or shut left cover',
  coverR:'Open or shut right cover',cutL:'Cut or restart left drive',cutR:'Cut or restart right drive'
};
// Never infer a lock from the lever. A dark lamp supplies no reading.
const mark13=s=>locale()==='en'?s:s==='FLY'?'Guard flying':s==='GUARD'?'Flight guard':s;
export function focus13(id,value,blocked){
  const legend=names13[id],state=blocked?'BLOCKED':value||'DARK';
  if(style()==='aviation')return legend+'   /   '+t(mark13(state),'xr-switch');
  const help=t(purposes[id],'xr-focus');
  return legend+' · '+help+' · '+t(mark13(state),'xr-switch');
}
const ink='#f0f6fa',dark='#0a1520',amber='#ffc27b';
const tones={green:'#7affb9',aqua:'#78e7ed',blue:'#8ad5ff',amber,idle:'#b1c1ce'};
function text(g,label,x,y,size,width,tone,header=false){
  g.font='bold '+size+'px Arial, sans-serif';
  g.fillStyle=tone;
  g.textAlign='center';
  g.textBaseline='middle';
  const native=!header&&style()==='native';
  ink20(g,native?mark13(label):label,x,y,width,native?'xr-switch':false);
}
function paint(g,id,background){
  const [x,y,w,h]=rect13[id];
  g.fillStyle=background;
  g.fillRect(x-4,y-4,w+8,h+8);
  return [x,y,w,h];
}
function status(g,x,y,w,h,reading){
  const color=tones[reading.tone]||tones.idle;
  g.fillStyle=dark;g.fillRect(x,y,w,h);
  if(!reading.value)return;
  const lit=reading.tone!=='idle';
  g.fillStyle=lit?color:'#42576a';
  g.fillRect(x+5,y+h*.22,13,h*.56);
  text(g,reading.value,x+w/2+9,y+h*.55,h*.88,w-39,color);
}
export function paintStatic13(g){
  // Point samples on the unprinted hardware all use the white field below
  // the labels, including the colored lights and anti-glare instrument hood.
  g.fillStyle='#ffffff';g.fillRect(0,0,atlas13.width,atlas13.height);
  for(const id of ['gear','brake']){
    const [x,y,w,h]=paint(g,id,id==='gear'?'#e3e4da':'#f3a858');
    text(g,names13[id],x+w/2,y+h*.55,h,w-4,dark);
  }
}
function shield(g,side,reading){
  // A second window on the lid keeps a failed or isolated drive visible
  // after the pilot trips the switch and its safety cover closes again.
  const [x,y,w,h]=paint(g,'shell'+side,'#a72823');
  g.fillStyle='#ffbe67';
  g.fillRect(x,y,w,14);g.fillRect(x,y+h-14,w,14);
  for(const v of [y,y+h-14])for(let i=0;i<6;i++){
    const u=x+i*40;
    g.fillStyle='#251c22';
    g.beginPath();g.moveTo(u,v+14);g.lineTo(u+18,v+14);
    g.lineTo(u+36,v);g.lineTo(u+18,v);g.closePath();g.fill();
  }
  text(g,side+' DRIVE',x+w/2,y+41,42,w-6,'#fff7eb');
  status(g,x+9,y+63,w-18,47,reading);
}
export function paintKey13(g,id,reading){
  if(id==='gear'||id==='brake'){
    status(g,...paint(g,id+'State',dark),reading);
  }else if(id==='tie'){
    const [x,y,w]=paint(g,id,dark);
    text(g,'TIE',x+w/2,y+21,40,w-10,ink);
    if(reading.value)text(g,reading.value,x+w/2,y+67,39,w-2,tones[reading.tone]||tones.idle);
    // This lamp alone reports the physical tie. The separate mode line
    // remains AUTO with an open contactor on a healthy split bus.
    g.fillStyle=reading.closed==null?'#253849':reading.closed?'#7affb9':'#485f71';
    g.fillRect(x+18,y+97,w-36,15);
  }else{
    const latch=id.startsWith('cover'),cut=id.startsWith('cut');
    if(cut)shield(g,id.at(-1),reading);
    const [x,y,w]=paint(g,id,latch?'#354b5f':cut?'#8d2a24':'#223446');
    text(g,names13[id],x+w/2,y+34,47,w-12,ink);
    status(g,x,y+65,w,63,reading);
  }
}
export function paintHeader13(g,left,word,kind){
  const [x,y,w,h]=paint(g,left?'port':'starboard',dark);
  const tone=kind==='reject'?amber:kind==='hover'?'#8eecff':ink;
  g.fillStyle=kind==='reject'?amber:left?'#f3a858':'#6cded8';
  g.fillRect(x+4,y+6,10,h-12);g.fillRect(x+w-14,y+6,10,h-12);
  text(g,kind==='idle'?t(word,'xr'):word,x+w/2,y+h*.55,40,w-42,tone,true);
}
