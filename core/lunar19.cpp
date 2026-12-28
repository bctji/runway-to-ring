// Web 19. The Moon leg is flown in a coplanar approximation. Its longitude
// is not a longitude over Texas. The adapter chooses a runway corridor once,
// imports the true radius and radial speed, then leaves subsequent guidance,
// movement, propellant consumption and contacts to the flight core. The
// receipt distinguishes an air-relative import from the preferred 120 km
// map preserving inertial energy and angular momentum magnitude. MIT.
#include "internal.h"
#include "touchdown17.h"
#include <cmath>
#include <cstring>

namespace oc {
bool entryRange19(V3 r,V3 v,double t,double mass,double* path,double* off);
namespace {
constexpr double kGate=800., kPath=200000.;
constexpr double kCircle=5000., kFinal=14000.; // return.cpp, circlePath
constexpr double kMaxElapsed=11.*86400.;
const V3 earthSpin{0.,0.,WE};

struct Corridor {
    V3 up, along; // Earth-fixed directions
};

// fieldPlane's exact inverse for points in the runway's frame.
V3 runwayPoint(double along,double right){
    const double d=std::hypot(along,right), c=std::cos(site.hdg), s=std::sin(site.hdg);
    const auto outward=(site.e*(s*along+c*right)+site.n*(c*along-s*right))*(1./d);
    return site.u*std::cos(d/RE)+outward*std::sin(d/RE);
}
Corridor terminalCorridor(double path){
    // Arrive from the west heading east. A 90 degree right-hand turn joins
    // the 14 km final, so the 200 km path is NOT a 200 km great-circle arc.
    const double straight=path-kFinal-.5*PI*kCircle;
    const auto up=runwayPoint(-kFinal-kCircle,kCircle+straight);
    const auto tangent=runwayPoint(-kFinal-kCircle,kCircle);
    return {up,unit(tangent-up*dot(up,tangent))};
}
Corridor entryCorridor(double path){
    // This west-northwest corridor is common to the existing 17C entry
    // scene. Range is the projected atmospheric arc, not the scene's range.
    const double bearing=-77.603603*D2R;
    const V3 away=site.e*std::sin(bearing)+site.n*std::cos(bearing);
    const double d=path/RE;
    return {site.u*std::cos(d)+away*std::sin(d),site.u*std::sin(d)-away*std::cos(d)};
}
V3 inertial(V3 v,double epoch){
    return rotateAbout(v,{0,0,1},WE*epoch);
}
double localSpeed(double transverse,V3 spin,V3 track){
    const double along=dot(spin,track);
    return std::sqrt(transverse*transverse-dot(spin,spin)+along*along)-along;
}
// The planar predictor's path is an initial guess. Restoring the full
// inertial velocity changes atmospheric speed and therefore entry range.
// Vary only where the plane is placed. No stage changes energy or heading
// after commitment. Reject the import if the 3D predictor finds no approach.
double projectEntry(double guess,double radius,double vr,double vt,double t,double mass){
    double distance=guess, best=0., least=1.e30;
    for(int i=0;i<8;++i){
        const auto c=entryCorridor(distance);
        const auto up=inertial(c.up,t), track=inertial(c.along,t);
        const auto position=up*radius, spin=cross(earthSpin,position);
        const auto velocity=spin+track*localSpeed(vt,spin,track)+up*vr;
        double predicted=0., off=0.;
        if(!entryRange19(position,velocity,t,mass,&predicted,&off))break;
        // The along-track miss can change sign twice if the predictor
        // has flown past the runway and turned. Use the ground arc from
        // entry to its first 800 m/s gate, then test the bearing there.
        const double miss=distance-predicted;
        if(std::fabs(off)<25.*D2R && std::fabs(miss)<least){
            least=std::fabs(miss);best=distance;
            if(least<5000.)break;
        }
        distance=clampd(distance-clampd(miss,-3000000.,3000000.),3000000.,.95*PI*RE);
    }
    return least<100000.?best:0.;
}
bool atHold(const State& s){
    const double t=timeOf(s);
    return !s.dock.held && !s.deck.onDeck && !s.onGround && !s.gear && s.thr==0.
        && norm(s.r-holdPoint(t))<3. && norm(s.v-ringVel(t))<2.;
}
bool healthy(const State& s){
    if(s.crashed || s.cell.phase || !ring.valid || !ringOpen(s) || !s.td17.enabled)return false;
    if(!s.sys.enabled)return true;
    const auto& d=s.sys.skin;
    if(s.sys.loads.lostKg!=0. || d.feedLost[0] || d.feedLost[1] || d.pumpLost || d.sensorLost)return false;
    for(const auto& leg:d.leg)if(leg.lost || leg.collapsed || leg.jammed || leg.bent)return false;
    return forecastDrive(s)>.99 && !s.sys.fail;
}

// Model one unloaded retraction using the actual equipment branch, cabin
// supplies and finite source work. A failed motor cannot leave the gear up
// by declaration. The planar leg has no multi-day life support or electric
// model: only its propulsion and thermal evidence run throughout the trip.
// Freeze native equipment after stow. Its tick IDs rejoin the native clock
// at handover, without resetting capacity, damage, serials or cabin pressure.
bool stow(ship12::Ship& b){
    if(!b.enabled)return true;
    for(int n=0;n<200;++n){
        ship12::Conditions c{};
        c.tick=b.tick+1;
        c.down=false;
        ship12::advance(b,c);
        if(b.fail || b.authority<.99)return false;
        bool up=true;
        for(const auto& leg:b.skin.leg)if(leg.position>0.)up=false;
        if(up)return true;
    }
    return false;
}
} // namespace
} // namespace oc

extern "C" double oc_lunar19_begin(){
    using namespace oc;
    if(g.lunar19[OC_L19_STATUS]!=OC_L19_IDLE || !healthy(g) || !(g.prop>0. && g.prop<=M_PROP0))return 0.;
    const bool pad=g.deck.onDeck;
    if(!pad && !atHold(g))return 0.;
    auto trial=g.sys;
    if(!stow(trial))return 0.;
    const double before=g.prop;
    if(pad){
        if(oc_service17(-before)!=-before)return 0.;
    }else{
        // No depot operation in space. The departed vehicle has already
        // paid for its lift through the live integrator.
        g.prop=0.;
    }
    auto& a=g.lunar19;
    a[OC_L19_STATUS]=OC_L19_OUTBOUND;
    a[OC_L19_FROM]=pad?OC_L19_FROM_PAD:OC_L19_FROM_HOLD;
    a[OC_L19_START_S]=timeOf(g);
    a[OC_L19_INITIAL_KG]=before;
    writeOut();
    return -before;
}

extern "C" int oc_lunar19_forfeit(){
    using namespace oc;
    if(!transferred19(g))return 0;
    g.lunar19[OC_L19_STATUS]=OC_L19_LOST;
    writeOut();
    return 1;
}

extern "C" int oc_lunar19_return(int mode,double elapsed,double x,double y,double vx,double vy,
                                 double prop,double dv,double alpha,double bank,double path,
                                 double heatLoad,double peakHeat,double peakLoad,double peakQ){
    using namespace oc;
    if(!transferred19(g))return OC_L19_NO_MISSION;
    const double values[]={elapsed,x,y,vx,vy,prop,dv,alpha,bank,path,heatLoad,peakHeat,peakLoad,peakQ};
    for(double z:values)if(!std::isfinite(z))return OC_L19_NO_DATA;
    if(mode<1 || mode>3 || !(elapsed>0 && elapsed<=kMaxElapsed))return OC_L19_NO_DATA;
    const double initial=g.lunar19[OC_L19_INITIAL_KG];
    const double expected=(M_DRY+initial)*std::exp(-dv/(ISP*G0))-M_DRY;
    if(!(prop>=0. && prop<initial && dv>0. && std::fabs(prop-expected)<1.e-6
         && initial-prop<=elapsed*T_MAX/(ISP*G0)) || g.prop!=0.)
        return OC_L19_NO_MASS;
    const double r=std::hypot(x,y), alt=r-RE;
    if(!(alt>0. && alt<=OC_RET_INTERFACE_M+1.))return OC_L19_NO_GATE;
    const double vr=(x*vx+y*vy)/r, vt=(x*vy-y*vx)/r, ground=vt-WE*r;
    const double tas=std::hypot(ground,vr);
    if(!(vr<0. && ground>0. && alpha>=0. && alpha<=45.*D2R && std::fabs(bank)<PI*.5))
        return OC_L19_NO_GATE;
    if(mode==1){
        if(!(std::fabs(tas-kGate)<1.e-3 && alt>15000. && alt<50000.))return OC_L19_NO_GATE;
        if(std::fabs(path-kPath)>.1)return OC_L19_NO_CORRIDOR;
    }else{
        const double gamma=std::atan2(vr,vt);
        if(!(std::fabs(alt-OC_RET_INTERFACE_M)<.1 && gamma>-2.*D2R && gamma<-.5*D2R
             && vt>7500. && std::hypot(vx,vy)<8100.))return OC_L19_NO_GATE;
        if(!(path>3000000. && path<PI*RE))return OC_L19_NO_CORRIDOR;
    }
    if(!(heatLoad>0. && peakHeat>0. && peakLoad>=0. && peakQ>0.))return OC_L19_NO_DATA;
    if(peakHeat>=OC_RET_HEAT_LIMIT || peakLoad>=OC_RET_LOAD_LIMIT || peakQ>=OC_RET_QBAR_LIMIT)
        return OC_L19_OVER_LIMIT;
    const auto air=atmosphere(alt);
    const double flux=1.7415e-4*std::sqrt(air.rho)*tas*tas*tas;
    const double q=.5*air.rho*tas*tas;
    // The 120 km density table switches branches at this root. Allow the
    // very small difference either side of the crossing, not a cold reset.
    if(flux>peakHeat*1.01 || q>peakQ*1.01)return OC_L19_NO_DATA;

    const double requested=g.lunar19[OC_L19_START_S]+elapsed;
    const long long tick=std::llround(requested/OC_DT);
    const double t=tick*OC_DT;
    if(mode==3){
        path=projectEntry(path,r,vr,vt,t,M_DRY+prop);
        if(!(path>0))return OC_L19_NO_CORRIDOR;
    }
    const auto c=mode==1?terminalCorridor(path):entryCorridor(path);
    const V3 up=inertial(c.up,t), track=inertial(c.along,t);
    const V3 location=up*r, spin=cross(earthSpin,location);
    // u is the local along-track speed relative to the moving surface.
    // In the energy-preserving map solve |u track + spin|² = vt². The
    // prograde root keeps the orbital speed, radial velocity and specific
    // angular momentum without asking for a phantom correcting impulse.
    const double u=mode==3 ? localSpeed(vt,spin,track) : ground;
    const V3 relative=track*u+up*vr, velocity=relative+spin;
    const V3 direction=unit(relative), lift0=unit(up-direction*dot(direction,up));
    const V3 lift=lift0*std::cos(bank)+cross(direction,lift0)*std::sin(bank);
    const V3 nose=direction*std::cos(alpha)+lift*std::sin(alpha);
    const V3 down=direction*std::sin(alpha)-lift*std::cos(alpha);
    const Q attitude=fromAxes(nose,cross(down,nose),down);
    // Import actual load on this side of the velocity projection. The
    // accumulated peaks span both legs, while this instant is counted once.
    V3 force{},moment{};
    airPush(irot(attitude,relative),air,{},STILL,&force,&moment);
    const double gateLoad=norm(force)/((M_DRY+prop)*G0);
    if(!(gateLoad<OC_RET_LOAD_LIMIT))return OC_L19_OVER_LIMIT;

    auto equipment=g.sys;
    if(!stow(equipment))return OC_L19_NO_EQUIPMENT;
    if(equipment.enabled){
        if(tick<equipment.tick || tick>4294967294LL)return OC_L19_NO_DATA;
        equipment.tick=static_cast<unsigned>(tick);
        equipment.supply.tick=equipment.tick;
    }

    // All checks precede the handover. The mission owns the same core and
    // site. No reset of its orbit, runway, station orientation or sky epoch.
    double receipt[OC_L19_COUNT];
    std::memcpy(receipt,g.lunar19,sizeof receipt);
    const auto wheels=g.td17;
    const int director=g.fd.on, guarded=g.guard.on;
    const double cabinKg=g.cabinKg13,cabinK=g.cabinK13;
    startFlight();
    g.td17=wheels;
    td17::beginTick(g);
    g.sys=equipment;
    g.cabinKg13=cabinKg;g.cabinK13=cabinK;
    g.n=tick;
    g.r=location;g.v=velocity;g.q=attitude;
    g.w=irot(attitude,earthSpin+cross(up,track)*(u/r));
    g.gear=g.onGround=0;
    g.phase=OC_PH_ORBIT;g.autoMode=OC_AUTO_OFF;g.sas=OC_SAS_HOLD;
    g.prop=prop;
    g.fd.on=director;
    g.guard.on=guarded;
    hands={};
    g.ret.airborne=1;g.ret.sinkLast=-vr;
    oc_auto(OC_AUTO_RETURN);
    g.deck.autoBefore=g.dock.autoBefore=OC_AUTO_RETURN;
    auto& R=g.ret;
    const double importedTas=norm(relative);
    R.heat=1.7415e-4*std::sqrt(air.rho)*importedTas*importedTas*importedTas;
    R.heatLoad=heatLoad;
    R.heatPeak=std::fmax(peakHeat,R.heat);
    R.load=gateLoad;R.loadPeak=std::fmax(peakLoad,gateLoad);
    R.qbarPeak=std::fmax(peakQ,.5*air.rho*importedTas*importedTas);
    R.togo=path;

    const auto L=localOf(g);
    auto& a=g.lunar19;
    std::memcpy(a,receipt,sizeof receipt);
    a[OC_L19_STATUS]=mode==1?OC_L19_TERMINAL:OC_L19_INTERFACE;
    a[OC_L19_ELAPSED_S]=elapsed;a[OC_L19_EPOCH_S]=t;a[OC_L19_ROUNDING_S]=t-requested;
    a[OC_L19_GATE_KG]=prop;a[OC_L19_SPENT_DV]=dv;a[OC_L19_RADIUS_M]=r;
    a[OC_L19_VERTICAL_MS]=vr;a[OC_L19_HORIZONTAL_MS]=u;
    a[OC_L19_LAT_RAD]=std::asin(clampd(c.up.z,-1.,1.));
    a[OC_L19_LON_RAD]=std::atan2(c.up.y,c.up.x);
    a[OC_L19_COURSE_RAD]=std::atan2(dot(track,L.east),dot(track,L.north));
    a[OC_L19_TAS_MS]=L.tas;a[OC_L19_PLANAR_INERTIAL_MS]=std::hypot(vx,vy);
    a[OC_L19_NATIVE_INERTIAL_MS]=norm(g.v);a[OC_L19_PATH_M]=path;
    a[OC_L19_HEAT_J_M2]=heatLoad;a[OC_L19_PEAK_W_M2]=peakHeat;
    a[OC_L19_PEAK_G]=peakLoad;a[OC_L19_PEAK_PA]=peakQ;a[OC_L19_BANK_RAD]=bank;
    writeOut();
    return OC_L19_OK;
}

extern "C" int oc_lunar19_out_len(){return OC_L19_COUNT;}
extern "C" const double* oc_lunar19_out(){
    static double values[OC_L19_COUNT];
    std::memcpy(values,oc::g.lunar19,sizeof values);
    return values;
}
