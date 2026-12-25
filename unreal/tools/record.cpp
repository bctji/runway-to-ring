// record.cpp - flies the package's flights (package/Proof) and writes them down, and works out from the core the tables that go with the ideas
// and the boom. Run by package-craft.mjs. The hands are a simple pilot's, who looks at a few instruments; what they did is recorded, to
// the thousandth, and the flight is the core's with just that, so that anybody can fly it again without the pilot. MIT.
//
//     record flights <folder>        the recorded flights
//     record tables <folder>         the tables: the sound barrier's by height and Mach number
//     record proof -                 the numbers that Flight/prove.cpp holds a core against
//     record ask -                   the core asked by somebody else's program (native-core.cjs): the calls on standard input, one to a line; after each a line of JSON: whether the last flight began, the sound barrier's block, the flight's

#include "../package/Proof/the_core.h"

#include "internal.h"
#include "orbit_boom.h"

#include <functional>

using flightfile::Row;
using flightfile::Start;

namespace {

double held(double x, double lo, double hi) { return x < lo ? lo : x > hi ? hi : x; }
double fine(double x) { return std::round(x * 1000) / 1000; }

struct Hands { double pitch = 0, roll = 0, yaw = 0, throttle = 0; int gear = 0; double brake = 0; };
// what a pilot has to go by
struct Sight { double t, height, climb, speed, mach, pitch, bank, attack, load, pitchRate, rollRate; bool wheels, guard; int ups, downs, saves; };

struct Flight { const char* name; Start start; std::function<Hands(const Sight&, double* mind)> pilot; double most; std::function<bool(const Sight&)> over; };

Sight looks() {
    const double *o = oc_out(), *g = oc_guard_out(), *b = oc_boom_out(), *v = oc_tv_out();
    return {o[OC_T], craft::is().over, o[OC_VS], o[OC_TAS], o[OC_MACH], o[OC_PITCH_DEG], o[OC_ROLL_DEG], o[OC_ALPHA_DEG], o[OC_G], v[OC_TV_PITCH_RATE_DEG], v[OC_TV_ROLL_RATE_DEG],
            o[OC_ON_GROUND] > 0.5, g[OC_GUARD_FLYING] > 0.5, (int)b[OC_BOOM_CROSSINGS], (int)b[OC_BOOM_DOWNS], (int)g[OC_GUARD_SAVES]};
}

const double LAT = 46.5, LON = 8.0;

const Flight FLIGHTS[] = {
    {"climb", {"Off a runway and up: the drive opened, the nose raised at 95 m/s, the wheels up, a steep climb and a roll on the way", LAT, LON, 40, 0, 0, 15000, 1, 1, 0, 50, {}},
     [](const Sight& s, double*) {
         Hands h;
         h.throttle = s.t < 2 ? 0 : 1;
         h.brake = s.t < 2 ? 1 : 0;
         h.gear = s.height < 25;
         const double nose = s.t < 40 ? 28 : 12;
         if (s.speed > 95) h.pitch = held(0.12 * (nose - s.pitch) - 0.05 * s.pitchRate, -0.4, 0.5);
         if (s.t >= 24 && s.t < 26) { h.roll = 1; h.pitch = 0; }
         else if (s.t >= 26) h.roll = held(-0.04 * s.bank - 0.02 * s.rollRate, -1, 1);
         return h;
     }, 50, nullptr},
    {"loop", {"A loop: the stick held back from level flight at 200 m/s, the throttle left alone, and let go when it has come round", LAT, LON, 90, 3000, 200, 15000, 1, 1, 0, 28, {}},
     [](const Sight& s, double* m) {
         Hands h;
         if (s.t == 0) m[0] = fine(oc_out()[OC_THROTTLE]);   // what keeps the speed, as the flight began
         h.throttle = m[0];
         m[1] += s.pitchRate * 0.02;   // how far round
         h.pitch = s.t >= 1 && m[1] < 345 ? 1 : 0;
         return h;
     }, 28, nullptr},
    {"stall", {"The stall: the drive shut and the stick held back until the wing lets go; three seconds hands off, falling; then the nose put down for speed, the drive opened, and level", LAT, LON, 200, 4000, 130, 15000, 1, 1, 0, 17, {}},
     [](const Sight& s, double* m) {   // m[0]: 0 pulling, 1 let go, 2 down for speed, 3 level
         Hands h;
         if (m[0] == 0 && s.t > 2 && s.attack > 55) { m[0] = 1; m[1] = s.t; }
         if (m[0] == 1 && s.t > m[1] + 3) m[0] = 2;
         if (m[0] == 2 && s.speed > 130) m[0] = 3;
         h.throttle = s.t < 1 ? 0.2 : m[0] < 2 ? 0 : 0.7;
         if (m[0] == 0 && s.t >= 1) h.pitch = 1;
         else if (m[0] >= 2) h.pitch = held(0.06 * ((m[0] == 2 ? -30 : 4) - s.pitch) - 0.04 * s.pitchRate, -0.8, 0.3);
         return h;
     }, 32, nullptr},
    {"dive", {"A dive the guard ends: rolled on its back at 700 m and pulled through, which needs 1,250; the stick is held back until long after", LAT, LON, 300, 700, 220, 15000, 1, 1, 0, 22, {}},
     [](const Sight& s, double* m) {
         Hands h;
         h.throttle = 0.4;
         if (s.t < 1) return h;
         if (std::fabs(s.bank) > 165) m[0] = 1;
         if (m[0] == 0) h.roll = 1;
         else if (s.saves == 0 || s.guard) h.pitch = 1;
         return h;
     }, 22, nullptr},
    {"mach", {"Through Mach 1 at 9 km, the throttle wide open, and back down through it with the throttle shut", LAT, LON, 130, 9000, 280, 15000, 1, 1, 0, 100, {}},
     [](const Sight& s, double* m) {
         Hands h;
         if (s.mach > 1.12) m[0] = 1;
         h.throttle = m[0] == 0 ? 1 : 0;
         h.pitch = held(-0.02 * s.climb - 0.04 * s.pitchRate, -0.3, 0.3);
         return h;
     }, 75, [](const Sight& s) { return s.downs > 0 && s.mach < 0.93; }},
    {"landing", {"A landing by hand: down a path of three degrees with the wheels down, the flare, the brakes, to a stand", LAT, LON, 180, 260, 100, 6000, 1, 1, 0, 100, {}},
     [](const Sight& s, double* m) {
         Hands h;
         h.gear = 1;
         const double wheels = s.height - 3;
         if (s.wheels) m[0] = 1;
         if (m[0] == 0) {
             const double sinks = wheels > 22 ? -5 : -std::fmax(0.7, 0.22 * wheels);
             h.pitch = held(0.10 * (sinks - s.climb) - 0.12 * s.pitchRate, -0.5, 0.6);
             h.throttle = wheels > 12 ? held(0.30 + 0.05 * (92 - s.speed), 0, 1) : 0;
         } else {
             h.brake = s.pitch < 2 ? 1 : 0;
             h.pitch = s.pitch > 0.5 ? -0.25 : 0;
         }
         return h;
     }, 120, [](const Sight& s) { return s.wheels && s.speed < 0.05; }},
    {"mountains", {"A bad pilot among mountains, who dives at them for forty seconds: the ground is given by a sum, and the guard goes over it", LAT, LON, 40, 4200, 230, 12000, 1, 1, 0, 10, {1500, 900, 260, 210}},
     [](const Sight& s, double*) {
         Hands h;
         h.throttle = 0.7;
         h.pitch = s.climb > -90 ? -0.4 : 0.1;
         h.roll = held(-0.03 * s.bank, -1, 1);
         return h;
     }, 40, nullptr},
};

bool fly(const Flight& f, const std::string& folder) {
    if (!craft::begins(f.start)) { std::printf("%s: refused\n", f.name); return false; }
    std::vector<Row> rows;
    double mind[4] = {};
    Sight now = looks();
    double low = 1e9, high = -1e9, attack = 0, load = 0;
    for (int i = 0; i <= (int)std::lround(f.most / OC_DT); ++i) {
        now = looks();
        const Hands h = f.pilot(now, mind);
        Row r = craft::is();
        const double given[9] = {fine(h.pitch), fine(h.roll), fine(h.yaw), fine(h.throttle), 0, 0, 0, (double)h.gear, fine(h.brake)};
        std::memcpy(r.hands, given, sizeof given);
        rows.push_back(r);
        low = std::fmin(low, now.height); high = std::fmax(high, now.height); attack = std::fmax(attack, now.attack); load = std::fmax(load, now.load);
        if (oc_out()[OC_CRASHED] > 0) { std::printf("%s: crashed at %.2f s\n", f.name, now.t); return false; }
        if (f.over && f.over(now)) break;
        craft::flies(given);
    }
    if (!flightfile::write((folder + "/" + f.name + ".csv").c_str(), f.start, rows)) { std::printf("%s: cannot be written\n", f.name); return false; }
    std::printf("%s: %zu rows, %.1f s, %.0f to %.0f m over the ground, %.0f degrees of attack and %.1f g at the most, the guard %d times, Mach 1 %d up %d down\n", f.name, rows.size(), rows.back().t, low, high, attack, load, now.saves, now.ups, now.downs);
    return true;
}

// ---- the tables ---------------------------------------------------------------------------------

struct Table {
    std::FILE* f;
    explicit Table(const std::string& path) : f(std::fopen(path.c_str(), "wb")) {}
    ~Table() { if (f) std::fclose(f); }
    template <class... T> void line(const char* format, T... v) { if (f) { std::fprintf(f, format, v..., 0); std::fputc('\n', f); } }
};

// The wing, at every attack there is: what airForce and airMoment make of it, with no slip and no turning.
void wing(const std::string& folder) {
    Table t(folder + "/wing.csv");
    t.line("# lift and drag, and the moment about the centre of mass (+ nose up; over q S 12 m), by the attack in degrees, at five Mach numbers; and the share of their power the surfaces have at Mach 0.3, about the roll, pitch and yaw axes");
    t.line("attack,lift_0.3,drag_0.3,pitch_0.3,lift_0.9,drag_0.9,pitch_0.9,lift_1.2,drag_1.2,pitch_1.2,lift_2,drag_2,pitch_2,lift_5,drag_5,pitch_5,grip_roll,grip_pitch,grip_yaw");
    for (int a = 0; a <= 180; a += a < 60 ? 2 : 5) {
        const double alpha = a * oc::D2R;
        std::string row = std::to_string(a);
        for (double mach : {0.3, 0.9, 1.2, 2.0, 5.0}) {
            double cl, cd;
            oc::liftDrag(alpha, mach, &cl, &cd);
            const oc::V3 m = oc::airMoment(1000, 1e9, alpha, 0, mach, {0, 0, 0});   // so fast that a turn would count for nothing
            char each[64];
            std::snprintf(each, sizeof each, ",%.4f,%.4f,%.4f", cl, cd, m.y / (1000 * oc::S_REF * oc::CHORD));
            row += each;
        }
        const oc::V3 g = oc::surfaceGrip(alpha, 0, 0.3);
        t.line("%s,%.3f,%.3f,%.3f", row.c_str(), g.x, g.y, g.z);
    }
}

// Sound by height, and what Mach 1 is there for this craft at 45 t.
void sound(const std::string& folder) {
    Table t(folder + "/sound.csv");
    t.line("# by the height over the sea, km: the air's temperature, K and degrees C; the speed of sound, m/s; the air's density, kg/m3; its push at Mach 1, kPa; the buffet at its worst for a craft of 45 t, g rms");
    t.line("height_km,kelvin,celsius,sound_ms,density,push_kpa,buffet_g");
    for (double h = 0; h <= 30.01; h += h < 12 ? 0.5 : 1) {
        double rho, p, temp, c;
        oc_atmosphere(h * 1000, &rho, &p, &temp, &c);
        const double q = 0.5 * rho * c * c;
        t.line("%.1f,%.2f,%.2f,%.2f,%.5f,%.3f,%.4f", h, temp, temp - 273.15, c, rho, q / 1000, 0.012 * q * oc::S_REF / 45000 / oc::G0);
    }
}

// The buffet by the Mach number alone, as the core has it: read off it in flight.
void buffet(const std::string& folder) {
    Table t(folder + "/buffet.csv");
    t.line("# how much of the worst buffet there is, 0 to 1, by the Mach number (OC_BOOM_ONSET); the force is this times 0.012 of the air's push on the wing, rms");
    t.line("mach,share");
    double rho, p, temp, c;
    oc_ground_by(nullptr, nullptr, 0);
    oc_atmosphere(9000, &rho, &p, &temp, &c);
    for (int i = 0; i <= 30; ++i) {
        const double mach = 0.83 + 0.01 * i;
        if (!oc_begin(LAT, LON, 0, 9000, mach * c, 15000)) continue;
        t.line("%.2f,%.4f", oc_boom_out()[OC_BOOM_MACH], oc_boom_out()[OC_BOOM_ONSET]);
    }
}

// What a craft flying level and steady sends down, in still air.
void ground(const std::string& folder) {
    Table t(folder + "/on-the-ground.csv");
    t.line("# a craft of 45 t flying level and steady, in still air: what is heard on the ground right under its track. pressure: the bow shock's jump there, Pa, the ground's reflection in it; length: from the bow shock to the tail's, s;");
    t.line("# after: s from the craft being overhead to the bow shock; behind: how far the craft has gone by then, km; carpet: how far to each side it is heard, km; shape: Carlson's shape factor, for the craft's own form and its lift. No row: nothing comes down");
    t.line("height_km,mach,pressure_pa,length_s,after_s,behind_km,carpet_km,shape");
    for (double h : {0.3, 1.0, 3.0, 6.0, 9.0, 12.0, 15.0, 20.0}) for (double mach : {1.05, 1.1, 1.2, 1.3, 1.5, 2.0, 2.5, 3.0}) {
        double rho, p, temp, c;
        oc_atmosphere(h * 1000, &rho, &p, &temp, &c);
        const double v = mach * c;
        if (!oc_begin(0, 0, 0, h * 1000, v, 15000)) continue;
        const double* b = oc_boom_out();
        if (!(b[OC_BOOM_REACHES] > 0.5)) continue;
        const double north = b[OC_BOOM_GROUND_LAT_DEG] * oc::D2R * oc::RE, whenOver = north / (v * oc::RE / (oc::RE + h * 1000)), after = b[OC_BOOM_GROUND_T] - whenOver;   // it leaves now, at nought north
        t.line("%.1f,%.2f,%.0f,%.3f,%.2f,%.2f,%.1f,%.4f", h, mach, b[OC_BOOM_GROUND_DP], b[OC_BOOM_GROUND_DUR], after, after * v / 1000, b[OC_BOOM_CARPET_LEFT] / 1000, b[OC_BOOM_KS]);
    }
}

}   // namespace

int main(int argc, char** argv) {
    if (argc < 3) { std::printf("record flights|tables <folder>\n"); return 2; }
    const std::string what = argv[1], folder = argv[2];
    if (what == "flights") {
        bool all = true;
        for (const Flight& f : FLIGHTS) if (argc < 4 || std::strcmp(argv[3], f.name) == 0) all = fly(f, folder) && all;
        return all ? 0 : 1;
    }
    if (what == "tables") { wing(folder); sound(folder); buffet(folder); ground(folder); return 0; }
    if (what == "proof") {   // the flight of tools/orbit_run.cpp, ended as that one ends it
        oc_ground_by(nullptr, nullptr, 0);
        oc_reset(32.91569901, -97.02600098, 180.3);
        const double* o = oc_out();
        double q = 0, g = 0;
        while (o[OC_T] <= 759 || o[OC_PHASE] != OC_PH_ORBIT) { oc_step(1); q = std::fmax(q, o[OC_QBAR]); if (o[OC_T] > 1) g = std::fmax(g, o[OC_G]); }
        const unsigned whole = oc_hash();
        const double end[] = {o[OC_T], o[OC_APO] / 1000, o[OC_PERI] / 1000, o[OC_INC_DEG], o[OC_PROP]};
        // and the first minute, which is what the plugin's log names its build of the core by (Bridge/Flight.cpp, fly)
        oc_reset(32.91569901, -97.02600098, 180.3);
        oc_step(3000);
        std::printf("{\"MINUTE\": \"%08x\", \"HASH\": \"%08x\", \"T\": %.2f, \"APO\": \"%.4f\", \"PERI\": \"%.4f\", \"INC\": \"%.5f\", \"PROP\": \"%.2f\", \"QBAR\": \"%.2f\", \"G\": \"%.4f\"}\n", oc_hash(), whole, end[0], end[1], end[2], end[3], end[4], q, g);
        return 0;
    }
    if (what == "ask") {
        char call[16];
        double a[6];
        int began = 0;
        while (std::scanf("%15s", call) == 1) {
            const std::string name = call;
            const int wants = name == "reset" ? 3 : name == "begin" ? 6 : name == "step" ? 1 : 0;
            if (!wants) { std::fprintf(stderr, "no such call: %s\n", call); return 2; }
            for (int i = 0; i < wants; ++i) if (std::scanf("%lf", &a[i]) != 1) { std::fprintf(stderr, "%s wants %d numbers\n", call, wants); return 2; }
            if (name == "reset") oc_reset(a[0], a[1], a[2]);
            else if (name == "step") oc_step((int)a[0]);
            else began = oc_begin(a[0], a[1], a[2], a[3], a[4], a[5]);
            const auto block = [](const double* x, int n) { for (int i = 0; i < n; ++i) std::printf("%s%.17g", i ? "," : "", std::isfinite(x[i]) ? x[i] : 0.0); };
            std::printf("{\"began\":%d,\"boom\":[", began);
            block(oc_boom_out(), oc_boom_out_len());
            std::printf("],\"out\":[");
            block(oc_out(), oc_out_len());
            std::printf("]}\n");
        }
        return 0;
    }
    return 2;
}
