// The island the great wave comes to (orbit_shore.h): ground, part of the one ground there is; a function of the place alone; flat between the
// corners of its lattice, so that what is drawn on those corners stands where it does; not there anywhere but in the Gulf; and where it stands out
// of the water, no sea. MIT.
//
// TEST: where_it_is_said_to_be
// TEST: a_function_of_the_place_alone
// TEST: flat_between_its_lattice
// TEST: not_there_anywhere_else
// TEST: the_sea_is_not_on_it
// TEST: the_waves_die_on_it
// TEST: a_craft_stands_on_its_beach
// TEST: and_lands_along_it
// TEST: a_dune_is_a_wreck
// TEST: thrown_about_over_it
// TEST: what_is_built_on_it_is_solid
// TEST: the_great_wave_goes_over_it
// TEST: and_leaves_water_in_its_hollows
// TEST: the_house_and_the_sheds_go_with_it
// TEST: its_run_in_is_what_the_old_theory_has

#include "../core/orbit_core.h"
#include "../core/orbit_guard.h"
#include "../core/orbit_range.h"
#include "../core/orbit_rig.h"
#include "../core/orbit_scene.h"
#include "../core/orbit_sea.h"
#include "../core/orbit_shore.h"
#include "../core/orbit_skyline.h"
#include "../core/internal.h"
#include "../core/sea.h"
#include "../core/shore.h"
#include "../core/skyline.h"

#include <cmath>
#include <cstdio>
#include <cstring>
#include <initializer_list>

namespace {

int failures = 0;

#define CHECK(cond, ...)                                                   \
    do {                                                                   \
        if (!(cond)) {                                                     \
            std::printf("  FAIL %s:%d: %s — ", __FILE__, __LINE__, #cond); \
            std::printf(__VA_ARGS__);                                      \
            std::printf("\n");                                             \
            ++failures;                                                    \
        }                                                                  \
    } while (0)

using oc::D2R;
using oc::State;
using oc::V3;

const double LAT = 32.91569901, LON = -97.02600098, HDG = 180.3;
const double SHORE = OC_GULF_SHORE_DEG * D2R, BEACH = OC_GULF_SHORE_M;

struct Dice {
    unsigned long long a;
    explicit Dice(unsigned long long n) : a(n * 0x9E3779B97F4A7C15ull + 1) {}
    double u() { a ^= a >> 12; a ^= a << 25; a ^= a >> 27; return (double)((a * 0x2545F4914F6CDD1Dull) >> 11) / 9007199254740992.0; }
    double operator()(double p, double q) { return p + (q - p) * u(); }
    double stop() { const double x = u(); return x < 0.33 ? -1 : x < 0.66 ? 0 : 1; }
};

// The Gulf's level, worked out here again from where the header says it is; and a place on it by the island's own ways.
struct Level { V3 e, n, u; };
Level gulf() {
    const double la = OC_GULF_LAT * D2R, lo = OC_GULF_LON * D2R;
    const V3 u{std::cos(la) * std::cos(lo), std::cos(la) * std::sin(lo), std::sin(la)}, e{-std::sin(lo), std::cos(lo), 0};
    return {e, oc::cross(u, e), u};
}
void shoreward(double along, double aside, double* x, double* y) { *x = along * std::sin(SHORE) + aside * std::cos(SHORE); *y = along * std::cos(SHORE) - aside * std::sin(SHORE); }
V3 fixed(V3 x, double t) {
    const double th = oc::WE * t, c = std::cos(th), n = std::sin(th);
    return {c * x.x + n * x.y, -n * x.x + c * x.y, x.z};
}
V3 stars(V3 x, double t) { return fixed(x, -t); }
V3 placeBy(double along, double aside, double high = 0) {   // Earth-fixed
    double x, y;
    shoreward(along, aside, &x, &y);
    const Level g = gulf();
    return oc::unit(g.u * std::sqrt(oc::RE * oc::RE - x * x - y * y) + g.e * x + g.n * y) * (oc::RE + high);
}
double in(double s, double v) { return BEACH + s + v * v / (2 * OC_SHORE_BOW_M); }   // along, for a place s m shoreward of the island's bowed waterline
double bed(double s, double v) { return oc_shore_by(in(s, v), v); }

State fresh() {
    static State s;
    static bool have = false;
    if (!have) {
        oc_reset(LAT, LON, HDG);
        oc_fd(0);
        oc_auto(OC_AUTO_OFF);
        s = oc::g;
        have = true;
    }
    return s;
}

// In the air over a place of the island, h m over the sphere, on a course from the Gulf's north, at a time of the flight.
void put(double along, double aside, double h, double speed, double course, double prop, double t, int gear = 0) {
    oc::g = fresh();
    oc::hands = oc::Controls{};
    State& s = oc::g;
    s.n = std::llround(t / OC_DT);
    t = oc::timeOf(s);
    s.prop = prop;
    s.thr = speed > 0 ? 0.5 : 0;
    s.gear = oc::hands.gearDown = gear;
    s.onGround = 0;
    const Level g = gulf();
    const V3 at = oc::unit(placeBy(along, aside));
    const V3 e0 = oc::unit(g.e - at * oc::dot(g.e, at)), up = stars(at, t), e = stars(e0, t), n = oc::cross(up, e);
    const V3 way = e * std::sin(course) + n * std::cos(course), right = oc::cross(way, up);
    const double attack = speed > 0 ? std::fmin(0.2, oc::G0 * (oc::M_DRY + prop) / (0.6 * std::fmax(speed * speed, 1) * oc::S_REF * 2.4)) : 0, ca = std::cos(attack), sa = std::sin(attack);
    s.r = up * (oc::RE + h);
    s.v = oc::cross(V3{0, 0, oc::WE}, s.r) + way * speed;
    s.q = oc::fromAxes(way * ca + up * sa, right, way * sa - up * ca);
    s.w = {0, 0, 0};
    oc::writeOut();
}
double shore(int i) { return oc_shore_out()[i]; }
const double ALONG_IT = SHORE + 90 * D2R;   // the course along the beach, to the right of the way the wave goes
const double STANDS = 2.9;                  // m: the craft's middle over the ground its wheels stand on

// ---- the island ------------------------------------------------------------------------------------------------------

void whereItIsSaidToBe() {
    oc_reset(LAT, LON, HDG);
    // across its middle: the shoal, the trough behind it, the waterline, the berm, the dunes, the lee shore
    double bar = -1e9, barAt = 0, trough = 1e9, dune = -1e9, duneAt = 0, lee = 0;
    for (double s = -600; s < 1500; s += 1) {
        const double h = bed(s, 0);
        if (s < -200 && h > bar) { bar = h; barAt = s; }
        if (s > -330 && s < -60) trough = std::fmin(trough, h);
        if (s > 0 && h > dune) { dune = h; duneAt = s; }
        if (s > 300 && lee == 0 && h < 0) lee = s;
    }
    std::printf("  across the middle: the shoal %.1f m under the still sea %.0f m off, %.1f m in the trough behind it; %.2f m at the waterline; %.1f m on the berm; dunes to %.1f m, %.0f m in; the lee shore %.0f m in\n", -bar, -barAt, -trough,
                bed(0, 0), bed(100, 0), dune, duneAt, lee);
    CHECK(bar < -0.4 && bar > -3.5 && barAt < -250 && barAt > -420 && trough < bar - 1, "the shoal %.2f at %.0f, the trough %.2f", bar, barAt, trough);
    CHECK(std::fabs(bed(0, 0)) < 0.35 && bed(-40, 0) < -1 && bed(40, 0) > 1, "the waterline: %.2f, %.2f, %.2f", bed(-40, 0), bed(0, 0), bed(40, 0));
    CHECK(bed(100, 0) > 2 && bed(100, 0) < 4.5 && dune > 9 && duneAt > 140 && duneAt < 460 && lee > 450 && lee < 900, "berm %.1f, dunes %.1f at %.0f, lee %.0f", bed(100, 0), dune, duneAt, lee);
    // along it: whole in the middle, under water past either end; nothing of it higher than is said; the Gulf's floor where it is not
    double highest = -1e9, least = 1e9, most = -1e9;
    int dry = 0, beyond = 0;
    for (double v = -9000; v <= 9000; v += 37) {
        double top = -1e9;
        for (double s = -300; s < 1200; s += 9) top = std::fmax(top, bed(s, v));
        highest = std::fmax(highest, top);
        if (std::fabs(v) < OC_SHORE_HALF_M - 1500) { least = std::fmin(least, top); most = std::fmax(most, top); }
        if (std::fabs(v) > OC_SHORE_HALF_M) beyond += top > -1;
        dry += top > 0;
    }
    std::printf("  along it: dry for %.1f km; its dunes from %.1f to %.1f m in its whole part; the highest ground %.1f m\n", dry * 0.037, least, most, highest);
    CHECK(highest < OC_SHORE_MOST_M && highest > 14 && least > 6 && beyond == 0 && dry * 37 > 6500 && dry * 37 < 2 * OC_SHORE_HALF_M, "highest %.1f, least %.1f, %d beyond its ends, dry %d", highest, least, beyond, dry * 37);
    CHECK(oc_shore_by(0, 0) == -OC_GULF_DEPTH_M && oc_shore_by(BEACH + OC_SHORE_FROM_M - 1, 0) == -OC_GULF_DEPTH_M && oc_shore_by(BEACH, OC_SHORE_WIDE_M + 1) == -OC_GULF_DEPTH_M &&
          oc_shore_by(BEACH + OC_SHORE_TO_M + 1, 0) == -OC_GULF_DEPTH_M, "ground where the island is not");
    // the floor rises to it without a step, and no steeper anywhere than sand lies
    double step = 0, steep = 0;
    Dice d(3);
    for (int i = 0; i < 200000; ++i) {
        const double a = BEACH + d(OC_SHORE_FROM_M - 50, OC_SHORE_TO_M + 50), b = d(-OC_SHORE_WIDE_M - 50, OC_SHORE_WIDE_M + 50), way = d(0, 6.3), h = oc_shore_by(a, b), k = oc_shore_by(a + 2 * std::cos(way), b + 2 * std::sin(way));
        step = std::fmax(step, std::fabs(k - h));
        if (h > -3) steep = std::fmax(steep, std::fabs(k - h) / 2);
    }
    std::printf("  two metres on, anywhere, it is at most %.2f m higher or lower; out of the water no steeper than %.2f\n", step, steep);
    CHECK(step < 1.5 && steep < 0.62, "a step of %.2f m, as steep as %.2f", step, steep);
    // the same by the Gulf's east and north, and for whoever asks the one ground
    double x, y;
    shoreward(in(250, 300), 300, &x, &y);
    CHECK(oc_shore_at(x, y) == bed(250, 300) && std::fabs(oc::groundHeight(placeBy(in(250, 300), 300), 500) - bed(250, 300)) < 1e-6 && bed(250, 300) > 4, "%.3f, %.3f, %.3f", oc_shore_at(x, y), bed(250, 300),
          oc::groundHeight(placeBy(in(250, 300), 300), 500));
}

void aFunctionOfThePlaceAlone() {
    // the same after any flight, with the great wave or without, and the same wherever it is built
    const double places[][2] = {{-330, 0}, {0, 0}, {80, -1200}, {250, 300}, {310, 2100}, {280, -3300}, {640, 900}, {-2500, 40}, {150, 3900}};
    const double told[] = {-2.628506396156, 0.000000000000, 2.232386853003, 15.216487081897, 16.608350225052, 10.941333866665, -4.500000000000, -72.167276982562, -11.723723923440};
    double before[9], apart = 0;
    oc_reset(LAT, LON, HDG);
    for (int i = 0; i < 9; ++i) {
        before[i] = bed(places[i][0], places[i][1]);
        std::printf("%s%.12f", i ? ", " : "  ", before[i]);
        apart = std::fmax(apart, std::fabs(before[i] - told[i]));
    }
    std::printf("\n");
    CHECK(apart < 1e-9, "%.2e m from what it is elsewhere", apart);
    oc_scene(OC_SCENE_GULF);
    oc_wave(40);
    oc_step(50 * 60);
    int same = 0;
    for (int i = 0; i < 9; ++i) same += bed(places[i][0], places[i][1]) == before[i];
    oc_reset(32.5, -96, 90);
    oc_step(100);
    for (int i = 0; i < 9; ++i) same += bed(places[i][0], places[i][1]) == before[i];
    CHECK(same == 18, "%d of 18 the same after a flight, a wave and another start", same);
}

void flatBetweenItsLattice() {
    // anywhere, the ground is the flat piece between three corners of the lattice, cut from (1, 0) to (0, 1): what the page draws on those corners
    Dice d(7);
    const double G = OC_SHORE_GRID_M;
    double apart = 0;
    for (int i = 0; i < 100000; ++i) {
        const double a = d(-2500, 2500), b = d(-OC_SHORE_HALF_M - 500, OC_SHORE_HALF_M + 500), fx = std::floor(a / G), fy = std::floor(b / G), p = a / G - fx, q = b / G - fy;
        const auto corner = [&](int i_, int j) { return oc_shore_by(BEACH + (fx + i_) * G, (fy + j) * G); };
        const double flat = p + q < 1 ? corner(0, 0) + (corner(1, 0) - corner(0, 0)) * p + (corner(0, 1) - corner(0, 0)) * q : corner(1, 1) + (corner(0, 1) - corner(1, 1)) * (1 - p) + (corner(1, 0) - corner(1, 1)) * (1 - q);
        apart = std::fmax(apart, std::fabs(flat - oc_shore_by(BEACH + a, b)));
    }
    std::printf("  a hundred thousand places: %.2e m from the flat piece between the lattice's corners\n", apart);
    CHECK(apart < 1e-9, "%.2e m", apart);
}

void notThereAnywhereElse() {
    // at the runway, in the Range, in the wheel, over Dallas: no island, and the ground what it was
    oc_reset(LAT, LON, HDG);
    oc_step(50);
    CHECK(shore(OC_SHORE_NEAR) == 0 && shore(OC_SHORE_GROUND) == 0 && shore(OC_SHORE_DRY) == 0, "at the runway: %.0f, %.2f", shore(OC_SHORE_NEAR), shore(OC_SHORE_GROUND));
    const V3 runway = fixed(oc::g.r, oc::timeOf(oc::g));
    CHECK(!oc::shoreNear(runway, 100000) && oc::shoreHeight(runway) == -OC_GULF_DEPTH_M && !oc::shoreDry(runway, 10) && oc::groundHeight(runway, 10) == 0, "the runway's ground %.2f", oc::groundHeight(runway, 10));
    for (int scene : {(int)OC_SCENE_RANGE, (int)OC_SCENE_DECK, (int)OC_SCENE_STREETS, (int)OC_SCENE_ORBIT}) {
        CHECK(oc_scene(scene) == 1, "no scene %d", scene);
        oc_step(50);
        const V3 at = fixed(oc::g.r, oc::timeOf(oc::g));
        CHECK(shore(OC_SHORE_NEAR) == 0 && !oc::shoreNear(at, 100000) && oc::shoreHeight(at) == -OC_GULF_DEPTH_M, "at scene %d: %.0f", scene, shore(OC_SHORE_NEAR));
    }
    oc_scene(OC_SCENE_RANGE);
    const V3 hill = fixed(oc::g.r, oc::timeOf(oc::g));
    double lat = std::asin(hill.z / oc::norm(hill)) / D2R, lon = std::atan2(hill.y, hill.x) / D2R;
    CHECK(std::fabs(oc::groundHeight(hill, 0) - oc_range_height(lat, lon)) < 1e-6 && oc_range_height(lat, lon) > 100, "the Range's ground %.1f, %.1f", oc::groundHeight(hill, 0), oc_range_height(lat, lon));
    // in the Gulf it is there, and only about the island: not at the platform, not at the start point, whose sea is what it was
    oc_scene(OC_SCENE_GULF);
    CHECK(shore(OC_SHORE_NEAR) == 0 && oc_shore_calm(0, 0) == 1 && oc_shore_calm(BEACH - 1001, 0) == 1 && oc_shore_calm(BEACH, OC_SHORE_HALF_M + OC_SHORE_CALM_OUT_M) == 1, "at the Gulf's start: %.0f", shore(OC_SHORE_NEAR));
    CHECK(!oc::shoreNear(placeBy(0, 0, 40), 2000) && oc::shoreNear(placeBy(BEACH, 0, 10), 0) && !oc::shoreNear(placeBy(BEACH, 0, 400), 100), "near");
    // and on a host's Earth, which has a ground of its own, there is none
    const V3 dune = placeBy(in(250, 300), 300);
    const double ours = oc::groundHeight(dune, 0);
    oc_ground_by([](double, double, void*) { return 0.0; }, nullptr, 0);
    const double hosts = oc::groundHeight(dune, 0);
    const bool near = oc::shoreNear(dune, 100);
    oc_ground_by(nullptr, nullptr, 0);
    CHECK(ours > 4 && hosts == 0 && !near && oc::groundHeight(dune, 0) == ours, "%.2f, a host's %.2f, near %d", ours, hosts, near);
    oc_reset(LAT, LON, HDG);
}

void theSeaIsNotOnIt() {
    oc_reset(LAT, LON, HDG);
    // where the island stands out of the water the one ground is the island, and it is no water; off it, the water, as ever
    int dry = 0, wet = 0, wrong = 0;
    Dice d(11);
    for (int i = 0; i < 20000; ++i) {
        const double s = d(-1500, 1500), v = d(-5000, 5000), t = d(0, 50000), a = in(s, v);
        const V3 p = placeBy(a, v);
        const double ground = oc_shore_by(a, v), water = oc::seaLevelBy(a, v, t), is = oc::groundHeight(p, t);
        const bool out = ground > water;
        dry += out;
        wet += !out;
        wrong += std::fabs(is - std::fmax(ground, water)) > 1e-6 || oc::groundWater(p, t) == out || oc::shoreDry(p, t) != out;
        if (out) wrong += oc::hillAt(stars(p, t), t, true) != oc::hillAt(stars(p, t), t);   // what bears wheels is what is there
        else wrong += std::fabs(oc::hillAt(stars(p, t), t, true) - ground) > 1e-6;         // and under water, the floor
    }
    std::printf("  twenty thousand places and times about it: %d out of the water, %d under it, %d where the one ground says otherwise\n", dry, wet, wrong);
    CHECK(dry > 2000 && wet > 8000 && wrong == 0, "%d, %d, %d", dry, wet, wrong);
}

void theWavesDieOnIt() {
    oc_reset(LAT, LON, HDG);
    const auto swing = [](double s, double v) { double lo = 1e9, hi = -1e9; for (double t = 0; t < 3000; t += 0.7) { const double h = oc::seaLevelBy(in(s, v), v, t); lo = std::fmin(lo, h); hi = std::fmax(hi, h); } return hi - lo; };
    const double open = swing(-3000, 0), bar = swing(-330, 0), edge = swing(0, 0), lee = swing(900, 0), past = swing(0, OC_SHORE_HALF_M + 2500), behind = swing(14000, 0);
    std::printf("  from trough to crest in fifty minutes: %.1f m in the open, %.1f on the shoal, %.2f at the waterline, %.2f in the lee; %.1f past its end; %.1f fourteen kilometres behind it\n", open, bar, edge, lee, past, behind);
    CHECK(open > 4 && bar < 0.45 * open && bar > 0.25 * open && edge < 0.14 * open && edge > 0.05 && lee == 0 && past > 0.85 * open && behind > 0.9 * open, "%.2f, %.2f, %.2f, %.2f, %.2f, %.2f", open, bar, edge, lee, past, behind);
    // no crest reaches the berm, nor does a trough lay the shoal bare
    double up = -1e9, low = 1e9;
    for (double t = 0; t < 6000; t += 0.31) for (double v = -3000; v <= 3000; v += 500) {
        for (double s = 0; s < 80; s += 4) if (oc::seaLevelBy(in(s, v), v, t) > bed(s, v)) up = std::fmax(up, s);
        low = std::fmin(low, oc::seaLevelBy(in(-330, v), v, t));
    }
    std::printf("  in a hundred minutes the water comes %.0f m up the beach at the most, and the lowest trough over the shoal is %.2f m under the still sea\n", up, -low);
    CHECK(up > 2 && up < 40 && low > -1.6, "%.0f m up, %.2f m down", up, low);
}

// ---- solid -----------------------------------------------------------------------------------------------------------

void aCraftStandsOnItsBeach() {
    for (int guard = 0; guard < 2; ++guard) {
        const double a = in(70, -900), ground = oc_shore_by(a, -900);
        put(a, -900, ground + STANDS + 0.3, 0, ALONG_IT, 9000, 14000, 1);
        oc::hands.brake = 1;
        oc_guard(guard);
        oc_step(50 * 60);
        const double over = oc_out()[OC_ALT] - ground - STANDS;
        std::printf("  a minute on the beach, the guard %s: %.2f m over where its wheels were set, on the ground %d, dry %.0f, %.0f m in from the waterline, crashed %d\n", guard ? "on" : "off", over, oc::g.onGround, shore(OC_SHORE_DRY), shore(OC_SHORE_IN), oc::g.crashed);
        CHECK(!oc::g.crashed && oc::g.onGround && shore(OC_SHORE_NEAR) == 1 && shore(OC_SHORE_DRY) == 1 && std::fabs(over) < 0.4 && std::fabs(shore(OC_SHORE_IN) - 70) < 1 && std::fabs(shore(OC_SHORE_ASIDE) + 900) < 1,
              "%.2f m over it, on the ground %d, dry %.0f, at %.1f, %.1f", over, oc::g.onGround, shore(OC_SHORE_DRY), shore(OC_SHORE_IN), shore(OC_SHORE_ASIDE));
        CHECK(std::fabs(shore(OC_SHORE_GROUND) - ground) < 0.2 && std::fabs(oc_out()[OC_ROLL_DEG]) < 3 && std::fabs(oc_out()[OC_PITCH_DEG]) < 4, "it leans: %.1f, %.1f", oc_out()[OC_PITCH_DEG], oc_out()[OC_ROLL_DEG]);
    }
    // set down as gently in the water off the beach, where the floor is a metre and a half under, it is a wreck: water bears no wheels
    double s = -20;
    while (bed(s, -900) > -1.5) s -= 1;
    put(in(s, -900), -900, STANDS + 0.6, 0, ALONG_IT, 9000, 14000, 1);
    oc_guard(0);
    oc_step(50 * 20);
    CHECK(oc::g.crashed, "it stands in %.1f m of water, %.0f m off the beach", -bed(s, -900), -s);
    oc_reset(LAT, LON, HDG);
}

void andLandsAlongIt() {
    // let down onto the beach at a landing's speed, along it, and braked: it rolls out and stands, on sand, having wrecked nothing
    for (double speed : {62.0, 75.0}) {
        const double a = in(75, -2500), ground = oc_shore_by(a, -2500);
        put(a, -2500, ground + STANDS + 0.8, speed, ALONG_IT, 6000, 20000, 1);
        oc_guard(0);
        oc::hands.throttle = 0;
        double rolled = 0, highest = 0, lowest = 1e9;
        int touched = 0;
        for (int i = 0; i < 50 * 90 && !oc::g.crashed; ++i) {
            const oc::Local L = oc::localOf(oc::g);
            oc::hands.pitch = oc::clampd((4 * D2R - oc::g.thetaT) / (12 * D2R * OC_DT), -1, 1) * (oc::g.onGround ? 0 : 1);
            oc::hands.roll = oc::clampd(-L.roll * 3, -1, 1);
            oc::hands.brake = oc::g.onGround ? 1 : 0;
            oc_step(1);
            if (oc::g.onGround && !touched) touched = i;
            if (touched) { highest = std::fmax(highest, shore(OC_SHORE_GROUND)); lowest = std::fmin(lowest, shore(OC_SHORE_GROUND)); rolled = shore(OC_SHORE_ASIDE) + 2500; }
        }
        const double speedNow = oc::norm(oc::g.v - oc::cross(V3{0, 0, oc::WE}, oc::g.r));
        std::printf("  at %.0f m/s: down after %.1f s, rolled %.0f m along sand from %.1f to %.1f m up, and stands %.0f m in from the waterline at %.2f m/s; crashed %d\n", speed, touched * OC_DT, rolled, lowest, highest, shore(OC_SHORE_IN), speedNow, oc::g.crashed);
        CHECK(!oc::g.crashed && oc::g.onGround && touched > 0 && speedNow < 0.3 && shore(OC_SHORE_DRY) == 1 && rolled > 200 && rolled < 2400 && lowest > 0.8, "crashed %d, on the ground %d, %.1f m/s, rolled %.0f, as low as %.1f", oc::g.crashed,
              oc::g.onGround, speedNow, rolled, lowest);
    }
    oc_reset(LAT, LON, HDG);
}

void aDuneIsAWreck() {
    // flown level at a dune, the guard off: a wreck, at the dune; and the same height over the open sea is no wreck
    double top = 0, at = 0;
    for (double s = 150; s < 450; s += 5) if (bed(s, 300) > top) { top = bed(s, 300); at = s; }
    put(in(at, 300) - 450, 300, top - 4, 150, SHORE, 9000, 30000);
    oc_guard(0);
    int steps = 0;
    while (!oc::g.crashed && steps < 50 * 20) { oc::hands.throttle = 0.6; oc_step(1); ++steps; }
    const double where = shore(OC_SHORE_IN);
    std::printf("  level at %.1f m toward a dune %.1f m high: a wreck after %.1f s, %.0f m in from the waterline (the dune's top %.0f m in)\n", top - 4, top, steps * OC_DT, where, at);
    CHECK(oc::g.crashed && where > 100 && where < at + 20, "crashed %d, %.0f m in", oc::g.crashed, where);
    put(in(at, 300) - 450, OC_SHORE_WIDE_M + 3000, top - 4, 150, SHORE, 9000, 30000);
    oc_guard(0);
    for (int i = 0; i < 50 * 8; ++i) { oc::hands.throttle = 0.6; oc_step(1); }
    CHECK(!oc::g.crashed, "a wreck in the open air beside it");
    oc_reset(LAT, LON, HDG);
}

void thrownAboutOverIt() {
    // the guard on, and something else at the keys every so often, low over the island and toward it: nobody is wrecked on it
    int flights = 0, wrecked = 0, saved = 0;
    double least = 1e9;
    Dice d(21);
    for (int n = 0; n < 60; ++n) {
        const double v = d(-3500, 3500), from = d(0, 6.283), far = d(600, 3000);
        put(in(200, v) - far * std::cos(from), v - far * std::sin(from), d(40, 200), d(80, 300), from + d(-0.3, 0.3) + SHORE, d(5000, 30000), d(1000, 70000));
        oc_guard(1);
        double next = 0;
        const int before = oc::g.guard.saves;
        for (int k = 0; k < 50 * 45 && !oc::g.crashed; ++k) {
            if (k * OC_DT >= next) {
                next = k * OC_DT + d(0.1, 2.5);
                oc::hands.pitch = d.u() < 0.4 ? -1 : d.stop();
                oc::hands.roll = d.u() < 0.5 ? 0 : d.stop();
                if (d.u() < 0.5) oc::hands.throttle = d.u();
            }
            oc::stepOnce(oc::g);
            const V3 p = fixed(oc::g.r, oc::timeOf(oc::g));
            if (oc::shoreNear(p, 200)) least = std::fmin(least, oc::norm(p) - oc::RE - oc::groundHeight(p, oc::timeOf(oc::g)));
        }
        ++flights;
        wrecked += oc::g.crashed != 0;
        saved += oc::g.guard.saves > before;
    }
    std::printf("  %d flights of 45 s at the island, the stick mostly forward: %d wrecked; the guard took %d; the craft's middle never nearer the ground than %.1f m\n", flights, wrecked, saved, least);
    CHECK(wrecked == 0 && saved > 10, "%d wrecked, %d saved", wrecked, saved);
    oc_reset(LAT, LON, HDG);
}

void whatIsBuiltOnItIsSolid() {
    oc_reset(LAT, LON, HDG);
    // each box stands on the ground or in it, and where it is said to: the lighthouse on its knoll, the mole in the water before the harbour
    const double* b = oc_shore_boxes_out();
    const int n = oc_shore_boxes_out_len() / OC_BOX_FIELDS;
    int light = -1, moles = 0;
    for (int i = 0; i < n; ++i, b += OC_BOX_FIELDS) {
        const double ground = oc_shore_by(BEACH + b[0], b[1]);
        CHECK(((int)b[6] == OC_SHORE_BEACON ? b[4] == 2.6 : b[4] <= ground + 0.01) && b[5] > ground + 2, "box %d from %.1f to %.1f m on ground %.1f m up", i, b[4], b[5], ground);   // (the light stands on the mole)
        if ((int)b[6] == OC_SHORE_LIGHTHOUSE) light = i;
        if ((int)b[6] == OC_SHORE_MOLE) { ++moles; CHECK(ground < -3 || b[2] > 100, "an arm of the mole on dry ground %.1f m up", ground); }
    }
    CHECK(n >= 6 && light >= 0 && moles == 3, "%d boxes, the lighthouse %d, %d arms of the mole", n, light, moles);
    b = oc_shore_boxes_out() + light * OC_BOX_FIELDS;
    const double top = b[5], knoll = oc_shore_by(BEACH + b[0], b[1]);
    std::printf("  %d boxes; the lighthouse %.0f m in and %.0f m to the right, its top %.1f m over the sea on a knoll %.1f m high\n", n, b[0], b[1], top, knoll);
    CHECK(std::fabs(knoll - 15.5) < 0.05 && top - knoll == OC_SHORE_LIGHT_TALL_M, "the knoll %.2f, the tower %.1f", knoll, top - knoll);
    // flown at the lighthouse halfway up it, the guard off: a wreck, at it; ten metres over its top, and thirty to its side, none
    struct Pass { double aside, high; bool wreck; };
    for (const Pass& p : {Pass{0, (top + knoll) / 2, true}, Pass{0, top + 10, false}, Pass{30, (top + knoll) / 2, false}}) {
        put(BEACH + b[0] - 600, b[1] + p.aside, p.high, 150, SHORE, 9000, 30000);
        oc_guard(0);
        int steps = 0;
        while (!oc::g.crashed && steps < 50 * 6) { oc::hands.throttle = 0.6; oc_step(1); ++steps; }
        const double at = shore(OC_SHORE_IN) + b[1] * b[1] / (2 * OC_SHORE_BOW_M);
        CHECK((oc::g.crashed != 0) == p.wreck && (!p.wreck || std::fabs(at - b[0]) < 30), "%.0f m aside at %.0f m: crashed %d, %.0f m in", p.aside, p.high, oc::g.crashed, at);
    }
    // with the guard on, thrown at the lighthouse from all round, nobody strikes it
    int wrecked = 0;
    Dice d(31);
    for (int k = 0; k < 24; ++k) {
        const double from = d(0, 6.283), far = d(700, 1500);
        put(BEACH + b[0] - far * std::cos(from), b[1] - far * std::sin(from), d(knoll + 8, top - 4), d(90, 240), from + SHORE + d(-0.05, 0.05), 12000, d(1000, 60000));
        oc_guard(1);
        for (int i = 0; i < 50 * 25 && !oc::g.crashed; ++i) { oc::hands.throttle = 0.6; oc::hands.pitch = i % 100 < 50 ? -0.4 : 0; oc::stepOnce(oc::g); }
        wrecked += oc::g.crashed != 0;
    }
    std::printf("  24 flights at the lighthouse between its foot and its top, the guard on: %d wrecked\n", wrecked);
    CHECK(wrecked == 0, "%d wrecked at the lighthouse", wrecked);
    oc_reset(LAT, LON, HDG);
}

// ---- the great wave --------------------------------------------------------------------------------------------------
// The wave let go at a time, to be at the platform half a minute on: all that the sea's level then is a function of.
const double LET_GO = 1000, AT_RIG = 1030;
void letGo() { oc_reset(LAT, LON, HDG); oc::g.sea = {1, LET_GO, AT_RIG}; }
double waterAt(double s, double v, double t) { return oc::seaLevelBy(in(s, v), v, t); }
double beachAt() { double t = AT_RIG; while (!oc::seaPast(BEACH, t)) t += 0.5; return t; }   // when its crest is at the beach

void theGreatWaveGoesOverIt() {
    letGo();
    const double struck = beachAt();
    // before it the sea draws down: the shoal is laid bare, and the harbour's basin, and what was under water bears wheels
    double shoal = 1e9, basin = 1e9, far = 0;
    for (double t = AT_RIG; t < struck; t += 0.5) {
        shoal = std::fmin(shoal, waterAt(-340, 0, t) - bed(-340, 0));
        basin = std::fmin(basin, oc::seaLevelBy(BEACH + 700, 880, t) - oc_shore_by(BEACH + 700, 880));
        for (double s = -1500; s < 0; s += 25) if (waterAt(s, 0, t) < bed(s, 0)) { far = std::fmax(far, -s); break; }
    }
    const double then = struck - 40;
    const V3 on = placeBy(in(-340, 0), 0);
    std::printf("  before it: the water %.1f m under the shoal's top and %.1f m under the basin's floor at the least; the floor bare out to %.0f m from the beach\n", -shoal, -basin, far);
    CHECK(shoal < -3 && basin < -1 && far > 400 && far < 1500, "%.1f, %.1f, %.0f", shoal, basin, far);
    bool bare = false;
    for (double t = then - 60; t < struck && !bare; t += 1) bare = !oc::groundWater(on, t) && oc::hillAt(stars(on, t), t, true) == oc::hillAt(stars(on, t), t) && std::fabs(oc::groundHeight(on, t) - bed(-340, 0)) < 1e-6;
    CHECK(bare, "the shoal is never ground");
    // it comes over the beach as a wall, twenty to thirty metres of it; through the dunes, the highest of which stand out of it; round the lighthouse, which stands in it
    double beach = 0, knoll = 0, steep = 0;
    int under = 0, dry = 0, land = 0;
    const double* box = oc_shore_boxes_out();
    const double lightS = box[0] - box[1] * box[1] / (2 * OC_SHORE_BOW_M), lightV = box[1], top = box[5];
    for (double t = struck - 20; t < struck + 200; t += 0.25) {
        beach = std::fmax(beach, waterAt(20, 0, t));
        knoll = std::fmax(knoll, waterAt(lightS, lightV, t) - bed(lightS, lightV));
        steep = std::fmax(steep, waterAt(20, 0, t) - waterAt(24, 0, t));
    }
    for (double v = -2500; v <= 2500; v += 20) for (double s = 10; s < 560; s += 10) {
        const double ground = bed(s, v);
        if (ground <= 0.5) continue;
        double most = -1e9;
        for (double t = struck - 10; t < struck + 120; t += 1) most = std::fmax(most, waterAt(s, v, t));
        ++land;
        under += most > ground;
        dry += most <= ground;
    }
    std::printf("  over it: %.1f m of water on the beach, a wall (%.1f m higher four metres on); %.1f m deep round the lighthouse, whose top is %.1f m over that; of %d places on the island %d go under and %d, the tops of the dunes, do not\n",
                beach, steep, knoll, top - bed(lightS, lightV) - knoll, land, under, dry);
    CHECK(beach > 18 && beach < 32 && steep > 2 && knoll > 0.5 && knoll < 12 && top - bed(lightS, lightV) - knoll > 25, "%.1f m on the beach, %.1f deep at the lighthouse", beach, knoll);
    CHECK(under > 0.75 * land && dry > 0.01 * land && dry < 0.25 * land, "%d of %d under, %d dry", under, land, dry);
    // the same whoever asks, and whatever was asked before
    const double once = waterAt(200, 300, struck + 8);
    waterAt(-900, -1200, struck - 70);
    oc::groundHeight(placeBy(BEACH + 300, 800), struck + 300);
    CHECK(waterAt(200, 300, struck + 8) == once && once > 5, "asked again it is otherwise: %.3f, %.3f", once, waterAt(200, 300, struck + 8));
    oc_reset(LAT, LON, HDG);
}

void andLeavesWaterInItsHollows() {
    oc_reset(LAT, LON, HDG);
    // with no wave, and before it comes, nothing stands on the island; the hollows are there, each with a brim over its floor
    int hollows = 0;
    double deepest = 0;
    for (double v = -4000; v <= 4000; v += 10) for (double a = 10; a < 780; a += 10) {
        const double keeps = oc_shore_keeps(BEACH + a, v), ground = oc_shore_by(BEACH + a, v);
        if (keeps < -1e8) continue;
        ++hollows;
        deepest = std::fmax(deepest, keeps - ground);
        CHECK(keeps > ground && ground > 0 && oc::seaLevelBy(BEACH + a, v, 5000) <= 0.01, "a hollow with a brim %.2f m over ground %.2f m, water %.2f", keeps, ground, oc::seaLevelBy(BEACH + a, v, 5000));
    }
    letGo();
    const double struck = beachAt();
    int before = 0, wet3 = 0, wet20 = 0, uneven = 0, over = 0;
    for (double v = -4000; v <= 4000; v += 10) for (double a = 10; a < 780; a += 10) {
        const double keeps = oc_shore_keeps(BEACH + a, v), ground = oc_shore_by(BEACH + a, v);
        before += oc::seaLevelBy(BEACH + a, v, struck - 30) > ground && ground > 0.5 && a > 150;   // (the swash apart)
        if (keeps < -1e8) continue;
        const double at3 = oc::seaLevelBy(BEACH + a, v, struck + 420), at20 = oc::seaLevelBy(BEACH + a, v, struck + 1440);
        wet3 += at3 > ground;
        wet20 += at20 > ground;
        over += at3 > keeps + 1e-9;
        // a pond's water is level: where its neighbour is of the same hollow and wet, it stands as high
        const double next = oc_shore_keeps(BEACH + a + 10, v);
        if (at3 > ground && next == keeps && oc::seaLevelBy(BEACH + a + 10, v, struck + 420) > oc_shore_by(BEACH + a + 10, v)) uneven += std::fabs(oc::seaLevelBy(BEACH + a + 10, v, struck + 420) - at3) > 1e-9;
    }
    std::printf("  %d places in hollows, the deepest %.1f m under its brim; seven minutes after the wave water stands at %d of them, level in each and nowhere over a brim; twenty-four minutes after, at %d; before it, at %d\n", hollows, deepest, wet3, wet20, before);
    CHECK(hollows > 300 && deepest > 1.5 && deepest < 14, "%d hollows, %.1f m", hollows, deepest);
    CHECK(before == 0 && wet3 > 0.5 * hollows && wet20 < wet3 && uneven == 0 && over == 0, "before %d, at seven minutes %d, at twenty-four %d, uneven %d, over a brim %d", before, wet3, wet20, uneven, over);
    // it is water as the sea is: the one ground has it, and it bears no wheels
    double a = 0, v = 0, most = 0;
    for (double q = -3000; q <= 3000; q += 10) for (double p = 150; p < 600; p += 10) { const double d = oc_shore_keeps(BEACH + p, q) - oc_shore_by(BEACH + p, q); if (oc_shore_keeps(BEACH + p, q) > -1e8 && d > most) { most = d; a = p; v = q; } }
    const double t = struck + 300;
    const V3 pond = placeBy(BEACH + a, v);
    CHECK(oc::groundWater(pond, t) && oc::groundHeight(pond, t) > oc_shore_by(BEACH + a, v) + 1 && !oc::groundWater(pond, struck - 60), "the deepest pond, %.1f m of it: water %d, the ground %.2f over a floor at %.2f", most, oc::groundWater(pond, t), oc::groundHeight(pond, t), oc_shore_by(BEACH + a, v));
    oc_reset(LAT, LON, HDG);
}

void theHouseAndTheShedsGoWithIt() {
    // flown through where the keeper's house stands, the guard off: a wreck before the wave, and none once it has been over; the lighthouse beside it stands, before and after
    const double* b = oc_shore_boxes_out();
    const int n = oc_shore_boxes_out_len() / OC_BOX_FIELDS;
    const double* house = nullptr;
    for (int i = 0; i < n; ++i) if ((int)b[i * OC_BOX_FIELDS + 6] == OC_SHORE_HOUSE) house = b + i * OC_BOX_FIELDS;
    CHECK(house != nullptr, "no house");
    if (!house) return;
    oc_reset(LAT, LON, HDG);
    oc::g.sea = {1, LET_GO, AT_RIG};
    const double struck = beachAt();
    struct Pass { double aside, high, t; bool wreck; const char* what; };
    const Pass passes[] = {{house[1] - 2, house[5] - 2, struck - 200, true, "the house, before"}, {house[1] - 2, house[5] - 2, struck + 900, false, "the house, after"},
                           {b[1], b[5] - 20, struck - 200, true, "the lighthouse, before"}, {b[1], b[5] - 20, struck + 900, true, "the lighthouse, after"}};
    for (const Pass& p : passes) {
        put(BEACH + house[0] - 500, p.aside, p.high, 150, SHORE, 9000, p.t);
        oc::g.sea = {1, LET_GO, AT_RIG};
        oc_guard(0);
        int steps = 0;
        while (!oc::g.crashed && steps < 50 * 6) { oc::hands.throttle = 0.6; oc_step(1); ++steps; }
        std::printf("  through %s: %s\n", p.what, oc::g.crashed ? "a wreck" : "nothing there");
        CHECK((oc::g.crashed != 0) == p.wreck, "%s: crashed %d", p.what, oc::g.crashed);
    }
    put(BEACH + 300, -900, 300, 150, SHORE, 9000, struck + 900);
    oc::g.sea = {1, LET_GO, AT_RIG};
    oc::writeOut();
    CHECK(std::fabs(shore(OC_SHORE_STRUCK) - 900) < 1 && shore(OC_SHORE_LEFT) > 1.4 && shore(OC_SHORE_LEFT) < 1.6, "struck %.1f s ago, the water %.2f m down", shore(OC_SHORE_STRUCK), shore(OC_SHORE_LEFT));
    oc_reset(LAT, LON, HDG);
    CHECK(shore(OC_SHORE_STRUCK) == 0 && shore(OC_SHORE_LEFT) == 0, "a new flight begins struck");
}

void itsRunInIsWhatTheOldTheoryHas() {
    // Over the island's own floor, across its middle: a long wave grows as the fourth root of the depth it loses (Green, 1838); a solitary wave breaks when it is 0.78 of
    // the depth it is in (McCowan, 1894); and broken, a bore, it loses what a hydraulic jump of its height loses, of an energy that is a solitary wave's of that height
    // (Rayleigh, 1876). That is worked out here and set beside what the core has, which is chosen: where it first breaks, how high it stands at its highest, and where.
    letGo();
    const double deep = OC_GULF_DEPTH_M, k = 8 / (3 * std::sqrt(3.0));
    double high = OC_GREAT_M, energy = 0, breaksAt = 0, most = 0, mostAt = 0;
    for (double s = OC_SHORE_FROM_M; s < -600; s += 2) {
        const double d = std::fmax(2.0, -bed(s, 0));
        if (breaksAt == 0) {
            high = OC_GREAT_M * std::pow(deep / d, 0.25);
            if (high > 0.78 * d) { breaksAt = s; energy = k * std::pow(high * d, 1.5); }
        } else {
            energy = std::fmax(1e-9, energy - high * high * high / (4 * (d + high)) * 2);
            high = std::pow(energy / k, 2.0 / 3) / d;
        }
        if (high > most) { most = high; mostAt = s; }
    }
    double has = 0, hasAt = 0, begins = 0, onBeach = 0, volume = 0, volume0 = 0;
    for (double t = AT_RIG; t < AT_RIG + 400; t += 0.5) {
        double top = 0, at = 0, sum = 0;
        for (double a = -2000; a < BEACH + 3000; a += 2) { const double h = oc_wave_at(a, 0, t); sum += std::fmax(h, 0.0) * 2; if (h > top) { top = h; at = a; } }
        if (t == AT_RIG) volume0 = sum;
        if (top > has) { has = top; hasAt = at - BEACH; }
        if (begins == 0 && top > 1.03 * (OC_GREAT_M * 1.0136)) begins = at - BEACH;
        if (onBeach == 0 && at >= BEACH) { onBeach = top; volume = sum; }
    }
    std::printf("  by the theory it breaks %.0f m before the beach and stands highest, %.0f m, %.0f m before it; the core's begins to grow %.0f m before it and stands highest, %.0f m, %.0f m before it\n", -breaksAt, most, -mostAt, -begins, has, -hasAt);
    std::printf("  on the beach it is %.0f m high and has %.0f %% of the water it had in the deep (%.0f of %.0f m3 to the metre of crest)\n", onBeach, 100 * volume / volume0, volume, volume0);
    CHECK(std::fabs(has - most) < 0.06 * most && std::fabs(hasAt - mostAt) < 400 && breaksAt < -3000 && begins < -2700, "highest %.0f m at %.0f, the theory %.0f at %.0f", has, hasAt, most, mostAt);
    CHECK(volume > 0.4 * volume0 && volume < volume0, "it brings %.0f of %.0f", volume, volume0);   // no more water than came, and most of it
    oc_reset(LAT, LON, HDG);
}

struct Test { const char* name; void (*fn)(); };
const Test tests[] = {
    {"where_it_is_said_to_be", whereItIsSaidToBe},
    {"a_function_of_the_place_alone", aFunctionOfThePlaceAlone},
    {"flat_between_its_lattice", flatBetweenItsLattice},
    {"not_there_anywhere_else", notThereAnywhereElse},
    {"the_sea_is_not_on_it", theSeaIsNotOnIt},
    {"the_waves_die_on_it", theWavesDieOnIt},
    {"a_craft_stands_on_its_beach", aCraftStandsOnItsBeach},
    {"and_lands_along_it", andLandsAlongIt},
    {"a_dune_is_a_wreck", aDuneIsAWreck},
    {"thrown_about_over_it", thrownAboutOverIt},
    {"what_is_built_on_it_is_solid", whatIsBuiltOnItIsSolid},
    {"the_great_wave_goes_over_it", theGreatWaveGoesOverIt},
    {"and_leaves_water_in_its_hollows", andLeavesWaterInItsHollows},
    {"the_house_and_the_sheds_go_with_it", theHouseAndTheShedsGoWithIt},
    {"its_run_in_is_what_the_old_theory_has", itsRunInIsWhatTheOldTheoryHas},
};

}   // namespace

int main(int argc, char** argv) {
    int ran = 0;
    for (const Test& t : tests) {
        if (argc > 1 && std::strcmp(argv[1], t.name) != 0) continue;
        const int before = failures;
        std::printf("%s\n", t.name);
        t.fn();
        std::printf("  %s\n", failures == before ? "ok" : "FAILED");
        ++ran;
    }
    if (ran == 0) { std::printf("no test named %s\n", argc > 1 ? argv[1] : "?"); return 2; }
    return failures ? 1 : 0;
}
