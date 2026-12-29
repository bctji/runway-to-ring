// Short, original mono sources for the neighbourhood. Reused by the
// existing instrument and by the CPU checks. No files or device access. MIT.
const {sin,PI,exp,min,max,abs}=Math;
const TAU=2*PI;
export const shaft24=64;
const durations={
  prop:1,drive:1,room:2,air:2.5,spray:2,water:2.5,
  shoe:.175,grass:.208,stroke:.41,latch:.155,hinge:.292,
  touch:.216,bump:.323,button:.094,bell:.574,radio:.327
};
const smooth=x=>x<=0?0:x>=1?1:x*x*(3-2*x);
const taper=(t,d,a=.003,b=.025)=>smooth(t/a)*smooth((d-t)/b);

// Playback at unity yields 3,840 RPM. Two unequal blade passages, a soft
// shaft order and higher commutation tones give the little motor its own
// signature. Every partial completes a whole number of periods in the loop.
function prop(t) {
  const x=TAU*shaft24*t;
  const blade=2*x+.045*sin(x)+.027*sin(TAU*4*t);
  return .116*sin(x)+.43*sin(blade)+.21*sin(2*blade+.43)+
    .108*sin(3*blade-.22)+.076*sin(7*x+.1*sin(2*x))+.041*sin(14*x-.34);
}
function drive(t) {
  const a=TAU*91*t+.061*sin(TAU*3*t);
  return .27*sin(a)+.22*sin(2*a-.52)+.076*sin(4*a)+.043*sin(7*a+.66);
}

// A seeded pair of low passes gives several coloured noise bands and
// makes each short one-shot reproducible on a second device.
export function blockSamples24(kind,rate=16000) {
  if(!Object.hasOwn(durations,kind) || !Number.isFinite(rate) || rate<8000 || rate>96000)
    throw new RangeError('Invalid district sound or sample rate');
  const d=durations[kind],n=Math.round(rate*d),samples=new Float32Array(n);
  const lp=f=>1-exp(-TAU*f/rate);
  const b0=lp(122),b1=lp(518),b2=lp(1660),b3=lp(3570);
  let seed=2718281+kind.length*47+kind.charCodeAt(0),slow=0,mid=0,light=0,bright=0;
  for(let j=0;j<n;j++) {
    const t=d*j/n;
    seed=(Math.imul(1664525,seed)+1013904223)>>>0;
    const dry=seed/2147483648-1;
    slow+=(dry-slow)*b0;
    mid+=(dry-mid)*b1;
    light+=(dry-light)*b2;
    bright+=(dry-bright)*b3;
    const rumble=mid-slow,silk=light-mid,sand=bright-light;
    const T=t*TAU;
    let y=0;
    switch(kind) {
      case 'prop': y=prop(t); break;
      case 'drive': y=drive(t); break;
      case 'air':
        y=taper(t,d,.041,.048)*(.78*slow+.74*rumble+.13*silk);
        break;
      case 'room':
        y=.111*sin(T*93)+.061*sin(T*186-.18)+taper(t,d,.036,.062)*(.71*rumble+.18*silk);
        break;
      case 'spray':
        y=taper(t,d,.012,.02)*(.8*silk+.84*sand+.106*dry)*(.91+.09*sin(T*14));
        break;
      case 'water': {
        const shimmer=.78+.19*sin(2*T+.8*sin(1.2*T))+.055*sin(12*T);
        y=taper(t,d,.026,.043)*shimmer*(rumble+.39*silk+.104*sand);
        break;
      }
      case 'shoe':
      case 'grass': {
        const toe=max(0,t-.071);
        const knock=.32*sin(T*(121-110*t))+.18*sin(T*248);
        const scuff=silk+.62*sand+.19*dry;
        y=(exp(-31*t)+.43*smooth(toe/.009)*exp(-39*toe))*
          (kind==='grass'?.64*scuff+.32*knock:knock+.65*rumble+.22*scuff);
        break;
      }
      case 'stroke':
        y=exp(-7*t)*(.94*rumble+.73*silk+.36*sand)+
          .11*sin(T*(242+1130*t))*exp(-19*t)+.15*sin(T*(195-220*t))*exp(-9*t);
        break;
      case 'latch': {
        const u=max(0,t-.058);
        y=exp(-53*t)*(.58*light+.24*sin(T*512))+
          smooth(u/.002)*exp(-39*u)*(.64*mid+.44*sin(TAU*214*u));
        break;
      }
      case 'hinge':
        y=taper(t,d,.026,.055)*(.21*sin(T*(342-144*t)+.39*sin(T*31))+
          .18*sin(T*191)+.26*silk+.25*rumble);
        break;
      case 'touch':
        y=exp(-24*t)*(.29*sin(T*(253-170*t))+.48*silk+rumble)+.21*light*exp(-12*t);
        break;
      case 'bump':
        y=exp(-16*t)*(.48*sin(T*(144-193*t))+.16*sin(T*245)+.75*light+.27*dry);
        break;
      case 'button':
        y=exp(-69*t)*(.37*sin(T*413)+.43*light+.35*dry);
        break;
      case 'bell':
        y=exp(-6*t)*(.54*sin(T*660)+.152*sin(T*1311))+
          smooth((t-.12)/.009)*exp(-7*max(0,t-.12))*.37*sin(T*880);
        break;
      case 'radio':
        y=.51*(exp(-27*t)+smooth((t-.145)/.004)*exp(-28*max(0,t-.145)))*sin(T*1020);
        break;
    }
    if(d<1) y*=taper(t,d);
    samples[j]=abs(y)>.95?Math.sign(y)*.95:y;
  }
  return samples;
}
