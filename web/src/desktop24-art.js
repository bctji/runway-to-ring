// A family album of hand-drawn pixel postcards, in 320 by 240 coordinates.
// The wallpaper and the album use exactly the same pictures. MIT.
import {rect,polygon,segment,disk} from './desktop24-ink.js';

const k='#1d2642', cream='#fff1c8',gold='#ffbf30',shade='#b95f1e';
function sun(c,x,y,r,col) {
  for(let i=-r;i<=r;i++) {
    const d=Math.round(Math.sqrt(r*r-i*i));
    if(d) rect(c,x-d,y+i,2*d,1,col);
  }
}
function band(c,colors) {
  for(let i=0;i<colors.length;i++) rect(c,0,i*16,320,16,colors[i]);
}
function cloud(c,x,y,w,col) {
  rect(c,x,y,w,3,col);
  rect(c,x+w*.18,y-4,w*.67,5,col);
  rect(c,x+w*.3,y-7,w*.26,3,col);
}
function skyline(c,b,col) {
  for(let n=0;n<39;n++) {
    const h=4+(n*31)%9;
    rect(c,9*n,b-h,10,h,col);
  }
  for(const [x,w,h] of [[159,13,19],[175,9,24],[187,11,33],[196,9,24],[207,16,45],
    [225,10,25],[236,9,20],[255,10,31],[267,15,22],[284,7,17]]) {
    rect(c,x,b-h,w,h,col);
    rect(c,x+2,b-h-2,w-4,2,col);
    for(let j=0;j<h/6;j++) rect(c,x+3+(j*37)%(w-4),b-3-j*5,1,1,'#efb478');
  }
  rect(c,141,b-27,3,27,col);
  rect(c,142,b-42,1,14,col);
  sun(c,142,b-29,6,col);
  rect(c,140,b-32,4,1,cream);
  polygon(c,[207,b-44,215,b-55,223,b-44],col);
}
function oak(c,x,y,w,base,highlight) {
  rect(c,x-2,y-w,5,w,base);
  segment(c,x,y-6,x+w*.45,y-w*.78,base,2);
  for(const [a,b,m] of [[-.39,-.86,.48],[.46,-.84,.46],[.12,-1.23,.55],[.02,-.76,.59]]) {
    sun(c,Math.round(x+a*w),Math.round(y+b*w),Math.round(w*m),base);
    sun(c,Math.round(x+(a-.11)*w),Math.round(y+(b-.13)*w),Math.round(w*m*.75),highlight);
  }
}
function airplane(c,x,y,s) {
  c.save();
  c.translate(x,y);
  c.scale(s,s);
  for(const [a,b] of [[9,15],[23,13]]) {
    segment(c,14,4,a,b,k,2);
    sun(c,a,b,4,k);
    rect(c,a-1,b-1,2,2,cream);
  }
  polygon(c,[-53,-4,-55,-20,-46,-20,-32,-6,9,-6,31,-5,36,1,31,7,18,9,-36,1,-54,1],k);
  polygon(c,[-51,-4,-53,-18,-47,-18,-33,-4,27,-4,33,-1,30,6,18,7,-33,0,-52,0],gold);
  polygon(c,[-47,-2,28,0,28,3,14,4,-40,-1],shade);
  polygon(c,[-20,-4,-10,-15,10,-15,23,-4],k);
  polygon(c,[-15,-5,-9,-12,-3,-12,-3,-5],'#6eb7ce');
  polygon(c,[0,-12,8,-12,17,-5,0,-5],'#437698');
  polygon(c,[-36,-19,-21,-22,28,-17,22,-12,-23,-14],k);
  polygon(c,[-32,-19,-21,-20,24,-16,20,-14,-21,-16],cream);
  polygon(c,[-26,-16,8,-14,20,-10,3,-7,-33,-10,-43,-13],gold);
  polygon(c,[-36,-15,-25,-15,-17,-9,-27,-10],shade);
  segment(c,-28,-10,9,5,k,1.6);
  segment(c,5,-10,10,5,k,1.3);
  polygon(c,[-59,-6,-40,-6,-31,-4,-42,-2,-59,-4],cream);
  rect(c,-52,-15,8,2,'#db4222');
  rect(c,27,-4,4,10,'#d7471a');
  rect(c,34,-13,1,30,k);
  rect(c,33,-12,3,5,cream);
  rect(c,33,11,3,5,cream);
  polygon(c,[33,-2,41,1,33,4],'#b8391b');
  c.restore();
}
function flyer(c) {
  band(c,['#233d70','#2c538b','#4172a6','#6295bf','#86b6ce','#b3ccce','#efc994','#ebb178',
    '#e28c62','#ca705a','#a2614b','#805040','#553943','#332c44','#26243d']);
  sun(c,247,104,31,'#fff2b3');
  for(const [x,y,w] of [[15,52,96],[83,33,66],[244,47,84],[193,74,40],[133,104,82],[255,119,70]]) {
    cloud(c,x,y,w,'#e4dfcb');
    rect(c,x,y+2,w*.73,3,'#d3a08a');
  }
  skyline(c,158,'#685373');
  polygon(c,[0,143,63,132,112,157,240,149,320,138,320,226,0,226],'#65604a');
  polygon(c,[0,170,73,157,196,168,250,159,320,164,320,240,0,240],'#364c48');
  polygon(c,[0,197,213,170,320,175,320,199,0,225],'#a47551');
  polygon(c,[0,207,212,171,320,180,320,190,284,181,211,176,53,220],'#504156');
  for(let x=121;x<317;x+=17) rect(c,x,181+Math.round(Math.abs(220-x)*.079),2,2,cream);
  oak(c,295,177,17,'#333846','#465046');
  for(let n=0;n<4;n++) {
    const x=98-21*n;
    rect(c,x,140+7*n,3,43,'#343348');
    rect(c,x-5,144+7*n,13,2,'#343348');
    if(n<3) segment(c,x,145+7*n,x-21,152+7*n,'#343348');
  }
  airplane(c,174,83,1.43);
}
function home(c) {
  band(c,['#183863','#335c8d','#5080ab','#74a3bc','#9dbecd','#adc6c1','#c8c69c','#d2b17a',
    '#9b965d','#889251','#6d7c3d','#566736','#45503c','#3b4638','#343742']);
  sun(c,111,86,23,cream);
  cloud(c,184,28,81,'#ebead4');
  for(let x=0;x<340;x+=29) oak(c,x,145,25+(x%17),'#314a45','#566d46');
  const window=(x,y,w,h)=>{
    rect(c,x-2,y-2,w+4,h+4,'#f4ce9b');
    rect(c,x,y,w,h,'#353644');
    rect(c,x+2,y+2,w-4,h-4,'#ecb667');
    rect(c,x+w/2-1,y,2,h,'#554243');
    rect(c,x,y+h/2-1,w,2,'#554243');
    rect(c,x-4,y+h+1,w+8,2,'#703d35');
  };
  rect(c,102,78,124,83,'#9f4b39');
  rect(c,222,111,65,50,'#a65641');
  for(let j=0;j<15;j++) for(let x=102+j%2*6;x<(j>5?277:215);x+=12) {
    rect(c,x,80+j*5,11,1,'#844332');
    if((x+j)%4===0) rect(c,x,82+j*5,9,2,'#b96545');
  }
  polygon(c,[97,81,118,48,204,48,231,81],'#333142');
  polygon(c,[90,80,133,37,178,80],'#3b3241');
  polygon(c,[98,80,133,45,169,80],'#ae5840');
  rect(c,126,62,14,10,'#733932');
  segment(c,90,80,133,37,cream,3);
  segment(c,133,37,178,80,cream,3);
  rect(c,96,80,136,3,cream);
  window(118,88,28,20);window(184,87,16,20);
  window(118,123,28,25);
  rect(c,168,121,26,39,cream);
  rect(c,171,124,20,36,'#254553');
  rect(c,174,128,14,12,'#ffe699');
  rect(c,187,144,2,2,cream);
  polygon(c,[153,122,181,104,211,122],'#473442');
  rect(c,152,121,59,3,cream);
  for(const x of [157,201]) rect(c,x,122,4,38,cream);
  polygon(c,[208,113,249,87,294,113],'#3c3340');
  rect(c,209,112,83,3,'#f1c891');
  rect(c,224,124,55,36,'#ddba8b');
  for(let j=0;j<4;j++) rect(c,226,127+8*j,51,6,'#efe0be');
  for(let j=0;j<5;j++) rect(c,229+10*j,128,7,4,'#564644');
  polygon(c,[224,160,279,160,320,201,219,201],'#b69676');
  polygon(c,[166,160,195,160,198,202,130,202],'#d6b98c');
  for(const x of [90,106,126,143,209]) oak(c,x,162,8,'#354738','#667134');
  oak(c,67,177,53,'#293d3f','#475a37');
  oak(c,306,166,29,'#2b4339','#617037');
  rect(c,0,192,320,5,'#bfac8d');
  rect(c,0,197,320,43,'#4c4653');
  rect(c,0,198,320,2,'#79625d');
  rect(c,211,167,3,20,k);
  rect(c,206,165,14,8,'#293244');
  rect(c,208,163,9,3,'#ac3926');
}
function night(c) {
  band(c,['#07172f','#0e1c3c','#172852','#213262','#243866','#25406c','#35476f','#415074',
    '#4f5b81','#695e80','#516584','#394368','#272d53','#19293d','#152038']);
  for(let n=0;n<132;n++) {
    const x=(n*67+13)%320,y=(n*43+n*n)%149;
    rect(c,x,y,n%11?1:2,1,n%3?cream:'#8fc7e9');
  }
  sun(c,232,75,39,'#86dae1');
  sun(c,232,75,36,'#487eaf');
  for(let n=0;n<10;n++) cloud(c,210+(n*11)%32,48+n*5,9+n%3*4,n%2?'#71aba6':'#cedecf');
  for(let j=-30;j<=30;j++) {
    const dx=Math.sqrt(36*36-j*j);
    rect(c,232+Math.round(dx)-7,75+j,7,1,'#255376');
  }
  // The invented city follows the arc all the way up the sky.
  for(let j=0;j<56;j++) {
    const a=-1.75+j*.064,b=a+.065;
    const pt=(t,r)=>[173+r*Math.sin(t),182-r*Math.cos(t)];
    const h=6+(j*31)%10;
    polygon(c,[...pt(a,148),...pt(b,148),...pt(b,156),...pt(a,156)],'#7acac3');
    polygon(c,[...pt(a,149),...pt(b,149),...pt(b,158),...pt(a,158)],'#27415c');
    polygon(c,[...pt(a,150),...pt(a+.039,150),...pt(a+.039,150-h),...pt(a,150-h)],'#182b48');
    const [x,y]=pt(a+.019,146-h*.5);
    rect(c,x,y,1.6,1.6,j%3?cream:'#93dfee');
  }
  skyline(c,190,'#1b2540');
  polygon(c,[0,192,94,172,158,179,231,173,320,153,320,240,0,240],'#101a35');
  polygon(c,[149,181,159,181,237,240,104,240,179,206],'#467592');
  for(let x=0;x<335;x+=13) {
    const y=187+(x*13)%11;
    rect(c,x,y,3,1,gold);
    rect(c,x+3,y+6,2,1,'#85bdda');
  }
  oak(c,290,205,33,'#09162b','#182539');
  oak(c,52,202,28,'#09162b','#182539');
  segment(c,154,104,176,98,cream,1);
  polygon(c,[151,105,160,100,157,106],cream);
}

export function albumArt24(c,id,x,y,w,h) {
  c.save();
  c.translate(x,y);
  c.scale(w/320,h/240);
  [flyer,home,night][id](c);
  c.restore();
}
export function icon24(c,id,x,y,size) {
  c.save();
  c.translate(x,y);
  c.scale(size/48,size/48);
  if(id===0) {
    rect(c,3,5,42,34,k);
    rect(c,5,7,38,29,'#fce6a2');
    rect(c,7,9,34,25,'#4d8ab8');
    rect(c,7,27,34,7,'#7a912f');
    polygon(c,[9,34,24,26,30,26,38,34],k);
    rect(c,13,39,23,3,k);
    rect(c,9,42,30,3,cream);
    airplane(c,27,23,.398);
  } else if(id===1) {
    polygon(c,[5,1,40,6,35,47,0,42],k);
    polygon(c,[7,3,38,8,33,45,2,40],cream);
    rect(c,11,7,35,39,k);
    rect(c,13,9,31,35,cream);
    rect(c,15,11,27,24,'#469fc9');
    disk(c,34,18,5,gold);
    polygon(c,[15,31,24,18,30,26,35,23,42,31,42,35,15,35],'#397b50');
    rect(c,18,39,20,2,shade);
  } else {
    rect(c,6,5,36,41,k);
    rect(c,8,7,32,37,'#fff3b4');
    for(let j=0;j<4;j++) {
      rect(c,17,15+j*7,18,2,'#71948f');
      rect(c,11,15+j*7,3,3,'#ad5641');
      rect(c,12+j*7,2,3,8,k);
    }
    polygon(c,[22,41,41,11,47,15,28,43,20,46],'#753939');
    segment(c,26,40,43,15,gold,4);
    rect(c,20,44,3,3,k);
  }
  c.restore();
}
