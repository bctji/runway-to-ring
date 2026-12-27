#pragma once
// Ephemeral moving volumes in rotating station coordinates. No route scripts,
// image inputs, prediction of future commands or writes to the flight core. MIT.
// This header is private to city_airspace.cpp and uses its point and sweep types.
static constexpr int movingKey=4000000, maxMoving=1024;
struct TrafficTrack {
  int id;
  double s,c,h,vs,vc,vh,r;
  V now,last;
  V at(double t)const{return point(s+t*vs,c+t*vc,h+t*vh);}
};
static TrafficTrack traffic[maxMoving];
static int tracked;
API void clearTraffic(){tracked=0;}
API int insertTraffic(int id,double s,double c,double h,double vs,double vc,double vh,double r,
                      double oldS,double oldC,double oldH){
  if(tracked>=maxMoving||id<0||r<=0)return 0;
  traffic[tracked++]={movingKey+id,s,c,h,vs,vc,vh,r,point(s,c,h),point(oldS,oldC,oldH)};
  return 1;
}
// Intersect two moving centres on the SAME normalized interval. A distance
// between the two line segments alone would also hit paths crossing at different times.
static double entryTime(V a,V b,double radius,bool sensing){
  const V v=b-a;const double d=a.dot(v),k=v.len2(),c=a.len2()-radius*radius;
  if(c<=0)return sensing&&d>=0?2.:0.;
  if(d>=0||k<=1.e-16)return 2.;
  const double disc=d*d-k*c;
  return disc<0?2.:c/(-d+root(disc));
}
static void movingContact(const Contact* samples,int n,V a,V b,bool same,double &best,int& id,int& part){
  for(int k=0;k<tracked;k++){
    const auto &tr=traffic[k];const V p=same?tr.last:tr.now;
    if(entryTime(a-p,b-tr.now,22.+tr.r,false)>1)continue;
    for(int j=0;j<n;j++){
      const auto& q=samples[j];
      const double t=entryTime(q.a-p,q.b-tr.now,q.r+tr.r,false);
      if(t<=1&&t<best){best=t;id=tr.id;part=j;}
    }
  }
}
static void movingThreat(V a,V b,double begin,double end,double& first,int& slot,double& top){
  if(!tracked||begin>first||begin>=4.)return;
  // A short, fresh relative-velocity extrapolation, evaluated again every tick.
  const double until=mind(4.,end);
  b=a+(b-a)*((until-begin)/(end-begin));
  for(int i=0;i<tracked;i++){
    const auto& t=traffic[i];
    const V p=a-t.at(begin),q=b-t.at(until);
    const double t0=entryTime(p,q,t.r+19.5,true);
    if(t0>1)continue;
    const double when=begin+(until-begin)*t0;
    if(when<first){first=when;slot=t.id;top=t.h+t.r;}
  }
}

// Select one short deck-hold request. Controls use the existing actuator path.
// Rollouts are bounded approximations. The v6 guard always retains authority.
// Stop, climb, two lateral alternatives, two longitudinal alternatives, descend.
// Evaluate the whole nearby set so a second moving object can veto an escape.
API int evasive(double s,double c,double h,double vs,double vc,double vh,double heading,double pitchDeg,double bankDeg){
  if(!tracked)return -1;
  static constexpr double moves[][3]={{0,0,0},{0,0,1},{0,1,0},{0,-1,0},{1,0,0},{-1,0,0},{0,0,-1}};
  // Deck hold tends to level the wings. Grow the vertical half-extent
  // with actual attitude. A 19.5 m sphere here forbids flying over a 2 m
  // fence at 20 m even though the swept aircraft can pass comfortably.
  const double tilt=mind(.25*TAU,(absd(pitchDeg)+absd(bankDeg))*TAU/360.);
  const double halfHeight=mind(19.5,8.+18.*sin(tilt));
  double best=-1.e12;int choice=-1;
  for(int j=0;j<7;j++){
    double u=s,v=c,z=h,xs=vs,xc=vc,xh=vh,score=1.e6;
    const double step=.20;
    V p=point(s,c,h);
    for(int i=0;i<20;++i){
      // Bound acceleration and allow one step for response. Do not assume
      // instant velocity changes, free thrust, or an immediate reversal.
      if(i){
        xs+=step*clip(.60*(moves[j][0]*8.-xs),-3.,3.);
        xc+=step*clip(.60*(moves[j][1]*8.-xc),-3.,3.);
        xh+=step*clip(moves[j][2]*8.-xh,-5.,5.);
      }
      u+=step*xs*R/maxd(4200.,R-z);v+=step*xc;z+=step*xh;
      if(z<4.5||z>290.||absd(v)>445.){score=-1.e7;break;}
      V q=point(u,v,z);
      scan(p,q,21,[&](Form& f){
        if(castBox(f,p,q,19.5,halfHeight)<=1&&!f.withdrawing(p,q))score=-1.e7;
      });
      if(score< -1.e5)break;
      for(int k=0;k<tracked;k++){
        const auto& t=traffic[k];
        const V a=p-t.at(step*i),b=q-t.at(step*(i+1)),d=b-a;
        const double f=clip(-a.dot(d)/maxd(d.len2(),1.e-12),0,1);
        const double gap=root((a+d*f).len2())-t.r;
        score=mind(score,gap);
        if(i==19&&b.dot(d)<0.){
          // A retreat along the intruder's own track can merely postpone
          // impact beyond the horizon. Penalize continued closure at the
          // terminal velocity for another two seconds, with no oracle.
          const double back=clip(-b.dot(d)/maxd(d.len2(),1.e-12),0.,2./step);
          score=mind(score,root((b+d*back).len2())-t.r);
        }
      }
      p=q;
    }
    if(score< -1.e5)continue;
    // Prefer stopping when that already leaves ample room.
    score=mind(score,22.)-(j==0?0.:.25);
    if(score>best+1.e-6){best=score;choice=j;}
  }
  if(choice>=0){
    const double u=moves[choice][0],v=moves[choice][1];
    out[0]=-.8*(u*cos(heading)+v*sin(heading));
    out[1]=.8*(v*cos(heading)-u*sin(heading));out[2]=0.;
    out[3]=.5+.5*moves[choice][2];out[4]=out[5]=out[6]=0.;
    out[7]=best;
  }
  return choice;
}
