// Words.cpp - see Bridge/Words.h. The letters past ASCII are written as their UTF-8 bytes. MIT.

#include "Bridge/Words.h"

#include "Bridge/Frames.h"

#include <cstdio>
#include <cstring>

#include "../Quiet.h"

#define T_DOT " \xC2\xB7 "          /* a middle dot between spaces */
#define T_DEG "\xC2\xB0"            /* degrees */
#define T_TIMES "\xC3\x97"          /* the multiplication sign */
#define T_ALPHA "\xCE\xB1"
#define T_BETA "\xCE\xB2"
#define T_OMEGA "\xCF\x89"
#define T_SQ "\xC2\xB2"             /* squared */
#define T_MINUS "\xE2\x88\x92"      /* the minus sign, not a hyphen */
#define T_DASH "\xE2\x80\x94"
#define T_MORE "\xE2\x80\xA6"       /* three dots */

namespace rtr {

namespace {

std::string say(std::initializer_list<std::string> parts) {
    std::string s;
    for (const std::string& p : parts) s += p;
    return s;
}

std::string padStart(std::string s, size_t n) { return s.size() < n ? std::string(n - s.size(), ' ') + s : s; }
std::string padEnd(std::string s, size_t n) { return s.size() < n ? s + std::string(n - s.size(), ' ') : s; }
std::string zeros(int v, size_t n) {
    std::string s = std::to_string(v);
    return s.size() < n ? std::string(n - s.size(), '0') + s : s;
}

// a word from a list, or nothing for a number that is past its end
template <int N>
const char* pick(const char* const (&list)[N], int i, const char* otherwise = "") { return i >= 0 && i < N ? list[i] : otherwise; }

constexpr double PROP_FULL = 30000;   // kg at the start (internal.h, M_PROP0)

std::string coach(const Snapshot& s, const Hands& hands);

// ---- docking ----

std::string portDistance(double m) {
    const double a = std::fabs(m);
    return a < 10 ? num(m, 2) + " m" : a < 100 ? num(m, 1) + " m" : distance(m);
}
std::string offset(double m) { const double a = std::fabs(m); return withSign(m, a < 10 ? 2 : a < 100 ? 1 : 0); }
std::string way(double closing) { return say({closing >= 0 ? "closing " : "opening ", num(std::fabs(closing), 2), " m/s"}); }

std::string dockVerdict(const double* d) {
    switch (whole(d[OC_DOCK_VERDICT])) {
    case OC_DOCK_V_CAPTURED: return say({"captured at ", num(d[OC_DOCK_C_SPEED], 2), " m/s"});
    case OC_DOCK_V_FAST: return say({"too fast: ", num(d[OC_DOCK_C_SPEED], 2), " m/s, the latches take ", num(OC_DOCK_V_MAX, 2), " at most"});
    case OC_DOCK_V_SLOW: return say({"too slow: ", num(d[OC_DOCK_C_SPEED], 3), " m/s, the latches need ", num(OC_DOCK_V_MIN, 2)});
    case OC_DOCK_V_OFFSET: return say({"off the centre: ", num(d[OC_DOCK_C_OFFSET], 2), " m, the drogue takes ", num(OC_DOCK_TOL_OFFSET_M, 2)});
    case OC_DOCK_V_SLIDING: return say({"sliding: ", num(d[OC_DOCK_C_SLIDE], 2), " m/s across the face, ", num(OC_DOCK_TOL_SLIDE, 2), " at most"});
    case OC_DOCK_V_ANGLE: return say({"the nose ", num(d[OC_DOCK_C_ANGLE_DEG], 1), T_DEG " off the axis, ", num(OC_DOCK_TOL_ANGLE_DEG, 0), T_DEG " at most"});
    case OC_DOCK_V_ROLL: return say({"the key ", num(std::fabs(d[OC_DOCK_C_ROLL_DEG]), 1), T_DEG " out of phase, ", num(OC_DOCK_TOL_ROLL_DEG, 0), T_DEG " at most"});
    case OC_DOCK_V_ROLL_RATE:
        return say({"the spin ", num(std::fabs(d[OC_DOCK_C_ROLL_RATE_DPS]), 2), T_DEG "/s off the port's, ", num(OC_DOCK_TOL_ROLL_RATE_DPS, 1), T_DEG "/s at most"});
    default: return "";
    }
}

std::string hitText(const double* d) {
    static const char* const HITS[] = {"nothing", "the hull", "the roof", "a rim wall", "a spoke", "the hub", "the port", "the deck", "a bulkhead", "a radiator", "the solar mast"};
    static const char* const PARTS[] = {"nothing", "the probe", "the nose", "the body", "the left wing", "the right wing", "the tail", "the gear"};
    if (whole(d[OC_DOCK_HIT]) == OC_DOCK_HIT_PORT) return say({"the probe struck the port at ", num(d[OC_DOCK_C_SPEED], 1), " m/s, past its stroke"});
    return say({pick(PARTS, whole(d[OC_DOCK_HIT_PART]), "the craft"), " hit ", pick(HITS, whole(d[OC_DOCK_HIT]), "the Ring")});
}

// The deck's business: the port's numbers are not what is being flown.
bool deckBusiness(const Snapshot& s) {
    const int flier = whole(s.out[OC_AUTO]);
    return flier == OC_AUTO_DECK || flier == OC_AUTO_AUTOLAND || (flier == OC_AUTO_OFF && whole(s.out[OC_SAS]) == OC_SAS_DECK);
}

bool dockStatus(const Snapshot& s, Status* o) {
    const double* d = s.dock;
    const int phase = whole(d[OC_DOCK_PHASE]), flier = whole(s.out[OC_AUTO]);
    const char* take = "Space: take the controls";
    if (s.out[OC_CRASHED] > 0) {
        if (!(d[OC_DOCK_HIT] > 0)) return false;
        *o = {"CRASHED" T_DOT + hitText(d), "Backspace to start again"};
        return true;
    }
    if (phase == OC_DOCK_PH_DOCKED) { *o = {"DOCKED AT THE HUB" T_DOT "turning with the Ring", "Enter: go aboard" T_DOT "P: let go" T_DOT "R: the crew flies home"}; return true; }
    if (phase == OC_DOCK_PH_CAPTURED) { *o = {"CAPTURED" T_DOT "the latches draw the craft in", ""}; return true; }
    if (flier == OC_AUTO_DOCK) {
        if (phase == OC_DOCK_PH_TRANSFER) *o = {say({"DOCKING" T_DOT, distance(s.out[OC_PORT_RANGE]), " to the hold point"}), take};
        else if (phase == OC_DOCK_PH_ALIGN)
            *o = {say({"DOCKING" T_DOT "LINING UP" T_DOT "key ", withSign(d[OC_DOCK_ROLL_DEG], 1), T_DEG ", spin ", withSign(d[OC_DOCK_ROLL_RATE_DPS], 2), T_DEG "/s"}), take};
        else *o = {say({"DOCKING" T_DOT "CLOSING" T_DOT, portDistance(d[OC_DOCK_GAP]), ", ", way(d[OC_DOCK_CLOSING])}), take};
        return true;
    }
    if (flier == OC_AUTO_OFF && whole(s.out[OC_SAS]) == OC_SAS_PORT && d[OC_DOCK_RANGE] < 5000) {
        *o = {say({"HAND" T_DOT "ON THE PORT" T_DOT, portDistance(d[OC_DOCK_GAP]), ", ", way(d[OC_DOCK_CLOSING])}), "I K in, out" T_DOT "J L left, right" T_DOT "U M up, down"};
        return true;
    }
    return false;
}

void dockLines(const Snapshot& s, std::vector<std::string>* out) {
    static const char* const LABELS[] = {"", "TO HOLD POINT", "LINING UP", "CLOSING", "CAPTURED", "DOCKED"};
    const double* d = s.dock;
    const int phase = whole(d[OC_DOCK_PHASE]);
    if (s.out[OC_CRASHED] > 0 || !(d[OC_DOCK_RANGE] < 3000 || phase != OC_DOCK_PH_NONE || d[OC_DOCK_DOCKED] > 0.5) || deckBusiness(s)) return;
    const std::string last = d[OC_DOCK_C_T] > 0 ? dockVerdict(d) : "";
    if (phase == OC_DOCK_PH_DOCKED) { out->push_back("DOCK DOCKED at the hub" + (last.empty() ? "" : ", " + last)); return; }
    out->push_back(say({"DOCK ", padEnd(pick(LABELS, phase), 15), "port ", portDistance(d[OC_DOCK_RANGE]), "   ", way(d[OC_DOCK_CLOSING])}));
    if (phase == OC_DOCK_PH_TRANSFER && d[OC_DOCK_RANGE] >= 3000) return;
    out->push_back(say({"     off right ", offset(d[OC_DOCK_OFF_Y]), "  down ", offset(d[OC_DOCK_OFF_Z]), " m   moving ", withSign(d[OC_DOCK_RATE_Y], 2), " ", withSign(d[OC_DOCK_RATE_Z], 2), " m/s"}));
    out->push_back(say({"     nose ", num(d[OC_DOCK_ANGLE_DEG], 1), T_DEG " off the axis   key ", withSign(d[OC_DOCK_ROLL_DEG], 1), T_DEG "   spin ", withSign(d[OC_DOCK_ROLL_RATE_DPS], 2), T_DEG "/s"}));
    if (!last.empty()) out->push_back("     last contact: " + last);
}

// ---- the flight home ----

std::string side(double m) {
    if (std::fabs(m) < 50) return "dead ahead";
    return distance(std::fabs(m)) + (m > 0 ? " left" : " right");
}
std::string kw(double w) { return num(w / 1000, 0) + " kW/m" T_SQ; }

bool homeStatus(const Snapshot& s, const Seat& seat, Status* o) {
    const double* r = s.ret;
    const int flier = whole(s.out[OC_AUTO]);
    const std::string take = "Space: take the controls";
    if (flier == OC_AUTO_OFF && seat.homeward) {
        const bool air = s.out[OC_AIR_LAW] > 0.5;
        static const char* const HOLDS[] = {"HOLD", "PROGRADE", "RETROGRADE", "TARGET", "PORT", "DECK"};
        *o = {say({"HAND" T_DOT, air ? "AIR LAW: pitch and bank hold" : std::string("RATE + ") + pick(HOLDS, whole(s.out[OC_SAS]))}), "Space: the crew flies home from here"};
        const std::string next = coach(s, seat.hands);
        if (!next.empty()) o->hint = next;
        return true;
    }
    if (flier != OC_AUTO_RETURN) return false;
    const std::string togo = distance(r[OC_RET_TOGO]), burn = wait(r[OC_RET_T_EVENT]);
    const std::string skip = r[OC_RET_T_EVENT] >= SKIP_UNTIL_S ? "R again: skip ahead to the burn" T_DOT : "";
    const int event = whole(r[OC_RET_EVENT]);
    switch (whole(r[OC_RET_PHASE])) {
    case OC_RET_PH_DEPART: {
        const double opening = s.out[OC_RING_RATE];
        *o = {say({"HOME" T_DOT "LEAVING THE RING" T_DOT, distance(s.out[OC_RING_RANGE]), " out", opening > 0.5 ? ", " + num(opening, 0) + " m/s" : ""}),
              seat.skipping ? "skipping ahead" T_MORE : "R again: skip ahead to the burn" T_DOT + take};
        return true;
    }
    case OC_RET_PH_WAIT:
        if (event == OC_RET_EV_LOWER) {
            *o = seat.skipping ? Status{"HOME" T_DOT "SKIPPING" T_DOT "round off in " + burn, "R again: stop skipping"} : Status{"HOME" T_DOT "ROUNDING OFF FIRST" T_DOT "in " + burn, skip + take};
            return true;
        }
        if (event != OC_RET_EV_BURN) { *o = {"HOME" T_DOT "NO PASS WITHIN REACH YET", "the crew looks again every 10 min" T_DOT + take}; return true; }
        *o = seat.skipping ? Status{"HOME" T_DOT "SKIPPING" T_DOT "the burn in " + burn, "R again: stop skipping"} : Status{"HOME" T_DOT "WAITING" T_DOT "the burn in " + burn, skip + take};
        return true;
    case OC_RET_PH_BURN: *o = {say({"HOME" T_DOT "DE-ORBIT BURN" T_DOT, num(r[OC_RET_DV], 0), " m/s"}), take}; return true;
    case OC_RET_PH_COAST: *o = {"HOME" T_DOT "FALLING TO THE AIR" T_DOT "entry in " + burn, take}; return true;
    case OC_RET_PH_ENTRY: *o = {say({"HOME" T_DOT "ENTRY" T_DOT "Mach ", num(s.out[OC_MACH], 0), T_DOT, togo, " to go"}), take}; return true;
    case OC_RET_PH_TERMINAL: *o = {say({"HOME" T_DOT "TERMINAL AREA" T_DOT, togo, " to go"}), take}; return true;
    case OC_RET_PH_APPROACH: *o = {"HOME" T_DOT "APPROACH" T_DOT "17C in " + togo, take}; return true;
    case OC_RET_PH_FLARE: *o = {"HOME" T_DOT "FLARE", ""}; return true;
    case OC_RET_PH_ROLLOUT: *o = {say({"HOME" T_DOT "ROLLOUT" T_DOT, num(s.out[OC_TAS], 0), " m/s"}), ""}; return true;
    case OC_RET_PH_STOPPED: *o = {say({"HOME" T_DOT "STOPPED ON 17C" T_DOT, distance(r[OC_RET_STOP_ALONG]), " down"}), "Backspace: start again"}; return true;
    default: return false;
    }
}

void homeLines(const Snapshot& s, std::vector<std::string>* out) {
    const double* r = s.ret;
    const int ph = whole(r[OC_RET_PHASE]), event = whole(r[OC_RET_EVENT]);
    const bool flying = ph > OC_RET_PH_NONE;
    if (!flying && !(r[OC_RET_TOUCHED] > 0)) return;
    if (flying && ph < OC_RET_PH_ROLLOUT) {
        const std::string where = ph <= OC_RET_PH_COAST ? say({"runway ", side(r[OC_RET_CROSS]), " of the pass"})
                                  : ph >= OC_RET_PH_APPROACH ? num(std::fabs(r[OC_RET_CROSS]), 1) + " m off the line" : "runway " + side(r[OC_RET_CROSS]);
        out->push_back(say({"HOME ", padStart(distance(r[OC_RET_RANGE]), 9), " to KDFW 17C   ", where, "   path to go ", distance(r[OC_RET_TOGO])}));
    }
    if (r[OC_RET_HEAT_PEAK] > 1000 || r[OC_RET_LOAD_PEAK] > 0.05) {
        out->push_back(say({"HEAT ", kw(r[OC_RET_HEAT]), r[OC_RET_HEAT] > OC_RET_HEAT_LIMIT * 0.85 ? " !" : "", " (peak ", kw(r[OC_RET_HEAT_PEAK]), ")   ", num(r[OC_RET_HEAT_LOAD] / 1e6, 0),
                            " MJ/m" T_SQ "   skin ", num(r[OC_RET_TEMP], 0), " K   LOAD ", num(r[OC_RET_LOAD], 2), " g (peak ", num(r[OC_RET_LOAD_PEAK], 2), ")"}));
    }
    if (ph == OC_RET_PH_COAST || ph == OC_RET_PH_ENTRY) {
        const double miss = r[OC_RET_MISS], bank = r[OC_RET_BANK_CMD_DEG];
        out->push_back(say({"GUIDE bank ", bank >= 0 ? "R " : "L ", num(std::fabs(bank), 0), T_DEG "   " T_ALPHA " ", num(r[OC_RET_ALPHA_CMD_DEG], 0), T_DEG "   ", std::to_string(whole(r[OC_RET_REVERSALS])),
                            " reversals   gate ", miss >= 0 ? "+" + distance(miss) : T_MINUS + distance(-miss)}));
    }
    if (ph == OC_RET_PH_WAIT && event == OC_RET_EV_LOWER)
        out->push_back(say({"PLAN first round the orbit off: ", num(r[OC_RET_DV], 0), " m/s at its lowest point in ", wait(r[OC_RET_T_EVENT]), ", then a pass"}));
    if ((ph == OC_RET_PH_WAIT || ph == OC_RET_PH_DEPART) && event == OC_RET_EV_BURN) {
        const std::string margin = r[OC_RET_SKIPPED] > 0 ? say({" (", std::to_string(whole(r[OC_RET_SKIPPED])), " short of margin)"}) : "";
        out->push_back(say({"PLAN de-orbit ", num(r[OC_RET_DV], 0), " m/s in ", wait(r[OC_RET_T_EVENT]), "   ", std::to_string(whole(r[OC_RET_PASSES])), " passes let go", margin, "   reach ", distance(r[OC_RET_REACH])}));
    }
    if (ph == OC_RET_PH_APPROACH || ph == OC_RET_PH_FLARE)
        out->push_back(say({"GLIDE ", num(std::fabs(r[OC_RET_GLIDE_DEV]), 0), " m ", r[OC_RET_GLIDE_DEV] >= 0 ? "above" : "below", " the 3" T_DEG " path"}));
    const double wind = std::hypot(r[OC_RET_WIND_E], r[OC_RET_WIND_N]);
    if (ph >= OC_RET_PH_TERMINAL && ph <= OC_RET_PH_FLARE && wind > 0.5) {
        const int from = (int)std::floor(std::fmod(std::atan2(-r[OC_RET_WIND_E], -r[OC_RET_WIND_N]) / RAD + 360, 360) + 0.5);
        out->push_back(say({"WIND ", zeros(from, 3), T_DEG " ", num(wind, 0), " m/s, as the crew reckons it from air data"}));
    }
    if (r[OC_RET_TOUCHED] > 0) {
        out->push_back(say({"DOWN ", num(r[OC_RET_TD_ALONG], 0), " m past the threshold, ", num(std::fabs(r[OC_RET_TD_OFF]), 1), " m ", r[OC_RET_TD_OFF] >= 0 ? "right" : "left", " of the line, sinking ",
                            num(r[OC_RET_TD_SINK], 2), " m/s", r[OC_RET_STOPPED] > 0 ? "   stopped at " + distance(r[OC_RET_STOP_ALONG]) : ""}));
    }
}

// ---- the flight deck ----

std::string deckVerdict(const double* d) {
    const std::string pad = padName(d[OC_DECK_TD_PAD]);
    switch (whole(d[OC_DECK_TD_VERDICT])) {
    case OC_DECK_V_LANDED: return say({"landed on ", pad, " at ", num(d[OC_DECK_TD_SINK], 2), " m/s, ", num(d[OC_DECK_TD_OFF], 1), " m from its centre"});
    case OC_DECK_V_CRASHED:
        if (d[OC_DECK_TD_SINK] > OC_DECK_CRASH_SINK) return say({"down at ", num(d[OC_DECK_TD_SINK], 1), " m/s: the legs take ", num(OC_DECK_CRASH_SINK, 0)});
        if (d[OC_DECK_TD_DRIFT] > OC_DECK_CRASH_DRIFT) return say({num(d[OC_DECK_TD_DRIFT], 1), " m/s across the deck at the touch: the gear takes ", num(OC_DECK_CRASH_DRIFT, 0)});
        if (d[OC_DECK_TD_TILT_DEG] > OC_DECK_CRASH_TILT_DEG) return num(d[OC_DECK_TD_TILT_DEG], 0) + T_DEG " off level at the touch: a wingtip met the deck";
        return "struck the deck";
    case OC_DECK_V_FIRM: return say({"a firm touchdown on ", pad, ": ", num(d[OC_DECK_TD_SINK], 2), " m/s, ", num(OC_DECK_TOL_SINK, 1), " is good"});
    case OC_DECK_V_DRIFTING: return say({"down drifting ", num(d[OC_DECK_TD_DRIFT], 2), " m/s across, ", num(OC_DECK_TOL_DRIFT, 1), " is good"});
    case OC_DECK_V_TILTED: return say({"down ", num(d[OC_DECK_TD_TILT_DEG], 1), T_DEG " off level, ", num(OC_DECK_TOL_TILT_DEG, 0), T_DEG " is good"});
    case OC_DECK_V_OFF_PAD: return say({"down ", num(d[OC_DECK_TD_OFF], 0), " m from ", pad, "'s centre, ", num(OC_DECK_TOL_OFF_M, 0), " is good"});
    default: return "";
    }
}

const char* const DECK_LABELS[] = {"", "TO HOLD POINT", "OUT", "COAST", "FINAL", "HOVER", "DESCEND", "ON DECK", "LIFT", "CLIMB", "COAST IN", "ARRIVE"};

bool deckStatus(const Snapshot& s, Status* o) {
    const double* d = s.deck;
    const char* take = "Space: take the controls";
    const int phase = whole(d[OC_DECK_PHASE]), flier = whole(s.out[OC_AUTO]);
    if (s.out[OC_CRASHED] > 0) return false;
    const std::string pad = padName(d[OC_DECK_PAD]), left = d[OC_DECK_PLAN_TIME] >= 0 ? T_DOT + num(d[OC_DECK_PLAN_TIME], 0) + " s" : "";
    const std::string swivel = "swivel " + num(d[OC_DECK_NOZZLE_DEG], 0) + T_DEG, hold = distance(s.out[OC_PORT_RANGE]) + " to the hold point";
    if (flier == OC_AUTO_DECK) {
        switch (phase) {
        case OC_DECK_PH_TRANSFER: *o = {"DECK" T_DOT + hold, take}; break;
        case OC_DECK_PH_DEPART: *o = {say({"DECK" T_DOT "OUT INTO THE RING" T_DOT, pad, left}), take}; break;
        case OC_DECK_PH_WAIT: *o = {say({"DECK" T_DOT "COAST" T_DOT, pad, left, T_DOT "the deck by at ", num(std::fabs(d[OC_DECK_ALONG]), 0), " m/s"}), take}; break;
        case OC_DECK_PH_GLIDE:
            *o = {say({"DECK" T_DOT "FINAL" T_DOT, pad, " ", distance(d[OC_DECK_S]), T_DOT, num(std::fabs(d[OC_DECK_ALONG]), 0), " m/s against the deck" T_DOT, swivel, left}), take};
            break;
        case OC_DECK_PH_HOVER: *o = {say({"DECK" T_DOT "HOVER over ", pad, T_DOT, num(d[OC_DECK_HEIGHT], 1), " m"}), take}; break;
        case OC_DECK_PH_DESCEND:
            *o = {say({"DECK" T_DOT "DESCENDING onto ", pad, T_DOT, num(d[OC_DECK_HEIGHT] - 3, 1), " m" T_DOT, num(std::fabs(d[OC_DECK_VERTICAL]), 2), " m/s"}), take};
            break;
        default: *o = {std::string("DECK" T_DOT) + pick(DECK_LABELS, phase), take}; break;
        }
        return true;
    }
    if (flier == OC_AUTO_TAKEOFF) {
        switch (phase) {
        case OC_DECK_PH_LIFT: *o = {say({"TAKE-OFF" T_DOT "LIFT" T_DOT, num(d[OC_DECK_HEIGHT], 1), " m over ", pad}), take}; break;
        case OC_DECK_PH_CLIMB: *o = {say({"TAKE-OFF" T_DOT "CLIMB" T_DOT, distance(d[OC_DECK_HEIGHT]), " over the floor" T_DOT, swivel, left}), take}; break;
        case OC_DECK_PH_COAST: *o = {say({"TAKE-OFF" T_DOT "COAST" T_DOT, hold, left}), take}; break;
        case OC_DECK_PH_ARRIVE: *o = {say({"TAKE-OFF" T_DOT "ARRIVE" T_DOT, hold, left}), take}; break;
        default: *o = {std::string("TAKE-OFF" T_DOT) + pick(DECK_LABELS, phase), take}; break;
        }
        return true;
    }
    if (phase == OC_DECK_PH_LANDED || d[OC_DECK_ON_DECK] > 0.5) {
        *o = {"ON THE DECK" + (whole(d[OC_DECK_TD_VERDICT]) != OC_DECK_V_NONE ? T_DOT + deckVerdict(d) : ""), "=: lift off" T_DOT "7: the crew takes off"};
        return true;
    }
    if (flier == OC_AUTO_OFF && whole(s.out[OC_SAS]) == OC_SAS_DECK && overDeck(s)) {
        *o = {say({"HAND" T_DOT "DECK HOLD" T_DOT, num(d[OC_DECK_HEIGHT], 1), " m over the floor" T_DOT, num(std::hypot(d[OC_DECK_ALONG], d[OC_DECK_ACROSS]), 1), " m/s" T_DOT, withSign(d[OC_DECK_VERTICAL], 1), " m/s"}),
              "W S A D fly, let go to hold" T_DOT "= " T_MINUS " climb, sink" T_DOT "Q E turn"};
        return true;
    }
    return false;
}

void deckLines(const Snapshot& s, const Seat& seat, std::vector<std::string>* out) {
    const double* d = s.deck;
    const int phase = whole(d[OC_DECK_PHASE]), flier = whole(s.out[OC_AUTO]);
    const bool crew = flier == OC_AUTO_DECK || flier == OC_AUTO_TAKEOFF, down = d[OC_DECK_ON_DECK] > 0.5;
    const bool active = crew || down || phase == OC_DECK_PH_LANDED || (whole(s.out[OC_SAS]) == OC_SAS_DECK && overDeck(s));
    if (s.out[OC_CRASHED] > 0 || !active) return;
    const char* job = (crew ? flier : seat.lastDeckCrew) == OC_AUTO_TAKEOFF ? "take-off" : "landing";
    const char* label = crew ? pick(DECK_LABELS, phase) : down ? "ON DECK" : "HOLD";
    out->push_back(say({"DECK ", padEnd(label, 15), padName(d[OC_DECK_PAD]), "  ", distance(d[OC_DECK_S]), " along the deck   ", num(d[OC_DECK_HEIGHT], 0), " m over the floor"}));
    if (phase == OC_DECK_PH_TRANSFER) return;
    out->push_back(say({"     against the deck ", withSign(d[OC_DECK_ALONG], 1), " along  ", withSign(d[OC_DECK_ACROSS], 1), " across  ", withSign(d[OC_DECK_VERTICAL], 1), " up  m/s   ", num(d[OC_DECK_APPARENT_G], 2),
                        " g   swivel ", num(d[OC_DECK_NOZZLE_DEG], 0), T_DEG}));
    out->push_back(say({"     ILS localizer ", withSign(d[OC_DECK_LOC_M], 1), " m  glide path ", withSign(d[OC_DECK_GS_M], 1), " m   FD ", withSign(d[OC_DECK_FD_ALONG], 1), " ", withSign(d[OC_DECK_FD_ACROSS], 1), " ",
                        withSign(d[OC_DECK_FD_VERTICAL], 1), " m/s"}));
    if (crew && d[OC_DECK_PLAN_TIME] >= 0)
        out->push_back(say({"     the plan: ", num(d[OC_DECK_PLAN_TIME], 0), " s left, ", num(d[OC_DECK_PLAN_DV], 0), " m/s, ", num(d[OC_DECK_PLAN_PROP], 0), " kg   ", std::to_string(whole(d[OC_DECK_PLAN_SOLVES])), " made"}));
    if (whole(d[OC_DECK_TD_VERDICT]) != OC_DECK_V_NONE) out->push_back("     last touchdown: " + deckVerdict(d));
    if (d[OC_DECK_PROP_USED] > 0) out->push_back(say({"     propellant for the ", job, " ", num(d[OC_DECK_PROP_USED], 0), " kg"}));
}

// ---- the autoland and the open Ring's air: the bridge's own words (RING_AIR_SPEC.md, 5.1) ----

const char* const AUTOLAND_LABELS[] = {"", "TO HOLD POINT", "OUT INTO THE WHEEL", "CAPTURE", "FINAL", "CONVERT", "HOVER", "DESCEND", "LANDED", "WAVE-OFF"};

std::string dots(double m, double dot, const char* over, const char* under) {
    const double n = std::fabs(m) / dot;
    return say({num(std::fabs(m), 1), " m ", m >= 0 ? over : under, " (", num(n, 1), n >= 2 ? " dots, full scale)" : " dots)"});
}

bool autolandStatus(const Snapshot& s, Status* o) {
    const double* a = s.autoland;
    if (whole(s.out[OC_AUTO]) != OC_AUTO_AUTOLAND || s.out[OC_CRASHED] > 0) return false;
    const int phase = whole(a[OC_AL_PHASE]);
    std::string line = say({"AUTOLAND" T_DOT, pick(AUTOLAND_LABELS, phase), T_DOT, padName(a[OC_AL_PAD])});
    if (phase >= OC_AL_PH_CAPTURE && phase <= OC_AL_PH_CONVERT) line += say({T_DOT, distance(a[OC_AL_TO_GO]), T_DOT, num(a[OC_AL_HEIGHT], 0), " m", a[OC_AL_TIME] > 0 ? T_DOT + num(a[OC_AL_TIME], 0) + " s" : ""});
    else if (phase >= OC_AL_PH_HOVER && phase != OC_AL_PH_LANDED) line += say({T_DOT, num(a[OC_AL_HEIGHT], 1), " m"});
    *o = {line, "Space: take the controls"};
    return true;
}

void autolandLines(const Snapshot& s, std::vector<std::string>* out) {
    const double* a = s.autoland;
    const int phase = whole(a[OC_AL_PHASE]);
    if (phase >= OC_AL_PH_CAPTURE && phase <= OC_AL_PH_CONVERT) {
        out->push_back(say({"PATH ", dots(a[OC_AL_GS_M], 5, "above", "below"), "   ", dots(a[OC_AL_LOC_M], 10, "toward +axis", "toward " T_MINUS "axis")}));
        out->push_back(say({"     speed ", num(a[OC_AL_SPEED], 1), " of ", num(a[OC_AL_SPEED_REF], 1), " m/s   sink ", num(a[OC_AL_SINK], 1), " m/s   pull ", num(a[OC_AL_PULL], 2), " g"}));
    }
    if (whole(a[OC_AL_WAVED]) != OC_AL_WO_NONE && phase == OC_AL_PH_WAVEOFF) {
        static const char* const WHY[] = {"", "off the glide path", "off the pad's line", "off the speed", "the pad is not clear"};
        out->push_back(std::string("     waved off: ") + pick(WHY, whole(a[OC_AL_WAVED])));
    }
    if (a[OC_AL_PROP_USED] > 0) out->push_back(say({"     propellant used ", num(a[OC_AL_PROP_USED], 0), " kg, ", num(a[OC_AL_PROP_NEED], 0), " still to use"}));
}

void airLines(const Snapshot& s, std::vector<std::string>* out) {
    const double* a = s.ringAir;
    if (!(a[OC_RA_OPEN] > 0.5) || !(s.out[OC_RING_RANGE] < 9000) || !(a[OC_RA_HEIGHT] < 400)) return;
    out->push_back(say({"AIR  ", num(100 * a[OC_RA_SIGMA], 0), " % at the craft, ", num(a[OC_RA_PRESSURE] / 1000, 1), " kPa   ", num(100 * a[OC_RA_NOZZLE_SIGMA], 0), " % at the nozzle, ", num(a[OC_RA_NOZZLE_HEIGHT], 0),
                        " m up", a[OC_RA_SUCK] > 0 ? "   suck-down " + num(a[OC_RA_SUCK] / 1000, 1) + " kN" : ""}));
}

void directorLine(const Snapshot& s, std::vector<std::string>* out) {
    const double* o = s.out;
    if (!(o[OC_FD_VALID] > 0.5) || whole(o[OC_AUTO]) != OC_AUTO_OFF) return;
    out->push_back(say({"FD   ", directorLabel(whole(o[OC_FD_PHASE])), "   pitch ", fixed(o[OC_FD_PITCH_DEG], 1), T_DEG "  bank ", fixed(o[OC_FD_BANK_DEG], 1), T_DEG "  hdg ", zeros(whole(o[OC_FD_HDG_DEG]) % 360, 3), T_DEG "  thrust ",
                        num(100 * o[OC_FD_THROTTLE], 0), " %"}));
}

void vectoringLine(const Snapshot& s, std::vector<std::string>* out) {
    static const char* const WHY[] = {"", "the crew is flying", "on the ground", "too little throttle", "no propellant", "the deck hold is flying", "not built yet"};
    const double* t = s.tv;
    if (!(t[OC_TV_ON] > 0.5)) return;
    if (!(t[OC_TV_FLYING] > 0.5)) { out->push_back(std::string("TV   on, not flying: ") + pick(WHY, whole(t[OC_TV_WHY]))); return; }
    out->push_back(say({"TV   attack ", num(t[OC_TV_ATTACK_DEG], 0), T_DEG "   gimbal ", withSign(t[OC_TV_GIMBAL_PITCH_DEG], 0), " ", withSign(t[OC_TV_GIMBAL_YAW_DEG], 0), T_DEG "   vortex lift burst ", num(100 * t[OC_TV_BURST], 0),
                        " %   grip ", num(100 * t[OC_TV_GRIP], 0), " %"}));
}

// ---- the walk ----

std::string spokeName(double k) { return std::to_string(whole(k) % OC_RING_SPOKES + 1); }   // 1 to 6, for people
bool carMoves(const double* w) { const int l = whole(w[OC_WALK_LIFT]); return whole(w[OC_WALK_WHERE]) == OC_WALK_IN_LIFT && (l == OC_LIFT_DOWN || l == OC_LIFT_UP); }

// the page's walk writes a true minus where its flight writes a hyphen
std::string walkSign(double v, int decimals) { return (v >= 0 ? "+" : T_MINUS) + num(std::fabs(v), decimals); }

Status walkStatus(const Snapshot& s, double warp) {
    const double* w = s.walk;
    const std::string g = num(w[OC_WALK_G], w[OC_WALK_G] < 0.1 ? 3 : 2) + " g";
    const int where = whole(w[OC_WALK_WHERE]), lift = whole(w[OC_WALK_LIFT]), use = whole(w[OC_WALK_USE]);
    Status o;
    if (w[OC_WALK_ABOARD] > 0.5) o.line = "WALK" T_DOT "BACK ABOARD";
    else if (where == OC_WALK_IN_HUB) o.line = "WALK" T_DOT "THE HUB" T_DOT + g;
    else if (where == OC_WALK_ON_FLOOR) o.line = "WALK" T_DOT "THE FLOOR" T_DOT + g;
    else if (carMoves(w)) o.line = say({"WALK" T_DOT "LIFT ", spokeName(w[OC_WALK_SPOKE]), T_DOT, lift == OC_LIFT_DOWN ? "DOWN" : "UP", T_DOT, distance(w[OC_WALK_LIFT_R]), " from the axis" T_DOT, g});
    else o.line = say({"WALK" T_DOT "LIFT ", spokeName(w[OC_WALK_SPOKE]), T_DOT "AT THE ", lift == OC_LIFT_AT_HUB ? "HUB" : "FLOOR", T_DOT, g});
    if (carMoves(w)) o.hint = std::string("holding the rail") + (warp < 10 ? T_DOT ".: time faster" : "");
    else if (use == OC_USE_HATCH) o.hint = "E: go back aboard the craft";
    else if (use == OC_USE_CALL) o.hint = "E: call the lift";
    else if (use == OC_USE_RIDE) o.hint = lift == OC_LIFT_AT_HUB ? "E: ride down to the floor" : "E: ride up to the hub";
    else o.hint = "W A S D: walk" T_DOT "the mouse: look" T_DOT "Shift: run" T_DOT "Space: jump";
    return o;
}

std::vector<std::string> walkLines(const Snapshot& s, double warp) {
    const double* w = s.walk;
    const int where = whole(w[OC_WALK_WHERE]), lift = whole(w[OC_WALK_LIFT]);
    std::string place;
    if (where == OC_WALK_IN_HUB) place = say({"the hub's lobby, ", num(w[OC_WALK_R], 0), " m from the axis"});
    else if (where == OC_WALK_IN_LIFT) place = say({"lift ", spokeName(w[OC_WALK_SPOKE]), "'s car, ", distance(w[OC_WALK_LIFT_R]), " from the axis"});
    else {
        const double sector = 2 * PI_D * OC_RING_FLOOR_M / OC_RING_SPOKES, k = std::floor(w[OC_WALK_S] / sector + 0.5), ds = w[OC_WALK_S] - k * sector;
        const std::string spoke = "spoke " + spokeName(k);
        place = say({"the floor, ", std::fabs(ds) < OC_WALK_PLAZA_M ? "at " + spoke + "'s plaza" : say({distance(std::fabs(ds)), ds > 0 ? " spinward of " : " antispinward of ", spoke}), ", c ", walkSign(w[OC_WALK_C], 0), " m"});
    }
    const double felt = std::sqrt(w[OC_WALK_FELT_S] * w[OC_WALK_FELT_S] + w[OC_WALK_FELT_C] * w[OC_WALK_FELT_C] + w[OC_WALK_FELT_H] * w[OC_WALK_FELT_H]);
    const double tilt = felt > 1e-6 ? std::acos(clamp(-w[OC_WALK_FELT_H] / felt, -1, 1)) / RAD : 0;
    const std::string pull = say({T_OMEGA T_SQ "r ", num(w[OC_WALK_CENTRIFUGAL], 3), " m/s" T_SQ});
    const bool ground = w[OC_WALK_GROUND] > 0.5;
    std::vector<std::string> out = {
        say({"WALK   T+", clockTime(w[OC_WALK_T]), "   TIME ", num(warp, 0), T_TIMES "   the ring turns once in ", num(2 * PI_D / OC_RING_SPIN, 0), " s"}),
        "PLACE  " + place,
        "WEIGHT " + (ground ? say({num(w[OC_WALK_G], 3), " g   ", pull, "   ", num(tilt, 0), T_DEG " off the floor's up"}) : "in the air   " + pull),
        say({"SPEED  ", num(w[OC_WALK_SPEED], 2), " m/s   spinward ", walkSign(w[OC_WALK_VS], 2), "   along the axis ", walkSign(w[OC_WALK_VC], 2), std::fabs(w[OC_WALK_VH]) > 0.05 ? "   up " + walkSign(w[OC_WALK_VH], 2) : ""}),
    };
    const double cs = w[OC_WALK_COR_S], ch = w[OC_WALK_COR_H], cor = std::sqrt(cs * cs + w[OC_WALK_COR_C] * w[OC_WALK_COR_C] + ch * ch);
    if (cor > 1e-4) {
        std::string how;
        if (std::fabs(ch) >= std::fabs(cs)) {
            how = ch < 0 ? "down" : "up";
            if (ground && w[OC_WALK_CENTRIFUGAL] > 0) how += say({": ", ch < 0 ? "heavier" : "lighter", " by ", num(100 * std::fabs(ch) / w[OC_WALK_CENTRIFUGAL], 1), " %"});
        } else how = cs > 0 ? "spinward" : "antispinward";
        out.push_back(say({"CORIOLIS ", num(cor, 3), " m/s" T_SQ " ", how}));
    } else out.push_back("CORIOLIS none: at rest in the ring");
    if (where == OC_WALK_IN_LIFT || lift == OC_LIFT_DOWN || lift == OC_LIFT_UP) {
        static const char* const STATES[] = {"at the hub", "going down", "at the floor", "going up"};
        out.push_back(say({"LIFT   ", spokeName(w[OC_WALK_SPOKE]), ": ", pick(STATES, lift), ", ", distance(w[OC_WALK_LIFT_R]), " from the axis, ", num(std::fabs(w[OC_WALK_LIFT_V]), 1), " m/s"}));
    }
    const auto fell = [](double ds) { return say({num(std::fabs(ds) * 1000, 0), " mm ", ds >= 0 ? "spinward" : "antispinward"}); };
    if (w[OC_WALK_JUMPS] > 0) out.push_back(say({"JUMP   ", num(w[OC_WALK_JUMP_RISE], 2), " m up, ", num(w[OC_WALK_JUMP_T], 2), " s, came down ", fell(w[OC_WALK_JUMP_DS])}));
    if (w[OC_WALK_BALL_FALLS] > 0) out.push_back(say({"BALL   fell ", num(w[OC_WALK_BALL_T], 2), " s, came down ", fell(w[OC_WALK_BALL_DS]), " of straight below"}));
    else if (whole(w[OC_WALK_BALL]) == OC_BALL_FLYING) out.push_back("BALL   falling");
    return out;
}

// ---- the flight ----

// What a pilot on the runway or near it does next, one thing at a time (hud.js, coach): the brakes, the power, the nose up at
// the speed the crew lifts it at, the gear; and on the way in the gear and the brakes. Empty where nothing is due.
std::string coach(const Snapshot& s, const Hands& hands) {
    constexpr double LIFT_MS = 95, ROLL_POWER = 0.6;
    const double *o = s.out, power = hands.throttle;
    if (o[OC_ON_GROUND] > 0.5) {
        if (hands.brake > 0 && (o[OC_TAS] < 5 || power > 0.1)) return "B: let the brakes go";   // held, the throttle alone does not move the craft
        if (power <= 0.1 && o[OC_TAS] >= 5) return hands.brake > 0 ? "" : "B: brakes, to slow down";
        if (power < ROLL_POWER) return "hold = for power";
        if (o[OC_TAS] >= LIFT_MS) return "hold S: lift the nose";
        return "Q E: keep to the centre line" T_DOT "at " + num(LIFT_MS, 0) + " m/s, S lifts the nose";
    }
    if (!(o[OC_ALT] < 3000)) return "";
    if (o[OC_GEAR] > 0.5 && o[OC_VS] > 1) return "G: gear up";
    if (o[OC_GEAR] < 0.5 && o[OC_VS] < -1 && o[OC_ALT] < 700 && o[OC_TAS] < 160) return "G: gear down";
    if (o[OC_GEAR] < 0.5 && o[OC_VS] > 1) return "fly it, or Space: the crew goes on from here";
    return "";
}

Status flightStatus(const Snapshot& s, const Seat& seat) {
    static const char* const PHASES[] = {"HOLD", "TAKE-OFF ROLL", "ROTATE", "CLIMB", "ASCENT", "INSERTION", "ORBIT"};
    static const char* const HOLDS[] = {"HOLD", "PROGRADE", "RETROGRADE", "TARGET", "PORT", "DECK"};
    const double* o = s.out;
    const int flier = whole(o[OC_AUTO]), phase = whole(o[OC_PHASE]);
    const std::string take = "Space: take the controls";
    if (o[OC_CRASHED] > 0) return {"CRASHED", "Backspace to start again"};
    if (flier == OC_AUTO_CREW) {
        if (phase == OC_PH_HOLD) return {say({"CREW" T_DOT "HOLD" T_DOT "brakes off in ", num(std::fmax(0, o[OC_WINDOW]), 0), " s"}), take + T_DOT "O: skip ahead to orbit" T_DOT "H: the keys"};
        if (phase == OC_PH_ORBIT) {
            if (inReach(s)) return {say({"CREW" T_DOT "IN ORBIT" T_DOT "the Ring ", distance(o[OC_RING_RANGE]), " ahead"}), take + T_DOT "T: the crew flies the approach"};
            return {say({"CREW" T_DOT "IN ORBIT" T_DOT "the Ring ", distance(o[OC_RING_RANGE]), " away, passing at ", num(passing(s), 0), " m/s"}),
                    "out of the approach's reach (50 km, 50 m/s)" T_DOT "R: the crew flies home"};
        }
        return {std::string("CREW" T_DOT) + pick(PHASES, phase), seat.warp > 1 || seat.skipping ? "" : take + T_DOT ".: faster"};
    }
    if (flier == OC_AUTO_APPROACH) {
        const bool there = o[OC_PORT_RANGE] < 5;
        if (there) return {say({"APPROACH" T_DOT "HOLDING ", num(OC_STANDOFF_M, 0), " m OFF THE HUB PORT"}), "P: the crew docks" T_DOT + take};
        return {say({"APPROACH" T_DOT, distance(o[OC_PORT_RANGE]), " to the hold point"}), take};
    }
    const std::string law = o[OC_AIR_LAW] > 0.5 ? "AIR LAW: pitch and bank hold" : std::string("RATE + ") + pick(HOLDS, whole(o[OC_SAS]));
    return {"HAND" T_DOT + law, flier == OC_AUTO_OFF ? coach(s, seat.hands) : ""};
}

}   // namespace

// ---- numbers ----

std::string num(double v, int decimals) {
    if (!std::isfinite(v)) return std::isnan(v) ? "NaN" : v > 0 ? "Infinity" : "-Infinity";   // as the page would print it: seen, not hidden
    // every digit the double has, and the rounding done on them: printf's own rounds a tie to even, the page's away from nought
    char all[500];
    std::snprintf(all, sizeof all, "%.80f", std::fabs(std::fabs(v) < 1e21 ? v : 1e21));
    std::string s(all);
    const size_t point = s.find_first_of(".,");
    size_t last = point + (size_t)decimals;   // the last digit kept
    const bool up = s[last + 1] >= '5';
    s.resize(decimals > 0 ? last + 1 : point);
    if (up) {
        size_t i = s.size();
        while (i > 0) {
            --i;
            if (s[i] == '.' || s[i] == ',') continue;
            if (s[i] != '9') { ++s[i]; break; }
            s[i] = '0';
            if (i == 0) s.insert(s.begin(), '1');
        }
    }
    for (char& c : s) if (c == ',') c = '.';   // whatever the machine's own habit
    return v < 0 ? "-" + s : s;
}

std::string fixed(double v, int decimals) {
    std::string s = num(v, decimals);
    return s[0] == '-' && s.find_first_of("123456789") == std::string::npos && std::isfinite(v) ? s.substr(1) : s;
}

std::string withSign(double v, int decimals) {
    const std::string s = fixed(v, decimals);
    return s[0] == '-' ? s : "+" + s;
}

std::string distance(double m) {
    const double a = std::fabs(m);
    if (a >= 1e6) return num(m / 1000, 0) + " km";
    if (a >= 1e4) return num(m / 1000, 1) + " km";
    if (a >= 1000) return num(m / 1000, 2) + " km";
    return num(m, 0) + " m";
}

std::string clockTime(double seconds) {
    const long long s = seconds > 0 ? (long long)std::floor(seconds) : 0, m = s / 60, h = m / 60;
    if (h > 0) return say({std::to_string(h), ":", zeros((int)(m % 60), 2), ":", zeros((int)(s % 60), 2)});
    return say({zeros((int)m, 2), ":", zeros((int)(s % 60), 2)});
}

std::string wait(double seconds) {
    if (!(seconds >= 0)) return T_DASH;
    const long long t = (long long)std::floor(seconds + 0.5), h = t / 3600, m = t % 3600 / 60;
    if (h > 0) return say({std::to_string(h), " h ", zeros((int)m, 2), " min"});
    if (m > 0) return say({std::to_string(m), ":", zeros((int)(t % 60), 2)});
    return std::to_string(t % 60) + " s";
}

// ---- where the craft is, as the page's rules ask it ----

double passing(const Snapshot& s) { return length(s.relative()); }
bool inReach(const Snapshot& s) { return s.out[OC_RING_RANGE] < OC_DOCK_ENGAGE_M && passing(s) < OC_DOCK_ENGAGE_SPEED; }
bool overDeck(const Snapshot& s) { return s.out[OC_RING_RANGE] < std::hypot(OC_RING_FLOOR_M + 500, OC_RING_WIDTH_M / 2 + 1500); }
bool ridingDeck(const Snapshot& s) {
    if (s.deck[OC_DECK_ON_DECK] > 0.5) return true;
    return deckBusiness(s) && s.out[OC_RING_RANGE] < OC_RET_NEAR_RING_M && passing(s) > OC_DOCK_ENGAGE_SPEED;
}

// ---- names and verdicts ----

std::string padName(double pad) { return pad >= 0 ? "pad " + std::to_string(whole(pad) + 1) : "no pad"; }

std::string contactText(const Snapshot& s) {
    if (whole(s.dock[OC_DOCK_VERDICT]) == OC_DOCK_V_CAPTURED) return say({"Captured at ", num(s.dock[OC_DOCK_C_SPEED], 2), " m/s: the latches draw the craft in"});
    return "No capture: " + dockVerdict(s.dock);
}
std::string crashText(const Snapshot& s) { return s.dock[OC_DOCK_HIT] > 0 ? "Crashed: " + hitText(s.dock) : "Crashed"; }
std::string touchdownText(const Snapshot& s) { return "Touchdown: " + deckVerdict(s.deck); }

const char* dockRefusal(int why) {
    static const char* const W[] = {"", "docked already", "crashed", "not in orbit", "more than 50 km from the Ring", "passing the Ring faster than 50 m/s"};
    return pick(W, why, "the core gave no reason");
}
const char* deckRefusal(int why) {
    static const char* const W[] = {"", "docked at the hub", "crashed", "not in orbit", "more than 50 km from the Ring", "passing the Ring faster than 50 m/s", "on the deck already", "too little propellant for it",
        "turning with the Ring but not over the deck: fly over it first", "moving along the deck too fast to stop before its end", "not on the deck, nor hovering low over it", "no plan from here"};
    return pick(W, why, "the core gave no reason");
}
const char* autolandRefusal(int why) {
    switch (why) {
    case OC_AL_NO_ROOFED: return "the Ring is roofed, and its path runs along the open band (F7 opens it, clear of the Ring)";
    case OC_AL_NO_RESERVE: return "it would land with less than 1,500 kg of propellant, too little to lift off and fly home";
    case OC_AL_NO_BUILT: return "it is not built yet";
    default: return deckRefusal(why);
    }
}
const char* deckPhaseWords(int phase) {
    static const char* const W[] = {"", "to the hold point", "out into the Ring", "coasting while the pad comes round", "on the final burn", "hovering over the pad", "descending", "on the deck", "lifting off",
        "climbing out of the Ring", "coasting in to the hold point", "stopping at the hold point"};
    return pick(W, phase, "on its way");
}
const char* dockPhaseWords(int phase) {
    static const char* const W[] = {"", "to the hold point", "lining up", "closing", "captured", "docked"};
    return pick(W, phase, "on its way");
}
const char* directorLabel(int phase) {
    static const char* const W[] = {"", "HOLD", "TAKE-OFF ROLL", "ROTATE", "CLIMB", "ASCENT", "INSERTION", "ORBIT", "LEAVING THE RING", "WAITING FOR THE PASS", "DE-ORBIT BURN", "FALLING TO THE AIR", "ENTRY", "TERMINAL AREA",
        "APPROACH", "FLARE", "ROLLOUT", "STOPPED", "CAPTURE", "FINAL", "CONVERT", "DESCEND"};
    return pick(W, phase);
}
const char* sceneName(int scene) {
    static const char* const W[] = {"on 17C", "in the air over Dallas", "on long final to 17C", "at the edge of space", "in orbit, the Ring ahead", "at the hold point off the hub's port", "in the open Ring, at the autoland's fix",
        "hovering over the deck", "on a pad", "coming home, at the edge of the air"};
    return pick(W, scene);
}

// ---- the screen ----

Status status(const Snapshot& s, const Seat& seat) {
    if (s.walking) return walkStatus(s, seat.warp);
    Status o;
    if (dockStatus(s, &o) || homeStatus(s, seat, &o) || deckStatus(s, &o) || autolandStatus(s, &o)) {}
    else o = flightStatus(s, seat);
    if (seat.warp == 0) o.hint = "paused" T_DOT ".: time runs again";
    return o;
}

std::vector<std::string> readouts(const Snapshot& s, const Seat& seat) {
    if (s.walking) return walkLines(s, seat.warp);
    const double* o = s.out;
    const std::string warp = seat.skipping ? "MAX" : seat.warp == 0 ? "0" T_TIMES " paused" : num(seat.warp, 0) + T_TIMES;
    const bool brakes = seat.hands.brake > 0 && o[OC_ON_GROUND] > 0.5 && whole(o[OC_AUTO]) == OC_AUTO_OFF;
    std::vector<std::string> out = {
        say({"T+", clockTime(o[OC_T] - 20), "   WARP ", warp, "   VIEW ", seat.view}),
        say({"ALT  ", padStart(distance(o[OC_ALT]), 9), "   VS ", withSign(o[OC_VS], 0), " m/s"}),
        say({"SPD  ", padStart(num(o[OC_TAS], 0), 5), " m/s air   M ", num(o[OC_MACH], 2), "   q ", num(o[OC_QBAR] / 1000, 1), " kPa"}),
        say({"ATT  pitch ", fixed(o[OC_PITCH_DEG], 1), T_DEG "  bank ", fixed(o[OC_ROLL_DEG], 1), T_DEG "  hdg ", [&] { std::string h = num(o[OC_HDG_DEG], 0); return h.size() < 3 ? std::string(3 - h.size(), '0') + h : h; }(), T_DEG}),
        say({"AERO " T_ALPHA " ", fixed(o[OC_ALPHA_DEG], 1), T_DEG "  " T_BETA " ", fixed(o[OC_BETA_DEG], 1), T_DEG "  ", num(o[OC_G], 2), " g"}),
        say({"ORB  ", num(o[OC_VORB], 0), " m/s   apo ", o[OC_APO] > 1e9 ? "escape" : distance(o[OC_APO]), "   peri ", o[OC_PERI] < -1e5 ? "below ground" : distance(o[OC_PERI]), "   inc ", num(o[OC_INC_DEG], 1), T_DEG}),
        say({"ENG  thrust ", num(o[OC_THROTTLE] * 100, 0), "%   propellant ", num(o[OC_PROP] / 1000, 2), " t (", num(o[OC_PROP] / PROP_FULL * 100, 0), "%)   gear ", o[OC_GEAR] > 0.5 ? "DOWN" : "up", brakes ? "   BRAKES" : ""}),
        say({"RING ", distance(o[OC_RING_RANGE]), "   ", o[OC_RING_RATE] <= 0 ? "closing " + num(-o[OC_RING_RATE], 1) : "opening " + num(o[OC_RING_RATE], 1), " m/s   rel ", num(passing(s), 1), " m/s"}),
    };
    dockLines(s, &out);
    homeLines(s, &out);
    deckLines(s, seat, &out);
    autolandLines(s, &out);
    airLines(s, &out);
    vectoringLine(s, &out);
    directorLine(s, &out);
    return out;
}

}   // namespace rtr
