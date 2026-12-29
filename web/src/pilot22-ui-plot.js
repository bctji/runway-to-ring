// The selected point and three seconds of horizontal motion share one scale.
// This rate vector deliberately ignores acceleration and terrain. MIT.
const tau=2*Math.PI,blue='#70d8ff',gold='#ffbf70',mint='#88ebd1',edge='#41697b';
export function scale22(range){
  const p=Math.pow(10,Math.floor(Math.log10(Math.max(range,2))));
  return [2,5,10].find(n=>n*p>=range)*p;
}
export function plot22(g,nav,cx,cy,r){
  const scale=scale22(nav.range),k=r/scale;
  const line=(x,y,X,Y,color,width=2)=>{
    g.beginPath();g.moveTo(cx+x,cy+y);g.lineTo(cx+X,cy+Y);
    g.strokeStyle=color;g.lineWidth=width;g.stroke();
  };
  const circle=(x,y,w,color,width=2,fill=null)=>{
    g.beginPath();g.arc(cx+x,cy+y,w,0,tau);
    if(fill){g.fillStyle=fill;g.fill();}
    g.strokeStyle=color;g.lineWidth=width;g.stroke();
  };
  circle(0,0,r,edge,2,'#081b29');
  circle(0,0,r*.5,'#244457',1.5);
  for(let n=0;n<36;n++){
    const a=n*tau/36,c=Math.sin(a),s=-Math.cos(a),major=n%9===0;
    const q=major ? .89 : .955;
    line(c*r*q,s*r*q,c*r,s*r,major?mint:edge,major?3:1.5);
  }
  line(-r*.83,0,r*.83,0,'#244457',1.5);
  line(0,-r*.83,0,r*.83,'#244457',1.5);
  // Offset is independent of velocity. The diamond never falls off the dial.
  const x=nav.right*k,y=-nav.forward*k;
  circle(x,y,11,'#071621',1,'#071621');
  for(const i of [-1,1])for(const j of [-1,1])line(x,y+j*10,x+i*10,y,gold,3.4);
  const a=Math.atan2(-nav.ahead,nav.across),v=Math.hypot(nav.ahead,nav.across)*3*k;
  if(v>2){
    const m=Math.min(v,r),dx=m*Math.cos(a),dy=m*Math.sin(a);
    line(0,0,dx,dy,blue,3.5);
    if(m>11)for(const i of [-1,1]){
      const b=a+i*.58;
      line(dx-11*Math.cos(b),dy-11*Math.sin(b),dx,dy,blue,3.5);
    }else circle(dx,dy,2.8,blue);
  }
  circle(0,0,4,'#eef9ff',1.5,'#eef9ff');
  return scale;
}
