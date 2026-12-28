// Regenerate the acoustic silhouette when a fairing changes. Metres / m².
import * as craft from '../web/src/craft-shape.js';
import {length,sub} from '../web/src/frames.js';
function slice(x,n=12000){
 const width=2*craft.halfSpan(x);
 let sum=0;
 for(let i=0;i<n;i++){
   const z=(i+.5)/n,leading=craft.finLeading(z);
   const u=(leading-x)/(leading-craft.finTrailing(z)),p=craft.finAt(u,z);
   if(x>=craft.TAIL){
     const {top,bottom}=craft.surfaces(x,width*(z-.5));
     sum+=width*(top-bottom);
   }
   if(u>0&&u<1&&!(x>craft.TAIL&&p[1]<craft.topY(x,p[2])))
     sum+=2*craft.FIN.height*length(sub(craft.finAt(u,z,1),craft.finAt(u,z,-1)));
 }
 return sum/n+(x<craft.TAIL?2*Math.PI*craft.BELL.exit**2:0);
}
console.log(Array.from({length:35},(_,d)=>d?slice(craft.NOSE-d).toFixed(2):'0.00').join(', '));
