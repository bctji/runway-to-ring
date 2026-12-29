// The immersive desk shares the existing physical 1440 × 1024 panel.
// Its bounds are also used by both tracked rays in the same seat frame.
import {tile23,controls23} from './cabin-ui23.js';

function button(g,p,id,hot,ui){
  const {x,y,w,h}=tile23(id),b=p.buttons[id];
  const {text,box,ink,sky,edge,dark,gold,aqua,danger,teal}=ui;
  const focus=!b.disabled&&hot.includes('hab-'+id);
  const accent=b.confirm?gold:b.danger?danger:['open','back','next','shift'].includes(id)?aqua:ink;
  const fill=b.disabled?'#112331':focus?gold:b.confirm?'#593b23':b.danger?'#462535':accent===aqua?teal:'#17374c';
  const color=b.disabled?'#93aaba':focus?dark:accent;
  box(g,x,y,w,h,fill,b.disabled?'#294354':focus?gold:accent===ink?edge:accent);
  text(g,(id==='close'?'B   ':'')+b.name,x+16,y+h*(b.sub?.length ? .33 : .51),30,w-32,color);
  if(b.sub)text(g,b.sub,x+16,y+h*.72,23,w-32,focus?dark:b.disabled?'#8ca4b3':sky);
}
export function launcher23(g,p,hot,ui){
  button(g,p,'open',hot,ui);
}
export function sheet23(g,f,hot,ui){
  const {text,bar,box,dark,sky,edge,gold,aqua,danger,mono,teal}=ui;
  const p=f.hab,t=p.t;
  g.clearRect(0,0,1440,1024);
  box(g,2,2,1436,1020,dark,edge,30);
  bar(g,33,30,6,65,p.alert?danger:aqua);
  text(g,t.title,58,45,36,437);
  text(g,p.whereName+'   /   '+p.health,58,85,25,446,p.alert?danger:aqua);
  text(g,f.labels.paused,778,40,24,244,sky,'right');
  text(g,f.clock,778,83,41,244,f.alert?danger:gold,'right',mono);
  box(g,32,124,1376,153,'#10293a');
  p.meters.forEach(({label,value,alert},i)=>{
    const x=49+i%6*228,y=i<6?145:219;
    if(i%6)bar(g,x-10,y-6,2,53,edge);
    text(g,label,x,y,23,205,sky);
    text(g,value,x,y+33,29,205,alert?danger:aqua);
  });
  text(g,p.line,34,308,26,766,p.alert?danger:sky);
  text(g,p.forecast||f.site,1404,308,25,574,p.forecast?gold:sky,'right');
  box(g,32,337,1376,47,teal);
  text(g,p.notice||p.status,50,361,27,1340,gold);
  for(const id of controls23)button(g,p,id,hot,ui);
  bar(g,33,731,1374,2,edge);
  text(g,t.test,33,763,28,360,danger);
  text(g,t.model,1405,763,24,976,sky,'right');
  // These measurements are cumulative, not a second gas store.
  text(g,p.stores,745,935,24,658,sky);
  text(g,p.losses,745,975,24,658,sky);
}
export function strip23(g,f,ui){
  const {text,bar,box,glass,sky,edge,gold,aqua,danger,mono}=ui;
  const p=f.hab;
  g.clearRect(0,0,1080,170);
  box(g,2,2,1076,166,glass,edge,24);
  text(g,p.whereName,26,37,33,251);
  text(g,p.compact,290,37,29,563,p.alert?danger:aqua);
  text(g,f.clock,1052,37,34,170,f.alert?danger:gold,'right',mono);
  text(g,p.notice||p.cycle||f.status||f.title,26,82,26,1028,p.alert?danger:sky);
  bar(g,25,108,1030,2,edge);
  text(g,'A   '+f.primary,26,137,26,438);
  text(g,'B   '+f.labels.panel,1052,137,25,554,aqua,'right');
}
