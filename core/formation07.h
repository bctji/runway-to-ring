#pragma once
#include "deck_internal.h"
// Manual velocity command, independent of any director. There is no path,
// arrival time, target pad or reference position in this control law.
namespace oc { namespace formation {
inline double fade(double x){x=clampd(x,0,1);return x*x*x*(10.+x*(-15.+6.*x));}
inline Q slew(Q q,Q r,double x){
    double d=q.w*r.w+q.x*r.x+q.y*r.y+q.z*r.z,u=1-x,v=x;
    if(std::fabs(d)<.999999){
      const double b=std::acos(std::fabs(d)),n=1./std::sin(b);
      u=n*std::sin((1-x)*b);v=n*std::sin(x*b);
    }
    if(d<0)v=-v;
    return qunit(Q{u*q.w+v*r.w,u*q.x+v*r.x,u*q.y+v*r.y,u*q.z+v*r.z});
}
inline V3 outAt(double a){
    return ring.ref0*std::sin(a)+cross(ring.ref0,ring.axis)*std::cos(a);
}
inline void clear(State& s){s.formation=0;s.formAt=0;s.formAcceleration={};s.yawOffset=0;s.formBearing=0;}
inline bool usable(const State& s){
   return s.autoMode==OC_AUTO_OFF && !s.crashed && !s.dock.held && !s.deck.onDeck && !s.onGround
      && !s.tv.on && !s.tv.flying && !s.hover.on && !s.bankController && s.sas==OC_SAS_HOLD &&
         ringOpen(s) && ring.valid && !s.guard.flying && s.prop>0 && norm(s.r-ringPos(timeOf(s)))<200000.;
}
inline int engage(State& s,int mode,double a){
   if(mode==0){clear(s);s.holdValid=s.atmoLaw=0;return 0;}
   if(!usable(s)||!std::isfinite(a)||mode<1||mode>2)return -1;
   if(mode==1){
      s.formAt=s.n;s.formStart=s.q;s.yawOffset=0;s.formAcceleration={};
      s.formBearing=std::remainder(a,2*PI);
   }else{
      const auto f=deck::frameAt(timeOf(s));const auto o=deck::overOf(s.r,s.v,f);
      if(o.rho<1200.||o.rho>5200.||s.formation!=1)return -1;
   }
   s.formation=mode;s.atmoLaw=s.holdValid=0;
   return mode;
}
inline bool fly(State& s,const Local& l,double* throttle){
   if(!s.formation)return false;
   if(!usable(s)){clear(s);return false;}
   const double t=timeOf(s),age=(s.n-s.formAt)*OC_DT;
   const auto f=deck::frameAt(t);
   const auto o=deck::overOf(s.r,s.v,f);
   const bool curve=s.formation==2;
   if(curve && o.rho<500.){clear(s);return false;}
   const V3 out=curve?deck::fromRing(f,o.out):outAt(s.formBearing);
   const V3 spin=cross(ring.axis,out),up=out*-1.,v=s.v-f.vc;
   const double h=dot(v,up),u=dot(v,spin),w=dot(v,ring.axis);
   const double omega=curve?o.psid:0.;
   const double power=hands.throttle*2-1;
   // Three manual rate demands, using the pilot's stick, side jets and
   // throttle. Compensate for the rotation of the speed axes themselves.
   const double su=150.*hands.pitch-hands.tx,sw=-64.*hands.roll-hands.ty;
   const double sh=power*(12.+38.*power*power)-hands.tz;
   const double tau=2.25;
   const double limit=curve ? .82 : .36;
   const double du=clampd((su-u)/tau,-limit,limit);
   const double dw=clampd((sw-w)/tau,-.48,.48);
   const double dh=clampd((sh-h)/tau,-limit,limit);
   const V3 demand=spin*(du-h*omega)+up*(dh+u*omega)+ring.axis*dw;
   s.formAcceleration=s.formAcceleration+(demand-s.formAcceleration)*(OC_DT/.36);
   const V3 tide=deck::pull(s.r)-deck::pull(f.c);
   auto a=deck::lessAir(s,s.formAcceleration-tide,ring.axis*omega);
   const double angle=fade(std::abs(u)/95.)*15.*D2R;
   s.yawOffset=clampd(s.yawOffset+hands.yaw*OC_DT*.15,-.35,.35);
   const V3 forward=spin*(-std::cos(s.yawOffset))-ring.axis*std::sin(s.yawOffset);
   const V3 nose=forward*std::cos(angle)+up*std::sin(angle);
   const V3 down=out*std::cos(angle)+forward*std::sin(angle);
   const Q level=fromAxes(nose,cross(down,nose),down);
   const Q desired=slew(s.formStart,level,fade(age/85.));
   if(!curve || u<25. || dot(a.drive,up)<.28) a.drive={};
   deck::push(s,a,NOZZLE_MAX*fade(age/60.),throttle);
   rateLoop(s,l,ratesToward(s,desired,1.65,.082)+irot(s.q,ring.axis*omega));
   s.steer=s.brake=0;s.holdValid=s.atmoLaw=0;
   return true;
}
}}
