// Included in walk.cpp only. The pack adds equipment and attitude, no new
// translational body, no second clock. All vectors except local offsets and
// rotation axes below are in the native rotating Ring frame, SI. MIT.
namespace eva16 {
constexpr double Dry = 142., MaxN = 3200., Exhaust = 19613., Battery = 1.2e6;
constexpr double LineMax = 35., Lever = .46, Stop = .5;
constexpr int Stable = 18, Obstacle = 12, Unloaded = 13, Water = 14;
struct Pack {
    bool used{}, active{}, failed{}, guard{}, broken{}, snag{}, limited{};
    int stable{}, hit{};
    double hitFraction{1}, impact{};
    Q q{1,0,0,0};                 // body forward, right, down -> Ring
    V3 rate{};                     // rad/s relative to Ring, in Ring coordinates
    double fuel{18}, gas{1200}, scrub{1500}, joules{Battery}, heat{.10};
    V3 anchor{}, jets{};
    double line{}, tension{}, motor{}, spoolHeat{};
};
Pack pack;
double intent[EVA_INPUT_COUNT]{}, output[EVA_OUT_COUNT]{};
struct Beginning {
    Pack suit;
    V3 p,v;
    int ground;
    double height, t;
    double command[EVA_INPUT_COUNT];
    long long tick;
    bool valid;
} start;

void reset() {
    pack=Pack{};
    start.valid=false;
    std::memset(intent,0,sizeof intent);
}
V3 up() { return rot(pack.q,{0,0,-1}); }
V3 forward() { return rot(pack.q,{1,0,0}); }
V3 right() { return rot(pack.q,{0,1,0}); }
V3 eye() { return w.p + up()*(OC_WALK_EYE_M-CM); }
V3 armOffset() { return rot(pack.q,{.055,0,-.07}); }
V3 harness() { return w.p + armOffset(); }
double height(V3 p) { return RF-radiusOf(p); }
double mass() { return Dry+pack.fuel; }
double air() { return std::fmin(pack.gas,pack.scrub); }
double budget() {
    return (pack.failed || pack.fuel<=0 || pack.joules<=0) ? 0 :
        MaxN*clampd((1-pack.heat)/.18,0,1);
}
V3 cap(V3 v,double n) {
    const double d=norm(v);
    return d>n && d>0 ? v*(n/d) : v;
}
V3 project(V3 v,V3 normal) { return v-normal*dot(v,normal); }
struct Gas { double rho,pressure; };
Gas airAt(V3 p) {
    double a[OC_AIR_FIELDS];
    oc_ring_air(height(p),p.y,a);
    return {a[OC_AIR_RHO],a[OC_AIR_PRESSURE]};
}
struct Flow { V3 wind,drag; };
Flow flowAt(V3 p,V3 v,double t) {
    const Gas a=airAt(p);
    if (a.rho<=0) return {};
    const double th=angleOf(p);
    // Same gust field and aircraft epoch as oc_ring_wind_at. Its public
    // coordinate is measured from the deck centre; here th is absolute.
    const V3 wind=ringWindAt(g.ringAir,th,p.y,height(p),t);
    const V3 breeze=spinward(th)*wind.x+along(wind.y)-outward(th)*wind.z;
    const V3 u=v-breeze;
    const double speed=norm(u);
    const double ca=speed>0 ? dot(u,up())/speed : 0;
    const double cdA=.21+.38*(1-ca*ca);   // helmet first vs broadside
    return {breeze,u*(-.5*a.rho*cdA*speed/mass())};
}

// Use the actual height field and solid tops without the walker's automatic
// quay, wall, mast-recovery or stepping rules. A projectile above the canal
// must not be pushed ashore. At height the band has no invisible ceiling.
struct Floor {
    bool known{},wet{},struck{};
    double top{-1e9},lid{1e9};
};
Floor floorAt(V3 p,double prevFeet,double radius=RAD,double tall=TALL) {
    const double h=height(p), th=angleOf(p);
    if (h>OC_AIR_TOP_M+3 || std::fabs(p.y)>OC_RING_WIDTH_M*.5 || h < -20) return {};
    const auto ground=land::groundAt(th,p.y);
    land::Body b{th,p.y,0,0,h-CM,prevFeet,radius,tall,0,0,-1e9,1e9,false,false};
    if (ground.known) b.top=ground.wet>0 ? OC_WALK_WATER_M : ground.dry;
    for (int i=0;i<nDeck;++i) if ((int)deckBoxes[i].zone==OC_WALK_ON_FLOOR) land::meet(b,deckSolids[i]);
    if (h<12) for (int i=0;i<nCraft;++i) land::meet(b,craftSolids[i]);
    if (w.rescue14 && h<w.seatH14+4)
        land::meet(b,land::solid(OC_SOLID_POST,w.seatS14,w.seatC14,0,.76,.76,w.seatH14,w.seatH14+1.94));
    land::meetTold(b);
    return {ground.known,ground.wet>0 && b.top<=OC_WALK_WATER_M,b.struck,b.top,b.lid};
}
bool dryStand() {
    return w.started && inOpen() && w.ground && !w.jumping && !w.climb && !w.aboard &&
        land::groundAt(angleOf(w.p),w.p.y).known && waterOver(angleOf(w.p),w.p.y,w.groundH)<=0;
}
bool canArm() {
    if (pack.active || pack.failed || !dryStand() || pack.joules<=0 || air()<=0 ||
        norm(w.v)>.05 || w.rescue14) return false;
    const auto surface=floorAt(w.p,height(w.p)-CM);
    return !surface.struck && !surface.wet && surface.lid>height(w.p)-CM+TALL+.02 &&
        std::fabs(surface.top+CM-height(w.p))<.06;
}
bool canStow() {
    return pack.active && !pack.failed && dryStand() && pack.stable>=Stable &&
        pack.line==0 && norm(pack.jets)<.01 && norm(w.v)<.05 && norm(pack.rate)<.08 &&
        dot(up(),outward(angleOf(w.p)))< -std::cos(12*D2R) && airAt(eye()).pressure>=OC_WALK_BREATH_PA;
}
void clearHands() {
    w.fwd=w.right=0;
    w.jumpNow=w.jumpIn=w.useNow=w.useIn=w.run=0;
    std::memset(intent,0,sizeof intent);
    start.valid=false;
}
bool arm(double heading,int law) {
    if (!std::isfinite(heading) || law<0 || law>2 || !canArm()) return false;
    clearHands();
    const double th=angleOf(w.p);
    const V3 f=spinward(th)*std::cos(heading)+along(std::sin(heading)),down=outward(th);
    pack.q=fromAxes(f,cross(down,f),down);
    pack.active=pack.used=true;
    pack.stable=Stable;
    pack.guard=pack.limited=false;
    pack.hit=0;
    pack.hitFraction=1;
    pack.impact=0;
    pack.rate=pack.jets={};
    w.heading=wrapPi(heading);
    w.pitch=0;
    w.v={};
    intent[EVA_LAW]=law;
    intent[EVA_PROTECT]=1;
    return true;
}
bool stow() {
    if (!canStow()) return false;
    clearHands();
    pack.active=false;
    pack.rate={};
    w.pitch=0;
    w.settled=1;
    return true;
}

// Tension is unilateral. The harness carries the load at its rotated offset.
// Positive motor speed takes line in. At a given load solve for the fastest
// feasible drum rate, including damping due to the drum's own motion.
struct Cable { V3 pull,torque; };
void cutLine() {
    pack.line=pack.tension=pack.motor=0;
    pack.anchor={};
    pack.snag=false;
}
Cable cable(double dt,const double* cmd) {
    pack.tension=pack.motor=0;
    if (pack.line<=0) return {};
    pack.snag=cmd[EVA_SNAG]!=0;
    const V3 gap=pack.anchor-harness(), dir=unit(gap),lever=armOffset();
    const double distance=norm(gap);
    const double out=-dot(dir,w.v+cross(pack.rate,lever));
    const double request=cmd[EVA_REEL];
    const double watts=std::fmin(4000.,std::fmax(0.,pack.joules/dt-180.));
    const double lo=std::fmax(-6.,(pack.line-LineMax)/dt);
    const double hi=std::fmin(6.,(pack.line-.38)/dt);
    double reel=clampd(request*6.,lo,hi);
    auto load=[&](double r) {
        const double close=out+r,extension=distance-pack.line;
        if (extension<0 && extension+close*dt<=0) return 0.;
        const double loaded=extension>=0 ? 1 : clampd(1+extension/(close*dt),0,1);
        const double stretch=std::fmax(0.,extension+close*dt*(1-.5*loaded));
        return loaded*std::fmax(0.,6800*stretch+1150*close);
    };
    if (reel>0) {
        if (pack.snag || watts<=0 || pack.spoolHeat>=1) reel=0;
        else {
            double a=0,b=reel;
            for (int i=0;i<16;++i) {
                const double r=(a+b)*.5,pull=load(r);
                if (pull<=1800 && pull*r<=.75*watts) a=r;
                else b=r;
            }
            reel=a;
            pack.motor=std::fmin(watts,std::fmax(60.,load(reel)*reel/.75));
        }
    }
    if (load(reel)>3400 && reel>=0) reel=lo;  // overload clutch
    const double force=load(reel);
    pack.line=clampd(pack.line-reel*dt,.38,LineMax);
    pack.spoolHeat=clampd(pack.spoolHeat+dt*(.25*pack.motor+std::fmax(0.,-reel*force)-120)/45000.,0,1);
    if (force>4800) {
        pack.broken=true;
        cutLine();
        return {};
    }
    pack.tension=force;
    const V3 pull=dir*force;
    return {pull,cross(lever,pull)};
}

V3 triple(const double* a) { return {a[0],a[1],a[2]}; }
V3 turnTo(V3 normal) {
    const V3 axis=cross(up(),normal);
    const double len=norm(axis),cosine=clampd(dot(up(),normal),-1,1);
    if (len<1e-9) return cosine<0 ? right()*1.5 : V3{};
    return axis*(std::fmin(1.5,4*std::atan2(len,cosine))/len);
}

// Tilt the thrust cone before limiting its magnitude. The opposed verniers
// can work outside it, but never give the pods' full acceleration backwards.
// The force and the couple then draw from one finite impulse budget.
V3 limitJet(V3 request,double maxN) {
    const V3 lift=up();
    double a=dot(request,lift);
    V3 lateral=project(request,lift);
    a=clampd(a,-.4*maxN,maxN);
    lateral=cap(lateral,std::fmax(.4*maxN,1.17*a));
    return cap(lateral+lift*a,maxN);
}
struct Drive { V3 force,torque; double flow, power; };
Drive allocate(double dt,V3 drag,const Cable& line,const Floor& floor,const double* cmd) {
    const int law=(int)cmd[EVA_LAW];
    const V3 u=up(),f=forward(),r=right(),normal=outward(angleOf(w.p))*(-1.);
    const double h=height(w.p), room=h-CM-(floor.known ? floor.top : 0.);
    const bool near=room<80 && h>=-5 && std::fabs(w.p.y)<OC_RING_WIDTH_M*.5;
    const V3 external=frameAcc(w.p,w.v)+drag+line.pull*(1./mass());
    const double maxN=std::fmin(budget(),pack.fuel*Exhaust/dt);
    const double lift=cmd[EVA_LIFT], side=cmd[EVA_SIDE], ahead=cmd[EVA_FORWARD];
    const bool braking=cmd[EVA_BRAKE]!=0;
    const bool guided=cmd[EVA_ACCEL]!=0 && !braking;
    V3 request{};
    if (braking) request=cap(w.v*(-2.8),12.)-external;
    else if (guided) request=triple(cmd+EVA_ACCEL_X);
    else if (law==0 && near && pack.tension<20) {
        // The travel frame is attached to the suit. Looking aside has no
        // effect. At small clearance, taper the requested closing speed.
        const V3 horizontal=norm(project(f,normal))>.001 ?
            unit(project(f,normal)) : spinward(angleOf(w.p));
        const V3 travel=horizontal*ahead+cross(horizontal,normal)*side;
        const V3 wanted=cap(travel,1)*18.;
        const double sink=std::fmin(7.,std::sqrt(.15+std::fmax(0.,room)*6));
        const double vz=lift*(lift>0 ? 10. : sink);
        const V3 lateral=cap((wanted-project(w.v,normal))*2,9.);
        const double vertical=clampd((vz-dot(w.v,normal))*3.6,-8.,10.);
        request=lateral+normal*vertical-external;
    } else {
        request=(f*ahead+r*side)*(law==1 ? 13. : 10.)+u*(20.*lift);
    }

    // A copy of the candidate end state is cheap for the last chance
    // check. Reserve 20 percent for attitude and variations in drag.
    if (cmd[EVA_PROTECT] && !w.ground && room<360 && h>=-5 &&
            std::fabs(w.p.y)<OC_RING_WIDTH_M*.5 && maxN>0) {
        const double down=-dot(w.v,normal);
        const double dv=dot(external+limitJet(request*mass(),maxN)*(1./mass()),normal);
        const double after=down-dv*OC_DT;
        const double left=room-OC_DT*(down+after)*.5;
        const double possible=dot(external+limitJet(normal*maxN,maxN)*(1./mass()),normal);
        const double brakingAcc=std::fmax(.2,possible*.80);
        if (after>Stop && sq(after)>sq(Stop)+2*brakingAcc*std::fmax(0.,left)) {
            // Avoid any additional authority: this demand still passes the
            // same thrust limit, thermal, electrical and fuel checks.
            const double needed=clampd((down-.39)/OC_DT,0.,brakingAcc+1.);
            if (dv<needed) {
                request=normal*(needed-dot(external,normal))+
                    cap(project(request,normal),3.);
                pack.guard=true;
            }
        }
    }

    const bool resting=w.ground && dot(request+external,normal)<=.015;
    if (resting) request={};
    V3 rate=(r*cmd[EVA_PITCH]+f*cmd[EVA_ROLL]-u*cmd[EVA_YAW]);
    V3 torque{};
    if (law==2 && !cmd[EVA_ALIGN] && !braking) {
        torque=cap(rate*108.,108.);
    } else {
        V3 target=rate*(law==1 ? 1.8 : 1.12);
        if (cmd[EVA_ALIGN] && norm(triple(cmd+EVA_ALIGN_X))>1e-6)
            target=target+turnTo(unit(triple(cmd+EVA_ALIGN_X)));
        else if (law==0 && near) {
            // Restore the local horizon as the sticks centre, gradually.
            target=target+turnTo(normal)*(room<3 ? 1. : .56);
        }
        torque=cap((target-pack.rate)*225.-line.torque,112.);
    }
    if (resting) torque={};
    const double pair=norm(torque)/Lever;
    const double thrustRoom=std::fmax(0.,maxN-pair);
    const V3 force=limitJet(request*mass(),thrustRoom);
    if (pair>maxN) torque=torque*(maxN/pair);
    const double work=norm(force)+norm(torque)/Lever;
    const double draw=work*.10;
    const double bus=std::fmax(0.,pack.joules/dt-pack.motor-180.);
    const double k=draw>bus ? bus/draw : 1.;
    if (norm(request*mass()-force)>.01 || k<1 || pair>maxN) pack.limited=true;
    return {force*k,torque*k,k*work/Exhaust,k*draw};
}

void consume(double dt,const Drive& drive) {
    pack.fuel=std::fmax(0.,pack.fuel-drive.flow*dt);
    pack.gas=std::fmax(0.,pack.gas-dt);
    pack.scrub=std::fmax(0.,pack.scrub-dt);
    pack.joules=std::fmax(0.,pack.joules-(180.+drive.power+pack.motor)*dt);
    const double cool=.0026+.002*airAt(w.p).rho;
    pack.heat=clampd(pack.heat+dt*(drive.flow*Exhaust*.011/MaxN-cool),0,1);
    // A passive breathing regulator and the mechanical line brake still
    // work after loss of pack power. Motion does not stop at a dead bus.
    if (air()<=0) pack.failed=true;
}
void rotate(double dt,V3 torque) {
    // Equivalent spherical inertia for wearer plus partly filled pack.
    // Free spin is inertially fixed. Subtract the station rate just once.
    const double inertia=28.+pack.fuel*.11;
    const V3 acc=torque*(1./inertia)-cross(along(W),pack.rate);
    const V3 avg=pack.rate+acc*(dt*.5);
    const double speed=norm(avg);
    if (speed>1e-12) {
        const double half=speed*dt*.5;
        const V3 d=avg*(std::sin(half)/speed);
        pack.q=qunit(qmul({std::cos(half),d.x,d.y,d.z},pack.q));
    }
    pack.rate=pack.rate+acc*dt;
}

// The sweep uses a bounding ball first, then helmet, body, boots and pod
// centres. The high structures use dock.cpp's actual moving mast and yokes.
int structure(V3 p,double epoch) {
    if (!dockSolidAt(g,epoch,p,1.08)) return 0;
    const V3 u=up(), f=forward(), r=right();
    struct Piece { V3 centre; double radius; };
    const Piece shape[]={{p+u*.62,.23},{p+u*.23,.32},{p-u*.24,.31},{p-u*.77,.23},
                         {p-f*.21+r*.24,.17},{p-f*.21-r*.24,.17}};
    for (const auto& part:shape)
        if (const int code=dockSolidAt(g,epoch,part.centre,part.radius)) return code;
    return 0;
}

void stopAt(int code,double fraction,double closing) {
    pack.hit=code;
    pack.hitFraction=fraction;
    pack.impact=closing;
    pack.failed=pack.failed || (code!=Unloaded && (closing>8 || code==Water));
    pack.rate=pack.jets={};
    pack.motor=0;
    w.v={};
    if (!w.ground) pack.stable=0;
}
void sync() {
    const double th=angleOf(w.p);
    const V3 f=forward();
    if (std::hypot(f.y,dot(f,spinward(th)))>1e-6)
        w.heading=std::atan2(f.y,dot(f,spinward(th)));
    w.pitch=std::asin(clampd(-dot(f,outward(th)),-1,1));
    w.spoke=nearestSpoke(th);
    w.settled=w.ground;
    const V3 push=w.ground ? frameAcc(w.p,w.v)*(-1.) : pack.jets*(1./mass());
    feel(dot(push,spinward(th)),push.y,-dot(push,outward(th)));
}

void beginLine(const double* cmd) {
    if (cmd[EVA_CUT]) cutLine();
    else if (!pack.broken && cmd[EVA_ATTACH] && !pack.line) {
        const V3 a=triple(cmd+EVA_ANCHOR_X);
        const double d=norm(a-harness());
        if (d<=LineMax && d>=.38) {
            pack.anchor=a;
            pack.line=d;
        }
    }
}

// Follow each accepted 20 ms tick by at most 10 ms at a time. Subdivide
// further to leave less than a boot radius between structure queries.
bool advance(double dt,double elapsed) {
    const V3 p=w.p,v=w.v;
    const Pack prior=pack;
    const double feet=height(p)-CM;
    const auto floor=floorAt(p,feet);
    const Cable line=cable(dt,start.command);
    const Flow flow=flowAt(p,v,start.t+elapsed);
    const Drive drive=allocate(dt,flow.drag,line,floor,start.command);
    pack.jets=drive.force;
    const V3 applied=(drive.force+line.pull)*(1./(mass()-.5*drive.flow*dt));
    const V3 a=frameAcc(p,v)+flow.drag+applied;
    const V3 normal=outward(angleOf(p))*(-1.);
    if (w.ground && dot(a,normal)<=.015 && norm(project(a,normal))<=
            OC_WALK_MU*std::fmax(.01,-dot(a,normal))) {
        // Static friction and ground reaction hold the feet. No propellant
        // is charged for supporting the wearer on the floor.
        const double yaw=start.command[EVA_YAW]*1.12;
        pack.rate=normal*(-yaw);
        if (yaw!=0) rotate(dt,{});
        consume(dt,drive);
        return true;
    }
    const V3 middle=p+v*(dt*.5)+a*(dt*dt*.125), vm=v+a*(dt*.5);
    const V3 accel=frameAcc(middle,vm)+flowAt(middle,vm,start.t+elapsed+dt*.5).drag+applied;
    const V3 end=p+v*dt+accel*(.5*dt*dt), velocity=v+accel*dt;
    rotate(dt,drive.torque+line.torque);
    const double endFeet=height(end)-CM;
    const auto surface=floorAt(end,feet);
    int hit=structure(end,start.t+elapsed+dt);
    const bool inside=std::fabs(end.y)<=OC_RING_WIDTH_M*.5;
    if (!hit && !surface.known && inside && endFeet<110 && endFeet> -15) hit=Unloaded;
    if (!hit && (surface.struck || endFeet+TALL>surface.lid+1e-7)) hit=Obstacle;
    if (hit) {
        // The entire previous sample is known clear. Replay to the first
        // boundary in place of ending the tick on the far side of the rail.
        double lo=0,hi=1;
        for (int i=0;i<12;++i) {
            const double f=(lo+hi)*.5;
            const V3 q=p+(end-p)*f;
            const auto k=floorAt(q,feet);
            if (k.struck || height(q)-CM+TALL>k.lid+1e-7 ||
                (hit==Unloaded && !k.known) || structure(q,start.t+elapsed+dt*f)) hi=f;
            else lo=f;
        }
        pack=prior;
        if (lo>1e-9) {
            const auto partial=cable(dt*lo,start.command);
            rotate(dt*lo,drive.torque+partial.torque);
            consume(dt*lo,drive);
        }
        w.p=p+(end-p)*lo;
        stopAt(hit,(elapsed+dt*lo)/OC_DT,norm(v+accel*(dt*lo)));
        consume(OC_DT-elapsed-dt*lo,{});
        return false;
    }
    w.ground=0;
    w.p=end;
    w.v=velocity;
    if (surface.known && endFeet<=surface.top+1e-9) {
        const double before=std::fmax(0.,feet-floor.top);
        const double after=std::fmax(0.,surface.top-endFeet);
        const double f=(before+after)>1.e-12 ? before/(before+after) : 1;
        const double at=(elapsed+dt*f)/OC_DT;
        const V3 contact=p+(end-p)*f;
        const V3 impact=v+accel*(dt*f);
        const double th=angleOf(contact);
        const V3 down=outward(th);
        const double closing=std::fmax(0.,dot(impact,down));
        const V3 slide=project(impact,down);
        const double drift=norm(slide);
        const double top=floorAt(contact,feet).top;
        w.p=down*(RF-CM-top)+along(contact.y);
        if (surface.wet || closing>8 || drift>14) {
            stopAt(surface.wet ? Water : OC_DOCK_HIT_DECK,at,norm(impact));
            pack.failed=true;
            consume(dt*f,drive);
            consume(OC_DT-elapsed-dt*f,{});
            return false;
        }
        const bool aligned=dot(up(),down)<-std::cos(12*D2R) && norm(pack.rate)<.6;
        if (closing<.7 && drift<.5 && aligned) {
            w.ground=1;
            w.groundH=top;
            w.v={};
            pack.rate={};
            if (!pack.hit) {
                pack.impact=closing;
                pack.hitFraction=at;
                pack.hit=OC_DOCK_HIT_DECK;
            }
            consume(dt*f,drive);
            pack.jets={};
            consume(dt*(1-f),{});
            return true;
        } else {
            // Sliding or tilted feet cannot grant a stable landing.
            const double rebound=closing>.7 ? .20*closing : .04;
            const double friction=std::fmin(drift,.72*(closing+rebound));
            w.v=slide*(drift>0 ? 1-friction/drift : 0)-down*rebound;
            w.p=w.p+w.v*((1-f)*dt);
            pack.stable=0;
        }
    }
    consume(dt,drive);
    return true;
}

void run(double fraction,bool outsideHit) {
    pack.hit=0;
    pack.impact=0;
    pack.hitFraction=1;
    pack.guard=pack.limited=false;
    beginLine(start.command);
    const int count=(int)clampd(std::ceil((norm(w.v)+norm(pack.rate)+1)*OC_DT/.12),2,1024);
    const double span=OC_DT/count, stop=OC_DT*fraction;
    bool finished=true;
    for (int i=0;i<count && span*i<stop;++i) {
        const double dt=std::fmin(span,stop-span*i);
        if (!advance(dt,span*i)) { finished=false; break; }
        if (pack.failed) break;
    }
    if (outsideHit && finished) {
        stopAt(Obstacle,fraction,norm(w.v));
        consume(OC_DT-stop,{});
    }
    // The tick containing first contact is not a whole support tick.
    if (!w.ground || !start.ground) pack.stable=0;
    else if (pack.stable<Stable) ++pack.stable;
    sync();
}
void step() {
    start.valid=false;
    if (pack.failed) {
        if (intent[EVA_CUT]) cutLine();
        return;
    }
    start.suit=pack;
    start.p=w.p;
    start.v=w.v;
    start.height=w.groundH;
    start.ground=w.ground;
    start.t=timeOf(g);
    start.tick=w.n;
    for (int i=0;i<EVA_INPUT_COUNT;++i) {
        const double x=std::isfinite(intent[i]) ? intent[i] : 0.;
        start.command[i]=clampd(x,-1e7,1e7);
    }
    for (int i=EVA_FORWARD;i<=EVA_ROLL;++i) start.command[i]=clampd(start.command[i],-1,1);
    start.command[EVA_REEL]=clampd(start.command[EVA_REEL],-1,1);
    start.command[EVA_LAW]=clampd(start.command[EVA_LAW],0,2);
    intent[EVA_CUT]=intent[EVA_ATTACH]=0;
    start.valid=true;
    run(1,false);
}
bool block(double fraction) {
    if (!start.valid || !pack.active || w.n!=start.tick+1 || !std::isfinite(fraction) ||
        fraction<0 || fraction>1 || (pack.hit && pack.hitFraction<fraction)) return false;
    // Reintegrate only this body from its actual state. Lifts, the ball,
    // aircraft and station clock already advanced and are untouched.
    pack=start.suit;
    w.p=start.p;
    w.v=start.v;
    w.groundH=start.height;
    w.ground=start.ground;
    run(fraction,true);
    start.valid=false;
    return true;
}

const double* read() {
    const double th=angleOf(w.p),h=height(w.p);
    const auto floor=floorAt(w.p,h-CM);
    const auto flow=flowAt(w.p,w.v,timeOf(g));
    const V3 normal=outward(th)*-1., f=spinward(th)*std::cos(w.heading)+along(std::sin(w.heading));
    auto vec=[](int i,V3 v) { output[i]=v.x; output[i+1]=v.y; output[i+2]=v.z; };
    output[EVA_ACTIVE]=pack.active;
    output[EVA_GROUND]=pack.active ? (w.ground && pack.stable>=Stable) : w.ground;
    output[EVA_FAILED]=pack.failed;
    vec(EVA_POSITION,w.p);
    vec(EVA_VELOCITY,w.v);
    vec(EVA_FWD,pack.active ? forward() : f);
    vec(EVA_UP,pack.active ? up() : normal);
    vec(EVA_RIGHT,pack.active ? right() : cross(f,normal));
    vec(EVA_EYE,pack.active ? eye() : w.p+normal*(OC_WALK_EYE_M-CM));
    output[EVA_HEIGHT]=h;
    output[EVA_ARC]=(th<0 ? th+2*PI : th)*RF;
    output[EVA_C]=w.p.y;
    output[EVA_FUEL]=pack.fuel;
    output[EVA_AIR]=air();
    output[EVA_CHARGE]=pack.joules/Battery;
    output[EVA_PRESSURE]=pack.active ? airAt(eye()).pressure : headPressure();
    output[EVA_LINE]=pack.line;
    output[EVA_TENSION]=pack.tension;
    vec(EVA_ANCHOR,pack.anchor);
    output[EVA_THRUST]=norm(pack.jets);
    output[EVA_HEAT]=pack.heat;
    output[EVA_GUARD]=pack.guard;
    vec(EVA_DRAG,flow.drag);
    vec(EVA_WIND,flow.wind);
    output[EVA_MAX_ACCEL]=budget()/mass();
    output[EVA_SUPPORT_H]=floor.known ? floor.top+CM : NAN;
    output[EVA_SUPPORTED]=w.ground;
    output[EVA_SETTLED]=pack.stable;
    output[EVA_MASS]=mass();
    vec(EVA_OMEGA,pack.rate);
    vec(EVA_HARNESS,harness());
    output[EVA_CAN_ARM]=canArm();
    output[EVA_CAN_STOW]=canStow();
    output[EVA_HIT]=pack.hit;
    output[EVA_HIT_FRACTION]=pack.hitFraction;
    vec(EVA_JETS,pack.jets);
    vec(EVA_Q,{pack.q.x,pack.q.y,pack.q.z});
    output[EVA_Q+3]=pack.q.w;
    output[EVA_GAS]=pack.gas;
    output[EVA_SCRUBBER]=pack.scrub;
    output[EVA_SUIT_PA]=air()>0 ? 72000 : 0;
    output[EVA_WINCH_W]=pack.motor;
    output[EVA_BROKEN]=pack.broken;
    output[EVA_SNAGGED]=pack.snag;
    output[EVA_LIMIT]=pack.limited;
    output[EVA_IMPACT]=pack.impact;
    return output;
}
void hash(unsigned& h) {
    if (!pack.used) return;
    const auto& a=pack;
    const double fields[]={double(a.active),double(a.failed),double(a.guard),double(a.broken),
        double(a.snag),double(a.limited),double(a.stable),double(a.hit),a.hitFraction,a.impact,
        a.q.w,a.q.x,a.q.y,a.q.z,a.rate.x,a.rate.y,a.rate.z,a.fuel,a.gas,a.scrub,a.joules,a.heat,
        a.anchor.x,a.anchor.y,a.anchor.z,a.jets.x,a.jets.y,a.jets.z,a.line,a.tension,a.motor,a.spoolHeat};
    hashDoubles(h,fields,sizeof fields/sizeof fields[0]);
    if (pack.active) hashDoubles(h,intent,EVA_INPUT_COUNT);
}
} // namespace eva16
