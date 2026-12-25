// rendezvous.cpp — the crew's rendezvous (orbit_rendezvous.h): from any orbit that keeps clear of the air to the
// Ring, wherever on its own orbit the Ring is.
//
// The method. Two classical problems, each solved afresh from the craft's state:
//   Kepler's: where the craft, left alone, is at a later time (universal variables and Stumpff's functions, as
//             in Bate, Mueller and White, and Battin).
//   Lambert's: the path that joins two places in a given time, after none or several whole turns about the
//             Earth (Izzo's formulation, 2015: one unknown x, the time of flight as a function of it after
//             Lancaster and Blanchard, and Householder's iteration; written here from the paper's equations.
//             docs/provenance.md, 1h).
// A plan is two times: when to leave the orbit the craft is in (t1, now or after a wait in it) and when to be
// abeam the Ring (t2); with them a number of whole turns on the way. Its cost is the two changes of velocity
// Lambert's problem gives, and a price on the time. Phasing orbits, transfers between heights, eccentric orbits
// and the Ring's plane are not cases of their own: each is where the cheapest pair of times happens to lie
// (a plane is changed where the two cross, because leaving from there the transfer is in the Ring's plane already).
//
// The search goes through a grid of the two times a few pairs a step (so that a step never waits for it), keeps
// the best for each number of turns, makes those exact by a pattern search, and takes the best in place of the
// appointment it has only if it is better by a margin. The appointment's own cost is worked out again from where
// the craft is each step.
//
// The flying is the velocity still to gain: Lambert's problem from where the craft is now to the appointment,
// less the velocity it has. The drive burns along it until it is gone; the small thrusters take up what is left,
// and whatever the burn or a person got wrong shows there and is flown out. (Battin's velocity-to-be-gained
// steering, as the Apollo guidance flew its Lambert burns.)
//
// Nothing here writes where the craft is. MIT.

#include "rendezvous.h"

#include <cmath>
#include <cstring>

namespace oc {

long long rdvSolves = 0;

void approach(State& s, const Local& L, double* throttle);   // orbit_core.cpp: the crew's approach to the hold point, a step's commands

namespace {

double out[OC_RDV_COUNT];

const double VE = ISP * G0;
const double LEAD = 90;            // s: no plan asks for a burn sooner than this from when it is looked at: time to turn the nose
const double TOF_LEAST = 240;      // s: the shortest transfer looked at
const int K_MOST = 10;             // the most whole turns
const int SLOTS = 2 * (K_MOST + 1);
const double PERIOD_LOW = 5200, PERIOD_HIGH = 13000;   // s: a transfer's period, roughly, outside which it is not worth solving (a round orbit at 170 km has 5,270 s)
const double FAR = 1e7;            // what sets the plans that spend the flight home's propellant, and those out of reach, above the rest
const double NONE = 1e30;
const double SIN_PLAN = 0.20;      // the least sine of the angle between the two places: nearer to in line with the Earth's centre, the path's plane is anybody's
const double SIN_TRIM = 0.20, SIN_BURN = 0.10;   // and the least at which the velocity to gain is believed: to begin on, and to carry a burn through.
                                                 // (Nearer, a hundred metres out of the path's plane ask for metres a second, and a burn that chased them once spent 380 kg.)
const double TRIM_MOST = 2.0;      // m/s: what the small thrusters take; more is the drive's
const double BURNT = 0.5;          // m/s still to gain at which the drive is shut
const double TRIM_DEAD = 0.02;     // m/s the thrusters leave
const double BETTER = 10.0, BETTER_SHARE = 0.10;   // m/s, and the share of the appointment's cost, by which another must be better
const double BRAKE_SHARE = 0.5;    // of the drive's most: the stop is begun where this would do it
const double STOPPED = 1.5;        // m/s past the Ring at which the stop is done
const double THRUSTERS_STOP = 40;  // m/s past the Ring that the approach's thrusters are left to stop, which is the most the approach itself closes at; more is
                                   // the drive's, and in the plan's propellant. (At 40 the approach can be asked for from 27 km in: its rule counts the speed in
                                   // the frame turning with the Ring's orbit, which out there is 1.1 m/s more for each km.)
const int FIRST_PAIRS = 8, PAIRS = 1;   // pairs of times looked at each step: until it has a plan, and after

double tb(double dv, double mass) { return mass * (1 - std::exp(-dv / VE)) / (T_MAX / VE); }   // s at full thrust

// ---- Kepler's problem ---------------------------------------------------------------------------

void stumpff(double z, double* C, double* S) {
    if (z > 1e-6) { const double q = std::sqrt(z); *C = (1 - std::cos(q)) / z; *S = (q - std::sin(q)) / (q * q * q); }
    else if (z < -1e-6) { const double q = std::sqrt(-z); *C = (std::cosh(q) - 1) / (-z); *S = (std::sinh(q) - q) / (q * q * q); }
    else { *C = 0.5 - z / 24; *S = 1.0 / 6 - z / 120; }
}

}   // namespace

bool rdvKepler(V3 r0, V3 v0, double dt, V3* r, V3* v) {
    const double r0m = norm(r0), sm = std::sqrt(MU), vr0 = dot(r0, v0) / r0m, alpha = 2 / r0m - dot(v0, v0) / MU;   // alpha: 1 / a
    // The universal anomaly chi: F rises with it all the way (its slope is the distance from the Earth's centre), so
    // Newton's step is kept between a chi that is too small and one that is too large, and halved into them when it
    // would leave: on a long thin ellipse the plain step can throw it across several turns.
    double C = 0.5, S = 1.0 / 6, z = 0;
    auto F = [&](double chi, double* slope) {
        z = alpha * chi * chi;
        stumpff(z, &C, &S);
        *slope = r0m * vr0 / sm * chi * (1 - z * S) + (1 - alpha * r0m) * chi * chi * C + r0m;
        return r0m * vr0 / sm * chi * chi * C + (1 - alpha * r0m) * chi * chi * chi * S + r0m * chi - sm * dt;
    };
    double lo = 0, hi = sm * std::fabs(alpha) * dt + 1, slope;
    if (dt < 0) return false;
    for (int i = 0; i < 60 && F(hi, &slope) < 0; ++i) { lo = hi; hi *= 2; }
    double chi = std::fmin(hi, std::fmax(lo, sm * std::fabs(alpha) * dt));
    bool settled = false;
    for (int i = 0; i < 100; ++i) {
        const double f = F(chi, &slope);
        if (f > 0) hi = chi; else lo = chi;
        double next = chi - f / slope;
        if (!(next > lo && next < hi)) next = 0.5 * (lo + hi);
        const double d = next - chi;
        chi = next;
        if (std::fabs(d) < 1e-10 * std::fmax(1.0, std::fabs(chi)) || hi - lo < 1e-10 * std::fmax(1.0, hi)) { settled = true; break; }
    }
    z = alpha * chi * chi;
    stumpff(z, &C, &S);
    const double f = 1 - chi * chi / r0m * C, gg = dt - chi * chi * chi * S / sm;
    *r = r0 * f + v0 * gg;
    const double rm = norm(*r);
    const double fd = sm / (rm * r0m) * (z * S - 1) * chi, gd = 1 - chi * chi / rm * C;
    *v = r0 * fd + v0 * gd;
    return settled && std::isfinite(rm);
}

// ---- Lambert's problem --------------------------------------------------------------------------

namespace {

// The two places and the time, made ready: Izzo's lambda and T, and the unit vectors along and across each place.
struct Chord {
    bool ok;
    double lam, T, r1, r2, c, s, sine, angle;   // sine, angle: of the turn from the one place to the other, the way asked
    V3 ir1, ir2, it1, it2;
};

Chord chordOf(V3 r1, V3 r2, double tof, V3 sense) {
    Chord g{};
    g.r1 = norm(r1); g.r2 = norm(r2);
    g.ir1 = r1 * (1 / g.r1); g.ir2 = r2 * (1 / g.r2);
    const V3 h = cross(g.ir1, g.ir2);
    g.sine = norm(h);
    g.c = norm(r2 - r1);
    g.s = 0.5 * (g.r1 + g.r2 + g.c);
    if (!(tof > 0) || g.sine < 1e-3) return g;
    V3 ih = h * (1 / g.sine);
    g.lam = std::sqrt(std::fmax(0.0, 1 - g.c / g.s));
    g.angle = std::acos(clampd(dot(g.ir1, g.ir2), -1, 1));
    if (dot(ih, sense) < 0) {   // the long way round
        g.lam = -g.lam;
        g.it1 = cross(g.ir1, ih); g.it2 = cross(g.ir2, ih);
        g.angle = 2 * PI - g.angle;
    } else {
        g.it1 = cross(ih, g.ir1); g.it2 = cross(ih, g.ir2);
    }
    g.T = std::sqrt(2 * MU / (g.s * g.s * g.s)) * tof;
    g.ok = true;
    return g;
}

// The time of flight, in Izzo's units, for x after N whole turns: by Battin's series next to the parabola, by
// Lancaster and Blanchard's expression elsewhere.
double timeFor(double x, double lam, int N) {
    const double K = lam * lam, E = x * x - 1, rho = std::fabs(E), z = std::sqrt(1 + K * E);
    if (std::fabs(x - 1) < 0.01) {
        const double eta = z - lam * x, S1 = 0.5 * (1 - lam - x * eta);
        double sj = 1, cj = 1;   // the hypergeometric series F(3, 1; 5/2; S1)
        for (int j = 0; j < 80; ++j) {
            cj *= (3.0 + j) * (1.0 + j) / (2.5 + j) * S1 / (j + 1);
            sj += cj;
            if (std::fabs(cj) < 1e-14) break;
        }
        return (eta * eta * eta * (4.0 / 3) * sj + 4 * lam * eta) / 2 + N * PI / std::pow(rho, 1.5);
    }
    const double y = std::sqrt(rho), gg = x * z - lam * E;
    double d;
    if (E < 0) d = N * PI + std::acos(clampd(gg, -1, 1));
    else d = std::log(y * (z - lam * x) + gg);
    return (x - lam * z - d / y) / E;
}

// x for the chord's time after N whole turns, by the way asked; false where there is none short of a parabola.
bool xFor(const Chord& g, int N, int way, double* xOut) {
    const double lam = g.lam, T = g.T, l2 = lam * lam, l3 = l2 * lam;
    double x;
    if (N == 0) {
        const double T00 = std::acos(lam) + lam * std::sqrt(1 - l2), T1 = 2.0 / 3 * (1 - l3);
        if (T >= T00) x = -(T - T00) / (T - T00 + 4);
        else if (T <= T1) return false;   // a hyperbola: nothing a rendezvous wants
        else x = std::pow(T / T00, 0.69314718055994529 / std::log(T1 / T00)) - 1;
    } else if (way == 0) {
        const double q = std::pow((N * PI + PI) / (8 * T), 2.0 / 3);
        x = (q - 1) / (q + 1);
    } else {
        const double q = std::pow(8 * T / (N * PI), 2.0 / 3);
        x = (q - 1) / (q + 1);
    }
    for (int i = 0; i < 20; ++i) {
        const double t = timeFor(x, lam, N), delta = t - T;
        const double u = 1 - x * x, y = std::sqrt(1 - l2 * u), y3 = y * y * y;
        const double d1 = (3 * t * x - 2 + 2 * l3 * x / y) / u;
        const double d2 = (3 * t + 5 * x * d1 + 2 * (1 - l2) * l3 / y3) / u;
        const double d3 = (7 * x * d2 + 8 * d1 - 6 * (1 - l2) * l2 * l3 * x / (y3 * y * y)) / u;
        const double xn = x - delta * (d1 * d1 - delta * d2 / 2) / (d1 * (d1 * d1 - delta * d2) + d3 * delta * delta / 6);
        if (!std::isfinite(xn) || xn <= -0.9999 || xn >= 0.99) return false;
        const double moved = std::fabs(xn - x);
        x = xn;
        if (moved < 1e-13) break;
    }
    if (std::fabs(timeFor(x, lam, N) - T) > 1e-9 * std::fmax(1.0, T)) return false;
    *xOut = x;
    return true;
}

bool lambertOn(const Chord& g, int N, int way, V3* v1, V3* v2) {
    ++rdvSolves;
    double x;
    if (!g.ok || N < 0 || (N > 0 && g.T < N * PI) || !xFor(g, N, way, &x)) return false;
    const double lam = g.lam, gamma = std::sqrt(MU * g.s / 2), rho = (g.r1 - g.r2) / g.c, sigma = std::sqrt(std::fmax(0.0, 1 - rho * rho));
    const double y = std::sqrt(1 - lam * lam * (1 - x * x));
    const double vr1 = gamma * ((lam * y - x) - rho * (lam * y + x)) / g.r1, vr2 = -gamma * ((lam * y - x) + rho * (lam * y + x)) / g.r2;
    const double vt = gamma * sigma * (y + lam * x);
    *v1 = g.ir1 * vr1 + g.it1 * (vt / g.r1);
    *v2 = g.ir2 * vr2 + g.it2 * (vt / g.r2);
    return true;
}

}   // namespace

bool rdvLambert(V3 r1, V3 r2, double tof, V3 sense, int k, int way, V3* v1, V3* v2) {
    return lambertOn(chordOf(r1, r2, tof, sense), k, way, v1, v2);
}

// ---- a plan's cost ------------------------------------------------------------------------------

namespace {

// Whether the path from r1, leaving at v1, to r2, coming at v2, after k whole turns keeps over the floor.
bool overFloor(V3 r1, V3 v1, V3 r2, V3 v2, int k) {
    const double r = norm(r1), v2m = dot(v1, v1), energy = v2m / 2 - MU / r;
    if (energy >= 0) return false;
    const V3 h = cross(r1, v1);
    const double a = -MU / (2 * energy), e = std::sqrt(std::fmax(0.0, 1 + 2 * energy * dot(h, h) / (MU * MU)));
    if (a * (1 - e) >= RE + OC_RDV_FLOOR_M) return true;
    if (k > 0) return false;
    // less than a turn: it is under the floor only if the lowest point lies on the way
    const V3 ev = (r1 * (v2m - MU / r) - v1 * dot(r1, v1)) * (1 / MU), ih = unit(h);
    double nu1 = std::atan2(dot(cross(ev, r1), ih), dot(ev, r1)), nu2 = std::atan2(dot(cross(ev, r2), ih), dot(ev, r2));
    if (nu1 < 0) nu1 += 2 * PI;
    if (nu2 < 0) nu2 += 2 * PI;
    (void)v2;
    return nu2 >= nu1 && std::fmin(r, norm(r2)) >= RE + OC_RDV_FLOOR_M;
}

double priceOf(const State& s) { return (s.rdv.priced ? s.rdv.price : OC_RDV_PRICE) / 3600; }   // m/s a second
double dvHave(const State& s) { return s.prop > OC_RDV_HOME_KG ? VE * std::log((M_DRY + s.prop) / (M_DRY + OC_RDV_HOME_KG)) : 0; }
double dvAll(const State& s) { return 0.98 * VE * std::log((M_DRY + s.prop) / M_DRY); }

// What changes of velocity dv, and an arrival after wait s, are worth: 0 within reach, FAR spending the flight
// home's propellant, 2 FAR out of reach, and on that the m/s and the price of the time.
double worth(const State& s, double dv, double wait) {
    const int tier = dv <= dvHave(s) ? 0 : dv <= dvAll(s) ? 1 : 2;
    return tier * FAR + dv + priceOf(s) * wait;
}
int reachOf(double cost) { return cost < FAR ? OC_RDV_REACH_YES : cost < 2 * FAR ? OC_RDV_REACH_NO_HOME : OC_RDV_REACH_NO; }

struct Sol { bool ok; V3 dv1, v2rel; double m1, m2, cost; };

// The plan p from the craft as it is: leaving at `leave` (now, or later after a wait in the orbit it has), by
// k whole turns and the way given. cost is counted from `since`.
Sol solve(const State& s, double now, double since, double leave, double t2, int k, int way, V3 off) {
    Sol o{};
    V3 r1 = s.r, v1 = s.v, va, vb;
    if (leave > now && !rdvKepler(s.r, s.v, leave - now, &r1, &v1)) return o;
    const V3 r2 = ringPos(t2) + off * OC_RDV_ABEAM_M;
    const Chord g = chordOf(r1, r2, t2 - std::fmax(leave, now), ring.normal);
    if (!lambertOn(g, k, way, &va, &vb) || !overFloor(r1, va, r2, vb, k)) return o;
    o.dv1 = va - v1;
    o.v2rel = vb - ringVel(t2);
    o.m1 = norm(o.dv1); o.m2 = norm(o.v2rel);
    o.cost = worth(s, o.m1 + o.m2, t2 - since);
    o.ok = true;
    return o;
}

// Where abeam the Ring a craft coming at it with velocity v past it should stop: square to its way, toward the
// port's side of the Ring, from which the approach goes straight to the hold point.
V3 abeam(V3 vrel) {
    const V3 u = unit(vrel);
    V3 w = ring.axis * -1.0 + u * dot(ring.axis, u);
    if (norm(w) < 0.3) w = ring.normal - u * dot(ring.normal, u);
    return unit(w);
}

// ---- the search ---------------------------------------------------------------------------------

double periodOf(const State& s) {
    const Orbit o = orbitOf(s);
    return o.a > 0 ? 2 * PI * std::sqrt(o.a * o.a * o.a / MU) : 2 * PI / ring.rate;
}

void searchAnew(const State& s, RdvState& K) {
    K.stage = 0;
    K.i1 = K.i2 = K.slot = 0;
    K.from = timeOf(s);
    K.step1 = periodOf(s) / 12;
    K.step2 = 2 * PI / ring.rate / 16;
    for (int i = 0; i < SLOTS; ++i) { K.best[i] = RdvPlan{}; K.best[i].cost = NONE; }
}

// One pair of times: every number of turns that could be worth it, both ways, into the best of each.
void lookAt(const State& s, RdvState& K, double now, double t1, double t2) {
    V3 r1, v1;
    if (!rdvKepler(s.r, s.v, t1 - now, &r1, &v1)) return;
    const V3 r2 = ringPos(t2), vT = ringVel(t2);
    const double tof = t2 - t1;
    const Chord g = chordOf(r1, r2, tof, ring.normal);
    if (!g.ok || g.sine < SIN_PLAN) return;
    for (int k = 0; k <= K_MOST; ++k) {
        const double period = tof / (k + g.angle / (2 * PI));
        if (period < PERIOD_LOW) break;
        if (period > PERIOD_HIGH) continue;
        for (int way = 0; way < (k ? 2 : 1); ++way) {
            V3 va, vb;
            if (!lambertOn(g, k, way, &va, &vb) || !overFloor(r1, va, r2, vb, k)) continue;
            const double m1 = norm(va - v1), m2 = norm(vb - vT), cost = worth(s, m1 + m2, t2 - K.from);
            RdvPlan& b = K.best[2 * k + way];
            if (cost < b.cost) b = RdvPlan{1, t1, t2, k, way, {0, 0, 0}, m1, m2, cost};
        }
    }
}

// A plan's two times moved, by a pattern search, to where its cost is least. Its cost is counted from `since`.
void exact(const State& s, double now, double since, RdvPlan& p, double d1, double d2) {
    static const int MOVES[6][2] = {{1, 0}, {-1, 0}, {0, 1}, {0, -1}, {1, 1}, {-1, -1}};
    const Sol at = solve(s, now, since, p.t1, p.t2, p.k, p.way, p.off);
    if (!at.ok) { p.valid = 0; p.cost = NONE; return; }
    p.dv1 = at.m1; p.dv2 = at.m2; p.cost = at.cost;
    for (int n = 0; n < 60 && (d1 > 1 || d2 > 1); ++n) {
        int took = -1;
        Sol bestSol{};
        double bestCost = p.cost - 1e-3;
        for (int m = 0; m < 6; ++m) {
            const double t1 = p.t1 + MOVES[m][0] * d1, t2 = p.t2 + MOVES[m][1] * d2;
            if (t1 < now + LEAD || t2 - t1 < TOF_LEAST || t2 - now > OC_RDV_LONGEST_S) continue;
            const Sol o = solve(s, now, since, t1, t2, p.k, p.way, p.off);
            if (o.ok && o.cost < bestCost) { bestCost = o.cost; bestSol = o; took = m; }
        }
        if (took < 0) { d1 /= 2; d2 /= 2; continue; }
        p.t1 += MOVES[took][0] * d1; p.t2 += MOVES[took][1] * d2;
        p.dv1 = bestSol.m1; p.dv2 = bestSol.m2; p.cost = bestSol.cost;
    }
}

// What the appointment asks of a craft that has left, or is due to: the velocity still to gain now. Which of the
// paths there are to it is the craft's own changes as it goes: the whole turns left go down by one each time it
// passes under where the appointment is, and of the two ways with whole turns the path it is on is now the one
// and now the other (they are one path where the time is the least there is for those turns, and a path can be
// carried through that). So all four are solved, and a craft on its way is on the one that asks next to nothing
// of it; while none does, in the burn out of its orbit, it keeps to the plan's. (Kept to the plan's turns and way
// alone, a craft half a turn into its transfer was once asked for the other path, and burned 500 kg chasing it.)
Sol solveNow(const State& s, double now, RdvPlan& p) {
    Sol own = solve(s, now, now, now, p.t2, p.k, p.way, p.off), least = own;
    if (own.ok && own.m1 < BURNT) return own;   // on its way, and on this one
    int k = p.k, way = p.way;
    for (int i = 1; i < 4; ++i) {
        const int ki = p.k - (i >> 1), wi = i & 1 ? 1 - p.way : p.way;
        if (ki < 0 || (ki == 0 && wi == 1)) continue;
        const Sol a = solve(s, now, now, now, p.t2, ki, wi, p.off);
        if (a.ok && (!least.ok || a.m1 < least.m1)) { least = a; k = ki; way = wi; }
    }
    if (own.ok && !(least.m1 < TRIM_MOST && least.m1 < 0.5 * own.m1)) return own;
    p.k = k; p.way = way;
    return least;
}

double sineNow(const State& s, const RdvPlan& p) {
    return norm(cross(unit(s.r), unit(ringPos(p.t2) + p.off * OC_RDV_ABEAM_M)));
}

// The appointment has left, or is due to leave, the orbit it was made in.
bool due(const State& s, const RdvState& K, double now) {
    return K.burning || now >= K.plan.t1 - 0.5 * tb(K.plan.dv1, M_DRY + s.prop);
}

// The choice: the best found against the appointment there is, each as it is worth from here.
void choose(const State& s, RdvState& K, double now) {
    RdvPlan best{};
    best.cost = NONE;
    for (int i = 0; i < SLOTS; ++i) {
        RdvPlan& b = K.best[i];
        if (!b.valid || b.t1 < now + LEAD) continue;
        const Sol o = solve(s, now, now, b.t1, b.t2, b.k, b.way, b.off);
        if (o.ok && o.cost < best.cost) { best = b; best.dv1 = o.m1; best.dv2 = o.m2; best.cost = o.cost; }
    }
    RdvPlan& p = K.plan;
    double has = NONE;
    if (p.valid) {
        if (due(s, K, now)) {
            RdvPlan q = p;
            const Sol o = sineNow(s, p) >= SIN_BURN ? solveNow(s, now, q) : Sol{};
            has = o.ok ? o.cost : sineNow(s, p) >= SIN_BURN ? NONE : p.cost;   // passing under the appointment it is not weighed: it stands
        } else {
            exact(s, now, now, p, K.step1 / 8, K.step2 / 8);
            has = p.valid ? p.cost : NONE;
        }
    }
    // The best found was weighed as stopping at the Ring's centre: before it is set against the appointment it is given
    // its place abeam, and its two times are made exact for that place. (Weighed without, one that the floor held cost
    // 135 m/s less than the same appointment kept, and took its place at every look.)
    if (best.cost < NONE) {
        const Sol o = solve(s, now, now, best.t1, best.t2, best.k, best.way, {0, 0, 0});
        best.cost = NONE;
        if (o.ok) {
            best.off = abeam(o.v2rel);
            exact(s, now, now, best, K.step1 / 4, K.step2 / 4);
        }
    }
    const double margin = has < NONE ? std::fmax(BETTER, BETTER_SHARE * std::fmod(has, FAR)) : 0;
    if (best.valid && best.cost < NONE && (!p.valid || best.cost + margin < has)) {
        if (p.valid) ++K.changes;
        p = best;
        K.burning = 0;
    }
    K.reach = p.valid ? reachOf(p.cost) : OC_RDV_REACH_NO;
    ++K.looked;
    searchAnew(s, K);
}

void search(const State& s, RdvState& K, double now) {
    if (K.stage == 0) {
        // the least any plan found so far costs, as the grid counts it: a pair that the price of its time alone puts over that is not looked at
        double least = NONE;
        for (int i = 0; i < SLOTS; ++i) least = std::fmin(least, K.best[i].cost);
        const int n1 = (int)(OC_RDV_LONGEST_S / K.step1);
        for (int n = K.looked ? PAIRS : FIRST_PAIRS; n > 0 && K.stage == 0; --n) {
            const double t1 = K.from + LEAD + K.i1 * K.step1, t2 = t1 + TOF_LEAST + K.i2 * K.step2;
            const double price = priceOf(s);
            if (K.i1 >= n1 || t1 - K.from > OC_RDV_LONGEST_S - TOF_LEAST || price * (t1 + TOF_LEAST - K.from) > least) { K.stage = 1; K.slot = 0; break; }
            if (t1 < now + LEAD) { ++K.i1; K.i2 = 0; ++n; continue; }
            if (t2 - K.from > OC_RDV_LONGEST_S || price * (t2 - K.from) > least) { ++K.i1; K.i2 = 0; ++n; continue; }
            lookAt(s, K, now, t1, t2);
            ++K.i2;
        }
    } else if (K.stage == 1) {
        while (K.slot < SLOTS && !K.best[K.slot].valid) ++K.slot;
        if (K.slot < SLOTS) {
            RdvPlan& b = K.best[K.slot];
            if (b.t1 < now + LEAD) b.valid = 0;
            else exact(s, now, K.from, b, K.step1 / 2, K.step2 / 2);
            ++K.slot;
        } else K.stage = 2;
    } else choose(s, K, now);
}

// Where the approach may be asked for (oc_auto's own rule for it).
bool approachCan(const State& s) {
    if (!ring.valid) return false;
    const double t = timeOf(s);
    const V3 d = s.r - ringPos(t), passing = s.v - ringVel(t) - cross(ring.normal * ring.rate, d);
    return orbitOf(s).peri >= 150000 && norm(d) <= OC_DOCK_ENGAGE_M && norm(passing) <= OC_DOCK_ENGAGE_SPEED;
}

}   // namespace

// ---- the law ------------------------------------------------------------------------------------

int rdvRefusal(const State& s) {
    if (s.crashed) return OC_RDV_NO_CRASHED;
    if (s.dock.held || s.deck.onDeck || s.onGround) return OC_RDV_NO_HELD;
    const Orbit o = orbitOf(s);
    if (!ring.valid || !(o.a > 0) || o.peri < 150000) return OC_RDV_NO_LOW;
    return OC_RDV_NO_NONE;
}

void rdvBegin(State& s) {
    RdvState& K = s.rdv;
    const int priced = K.priced;
    const double price = K.price;
    K = RdvState{};
    K.priced = priced;
    K.price = price;
    K.flown = 1;
    K.phase = OC_RDV_PH_SEARCH;
    K.nose = unit(s.v);
    searchAnew(s, K);
}

void rdvCrew(State& s, const Local& L, double* throttle) {
    RdvState& K = s.rdv;
    RdvPlan& p = K.plan;
    const double now = timeOf(s), mass = M_DRY + s.prop, aMax = T_MAX / mass;
    *throttle = 0;
    s.brake = 0;
    s.steer = 0;
    K.vgo = K.throttle = K.tBurn = K.burnS = 0;

    // Within the approach's reach, with no stop by the drive still to come or in hand: the approach has it from here.
    if (!K.braking && approachCan(s) && !(p.valid && now > p.t1 && now < p.t2 + 60 && p.dv2 > THRUSTERS_STOP)) {
        K.phase = OC_RDV_PH_ARRIVED;
        K.burning = 0;
        s.autoMode = OC_AUTO_APPROACH;
        K.nose = unit(ringPos(now) - s.r);
        approach(s, L, throttle);
        return;
    }
    // Out of orbit (a person has flown it there): nothing to plan from. The nose along the way it goes.
    if (rdvRefusal(s)) {
        K.phase = OC_RDV_PH_NO_WAY;
        K.reach = OC_RDV_REACH_NO;
        p.valid = 0;
        K.burning = K.braking = 0;
        K.nose = unit(s.v);
        rateLoop(s, L, point(s, L, K.nose, 1.0, 0.15));
        return;
    }
    const V3 xb = rot(s.q, {1, 0, 0});

    // The stop by the Ring.
    if (p.valid && K.reach != OC_RDV_REACH_NO && now > p.t1) {
        const V3 vr = s.v - ringVel(now), to = ringPos(now) + p.off * OC_RDV_ABEAM_M - s.r;
        const double speed = norm(vr), range = norm(to), closing = range > 1 ? dot(vr, to) / range : 0;
        if (!K.braking && p.t2 - now < 900 && closing > 3 && range <= closing * closing / (2 * BRAKE_SHARE * aMax) + 4 * closing + 200) K.braking = 1;
        if (K.braking) {
            K.phase = OC_RDV_PH_BRAKE;
            K.burning = 0;
            if (speed < STOPPED) {   // done: the approach takes it at the next step, or it is planned from here
                K.braking = 0;
                p.valid = 0;
                K.looked = 0;
                searchAnew(s, K);
                rateLoop(s, L, point(s, L, K.nose, 1.0, 0.15));
                return;
            }
            const V3 dir = vr * (-1 / speed);
            const double along = dot(to, vr) / speed, need = along > 30 ? speed * speed / (2 * along) : aMax;
            if (dot(xb, dir) > std::cos(10 * D2R)) *throttle = clampd(need / aMax, 0.05, 1.0);
            K.nose = dir;
            K.vgo = speed;
            K.throttle = *throttle;
            K.burnS = tb(speed, mass);
            p.dv1 = 0; p.dv2 = speed;
            rateLoop(s, L, point(s, L, dir, 1.5, 0.3));
            return;
        }
    }

    if (!(K.burning && s.thr > 0.01)) search(s, K, now);   // not while the drive is lit for a burn: a plan is not changed in the middle of one

    if (!p.valid || K.reach == OC_RDV_REACH_NO) {
        K.phase = K.looked ? OC_RDV_PH_NO_WAY : OC_RDV_PH_SEARCH;
        K.burning = 0;
        K.nose = unit(s.v);
        rateLoop(s, L, point(s, L, K.nose, 1.0, 0.15));
        return;
    }

    if (!due(s, K, now)) {   // waiting in the orbit it has
        const Sol o = solve(s, now, now, p.t1, p.t2, p.k, p.way, p.off);
        if (!o.ok) {   // the craft is no longer where the appointment could be kept from
            p.valid = 0;
            K.phase = OC_RDV_PH_SEARCH;
            rateLoop(s, L, point(s, L, K.nose, 1.0, 0.15));
            return;
        }
        p.dv1 = o.m1; p.dv2 = o.m2; p.cost = o.cost;
        K.reach = reachOf(p.cost);
        K.phase = OC_RDV_PH_COAST;
        K.burnS = tb(o.m1, mass);
        K.tBurn = p.t1 - 0.5 * K.burnS - now;
        if (o.m1 > 0.05) K.nose = unit(o.dv1);
        rateLoop(s, L, point(s, L, K.nose, 1.0, 0.15));
        return;
    }

    // Left, or due to: the velocity still to gain.
    const double sine = sineNow(s, p);
    Sol o{};
    if (sine >= SIN_BURN) {
        o = solveNow(s, now, p);
        if (!o.ok) {   // the appointment cannot be kept from here any more
            p.valid = 0;
            K.burning = 0;
            K.phase = OC_RDV_PH_SEARCH;
            rateLoop(s, L, point(s, L, K.nose, 1.0, 0.15));
            return;
        }
        p.dv1 = o.m1; p.dv2 = o.m2; p.cost = o.cost;
        K.reach = reachOf(p.cost);
        K.vgo = o.m1;
        if (K.burning && o.m1 < BURNT) K.burning = 0;
        else if (!K.burning && o.m1 > TRIM_MOST && sine >= SIN_TRIM) K.burning = 1;
    }
    if (K.burning) {
        K.phase = OC_RDV_PH_BURN;
        if (o.ok) {
            K.nose = unit(o.dv1);
            if (dot(xb, K.nose) > std::cos(8 * D2R)) *throttle = clampd(o.m1 / (2.0 * aMax), 0.05, 1.0);
            K.burnS = tb(o.m1, mass);
        }
        K.throttle = *throttle;
        rateLoop(s, L, point(s, L, K.nose, 1.5, 0.3));
        return;
    }
    if (now < p.t1 + 30 && p.dv1 > TRIM_MOST) {   // due, and passing where the velocity to gain is not to be believed: it waits there
        K.phase = OC_RDV_PH_COAST;
        K.burnS = tb(p.dv1, mass);
        rateLoop(s, L, point(s, L, K.nose, 1.0, 0.15));
        return;
    }
    K.phase = OC_RDV_PH_TRANSFER;
    if (o.ok && sine >= SIN_TRIM && o.m1 > TRIM_DEAD) {
        const V3 body = irot(s.q, o.dv1 * 0.5);
        s.rcs = {clampd(body.x, -RCS_ACC, RCS_ACC), clampd(body.y, -RCS_ACC, RCS_ACC), clampd(body.z, -RCS_ACC, RCS_ACC)};
    }
    // the nose on the Ring; and tail first to the speed past it, in good time for the stop
    const V3 vr = s.v - ringVel(now);
    K.burnS = tb(p.dv2, mass);
    K.tBurn = std::fmax(0.0, p.t2 - now - 0.5 * K.burnS / BRAKE_SHARE);
    K.nose = p.dv2 > THRUSTERS_STOP && p.t2 - now < 300 ? unit(vr * -1.0) : unit(ringPos(now) - s.r);
    rateLoop(s, L, point(s, L, K.nose, 1.0, 0.15));
}

// ---- the hooks ----------------------------------------------------------------------------------

void rdvReset(State& s) { s.rdv = RdvState{}; }   // the price of time too: a new flight has the sketch's own

// oc_auto(OC_AUTO_RENDEZVOUS). Refused, it sets s.autoMode back to was and says why; where the approach can be
// asked for, it is the approach.
void rdvEngage(State& s, int was) {
    const int no = rdvRefusal(s);
    s.rdv.refused = no;
    if (no) { s.autoMode = was; return; }
    if (approachCan(s)) { s.autoMode = OC_AUTO_APPROACH; return; }
    rdvBegin(s);
}

void rdvFill(const State& s, const RdvState& K, double* o) {
    std::memset(o, 0, sizeof(double) * OC_RDV_COUNT);
    o[OC_RDV_PHASE] = K.phase;
    o[OC_RDV_REACH] = K.reach;
    o[OC_RDV_REFUSED] = K.refused;
    if (K.phase == OC_RDV_PH_NONE) return;
    const double now = timeOf(s);
    const RdvPlan& p = K.plan;
    o[OC_RDV_SEARCHING] = K.looked ? 0 : 1;
    o[OC_RDV_PLANS] = K.looked;
    o[OC_RDV_CHANGES] = K.changes;
    o[OC_RDV_DV_HAVE] = dvHave(s);
    o[OC_RDV_VGO] = K.vgo;
    o[OC_RDV_THROTTLE] = K.throttle;
    const V3 nose = siteDir(K.nose, now);
    o[OC_RDV_NOSE_E] = nose.x; o[OC_RDV_NOSE_N] = nose.y; o[OC_RDV_NOSE_U] = nose.z;
    o[OC_RDV_PROP_AFTER] = s.prop;
    if (!p.valid || K.phase == OC_RDV_PH_ARRIVED) return;
    const int ph = K.phase;
    o[OC_RDV_NEXT_BURN] = ph == OC_RDV_PH_COAST || ph == OC_RDV_PH_BURN ? 1 : ph == OC_RDV_PH_BRAKE || (ph == OC_RDV_PH_TRANSFER && p.dv2 > THRUSTERS_STOP) ? 2 : 0;
    o[OC_RDV_T_BURN] = K.tBurn;
    o[OC_RDV_BURN_S] = K.burnS;
    o[OC_RDV_DV1] = p.dv1;
    o[OC_RDV_DV2] = p.dv2;
    o[OC_RDV_T_ARRIVE] = std::fmax(0.0, p.t2 - now);
    o[OC_RDV_REVS] = p.k;
    // what the drive is still to give: on the way the small thrusters take the first, and by the Ring, where the approach can have it, the second
    const double drive = (ph == OC_RDV_PH_TRANSFER ? 0 : p.dv1) + (p.dv2 > THRUSTERS_STOP || ph == OC_RDV_PH_BRAKE ? p.dv2 : 0);
    o[OC_RDV_PROP_COST] = (M_DRY + s.prop) * (1 - std::exp(-drive / VE));
    o[OC_RDV_PROP_AFTER] = s.prop - o[OC_RDV_PROP_COST];
}

// ---- on the runway ------------------------------------------------------------------------------

namespace {

const double CLIMB_KG = 25612;        // what the crew's climb burns: measured (README, "by the numbers": 4.39 t left of 30); test_rendezvous holds it
const double DAY = 2 * PI / WE;       // s: a turn of the Earth
const double NEAR_ENOUGH = 40000;     // m along the orbit within which the approach has it, and nothing is to pay

struct Go { double ahead, plane, dv, hours; };

// What a climb begun `late` s after the crew's moment leaves to do. The climb is the crew's own turned with the
// Earth by so much: it arrives that much later, where the crew arrives turned about the pole.
Go goAt(double late, double price) {
    const double turn = WE * late, c = std::cos(turn), n = std::sin(turn), R = ring.radius, v = ring.rate * R, P = 2 * PI / ring.rate;
    auto turned = [&](V3 x) { return V3{c * x.x - n * x.y, n * x.x + c * x.y, x.z}; };
    const V3 craft = turned(rotateAbout(ring.e1, ring.normal, -RING_AHEAD / R)), normal = turned(ring.normal);
    const V3 there = rotateAbout(ring.e1, ring.normal, ring.rate * late), in = craft - ring.normal * dot(craft, ring.normal);
    Go g{};
    const double phi = std::atan2(dot(cross(in, there), ring.normal), dot(in, there));
    g.ahead = phi * R;
    const double alpha = std::acos(clampd(dot(normal, ring.normal), -1, 1));
    g.plane = alpha;
    const double turnDv = 2 * v * std::sin(alpha / 2);
    g.dv = turnDv;
    g.hours = alpha > 1e-4 ? 0.5 * P / 3600 : 0;   // to where the orbits cross, at the latest
    if (std::fabs(g.ahead) < NEAR_ENOUGH) return g;
    // the phasing orbit: k whole turns of it, shorter by the angle to catch up or longer by the angle to be caught up by, each way round
    double best = NONE, bestDv = 0, bestTime = 0;
    for (int k = 1; k <= K_MOST; ++k) {
        for (int way = 0; way < 2; ++way) {
            const double gain = way == 0 ? phi : phi > 0 ? phi - 2 * PI : phi + 2 * PI;   // + to catch up, - to be caught up
            const double period = P * (1 - gain / (2 * PI * k)), time = k * period;
            if (period < 0.5 * P || time > OC_RDV_LONGEST_S) continue;
            const double a = R * std::pow(period / P, 2.0 / 3);
            if (2 * a - R < RE + OC_RDV_FLOOR_M) continue;
            const double dv = 2 * std::fabs(std::sqrt(MU * (2 / R - 1 / a)) - v), cost = dv + price * time;
            if (cost < best) { best = cost; bestDv = dv; bestTime = time; }
        }
    }
    if (best >= NONE) { g.dv = NONE; return g; }
    g.dv = std::hypot(turnDv, bestDv / 2) + bestDv / 2;   // the plane turned in one of the phasing orbit's two burns, where the orbits cross
    g.hours = std::fmax(g.hours, bestTime / 3600);
    return g;
}

int goReach(const Go& g, double arrive) {
    if (g.dv >= NONE || arrive <= 0) return OC_RDV_REACH_NO;
    const double have = arrive > OC_RDV_HOME_KG ? VE * std::log((M_DRY + arrive) / (M_DRY + OC_RDV_HOME_KG)) : 0, all = 0.98 * VE * std::log((M_DRY + arrive) / M_DRY);
    return g.dv <= have ? OC_RDV_REACH_YES : g.dv <= all ? OC_RDV_REACH_NO_HOME : OC_RDV_REACH_NO;
}

// The readouts on the ground. The look ahead over a turn of the Earth is some hundreds of these estimates, so it
// is made once for each ten seconds of the flight and kept: a memory of what was worked out, not a state (the
// same time, Ring and propellant give the same numbers).
void runway(const State& s, double* o) {
    if (!ring.valid || !s.onGround || s.deck.onDeck || s.dock.held || s.crashed) return;
    const double now = timeOf(s), late = std::fmax(0.0, now - T_GO), arrive = s.prop - CLIMB_KG;
    const double price = priceOf(s);
    const Go g = goAt(late, price);
    o[OC_RDV_GO] = 1;
    o[OC_RDV_GO_LATE] = late;
    o[OC_RDV_GO_AHEAD] = g.ahead;
    o[OC_RDV_GO_PLANE_DEG] = g.plane * R2D;
    o[OC_RDV_GO_DV] = g.dv < NONE ? g.dv : 0;
    o[OC_RDV_GO_HOURS] = g.hours;
    o[OC_RDV_GO_REACH] = goReach(g, arrive);
    o[OC_RDV_GO_PROP_AFTER] = g.dv < NONE ? std::fmax(0.0, arrive - (M_DRY + arrive) * (1 - std::exp(-g.dv / VE))) : 0;
    static struct { long long at; double tArr, e1, prop, price, wait, best, bestDv, bestHours; int valid; } kept;
    const long long at = s.n / 500;
    if (!kept.valid || kept.at != at || kept.tArr != ring.tArr || kept.e1 != ring.e1.x || kept.prop != s.prop || kept.price != price) {
        kept = {at, ring.tArr, ring.e1.x, s.prop, price, -1, 0, NONE, 0, 1};
        const double from = at * 500 * OC_DT > T_GO ? at * 500 * OC_DT - T_GO : 0, STEP = 120;
        double bestAt = from;
        for (double d = from; d <= from + DAY + STEP; d += STEP) {
            const Go a = goAt(d, price);
            if (kept.wait < 0 && goReach(a, arrive) == OC_RDV_REACH_YES) kept.wait = d;
            if (a.dv < kept.bestDv) { kept.bestDv = a.dv; bestAt = d; kept.bestHours = a.hours; }
        }
        for (double d = std::fmax(from, bestAt - STEP); d <= bestAt + STEP; d += 5) {   // the cheapest, to five seconds
            const Go a = goAt(d, price);
            if (a.dv < kept.bestDv) { kept.bestDv = a.dv; bestAt = d; kept.bestHours = a.hours; }
        }
        if (kept.wait > from) for (double d = kept.wait - STEP; d < kept.wait; d += 5) {   // and the first within reach
            if (d >= from && goReach(goAt(d, price), arrive) == OC_RDV_REACH_YES) { kept.wait = d; break; }
        }
        kept.best = bestAt;
    }
    o[OC_RDV_WAIT_S] = kept.wait < 0 ? -1 : std::fmax(0.0, kept.wait - late);
    o[OC_RDV_BEST_S] = std::fmax(0.0, kept.best - late);
    o[OC_RDV_BEST_DV] = kept.bestDv < NONE ? kept.bestDv : 0;
    o[OC_RDV_BEST_HOURS] = kept.bestHours;
}

}   // namespace

void rdvWriteOut(const State& s) {
    rdvFill(s, s.rdv, out);
    runway(s, out);
    out[OC_RDV_PRICE_NOW] = priceOf(s) * 3600;
}

void rdvHash(const State& s, unsigned& h) {
    const RdvState& K = s.rdv;
    if (!K.flown && !K.refused && !K.priced) return;   // nothing until it has been asked for, so a flight that never did hashes as it always has
    const double v[] = {(double)K.flown, (double)K.phase, (double)K.reach, (double)K.refused, (double)K.looked, (double)K.changes, (double)K.stage,
                        (double)K.i1, (double)K.i2, (double)K.slot, K.from, K.step1, K.step2, (double)K.burning, (double)K.braking, (double)K.priced, K.price,
                        K.vgo, K.throttle, K.tBurn, K.burnS, K.propCost, K.nose.x, K.nose.y, K.nose.z};
    hashDoubles(h, v, sizeof v / sizeof v[0]);
    auto plan = [&h](const RdvPlan& p) {
        const double w[] = {(double)p.valid, p.t1, p.t2, (double)p.k, (double)p.way, p.off.x, p.off.y, p.off.z, p.dv1, p.dv2, p.cost};
        hashDoubles(h, w, sizeof w / sizeof w[0]);
    };
    plan(K.plan);
    for (const RdvPlan& b : K.best) plan(b);
}

}   // namespace oc

extern "C" {

void oc_rdv_price(double m_s_an_hour) {
    if (!(m_s_an_hour >= 0) || !std::isfinite(m_s_an_hour)) return;   // refused, not clamped
    oc::g.rdv.priced = 1;
    oc::g.rdv.price = m_s_an_hour;
    oc::writeOut();
}

const double* oc_rdv_out(void) { return oc::out; }
int oc_rdv_out_len(void) { return OC_RDV_COUNT; }

}   // extern "C"
