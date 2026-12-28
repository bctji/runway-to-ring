// Brief mechanical feedback on the game's existing sound bus. Reuse one
// filtered noise loop for aerodynamic load in the headset. No camera shake.
import {pulse13} from './xr-touch13.js';
export class SeatFeel13{
  constructor(){this.last=-Infinity;this.bed=null;this.broken=false;}
  init(sound){
    const ac=sound?.context, target=sound?.engine?.limiter;
    if(!ac||!target||!sound?.on||this.broken)return;
    try{
      const src=ac.createBufferSource(),filter=ac.createBiquadFilter(),g=ac.createGain();
      const b=ac.createBuffer(1,Math.round(ac.sampleRate*1.61),ac.sampleRate);
      const data=b.getChannelData(0);let seed=17209,v=0;
      for(let i=0;i<data.length;i++){
        seed=Math.imul(seed,1664525)+1013904223|0;
        v=.86*v+.14*seed/2147483648;
        const t=i/ac.sampleRate;
        data[i]=v*(.72+.2*Math.sin(55*t)+.08*Math.sin(146*t))*Math.min(1,i/250,(data.length-1-i)/250);
      }
      src.buffer=b;src.loop=true;
      filter.type='bandpass';filter.frequency.value=170;filter.Q.value=.9;g.gain.value=0;
      src.connect(filter);filter.connect(g);g.connect(target);src.start();
      this.bed={ac,src,filter,g};
    }catch{this.broken=true;}
  }
  update(ctx,xr,now,active){
    const cell=xr.escape?.current;
    const intensity=!active?0:cell ? (cell.terminal?0:Math.min(.65,Math.sqrt(Math.max(0,cell.q)/20000))) :
      Math.min(1,Math.max(0,ctx.fx?.load13?.strength||0));
    if(active&&intensity>.28&&!cell&&now-this.last>270){
      for(const side of ['left','right'])if(xr[side]?.squeeze)pulse13(xr[side],Math.min(.24,.19*intensity),36);
      this.last=now;
    }
    const value=active&&ctx.sound?.on?intensity:0;
    if(!this.bed&&value>.02)this.init(ctx.sound);
    if(!this.bed)return;
    const {ac,filter,g}=this.bed;
    if(ac.state==='closed'){this.dispose();return;}
    g.gain.setTargetAtTime(value*.58,ac.currentTime,.075);
    filter.frequency.setTargetAtTime(92+value*122,ac.currentTime,.11);
  }
  dispose(){
    const b=this.bed;if(!b)return;
    try{b.src.stop();b.src.disconnect();b.filter.disconnect();b.g.disconnect();}catch{}
    this.bed=null;
  }
}
