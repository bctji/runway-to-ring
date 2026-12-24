// One crew called while another flies, near the Ring: at every half second of the first forty of its flight.
#define main test_main
#include "../quicke/test/test_ring_guard.cpp"
#undef main
int main() { setvbuf(stdout, 0, _IOLBF, 0);
    const char* CREW[] = {"off", "crew", "approach", "return", "dock", "deck", "take-off", "autoland", "show"}; int all = 0, bad[2] = {0, 0};
    struct From { int scene, crew; }; const From from[] = {{OC_SCENE_DECK, OC_AUTO_TAKEOFF}, {OC_SCENE_HOVER, OC_AUTO_DECK}, {OC_SCENE_APPROACH, OC_AUTO_AUTOLAND}, {OC_SCENE_PORT, OC_AUTO_DECK}, {OC_SCENE_PORT, OC_AUTO_AUTOLAND}, {OC_SCENE_HOVER, OC_AUTO_TAKEOFF}};
    for (const From& f : from) for (int to : {OC_AUTO_DOCK, OC_AUTO_DECK, OC_AUTO_TAKEOFF, OC_AUTO_AUTOLAND, OC_AUTO_RETURN}) { if (to == f.crew) continue;
        int n = 0, struck[2] = {0, 0}, held = 0;
        for (double at = 1; at < (f.scene == OC_SCENE_PORT ? 100 : 40); at += f.scene == OC_SCENE_PORT ? 14 : 4) for (int on = 0; on < 2; ++on) {
            oc_reset(32.8968, -97.0380, 180.0); oc_world(1); oc_scene(f.scene); if (get(OC_AUTO) != 0) oc_auto(OC_AUTO_OFF); oc_guard(on); oc_controls(0, 0, 0, 0, 0, 0, 0, 1, 0); oc_step(25); oc_auto(f.crew); oc_step((int)(at * 50));
            if ((int)get(OC_AUTO) != f.crew || get(OC_CRASHED) > 0) continue; oc_auto(to); if ((int)get(OC_AUTO) != to) continue; n += on; double h = 0;
            for (int i = 0; i < 50 * 45 && get(OC_CRASHED) == 0; ++i) { oc_step(1); h += gd(OC_GUARD_FLYING); } struck[on] += get(OC_CRASHED) > 0; held += h > 0; }
        all += n; bad[0] += struck[0]; bad[1] += struck[1]; if (n) std::printf("%-9s called while the %-9s flies (from %d): %3d calls, wrecked %2d without the guard, %2d with; held in %d\n", CREW[to], CREW[f.crew], f.scene, n, struck[0], struck[1], held); }
    std::printf("in all %d calls: %d wrecked without, %d with\n", all, bad[0], bad[1]);
}
