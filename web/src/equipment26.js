// Read-only walk-around. No predicted forces, no inferred locks from the
// gear handle and no action on a live aircraft from this instrument. MIT.
const labels={
 en:['Gear locks','Propellant','No reading','Nose gear','Left main','Right main','Extension','Wheel load',
  'Port skin','Starboard skin','Heat flux','Battery','Bus','Cabin','Mass','Power','Next check','R click','down','up'],
 'zh-Hans':['起落架锁定','推进剂','暂无读数','前轮','左主轮','右主轮','伸出量','轮载',
  '左翼表面','右翼表面','热流密度','电池','母线','座舱','质量','推力','切换检查项','按右摇杆','放下','收起'],
 es:['Trenes bloqueados','Propelente','Sin lectura','Tren de morro','Principal izq.','Principal der.','Extensión','Carga',
  'Ala izquierda','Ala derecha','Flujo térmico','Batería','Barra','Cabina','Masa','Potencia','Otra lectura','Pulsar R','abajo','arriba']
};
import {locale} from './i18n/registry.js';
export const pages26=5;
export const more26=(xr=false)=>{const t=labels[locale()]||labels.en;return (xr?t[17]:'Q')+' · '+t[16]};
export function inspectPage26(ctx,o,page=0,w=labels[locale()]||labels.en){
  const {s,systems:g,cabin13:b}=ctx.core;
  const fresh=g?.schema===1&&g.tick===Math.round(s.t*50);
  const read=fresh&&!(g.fault&64)&&!!(g.sensors?.[0]||g.sensors?.[1]);
  const unit=(v,u='',scale=1,places=0)=>Number.isFinite(v)?(v*scale).toFixed(places)+u:w[2];
  const pair=(k,v,j,u)=>w[k]+' '+v+'  ·  '+w[j]+' '+u;
  const x=o.s-o.craftS,z=o.c-o.craftC,t=o.craftTurn;
  const side=z*Math.cos(t)-x*Math.sin(t)<0?0:1;
  switch(page){
    case 1:{
      const along=x*Math.cos(t)+z*Math.sin(t);
      const k=along>3.5?0:side+1;
      const leg=read&&g.legs?.[k]?.valid?g.legs[k]:null;
      return pair(3+k,leg?unit(leg.pos,'%',100):w[2],7,unit(leg?.force,' kN',.001,1))
    }
    case 2:{
      const k=3+side,h=read?g:null;
      return pair(8+side,unit(h?.heat?.[k],' K'),10,unit(h?.flux?.[k],' kW/m²',.001,1))
    }
    case 3:return pair(11,unit(fresh?g.battery:null,'%',100),12,unit(fresh?g.feed?.[side]:null,' V'));
    case 4:return pair(13,unit(read&&b?.valid?b.kpa:null,' kPa',1,1),14,unit(s.mass,' kg'));
    default:{
      const valid=read&&[0,1,2].every(i=>g.legs?.[i]?.valid);
      const locked=valid?[0,1,2].filter(i=>g.legs[i].locked).length+'/3':w[2];
      return pair(0,locked,1,unit(s.prop,' kg'))
    }
  }
}
