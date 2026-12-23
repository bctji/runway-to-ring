// words_dump - what the bridge says (Bridge/Words.h) at a few thousand moments of flights that go everywhere, with the
// readouts it said it from, for test/words.test.mjs to put the page's words to the same readouts. A line of JSON for each
// moment; then numbers, each with the bridge's text of it. MIT.

#include "Bridge/Desk.h"
#include "Bridge/Flight.h"
#include "Bridge/Words.h"

#include <cstdio>
#include <cstdlib>
#include <random>

using namespace rtr;

namespace {

void numbers(const char* key, const double* v, int n) {
    std::printf(",\"%s\":[", key);
    for (int i = 0; i < n; ++i) std::printf(std::isfinite(v[i]) ? "%s%.17g" : "%snull", i ? "," : "", v[i]);
    std::printf("]");
}
void text(const char* key, const std::string& s) {
    std::printf(",\"%s\":\"", key);
    for (char c : s) std::printf(c == '"' || c == '\\' ? "\\%c" : "%c", c);
    std::printf("\"");
}

void say(const char* flight, const Snapshot& s, const Seat& seat) {
    const Status st = status(s, seat);
    std::printf("{\"flight\":\"%s\",\"warp\":%g,\"skipping\":%d,\"brake\":%g,\"throttle\":%.17g,\"homeward\":%d,\"lastCrew\":%d,\"walking\":%d", flight, seat.warp, seat.skipping ? 1 : 0, seat.hands.brake, seat.hands.throttle, seat.homeward ? 1 : 0, seat.lastDeckCrew, s.walking);
    text("view", seat.view);
    numbers("out", s.out, OC_COUNT);
    numbers("dock", s.dock, OC_DOCK_COUNT);
    numbers("deck", s.deck, OC_DECK_COUNT);
    numbers("ret", s.ret, OC_RET_COUNT);
    numbers("walk", s.walk, OC_WALK_COUNT);
    text("line", st.line);
    text("hint", st.hint);
    std::printf(",\"lines\":[");
    const std::vector<std::string> lines = readouts(s, seat);
    for (size_t i = 0; i < lines.size(); ++i) {
        std::printf("%s\"", i ? "," : "");
        for (char c : lines[i]) std::printf(c == '"' || c == '\\' ? "\\%c" : "%c", c);
        std::printf("\"");
    }
    std::printf("]}\n");
}

struct Game {
    std::unique_ptr<Link> link;
    std::unique_ptr<Desk> desk;
    const char* name;
    explicit Game(const char* n) : name(n) {
        std::string why;
        link.reset(new Link(Flight::claim(&why), false));
        desk.reset(new Desk(link.get(), Options{}));
        desk->frame(0.02, {});
    }
    const Snapshot& now() const { return desk->last().now; }
    // `seconds` of flight at `warp`, said every `every` frames
    void run(double warp, double seconds, int every, const Sticks& k = {}) {
        const double end = now().out[OC_T] + seconds;
        for (int i = 0; i < 400000 && now().out[OC_T] < end; ++i) {
            desk->setWarp(warp);
            desk->frame(1.0 / 60, k);
            if (i % every == 0) say(name, now(), desk->seat());
        }
    }
    void press(Press p) { desk->press(p); desk->frame(1.0 / 60, {}); desk->frame(1.0 / 60, {}); say(name, now(), desk->seat()); }
};

}   // namespace

int main() {
    {   // the crew out: to orbit, the hub, aboard; and down onto the deck and off it
        Game g("out");
        g.run(1, 25, 60);
        g.run(50, 800, 8);
        g.press(Press::Approach);
        g.run(50, 700, 8);
        g.press(Press::Dock);
        g.run(20, 500, 8);
        g.press(Press::Walk);
        Sticks walk;
        walk[Axis::Pitch] = -1;
        g.run(1, 20, 20, walk);
        g.press(Press::Crew);   // a jump
        g.press(Press::Ball);
        g.run(1, 12, 15);
        for (int i = 0; i < 4; ++i) { g.press(Press::Walk); g.run(10, 60, 10, walk); }
    }
    {
        Game g("deck");
        g.desk->scene(OC_SCENE_PORT);
        g.run(1, 1, 10);
        g.press(Press::Deck);
        g.run(20, 700, 10);
        g.press(Press::Takeoff);
        g.run(20, 500, 10);
        g.press(Press::Crew);
        g.press(Press::Hold5);
        g.run(5, 60, 10);
    }
    {   // home, from the edge of the air to a stop; and the pilot at the controls on the way
        Game g("home");
        g.desk->scene(OC_SCENE_ENTRY);
        g.run(50, 1500, 8);
        g.press(Press::Crew);
        g.run(5, 40, 10);
        g.press(Press::Crew);
        g.run(50, 1500, 8);
    }
    {   // and its beginning: away from the hub, the wait for a pass
        Game g("leaving");
        g.desk->scene(OC_SCENE_ORBIT);
        g.run(1, 1, 10);
        g.press(Press::Return);
        g.run(100, 4000, 20);
        g.press(Press::Return);
        for (int i = 0; i < 4000 && g.desk->seat().skipping; ++i) { g.desk->frame(1.0 / 60, {}); if (i % 10 == 0) say("leaving", g.now(), g.desk->seat()); }
        g.run(20, 400, 10);
    }
    {   // by hand, badly
        Game g("hand");
        std::mt19937 r(11);
        std::uniform_real_distribution<double> u(-1, 1);
        g.press(Press::Crew);
        g.press(Press::Full);
        g.run(5, 20, 5);
        g.press(Press::Brake);
        Sticks k;
        for (int i = 0; i < 60; ++i) {
            k[Axis::Pitch] = u(r); k[Axis::Roll] = u(r); k[Axis::Yaw] = u(r) * 0.3;
            if (i % 9 == 4) g.press((Press)((int)Press::Hold0 + (i / 9) % 4));
            if (i == 20) g.press(Press::Gear);
            g.run(5, 6, 6, k);
        }
        for (Press p : {Press::Slower, Press::Slower, Press::Slower, Press::Slower}) g.press(p);
    }
    // numbers: at random, at every size, and on the edges that rounding turns on
    std::mt19937_64 r(3);
    std::uniform_real_distribution<double> u(0, 1);
    for (int i = 0; i < 20000; ++i) {
        const double size = std::pow(10, u(r) * 14 - 5);
        double v = (u(r) < 0.5 ? -1 : 1) * size * u(r);
        if (i % 4 == 0) v = std::round(v * 8) / 8;                     // ties, which a double holds exactly
        if (i % 4 == 1) v = std::nextafter(std::round(v * 100) / 100 + 0.005, i % 8 == 1 ? 1e300 : -1e300);   // and ones it does not
        const int d = i % 4;
        std::printf("{\"number\":%.17g,\"decimals\":%d", v, d);
        text("num", num(v, d));
        text("fixed", fixed(v, d));
        text("distance", distance(std::fabs(v)));
        text("clock", clockTime(v));
        text("wait", wait(std::fabs(v)));
        std::printf("}\n");
    }
    return 0;
}
