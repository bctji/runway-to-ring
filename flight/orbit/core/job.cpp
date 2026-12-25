// job.cpp — see orbit_job.h: what a flight is asked, watched at each step after it has been flown. It writes nothing but s.job, and has nerve's
// chain banked when the job is over. MIT.

#include "deck_internal.h"
#include "internal.h"
#include "orbit_job.h"
#include "orbit_rig.h"
#include "sea.h"
#include "skyline.h"

#include <cmath>
#include <cstring>

namespace oc {

namespace {

double given[OC_JOB_ROWS * OC_JOB_FIELDS], out[OC_JOB_OUT_COUNT], told[OC_JOB_ROWS * 3];

const double NOWHERE = 1e8;   // a row's `from` that has not been anywhere yet
const double ROUND_TO = 1500;  // m: chosen, how much farther a gate square across the way counts
const double LINGERS = 60;    // s
const double STOOD = 0.5;     // m/s: on its wheels, and slower than this, it stands
int whole(const JobRow& r, int i) { return (int)std::lround(r.is[i]); }
bool under(double most, double v) { return most <= 0 || v <= most; }   // nought: however much

// Whether the craft is among the towers of the start point's town: over its ground and low.
bool amongTowers(const State& s) {
    const double t = timeOf(s);
    const int town = norm(s.r) - RE < 1500 ? townAbout(earthFixed(s.r, t), 0, t) : -1;
    return town >= 0 && townHome(town);
}

// Whether it flies between two of them and not over them: a tower square beside its way on either side, each wall within `most` m of it and each roof
// higher than its lowest point (skyline.h, Passing), and not at a walk.
bool betweenTowers(const State& s, double most) {
    const double t = timeOf(s);
    const V3 place = earthFixed(s.r, t), v = s.v - cross(V3{0, 0, WE}, s.r);
    const int town = norm(s.r) - RE < 1500 ? townAbout(place, 0, t) : -1;
    if (town < 0 || !townHome(town) || norm(v) < OC_NERVE_SLOW) return false;
    Posed p;
    p.at = inTown(town, place);
    p.x = alongTown(town, earthFixed(rot(s.q, {1, 0, 0}), t));
    p.y = alongTown(town, earthFixed(rot(s.q, {0, 1, 0}), t));
    p.z = alongTown(town, earthFixed(rot(s.q, {0, 0, 1}), t));
    const Passing by = passing(town, p, alongTown(town, earthFixed(v, t)), most, 0);
    return by.left >= 0 && by.right >= 0;
}

// How a row stands after this step.
void watch(const State& s, JobRow& r) {
    const JobState& k = s.job;
    const double a = r.is[OC_JOB_ROW_A], b = r.is[OC_JOB_ROW_B], c = r.is[OC_JOB_ROW_C], d = r.is[OC_JOB_ROW_D], e = r.is[OC_JOB_ROW_E], f = r.is[OC_JOB_ROW_F];
    const double t = timeOf(s);
    const auto done = [&](bool is) { if (is) r.stands = 1; };
    const auto holds = [&](bool is) { if (!is) r.stands = -1; };
    switch (whole(r, OC_JOB_ROW_WHAT)) {
    case OC_ASK_UP:
        r.got = norm(s.r) - RE;
        done(!s.onGround && r.got > a);
        break;
    case OC_ASK_PASS: {
        const V3 at = sitePos(s.r, t), up = irot(s.q, s.r * (1 / norm(s.r)));
        const double far = norm(at - V3{a, b, c}), fast = norm(s.v - cross(V3{0, 0, WE}, s.r));
        r.got = std::fmin(r.got, far);
        done(far <= d && std::fabs(up.y) >= std::sin(e * D2R) - 1e-9 && (f < 0 ? fast <= -f : fast >= f));
        break;
    }
    case OC_ASK_GATE: {
        // which side of its plane the craft is on, and by how much: from nought to the other side, and it has gone through
        const V3 at = sitePos(s.r, t) - V3{a, b, c};
        const double n = std::sin(d * D2R), m = std::cos(d * D2R), on = at.x * n + at.y * m, across = at.x * m - at.y * n;
        if (r.from * on < 0 && std::fabs(on) < 100) {
            r.got = std::hypot(across, at.z);
            done(std::fabs(across) <= e && std::fabs(at.z) <= f);
        }
        r.from = on;
        break;
    }
    case OC_ASK_ACT:
        // counted as they are called, of the size asked: the last few are kept (nerve.cpp)
        for (int i = (int)r.from; i < s.nerve.called; ++i)
            if (s.nerve.called - i <= NERVE_CALLS) {
                const NerveCall& call = s.nerve.calls[i % NERVE_CALLS];
                const int asked = (int)std::lround(a);
                if ((call.act == asked || (asked == OC_ACT_THREAD && call.act == OC_ACT_EDGE)) && under(c, call.size)) r.got += 1;   // on edge it is between two walls all the same
            }
        r.from = s.nerve.called;
        // Asked loosely (D, m), between two walls is also what anybody would call it: a tower square beside the craft's way on either side, each within
        // so far and its roof higher than the craft. Nerve's own act wants the two walls under 105 m apart and none over 60 m off, and whoever flew
        // down a street 13 m from one wall, the next tower across a car park, was told at the end that they had not been between two of the towers.
        if (d > 0 && r.got < b && std::lround(a) == OC_ACT_THREAD && betweenTowers(s, d)) r.got = b;
        done(r.got >= b);
        break;
    case OC_ASK_BANK:
        r.got = s.nerve.bank - k.bank;
        done(r.got >= a);
        break;
    case OC_ASK_CHAIN:
        if (s.nerve.ends > r.from && s.nerve.end == OC_NERVE_BANKED) r.got = std::fmax(r.got, s.nerve.endWorth);
        r.from = s.nerve.ends;
        done(r.got >= a);
        break;
    case OC_ASK_MACH:
        if (under(b, norm(s.r) - RE)) r.got = std::fmax(r.got, s.boom.machLast);
        done(r.got >= a);
        break;
    case OC_ASK_ORBIT:
        r.got = orbitOf(s).peri;
        done(r.got > a);
        break;
    case OC_ASK_DOCK:
        if (s.dock.cT == k.contactT || s.dock.verdict != OC_DOCK_V_CAPTURED) break;
        r.got = s.dock.cSpeed;
        done(under(a, s.dock.cSpeed) && under(b, s.dock.cOffset));
        break;
    case OC_ASK_LAND:
        if (!s.ret.touched || s.ret.tdTime == k.landT) break;
        r.got = s.ret.tdAlong;
        if (s.ret.stopped) r.stands = r.got >= a && r.got <= b && s.ret.tdSink <= c && std::fabs(s.ret.tdOff) <= d ? 1 : -1;   // one try: where it has stopped it stands
        break;
    case OC_ASK_PAD:
        if (s.deck.tdT == k.padT || s.deck.verdict == OC_DECK_V_CRASHED) break;
        r.got = s.deck.tdOff;
        done((a < 0 || s.deck.tdPad == (int)std::lround(a)) && under(b, s.deck.tdSink) && under(c, s.deck.tdOff));
        break;
    case OC_ASK_TIME:
        r.got = (s.n - k.began) * OC_DT;
        // a mark is met when the clock one is shown says so, and that shows whole seconds: 2:20 and some hundredths is 2:20. What loses a job is to the step.
        holds((whole(r, OC_JOB_ROW_WAY) == OC_JOB_KEPT ? std::floor(r.got + 1e-9) : r.got) <= a);
        break;
    case OC_ASK_LOAD:
        if (!s.onGround && !s.deck.onDeck) r.got = std::fmax(r.got, s.ret.load);
        holds(r.got <= a);
        break;
    case OC_ASK_HAND:
        holds(s.autoMode == OC_AUTO_OFF);
        break;
    case OC_ASK_UNSAVED:
        r.got = s.guard.saves - k.saves;
        holds(r.got <= 0);
        break;
    case OC_ASK_LEFT:
        r.got = s.prop;
        holds(r.got >= a);
        break;
    case OC_ASK_BELOW: {
        const double over = norm(s.r) - RE - groundHeight(earthFixed(s.r, t), t);
        r.got = std::fmax(r.got, over);
        r.from = over > a ? r.from + OC_DT : 0;
        holds(r.from <= b);
        break;
    }
    case OC_ASK_HOLD:
        if (norm(sitePos(s.r, t) - V3{a, b, c}) <= d && (f > 0 ? norm(s.v - cross(V3{0, 0, WE}, s.r)) <= f : s.onGround && norm(s.v - cross(V3{0, 0, WE}, s.r)) < STOOD)) r.got += OC_DT;
        done(r.got >= e - 1e-9);
        break;
    case OC_ASK_LAP: {
        const deck::Over o = deck::overOf(s.r, s.v, deck::frameAt(t));
        const bool in = o.h > 0 && o.h <= b && std::fabs(o.c) <= OC_RING_WIDTH_M / 2;
        if (in && r.from < NOWHERE) r.lap += wrap(o.th - r.from);
        r.from = in ? o.th : NOWHERE;
        r.got = std::fabs(r.lap) / (2 * PI);
        done(r.got >= a - 1e-9);
        break;
    }
    case OC_ASK_INSIDE: {
        const deck::Over o = deck::overOf(s.r, s.v, deck::frameAt(t));
        const bool in = o.h > -5 && o.h < OC_RING_FLOOR_M - OC_RING_RIM_M && std::fabs(o.c) <= OC_RING_WIDTH_M / 2;
        r.from = in ? 0 : r.from + OC_DT;
        r.got = std::fmax(r.got, r.from);
        holds(r.from <= a);
        break;
    }
    case OC_ASK_STONES: {
        int struck = 0;
        r.got = stonesPast(s, a, &struck);
        if (struck) r.stands = -1;
        else done(s.stones.n > 0 && r.got >= s.stones.n);
        break;
    }
    case OC_ASK_CREST: {
        double away, over;
        const bool there = seaCrest(s, &away, &over);
        if (there && r.from < NOWHERE && r.from > 0 && away <= 0) {
            r.got = over;
            done(under(a, over));
        }
        r.from = there ? away : NOWHERE;
        break;
    }
    case OC_ASK_ABOARD:
        r.got = s.rig.aboard;
        if (r.got >= a) r.stands = 1;
        else if (OC_RIG_CREW - s.rig.boat - s.rig.home < a) r.stands = -1;
        break;
    default: break;
    }
}

// How far off a place is to one who chooses what to do next, m: a gate that has to be gone round to counts as farther than one straight ahead.
double offTo(const State& s, V3 at, const JobRow& r) {
    const double far = norm(at - V3{r.is[OC_JOB_ROW_A], r.is[OC_JOB_ROW_B], r.is[OC_JOB_ROW_C]});
    if (whole(r, OC_JOB_ROW_WHAT) != OC_ASK_GATE) return far;
    const V3 v = alongStart(earthFixed(s.v - cross(V3{0, 0, WE}, s.r), timeOf(s)));
    const double level = std::hypot(v.x, v.y), d = r.is[OC_JOB_ROW_D] * D2R;
    return level < 1 ? far : far + ROUND_TO * (1 - std::fabs(v.x * std::sin(d) + v.y * std::cos(d)) / level);
}

// Whether what is going on is not to be cut short: the chain that ran as the last thing was done, or the craft still among the towers.
bool inTheMiddle(const State& s) {
    const JobState& k = s.job;
    if (!s.nerve.on || s.onGround || s.deck.onDeck || s.dock.held || (s.n - k.settled) * OC_DT > LINGERS) return false;
    return s.nerve.ends <= k.chains || amongTowers(s);
}

bool placed(const JobRow& r) { const int w = whole(r, OC_JOB_ROW_WHAT); return w == OC_ASK_PASS || w == OC_ASK_GATE || w == OC_ASK_HOLD; }
bool holding(const JobRow& r) { const int w = whole(r, OC_JOB_ROW_WAY); return w == OC_JOB_KEEP || w == OC_JOB_KEPT; }
// A rule that has done its work: all of the job is done, or the job has come to the stage it was to hold until.
// A MAY with a stage of its own does not count before the job is at that stage: over the crest by so little is nothing to be proud of with nobody aboard yet.
bool early(const JobState& k, const JobRow& r) { return whole(r, OC_JOB_ROW_WAY) == OC_JOB_MAY && !k.settled && k.stage < whole(r, OC_JOB_ROW_STAGE); }
bool past(const JobState& k, const JobRow& r) { const int until = whole(r, OC_JOB_ROW_STAGE); return holding(r) && (k.settled || (until > 0 && k.stage >= until)); }

int markOf(const JobState& k) {
    int more = 0;
    for (int i = 0; i < k.rows; ++i) {
        const int w = whole(k.row[i], OC_JOB_ROW_WAY);
        more += (w == OC_JOB_MAY || w == OC_JOB_KEPT) && k.row[i].stands > 0;
    }
    return 1 + (more > 2 ? 2 : more);
}

void over(State& s, int how, int why) {
    JobState& k = s.job;
    k.now = how;
    k.why = why;
    k.over = s.n;
    k.next = 0;
}

}   // namespace

void jobReset(State& s) { s.job = JobState{}; }

void jobAfterStep(State& s) {
    JobState& k = s.job;
    if (k.now != OC_JOB_ON) return;
    bool left = false;
    k.next = 0;
    double near = 1e18;
    const V3 at = sitePos(s.r, timeOf(s));
    for (int pass = 0; pass < 2; ++pass) {   // and once more if the last of a stage was done: nothing waits a step for it
        left = false;
        for (int i = 0; i < k.rows; ++i) {
            JobRow& r = k.row[i];
            const bool must = whole(r, OC_JOB_ROW_WAY) == OC_JOB_MUST;
            const int was = r.stands;
            if (must && whole(r, OC_JOB_ROW_STAGE) != k.stage) { left = left || (whole(r, OC_JOB_ROW_STAGE) > k.stage); continue; }
            if ((pass == 0 || must) && !past(k, r) && !early(k, r)) { if (holding(r) ? r.stands > 0 : r.stands == 0) watch(s, r); }
            if (r.stands != was) r.at = s.n;
            if (must && r.stands <= 0) {
                const double far = placed(r) ? offTo(s, at, r) : 1e17;
                if (far < near) { near = far; k.next = i + 1; }
            }
        }
        if (k.next || !left) break;
        ++k.stage;
    }
    if (s.crashed || s.dock.held == 2) { over(s, OC_JOB_LOST, 0); return; }
    for (int i = 0; i < k.rows; ++i) {
        const int way = whole(k.row[i], OC_JOB_ROW_WAY);
        if (k.row[i].stands < 0 && (way == OC_JOB_KEEP || way == OC_JOB_MUST)) { over(s, OC_JOB_LOST, i + 1); return; }
    }
    if (k.next || left) return;
    if (!k.settled) { k.settled = s.n; k.chains = s.nerve.ends - (s.nerve.sum > 0 ? 0 : 1); }
    if (inTheMiddle(s)) return;
    nerveBank(s);   // what is still in the air when it is done is the pilot's
    for (int i = 0; i < k.rows; ++i)   // and may be what one of the rest was waiting for
        if (k.row[i].stands == 0 && whole(k.row[i], OC_JOB_ROW_WAY) == OC_JOB_MAY) { watch(s, k.row[i]); if (k.row[i].stands) k.row[i].at = s.n; }
    over(s, OC_JOB_DONE, 0);
}

void jobWriteOut(const State& s) {
    const JobState& k = s.job;
    std::memset(out, 0, sizeof out);
    std::memset(told, 0, sizeof told);
    if (!k.now) return;
    out[OC_JOB_NOW] = k.now;
    out[OC_JOB_T] = ((k.settled ? k.settled : k.now == OC_JOB_ON ? s.n : k.over) - k.began) * OC_DT;
    out[OC_JOB_SETTLED] = k.settled > 0;
    out[OC_JOB_STAGE] = k.stage;
    out[OC_JOB_MARK] = k.now == OC_JOB_LOST ? 0 : markOf(k);
    out[OC_JOB_WHY] = k.why;
    out[OC_JOB_NEXT] = k.next;
    out[OC_JOB_BANKED] = s.nerve.bank - k.bank;
    out[OC_JOB_SAVED] = s.guard.saves - k.saves;
    out[OC_JOB_OVER_T] = k.over * OC_DT;
    for (int i = 0; i < k.rows; ++i) {
        told[3 * i] = k.row[i].stands;
        told[3 * i + 1] = k.row[i].got;
        told[3 * i + 2] = k.row[i].at * OC_DT;
    }
}

void jobHash(const State& s, unsigned& h) {
    const JobState& k = s.job;
    if (!k.now) return;
    const double v[] = {(double)k.now, (double)k.rows, (double)k.stage, (double)k.why, (double)k.next, (double)k.began, (double)k.over, (double)k.settled, (double)k.chains, k.bank, (double)k.saves, k.contactT, k.landT, k.padT};
    hashDoubles(h, v, sizeof v / sizeof v[0]);
    for (int i = 0; i < k.rows; ++i) {
        const JobRow& r = k.row[i];
        const double a[] = {(double)r.stands, r.got, r.from, r.lap, (double)r.at};
        hashDoubles(h, r.is, OC_JOB_FIELDS);
        hashDoubles(h, a, 5);
    }
}

}   // namespace oc

extern "C" {

double* oc_job_rows(void) { return oc::given; }

int oc_job(int rows) {
    using namespace oc;
    if (rows == 0) { g.job = JobState{}; writeOut(); return 1; }
    if (rows < 0 || rows > OC_JOB_ROWS) return 0;
    JobState k{};
    bool must = false;
    for (int i = 0; i < rows; ++i) {
        JobRow& r = k.row[i];
        for (int j = 0; j < OC_JOB_FIELDS; ++j) {
            r.is[j] = given[i * OC_JOB_FIELDS + j];
            if (!std::isfinite(r.is[j])) return 0;
        }
        const int what = whole(r, OC_JOB_ROW_WHAT), way = whole(r, OC_JOB_ROW_WAY), stage = whole(r, OC_JOB_ROW_STAGE);
        if (what <= OC_ASK_NONE || what >= OC_ASK_COUNT || way < OC_JOB_MUST || way > OC_JOB_KEPT || stage < 0 || stage > OC_JOB_ROWS) return 0;
        const bool rule = what == OC_ASK_TIME || what == OC_ASK_LOAD || what == OC_ASK_HAND || what == OC_ASK_UNSAVED || what == OC_ASK_LEFT || what == OC_ASK_INSIDE || what == OC_ASK_BELOW;
        if (rule != holding(r)) return 0;   // a thing to be done cannot be kept, nor a thing to be kept done
        if (what == OC_ASK_ACT && (r.is[OC_JOB_ROW_A] < 1 || r.is[OC_JOB_ROW_A] >= OC_ACT_COUNT)) return 0;
        must = must || way == OC_JOB_MUST;
        r.stands = rule ? 1 : 0;
        r.got = what == OC_ASK_PASS || what == OC_ASK_GATE ? 1e9 : 0;
        r.from = what == OC_ASK_ACT ? g.nerve.called : what == OC_ASK_CHAIN ? g.nerve.ends : what == OC_ASK_LAP || what == OC_ASK_CREST ? NOWHERE : 0;
        r.at = g.n;
    }
    if (!must) return 0;   // nothing to do is no job
    k.now = OC_JOB_ON;
    k.rows = rows;
    k.began = g.n;
    k.bank = g.nerve.bank;
    k.saves = g.guard.saves;
    k.contactT = g.dock.cT;
    k.landT = g.ret.touched ? g.ret.tdTime : -1;
    k.padT = g.deck.tdT;
    k.stage = 1 << 30;
    for (int i = 0; i < rows; ++i)
        if (whole(k.row[i], OC_JOB_ROW_WAY) == OC_JOB_MUST && whole(k.row[i], OC_JOB_ROW_STAGE) < k.stage) k.stage = whole(k.row[i], OC_JOB_ROW_STAGE);
    g.job = k;
    writeOut();
    return 1;
}

const double* oc_job_out(void) { return oc::out; }
int oc_job_out_len(void) { return OC_JOB_OUT_COUNT; }
const double* oc_job_rows_out(void) { return oc::told; }
int oc_job_rows_out_len(void) { return OC_JOB_ROWS * 3; }

}   // extern "C"
