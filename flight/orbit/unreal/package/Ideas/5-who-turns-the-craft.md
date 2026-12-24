# 5 · Who turns the craft

A law asks for a moment about the craft's three axes. Four things can give it, and they share it.

| | what it can give | |
|---|---|---|
| the surfaces | q · 150 m² · (18 m · 0.08, 12 m · 0.25, 18 m · 0.04), less past the stall (page 4) | everything at speed, nothing in a hang |
| the drive's two bells | on their arms: 16.3 m behind the centre of mass, 1.35 m to each side; each turns 20° any way, at 80°/s | at full thrust 1.57 rad/s² in pitch, 1.41 in yaw, and set apart 0.82 in roll |
| roll posts and lift jet, fed by the drive | 0.40 rad/s² in roll, 0.14 in pitch with the swivel out, at full thrust | hanging |
| the small thrusters | 0.15, 0.10 and 0.10 rad/s², always | in space |

**The sharing.** Not one after another, but each by its share of the whole: with `all = surfaces + bells + jets` about an axis, the bells are asked for `moment · bells / all`. So nothing is at its stop before everything is, and there is no seam in the feel where one gives out and the next takes over.

**The bells are late, the rest is not.** They swing at 80°/s; so each step they go as far toward their share as they get, *the moment they really make is worked out from where they are*, and the surfaces and the thrusters are asked for the rest of it. That is what lets the rates be held at 8 a second.

**A bell is a force on an arm, not a torque.** It pushes where it points: to lift the nose it pushes the tail *down*, and the craft sinks a little before it climbs. Leave that out and the hang and the cobra look wrong, though nobody could say why. Pitch and yaw go into both bells alike; for the roll they are set apart. Neither goes more than 20° off its
axis whichever way: the pitch and the yaw have the travel first, but for 5° kept for the roll.

**The swivel.** The drive's ducts turn the whole thrust from aft toward straight down, up to 60° when hands fly. It is not steered: it carries what the wing cannot. *The least swivel whose thrust gives the push up that is lacking*: with the thrust's acceleration A, and `plane` and `straight` the size and the angle of the world's up in the craft's own plane of symmetry,

    swivel = straight - acos(lack / (A · plane)),  held to 0 .. 60°
    lack   = g + 0.4 (the sink that the nose's own way down would have - the climb), at most 5 m/s² more, less what the wing gives at 12°

so that slow and level the craft hangs on its drive without anybody asking, and with the nose down it goes down. With the swivel out a lift nozzle 10 m ahead carries the down part, and the bells keep 0.38 of it, so that the two together push through the centre of mass.

**Two fast turns at once make a third**, the craft being long and narrow: `(Iyy - Ixx) · roll · pitch` turns it in yaw. What nine tenths of the yaw there is cannot answer would turn it unasked; so both are slowed until it can.

**To stand on the thrust.** The nose high enough for the thrust to point up, the throttle within a tenth or so of the weight, and slow: then the law has the throttle, keeps the height to the centimetre, leans up to 14° against its drift, and the pedals turn the craft about the vertical. Moving the throttle away ends it.

**In space** only the drive and the small thrusters are left. Nothing else changes: the same law, with the surfaces' share at nought.

**In the source.** `core/tv_internal.h`: `BELL_AFT = 16.3, BELL_OUT = 1.35`, `LIFT_AHEAD = 10.0, BELL_DOWN = LIFT_AHEAD / (LIFT_AHEAD + BELL_AFT)`, `TWIST_KEPT = 5 * D2R`. `core/orbit_tv.h`: `OC_TV_GIMBAL_DEG 20.0`, `OC_TV_GIMBAL_DPS 80.0`. `core/internal.h`: `RCS_ANG[3] = {0.15, 0.10, 0.10}`, `ROLL_POST_ANG = 0.40`, `LIFT_JET_ANG = 0.14`.
`core/tv.cpp`: `CARRY_MAX = 60 * D2R`, `ANSWER = 0.9`, `clampd(0.4 * (sinks - L.vs), -g0, 5)`, `std::sin(14 * D2R)`
