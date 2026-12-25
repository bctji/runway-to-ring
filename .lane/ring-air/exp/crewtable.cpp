// Every crew called by a person at every start point near the Ring, guard on against guard off: how long the guard had the craft, and where it ended.
#define main test_main
#include "../quicke/test/test_ring_guard.cpp"
#undef main
#include "../quicke/core/orbit_scene.h"
#include <chrono>
static const char* CREW[] = {"off", "crew", "approach", "return", "dock", "deck", "take-off", "autoland", "show"};
struct End { double held = 0, first = -1, t = 0; int crashed = 0, refused = 0, docked = 0, verdict = 0, off = 0; double x = 0, y = 0, z = 0, prop = 0, most = 0; };
static double range() { return oc::norm(oc::g.r - oc::ringPos(oc::timeOf(oc::g))); }
static End fly(int crew, double seconds) {   // from the call on
    End e; auto c0 = std::chrono::steady_clock::now(); oc_auto(crew); e.most = std::chrono::duration<double, std::milli>(std::chrono::steady_clock::now() - c0).count();
    if ((int)get(OC_AUTO) != crew) { e.refused = 1; return e; }
    for (int i = 0; i < seconds * 50 && get(OC_CRASHED) == 0; ++i) {
        const auto c1 = std::chrono::steady_clock::now(); oc_step(1); e.most = std::fmax(e.most, std::chrono::duration<double, std::milli>(std::chrono::steady_clock::now() - c1).count());
        const bool had = gd(OC_GUARD_FLYING) > 0; e.held += had * OC_DT; if (had && e.first < 0) e.first = i * OC_DT; if (had) e.off = (int)gd(OC_GUARD_OFF);
        e.t = (i + 1) * OC_DT;
        if ((int)get(OC_AUTO) != crew && !had) break;   // done, or let go
        if (crew == OC_AUTO_RETURN && range() > 20000) break;
    }
    e.crashed = (int)get(OC_CRASHED); e.docked = oc::g.dock.held; e.verdict = (int)dk(OC_DECK_TD_VERDICT);
    const V3 p = oc::g.r - oc::ringPos(oc::timeOf(oc::g)); e.x = p.x; e.y = p.y; e.z = p.z; e.prop = get(OC_PROP); return e;
}
static int bad = 0;
static void row(const char* place, int crew, const End& a, const End& b) {
    if (a.refused || b.refused) { if (a.refused != b.refused) { ++bad; std::printf("  %-34s %-9s refused %d without, %d with\n", place, CREW[crew], a.refused, b.refused); } return; }
    const double apart = std::sqrt((a.x - b.x) * (a.x - b.x) + (a.y - b.y) * (a.y - b.y) + (a.z - b.z) * (a.z - b.z)); const bool same = apart == 0 && a.prop == b.prop;
    if (!same || b.held > 0) ++bad;
    std::printf("%s %-34s %-9s off: %5.0f s %s%s verdict %d | on: %5.0f s %s%s verdict %d, held %.1f s from %.1f (off %d) | %s | dearest step %.0f, %.0f ms\n", same && b.held == 0 ? " " : "*", place, CREW[crew], a.t, a.crashed ? "WRECKED" : a.docked ? "docked" : "", "", a.verdict,
        b.t, b.crashed ? "WRECKED" : b.docked ? "docked" : "", "", b.verdict, b.held, b.first, b.off, same ? "to the bit" : "differs", a.most, b.most);
}
int main() {
    const int crews[] = {OC_AUTO_APPROACH, OC_AUTO_RETURN, OC_AUTO_DOCK, OC_AUTO_DECK, OC_AUTO_TAKEOFF, OC_AUTO_AUTOLAND}; const char* scenes[] = {"runway", "aerobatics", "final", "edge", "orbit", "the port", "the approach", "the hover", "the deck", "entry"};
    for (int world = 1; world >= 0; --world) for (int scene : {5, 6, 7, 8}) { if (!world && scene == 6) continue; for (int crew : crews) { End e[2]; for (int on = 0; on < 2; ++on) {
        oc_reset(32.8968, -97.0380, 180.0); oc_world(world); if (!oc_scene(scene)) { e[on].refused = 1; continue; } oc_guard(on); if (get(OC_AUTO) != 0) oc_auto(OC_AUTO_OFF); if (scene == 6) oc_sas(OC_SAS_DECK); oc_step(25); e[on] = fly(crew, 700); }
        char w[64]; std::snprintf(w, sizeof w, "%s%s", scenes[scene], world ? "" : ", roofed"); row(w, crew, e[0], e[1]); } }
    for (double wait : {0.1, 1.6, 30.0}) for (int crew : {OC_AUTO_DECK, OC_AUTO_DOCK, OC_AUTO_RETURN, OC_AUTO_AUTOLAND}) { End e[2]; for (int on = 0; on < 2; ++on) {
        oc_reset(32.8968, -97.0380, 180.0); oc_world(1); oc_scene(5); oc_guard(on); oc_auto(OC_AUTO_DOCK); for (int i = 0; i < 40000 && !oc::g.dock.held; ++i) oc_step(1); oc_undock(); oc_step((int)(wait * 50)); e[on] = fly(crew, 700); }
        char w[64]; std::snprintf(w, sizeof w, "%.1f s after letting go of the port", wait); row(w, crew, e[0], e[1]); }
    for (double togo : {3000.0, 2400.0, 1200.0, 500.0}) { End e[2]; for (int on = 0; on < 2; ++on) {
        oc_reset(32.8968, -97.0380, 180.0); oc_world(1); oc_scene(5); oc_guard(on); oc_step(25); oc_auto(OC_AUTO_AUTOLAND); for (int i = 0; i < 40000 && !(oc_autoland_out()[OC_AL_PHASE] > 0 && std::fabs(oc_autoland_out()[OC_AL_TO_GO]) > 1 && std::fabs(oc_autoland_out()[OC_AL_TO_GO]) < togo && dk(OC_DECK_HEIGHT) < 400); ++i) oc_step(1);
        oc_auto(OC_AUTO_OFF); oc_sas(OC_SAS_DECK); oc_controls(0, 0, 0, 0.5, 0, 0, 0, 1, 0); oc_step(25); e[on] = fly(OC_AUTO_AUTOLAND, 400); }
        char w[64]; std::snprintf(w, sizeof w, "the autoland given back %.0f m out", togo); row(w, OC_AUTO_AUTOLAND, e[0], e[1]); }
    std::printf("%d not as without the guard\n", bad);
}
