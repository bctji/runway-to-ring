// The walk and the rescue cell share the rotating floor. Called from
// walk.cpp only. A failed path test must never move the current walker. MIT.
constexpr double Blocked14=-1.e6;
bool path14(double th0,double c0,double base,double ds,double dc,double& top) {
    const double length=std::hypot(ds,dc);
    if(!std::isfinite(length)||length<.05||length>4.000001)return false;
    // At most eight cm between checks, using a full-height body and
    // slightly padded radius to close the gaps around posts and corners.
    const int count=static_cast<int>(std::ceil(length/.08));
    top=base;
    // The deck always has a floor height, but only a loaded tile can
    // confirm that its fences, ramps and equipment have been checked.
    double x,y;
    if(!land::tileAt(th0,c0,&x,&y))return false;
    for(int i=1;i<=count;i++){
        const double f=double(i)/count;
        const double th=wrapPi(th0+ds*f/RF),c=c0+dc*f;
        if(!land::tileAt(th,c,&x,&y))return false;
        const auto g0=land::groundAt(th,c);
        if(!g0.known)return false;
        land::Body b{th,c,0,0,top,top,RAD+.004,TALL,OC_WALK_STEP_M,0,0,0,false,false};
        if(!meetAll(b,wadeOut())||std::abs(b.th-th)*RF>1.e-6||std::abs(b.c-c)>1.e-6||
           b.lid<b.top+TALL+.005||std::abs(b.top-top)>OC_WALK_STEP_M+1.e-8||
           (g0.wet>0 && !b.bridged && b.top<OC_WALK_WATER_M))return false;
        top=b.top;
    }
    return true;
}

void place14(double th,double c,double top,double heading) {
    stand(OC_WALK_ON_FLOOR,nearestSpoke(th),th,c,wrapPi(heading));
    w.groundH=top;w.settled=1;
    w.p=outward(th)*(RF-top-CM)+along(c);
    w.jumpNow=w.useNow=w.run=0;
    w.fwd=w.right=0;
    walkWriteOut();
}
