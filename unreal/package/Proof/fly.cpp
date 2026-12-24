// fly.cpp - flies the recorded flights again, by the hands that are written in them, and says where each parted from what was recorded.
// From this folder, with nothing but a C++17 compiler:
//
//   g++ -O2 -std=c++17 -I../Flight/core fly.cpp ../Flight/core/*.cpp -o fly && ./fly flights
//   cl /O2 /std:c++17 /EHsc /fp:precise /I..\Flight\core fly.cpp ..\Flight\core\*.cpp        then   fly flights        (Windows; not tried)
//
// It says one of three things of each:
//
//   the same, to the last bit    every hash of every step is the recorded one
//   near enough                  it is other arithmetic (another compiler, or a port of your own), and the flight's figures are the recorded ones:
//                                how high, how low, how fast, how hard, and when what happened. With it, for how long the two were together
//   NOT NEAR ENOUGH              and the figures that are off
//
// Why the figures and not the place: the hands are played back blind, so a hair's difference early is many metres later, and the guard, which waits for
// the last moment there is, takes the craft a step sooner and leads it another way. README.md has how the limits were found. Ends with 0 if none is off.
//
//   fly --ruler <flights>        in numbers: how long together of how long; the largest share of its limit that a figure is off, and which; every figure's difference. MIT.

#include "the_core.h"

#include <algorithm>
#include <cmath>
#include <cstdio>
#include <filesystem>
#include <string>
#include <vector>

using flightfile::Row;

namespace {

// Together: until one of these is passed for the first time.
const double PLACE = 5, TURN = 6, SPEED = 1;   // m, degrees, m/s

double distance(const Row& a, const Row& b) { return std::sqrt((a.at[0] - b.at[0]) * (a.at[0] - b.at[0]) + (a.at[1] - b.at[1]) * (a.at[1] - b.at[1]) + (a.at[2] - b.at[2]) * (a.at[2] - b.at[2])); }
double turned(const Row& a, const Row& b) {   // degrees: the least turn from one attitude to the other
    double d = 0, x = 0;
    for (int i = 0; i < 4; ++i) d += a.turn[i] * b.turn[i];
    const double s = d < 0 ? -1 : 1;
    for (int i = 0; i < 4; ++i) x += (a.turn[i] - s * b.turn[i]) * (a.turn[i] - s * b.turn[i]);
    return 4 * std::asin(std::fmin(1.0, std::sqrt(x) / 2)) * 57.29577951308232;
}

// What a flight is told by. Each is a number, and how far off it may be.
struct Figure { const char* name; const char* unit; double is, may; };
std::vector<Figure> figures(const std::vector<Row>& rows, double until, bool saved) {   // saved: the guard had it, and then it must not have touched to the end
    double high = -1e9, low = 1e9, fast = 0, slow = 1e9, load = -1e9, attack = 0, round = 0;
    double guard = -1, wheels = -1, sound = -1;   // when first: the guard had it, the wheels met the ground or left it, Mach 1 was passed
    for (size_t i = 0; i < rows.size(); ++i) {
        const Row& r = rows[i];
        if (saved) low = std::fmin(low, r.over);
        if (r.t > until) continue;
        high = std::fmax(high, r.at[2]); low = std::fmin(low, r.over); fast = std::fmax(fast, r.speed); slow = std::fmin(slow, r.speed);
        if (r.speed > 40) attack = std::fmax(attack, std::fabs(r.attack));
        if (i >= 5) { double mean = 0; for (size_t j = i - 5; j <= i; ++j) mean += rows[j].load / 6; load = std::fmax(load, mean); }   // over a tenth of a second: a touch is a spike of one step
        if (i == 0) continue;
        round += (r.rates[1] + rows[i - 1].rates[1]) * 0.01;
        if (guard < 0 && r.guard > 0.5) guard = r.t;
        if (wheels < 0 && (r.wheels > 0.5) != (rows[i - 1].wheels > 0.5)) wheels = r.t;
        if (sound < 0 && r.mach >= 1 && rows[i - 1].mach < 1) sound = r.t;
    }
    return {{"the highest", "m", high, 12 + 0.015 * std::fabs(high - rows[0].at[2])}, {"the lowest over the ground", "m", low, 12}, {"the fastest", "m/s", fast, 5}, {"the slowest", "m/s", slow, 5}, {"the most it pulled", "g", load, 0.4}, {"the most attack", "degrees", attack, 4},
            {"pitched round in all", "degrees", round, 12}, {"the guard took it", "s", guard, 0.4}, {"the wheels first met or left the ground", "s", wheels, 0.4}, {"Mach 1", "s", sound, 0.4}};
}

bool flyAgain(const std::string& path, bool ruler) {
    flightfile::Start start;
    std::vector<Row> was, is;
    std::string why;
    const std::string name = std::filesystem::path(path).stem().string();
    if (!flightfile::read(path.c_str(), &start, &was, &why)) { std::printf("%-10s CANNOT BE READ: %s\n", name.c_str(), why.c_str()); return false; }
    if (!craft::begins(start)) { std::printf("%-10s NOT NEAR ENOUGH: it was refused before it began\n", name.c_str()); return false; }
    size_t bits = was.size(), together = was.size();
    for (size_t i = 0; i < was.size(); ++i) {
        is.push_back(craft::is());
        if (is[i].hash != was[i].hash && bits == was.size()) bits = i;
        if (together == was.size() && !(distance(was[i], is[i]) <= PLACE && turned(was[i], is[i]) <= TURN && std::fabs(was[i].speed - is[i].speed) <= SPEED)) together = i;
        craft::flies(was[i].hands);
    }
    const double lasts = was.back().t, parted = together < was.size() ? was[together].t : lasts;
    bool saved = false;
    for (const Row& r : was) saved = saved || r.guard > 0.5;
    std::vector<Figure> f = figures(was, start.judged, saved), g = figures(is, start.judged, saved);
    if (ruler) {
        const auto share = [&](size_t i) { return (i >= 7 && (f[i].is < 0) != (g[i].is < 0) ? 99 : std::fabs(g[i].is - f[i].is)) / f[i].may; };   // of what it may be off
        size_t worst = 0;
        for (size_t i = 1; i < f.size(); ++i) if (share(i) > share(worst)) worst = i;
        std::printf("%s,%g,%g,%.3g,%s", name.c_str(), parted, lasts, share(worst), f[worst].name);
        for (size_t i = 0; i < f.size(); ++i) std::printf(",%.4g", g[i].is - f[i].is);
        std::printf("\n");
        return true;
    }
    if (bits == was.size()) { std::printf("%-10s %5zu steps, %5.1f s: the same, to the last bit\n", name.c_str(), was.size() - 1, lasts); return true; }
    std::string off;
    char line[200];
    for (size_t i = 0; i < f.size(); ++i) {
        const bool never = f[i].is < 0 && g[i].is < 0 && i >= 7, one = i >= 7 && (f[i].is < 0) != (g[i].is < 0);   // the last three are times, and -1 is never
        if (never || (!one && std::fabs(f[i].is - g[i].is) <= f[i].may)) continue;
        std::snprintf(line, sizeof line, "             %s: %s, was %s %s, and may be %g off\n", f[i].name, i >= 7 && g[i].is < 0 ? "never" : std::to_string(g[i].is).c_str(), i >= 7 && f[i].is < 0 ? "never" : std::to_string(f[i].is).c_str(), f[i].unit, f[i].may);
        off += line;
    }
    std::printf("%-10s %5zu steps, %5.1f s: %s. Together to %g m, %g degrees and %g m/s for %.2f s\n", name.c_str(), was.size() - 1, lasts, off.empty() ? "near enough, by other arithmetic" : "NOT NEAR ENOUGH", PLACE, TURN, SPEED, parted);
    if (off.empty()) return true;
    std::printf("%s", off.c_str());
    if (together < was.size()) for (const std::vector<Row>* v : {&was, &is}) {
        const Row& r = (*v)[together];
        std::printf("             %s at %.2f s: %9.1f %9.1f %8.1f m, %6.1f m/s, attack %6.2f, slip %5.2f, %5.2f g, turning %6.1f %6.1f %6.1f degrees/s\n", v == &was ? "recorded" : "flown   ", r.t, r.at[0], r.at[1], r.at[2], r.speed, r.attack, r.slip, r.load, r.rates[0], r.rates[1], r.rates[2]);
    }
    return false;
}

}   // namespace

int main(int argc, char** argv) {
    bool ruler = false, all = true;
    std::vector<std::string> files;
    for (int i = 1; i < argc; ++i) {
        if (std::strcmp(argv[i], "--ruler") == 0) ruler = true;
        else if (std::filesystem::is_directory(argv[i])) { for (const auto& e : std::filesystem::directory_iterator(argv[i])) if (e.path().extension() == ".csv") files.push_back(e.path().string()); }
        else files.push_back(argv[i]);
    }
    std::sort(files.begin(), files.end());
    if (files.empty()) { std::printf("fly <recorded flights, or a folder of them>\n"); return 2; }
    for (const std::string& f : files) all = flyAgain(f, ruler) && all;
    return all ? 0 : 1;
}
