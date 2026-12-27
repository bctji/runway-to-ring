// A deterministic recorder-format fixture. No live core, headset or flight required.
export const marker='</script><img src="secret" onerror="window.injected=true"><script>window.injected=true</script>\u2028&\u2029';

export function fixture(count=1662) {
  const fields=['tick','time','owner','phase','frame','x','y','z','pitch','roll','heading','alt','height','speed','vs','g','fuel','drive','demand','thrust','rcs','guard','taken','saves','gear','brake','crash','clearance','arc','across','nozzle','sas','auto','form','device','available','fuelBefore','action','hopeless',
    ...['p','a','d'].flatMap(p=>['Pitch','Roll','Yaw','Lever','X','Y','Z'].map(k=>p+k))].reverse();
  const start=44000,rows=Array.from({length:count},(_,i)=>{
    const taken=(i>=70&&i<145)||(i>=302&&i<440)||i>=1500;
    const fuel=Math.max(0,220-i*.5),t=i/50;
    const value={tick:start+i,time:880+t,owner:taken?(i<300?3:4):0,phase:7,frame:0,x:130*t,y:180*Math.sin(t),
      z:420-t*2,pitch:-6,roll:10*Math.cos(t),heading:165,alt:450-t*2,height:450-t*2,speed:140+t,vs:-2.5*Math.cos(t),g:1.4,
      fuel,drive:fuel? .88:0,demand:i?.92:null,thrust:i?(fuel?500000:0):null,rcs:i?.5:null,guard:1,
      taken:+taken,saves:i>145?1:0,gear:+(i>150),brake:0,crash:+(i===count-1),clearance:null,arc:null,across:null,
      nozzle:5,sas:0,auto:0,form:0,device:1,available:i?(fuel?706000:0):null,fuelBefore:i?Math.max(0,220-(i-1)*.5):null,
      action:taken?2:0,hopeless:+(i===count-1),pPitch:-.71,pRoll:0,pYaw:0,pLever:1,pX:0,pY:0,pZ:0,
      aPitch:taken?null:-.71,aLever:taken?null:1,dPitch:.32,dLever:.97};
    return fields.map(k=>value[k]??null);
  });
  const ev=(i,type,detail)=>({tick:start+i,type,detail});
  const events=[ev(0,'Start','Training'),ev(70,'Takeover',marker),ev(145,'Handback','Flight guard → Pilot'),
    ev(302,'Takeover','City guard'),ev(440,'Handback','Pilot'),ev(440,'Dry tank','No main propellant'),
    ev(1500,'Takeover','City guard'),ev(count-1,'Impact','Recorded impact')].filter(x=>x.tick<start+count);
  return {version:1,hz:50,title:'Flight '+marker,cause:'Impact',created:'2026-12-27T18:59:32.000Z',
    owners:['Pilot','Crew','Demo','Flight guard','City guard','Airport guard','Cruise'],
    frames:['Earth','Orbit','Ring'],phases:['Flight','Ascent','Transfer','Intercept','Ring turn','Pad 2','Parked','Training','Cruise'],
    fields,events,rows,privateKey:'must stay in the game'};
}
