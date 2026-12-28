import {ink20} from './xr-text20.js';
// The upper part of this instrument is an estimate. The narrow lower
// strip repeats only the gesture currently accepted by the physical loop.
const palette={
  danger:['#ff886e','#421e24'],
  caution:['#ffd076','#392b18'],
  limited:['#b6dcff','#102637'],
  unknown:['#d8deea','#252c3a']
};
const cyan='#7decf2',ink='#081522',white='#f7fbff';

function text(g,s,x,y,size,width,color,align='left',face='Arial, sans-serif'){
  g.font='700 '+size+'px '+face;
  g.textBaseline='middle';g.textAlign=align;
  g.fillStyle=color;
  ink20(g,s,x,y,width,'xr-warning');
}

function icon(g,level,color){
  g.fillStyle=color;
  if(level==='danger'||level==='caution'){
    g.beginPath();g.moveTo(69,77);g.lineTo(113,156);g.lineTo(25,156);g.closePath();g.fill();
    g.fillStyle=ink;g.fillRect(63,104,12,26);g.fillRect(63,136,12,11);
  }else{
    g.beginPath();g.arc(69,120,37,0,Math.PI*2);g.fill();
    text(g,level==='limited'?'i':'?',69,124,61,50,ink,'center');
  }
}

export function drawWarning14(g,w,h,a,prompt,pull){
  const [color,shade]=palette[a.level]||palette.unknown;
  const hazard=a.level==='danger'||a.level==='caution';
  const timed=a.level==='danger'&&Number.isFinite(a.seconds);
  const side=hazard?'FULL PULL OVERRIDES':a.level==='limited'?'LANDING UNKNOWN':'NO FORECAST';
  g.fillStyle=shade;g.fillRect(0,0,w,177);
  g.fillStyle=color;g.fillRect(0,0,w,63);
  text(g,a.level==='unknown'?'E-01   /   ADVISORY':'E-01   /   3 s FORECAST',25,35,39,432,ink);
  text(g,side,w-25,35,40,455,ink,'right');
  icon(g,a.level,color);
  text(g,a.label,138,124,79,timed?514:w-164,white);
  if(timed)text(g,a.seconds.toFixed(2)+' s',w-26,124,76,263,color,'right','Consolas, monospace');

  g.fillStyle='#0a202a';g.fillRect(0,177,w,h-177);
  g.fillStyle='#365163';g.fillRect(0,177,w,4);
  text(g,prompt,25,220,52,385,cyan);
  text(g,pull?'LET GO TO CANCEL':'LIFT   12.5 cm',w-26,220,48,496,white,'right');
  g.fillStyle='#31535e';g.fillRect(0,h-10,w,10);
  if(pull){g.fillStyle=cyan;g.fillRect(0,h-10,w*pull,10);}
}
