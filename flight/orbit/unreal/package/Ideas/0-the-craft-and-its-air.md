# 0 · The craft and its air

A delta lifting body, 34.3 m long and 18 m across, half of its weight propellant. All of it is on this page.

**Axes.** x out of the nose, y out of the right wing, z out of the belly. For the velocity *through the air* (u, v, w) in those axes and its length V:

    attack  a = atan2(w, u)          slip  b = asin(v / V)          push of the air  q = rho V² / 2

**Weight.** 30,000 kg empty, 30,000 of propellant at the most. To turn it: 4.0e5, 2.5e6 and 2.8e6 kg m² about x, y and z, the same however full it is.

**Air.** The 1976 standard atmosphere, by the height over the sea. Mach is V over the speed of sound *there*, sqrt(1.4 · 287.05 · T).

**The drive** gives 1.2 times the full craft's weight, 706,000 N, along the nose, and follows the throttle with a lag of 0.4 s. It burns thrust / (2,000 s · 9.80665)
kilograms a second, 36 at full. Two thousand seconds is the one fiction: no engine does that. It is what lets one craft take off, play, and reach an orbit.

**The wing**, 150 m². Below 34° of attack (past it: page 4) a slender delta's lift is the wing's own and its vortices', by Polhamus:

    lift  CL = 2.4 sin a cos² a  +  3.0 sin² a cos a
    drag  CD = CD0(Mach)  +  2.4 sin² a cos a  +  3.0 sin³ a
    side  CY = -0.6 b

CD0 goes in straight lines through 0.020 to Mach 0.8, 0.050 at 1.05, 0.035 at 2, 0.025 at 5 and 0.020 from 10. From Mach 1.5 to 5 the lift goes over, evenly, to
Newton's: 2 sin² a square to the wing. Each times q · 150 m² is a force: lift square to the way it goes, in the craft's plane of symmetry; drag along it.

So at 45 t and sea level it is held up by nothing but its wing from 53 m/s on (at 34°), flies easily at 100, and can pull 9 g from 160.

**What the air turns** (times q · 150 m² · 18 m for roll and yaw, · 12 m for pitch; p, r, y the rates of roll, pitch and yaw in rad/s):

    roll   -0.08 b      - 0.35 p · 18 / 2V
    pitch  -0.30 sin a  - 2.0  r · 12 / 2V
    yaw    +0.12 b      - 0.25 y · 18 / 2V

and what its surfaces can at their stops, as the same coefficients: 0.08 in roll, 0.25 in pitch, 0.04 in yaw. It is stable by itself: let go of altogether it
turns its nose to the wind.

**The wheels** stand 3 m under the centre of mass: one 10 m ahead, two 3 m behind and 3.5 m to each side. Springs of 1.3e6 and twice 2.0e6 N/m, dampers of 2.0e5 and
twice 3.0e5 N s/m; brakes to half the weight on the main wheels; sideways up to 0.8 of it. A sink of 8 m/s at the touch breaks them.

**The step.** Fifty a second. Forces from the state; the step's commands worked out once, at its beginning, and held through it; then Runge and Kutta's
fourth-order step for place, velocity, attitude (a quaternion, made unit again) and turning. Gravity by the inverse square of the distance from the Earth's middle, 9.820 m/s² at the sea's level;
the Earth, a sphere of 6,371 km, turns, and the air with it, which takes 0.034 cos² of the latitude off that again: in a flat world that stands still, give gravity that much less. `Proof/README.md` has what each shortcut costs: half the step or Euler's step are harmless.

**In the source.** `core/internal.h`: `MU = 3.986004418e14`, `RE = 6371000.0`, `WE = 7.2921159e-5`, `M_DRY = 30000, M_PROP0 = 30000`, `S_REF = 150, SPAN = 18, CHORD = 12`, `IXX = 4.0e5, IYY = 2.5e6, IZZ = 2.8e6`, `T_MAX = 1.2 * (M_DRY + M_PROP0) * G0`,
`ISP = 2000`, `KP_LIFT = 2.4, KV_LIFT = 3.0`, `CY_BETA = -0.6`, `CM_ALPHA = -0.30, CM_Q = -2.0, CM_CTRL = 0.25`, `CL_BETA = -0.08, CL_P = -0.35, CL_CTRL = 0.08`,
`CN_BETA = 0.12, CN_R = -0.25, CN_CTRL = 0.04`, `GEAR_K[3] = {1.3e6, 2.0e6, 2.0e6}, GEAR_C[3] = {2.0e5, 3.0e5, 3.0e5}`. `core/orbit_core.cpp`:
`m[] = {0, 0.8, 1.05, 2, 5, 10}, c[] = {0.020, 0.020, 0.050, 0.035, 0.025, 0.020}`, `(throttle - s.thr) * (OC_DT / 0.4)`, `vsBefore < -8`
