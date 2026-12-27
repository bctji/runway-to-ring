// Stations use metres around the turning floor, positive spinward from spoke zero.
// Each approach faces decreasing s. Along-track positions wrap through zero.
import { RING } from './core.js';
export const CIRCUIT=2*Math.PI*RING.floor;
export const DISTRICTS=[
 {id:'gateway',name:'Gateway',s:2543,about:'Pad 2, glass lift and the arrivals lookout',color:'#ffbf69'},
 {id:'exchange',name:'Exchange',s:5460,about:'Corporate towers, skybridges and light wells',color:'#69d9ef'},
 {id:'riviera',name:'Riviera',s:7830,about:'Lake hotels, terraced pools and islands',color:'#74e7c7'},
 {id:'spectacle',name:'Spectacle',s:9870,about:'The luminous sphere and observation wheel',color:'#ff87b0'},
 {id:'arcades',name:'Arcades',s:14400,about:'Stacked shopping streets and roof gardens',color:'#fb9365'},
 {id:'academy',name:'Academy',s:19225,about:'Sculptural galleries and the observatory',color:'#b99cf3'},
 {id:'conservatory',name:'Conservatory',s:21850,about:'Glasshouses and the forest reserve',color:'#a7d888'},
 {id:'homestead',name:'Homestead',s:29100,about:'Waterfront neighborhoods and quiet courtyards',color:'#efcd96'}
];
export const delta=(s,t)=>s-t-CIRCUIT*Math.round((s-t)/CIRCUIT);
export function districtAt(s){
 let best=DISTRICTS[0], d=Infinity;
 for(const b of DISTRICTS){const x=Math.abs(delta(s,b.s));if(x<d){d=x;best=b;}}
 return best;
}
export const sectorAt=deck=>RING.floor*RING.deck.angle*Math.PI/180+deck.sectorS;
