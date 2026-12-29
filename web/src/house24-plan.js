// Brookhaven · local plan in metres, front facing +Z. The pivot is the
// centre of the entrance bay at grade, as in the Court 01 study. MIT.
const {PI}=Math;
export const down24=.325,up24=3.385;
export const stair24=Object.freeze({x:1.05,left:.292,right:1.815,start:-3.86,end:-8.705,count:17,rise:.18,run:.285,lip:.0275});
export const dimensions24=Object.freeze({
  grade:0,floor:down24,upper:up24,eye:1.61,radius:.255,
  entrance:Object.freeze({x:-.54,y:down24,z:0}),
  garage:Object.freeze({x:5.14,y:.04,z:2.20}),
  patio:Object.freeze({x:-.97,y:down24,z:-10.30}),
  stairs:stair24,
});
export const portals24=Object.freeze({
  front:{x:-.54,z:-.062,y:down24,w:1.12,h:2.215,axis:'z',hinge:true},
  utility:{x:2.106,z:-2.42,y:down24,w:1.12,h:2.155,axis:'x',hinge:true},
  garage:{x:5.14,z:2.083,y:.04,w:5.55,h:2.68,axis:'z'},
  back:{x:-.97,z:-10.218,y:down24,w:1.19,h:2.25,axis:'z',slider:true},
  balcony:{x:-.97,z:-10.218,y:up24,w:1.19,h:2.25,axis:'z',slider:true},
});
export const doorIds24=Object.freeze(Object.keys(portals24));

const spot=(x,y,z,yaw,pitch=0)=>Object.freeze({x,y,z,yaw,pitch});
const d=down24,u=up24;
export const stations24=Object.freeze({
  approach:spot(-.54,0,3.58,0),porch:spot(-.54,d,1.34,0,-.08),
  foyer:spot(-.54,d,-1.72,0),lounge:spot(-4.34,d,-2.09,-PI/2,-.18),
  sofa:spot(-5.95,d,-2.58,PI,-.14),kitchen:spot(-3.28,d,-7.28,-.64,-.19),
  stairs:spot(1.05,d,-3.18,0,.42),landing:spot(1.05,u,-9.39,-PI/2,-.04),
  study:spot(-4.48,u,-2.32,-2.48,-.23),pc:spot(-6,u,-.705,PI,-.54),
  window:spot(-4.898,u,.423,PI,.12),bedroom:spot(-4.34,u,-7.56,-2.39,-.32),
  balcony:spot(-.97,u,-12.36,0,.17),patio:spot(-.97,d,-12.42,0,.03),
  garage:spot(5.14,.04,-.99,0,-.09),bench:spot(4.79,.04,-4.45,0,-.42),
  driveway:spot(5.14,0,3.61,0,.07),yard:spot(-.97,0,-15.22,PI,.15),
});

// One source for the facade cuts, frames, clear passages and collision.
// axis is the face normal. The wall runs from a to b on the other axis.
// at is the outer face. n is the outward sign, t the thickness.
const stock=[];
const panel=(name,floor,axis,n,at,a,b,holes=[],style='brick',t=.20)=>{
  const lo=floor===1?3.26:floor===2?.04:0;
  const hi=floor===1?6.36:floor===2?3.48:3.26;
  stock.push({name,floor,axis,n,at,a,b,lo,hi,holes,style,t});
};
const hole=(kind,x,w,lo,hi,shutters=false)=>({kind,x,w,lo,hi,shutters});
const win=(x,y,w,h,shutters=false)=>hole('window',x,w,y-h/2,y+h/2,shutters);
const pass=(x,w,y)=>hole('pass',x,w,y,y+2.378);
function door(id){
  const p=portals24[id],x=p.axis==='x'?p.z:p.x;
  return hole(id,x,p.w,p.y,p.y+p.h);
}
for(const k of [0,1]){
  const y=k?4.812:1.79,b=k?u:d;
  panel('Projecting bay',k,'z',1,1.24,-8.50,-3.51,[win(-6,y,2.62,1.87,true)]);
  panel('Bay cheek',k,'x',1,-3.51,0,1.24);
  panel('Entrance',k,'z',1,0,-3.71,1.995,k?
    [win(-2.04,y,1.435,1.76,true),win(.899,y,1.399,1.76,true)]:
    [win(-2.46,1.73,1.027,1.52),win(1.22,1.73,.962,1.52),door('front'),
      hole('light',-1.263,.204,.562,2.405),hole('light',.183,.204,.562,2.405),
      hole('light',-.54,1.678,2.628,2.868)]);
  panel('Garden',k,'z',-1,-10.30,-8.5,2.18,[
    win(-6.77,k?y:2.023,1.248,k?1.572:1.291),win(-3.96,k?y:2.023,1.242,k?1.572:1.291),
    door(k?'balcony':'back'),hole('fixed',.22,1.19,b,b+2.25)]);
  panel('West',k,'x',-1,-8.5,-10.10,1.04,[
    win(-8.72,k?y:2.022,1.261,k?1.499:1.302),...(k?[win(-5.71,y,1.261,1.499)]:[]),
    win(-2.19,y,1.261,1.499)]);
  panel('East',k,'x',1,2.18,-10.1,0,k?
    [win(-8.776,y,1.26,1.499),win(-5.59,y,1.26,1.499),win(-1.57,y,1.26,1.499)]:
    [door('utility')],k?'brick':'east');
  panel('Lounge opening',k,'x',1,-3.51,-4.59,-.19,
    [pass(-2.056,k?1.66:2.46,b)],'inside',.144);
  panel('Cross wall',k,'z',1,-4.554,-8.3,-3.51,[],'inside',.144);
}
panel('Bedroom opening',1,'x',1,-3.51,-10.10,-4.556,[pass(-6.991,1.512,u)],'inside',.144);
panel('Garage opening',2,'z',1,2.148,1.80,8.48,[door('garage')]);
panel('Garage side',2,'x',1,8.48,-6.2,1.948,[win(-3.05,1.982,1.922,1.022)]);
panel('Garage rear',2,'z',-1,-6.40,2.18,8.48,[win(6.93,2.05,1.316,1.12)]);
panel('Garage return',2,'x',-1,1.80,0,1.948);
export const walls24=Object.freeze(stock);

// Conservative footprints, independent of render tier. Values are
// [name, x, z, full width, full depth]. These also drive floor occlusion.
export const furniture24=Object.freeze([
  [
    ['sofa',-5.946,-3.502,2.721,1.001],
    ['coffee',-5.946,-1.464,1.551,.776],
    ['chair',-7.612,-.478,1.023,1.048],
    ['television',-7.927,-2.351,.779,1.767],
    ['lamp',-4.233,-3.867,.589,.573],
    ['fig',-4.219,.585,.51,.51],
    ['cold',-7.83,-5.419,.922,1.067],
    ['cook',-7.961,-7.929,.703,3.896],
    ['sink',-5.363,-9.746,4.769,.709],
    ['breakfast',-5.343,-7.015,2.242,2.323],
    ['bench',1.609,-1.037,.573,1.051],
    ['hall',-.031,-5.876,.425,1.734],
    ['barbecue',-5.41,-10.882,1.223,.806],
    ['porch bench',-4.278,-12.69,1.985,.751],
    ['worktop',5.339,-5.736,4.888,.908],
    ['stool',3.193,-4.708,.483,.47],
    ['tools',7.894,-2.161,.754,3.16],
    ['bins',2.619,-4.648,.754,1.381],
    ['bike parts',2.719,.219,.518,1.233],
    ['planter',-2.942,.585,.557,.557],
  ],[
    ['computer',-6.44,.506,2.399,.936],
    ['roller',-7.051,-.53,.746,.765],
    ['shelf',-8.057,-1.21,.466,2.656],
    ['drawers',-6.77,-4.251,2.858,.581],
    ['day chair',-4.637,-3.684,.954,.953],
    ['bed',-6.026,-5.963,2.115,2.453],
    ['clock',-7.512,-5.154,.753,.72],
    ['nightstand',-4.538,-5.154,.753,.72],
    ['dresser',-7.943,-8.208,.652,2.221],
    ['chest',-5.918,-9.611,1.681,.705],
    ['loft',.971,-1.445,1.101,1.079],
    ['books',-2.346,-.446,1.815,.452],
    ['crate',-2.199,-5.747,.712,1.789],
    ['telescope',-4.889,-12.131,1.098,1.166],
    ['deck chair',-3.121,-11.846,1.051,1.136],
  ],
]);

export const posts24=Object.freeze([
  ...[-3.18,-1.66,.58,1.90].map(x=>[x,1.746,.458]),
  ...[-5.934,-2.89,1.023].map(x=>[x,-13.166,.228]),
]);
