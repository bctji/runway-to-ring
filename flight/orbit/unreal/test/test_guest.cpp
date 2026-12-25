// A guest: the craft alone, on a host's Earth (Bridge/Desk.h, Options::guest; Bridge/Ground.h; Bridge/Display.h). What a project of
// somebody else's relies on when it lets the spaceplane in. MIT.
//
// TEST: it_begins_where_it_is_asked_and_there_again
// TEST: the_place_is_the_earths
// TEST: nothing_of_the_game_comes_with_it
// TEST: the_ground_is_served_from_grids
// TEST: a_bad_pilot_among_a_hosts_mountains
// TEST: it_stands_on_a_hosts_field_and_leaves_it
// TEST: the_display_is_where_things_are
// TEST: a_guests_flight_is_taped

#include "Bridge/Desk.h"
#include "Bridge/Display.h"
#include "Bridge/Earth.h"
#include "Bridge/Ground.h"
#include "check.h"

#include <chrono>
#include <functional>
#include <random>
#include <set>

using namespace rtr;

namespace {

using Hills = std::function<double(double, double)>;
const auto none = [](double, double) { return 0.0; };
// as steep as mountains come: 900 m either way in 1.4 km, and rough on the way
double alps(double lat, double lon) { return 1500 + 900 * std::sin(lat * 260) * std::sin(lon * RAD * 10313) + 12 * std::sin(lat * 2600) * std::cos(lon * RAD * 109000); }   // whole numbers of waves round the Earth: the date line is no cliff

struct Guest {
    Ground ground;
    Hills hills;
    std::unique_ptr<Link> link;
    std::unique_ptr<Desk> desk;
    long long asked = 0;
    int most = 0;             // places in one frame, the first filling apart
    explicit Guest(const Place& p, Hills h = none, bool guard = true) : hills(std::move(h)) {
        std::string why;
        std::unique_ptr<Flight> f = Flight::claim(&why);
        if (!f) { std::printf("  no core: %s\n", why.c_str()); ++check::failures; std::exit(1); }
        while (!ground.ready()) serve(p.lat, p.lon, p.height, 4000);
        most = 0;
        oc_ground_by(&Ground::height, &ground, Ground::HIGHEST);
        link.reset(new Link(std::move(f), false));
        Options o;
        o.guest = true;
        o.place = p;
        o.still = Still::Craft;
        o.guard = guard;
        desk.reset(new Desk(link.get(), o));
        frame();
    }
    ~Guest() { oc_ground_by(nullptr, nullptr, 0); }
    void serve(double lat, double lon, double height, int budget) {
        static Ground::Spot spots[4000];
        static double metres[4000];
        ground.about(lat, lon, height);
        const int n = ground.wanted(spots, budget);
        for (int i = 0; i < n; ++i) metres[i] = hills(spots[i].lat, spots[i].lon);
        ground.told(metres, n);
        asked += n;
        most = std::max(most, n);
    }
    const Picture& frame(const Sticks& k = {}, double dt = 1.0 / 60) {
        const Picture& p = desk->frame(dt, k);
        if (p.ready) serve(p.where.lat, p.where.lon, p.where.height, 200);
        return p;
    }
    const Picture& picture() const { return desk->picture(); }
    const Snapshot& now() const { return desk->last().now; }
    double clear() const { const Where& w = picture().where; return w.height - hills(w.lat, w.lon); }   // m, its middle over the ground under it, the true one
};

double apart(double a, double b) { return std::fabs(std::remainder(a - b, 360)); }
Vec3 axis(const Pose& p, Vec3 way) { return rotate(p.turn, way); }

// Over any place on the Earth, on any heading; the level frame its host lays down is true, and the craft lies in it as asked.
void itBeginsWhereItIsAskedAndThereAgain() {
    const Place places[] = {{46.5, 8, 40, 5000, 220, 15000}, {-33.9, 151.2, 270, 900, 160, 9000}, {0, -179.999, 90, 12000, 300, 30000}, {78.2, 15.6, 359, 3000, 200, 4000}};
    for (const Place& p : places) {
        Guest g(p);
        for (int i = 0; i < 4; ++i) g.frame();
        const Picture& q = g.picture();
        CHECK(q.ready && !q.refused, "refused at %.1f %.1f", p.lat, p.lon);
        CHECK(std::fabs(q.where.lat - p.lat) < 0.01 && apart(q.where.lon, p.lon) < 0.08 && std::fabs(q.where.height - p.height) < 2, "%.4f %.4f, %.1f m", q.where.lat, q.where.lon, q.where.height);
        const Vec3 nose = axis(q.craft, {1, 0, 0}), east = axis(q.level, {1, 0, 0}), south = axis(q.level, {0, 1, 0}), up = axis(q.level, {0, 0, 1});
        const double heading = std::atan2(dot(nose, east), -dot(nose, south)) / RAD;
        CHECK(apart(heading, p.hdg) < 0.5, "the nose at %.1f for %.1f", heading, p.hdg);
        CHECK(dot(axis(q.craft, {0, 0, 1}), up) > 0.97, "not level");
        CHECK(length(q.craft.at) == 0 && length(q.level.at) == 0, "not drawn about itself");
        // flown off somewhere, and begun again: at the same place, as it began
        const double height = q.where.height;
        Sticks k;
        k[Axis::Pitch] = 0.5;
        for (int i = 0; i < 600; ++i) g.frame(k);
        CHECK(std::fabs(g.picture().where.height - height) > 100, "it does not fly");
        g.desk->press(Press::Restart);
        for (int i = 0; i < 5; ++i) g.frame();
        CHECK(std::fabs(g.picture().where.height - p.height) < 5 && std::fabs(g.now().out[OC_TAS] - p.speed) < 2 && g.now().tv[OC_TV_HANDS] > 0.5 && g.now().guard[OC_GUARD_ON] > 0.5, "begun again elsewhere: %.0f m, %.0f m/s", g.picture().where.height, g.now().out[OC_TAS]);
    }
    {   // in the ground, or too slow: said, and nothing flies
        Guest g({46.5, 8, 0, 5000, 20, 15000});
        for (int i = 0; i < 4; ++i) g.frame();
        CHECK(g.picture().refused, "taken: level at 20 m/s");
    }
}

// The place and the ways the desk gives against the sphere's own trigonometry, all over the Earth, and far from where it began.
void thePlaceIsTheEarths() {
    std::mt19937 r(3);
    std::uniform_real_distribution<double> u(-1, 1);
    double worst = 0, turn = 0;
    for (int i = 0; i < 4000; ++i) {
        const double lat0 = 89 * u(r), lon0 = 180 * u(r), lat = std::asin(u(r)) / RAD, lon = 180 * u(r), h = 2e5 * (1 + u(r));
        const auto ecef = [](double la, double lo) { return Vec3{std::cos(la * RAD) * std::cos(lo * RAD), std::cos(la * RAD) * std::sin(lo * RAD), std::sin(la * RAD)}; };
        const Vec3 U = ecef(lat0, lon0), E{-std::sin(lon0 * RAD), std::cos(lon0 * RAD), 0}, N = cross(U, E), p = ecef(lat, lon) * (EARTH_M + h);
        const Vec3 site{dot(p, E), dot(p, N), dot(p, U) - EARTH_M};
        const Where w = whereIs(site, lat0, lon0);
        worst = std::fmax(worst, std::fmax(std::fabs(w.lat - lat) * 111195, std::fmax(apart(w.lon, lon) * 111195 * std::cos(lat * RAD), std::fabs(w.height - h))));
        // a metre north and a metre east from there, by the sphere, are where the axes say
        const double d = 1 / 111194.93;
        const Vec3 n1 = ecef(lat + d, lon) * (EARTH_M + h) - p, e1 = ecef(lat, lon + d / std::cos(lat * RAD)) * (EARTH_M + h) - p;
        const auto toSiteAxes = [&](Vec3 v) { return unit(Vec3{dot(v, E), dot(v, N), dot(v, U)}); };
        turn = std::fmax(turn, std::fmax(length(toSiteAxes(n1) - w.north), length(toSiteAxes(e1) - w.east)));
    }
    std::printf("  4,000 places: at worst %.1e m off, and the ways %.1e rad\n", worst, turn);
    CHECK(worst < 1e-6 && turn < 1e-5, "%.2e m, %.2e", worst, turn);
    // laid on a host's Earth, whichever way that lies and wherever the flight has come to: what stands so by the level frame here stands so by the host's there.
    // (Near the start this level is the site's own axes, and the turns may be multiplied either way about: nobody would see it until a thousand kilometres on.)
    const auto any = [&] { return Pose{Vec3{u(r), u(r), u(r)} * 1e6, unit(Quat{u(r), u(r), u(r), u(r)})}; };
    const auto by = [](const Pose& frame, const Pose& thing) { return Pose{frame.at + rotate(frame.turn, thing.at), frame.turn * thing.turn}; };
    double off = 0;
    for (int i = 0; i < 1000; ++i) {
        const Pose level = any(), host = any(), thing = any(), is = laid(by(level, thing), level, host), should = by(host, thing);
        off = std::fmax(off, length(is.at - should.at) + length(rotate(is.turn, {1, 2, 3}) - rotate(should.turn, {1, 2, 3})));
    }
    CHECK(off < 1e-6, "laid on a host's Earth it stands %.2e off", off);
}

// The keys of the crews, the Ring and the other start points do nothing, and no word of them is said.
void nothingOfTheGameComesWithIt() {
    Guest g({46.5, 8, 40, 5000, 220, 15000});
    for (int i = 0; i < 30; ++i) g.frame();
    const unsigned flight = g.now().flight;
    const auto clean = [&](const char* when) {
        const Picture& q = g.picture();
        std::string words = q.status.line + q.status.hint + q.say;
        for (const std::string& l : q.lines) words += l;
        for (const std::string& l : q.help) words += l;
        for (const char* no : {"Ring", "RING ", "crew", "CREW", "Space", "KDFW", "17C", "DOCK", "hub", "deck", "START", "orbit (", "Dallas"}) CHECK(words.find(no) == std::string::npos, "%s: \"%s\" is said: %s", when, no, words.c_str());
    };
    for (int p = 0; p < (int)Press::Count; ++p) {
        const Press what = (Press)p;
        if (what == Press::Restart) continue;
        g.desk->press(what);
        for (int i = 0; i < 3; ++i) g.frame();
        const Picture& q = g.picture();
        clean(nameOf(what));
        CHECK(whole(g.now().out[OC_AUTO]) == OC_AUTO_OFF && g.now().flight == flight && q.warp == 1, "%s did something that is no guest's", nameOf(what));
        CHECK(q.view != View::FromRing && !q.station.shown && !q.port.shown && !q.pad.shown, "%s: something of the Ring's is shown", nameOf(what));
    }
    // nor in five minutes of being thrown about, high and low, with the wheels down and up, on the ground and off it
    std::mt19937 r(8);
    std::uniform_real_distribution<double> u(-1, 1);
    Sticks k;
    std::set<std::string> lines;
    for (int i = 0; i < 60 * 300; ++i) {
        if (i % 90 == 0) { k[Axis::Pitch] = u(r); k[Axis::Roll] = u(r) > 0.3 ? u(r) : 0; k[Axis::Throttle] = u(r); }
        if (i % 1500 == 700) g.desk->press(i % 3000 == 700 ? Press::Gear : Press::Hands);
        if (i % 6000 == 5999) g.desk->press(Press::Restart);
        g.frame(k);
        if (i % 7 == 0) { clean("in flight"); lines.insert(g.picture().status.line); }
    }
    std::printf("  five minutes of it, %zu different status lines, not a word of the game's own\n", lines.size());
    CHECK(lines.size() > 8, "%zu lines ask nothing", lines.size());
}

// What the core is told is the host's ground: near by to a hand's breadth, further off no lower than it is; the same answer to
// the same question from one grid to the next; and a few places a frame are enough for it.
void theGroundIsServedFromGrids() {
    Ground ground;
    static Ground::Spot spots[4000];
    static double metres[4000];
    const auto smooth = [](double la, double lo) { return 1500 + 900 * std::sin(la * 260) * std::sin(lo * RAD * 10313); };
    double lat = 46.5, lon = 179.9;   // across the date line
    long long first = 0, asked = 0;
    const auto serve = [&](int budget) {
        ground.about(lat, lon, 2000);
        const int n = ground.wanted(spots, budget);
        for (int i = 0; i < n; ++i) { metres[i] = smooth(spots[i].lat, spots[i].lon); CHECK(std::fabs(spots[i].lat) <= 90 && std::fabs(spots[i].lon) <= 180, "a place off the Earth"); }
        ground.told(metres, n);
        return n;
    };
    while (!ground.ready()) first += serve(4000);
    double near = 0, far = 0, changed = 0, mean = 0;
    int behind = 0, looked = 0;
    std::mt19937 r(5);
    std::uniform_real_distribution<double> u(-1, 1);
    const auto t0 = std::chrono::steady_clock::now();
    double sum = 0;
    for (int i = 0; i < 2000000; ++i) sum += ground.at(lat + 0.01 * u(r), lon + 0.01 * u(r));
    const double each = std::chrono::duration<double>(std::chrono::steady_clock::now() - t0).count() / 2e6;
    for (int frame = 0; frame < 60 * 60; ++frame) {   // a minute at 340 m/s, north-east
        const double before = ground.at(lat + 0.004, lon + 0.004);
        const int n = serve(200);
        asked += n;
        changed = std::fmax(changed, std::fabs(ground.at(lat + 0.004, lon + 0.004) - before));
        lat += 340 / 60.0 * 0.7 / 111195;
        lon += 340 / 60.0 * 0.714 / (111195 * std::cos(lat * RAD));
        if (lon > 180) lon -= 360;
        for (int k = 0; k < 20; ++k) {
            const double a = lat + 0.0075 * u(r), b = lon + 0.0095 * u(r), c = lat + 0.125 * u(r), d = lon + 0.18 * u(r);
            near = std::fmax(near, std::fabs(ground.at(a, b) - smooth(a, b)));
            const double low = smooth(c, d) - ground.at(c, d);
            ++looked;
            mean -= low;
            if (low > 30) ++behind;
            far = std::fmax(far, low);
        }
    }
    std::printf("  filled with %lld places; then a minute at 340 m/s across the date line with %.0f a frame; %.0f ns an answer%s\n", first, asked / 3600.0, each * 1e9, sum > 0 ? "" : ", and they are not heights");
    std::printf("  within 0.8 km %.1f m off at the most; to 14 km never more than %.0f m under the true ground, %.0f m over it on the average; a place's own answer moved by %.2f m at the most\n", near, far, mean / looked, changed);
    CHECK(near < 3, "near by it is %.1f m off", near);   // of mountains whose sides stand at 64 degrees
    CHECK(far < 90 && behind < looked / 50, "far off it is %.0f m too low, %d times of %d", far, behind, looked);
    CHECK(changed < 0.01, "the answer to one question changed by %.2f m", changed);
    CHECK(asked < 3600 * 60, "%.0f places a frame", asked / 3600.0);
    // a pole, and the ground under the sea
    Ground pole;
    lat = -89.98; lon = 30;
    while (!pole.ready()) { pole.about(lat, lon, 4000); const int n = pole.wanted(spots, 4000); for (int i = 0; i < n; ++i) metres[i] = spots[i].lat < -89.9 ? 2830 : -30; pole.told(metres, n); }
    for (int i = 0; i < 2000; ++i) { const double a = -90 + 0.05 * std::fabs(u(r)), b = 180 * u(r); CHECK(std::fabs(pole.at(a, b) - 2830) < 1, "at the pole, %.3f %.0f: %.0f m", a, b, pole.at(a, b)); }
}

// Hands that throw it at the mountains for minutes: with the guard it never meets them, by the host's own ground and not the grid's.
void aBadPilotAmongAHostsMountains() {
    for (bool guard : {true, false}) {
        double least = 1e9;
        int wrecks = 0, flights = guard ? 6 : 4, saves = 0, most = 0;
        double slowest = 0;
        for (int f = 0; f < flights; ++f) {
            std::mt19937 r((unsigned)(40 + f));
            std::uniform_real_distribution<double> u(-1, 1);
            Guest g({46.5 + f, 8 + 0.3 * f, 60.0 * f, 3000, 230, 12000}, alps, guard);
            Sticks k;
            for (int i = 0; i < 60 * 90; ++i) {   // a minute and a half each
                if (i % 40 == 0) { k[Axis::Pitch] = u(r) < 0.35 ? -1 : u(r); k[Axis::Roll] = u(r) * (u(r) > 0 ? 1 : 0.2); k[Axis::Throttle] = u(r) > 0 ? 0.6 : -0.3; }
                g.frame(k);
                if (g.now().out[OC_CRASHED] > 0) { ++wrecks; break; }
                least = std::fmin(least, g.clear());
            }
            saves += whole(g.now().guard[OC_GUARD_SAVES]);
            most = std::max(most, g.most);
            slowest = std::fmax(slowest, g.picture().slowest);
        }
        std::printf("  %s: %d flights of 90 s, %d wrecks, taken %d times; its middle never nearer to the true ground than %.1f m; at the most %d places asked in a frame; the slowest step %.1f ms\n", guard ? "with the guard" : "without it", flights, wrecks, saves, least, most, slowest * 1000);
        if (guard) CHECK(wrecks == 0 && saves > 10 && least > 1, "%d wrecks, %d saves, %.1f m", wrecks, saves, least);
        else CHECK(wrecks >= flights - 1, "only %d of %d were lost: the test asks nothing", wrecks, flights);
    }
}

void itStandsOnAHostsFieldAndLeavesIt() {
    Guest g({39.86, -104.67, 90, 0, 0, 12000}, [](double, double) { return 1655.0; });
    for (int i = 0; i < 180; ++i) g.frame();
    CHECK(!g.picture().refused && std::fabs(g.picture().where.height - 1655 - 2.95) < 0.15 && g.now().out[OC_ON_GROUND] > 0.5, "it stands at %.2f m", g.picture().where.height);
    CHECK(g.picture().gearDown, "with its wheels up");
    g.desk->press(Press::Brake);
    g.desk->press(Press::Full);
    Sticks k;
    double left = -1;
    for (int i = 0; i < 60 * 40; ++i) {
        k[Axis::Pitch] = g.now().out[OC_TAS] > 85 && g.now().out[OC_PITCH_DEG] < 12 ? 0.5 : 0;
        g.frame(k);
        if (left < 0 && g.clear() > 20) left = g.now().out[OC_T];
    }
    std::printf("  from a field 1,655 m up: 20 m over it after %.1f s, and %.0f m half a minute on\n", left - 3, g.clear());
    CHECK(left > 0 && g.clear() > 300 && !(g.now().out[OC_CRASHED] > 0), "it did not get away");
}

// A mark is where the thing is for the eye that sees it; the words are on the screen; and the horizon is the world's.
void theDisplayIsWhereThingsAre() {
    Guest g({46.5, 8, 40, 5000, 220, 15000});
    for (int i = 0; i < 60; ++i) g.frame();
    Display d;
    Screen s;
    layOut(g.picture(), s, &d);
    const size_t outside = d.strokes.size();
    CHECK(outside > 10 && d.letters.size() >= 8, "outside there are %zu strokes and %zu words", outside, d.letters.size());
    g.desk->press(Press::NextView);
    for (int i = 0; i < 5; ++i) g.frame();
    const Picture& p = g.picture();
    CHECK(p.view == View::Cockpit, "not in the cockpit");
    layOut(p, s, &d);
    CHECK(d.strokes.size() > outside + 40, "in the cockpit no ladder: %zu strokes", d.strokes.size());
    double x, y, hx, hy;
    CHECK(onScreen(p.camera, p.nose.at, s, &x, &y) && std::fabs(x - s.wide / 2) < 2 && y > 0 && y < s.tall / 2, "the nose's mark at %.0f, %.0f", x, y);   // the eye looks a little down over it
    // a place dead ahead on the horizon, by the sphere: the horizon's long rungs are at its height on the screen
    const Vec3 up = axis(p.level, {0, 0, 1}), nose = axis(p.craft, {1, 0, 0}), flat = unit(nose - up * dot(nose, up));
    CHECK(onScreen(p.camera, p.camera.at + flat * 1e7, s, &hx, &hy), "no horizon ahead");
    int near = 0;
    for (const Stroke& k : d.strokes) near += std::fabs(k.y0 - hy) < 3 && std::fabs(k.x1 - k.x0) > 60;
    CHECK(near >= 2, "no rung on the horizon, at %.0f", hy);
    for (const Stroke& k : d.strokes) CHECK(std::isfinite(k.x0 + k.y0 + k.x1 + k.y1) && k.x0 > -200 && k.x0 < s.wide + 200 && k.y0 > -200 && k.y0 < s.tall + 200, "a stroke off the screen");
    for (const Letters& l : d.letters) CHECK(!l.text.empty() && l.x >= 0 && l.x <= s.wide && l.y >= 0 && l.y <= s.tall, "words off the screen: %s", l.text.c_str());
}

void aGuestsFlightIsTaped() {
    std::string text;
    unsigned end = 0;
    {
        Guest g({46.5, 8, 40, 5000, 220, 15000});
        Sticks k;
        for (int i = 0; i < 1500; ++i) { k[Axis::Pitch] = std::sin(i * 0.01); k[Axis::Roll] = std::cos(i * 0.007); g.frame(k); }
        g.desk->press(Press::Help);
        end = g.now().step;
        g.desk->press(Press::SaveTape);
        for (int i = 0; i < 10 && !g.desk->tape(&text); ++i) g.frame();
    }
    CHECK(!text.empty() && end > 1000, "no tape");
    Guest g({0, 0, 0, 3000, 200, 1000});
    std::string why;
    CHECK(g.desk->fly(text, &why), "%s", why.c_str());
    for (int i = 0; i < 5; ++i) g.frame();
    CHECK(g.desk->last().playing == Playing::Replaying, "it is not replayed");
    for (int i = 0; i < 1700 && g.desk->last().playing != Playing::Live; ++i) { g.frame(); CHECK(g.desk->last().playing != Playing::Parted, "it parted at step %lld", g.desk->last().partedAt); if (g.desk->last().playing == Playing::Parted) break; }
    std::printf("  a tape of %zu bytes, flown again to step %lld\n", text.size(), g.now().step);
    CHECK(g.now().step + 5 >= (long long)end, "it stopped at %lld of %u", g.now().step, end);
}

}   // namespace

int main(int argc, char** argv) {
    static const check::Test TESTS[] = {
        {"it_begins_where_it_is_asked_and_there_again", itBeginsWhereItIsAskedAndThereAgain},
        {"the_place_is_the_earths", thePlaceIsTheEarths},
        {"nothing_of_the_game_comes_with_it", nothingOfTheGameComesWithIt},
        {"the_ground_is_served_from_grids", theGroundIsServedFromGrids},
        {"a_bad_pilot_among_a_hosts_mountains", aBadPilotAmongAHostsMountains},
        {"it_stands_on_a_hosts_field_and_leaves_it", itStandsOnAHostsFieldAndLeavesIt},
        {"the_display_is_where_things_are", theDisplayIsWhereThingsAre},
        {"a_guests_flight_is_taped", aGuestsFlightIsTaped},
    };
    return check::main(TESTS, argc, argv);
}
