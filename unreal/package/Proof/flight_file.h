// flight_file.h - a recorded flight, as the files in flights/ hold it: what it began with, and then a row for each step of 0.02 s, with the hands
// that were on the controls and what the craft was doing. Comma-separated text, for a program in any language or a spreadsheet. MIT.
#pragma once

#include <cstdio>
#include <cstdlib>
#include <cstring>
#include <string>
#include <vector>

namespace flightfile {

struct Start {
    std::string about;                   // what it is, a sentence
    double lat = 0, lon = 0, heading = 0;      // degrees
    double height = 0, speed = 0;        // m over the sea, m/s through the air; with no speed it stands on the ground there
    double propellant = 0;               // kg
    int hands = 0;                       // 0 calm, 1 free (Ideas/1)
    int guard = 0, vectoring = 0;        // 1: switched on
    double judged = 0;                   // s: until then a flight by other arithmetic should be this one in its figures. After it a hair decides: which way the nose falls past the stall, which ridge the guard goes over
    double ground[4] = {0, 0, 0, 0};     // m over the sea at a latitude and a longitude, degrees: [0] + [1] sin([2] latitude) sin([3] longitude), the angles in radians as they come
};

// The hands are what is held from this row's time to the next's; the rest is how the craft is at this row's time, before that step.
struct Row {
    double t = 0;                        // s
    double hands[9] = {};                // pitch, roll, yaw: -1 to 1, + nose up, right wing down, nose right; throttle, 0 to 1; three small thrusters; 1 for wheels down; brakes, 0 to 1
    double at[3] = {};                   // m east, north and up of the place on the sea's level under where it began, in axes that stay there
    double over = 0;                     // m from its centre of mass straight down to the ground under it
    double turn[4] = {1, 0, 0, 0};       // w, x, y, z: turns the craft's own axes (nose, right wing, belly) into those (east, north, up)
    double rates[3] = {};                // degrees a second about its own axes: right wing down, nose up, nose right
    double speed = 0, mach = 0;          // m/s through the air
    double attack = 0, slip = 0;         // degrees: which way it goes through the air is speed x (cos a cos b, sin b, sin a cos b) in its own axes
    double load = 0;                     // g, as the pilot feels it
    double drive = 0;                    // 0 to 1: what the drive gives, which follows the throttle with a lag
    double propellant = 0;               // kg
    double wheels = 0, guard = 0;        // 1: it stands on them; 1: the guard has the craft
    unsigned hash = 0;                   // of the core's whole state: the same number is the same flight, to the last bit
};

const char* const COLUMNS = "t,pitch,roll,yaw,throttle,thrust_x,thrust_y,thrust_z,gear,brake,east,north,up,over,qw,qx,qy,qz,roll_rate,pitch_rate,yaw_rate,speed,mach,attack,slip,load,drive,propellant,wheels,guard,hash";

inline bool write(const char* path, const Start& s, const std::vector<Row>& rows) {
    std::FILE* f = std::fopen(path, "wb");
    if (!f) return false;
    std::fprintf(f, "# %s\nlat,lon,heading,height,speed,propellant,hands,guard,vectoring,judged,ground_0,ground_1,ground_2,ground_3\n", s.about.c_str());
    std::fprintf(f, "%.6f,%.6f,%.3f,%.3f,%.3f,%.1f,%d,%d,%d,%g,%g,%g,%g,%g\n%s\n", s.lat, s.lon, s.heading, s.height, s.speed, s.propellant, s.hands, s.guard, s.vectoring, s.judged, s.ground[0], s.ground[1], s.ground[2], s.ground[3], COLUMNS);
    for (const Row& r : rows) {
        std::fprintf(f, "%.2f", r.t);
        for (double h : r.hands) std::fprintf(f, ",%g", h);
        std::fprintf(f, ",%.4f,%.4f,%.4f,%.4f,%.9f,%.9f,%.9f,%.9f,%.5f,%.5f,%.5f,%.5f,%.6f,%.5f,%.5f,%.5f,%.6f,%.4f,%g,%g,%08x\n", r.at[0], r.at[1], r.at[2], r.over, r.turn[0], r.turn[1], r.turn[2], r.turn[3],
                     r.rates[0], r.rates[1], r.rates[2], r.speed, r.mach, r.attack, r.slip, r.load, r.drive, r.propellant, r.wheels, r.guard, r.hash);
    }
    return std::fclose(f) == 0;
}

inline bool read(const char* path, Start* s, std::vector<Row>* rows, std::string* why) {
    std::FILE* f = std::fopen(path, "rb");
    if (!f) { *why = "it cannot be opened"; return false; }
    std::string all;
    char piece[1 << 16];
    for (size_t n; (n = std::fread(piece, 1, sizeof piece, f)) > 0;) all.append(piece, n);
    std::fclose(f);
    std::vector<std::string> lines;
    for (size_t from = 0; from < all.size();) {
        size_t to = all.find('\n', from);
        if (to == std::string::npos) to = all.size();
        lines.push_back(all.substr(from, to - from - (to > from && all[to - 1] == '\r')));   // a file that has been through Windows has two characters to a line's end
        from = to + 1;
    }
    const auto numbers = [&](const std::string& line, int want, double* out) {
        const char* p = line.c_str();
        for (int i = 0; i < want; ++i) {
            char* end;
            out[i] = std::strtod(p, &end);
            if (end == p || (i + 1 < want && *end != ',')) return false;
            p = end + 1;
        }
        return true;
    };
    double v[30];
    if (lines.size() < 5 || lines[0].compare(0, 2, "# ") != 0 || lines[3] != COLUMNS || !numbers(lines[2], 14, v)) { *why = "it is no recorded flight, or of another kind"; return false; }
    s->about = lines[0].substr(2);
    s->lat = v[0]; s->lon = v[1]; s->heading = v[2]; s->height = v[3]; s->speed = v[4]; s->propellant = v[5];
    s->hands = (int)v[6]; s->guard = (int)v[7]; s->vectoring = (int)v[8];
    s->judged = v[9];
    for (int i = 0; i < 4; ++i) s->ground[i] = v[10 + i];
    rows->clear();
    for (size_t i = 4; i < lines.size(); ++i) {
        const size_t last = lines[i].rfind(',');
        if (last == std::string::npos || !numbers(lines[i], 30, v)) { *why = "line " + std::to_string(i + 1) + " is broken"; return false; }
        Row r;
        r.t = v[0];
        std::memcpy(r.hands, v + 1, sizeof r.hands);
        std::memcpy(r.at, v + 10, sizeof r.at);
        r.over = v[13];
        std::memcpy(r.turn, v + 14, sizeof r.turn);
        std::memcpy(r.rates, v + 18, sizeof r.rates);
        r.speed = v[21]; r.mach = v[22]; r.attack = v[23]; r.slip = v[24]; r.load = v[25]; r.drive = v[26]; r.propellant = v[27]; r.wheels = v[28]; r.guard = v[29];
        r.hash = (unsigned)std::strtoul(lines[i].c_str() + last + 1, nullptr, 16);
        rows->push_back(r);
    }
    return true;
}

}   // namespace flightfile
