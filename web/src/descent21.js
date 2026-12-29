// A read-only recorder in the local tangent of the actual point of wheel support.
// The first flight sample is a record, never a request to maneuver the ship. MIT.
import {readLunar19} from './lunar19.js';
import {LEG_TIME} from './lunar-surface19.js';
import {RM} from './lunar-dynamics19.js';
const length=32, wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
export function descent21(){
 let owner=null,shots=[],finished=false;
 return {
  record(f){
   if(owner!==f){owner=f;shots=[];finished=false}
   if(finished||f.s.phase!=='descent'&&f.s.phase!=='surface')return;
   const contact=f.s.phase==='surface';
   if(!contact&&f.s.t-f.s.guide.t<LEG_TIME-length-1)return;
   const s=readLunar19(f);
   const course=Math.atan2(s.y-s.my,s.x-s.mx)-Math.PI/2;
   const item=[s.t,s.moonLongitude,s.moonAlt,wrap(s.heading-course),s.nozzle,s.throttle,s.gear];
   if(!shots.length||s.t>shots.at(-1)[0])shots.push(item);
   if(contact){
    finished=true;
    shots=shots.filter(a=>a[0]>=s.t-length).map(([t,lon,r,head,nozzle,power,gear])=>{
     const d=wrap(s.moonLongitude-lon);
     return [t-s.t,(RM+r)*Math.sin(d),(RM+r)*Math.cos(d)-RM,wrap(head-d),nozzle,power,gear]
    });
   }
  },
  film(f){return owner===f&&finished&&shots.length>5?shots:null}
 }
}
export function atFilm21(shots,t){
 if(!shots||!Number.isFinite(t)||t<shots[0][0]||t>0)return null;
 let j=1;while(j<shots.length-1&&shots[j][0]<t)j++;
 const a=shots[j-1],b=shots[j],p=(t-a[0])/(b[0]-a[0]||1);
 const [,x,y,pitch,nozzle,throttle,gear,z=0,yaw=0,roll=0,gimbalPitch=0,gimbalYaw=0]=a.map((v,i)=>v+p*(i===8?wrap(b[i]-v):(b[i]-v)));
 return a.length>7?{x,y,pitch,nozzle,throttle,gear,z,yaw,roll,gimbalPitch,gimbalYaw}:{x,y,pitch,nozzle,throttle,gear}
}
