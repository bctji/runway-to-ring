// Native counterparts of the Web 16 walker's host tests. MIT.
// TEST: armed_walker
// TEST: contact_fraction
// TEST: tether
#include "orbit_core.h"
#include "orbit_scene.h"
#include "orbit_ring_air.h"
#include "orbit_walk.h"
#include "orbit_eva16.h"
#include <cmath>
#include <cstdio>
#include <cstring>

namespace {
int fail;
void expect(bool ok, const char* what) {
    if (!ok) { ++fail; std::fprintf(stderr, "EVA 16: %s\n",what); }
}
double value(int k) { return oc_eva_out()[k]; }

void start() {
    oc_reset(32.9,-97.0,180);
    expect(oc_world(OC_WORLD_OPEN)==OC_WORLD_OPEN,"open Ring");
    expect(oc_scene(OC_SCENE_DECK)==1,"ship on deck");
    oc_walk_reset(OC_WALK_AT_CRAFT);
    expect(oc_eva_arm(0,2)==1,"arm beside ladder");
}
void armedWalker() {
    start();
    const unsigned ship=oc_hash();
    oc_walk_step(50);
    expect(value(EVA_FUEL)==18 && value(EVA_GROUND)==1,"no jets on supported idle");
    expect(std::fabs(value(EVA_AIR)-1199)<1e-7,"one second of independent air");
    expect(oc_walk_put(0,0)==0,"only one pilot");
    oc_eva_input()[EVA_LIFT]=1;
    oc_walk_step(25);
    expect(value(EVA_GROUND)==0 && value(EVA_HEIGHT)>2,"powered ascent");
    expect(value(EVA_FUEL)<18 && value(EVA_CHARGE)<1,"actual consumption");
    expect(oc_eva_stow()==0,"no mid-air stow");
    expect(oc_hash()==ship,"ship unchanged");
}
void contactFraction() {
    start();
    oc_eva_input()[EVA_LIFT]=1;
    oc_walk_step(20);
    const double fuel=value(EVA_FUEL), force=20*value(EVA_MASS);
    oc_walk_step(1);
    const double t=oc_walk_out()[OC_WALK_T];
    expect(oc_eva_block(.35)==1,"apply outside sweep");
    expect(oc_eva_block(.40)==0,"one accepted collision");
    expect(std::fabs(value(EVA_FUEL)-fuel+.007*force/19613)<1e-9,"seven milliseconds of thrust");
    expect(std::fabs(value(EVA_AIR)-1200+t)<1e-7,"air consumed once for whole tick");
    expect(oc_walk_out()[OC_WALK_T]==t,"no double step");
}
void tether() {
    start();
    double* c=oc_eva_input();
    c[EVA_ATTACH]=1;
    for (int i=0;i<3;++i) c[EVA_ANCHOR_X+i]=value(EVA_HARNESS+i)+10*value(EVA_UP+i);
    oc_walk_step(1);
    expect(std::fabs(value(EVA_LINE)-10)<1e-7,"attached at harness");
    c[EVA_REEL]=-1;
    oc_walk_step(10);
    expect(value(EVA_LINE)>11 && value(EVA_TENSION)==0,"slack cannot push");
    c[EVA_CUT]=1;
    oc_walk_step(1);
    expect(value(EVA_LINE)==0 && oc_eva_stow(),"manual release permits stow");
}
}
int main(int argc,char** argv) {
    if (argc<2 || !std::strcmp(argv[1],"armed_walker")) armedWalker();
    if (argc<2 || !std::strcmp(argv[1],"contact_fraction")) contactFraction();
    if (argc<2 || !std::strcmp(argv[1],"tether")) tether();
    return fail ? 1 : 0;
}
