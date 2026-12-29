// Shared drawing primitives for a 640 by 480 software display. MIT.
export const paper='#efe6d0',chrome='#c9c7b8',ink='#131d32',ocean='#193b73',line='#737970';
export function rect(c,x,y,w,h,col) {
  c.fillStyle=col;
  c.fillRect(x,y,w,h);
}
export function polygon(c,p,col) {
  if(p.length<6) return;
  c.beginPath();
  c.moveTo(p[0],p[1]);
  for(let i=2;i<p.length;i+=2) c.lineTo(p[i],p[i+1]);
  c.closePath();
  c.fillStyle=col;
  c.fill();
}
export function segment(c,x,y,u,v,col,w=1) {
  c.beginPath();
  c.moveTo(x,y);
  c.lineTo(u,v);
  c.strokeStyle=col;
  c.lineWidth=w;
  c.stroke();
}
export function disk(c,x,y,r,col) {
  c.beginPath();
  c.arc(x,y,r,0,2*Math.PI);
  c.fillStyle=col;
  c.fill();
}
export function rim(c,x,y,w,h,lo,hi,t=2) {
  rect(c,x,y,w,t,hi);
  rect(c,x,y,t,h,hi);
  rect(c,x,y+h-t,w,t,lo);
  rect(c,x+w-t,y,t,h,lo);
}
export function bevel(c,x,y,w,h,col=chrome,inset=false) {
  rect(c,x,y,w,h,col);
  rim(c,x,y,w,h,inset?'#fffced':'#242a2f',inset?'#262c37':'#fffced');
  rim(c,x+2,y+2,w-4,h-4,inset?'#dad9cd':line,inset?line:'#dedccc',1);
}
export function clip(c,x,y,w,h) {
  c.beginPath();
  c.rect(x,y,w,h);
  c.clip();
}
export function label(c,text,x,y,px,maxWidth,col=ink,align='left',weight='bold',mono=false) {
  c.textBaseline='middle';
  c.textAlign=align;
  c.font=weight+' '+px+'px '+(mono?'"Courier New", "Ring CJK", monospace':'Arial, "Ring CJK", sans-serif');
  c.fillStyle=col;
  c.fillText(String(text),x,y,maxWidth);
}
export function lang24(lang='en') {
  const key=String(lang).toLowerCase();
  return key.startsWith('zh')?1:key.startsWith('es')?2:0;
}
