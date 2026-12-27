#pragma once
#include "deck_internal.h"
// Optional held-stick aerobatic exercise. The aircraft always advances with
// the normal force, torque, fuel, collision and emergency controller code.
namespace oc { namespace lap {
struct Gain { double ref[6], feed[2], K[2][6]; };
#include "loop_gains.inc"
static_assert(sizeof(gains)/sizeof(gains[0])==lapTicks/segmentTicks,"cycle size");
inline void release(State& s) {s.circuit=s.circuitActive=0;s.loopTrim=0;}
inline bool demand(State& s, const Local& l, double* power, V3* rates) {
    if(!s.circuit)return false;
    if(!l.inRing || l.wheels || s.deck.onDeck || s.crashed || s.guard.flying || s.bankController ||
       s.autoMode!=OC_AUTO_OFF || s.sas==OC_SAS_DECK || s.hover.on || s.tv.on || s.tv.flying ||
       s.tv.free!=OC_HANDS_FREE || hands.pitch<(s.circuitActive?.86:.95) || hands.throttle<.95 ||
       std::fabs(hands.roll)>.15 || std::fabs(hands.yaw)>.15 || hands.gearDown || s.prop<410){
        release(s);return false;
    }
    const auto f=deck::frameAt(timeOf(s));const auto o=deck::overOf(s.r,s.v,f);
    const V3 nose=deck::toRing(f,rot(s.q,{1,0,0}));
    const double turn=RING_SPIN+o.us/o.rho;
    // Linear feedback about the repeatable energy cycle, in the rotating
    // valley frame. The sign of pitch is continuous across both verticals.
    const double x[]={o.h,-o.us,o.hd,std::atan2(-dot(o.out,nose),-dot(o.spin,nose)),s.w.y+turn,s.thr};
    const int i=(int)s.loopTrim, index=i/segmentTicks;
    const double t=(i%segmentTicks)/(double)segmentTicks;
    const Gain& a=gains[index];const Gain& b=gains[(index+1)%(lapTicks/segmentTicks)];
    double y[2]={};
    for(int k=0;k<2;++k){
        y[k]=a.feed[k]+t*(b.feed[k]-a.feed[k]);
        for(int n=0;n<6;++n){
            double d=b.ref[n]-a.ref[n];
            const double err=x[n]-a.ref[n]-t*(n==3?wrap(d):d);
            if((n==0 && std::fabs(err)>28) || ((n==1 || n==2) && std::fabs(err)>18) ||
               (n==3 && std::fabs(wrap(err))>.64)) {release(s);return false;}
            y[k]-=(n==3?wrap(err):err)*(a.K[k][n]+t*(b.K[k][n]-a.K[k][n]));
        }
    }
    // Bank the thrust plane slightly against an accumulated crosswind.
    const double lean=clampd((-.016*o.c-.26*o.cd)/9.81,-.10,.10);
    const V3 right=irot(s.q,unit(f.y*-1.-deck::fromRing(f,o.out)*lean));
    *rates=V3{right.z*1.25,clampd(y[0],-1.35,1.35),-right.x*1.25}+irot(s.q,f.y*turn);
    *power=clampd(y[1],0.,hands.throttle);
    s.loopTrim=(i+1)%lapTicks;s.circuitActive=1;return true;
}
} }
