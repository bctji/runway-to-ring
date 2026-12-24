A, G, W, H = 'core/ring_air.cpp', 'core/ring_guard.cpp', 'core/walk.cpp', 'core/orbit_ring_air.h'
MUTATIONS = [
 ('the air ending with a slope', A, 'OC_AIR_SCALE_M) * left * left;', 'OC_AIR_SCALE_M) * left;', 'test_ring_air the_shape'),
 ('thinning in 90 m and not in 75', H, '#define OC_AIR_SCALE_M 75.0', '#define OC_AIR_SCALE_M 90.0', 'test_ring_air the_values'),
 ('a plain exponential, cut off at the top', A, 'left = 1 - x * x * x * x;', 'left = 1 + 0 * x;', 'test_ring_air the_shape'),
 ('a wind over the air', A, 'if (!(p.h < OC_AIR_TOP_M)) return {0, 0, 0};', '', 'test_ring_air no_wind_over_the_floor_changes_nothing'),
 ('the breath lost up the mast', W, 'keeps = clampd((p - OC_WALK_BREATH_NONE_PA) / (OC_WALK_BREATH_PA - OC_WALK_BREATH_NONE_PA), 0, 1);', 'keeps = p >= OC_WALK_BREATH_PA ? 1 : 0;', 'test_walk thin_air'),
 ('nobody short of breath up there', W, 'keeps = clampd((p - OC_WALK_BREATH_NONE_PA) / (OC_WALK_BREATH_PA - OC_WALK_BREATH_NONE_PA), 0, 1);', 'keeps = 1;', 'test_walk thin_air'),
 ('the jets sucked down as in whole air at any height', A, 'SUCK_K * a[OC_AIR_SIGMA] * (', 'SUCK_K * (', 'test_ring_air the_jets_pull_down_near_the_floor'),
]
