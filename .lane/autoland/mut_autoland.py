# Ways the autoland could be broken, each with the test that must see it. Run from anywhere:
#   python3 .lane/ring-air/mutate.py .lane/autoland/mut_autoland.py <a scratch folder>
# The runner works on copies; a mutation's old text must stand in its file exactly once.
A, P, K, F, R, S = 'core/autoland.cpp', 'core/deck_plan.cpp', 'core/deck.cpp', 'core/fd.cpp', 'core/ring_air.cpp', 'core/scene.cpp'
T, C = 'test_autoland ', 'test_scene '
MUTATIONS = [
 # refused, reserve
 ('refused, the craft taken from whoever flew it', A, 'if (no) { s.autoMode = was; return; }', 'if (no) { s.autoMode = OC_AUTO_OFF; return; }', T + 'refused_changes_nothing'),
 ('refused, but the crew\'s memory touched', A, '    k.refused = no;\n    if (no)', '    k.refused = no;\n    s.deck.v1 += 1e-9;\n    if (no)', T + 'refused_changes_nothing'),
 ('taken with the roof on', A, 'int no = ringOpen(s) ? landingBarred(s) : OC_AL_NO_ROOFED;', 'int no = landingBarred(s);', T + 'refused_changes_nothing'),
 ('the reserve not asked again with the plan made', A, 'if (got > 0 && s.prop - propFor(', 'if (got > 1 && s.prop - propFor(', T + 'keeps_the_reserve'),
 ('the descent left out of the reckoning', A, 'Left L{down, pull * down};', 'Left L{down, 0};', T + 'keeps_the_reserve'),
 # the path
 ('no Coriolis for the sink', A, 'psid * psid - 2 * SLOPE * u * psid) /', 'psid * psid) /', T + 'the_schedule_holds_the_lean'),
 ('the lean eased off in three seconds', A, 'const double EASE = 8; ', 'const double EASE = 3; ', T + 'the_schedule_holds_the_lean'),
 ('the path a tenth steeper than the header says', A, 'const double SLOPE = std::tan(GLIDE);', 'const double SLOPE = 1.1 * std::tan(GLIDE);', T + 'the_schedule_holds_the_lean'),
 # the plan
 ('the plan blind to where the turning frame goes', P, 'transitionRamped(A, dts[k], Phi, G0, G1);', 'transitionRamped(A, dts[k] * 1.0005, Phi, G0, G1);', T + 'the_ramped_plan_is_the_motion'),
 ('the plan\'s jerk half as much again', P, '(tn[k] >= sp.softFrom - 1e-9 ? sp.softJerk : sp.jerk) * dts[k]', '(tn[k] >= sp.softFrom - 1e-9 ? sp.softJerk : 1.5 * sp.jerk) * dts[k]', T + 'the_ramped_plan_is_the_motion'),
 ('the push turned as fast as it likes', A, 'sp.turn = TURN;', 'sp.turn = 10 * TURN;', T + 'the_ramped_plan_is_the_motion'),
 ('the plan\'s end 12 m high', A, 'sp.rN = fix.at;', 'sp.rN = fix.at + fix.up * 12;', T + 'tracks_the_path'),
 ('the spokes\' plane flown in', A, 'sp.side = k.side;', 'sp.side = 0;', T + 'clears_the_ring'),
 # the touch, the pad
 ('the legs met at half a metre a second', A, 'const double V_DOWN = 0.25; ', 'const double V_DOWN = 0.5; ', T + 'lands_on_each_pad'),
 ('the nearest pad, whatever was asked for', A, 'n.pad = k.chosen ? k.chosen - 1 : nearestPad(o);', 'n.pad = nearestPad(o);', T + 'lands_on_each_pad'),
 ('a change of pad too late to fly kept', A, '            else k = was;\n', '', T + 'a_pad_by_choice'),
 ('the pad\'s place among the stars forgotten', A, 'k.planEnd += (was.pad - pad) *', 'k.planEnd += 0 * (was.pad - pad) *', T + 'a_pad_by_choice'),
 # the air
 ('air five metres higher', R, 'const bool in = h < OC_AIR_TOP_M &&', 'const bool in = h < OC_AIR_TOP_M + 5 &&', T + 'the_air_comes_at_fifty_metres'),
 # comfort
 ('the feedback let jump', A, 'k.fb[i] += clampd(fbWant[i] - k.fb[i], -FB_JERK[i] * OC_DT, jerk * OC_DT);', 'k.fb[i] = fbWant[i]; (void)jerk;', T + 'comfort'),
 ('the cabin turned at fifteen degrees a second', A, 'const double TURN_RATE = 5 * D2R, TURN_ACC = 3 * D2R', 'const double TURN_RATE = 15 * D2R, TURN_ACC = 9 * D2R', T + 'comfort'),
 ('the push ten degrees off the seats', A, 'const double SEAT = 2 * D2R;', 'const double SEAT = 10 * D2R;', T + 'comfort'),
 ('the wings leaned for a push the small thrusters could give', A, 'give(s, L, lessAir(s, all, rate), ahead * c', 'give(s, L, lessAir(s, all + f.y * 0.4, rate), ahead * c', T + 'comfort'),
 # state
 ('a memory kept outside the state', A, 'k.tau = std::fmax(0.0, k.tau - OC_DT);', 'static long n = 0; k.tau = std::fmax(0.0, k.tau - OC_DT - (++n % 7 == 0 ? 1e-9 : 0));', T + 'replays_bit_for_bit'),
 ('a field left out of the hash', A, 'k.planEnd, k.planNext, k.quiet,', 'k.planEnd, k.planNext, 0.0,', T + 'hash_covers_the_autoland'),
 # off the path
 ('blind to being off the line', A, 'std::fabs(e.side) > side ? OC_AL_WO_LINE', 'false ? OC_AL_WO_LINE', T + 'waves_off_and_lands'),
 ('the wave-off to a hover in the air', A, 'const double WAVE_H = 60; ', 'const double WAVE_H = 45; ', T + 'waves_off_and_lands'),
 ('comfort kept all the way to the floor', A, 'return need > 0.5 * EASE_PULL[1] ?', 'return need > 1e9 ?', T + 'waves_off_and_lands'),
 ('taken up as if it were on the path', A, 'k.off[i] = at[i] - w.at[i];', 'k.off[i] = 0;', T + 'joined_part_way'),
 # from anywhere
 ('planned from beside the port', A, 'if (planFromHere(o)) beginCapture(s, t);', 'beginCapture(s, t);', T + 'from_anywhere'),
 ('the push\'s changes for nothing', A, 'const double SMOOTH = 0.6; ', 'const double SMOOTH = 0.0; ', T + 'from_all_over_the_wheel'),
 ('less time to turn at each go', A, 'if (again >= 0) quiet = std::fmax(quiet, k.quiet);', '', T + 'from_all_over_the_wheel'),
 ('a push left at the coast\'s ends', P, 'tn[k] >= sp.coastFrom - 1e-9 && tn[k] <= sp.coastTo + 1e-9)', 'tn[k] > sp.coastFrom + 1e-9 && tn[k] < sp.coastTo - 1e-9)', T + 'from_all_over_the_wheel'),
 ('the spoke that is coming not looked for', A, 'planFromHere(o) ? swept(o) :', 'planFromHere(o) ? false :', T + 'from_all_over_the_wheel'),
 ('a plan not looked at before it is flown', A, ' || !planClear(s, k.plan)) return -1;', ') return -1;', T + 'looked_at_before_it_is_flown'),
 ('the way to the hold point not looked at', A, 'if (!roomAt(s, p, room)) return false;', '', T + 'looked_at_before_it_is_flown'),
 ('the crew blind to the wind', K, 'const V3 wind = ringWind(s, t, s.r);', 'const V3 wind{0, 0, 0};', T + 'lands_in_a_wind'),
 ('flown on with the roof put back', A, 'if (!ringOpen(s)) {   // the roof put back on', 'if (false) {   // the roof put back on', T + 'a_roof_put_back_ends_it'),
 # what it says, and a person flying by it
 ('five seconds more than it takes', A, 'L.time += settle;', 'L.time += settle + 5;', T + 'what_it_says_comes_true'),
 ('no sink in the cues', A, 'q->rate[1] = SLOPE * (so > 0 ? -p.u : 0) + over;', 'q->rate[1] = over;', T + 'flown_by_hand_on_the_cues'),
 ('the hold no faster down from high up', K, 'down = ringOpen(s) ?', 'down = false ?', T + 'flown_by_hand_on_the_cues'),
 ('the director\'s capture not flown on', F, 'from == OC_AUTO_AUTOLAND ? s.autoland : AutolandState{};', 'AutolandState{};', T + 'the_director_flies_the_capture_on'),
 # with everything wrong
 ('no feedback along the deck', A, 'fb[0] = K_HV_H * (K_HP_H * (w.at[0] - s) + (w.rate[0] - o.sd));', 'fb[0] = 0;', T + 'monte_carlo_development'),
 # the start point at the fix
 ('the start point at the fix with the roof on', S, '    g.ringAir.open = OC_WORLD_OPEN;\n', '', C + 'each_is_where_it_says'),
 ('at the fix, the hands holding the gear up', S, 'handsAt(0.5, 1, 0);\n    return autolandAtFix', 'handsAt(0.5, 0, 0);\n    return autolandAtFix', C + 'each_is_where_it_says'),
 ('at the fix with the cabin still', A, '    s.w = irot(s.q, f.y * o.psid);\n', '    s.w = {0, 0, 0};\n', C + 'starts_in_balance'),
]
