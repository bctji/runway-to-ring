# Ways the autoland could be broken, each with the test that must see it. Run from anywhere:
#   python3 .lane/ring-air/mutate.py .lane/autoland/mut_autoland.py <a scratch folder>
# The runner works on copies; a mutation's old text must stand in its file exactly once.
A, W, P, K, F, R, S = 'core/autoland.cpp', 'core/autoland_way.cpp', 'core/deck_plan.cpp', 'core/deck.cpp', 'core/fd.cpp', 'core/ring_air.cpp', 'core/scene.cpp'
T, C = 'test_autoland ', 'test_scene '
MUTATIONS = [
 # refused, reserve
 ('refused, the craft taken from whoever flew it', A, 'if (no) { s.autoMode = was; return; }   // refused', 'if (no) { s.autoMode = OC_AUTO_OFF; return; }   // refused', T + 'refused_changes_nothing'),
 ('refused, but the crew\'s memory touched', A, '    k.refused = no;\n    if (no) { s.autoMode = was; return; }   // refused', '    k.refused = no;\n    s.deck.v1 += 1e-9;\n    if (no) { s.autoMode = was; return; }   // refused', T + 'refused_changes_nothing'),
 ('taken with the roof on', A, 'int no = ringOpen(s) ? landingBarred(s) : OC_AL_NO_ROOFED;', 'int no = landingBarred(s);', T + 'refused_changes_nothing'),
 ('the reserve not asked again with the plan made', A, 'if (got > 0 && s.prop - propFor(', 'if (got > 1 && s.prop - propFor(', T + 'keeps_the_reserve'),
 ('joined, the reserve not asked for', A, '- SPARE < OC_AL_RESERVE_KG ? (int)OC_AL_NO_RESERVE : (int)OC_DECK_NO_NONE', '- SPARE < -1e9 ? (int)OC_AL_NO_RESERVE : (int)OC_DECK_NO_NONE', T + 'keeps_the_reserve'),
 # the schedule, which a person and the way out fly
 ('no Coriolis for the sink', A, 'psid * psid - 2 * SLOPE * u * psid) /', 'psid * psid) /', T + 'the_schedule_holds_the_lean'),
 ('the lean eased off in three seconds', A, 'AIRLINER{13 * D2R, 15 * D2R, 8,', 'AIRLINER{13 * D2R, 15 * D2R, 3,', T + 'the_schedule_holds_the_lean'),
 ('the path a tenth steeper than the header says', A, 'const double SLOPE = std::tan(GLIDE);', 'const double SLOPE = 1.1 * std::tan(GLIDE);', T + 'the_schedule_holds_the_lean'),
 # the plan
 ('the plan blind to where the turning frame goes', P, 'transitionRamped(A, dts[k], Phi, G0, G1);', 'transitionRamped(A, dts[k] * 1.0005, Phi, G0, G1);', T + 'the_ramped_plan_is_the_motion'),
 ('the plan\'s jerk half as much again', P, '(tn[k] >= sp.softFrom - 1e-9 ? sp.softJerk : sp.jerk) * dts[k]', '(tn[k] >= sp.softFrom - 1e-9 ? sp.softJerk : 1.5 * sp.jerk) * dts[k]', T + 'the_ramped_plan_is_the_motion'),
 ('the push turned as fast as it likes', A, 'sp.turn = M.turn;', 'sp.turn = 10 * M.turn;', T + 'the_ramped_plan_is_the_motion'),
 ('the plan\'s end 12 m high', A, 'sp.rN = fix.at;', 'sp.rN = fix.at + fix.up * 12;', T + 'flies_the_way_it_solved'),
 ('the spokes\' plane flown in', A, 'sp.side = k.side;', 'sp.side = 0;', T + 'from_all_over_the_wheel'),
 # the way, solved: its model
 ('the way solved without the wings', W, 'if (h < OC_AIR_TOP_M && fast2 > 1e-6) {', 'if (false && h < OC_AIR_TOP_M && fast2 > 1e-6) {', T + 'flies_the_way_it_solved'),
 ('the way solved in a frame that does not turn', W, 'rates[WX_SD] = (2 * x[WX_HD] * turn - f[0]) * R / rho;', 'rates[WX_SD] = (0 - f[0]) * R / rho;', T + 'the_way_is_a_motion_among_the_stars'),
 ('a way read with what is done in the interval after', W, 'for (int i = w.n - 1; i >= 0 && left > 0; --i) {', 'for (int i = w.n - 1; i >= 0; --i) {\n        if (left <= 0) { std::memcpy(u, w.u[i], sizeof w.u[0]); return; }', T + 'a_way_from_wherever_it_is'),
 ('the wind left out of the way', W, 'const double v[3] = {-x[WX_SD] * rho / R - air.wind[0] * blows, x[WX_HD], x[WX_CD] - air.wind[1] * blows};', 'const double v[3] = {-x[WX_SD] * rho / R, x[WX_HD], x[WX_CD]};', T + 'the_way_is_a_motion_among_the_stars'),
 ('the way\'s craft not pulled outward as it turns with the floor', W, 'rates[WX_HD] = f[1] - rho * turn * turn;', 'rates[WX_HD] = f[1] - rho * W * W;', T + 'the_way_is_a_motion_among_the_stars'),
 # how it is found
 ('the guess on through the floor', W, ': clampd(goal.h + 0.1 - h, 0, 1);', ': -goal.sink;', T + 'a_way_from_wherever_it_is'),
 ('a guess\'s gaps taken for closed', W, 'for (int k = 0; k < WAY_X; ++k) Vx[p] += V[p][k] * gap[i][k];', '(void)gap;', T + 'a_way_from_wherever_it_is'),
 ('the price of sliding as steep high up as over the deck', W, 'd * 8 / (1 + over / 4) * hinge(along', 'd * 8 * hinge(along', T + 'flies_the_way_it_solved'),
 ('the time to the touch not its own to choose', W, 'into(1e-4, WAY_U, true);', 'for (int k = 0; k < WAY_X; ++k) B[i][k][WAY_U] = 0; for (int k = 0; k < COSTS; ++k) Lu[i][k][WAY_U] = 0;', T + 'a_way_from_wherever_it_is'),
 ('a stall not looked for', W, 'const double ATTACK = 30, NOSE = 27,', 'const double ATTACK = 60, NOSE = 60,', T + 'a_way_from_wherever_it_is'),
 # what a way may be
 ('the yoke forgotten', W, 'if (on > YOKE_IN - 1 && on < YOKE_OUT + 1 && !(', 'if (false && on > YOKE_IN - 1 && on < YOKE_OUT + 1 && !(', T + 'no_way_over_the_yokes_limit'),
 ('a way for a hover that ends still pulling down', W, 'r[9] = goal.down ? 0 : (x[WX_UP] - (R - x[WX_H]) * W * W) / 0.1;', 'r[9] = 0;', T + 'called_off_it_lands_from_the_hover'),
 # how it is flown
 ('solved once, and never gone over again', A, '} else if (t >= k.solveNext && k.way.end - t > SOLVE_LAST) {', '} else if (false && t >= k.solveNext && k.way.end - t > SOLVE_LAST) {', T + 'flies_the_way_it_solved'),
 ('the gust of the moment taken for the wind all the way', A, 'share = s.autoland.solves > 0 ? clampd(since / MEAN, 0, 1) : 1;', 'share = 1;', T + 'lands_in_a_wind'),
 ('nothing beyond the way held to a rate', A, 'change[i] * (much > most ? most / much : 1);', 'change[i];', T + 'comfort'),
 ('thrown off it, and the old way flown after', A, 'if (k.wild || away > THROWN || faster > THROWN_V || (', 'if (k.wild || (', T + 'shoved_it_finds_another_way'),
 ('spun, and flown as if it were not', A, 'k.wild = norm(s.w - irot(s.q, f.y * o.psid)) > THROWN_TURN || std::hypot(x[WX_NOSE] - y[WX_NOSE], x[WX_BANK] - y[WX_BANK]) > THROWN_TILT;', 'k.wild = 0;', T + 'thrown_about_it_is_steadied'),
 ('righted on its wings as gently as a passenger likes', A, 'onWings ? clampd(1.2 * askew, 0.12, 0.6) : 0.4', 'onWings ? 0.12 : 0.4', T + 'called_in_the_middle_of_something'),
 ('yawed at speed, and the nose left where it is', A, 'const bool onWings = -o.sd > 25;', 'const bool onWings = false;', T + 'called_in_the_middle_of_something'),
 ('falling, and stopped no harder than on any day', A, 'const double most = down ? EASE_PULL[0] : STOP[i], stop = i == 1 && o.hd < 0 ?', 'const double most = down ? EASE_PULL[0] : STOP[i], stop = false && i == 1 && o.hd < 0 ?', T + 'thrown_about_it_is_steadied'),
 ('sliding, and set down all the same', A, 'if (std::hypot(o.sd, o.cd) > BALK || off > 3) {', 'if (false) {', T + 'sliding_it_does_not_sit_down'),
 ('its way run out above the deck, and no other looked for', A, 'if (o.h >= last && t >= k.way.end) {', 'if (false && o.h >= last && t >= k.way.end) {', T + 'sliding_it_does_not_sit_down'),
 # the touch, the pad
 ('the legs met at half a metre a second', A, '50, 2.0, A_DESCENT, 0.25, 1}', '50, 2.0, A_DESCENT, 0.5, 1}', T + 'lands_on_each_pad'),
 ('the nearest pad, whatever was asked for', A, 'n.pad = k.chosen ? k.chosen - 1 : nearestPad(o);', 'n.pad = nearestPad(o);', T + 'lands_on_each_pad'),
 ('a change of pad too late to fly kept', A, '            else k = was;\n', '', T + 'a_pad_by_choice'),
 ('the pad\'s place among the stars forgotten', A, 'k.planEnd += (was.pad - pad) *', 'k.planEnd += 0 * (was.pad - pad) *', T + 'a_pad_by_choice'),
 # the air, and who carries the craft
 ('air five metres higher', R, 'const bool in = h < OC_AIR_TOP_M &&', 'const bool in = h < OC_AIR_TOP_M + 5 &&', T + 'the_air_comes_at_its_top'),
 ('the drive\'s share reckoned with the swivel straight down', A, 'rot(s.q, thrustAxis(s.nozzle)) * (thrust / mass), rot(s.q, s.rcs)}', 'rot(s.q, thrustAxis(NOZZLE_MAX)) * (thrust / mass), rot(s.q, s.rcs)}', T + 'the_wings_carry_it'),
 ('what the wind does left out of the wings\' share', A, 'thrust, ringWind(s, t, s.r)), rot(s.q, thrustAxis(s.nozzle))', 'thrust), rot(s.q, thrustAxis(s.nozzle))', T + 'the_wings_carry_it'),
 # comfort
 ('the cabin turned at fifteen degrees a second', A, '24, 5 * D2R, 3 * D2R,', '24, 15 * D2R, 9 * D2R,', T + 'comfort'),
 ('the push ten degrees off the seats', A, 'const double SEAT = 2 * D2R;', 'const double SEAT = 10 * D2R;', T + 'comfort'),
 ('changes of the push for nothing', W, 'const double PUSHES = 1.0, ASIDE', 'const double PUSHES = 0.001, ASIDE', T + 'comfort'),
 # state
 ('a memory kept outside the state', W, 'w.stiff = better > 0 ? std::fmax(was.stiff / 4, 1e-6)', 'w.stiff = better > 0 ? std::fmax(was.stiff / 4, 1e-6 * (1 + [] { static long n = 0; return ++n % 7; }()))', T + 'replays_bit_for_bit'),
 ('the plan\'s end left out of the hash', A, 'k.planEnd, k.planNext, k.quiet,', '0.0, k.planNext, k.quiet,', T + 'hash_covers_the_autoland'),
 ('what is done on the way left out of the hash', A, '    hashDoubles(h, &k.way.u[0][0], WAY_MOST * WAY_U);\n', '', T + 'hash_covers_the_autoland'),
 ('the steadying left out of the hash', A, '(double)k.wild, ', '', T + 'hash_covers_the_autoland'),
 # called off
 ('called off, and told no reason', A, 's.autoland.waved = why;', '(void)why;', T + 'called_off_it_lands_from_the_hover'),
 ('called off to a hover lower than said', A, 'const double WAVE_H = 60; ', 'const double WAVE_H = 45; ', T + 'called_off_it_lands_from_the_hover'),
 ('called off with the hover\'s height for its floor from wherever it is', A, 'std::fmin(x[WX_H], WAVE_H) - x[WX_HD] * x[WX_HD] / 6 - 2}', 'WAVE_H}', T + 'called_off_it_lands_from_the_hover'),
 # from anywhere
 ('planned from beside the port', A, 'if (planFromHere(o)) beginCapture(s, t);', 'beginCapture(s, t);', T + 'from_anywhere'),
 ('the plan\'s changes of the push for nothing', A, 'const double SMOOTH = 0.6; ', 'const double SMOOTH = 0.0; ', T + 'from_all_over_the_wheel'),
 ('less time to turn at each go', A, 'if (again >= 0) quiet = std::fmax(quiet, k.quiet);', '', T + 'from_all_over_the_wheel'),
 ('a push left at the coast\'s ends', P, 'tn[k] >= sp.coastFrom - 1e-9 && tn[k] <= sp.coastTo + 1e-9)', 'tn[k] > sp.coastFrom + 1e-9 && tn[k] < sp.coastTo - 1e-9)', T + 'from_all_over_the_wheel'),
 ('the spoke that is coming not looked for', A, 'planFromHere(o) ? swept(o) :', 'planFromHere(o) ? false :', T + 'from_all_over_the_wheel'),
 ('a plan not looked at before it is flown', A, 'const bool flyable = turnable(s, k.plan) && planClear(s, k.plan);', 'const bool flyable = turnable(s, k.plan);', T + 'looked_at_before_it_is_flown'),
 ('the way to the hold point not looked at', A, 'if (!roomAt(s, p, room)) return false;', '', T + 'looked_at_before_it_is_flown'),
 ('the way to the hold point looked at only until it is out beside the wheel', A, 'if (norm(r - to) < 30 && norm(v - f.vc) < 1) return true;', 'if (std::fabs(p.y) > OC_RING_WIDTH_M / 2 + 100) return true;', T + 'looked_at_to_the_hold_point'),
 ('the crew blind to the wind', K, 'const V3 wind = ringWind(s, t, s.r);', 'const V3 wind{0, 0, 0};', T + 'lands_in_a_wind'),
 ('flown on with the roof put back', A, 'if (!ringOpen(s)) {   // the roof put back on', 'if (false) {   // the roof put back on', T + 'a_roof_put_back_ends_it'),
 # called in the middle of something
 ('called out of hand, and not steadied first', A, '    k.wild = wild(s, f, o);\n', '    k.wild = 0;\n', T + 'called_in_the_middle_of_something'),
 ('a landing joined without a look ahead', A, '(int)OC_AL_NO_RESERVE : 0) : landsFrom(s, n);', '(int)OC_AL_NO_RESERVE : 0) : 0;', T + 'called_in_the_middle_of_something'),
 ('refused before the guard has brought the craft to order', A, 'const bool later = ringGuardHolds(s);', 'const bool later = false;', T + 'called_in_the_middle_of_something'),
 # what it says, and a person flying by it
 # the three promises mended on 25 December
 ('the last metre handed back whenever its navigation has the craft higher', A, 'const double last = H_CONTACT + LAST + (k.calm ? KEPT : 0);', 'const double last = H_CONTACT + LAST;', T + 'the_last_metre_is_handed_over_once'),
 ('a joined way reckoned at the first go that betters it by little', A, 'const int LULL = 5;', 'const int LULL = 1;', T + 'keeps_the_reserve'),
 ('on the way to the fix, the first way found reckoned with', A, 'const bool ahead = solved && k.solves > SETTLED;', 'const bool ahead = solved;', T + 'what_it_says_comes_true'),
 # a first way that jams (G66)
 ('a go\'s change taken by no less than a hundredth', W, 'for (const double share : {0.0, 1.0, 0.5, 0.2, 0.05, 0.01, 0.002, 0.0004}) {', 'for (const double share : {0.0, 1.0, 0.5, 0.2, 0.05, 0.01}) {', T + 'keeps_the_reserve'),
 ('the first way that can be flown taken, a tenth dearer than the next', A, 'SEEK - k.seek >= SEEK_LEAST && k.way.cost > 0.995 * was.cost && wayFit(was, air, goalOf(k, x))', 'k.way.cost > 0.9 * was.cost && wayFit(was, air, goalOf(k, x))', T + 'keeps_the_reserve'),
 # what a player can do to it
 ('a plan looked at for room, and not for the air it dips into', A, 'if (0.5 * a[OC_AIR_RHO] * dot(v, v) > PLAN_AIR) return false;', '', T + 'taken_on_the_way_to_the_fix_and_called_again'),
 ('too high said of a craft that is too low', A, 'else if (up >= JOIN_HIGH) is(OC_AL_HOW_HIGH, up - JOIN_HIGH);', 'else if (up >= JOIN_HIGH) is(OC_AL_HOW_LOW, up - JOIN_HIGH);', T + 'refused_it_says_what_to_change'),
 ('what stands in the way of a call never read out', A, 'out[OC_AL_NO_HOW] = how;', 'out[OC_AL_NO_HOW] = 0;', T + 'refused_it_says_what_to_change'),
 ('how much too fast said in the wrong measure', A, 'else if (-o.sd >= fastest) is(OC_AL_HOW_FAST, -o.sd - fastest);', 'else if (-o.sd >= fastest) is(OC_AL_HOW_FAST, -o.sd);', T + 'refused_it_says_what_to_change'),
 ('no harder plan tried before the craft is given back', A, 'if (!k.refused && !held && !k.out && k.manner == OC_AL_AIRLINER) { k.manner = HARDER; beginCapture(s, t); return; }', '', T + 'taken_on_the_way_to_the_fix_and_called_again'),
 ('set down sliding faster than the deck allows, so long as it is under 0.8 m/s', A, 'const double BALK = 0.28;', 'const double BALK = 0.8;', T + 'sliding_it_does_not_sit_down'),
 ('five seconds more than it takes', A, 'Left L{go, k.wayDv * go /', 'Left L{go + 5, k.wayDv * go /', T + 'what_it_says_comes_true'),
 ('the propellant of the way down left out', A, 'Left L{go, k.wayDv * go /', 'Left L{go, 0.8 * k.wayDv * go /', T + 'what_it_says_comes_true'),
 ('the way drawn from where it was solved, not from where the craft is', A, ') at[i] = from + (k.way.end - from) * (i - first)', ') at[i] = k.solvedAt + (k.way.end - from) * (i - first)', T + 'flies_the_way_it_solved'),
 ('no sink in the cues', A, 'q->rate[1] = SLOPE * (so > 0 ? -p.u : 0) + over;', 'q->rate[1] = over;', T + 'flown_by_hand_on_the_cues'),
 ('the hold no faster down from high up', K, 'down = ringOpen(s) ?', 'down = false ?', T + 'flown_by_hand_on_the_cues'),
 ('the director\'s capture not flown on', F, 'from == OC_AUTO_AUTOLAND ? s.autoland : AutolandState{};', 'AutolandState{};', T + 'the_director_flies_the_capture_on'),
 # with everything wrong
 ('nothing done about being off the way, but solving again', A, 'const double WAY_P = 0.3, WAY_D = 0.9;', 'const double WAY_P = 0, WAY_D = 0;', T + 'monte_carlo_development'),
 ('the last of it held to the pad\'s very middle', W, 'r[0] = x[WX_S] / 0.3; r[1] = (x[WX_H] - goal.h) / 0.02; r[2] = x[WX_C] / 0.3;', 'r[0] = x[WX_S] / 0.02; r[1] = (x[WX_H] - goal.h) / 0.02; r[2] = x[WX_C] / 0.02;', T + 'monte_carlo_development'),
 # the start point at the fix
 ('the start point at the fix with the roof on', S, '    g.ringAir.open = OC_WORLD_OPEN;\n    handsAt(0.5, 1, 0);\n    return autolandAtFix', '    handsAt(0.5, 1, 0);\n    return autolandAtFix', C + 'each_is_where_it_says'),
 ('at the fix, the hands holding the gear up', S, 'handsAt(0.5, 1, 0);\n    return autolandAtFix', 'handsAt(0.5, 0, 0);\n    return autolandAtFix', C + 'each_is_where_it_says'),
 ('at the fix with the cabin still', A, '    s.w = irot(s.q, f.y * o.psid);\n', '    s.w = {0, 0, 0};\n', C + 'starts_in_balance'),
]
# the way out, and the carrier's way in
MUTATIONS += [
 ('the way out with the mirror forgotten in its climb', A, 'w.rate[1] = -way * SLOPE * p.u;', 'w.rate[1] = -SLOPE * p.u;', T + 'departs_from_each_pad'),
 ('the way out\'s push let sag', A, 'sp.leastFrom = 0; sp.leastTo = OUT_KEEP;', 'sp.leastFrom = 0; sp.leastTo = -1;', T + 'departs_from_each_pad'),
 ('the drive lit at once under a craft on its legs', A, 'k.fb[1] = -OUT_SOFT; return;', 'k.fb[1] = 3; return;', T + 'departs_from_each_pad'),
 ('the deck taking a craft that is leaving for one that has landed', K, ' && !(s.autoMode == OC_AUTO_AUTOLAND && s.autoland.out)', '', T + 'departs_from_each_pad'),
 ('leaving with its nose the wrong way round', A, 'if (o.h > OUT_ALONG && std::fabs(left) < OUT_TRUE)', 'if (o.h > OUT_ALONG)', T + 'departs_however_it_stands'),
 ('leaving the roofed Ring', A, 'if (!ringOpen(s)) no = OC_AL_NO_ROOFED;\n    else if (s.dock.held == 1)', 'if (s.dock.held == 1)', T + 'refused_to_leave_changes_nothing'),
 ('leaving with too little to get home on', A, 'leftOf(n, t, o.h).dv) < OC_AL_HOME_KG)', 'leftOf(n, t, o.h).dv) < -1e9)', T + 'refused_to_leave_changes_nothing'),
 ('left from a hover while the craft turns', A, ' && level(s, f, o)', '', T + 'refused_to_leave_changes_nothing'),
 ('a memory of the way out kept outside the state', A, 'k.out ? std::fmin(pathTime(), k.tau + OC_DT)', 'k.out ? std::fmin(pathTime(), k.tau + OC_DT + 1e-10 * ([] { static long n = 0; return ++n % 5; })())', T + 'the_way_out_replays'),
 ('the way out with no feedback across', A, 'hold(w, o, arcTo(o, k.from), fb);', 'hold(w, o, arcTo(o, k.from), fb); fb[2] = 0;', T + 'departs_with_everything_wrong'),
 ('the carrier flown as the airliner', A, 'return which == OC_AL_CARRIER ? CARRIER : AIRLINER;', 'return which == OC_AL_CARRIER ? AIRLINER : AIRLINER;', T + 'onto_a_carrier'),
 ('the manner changed on the way', A, 'const bool flying = oc::g.autoMode == OC_AUTO_AUTOLAND && k.phase != OC_AL_PH_TRANSFER;', 'const bool flying = false;', T + 'onto_a_carrier'),
 ('a person given the carrier\'s cues', A, 'const int how = flying ? k.manner : (int)OC_AL_AIRLINER;', 'const int how = k.manner;', T + 'onto_a_carrier'),
]
