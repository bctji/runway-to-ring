G = 'core/ring_guard.cpp'
T = 'test_ring_guard '
FIVE = T + 'a_reviewers_five'
# All but two of these are caught (the last nine were added with the mends for the floor at speed, 2026-12-25, and each was seen to turn its test red). Two survive, 'the swing still to come' and 'the port's own rules': rules no flight here has needed, kept all the same.
MUTATIONS = [
 ('every step of the hands let stand', G, 'if (!waits && findWay(then, true, bareOf(was), false, TRIES, &r.looked, &w, &l) && (w.kind == WING || !dry(then, o))) {', 'if (!waits && (findWay(then, true, bareOf(was), false, TRIES, &r.looked, &w, &l), true)) {', T + 'off_the_floor_and_back'),
 ('the tank not looked at over the floor', G, ('bool dry(const State& s, const Over& o) { return !s.deck.onDeck &&', 'return s.prop > 0.8 * toLand(s, o);\n}'), ('bool dry(const State& s, const Over& o) { return false && !s.deck.onDeck &&', 'return true;\n}'), T + 'it_lands_before_the_tank_is_dry'),
 ('the tank not counted over the walls\' tops', G, 'if (!ringOpen(s) || std::fabs(o.c) >= W2 || o.h < R - OC_RING_RIM_M) return false;', 'if (true) return false;', T + 'it_lands_before_the_tank_is_dry'),
 ('a way out given up for a landing that is only clear for twelve seconds', G, 'const bool out = s.prop < 0.8 * toLand(s, o) &&', 'const bool out = false && s.prop < 0.8 * toLand(s, o) &&', T + 'falling_in_short_of_a_landing'),
 ('a look all the way down taken for a landing when nothing was struck', G, ('if (w.kind == SETTLE) { l.safe = !landed; return l; }', 'LAND_STEPS = 2500;'), ('if (w.kind == SETTLE) { l.safe = true; return l; }', 'LAND_STEPS = 600;'), T + 'falling_in_short_of_a_landing'),
 ('no brakes', G, ('if (s.deck.onDeck && s.gear && norm(o.u) < 15) w[n++] = brakes;', 'if (s.deck.onDeck && s.gear && norm(o.u) >= 15) w[n++] = brakes;'), ('(void)brakes;', ''), FIVE),
 ('the hands let ever nearer to a wall', G, '(fresh ? 0.3 : 0.01)', '0.01', FIVE),
 ('a coast clear for 25 s enough with a dry tank', G, '> 1.2 * speed + 60 ? COAST_S : FAR_S;', '> -1 ? COAST_S : FAR_S;', FIVE),
 ('the dying push counted whole though the tank is empty', G, '(norm(s.w) > 0.15 || runsOut)', '(norm(s.w) > 0.15 || (runsOut && false))', FIVE),
 ('a crew handed the craft at once', G, 'if (waits && !k.flying) waits = !crewClears(s);', 'if (waits) waits = false;', FIVE),
 ('a crew judged by how the craft lies', G, 'if (waits && !k.flying) waits = !crewClears(s);', 'if (waits && !k.flying) waits = !orderly(s);', T + 'a_crew_has_the_craft_at_once'),
 ('a crew called out of another crew\'s flight not looked at', 'core/orbit_core.cpp', '&& ringGuardHas(g)) g.guard.minds = 1;', '&& ringGuardHas(g)) {}', FIVE),
 ('the swing still to come not counted', G, 'askew + on > 0.3 ||', 'askew + 0 * on > 0.3 ||', T + 'random_hands_off_the_deck'),
 ('a hover taken for one that can stop at any speed', G, 'if (!holdsLane(s, o)) return false;', '', T + 'aimed_at_the_floor_and_the_walls'),
 ('the port\'s own rules not asked at its edge', G, 'if (l.room <= 0 && o.p.y < 0 && o.rho < OC_HUB_RADIUS_M + ROOM && o.p.y', 'if (false && o.p.y', FIVE),
 ('standing off the Ring by half the room it needs', G, 'const double ROOM = 25; ', 'const double ROOM = 9;  ', T + 'aimed_at_the_spokes_and_the_hub'),
 ('taken too soon: ten metres kept over the floor', G, 'WALL_M = 1.0, FLOOR_M = 0.5;', 'WALL_M = 1.0, FLOOR_M = 10;', T + 'a_good_pilot_docks_and_lands'),
 ('a wall called the floor', G, 'if (overBand(s, e) && wall < 15 && wall < floor) r.off = OC_DOCK_HIT_RIM;', '(void)wall; (void)floor;', T + 'says_what_it_does'),
 ('a memory kept in a static', G, 'int leftAlone(const State& s, const Over& o, const Way& w, const Look& l) {', 'int leftAlone(const State& s, const Over& o, const Way& w, const Look& l) {\n    static int odd = 0;\n    if (++odd % 5 == 0) return 5;', T + 'the_same_twice_and_resumed'),
 ('the wing\'s way not given what the air turns the craft with', G, 'turnAt(s, L, rates + irot(s.q, f.y * o.psid), true);', 'turnAt(s, L, rates + irot(s.q, f.y * o.psid), false);', T + 'round_the_floor_at_speed'),
 ('the wing\'s way offered only under 260 m/s', G, ('if (overBand(s, o) && ringOpen(s) && std::fabs(o.us) > 55 && o.h < (band ? 90 : 250))', 'if (way->kind != WING && way->kind != SETTLE && way->kind != ROLL && s.autoMode == OC_AUTO_OFF) {'), ('if (band && ringOpen(s) && std::fabs(o.us) > 55 && o.h < 90)', 'if ((way->kind == STAND || way->kind == RISE) && s.autoMode == OC_AUTO_OFF) {'), T + 'round_the_floor_at_speed'),
 ('the wing\'s way pulling 18 m/s2 over the weight at the most, whatever the sink', G, ('std::fmax(18.0, WING_G * G0 - weight));', 'std::fmax(1.6 * (wh - o.hd - 0.6 * felt), stop), -4, most)'), ('18.0);', '1.6 * (wh - o.hd - 0.6 * felt), -4, most)'), T + 'round_the_floor_at_speed'),
 ('the wing\'s way never pushing down', G, 'alpha = lift < 1 ? clampd(lift / per, -0.5 * WING_ALPHA, 1.0 / per) : clampd(norm(want) / per, 0.0, WING_ALPHA);', 'alpha = clampd(norm(want) / per, 0.0, WING_ALPHA);', T + 'round_the_floor_at_speed'),
 ('the way out of the wheel flown broadside in thick air', G, 'return 0.5 * air[OC_AIR_RHO] * dot(o.u, o.u) > BROADSIDE_PA;', 'return false;', T + 'round_the_floor_at_speed'),
 ('the wing\'s way against the spin alone', G, ('L.qbar > 2500 && std::fabs(o.us) > 60 && std::fabs(L.beta) < 0.2', 'ringOpen(s) && std::fabs(o.us) > 55 && o.h < (band ? 90 : 250)', 'L.qbar > 2500 && std::fabs(o.us) > 60 && L.alpha > -0.2'), ('L.qbar > 2500 && o.us < -60 && std::fabs(L.beta) < 0.2', 'ringOpen(s) && o.us < -55 && o.h < (band ? 90 : 250)', 'L.qbar > 2500 && o.us < -60 && L.alpha > -0.2'), T + 'with_the_spin_on_the_wing'),
 ('with the spin the wing\'s way slowed to what it is flown at against it', G, '(o.us > 0 ? WING_WITH_MS : WING_MS)', 'WING_MS', T + 'with_the_spin_on_the_wing'),
 ('a craft on the wing stood on the drive for want of what a landing takes', G, ('        if (w.kind == WING) {}\n        else if (ringOpen(s) && overBand(s, o) && std::fabs(o.us) > 55 && ahead(s, on, false, bareOf(s), false).safe) { w = on; keep(r, w); }\n        else if (out ?', '(w.kind == WING || !dry(then, o))) {'), ('        if (out ?', '!dry(then, o)) {'), T + 'little_left_on_the_wing'),
 ('flying at a wall judged by four seconds of the speed across', G, 'std::fmax(4.0, 1 + std::fabs(o.cd) / 8) * o.cd', '4 * o.cd', T + 'at_a_wall_at_speed'),
]
