// Prairie · original family desktop and analog cockpit. Presentation is
// read-only. No pointer or hidden focus state lives in the bitmap. MIT.
import {rect,polygon,segment,disk,rim,bevel,clip,label,lang24,chrome,ink,ocean} from './desktop24-ink.js';
import {albumArt24,icon24} from './desktop24-art.js';
import {drawPrairie24} from './desktop24-scene.js';
import {field24,prairieWind24} from './desktop24-flight.js';

const {sin,cos,abs,round,max,min,PI}=Math;
const white='#fffdf3',navy='#132952',cyan='#96f0f2',amber='#ffca61',mint='#a5ecaf',red='#ff9274';
const catalog={
  flyer:['Prairie Flyer','草原飞行','Vuelo texano'],
  chronology:['Timeline','时间线','Cronología'],
  pilot:['Pilot','飞行员','Piloto'],
  crew:['Crew','机组','Tripulación'],
  latest:['My photos','我的照片','Mis fotos'],
  album:['Our album','家庭相册','Álbum'],
  notes:['Chores','家务清单','Tareas'],
  open:['Open','打开','Abrir'],exit:['Leave desk','离开书桌','Salir'],back:['Desktop','桌面','Escritorio'],
  pick:['Choose','选择','Elegir'],photo:['Wallpaper','设为壁纸','Usar de fondo'],
  selected:['On the desktop','当前壁纸','Fondo actual'],
  summer:['Summer ’99','夏日 · 1999','Verano del 99'],
  july:['July 1999','1999 年 7 月','Julio de 1999'],
  album0:['First flight','第一次飞行','Primer vuelo'],
  album1:['Home by six','六点前回家','A casa a las seis'],
  album2:['My drawing','我的画','Mi dibujo'],
  story0a:['Dad held the wing.','爸爸扶着机翼。','Papá sujetó el ala.'],
  story0b:['I took the stick.','我握住了摇杆。','Tomé el mando.'],
  story0c:['We forgot dinner.','我们都忘了晚饭。','Se nos fue la hora.'],
  story1a:['The porch light','门廊的灯亮了，','Con la luz del porche'],
  story1b:['meant one last lap','我还能再绕一圈，','dábamos otra vuelta'],
  story1c:['before dark.','然后天就黑了。','antes de la noche.'],
  story2a:['What if the river','要是这条河','¿Y si el río subiera'],
  story2b:['ran all the way','一直流到星空，','hasta las estrellas'],
  story2c:['up to the stars?','会是什么样？','por encima de casa?'],
  check:['Check off','勾选','Marcar'],
  saturday:['Before supper','晚饭前','Antes de cenar'],
  task0:['Leave the porch light on','把门廊的灯打开','Encender la luz del porche'],
  task1:['Charge the yellow plane','给黄色飞机充电','Cargar el avión amarillo'],
  task2:['Land at Prairie Field','在草原机场降落','Aterrizar en la pradera'],
  task3:['Pick a desktop photo','选一张桌面照片','Elegir la foto de fondo'],
  live:['Live readings on the right','右侧是实时读数','Datos actuales a la derecha'],
  on:['On','开','Sí'],off:['Off','关','No'],
  best:['Best','最高分','Récord'],
  course0:['Calm','静风','Calma'],
  course1:['Crosswind','侧风','Viento cruzado'],
  course2:['Night','夜航','Noche'],
  location:['NORTH TEXAS','得州北部','NORTE DE TEXAS'],
  fly:['Fly','开始飞行','Volar'],pause:['Pause','暂停','Pausa'],resume:['Resume','继续','Seguir'],
  paused:['Paused','已暂停','En pausa'],again:['Again','再试','Repetir'],
  helpA:['Bank to turn. Pull gently near the ground.','左右倾斜转弯。接近地面时轻拉。','Inclina para girar. Tira suave al tocar tierra.'],
  helpB:['Reduce power to idle for wheel brakes.','油门减到最小即可刹车。','Reduce la potencia al mínimo para frenar.'],
  braking:['Braking','刹车中','Frenando'],
  brake:['Idle to brake','收油门刹车','Al mínimo para frenar'],
  speed:['SPEED','空速','VELOCIDAD'],height:['HEIGHT','高度','ALTURA'],rate:['VERTICAL','升降速度','VERTICAL'],
  throttle:['POWER','油门','POTENCIA'],kt:['kt','节','kt'],ft:['ft','英尺','ft'],ms:['m/s','米/秒','m/s'],
  glide:['On slope','下滑道上','En senda'],
  low:['Low · add power','偏低 · 加油门','Bajo · da potencia'],
  high:['High · ease power','偏高 · 减油门','Alto · reduce'],
  alignL:['Aim left','向左对正','A la izquierda'],alignR:['Aim right','向右对正','A la derecha'],
  flare:['Tap back','轻拉一下','Tira un poco'],
  stalling:['Stall · nose down','失速 · 压低机头','Pérdida · baja el morro'],
  landed:['Stopped on 17','已在 17 跑道停稳','Parada en pista 17'],
  lost:['Try another approach','再来一次进近','Prueba otra aproximación'],
  short:['Short of the runway. Add power earlier.','落在跑道前。下次早点加油门。','Te quedaste corto. Da potencia antes.'],
  long:['Past the end. Reduce power to brake.','冲出跑道末端。收油门刹车。','Fuera de pista. Reduce para frenar.'],
  grass:['In the grass. Aim for the white line.','落在草地。对准白色中线。','En la hierba. Apunta a la línea blanca.'],
  stall:['Stalled. Keep some speed in reserve.','失速。保留一些速度。','En pérdida. Mantén más velocidad.'],
  hard:['Hard landing. Level off before contact.','着陆过重。接地前拉平。','Toma dura. Nivela antes de tocar.'],
  fast:['Too fast. Ease the throttle sooner.','速度过快。下次提前收油门。','Muy rápido. Reduce antes.'],
  side:['Sideways. Straighten before landing.','偏离中线。着陆前对正。','De lado. Endereza antes de aterrizar.'],
  away:['Outside the practice area. Turn sooner.','飞出练习区。下次提前转弯。','Fuera de la zona. Gira antes.'],
  center:['Offset','偏差','Desvío'],sink:['Sink','下沉','Descenso']
};
const apps=['flyer','album','notes'];
function language(opts) {
  const i=lang24(opts.lang);
  const word=key=>catalog[key][i];
  const ok=opts.ok??(opts.xr?'A':['Enter','回车','Intro'][i]);
  const back=opts.back??(opts.xr?'B':'Esc');
  return {word,ok,back};
}

function clock24(s) {
  const minute=(18*60+17+Math.floor(s.time/60))%1440;
  return [Math.floor(minute/60),minute%60].map(v=>String(v).padStart(2,'0')).join(':');
}
function badge(c,x,y,w,col,text,font=18) {
  rect(c,x+2,y+2,w,28,'#0b1627');
  rect(c,x,y,w,28,col);
  label(c,text,x+w/2,y+15,font,w-12,white,'center');
}
function taskbar(c,s,q) {
  const {word,ok,back}=q;
  bevel(c,0,422,640,58);
  bevel(c,17,430,140,36,'#d4d1c4');
  for(const v of [-1,1]) {
    const x=v<0?35:138;
    polygon(c,[x+v*6,448,x-v*3,441,x-v*3,455],navy);
  }
  label(c,word('pick'),87,450,18,80,ink,'center');
  const action=s.app==='desk'?'open':s.app==='album'?'photo':'check';
  const hint=ok+'  '+word(action)+'     '+back+'  '+word(s.app==='desk'?'exit':'back');
  label(c,hint,343,450,19,345,ink,'center');
  bevel(c,535,431,87,34,chrome,true);
  label(c,clock24(s),578,450,20,73,ink,'center','bold',true);
}
function desktop(c,s,q,opts) {
  const {word}=q;
  for(let i=0;i<3;i++) {
    const y=32+i*126,active=i===s.icon;
    if(active) {
      rect(c,20,y-8,147,111,'#174987');
      rim(c,20,y-8,147,111,'#183960','#7097c4');
      for(let x=24;x<=160;x+=4) {
        rect(c,x,y-4,2,1,white);
        rect(c,x,y+98,2,1,white);
      }
      for(let v=y-4;v<y+99;v+=4) {
        rect(c,24,v,1,2,white);
        rect(c,162,v,1,2,white);
      }
    }
    icon24(c,i,59,y+1,65);
    if(!active) rect(c,22,y+66,142,28,'#1a3559');
    label(c,word(apps[i]),93,y+82,21,132,white,'center');
  }
  const x=423;
  rect(c,x+4,33,186,58,'#29334e');
  bevel(c,x,29,186,58,'#f3dfa5');
  rect(c,x+10,38,8,8,'#bd4828');
  label(c,word('summer'),x+99,49,22,152,ink,'center');
  label(c,word('best')+'  '+Math.max(...s.best)+' / 100',x+94,71,16,164,navy,'center','bold',true);
  // A live view of this profile's photographs. The three original desktop
  // programs and their keyboard focus order are deliberately preserved.
  if(opts.roll?.length){
    const rows=opts.roll.slice(0,2),origin=rows.length>1?264:423,width=rows.length>1?346:186;
    const y=204;
    rect(c,origin+5,y+5,width,171,'#1b2a42');bevel(c,origin,y,width,171);
    rect(c,origin+5,y+5,width-10,32,ocean);
    label(c,word('chronology'),origin+15,y+21,18,width-70,white);
    bevel(c,origin+width-50,y+9,38,23,'#e1ded3');
    label(c,opts.xr?'L3':'T',origin+width-31,y+20,15,33,ink,'center');
    for(const [i,row] of rows.entries()){
      const x=origin+14+i*160;
      bevel(c,x,y+45,158,94,white,true);
      const img=row.image,k=Math.min(152/img.naturalWidth,88/img.naturalHeight);
      const pw=img.naturalWidth*k,ph=img.naturalHeight*k;
      c.drawImage(img,x+(158-pw)/2,y+92-ph/2,pw,ph);
      label(c,row.role?word(row.role):row.name,x+79,y+153,15,156,navy,'center')
    }
  }
}
function window24(c,title,n) {
  rect(c,38,34,577,371,'#1b2a42');
  bevel(c,30,26,577,371);
  rect(c,35,31,567,41,ocean);
  icon24(c,n,43,35,32);
  label(c,title,84,53,23,458,white);
  bevel(c,563,37,31,29);
  segment(c,571,44,585,58,ink,3);
  segment(c,585,44,571,58,ink,3);
}
function album(c,s,q,opts) {
  const {word}=q;
  window24(c,word('album')+'    '+(s.photo+1)+' / 3',1);
  bevel(c,48,90,351,283,'#fff9e7',true);
  c.save();
  clip(c,59,100,329,247);
  albumArt24(c,s.photo,59,100,329,247);
  c.restore();
  label(c,word('july'),221,361,15,305,navy,'center','bold',true);
  label(c,word('album'+s.photo),502,119,23,182,navy,'center');
  for(let j=0;j<3;j++)
    label(c,word('story'+s.photo+'abc'[j]),502,174+29*j,19,182,ink,'center','normal');
  if(s.wallpaper===s.photo) badge(c,416,274,170,'#245f54',word('selected'),18);
  else {
    bevel(c,415,270,172,36,'#efdeae');
    label(c,word('photo'),501,289,19,160,ink,'center');
  }
  if(opts.print){
    bevel(c,411,319,180,59,'#f3dfa5');
    const img=opts.print,k=Math.min(75/img.naturalWidth,49/img.naturalHeight),pw=k*img.naturalWidth,ph=k*img.naturalHeight;
    c.drawImage(img,454-pw/2,349-ph/2,pw,ph);
    label(c,opts.xr?'LT':'G',540,337,18,80,navy,'center','bold');
    label(c,word('latest'),540,358,16,83,navy,'center');
  }else for(let j=0;j<3;j++) disk(c,471+j*30,346,j===s.photo?7:5,j===s.photo?ocean:'#8f9187');
}
function notebook(c,s,q,opts) {
  const {word}=q;
  window24(c,word('saturday'),2);
  bevel(c,42,80,552,301,'#fff1ba',true);
  segment(c,116,84,116,377,'#e5826d',2);
  const {house,model}=opts;
  const readings=[
    house?word(house.lights?'on':'off'):'—',
    Number.isFinite(model?.charge)?round(100*model.charge)+'%':'—',
    String(s.landings),
    (s.wallpaper+1)+' / 3'
  ];
  for(let j=0;j<4;j++) {
    const y=100+j*56;
    if(s.row===j) rect(c,52,y-1,533,47,'#fdd879');
    segment(c,46,y+47,589,y+47,'#8cb5bb',1.5);
    disk(c,57,y+22,5,'#b1a273');
    bevel(c,73,y+7,31,31,'#fffdf1',true);
    if(s.checks[j]) {
      segment(c,78,y+22,86,y+30,'#207356',4);
      segment(c,86,y+30,101,y+11,'#207356',4);
    }
    label(c,word('task'+j),130,y+24,23,343,s.checks[j]?'#486559':ink);
    label(c,readings[j],570,y+24,22,86,navy,'right','bold',true);
    if(s.checks[j]) segment(c,126,y+25,469,y+25,'#486559',1.5);
  }
  label(c,word('live'),317,350,18,455,'#24475c','center','normal');
}

function dial(c,x,y,r,amount,title,readout,unit,accent) {
  disk(c,x,y,r,'#0e111a');
  disk(c,x,y,r-3,'#9a9b93');
  disk(c,x,y,r-7,'#101b26');
  for(let i=0;i<=20;i++) {
    const a=PI*(.76+i*.074),a0=r-9,a1=r-(i%5?14:20);
    segment(c,x+a0*cos(a),y+a0*sin(a),x+a1*cos(a),y+a1*sin(a),i%5?'#afbba8':white,i%5?1.5:3);
  }
  const a=PI*(.76+min(1,max(0,amount))*1.48);
  const dot=(r,w)=>[x+r*cos(a)-w*sin(a),y+r*sin(a)+w*cos(a)];
  polygon(c,[...dot(r-24,-4),...dot(r-8,0),...dot(r-24,4)],accent);
  label(c,title,x,y-21,15,83,'#c2d1ce','center');
  label(c,readout,x,y+5,32,82,accent,'center','bold',true);
  label(c,unit,x,y+31,17,78,white,'center');
}
function instruments(c,f,q) {
  const {word}=q;
  // Cockpit coaming, windshield posts and dark instrument binnacle.
  for(const x of [0,640]) {
    const side=x===0?1:-1;
    polygon(c,[x,0,x+side*14,0,x+side*45,312,x,335],'#192434');
    polygon(c,[x+side*4,0,x+side*8,0,x+side*33,288,x+side*19,299],'#7c827e');
  }
  polygon(c,[0,315,112,290,211,283,433,283,526,290,640,315,640,480,0,480],'#131e28');
  polygon(c,[0,327,101,306,182,300,457,300,547,309,640,327,640,480,0,480],'#4b5351');
  rect(c,0,454,640,26,'#313a3e');
  for(let x=217;x<427;x+=10) rect(c,x,289,5,7,'#48525d');
  const kts=round(f.v*1.94384),ft=round(f.h*3.28084),vy=f.v*sin(f.gamma);
  dial(c,102,387,74,kts/110,word('speed'),String(kts),word('kt'),f.stall?red:mint);
  dial(c,268,383,74,ft/160,word('height'),String(ft),word('ft'),cyan);
  dial(c,434,387,74,.5+vy*.095,word('rate'),vy.toFixed(1),word('ms'),vy< -2.75?red:white);
  bevel(c,527,331,86,118,'#172430',true);
  label(c,word('throttle'),570,347,15,75,white,'center');
  for(let i=0;i<10;i++)
    rect(c,540,414-6*i,60,4,f.power>i/10?(i<8?mint:amber):'#455358');
  label(c,round(f.power*100)+'%',570,433,18,69,amber,'center','bold',true);
  for(const [x,y] of [[189,334],[189,436],[351,334],[351,436],[520,319],[618,452]]) {
    disk(c,x,y,5,'#1b2429');
    disk(c,x-1,y-1,3,'#a1a49d');
    segment(c,x-3,y-1,x+2,y+1,'#242b32');
  }
}
function cue(f) {
  if(f.ground) return f.power<=.08?'braking':'brake';
  if(f.stall) return 'stalling';
  if(f.h<2.3) return 'flare';
  const error=f.h-(field24.aim-f.z)*.055;
  if(error< -4) return 'low';
  if(error>4) return 'high';
  const projected=f.x+min(6,f.h/1.8)*(f.v*sin(f.yaw)+prairieWind24(f));
  return projected>7?'alignL':projected< -7?'alignR':'glide';
}
function result(c,s,q) {
  const {word,ok,back}=q,f=s.flight,land=f.mode==='landed';
  bevel(c,59,80,522,212);
  rect(c,64,85,512,40,land?'#195f56':'#7b3c32');
  label(c,word(land?'landed':'lost'),320,106,24,480,white,'center');
  if(land) {
    label(c,f.score+' / 100',197,158,36,210,navy,'center','bold',true);
    label(c,word('best')+'   '+s.best[f.course],432,158,24,224,ink,'center');
  } else label(c,word(f.reason),320,158,21,480,ink,'center');
  const t=f.touch;
  const report=t?word('sink')+'  '+t.sink.toFixed(1)+' '+word('ms')+'     '+
    word('center')+'  '+abs(t.x).toFixed(1)+' m':word('course'+f.course);
  label(c,report,320,201,20,480,ink,'center');
  bevel(c,79,231,482,43,'#eee8d5',true);
  label(c,ok+'  '+word('again')+'       '+back+'  '+word('back'),320,254,21,460,ocean,'center');
}
function flyer(c,s,q) {
  const {word,ok,back}=q,f=s.flight;
  drawPrairie24(c,f);
  instruments(c,f,q);
  rect(c,0,0,640,47,navy);
  rect(c,0,46,640,3,'#bed7dc');
  label(c,'17',26,27,27,42,amber,'left','bold',true);
  label(c,word('flyer'),76,27,23,195,white);
  if(f.mode==='fly') {
    const hint=cue(f);
    label(c,word(hint),610,27,22,320,['glide','braking'].includes(hint)?mint:amber,'right');
    badge(c,40,65,134,navy,ok+'  '+word('pause'),17);
    if(!f.ground) {
      const w=prairieWind24(f);
      if(abs(w)>.1) badge(c,184,65,135,navy,(w>0?'→  ':'←  ')+abs(w).toFixed(1)+' '+word('ms'));
      // Small aircraft reference on the glass. The true runway moves with
      // the camera and is never replaced by a centred aiming graphic.
      segment(c,290,186,307,186,'#ffcf60',2);
      segment(c,333,186,350,186,'#ffcf60',2);
      disk(c,320,186,2,amber);
    }
  } else {
    const caption=word('course'+f.course);
    label(c,f.mode==='pause'?word('paused'):'‹  '+caption+'  ›',611,27,23,300,amber,'right');
    if(f.mode==='landed' || f.mode==='lost') result(c,s,q);
    else {
      badge(c,40,65,305,navy,word('location')+'   ·   '+word('best')+'  '+s.best[f.course],18);
      bevel(c,48,196,544,107,'#efe7d3');
      label(c,word('helpA'),320,217,21,515,ink,'center');
      label(c,word('helpB'),320,249,21,515,ink,'center');
      rect(c,54,266,532,31,ocean);
      label(c,ok+'  '+word(f.mode==='pause'?'resume':'fly')+'      '+back+'  '+word('back'),320,282,20,506,white,'center');
    }
  }
}

export function drawDesktop24(c,s,opts={}) {
  const q=language(opts);
  c.save();
  try {
    c.globalAlpha=1;
    c.lineCap='butt';
    c.lineJoin='miter';
    clip(c,0,0,640,480);
    if(s.app==='flight') flyer(c,s,q);
    else {
      albumArt24(c,s.wallpaper,0,0,640,480);
      if(s.app==='desk') desktop(c,s,q,opts);
      if(s.app==='album') album(c,s,q,opts);
      if(s.app==='notes') notebook(c,s,q,opts);
      taskbar(c,s,q);
    }
  } finally {c.restore();}
  return true;
}
