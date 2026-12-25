// rig.cpp — see orbit_rig.h: the platform in the Gulf, as boxes. MIT.

#include "rig.h"
#include "orbit_rig.h"
#include "sea.h"
#include "skyline.h"

#include <cmath>
#include <cstring>

namespace oc {

namespace {

double out[OC_RIG_COUNT];

const double DEPTH = -OC_GULF_DEPTH_M;
// Chosen. The landing deck stands clear on the seaward side, on two legs of its own; behind it the quarters, then the derrick over the decks, the crane at
// one corner and the flare's boom out over the water from the other.
const RigBox BOXES[] = {
    // the legs
    {-66, -20, 4.4, 4.4, DEPTH, 36, OC_RIG_LEG}, {-66, 20, 4.4, 4.4, DEPTH, 36, OC_RIG_LEG}, {-14, -20, 4.4, 4.4, DEPTH, 22, OC_RIG_LEG}, {-14, 20, 4.4, 4.4, DEPTH, 22, OC_RIG_LEG},
    {30, -20, 4.4, 4.4, DEPTH, 22, OC_RIG_LEG}, {30, 20, 4.4, 4.4, DEPTH, 22, OC_RIG_LEG},
    {OC_RIG_DECK_ALONG_M, 0, OC_RIG_DECK_SIDE_M, OC_RIG_DECK_SIDE_M, 36, OC_RIG_DECK_M, OC_RIG_LANDING},
    // the decks, one over the other with their machinery between, and more of it on the upper one
    {9, 0, 54, 52, 21, 33, OC_RIG_DECKS}, {31, 14, 9, 22, 33, 40, OC_RIG_DECKS}, {30, -12, 11, 14, 33, 38, OC_RIG_DECKS},
    {-10, 0, 14, 52, 33, 50, OC_RIG_QUARTERS},
    // the derrick, drawn in as it rises
    {13, 0, 13, 13, 33, 63, OC_RIG_DERRICK}, {13, 0, 8.5, 8.5, 63, 93, OC_RIG_DERRICK},
    // the crane: its post, its cab, and its boom along the side toward the shore
    {22, -30, 5, 5, 21, 51, OC_RIG_CRANE}, {22, -30, 8, 7, 51, 57, OC_RIG_CRANE}, {33, -30, 16, 3, 55, 63, OC_RIG_CRANE}, {48, -30, 16, 3, 62, 70, OC_RIG_CRANE}, {62, -30, 14, 3, 69, 77, OC_RIG_CRANE},
    // the flare's boom, rising out to the right
    {24, 32, 4, 14, 32, 42, OC_RIG_FLARE}, {24, 45, 4, 13, 40, 50, OC_RIG_FLARE}, {24, 58, 4, 14, 48, 59, OC_RIG_FLARE},
    // when the great wave has been over it
    {9, 0, 50, 46, 21, 25, OC_RIG_LEFT},
};
const int COUNT = (int)(sizeof BOXES / sizeof BOXES[0]);
struct Told {
    double table[COUNT * OC_BOX_FIELDS];
    Told() {
        for (int i = 0; i < COUNT; ++i) {
            const RigBox& b = BOXES[i];
            const double told[OC_BOX_FIELDS] = {b.along, b.aside, b.long_, b.wide, b.low, b.top, (double)b.kind};
            for (int k = 0; k < OC_BOX_FIELDS; ++k) table[i * OC_BOX_FIELDS + k] = told[k];
        }
    }
};
const Told TOLD;
const double STRUCK = -4.5;        // s after which its crest is there, so before it: the water is at the landing deck
const double SETS_OUT = 0.6, AT_REST = 0.4, IDLES = 0.12;   // s from its standing still to their first step; m/s; and of the drive: more than this blows them off the deck
const double ROUND = 9;            // m more, to come at the ladder on its far side: round the nose
const double GIVES = 3.6;          // m: the craft's middle over its wheels' foot and the give in its legs: no lower than this over the deck's top it is still on it

}   // namespace

int rigBoxes(const RigBox** boxes) { *boxes = BOXES; return COUNT; }
bool rigGone(double t) { return g.sea.wave && t > g.sea.waveAt + STRUCK; }

bool rigNear(V3 place, double within, double t) {
    if (!seaThere(place) || rigGone(t)) return false;
    double along, aside;
    seaAlong(place, &along, &aside);
    const double off = OC_RIG_DECK_SIDE_M + within;
    return std::fabs(along - OC_RIG_DECK_ALONG_M) < off && std::fabs(aside) < off;
}
bool rigDeck(V3 place, double t) {
    if (!seaThere(place) || rigGone(t)) return false;
    const double high = norm(place) - RE;
    if (high < OC_RIG_DECK_M - GIVES || high > 3000) return false;
    double along, aside;
    seaAlong(place, &along, &aside);
    return std::fabs(along - OC_RIG_DECK_ALONG_M) <= OC_RIG_DECK_SIDE_M / 2 && std::fabs(aside) <= OC_RIG_DECK_SIDE_M / 2;
}

// How far they have to run: from the door to the ladder's foot, and round the nose where the craft stands between.
static double wayThere(const State& s, V3 place, double t) {
    const auto by = [&](V3 body, double* along, double* aside) { const V3 p = earthFixed(s.r + rot(s.q, body), t); seaAlong(p, along, aside); };
    double a, b, x, y, mx, my;
    by({OC_RIG_LADDER_AHEAD_M, -OC_RIG_LADDER_LEFT_M, GEAR[0].z}, &a, &b);
    seaAlong(place, &x, &y);
    by({1, 0, 0}, &mx, &my);
    const auto side = [&](double u, double v) { return (mx - x) * (v - y) - (my - y) * (u - x); };   // of the line the craft lies along
    const bool behind = side(a, b) * side(OC_RIG_DOOR_ALONG_M, OC_RIG_DOOR_ASIDE_M) < 0;
    return std::hypot(a - OC_RIG_DOOR_ALONG_M, b - OC_RIG_DOOR_ASIDE_M) + (behind ? ROUND : 0);
}

void rigAfterStep(State& s) {
    RigState& k = s.rig;
    const double t = timeOf(s), eta = s.sea.wave ? s.sea.waveAt - t : 1e9;
    const int left = OC_RIG_CREW - k.aboard - k.boat - k.home;
    if (s.crashed) return;
    if (!s.onGround && !s.deck.onDeck && k.since == 0 && !(left > 0 && eta < OC_RIG_BOAT_S)) return;   // in the air: all of nearly every flight
    const V3 place = earthFixed(s.r, t);
    const bool there = seaThere(place) && rigDeck(place, t);
    const bool firm = s.onGround ? norm(s.v - cross(V3{0, 0, WE}, s.r)) < AT_REST : s.deck.onDeck && s.deck.still;
    if (left > 0 && eta < (there && firm && s.onGround ? OC_RIG_LAST_S : OC_RIG_BOAT_S)) { k.boat += left; k.went = t; k.since = k.next = 0; return; }
    if (!firm || s.thr > IDLES) { k.since = k.next = 0; return; }
    if (there && s.onGround ? left <= 0 : k.aboard <= 0) { k.since = k.next = 0; return; }
    if (k.since == 0) {
        k.since = t;
        k.next = t + SETS_OUT + (there ? wayThere(s, place, t) / OC_RIG_RUN_MPS : 0) + OC_RIG_CLIMB_S;
    }
    if (t < k.next) return;
    k.next += OC_RIG_CLIMB_S;
    k.aboard += there ? 1 : -1;
    if (!there) ++k.home;
}

void rigHash(const State& s, unsigned& h) {
    const RigState& k = s.rig;
    if (!k.aboard && !k.boat && !k.home && k.since == 0) return;
    const double v[] = {(double)k.aboard, (double)k.boat, (double)k.home, k.since, k.next, k.went};
    hashDoubles(h, v, sizeof v / sizeof v[0]);
}

void rigWriteOut(const State& s) {
    std::memset(out, 0, sizeof out);
    const double t = timeOf(s);
    out[OC_RIG_ABOARD] = s.rig.aboard;
    // a wreck is stepped no further, and the nine do not wait for that
    const int stay = OC_RIG_CREW - s.rig.aboard - s.rig.boat - s.rig.home;
    const bool leaves = s.crashed && s.sea.wave && stay > 0 && s.sea.waveAt - t < OC_RIG_BOAT_S;
    out[OC_RIG_BOAT] = s.rig.boat + (leaves ? stay : 0);
    out[OC_RIG_WENT] = out[OC_RIG_BOAT] > 0 ? t - (leaves ? s.sea.waveAt - OC_RIG_BOAT_S : s.rig.went) + OC_DT : 0;
    out[OC_RIG_HOME] = s.rig.home;
    out[OC_RIG_COMING] = s.rig.since > 0 && s.rig.aboard + s.rig.boat + s.rig.home < OC_RIG_CREW ? t - s.rig.since + OC_DT : 0;
    const V3 place = earthFixed(s.r, t);
    if (!seaThere(place)) return;
    seaAlong(place, &out[OC_RIG_ALONG], &out[OC_RIG_ASIDE]);
    out[OC_RIG_ALONG] -= OC_RIG_DECK_ALONG_M;
    out[OC_RIG_ABOVE] = norm(place) - RE - OC_RIG_DECK_M - GEAR[1].z;
    out[OC_RIG_GONE] = rigGone(t);
    out[OC_RIG_ON_DECK] = s.onGround && rigDeck(place, t);
}

}   // namespace oc

extern "C" {

const double* oc_rig_out(void) { return oc::out; }
int oc_rig_out_len(void) { return OC_RIG_COUNT; }
const double* oc_rig_boxes_out(void) { return oc::TOLD.table; }
int oc_rig_boxes_out_len(void) { return oc::COUNT * OC_BOX_FIELDS; }

}
