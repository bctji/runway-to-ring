# The open Ring's air, and the autoland into it

A spec for the Unreal version, written 2026-11-21 on the owner's word ("go ahead and spec that out"). It
takes the owner's brainstorm, option 4 of `OPEN_RING_AIR.md`: the 5 km Ring stays, its air is a rule of
the world, 1 atm at the floor and nothing by 50 m, and a craft lands on the flight deck by an
Elysium-style autoland that follows the wheel's turn and curve like an airliner, then converts to a
vertical landing. The Bishop ring, the physically true alternative, is Appendix B. What is built of it is said
under "As built" below; §8 is the order, core first, because the C++ core is what the Unreal project links.

**The air was made deep on 2026-12-24, on the owner's word** (`DEEP_AIR.md`): what was a plateau of whole air to 30 m under a skin of
twenty now thins all the way from the floor to nothing at 300 m. Sections 1 to 3 say it as it is, and section 4 the autoland that
was built again for it, a way down solved as it is flown; 4.9 says what that changed, and why.

Every number below is either derived here or measured on the sketch at 7eccaf8:
`tools/ring_air_estimate.mjs` makes the air's and the path's again (§5.5), and the tour's come from the
native core. What is chosen is the sketch's own, and describes no real vehicle or station.

## 1. Decisions this spec takes

| | decision | why | to undo |
|---|---|---|---|
| D1 | The Ring keeps its size, spin and spokes: 5 km floor, 1 km band, rim walls 380 m high, six spokes. The band is open to space all round, as in *Elysium*: no roof over the floor and no bulkheads across it. Each spoke meets the band on a yoke across it at the roof's old level, 300 m up, resting on the walls' tops. | The owner's picture ("open to space, as in the film *Elysium*", `OPEN_RING_AIR.md`); the air needs no roof; and the approach of §4 flies 1.7 km along the band at up to 200 m, which a roof would cut. Under 300 m the band is clear all the way round. | Keep the sketch's roof and cut an approach slot in it, 2.2 km spinward of the deck and 100 m wide over the path; nothing else in this spec changes. |
| D2 | The air is **deep and thins all the way up**: 1 atm on the floor, half of it 50 m up, a twentieth at the final approach fix 200 m up, and vacuum from 300 m, the yokes' undersides. **It is chosen, not physical: the Ring's spin would hold its air hardly thinner at 300 m than on the floor, and a field shades it so that a landing has something to fly through.** | The owner's words, and why: an autoland should have something to adapt to as it comes down, and be seen to; and for the look of it. A person on the floor or on a 10 m roof breathes as on a low mountain. | §2.8 has the plateau and the skin that were here before: the one function, its constants and the tests' values. |
| D3 | The field acts on the air only: not on the craft, a person, a ball or anything solid. Exhaust that reaches the layer becomes part of its air. | One rule, stated once. A field that pushed solids would be a second gravity, and the Ring's 1 g would no longer be its spin. | none intended |
| D4 | The autoland is a new crew mode, `OC_AUTO_AUTOLAND`, beside the least-propellant crew (`OC_AUTO_DECK`), which stays as it is. | The least-propellant crew is the oracle-checked baseline; the autoland is the airliner-like way. In the air of fifty metres it cost about 0.6 t more; in the deep air, where the wings carry it and the air brakes it, about the same (§4.7). | Drop the mode; nothing else depends on it. |
| D5 | In the web sketch the open-Ring world is a flag, off by default. With it off, the core computes exactly what it computes now: every state, hash and test. | The sketch's own world (roof, sealed band, vacuum deck behind bulkheads) is consistent and measured; the Unreal build turns the flag on. Like O16 for the wind. | Make the flag the default once the Unreal version leads. |

### As built (2026-12-23)

D1, and §8's A1, A2 and A4, are in the sketch's core; the README's "The open Ring, and its air" has what they measure, and
`INVARIANTS.md` O20 to O23 what they promise. Where the core differs from this text, the core is what was built and tested:

- the yokes are 40 m deep, 300 to 340 m over the floor, and 70 m along the arc (`OC_YOKE_*`), between the walls and not on
  their tops; the walls are 30 m thick off the deck, with terraces at their feet (`OC_RING_WALL_M`, `OC_TERRACES`), as the
  sketch's landscape has them;
- in the layer the Ring's air stands in place of the Earth's rather than adding to it (4 parts in 10¹³ of it), so that at
  rest there is no push at all (§3.1);
- the pressure is p₀ σ, which is 101,325 Pa at the floor exactly; ρ R_s T is that to 2 parts in 10⁸, at every height (§2.1);
- the suck-down is §3.3's less its value at 30 m, so that it begins from nothing there and not with a step;
- the crew's feed-forward is one function, `lessAir`, and is led by the drive's lag: taken off as it is, the push fading
  through the old air's skin left the drive 0.6 m/s² behind, and landings firm (§3.1, §4.5);
- the damping is against the air's own turn, and the hand-flying law in the air flies by the floor's horizon and the
  pull there, which this text does not mention;
- the crew takes off from anywhere on the open floor, not from the pads only;
- D3 has a consequence it does not name: a field that acts on the air alone leaves whatever else is in it to the pressure's
  fall there, on the floor 1.2 to 1.6 g upward on the craft. The core leaves that out: its field bears up what stands in the air's place
  (`INVARIANTS.md`, G90).

And it has two things this text does not: where the drive's jet strikes the floor and how hard, as readouts
(`OC_RA_JET_*`), and a wind over the floor, off unless set (`oc_ring_wind`). Whatever else feels the air asks both:
`oc_ring_air` for what air there is, `oc_ring_wind_at` for how it moves.

## 2. The air: one function

### 2.1 Definition

In the Ring's frame (`orbit_core.h`: x = `ref` turning at `OC_RING_SPIN`, y = the axis, z = x × y), a point
has a distance r from the axis and an offset y along it. Its height over the floor is h = R − r, with
R = `OC_RING_FLOOR_M` = 5,000 m. Then, with every constant in the table below:

- outside the band (|y| > `OC_RING_WIDTH_M` / 2 = 500 m), or at or above the top (h ≥ h_t): ρ = 0, exactly;
- below the floor (h < 0, where the gear and a plume may sample): h is taken as 0;
- in the air (0 ≤ h < h_t): ρ = ρ₀ · exp(−h / H) · (1 − (h / h_t)⁴)²: the shape an atmosphere of one temperature has, H deep,
  brought to nothing at the top by a factor that is 1 to a part in a thousand up to 45 m, and that meets the vacuum with a
  step neither in the density nor in how fast it falls;
- the pressure p = ρ R_s T, the temperature T, everywhere the air is.

| constant | value | what |
|---|---|---|
| ρ₀ | 1.225 kg/m³ | the floor's density: ISA's sea level |
| p₀ | 101,325 Pa | the floor's pressure: ρ₀ R_s T |
| T | 288.15 K | the air's temperature, the same everywhere (isothermal) |
| R_s | 287.05287 J/(kg K) | air's gas constant, as the 1976 standard atmosphere has it |
| γ | 1.4 | so the speed of sound a = √(γ R_s T) = 340.29 m/s, everywhere in the air |
| g_floor | ω²R = 9.8125 m/s² | the floor's pull, with ω = `OC_RING_SPIN` = 0.0443 rad/s |
| H | 75 m | in each of these it thins by e, `OC_AIR_SCALE_M` (chosen) |
| h_t | 300 m | the air's top, `OC_AIR_TOP_M`, at the yokes' undersides: above it, vacuum |
| H_g | R_s T / g_floor = 8,429.5 m | what the spin alone would hold it by, as the Earth's weight does: the fiction is H in its place (§2.3) |
| μ | 1.789 × 10⁻⁵ Pa s | the viscosity at T, for Reynolds numbers |

### 2.2 Values

| h | ρ / ρ₀ | p | what is there |
|---|---|---|---|
| 0 | 1.00000 | 101.32 kPa | the floor |
| 1.7 m | 0.97759 | 99.05 kPa | a person's head |
| 10 m | 0.87517 | 88.68 kPa | a three-storey roof: a town 1,100 m up |
| 20 m | 0.76590 | 77.60 kPa | the hover's centre of mass (`OC_DECK_HOVER_M`) |
| 30 m | 0.67019 | 67.91 kPa | |
| 50 m | 0.51263 | 51.94 kPa | the walls' cornice, and the mast's top: half an atmosphere |
| 60 m | 0.44789 | 45.38 kPa | the autoland's decision point |
| 80 m | 0.34068 | 34.52 kPa | |
| 100 m | 0.25713 | 26.05 kPa | |
| 150 m | 0.11895 | 12.05 kPa | |
| 200 m | 0.04474 | 4.53 kPa | the final approach fix: "almost vacuum" |
| 250 m | 0.00956 | 0.97 kPa | |
| 280 m | 0.00139 | 0.14 kPa | |
| 300 m and up | 0 | 0 | vacuum |

Over each square metre of floor lie 85.01 kg of air, against the Earth's 10,330; over the whole band, 2.67 million tonnes.

### 2.3 What the field is

Still air needs a force on each kilogram that balances its pressure's fall, −(1/ρ) dp/dh. The spin gives one g of it. The rest is
R_s T / H, 112 g's worth on the floor, 114 at 50 m, 121 at 100, 196 at the fix and 1,715 at 290 m, where the last of the air is
thin. That is the fiction, said once: a field that shades the air and holds it down on the floor, and touches nothing else (D3).
Everything else about that air is true of air: what it does to a wing, a jet, a sound, a ball.

### 2.4 Where it is

Over the whole floor of the band, all the way round, between the rim walls. The walls are 380 m high and
the air 300 m deep, so the walls hold it at the sides with 80 m to spare; past them, and anywhere 300 m or
more over the floor, is vacuum. Nothing across the band holds pressure: the sketch's bulkheads at the
deck's ends are gone (D1).

### 2.5 The air turns with the Ring

Still air is still in the Ring's frame: its velocity among the stars at a point r is ω × r. A craft's
airspeed is its velocity in the Ring's frame, less any wind there (none by default; a wind, if added, is a
field in the Ring's frame, as `wind.cpp`'s is in the Earth's). A craft hovering over a pad has no airspeed
at all.

### 2.6 Its interface

```
/* orbit_ring_air.h: the open Ring's air (RING_AIR_SPEC.md 2). Pure: no state, no clock. */
#define OC_AIR_TOP_M 300.0
#define OC_AIR_SCALE_M 75.0
enum { OC_AIR_RHO, OC_AIR_P, OC_AIR_T, OC_AIR_A, OC_AIR_SIGMA, OC_AIR_COUNT };
void oc_ring_air(double h, double y, double* out);          /* by height over the floor and offset along the axis */
void oc_ring_air_at(const double* eci, double* out);        /* at a point among the stars, at the core's time */
```

Readouts (`OC_*` in `orbit_core.h`): the air's density ratio σ = ρ/ρ₀ and its pressure at the craft's
centre of mass, and the same at its nozzle. The walk's readouts get the pressure at the person's head.

### 2.7 One function, used everywhere

`OPEN_RING_AIR.md` named the risk: if one thing feels the air differently from another, it reads as a
bug. So every consumer calls `oc_ring_air`, and nothing else in the core, the page or the Unreal project
computes the Ring's air:

| consumer | what it takes |
|---|---|
| the craft's aerodynamics (§3.1) | ρ and a at the centre of mass; the airspeed in the Ring's frame |
| the jets near the deck (§3.3) | σ at the nozzle |
| the plume (§3.4) | p at the nozzle, for the exit-to-ambient pressure ratio that shapes it |
| the sound (§3.4) | σ at the source and at the listener |
| the walk (§3.5) | p at the head; ρ for a thrown ball's drag |
| the Unreal View | a 1-D table of ρ(h) filled by calling the function at load, never retyped (§8, U2) |

A test holds the rule as `builds.test.mjs` holds the core's clock: no other source file contains the
air's formula (RA14).

### 2.8 The alternative that was built first: a plateau and a skin

Until 2026-12-24 the air was ordinary to 30 m, the isothermal air the spin itself holds, exp(−(h / H_g)(1 − h / 2R)); then a skin of
20 m in which a field held it down, a Gaussian's fall 7 m wide; and vacuum from 50 m. Its one fiction was the skin: people on the
floor and on any roof breathed sea level's air, and a town needed no thought. But a craft came nine tenths of its way down in a
vacuum and met all of its air in the last fifty metres, in eleven seconds, on its jets: the wings never came into it. To have it
back: the one function, `ring_air.cpp`'s `sigmaOf`, at commit 1bb8114, its constants, and the values RA2 to RA4 ask for.

## 3. What the air does

### 3.1 Aerodynamics in the turning frame

The core integrates the craft among the stars (ECI) and already models the Ring's turn exactly for the
deck: the floor's frame turns at ω, so a craft moving at u along the floor feels the centrifugal
(ωr + u)²/r and Coriolis 2ω × v (`orbit_deck.h`; `deck.cpp`, `forceFor`). The air adds one force: the
existing aerodynamic model (Polhamus's lift, Newtonian above Mach 5, the same coefficients and
`S_REF` = 150 m²) evaluated with ρ and a from `oc_ring_air` and the airspeed v_air = v_ring − w, rotated
back to ECI. Where the craft is in the Earth's air and the Ring's at once (it never is: the Ring is at
500 km), the two densities add.

It comes on by degrees. On the way down the glide path the speed goes as the air comes, so the wings can take a share and never the
whole; along the floor against the spin, where the craft weighs a third of a g at 100 m/s, they carry it three times over:

| the craft | q | lift at C_L 0.5 | of its weight there |
|---|---|---|---|
| 80 m/s at 200 m, the fix | 175 Pa | 13 kN | 10 % |
| 56 m/s at 80 m | 654 Pa | 49 kN | 27 % |
| 43 m/s at 60 m, the decision point | 507 Pa | 38 kN | 17 % |
| 30 m/s at 40 m | 323 Pa | 24 kN | 9 % |
| 100 m/s at 28 m, against the spin | 4,216 Pa | 316 kN | 316 % |

So the guidance treats aero as a known disturbance and feeds forward its own estimate, from the same
function (the crew knows the air's law; that is not the world's truth leaking).

### 3.2 Coriolis, which matters more

At the approach's speeds the turning frame dominates the air. Along the floor at u (+ spinward), the
pull a craft must hold against, to keep its height, is r(ω + u/r)²: at the final approach fix, 80 m/s
antispinward at 200 m, it is 0.39 g; at the hover over the pad, 0.99 g. Spinward at 80 m/s it would be
1.8 g. A ball dropped 20 m lands 2.03 s later, 1.20 m antispinward of the point under where
it was let go, without drag (RA7 holds the core to it, and with drag to a fine integration). The walk
already turns with the Ring; with the air its ball also has drag.

### 3.3 The jets near the deck

The F-35B and the Harrier lose lift near the ground: the jets entrain the air around them, and the low
pressure under the airframe pulls it down ("suck-down"); with several jets, a fountain between them pushes
back up. In vacuum none of it happens, because there is no air to entrain, which is why the sketch's
vacuum deck has none. With the air it starts.

The model, stated and bounded: a force toward the deck of

    F_sd = k_sd · σ(h_n) · T_swivel · (D_e / h_n)²,   capped at 0.05 T_swivel, and none for h_n over 30 m,

where h_n is the nozzle's height over the floor, T_swivel the thrust through the swivel's downward part,
D_e = 2 m an effective jet diameter, and k_sd = 0.04, so that with the legs on the deck (h_n about 2 m) it
takes 4 % of the thrust. The shape follows the published V/STOL hover-in-ground-effect correlations, which
fall with height roughly this way; the constants are this sketch's, chosen so the hover's height loop
(0.3 /s on place, 1.0 /s on speed) absorbs the change. Read the correlations before tuning: `SOURCES.md`,
V1, not yet read. No fountain lift: the craft has one main nozzle.

### 3.4 The plume and the sound

- **The plume.** Its shape follows the exit-to-ambient pressure ratio p_e / p(h_n): in vacuum an
  under-expanded jet fans out wide and faint; on the floor it is a tight column. Between, the air
  closes the fan over the whole way down. Where it meets the plating in air (σ > 0 at the floor and h_n under
  about 30 m), it lifts dust; in vacuum it does not.
- **The sound.** A jet's noise needs the air around it: its acoustic power is proportional to the ambient
  density (Lighthill's eighth-power law, as usually stated, W ∝ ρ₀U⁸D²/c₀⁵), so the plume's roar, heard
  outside, scales with σ at the plume and reaches a listener only through air (σ > 0 along the path).
  Inside the craft, the sketch's structure-borne voices stay; the airborne ones fade in with σ at the
  hull. A person on the deck hears nothing of an approaching craft over the air, and then a roar that
  grows out of nothing for as long as it comes down.

### 3.5 People

Pressure at the head from the function: 99 kPa on the floor. A person climbing a tower or a lift's open frame goes up a mountain in a
minute: 78 kPa at 20 m, 52 at 50, which people live at and climbers are short of breath in, and 34 at 80 m, which nobody stands for
long. In the core the breath shortens to what the pressure keeps, full at 70 kPa and gone at 30 (`orbit_walk.h`). The spoke lifts
are sealed cars, as in the sketch, and so are the blocks along the walls over the cornice.

## 4. The autoland

### 4.1 What it is

The way into the open Ring as an airliner comes down to a runway, and solved as it is flown. The craft comes in along the
band, antispinward, nose first, to a fix 200 m over the floor, in air a twentieth as thick as the floor's. From there it
flies the way down that it has solved, through air that thickens all the way: the wings take its weight share by share,
their drag does the braking, the nose comes up as the speed goes, and over the pad it stands on its jets and is set down.
Seen from the stars the craft is in one long turn about the Ring's axis, 1.4° a second at the fix, its pull growing from
0.30 g to 1 g as it slows. Five times a second the rest of the way is solved again from where the craft is, in the air and
the wind it has.

*Built* in the sketch's core (`core/autoland.cpp`, `core/autoland_way.cpp`, `core/deck_plan.cpp`'s `planRamped`; 46 tests in
`test/test_autoland.cpp`, RA8 to RA13 and RA15 among them). This section says what was built. It was built twice. On
2026-12-23, for the air of fifty metres, it was a glide path flown by a schedule through a vacuum to a conversion over the
air: 4.9 keeps the reasons of that. On 2026-12-24 and 25, for the deep air (`DEEP_AIR.md`), it became what is here. Of the
first, the path and its schedule are still what a person flies by and what the way out mirrors. The numbers are the core's,
native.


### 4.2 The frame and the coordinates

Over the chosen pad: s, the floor's arc from the pad's centre, + spinward; y, across the band, from the pad's line (c in the
code); h, height over the floor. The deck crew's `Over` (`deck.cpp`, `overOf`) already gives s, h, and their rates; y is the
Ring's axis.

The way in is antispinward: the craft comes from +s toward the pad. It costs least: the coast out from the hold point
already moves antispinward in the Ring's frame (at rest among the stars, the floor sweeps past at 221.5 m/s), and the pull
is lightest that way. Spinward, the fix's speed would pull 2.0 g (from the frame's kinematics, (ω + u/R)²ρ; not flown).


### 4.3 The fix, and the path a person flies

| point | h | s (out from the pad) | speed along the path | what |
|---|---|---|---|---|
| FAF, the final approach fix | 200 m | 3,435 m | the autoland's 94.2 m/s; a person's 80 | the capture's end, and the beginning of the way down |
| DP, the decision point | 60 m | 763 m | a person's 47.6 m/s | for a person: go on, or go round. For the autoland a name changes there (FINAL to CONVERT) and nothing else |
| HP, the hover point | 20 m | 0 | 0 | where a person's path ends, in a hover. The autoland does not stop there |

- The fix's speed is chosen where the way down costs least: of 80 to 118 m/s along the floor, at 98, which is 94.2 down the
  line (`OC_AL_FIX_FAST`). As onto a carrier, 100.
- The glide path: h = 20 m + s · tan 3°, aimed at the hover point, not at the floor; `OC_AL_GLIDE_DEG` 3.0, an airliner's.
  A person flies it, and the way out follows it. The autoland's way is priced to keep near it far out and is held to no more
  than that: in the pools it has been 14.6 m from it at the most (the tests hold 25).
- For the farthest pad (the spinward one, 400 m from the deck's centre) the fix is 3,835 m from the centre, past the
  nearest spoke's yoke at 2,618 m. On the 3° line the craft would pass under that yoke with 120, 141 and 162 m to spare for
  the three pads; on the way it solves it passes 123 to 173 m under (the tests hold 100 to 200), and a way that is over
  270 m anywhere a yoke may cross is none to be flown.
- Laterally, on the pad's line, y = 0 (the pads are on the band's centre line).
- The schedule down the path, for a person and for the way out. The speed is not looked up by place, and no deceleration
  is chosen. What is held is the thrust's lean back from the vertical, 13°, and the cabin's 15° nose up; the slowing follows
  from the frame's own equations, s̈ = (tan λ · ρψ̇² − 2 tan γ · ṡψ̇) / (ρ/R − tan γ tan λ), with λ the lean and γ the path's
  angle, and grows from 0.64 m/s² at the fix to 2.08 as the weight comes on. In the last 8 s λ and the cabin go to nothing
  together on a smoothstep, and the craft comes to rest level over the pad. The schedule is that worked back from rest, once,
  as a table by the time to go: 72.2 s from the fix, 32.7 from the decision point. Nothing of the air is in it.


### 4.4 The phases

| phase | from | does | to the next when |
|---|---|---|---|
| TRANSFER | the engage, if no plan may start where the craft is (beside the hub, far off) or none is clear | to the hold point, on the small thrusters | there, still |
| DEPART | the choice of a plan, 17 made in 0.34 s (a few more if the one chosen has not settled) | turns for the plan's first push, and pushes out | that push is over |
| CAPTURE | the coast | weightless, turning once for the push to come; then that push, whose end is the FAF's state, the force included; the plan made again every 8 s, then 3, until 8 s before the push. Meanwhile the way down from the FAF is solved, for no wind and for the mass the craft will have there, so that at the FAF there is one | the plan's end: the FAF |
| FINAL | the FAF | the way down as it is solved, gone over again every 0.2 s (§4.5) | 763 m out |
| CONVERT | 763 m out | the same | within 12 m of the pad's middle and under 20 m |
| DESCEND | there | the same, down to the last 1.1 m; then straight down on the velocity alone, at 0.25 m/s, that law keeping the craft until its navigation has it a metre higher again | the legs on the deck |
| LANDED | the touch | the drive idle, the brakes on; the pilot has the craft, in the deck hold | |
| WAVE-OFF | FINAL or CONVERT, when it is called | another way, solved there and then, to a hover 60 m over the pad, no lower on the way than its sink carries it | that way's end |
| HOVER | a wave-off's end, and only then | the deck crew's hover, 60 m up | still for a second within a metre of the pad's middle: then DESCEND, by another way |

It does not wave itself off. There are no windows about a path any more: thrown 15 m or 4 m/s off its way it seeks another
at once, and only a call (`oc_autoland_waveoff`: the pad not clear) sends it to the hover.

It is engaged from wherever the deck crew can be: orbit within 50 km, the hub's port let go of, the hold point, inside the
wheel, over the deck at under 25 m/s; and also part way down, from 40 m to 4,435 m out, over 25 m up, within 200 m below or
250 above the 3° line and 380 m to a side, no slower than that path's speed there less 60 m/s and no faster than the
carrier's plus 30 (wide since 25 December: the look ahead of §4.12 says whether there is a landing from there). The pad is the nearest or the one asked for (`oc_autoland_pad`), and may be changed in the coast until
12 s before the push.


### 4.5 The law

**The way down** (`autoland_way.cpp`) is the motion of a model, a point with a nose:

| | |
|---|---|
| where the craft is, 11 numbers | s, h, y and their rates; the nose's angle up from the floor and its rate; the bank; the drive's push through the seats and its push forward |
| what is done to it, 5 | the nose's rate changed; the bank turned; the two pushes changed; the small thrusters across |
| how it moves | the turning frame's equations, exactly (`forceFor` turned round); the core's own wing and body (`airForce`) in the core's own air (`oc_ring_air`); the wind as given 10 m up, grown with the height by the logarithmic law the core's own wind has |
| what it is solved for | the mass the crew believes the craft has; the wind as the craft has measured it, a mean of about 6 s, brought down to 10 m |

What a way costs is a sum of squares, 23 along each interval and 11 at the end. The unit is a metre a second of the drive's,
about 1.7 kg. All of it is chosen:

| what | costs | past this, a great deal | and this is no way at all (`wayFault`) |
|---|---|---|---|
| the drive's push | its size, m/s² for each second; a push along the cabin's floor 0.5 of its square besides; the small thrusters across, 3.3 of their push's square | pulling: under nothing through the seats, or 0.35 m/s² backward | a pull of 1 m/s² |
| the time | 0.5 a second | | |
| the nose | 0.15 of its rate's change squared, (°/s²)²; 0.05 of its rate squared, (°/s)² | over 27° up or 2° down; the wing over 30° to the air, or under 1°, while it flies | the wing over 36° at more than 15 m/s through the air: its vortices burst at 34 |
| the bank | 0.02 of its square, °²; 0.25 of its rate's | | |
| changes of the push | 1.0 of each one's square, (m/s³)²; 0.8 of the square of how fast what is felt through the seats changes | 1.2 m/s³ through the seats; 1.10 g | 1.3 g |
| the place | 0.0015 of the square of how far it is from the 3° line, far out; 0.004 off the pad's line | under 4 m of air beneath the bells; lower over its legs than half a metre for each metre from the pad, to 15; sliding over the deck; sinking faster than 0.29 m/s in the last metre and 0.28 more for each metre over it; over 250 m beyond 1,800 m out, where the yokes are | the bells or the legs within 1.5 m of the floor; over 270 m between 2,160 and 3,080 m out |
| the end | on the pad's middle to 0.3 m, on its legs to 0.02 m, still to 0.05 m/s, sinking at the touch's 0.25 to 0.03, level to 0.3° | | not within 1.5 m of the middle, 0.25 m of its height and 0.15 m/s of still |

It is found by going over it: iterated linear-quadratic control (Li and Todorov, 2004, after Mayne's differential dynamic
programming, 1966), its costs all squares, its time free. Along the way as it stands, what each interval leads to and what it
costs is differenced; worked back from the touch, that gives what to do otherwise at every place and how to answer being
off it; flown forward from where the craft is, a better way, of which all, a half, a fifth, a twentieth or a hundredth is
taken, by which first costs less. The intervals end at fixed times to go: 0.25 s apart in the last 3 s, then 0.5 to 8 s, 1 to
18, 1.5 to 30 and 2.5 beyond, 64 at the most, so that a way is where it begins and what is done in each interval, and nothing
else of it is state. The first interval's length is one more thing to choose, which is what moves the touch. A first way
comes from a guess flown in the model by simple rules, of three kinds (a brake that leans 20°, 13° or 26°); the guess need not
be a motion, for the first go closes its gaps.

**As it is flown.**

    every 0.2 s:  up to four goes from where the craft is, for the mass and the wind above;
                  a way that can be flown is taken up; if none, the one before is flown on,
                  and the second time running a fresh guess is gone over beside it
    every step:   x, u    = the way's place and what it does, now (wayAt)
                  s̈, ḧ, ÿ = the way's own there (wayRates), and back toward it: 0.3 /s² of the place, 0.9 /s of the rate;
                            what is asked beyond the way's own changing no faster than 1.5 m/s³
                  f       = forceFor(over, frame, s̈, ḧ, ÿ, tide)
                  drive, now = lessAir(state, f, turning)     what the air gives taken off, once; led by the drive's lag
                  push(drive, now, swivel)                    the throttle, and the small thrusters for the rest
                  the cabin at the way's own nose and bank, turned at the way's own rates

Off its way by 15 m or 4 m/s, another is sought in the same step (up to a hundred goes), and the craft is held until there
is one. Turning at more than 15° a second, or 15° from the way's attitude, it is steadied first (§4.12). No more solving in
the last 0.8 s; the last 1.1 m straight down on the velocity alone, by the deck hover's gains; sliding there at over 0.28 m/s (the deck calls 0.3 drifting),
or 3 m from the pad's middle, up again and another way down. Nothing of the frame is approximated: `forceFor` carries the
centrifugal and Coriolis terms from the floor's rates, and the Earth's tide.

**To the fix.** The capture is a plan of least propellant, a second-order cone program as the deck crew's (lossless
convexification), but for passengers. Its force runs straight from node to node (a first-order hold, `planRamped`), so its
rate of change is bounded everywhere and not only between holds: 1 m/s³, and 0.6 in the last 18 s. It is at most 9 m/s², and
turns no faster than 4°/s among the stars, since the cabin turns with it and it comes through the seats: a cone about the way
it has, known only from a plan made before, so the length is chosen with the turn free (ten across the bracket, four by
golden section) and the one chosen made again three times about its own ways, its last push let begin 12, 8 and then 4 s
sooner. Between the pushes no more than the small thrusters' 0.25 m/s²: a node left free at the end of the coast's long
intervals is a push all along one. It keeps 85 m off the spokes' plane and 70 m inside the yokes until 24 s before the fix;
and before it is flown its whole path is run through the core's own contact, 30 m clear of everything. Its end is the way's
beginning: the place, the velocity and all the push the craft is to have at the fix, the air's and its own.

**By hand**, the path of §4.3 by place, with no clock: `OC_AL_FD_*`, and the director's shadow (§5).


### 4.6 The numbers

From the hold point to the middle pad, flown on the core in still air:

| t | phase begins | out | h | along the floor | pull | drive, of its thrust | propellant used |
|---|---|---|---|---|---|---|---|
| 0 s | DEPART | | the hold point | | 0 | | 0 |
| 22 s | CAPTURE, the coast | | 4,580 m | | 0 | shut | 83 kg |
| 123 s | FINAL | 3,435 m | 200 m | 94.2 m/s | 0.30 g | 0.09, and going | 337 kg |
| 156 s | CONVERT | 763 m | 59 m | 62 m/s | 0.51 g | shut | 344 kg |
| 174 s | DESCEND | 12 m | 16 m | 7 m/s | 0.93 g | 0.44 | 444 kg |
| 189 s | the touch | 0 | | 0 | 1 g | | 672 kg |

(The readouts at each change of phase, read from that flight by a scratch copy of the test on 25 December; the times are the test's own.)
The 33 s on its wings between the fix and 763 m out cost 7 kg; the last 16 m, on the jets, 14 s and 228 kg.

Who carries it on the way down: the wings and the body have 40 % of its weight at the fix; nine tenths and more of the
whole push, with the drive under a twentieth of its thrust, from 2,990 m out to 313; and over the pad they push it down by 4 %. Of
its speed, down to 25 m/s, the air takes 71 m/s and the drive 10.

### 4.7 Propellant

| part | estimated by the point mass, on a 6° path in a vacuum | flown by the schedule, in 50 m of air (2026-12-23) | flown as it is solved, in the deep air |
|---|---|---|---|
| CAPTURE, from the hold point | about 130 s, 314 kg | 125 s, 393 kg | 123 s, 337 kg |
| the FAF to the deck | 70 s, 970 kg | 88 s, 971 kg | 66 s, 335 kg |
| **the autoland** | **about 200 s, about 1.28 t** | **213 s, 1.36 t** (as onto a carrier, 151 s and 1.04 t) | **189 s, 672 kg** (as onto a carrier, 4.11, 147 s and 661 kg) |
| the least-propellant crew, from the hold point | | 119 s, 711 kg | 119 s, 702 kg |

The air does the braking the drive did, and the wings the carrying, so the autoland now costs about what the
least-propellant crew's way costs, where the first build cost 0.6 t more (D4).

The crew refuses the autoland if it would land with less than `OC_AL_RESERVE_KG`, 1,500 kg: enough to take off again and fly
home. It reckons that at the engage, and again with its plan made; a landing joined over the deck or part way down has its way
solved first, and is reckoned from that. That way is gone over first until five goes together better it by next to nothing: reckoned
at the first go that did, a way joined 1,200 m out was put at 273 m/s that came to 209, and the craft refused with 93 kg more than
it needed. From the hold point it takes the craft with 2,154 kg and no less, and lands with 1,522; joined, with 1,854 to 2,047, and
lands with 1,532 to 1,548.


### 4.8 Clearances

From the FAF on, the craft is inside the band, under the yokes' level, where nothing stands but the floor, low buildings
(under 25 m) and the walls 500 m to either side. A way down is none to be flown if it comes within a metre and a half of
the floor with its bells or its legs anywhere short of the pad, or is over 270 m where a yoke may cross it; and far out it is
priced to keep under 250 m. Before the fix CAPTURE plans among the spokes, 85 m off the Ring's plane. A sweep over the whole
flight holds every part of the Ring at least 30 m from the craft (RA10): 64 m at the least, and 123 to 173 m under
the yoke. Asked for 40 to 115 m over the 3° line and beyond the yoke, it is taken only if it can come down in time, and then
passes under with 49 m at the least (the tests hold 25).


### 4.9 What the craft changed, and why

The first build, of 2026-12-23, against the point mass this spec was first written from. What is said of the path and its
schedule holds today for a person and for the way out; of the capture, for the autoland too.

| the point mass had | it is | because |
|---|---|---|
| a 6° path | 3° | at 6°, slowing as the spec had it, the thrust must lean 31° back at the fix, where the craft weighs 0.39 g, and 11° at the DP; the swivel stops at straight down, so the cabin would rear up by that much, past the spec's own 30° |
| two constant decelerations, 2.05 and 1.18 m/s² | a constant lean, 13° | they step by 0.87 m/s² at the DP, a jolt; a constant lean has no step anywhere, keeps the cabin still at 15° nose up and the push through the seats, and at 3° is an airliner's picture: the pad on the nose at the fix |
| the FAF 1,713 m out, the DP at 30 m/s | 3,435 m, 47.6 m/s | what 200 m and 60 m come to at 3° on that schedule |
| speed scheduled by the place | by a clock, the offset eased in the reference | near the hover the speed by place falls as the root of the distance, and turns a metre of error into a jolt; a phase taken up off the path would begin with a step. (The way out still goes by that clock; a person's cues go by place, with nothing remembered.) |
| `deck_plan`'s plan with another end | a plan whose force runs straight from node to node | the deck crew's holds its force over each interval and may step it by 5 m/s³; a passenger would feel each |
| 60 m off the spokes' plane | 85 m, and 70 m inside the yokes | RA10's 30 m for the wings, too; and a straight way from far out in the wheel to the fix goes through a yoke |
| nothing of the hub | every way looked at whole first | from beside the hub, 39 of 235 starts struck it, its radiators or its solar arrays |
| the touch at the deck crew's 0.3 m/s | 0.25 m/s | the navigation's error comes on top: 0.43 m/s at the worst of the pools |

And the second, of 2026-12-24 and 25, against the first:

| the first build had | it is | because |
|---|---|---|
| its air in the last 50 m, all of it in 11 s, on the jets | air from 300 m down, a twentieth of the floor's at the fix | the owner's word (`DEEP_AIR.md`): nine tenths of the way was flown in a vacuum, the wings never came into it, and what it solved it had solved before it started |
| a path and a schedule, flown by a clock | a way solved from where the craft is, five times a second | the owner's word: it is to work the way out as it flies it, and be seen to. The schedule, flown untouched in the deep air, still landed from the fix, on 1,182 kg where it had taken 1,370; but it knew nothing of its wings: handed back by a hand after 5 s, 2.6 km out, it pitched to 24° nose down against their lift, ran 8 m/s fast, waved off and climbed 40 m over the path |
| 80 m/s at the fix | 94.2 | of 80 to 118 m/s along the floor, the way down from the fix costs least at 98 |
| windows about the path (15 m, 20 m, 10 m/s; 5, 10 and 5 at the DP), and a wave-off outside them | no windows: off its way, another at once | there is a way down from wherever it is |
| the wave-off: the same approach 40 m higher, to a hover over the air | another way, solved there and then, to a hover at 60 m, in air 0.45 of the floor's | there is no "over the air" under 300 m; and a way from where the craft is costs less than a path 40 m over it |
| a hover at 20 m, a second settled, then the deck crew's descent | straight down onto the pad, the last 1.1 m on the velocity alone | the way ends on the legs. Held to the pad's middle to 0.1 m, the last metres chased the navigation's noise and came down sliding: so the end is held still first, and to the middle less |
| joined in the middle of something: the whole landing flown ahead on a copy, to the pad | the copy flown until the craft is in hand and has a way; that way looked at whole | the way says where it goes, and what it costs |
| 213 s and 1.36 t from the hold point | 189 s and 672 kg | the wings carry it and the air brakes it |


### 4.10 The way out, to match

`oc_autoland_depart`, from the deck. Turn the frame's equations over in a mirror and run them backward and they are the
same: the slowing a lean λ of the thrust gives a craft coming in is the gathering of speed the same lean, forward, gives
one going out. So the way out is §4.3's path on the pad's other side, on §4.3's schedule with its clock running up. It is not
solved; it goes up through the air the way in comes down through, and what that air gives is taken off what is asked of
the drive (`lessAir`).

| phase | from | does | to the next when |
|---|---|---|---|
| LIFT | the deck, or a hover low over it | the push comes up under the craft from 2 m/s² short of its weight, at 1 m/s³, until its legs let go; up toward the hover's 20 m; the nose, if it is not against the spin, turned about the vertical at up to 10°/s once the legs are clear | 12 m up, the nose within 5° |
| CLIMB | there | h = 20 m + s · tan 3° away from the pad, 13° of lean forward: 200 m up and 80 m/s after 72 s; the cabin 6° nose up, the swivel at 71° | the path's end |
| AWAY | there | a plan (§4.5) chosen in the path's last 0.7 s, its great push first: at most 9 m/s², 1 m/s³ and 4°/s, and in its first 14 s not under 3 m/s² as it swings from up to along, or it all but lets go and the craft sinks 10 m; a coast; the stop | the approach's hold point, 0.04 m off it, still |

Flown: 191 s and 1,253 kg from pad to hold point; 1.10 g, 1.07 m/s³ and 5.5°/s at the most. It is refused if it
would come there with less than 500 kg (`OC_AL_HOME_KG`): the flight home takes 413.


### 4.11 As onto a carrier

`oc_autoland_manner(OC_AL_CARRIER)`: the same solver at other prices, from a faster fix reached by a harder plan.

| | the airliner's | the carrier's |
|---|---|---|
| the way's prices | as §4.5 | time four times as dear; a turn of the nose a quarter, a change of the push half; a jolt of 2.4 m/s³ before it costs a great deal; 1.2 g; no way over 1.4 g, where 1.3 |
| at the FAF | 94.2 m/s | 100 m/s |
| the capture's push, its change, its turn | 9 m/s², 1 m/s³, 4°/s | 13 m/s², 2.5 m/s³, 8°/s |
| the touch | 0.25 m/s | 0.3 m/s |
| after a wave-off, still in the hover for | 1 s | 0.2 s |
| from the hold point | 189 s, 672 kg | 147 s, 661 kg |

A person's cues are the airliner's in either: the deck hold cannot slow as hard. The carrier's own schedule (22° of lean,
the cabin at 24°, eased off in 5 s) is kept for what it says of the speed wanted at a place (`OC_AL_SPEED_REF`), and for
how fast a craft may be going to be taken part way down.


### 4.12 Called in the middle of something

Asked for while the craft moves with the Ring (over the deck, or part way down as §4.4 has it), whatever it is doing, there
are two steps before §4.5's law has it.

**Looked at.** On a copy of the whole state, by the core's own steps, the craft is brought to hand, if it is out of it, and a
way down is sought from where that leaves it; that way is gone over until it is as good as it gets, and looked at whole. It
is taken only if all of this holds: in hand within 40 s, without a crash, no nearer the walls, the yokes and the spokes than
25 m (or than it is already) and no lower than 10 m (or 5 m under where it is); a way found within one guess's goes from
there; that way with 25 m to everything but the floor; and 1,500 kg left after it, reckoned as 1.02 times what the way takes of
the drive, 9 m/s for the last metre, and 30 kg to spare. Else it is refused, and nothing has been touched: `OC_DECK_NO_STOP`
over the deck, `OC_DECK_NO_PLAN` on the way in, `OC_AL_NO_RESERVE`. (With the guard on, a craft out of order is the guard's to
bring to order first; the call is then made again from there, and looked at then.) A call is one step of the core's: joined part way down it took 21 to 83 ms natively and 25 to 94 as WebAssembly (measured on 25 December, one at a time; `INVARIANTS.md`, G59).

**Steadied.** A craft turning at more than 5°/s, tilted more than 15° from how it should sit, not facing the way in to within
8°, going more than 6 m/s along (over the deck) or up and down or 3 across, or pushed 2.5 m/s² (1.2 across) otherwise than it
should be, is stopped first: its speed brought to nothing, or to what the easing onto the path would have if it goes that
way, at up to 2.5 m/s² along and across and 4 up or down; falling, at as much as it takes to stop over the deck. Its cabin is
brought level at up to 23°/s, the nose wherever it is round until the rest is in order, and then round to the way in; on its
wings, faster than 25 m/s over the floor, it is righted at up to 34°/s and its nose turned into the wind of its going at
once, for the wings pull it aside for as long as it is over. No memory in it: the deck crew's hover's gains on where the
craft is and how it goes. While it is more than 20° over, the drive is held up to the craft's weight, because the roll jets
are fed by it. Under 2.5°/s, 4°, and 1.5, 1.2 and 0.6 m/s, a way is sought from there, and until there is one this goes on
holding it. The same law takes a craft in flight that is turning at more than 15°/s, or is 15° from the attitude its way has.

## 5. What the pilot sees and hears

### 5.1 The display

| item | shows |
|---|---|
| the mode | AUTOLAND and the phase |
| the air | a scale from space, black, to the floor's one atmosphere, as bright at each height as the air there is dense, the craft's mark sliding down it; the figure in hundredths of the floor's, and the pressure |
| who holds the craft up | the wings, the drive and the small thrusters, as shares of its weight that cross over on the way down: the core's own forces of the step just flown (`OC_AL_UP_*`, `OC_AL_BACK_*`) |
| the way | for the autoland, the way it has solved, drawn ahead of the craft and laid again as it changes (`oc_autoland_way`), and the touch it foresees: where, when, how fast |
| the path | for a person, and never both: gates every 200 m along the 3° line, 20 m wide and 10 m tall, curving with the floor; the hover point marked over the pad; the deviations, vertical 1 dot = 5 m, lateral 1 dot = 10 m |
| the speed | over the floor, for a person with the path's schedule marked; the sink |
| the pull | in g: 0.30 at the FAF to 1.00 on the pad, the number that says the frame turns |
| to go | the distance to the pad along the floor and the time |
| the propellant | used since the engage, and what the reserve allows |

A pilot can fly it by hand: the flight director gives the path's cues by place, as `fd.cpp` does for the sketch's crews, on
the same display.

### 5.2 The sound, in order

Nothing outside the hull and the craft's structure-borne voices inside, through the capture; from 300 m down the roar grows
out of nothing with the air, for as long as the craft comes down, and a thread of wind with it while the wings carry; over
the pad the full sound of a jet in air over plating, its echo off the deck, and the dust.

### 5.3 The picture

The air as a haze that is nothing at the bridges and deep on the floor; seen from the hub or from orbit, a bright line
along the floor's edge, the way the Earth's limb looks. The plume closing from a fan to a column all the way down.

### 5.4 Why the order matters

The approach was in a vacuum until its last 50 m, and the show came all at once at the end. Since 2026-12-24 it is the other
way about: the air arrives by degrees over a minute, and the landing is seen to answer it: the wings taking the craft and
letting go of it, the way laid again as the wind shifts. That is the point of the fiction now (`DEEP_AIR.md`).

### 5.5 How these numbers were made

The flown ones are the core's: `test/test_autoland.cpp` prints them, but for 4.6's and 4.7's, which are the same flight
as its `lands_on_each_pad` read phase by phase: the times are the test's, and the height, the speed, the pull, the drive and the
propellant at each change of phase are that flight's readouts (`OC_AL_*`), printed by a scratch copy of the test. The estimates that 4.7 and 4.9 set beside them are of the first design, made before there was
an autoland to fly: `node flight/orbit/tools/ring_air_estimate.mjs` prints them. A point mass flown exactly along the 6°
path in the Ring's turning frame: the specific force from the path's own accelerations and the frame's centrifugal and
Coriolis terms, the mass falling at a specific impulse of 2,000 s, from 34 t at the FAF; the hover and descent by the deck
crew's descent law (2 m/s, easing at 0.45 m/s² to 0.3 m/s at the touch); the capture as a radial departure, a coast and
one burn.

## 6. Acceptance tests

Each a test with the feature, each shown able to fail, as the sketch's are.

| | test | holds |
|---|---|---|
| RA1 | the floor | ρ(0) = 1.225 and p(0) = 101,325 exactly |
| RA2 | the shape | ρ continuous and never rising with height, over −10 m to 1 km at 1 mm; nor how fast it falls stepping; exactly 0 (bitwise) at and above 300 m and outside the band |
| RA3 | the values | §2.2's table, to 10⁻⁵; and what the owner asked for, half at 50 m, 0.45 at 60, a quarter at 100, 0.05 at 200, to 0.013 |
| RA4 | the column | ∫ρ dh = 85.01 kg/m², by quadrature and in closed form, to 10⁻⁴ |
| RA5 | still air turns with the Ring | a craft at rest in the Ring's frame anywhere in the layer has zero airspeed and zero aerodynamic force |
| RA6 | the flag off changes nothing | every existing test's hash and number unchanged with the open-Ring world off; with it on, unchanged for any flight that never enters the band |
| RA7 | the ball | dropped from 20 m without drag, it lands at 2.03 s, 1.20 m antispinward, to 1 cm; with drag, the rotating-frame equations integrated finely agree with the core |
| RA8 | the autoland lands | from the hold point, on each of the three pads, inside the touchdown's tolerances, in under 215 s on under 750 kg; 100 of 100 on a development pool with the deck pools' disturbances (drive, mass, swivel, navigation), and on a second (draws 40,001 to 40,100), which the law as it is solved now has seen (`INVARIANTS.md`, G57) |
| RA9 | it flies the way it says | nominal: the FAF met within 10 m and 2 m/s; from there no way it had wrong by more than 6 m and 0.8 m/s down to the deck, nor by 0.5 m in its next 4 s; each touch foreseen within 3 s, 0.5 m and 0.1 m/s. In the pool: the FAF within 3 m and 1 m/s, 3 m of the pad's line, the touch within 2.5 m and 6 s of where and when it was foreseen |
| RA10 | it clears | every part of the Ring at least 30 m from the craft throughout, by the dock's sweep; 100 to 200 m under the yoke |
| RA11 | the air arrives only below 300 m | σ at the craft is 0 at and above 300 m, and first met within 0.3 m under it; the thrust asked from 763 m out on never exceeds 0.9 `T_MAX` |
| RA12 | replay | a run stopped and resumed choosing its plan, solving its first way in the coast, on its wings, going over onto the jets and in the last metres matches the straight one, hash for hash, with another flight flown in between |
| RA13 | refusals | refused below the reserve, or far from the Ring; a refused engage changes nothing (D5 of the invariants) |
| RA14 | one function | no source but `ring_air.cpp` holds the air's formula; the page's and the View's air come from `oc_ring_air` |
| RA15 | the wave-off | called off on its wings, going over onto the jets or nearly down, it is given another way to a hover 60 m over the pad, no more than 12 m lower on the way than it was, and lands from the hover; called at any other time, nothing. It does not wave off of itself: put off its way at a stroke it has another within 2.5 s and lands |
| RA16 | the jets | the suck-down is 0 at σ = 0 and above 30 m, at most 5 % of the thrust, and the crew lands inside its tolerances with it on |

## 7. What this changes in the canon and the port

- `UNREAL_PORT.md`: the Snapshot gains σ and p at the craft and at its nozzle, the autoland's phase, its
  deviations and its pull; the View gets the layer's table (U2) and draws nothing it computes itself.
- `CANON_DELTA.md`: the deck is no longer a vacuum sector behind bulkheads; the band's air is one function;
  the deck crew has a second mode.
- `FIRST_SLICE.md` is unchanged: its slice ends with the walk; the deck and the air are a later slice.

## 8. The order to build it in

Core first, in the sketch's repository (runway-to-ring, or a32x-cbt's `flight/orbit`), each step with its
tests green natively and as WebAssembly before the next:

1. **A1, the air.** `core/ring_air.cpp`, `orbit_ring_air.h`, the world flag (`oc_world`, off by default),
   the readouts; `test/test_ring_air.cpp`: RA1 to RA4, RA14.
2. **A2, the force.** The aerodynamic hook for the Ring's air in the craft's step; RA5, RA6.
3. **A3, the walk.** The head's pressure and the ball's drag; RA7.
4. **A4, the jets.** The suck-down; RA16.
5. **A5, the law.** FINAL, CONVERT and WAVE-OFF from a state set at the FAF (`internal.h`, as
   `test_wind.cpp` sets states the page cannot); RA9, RA11, RA15. (Built again on 2026-12-24 as the way down of §4.5:
   `core/autoland_way.cpp`.)
6. **A6, the capture.** `deck_plan`'s end made a parameter (the gate now, the FAF for the autoland); the
   mode `OC_AUTO_AUTOLAND` = 7 from the hold point; RA8 (nominal), RA10, RA12, RA13.
7. **A7, the pools.** RA8 in full; the README's numbers and `INVARIANTS.md`'s rows from what they measure.
8. **A8, the director.** The autoland's law in `fd.cpp`'s shadow, and its cues.
9. **A9, the page (optional).** The open-Ring world behind a flag in the web sketch: the layer drawn by the
   same function in the shader, the display of §5.1, the sound of §5.2. A preview, so that the core's
   behaviour is seen before the Unreal View exists.

Then in the Unreal project:

- **U1.** The Snapshot's new fields, through the C API as the plugin already reads it.
- **U2.** The layer: a volumetric material over the band sampling a 1-D table filled from `oc_ring_air` at
  load. Unreal's exponential height fog has no top: this air ends at 300 m, exactly, and the fog must not be
  tuned to look like it: the table is the function.
- **U3.** The display of §5.1, the sound of §5.2 (MetaSounds, levels from σ), the plume's shape from the
  pressure ratio, the dust from the jets' readouts.
- **U4.** The town as §3.5 has its air: 78 kPa at 20 m, and sealed over the cornice.

## Appendix A. The numbers' sources

The hydrostatic profile in a turning frame, the centrifugal and Coriolis terms, and the ideal gas are
textbook physics (`docs/provenance.md` §1h, the deck's rows). ISA's sea level and R_s are the 1976
standard atmosphere's, as the core already uses. The constant-deceleration speed law is the booster
lander's, already cited in §1h. The F-35B's conversion is the sketch's model for the deck crew already.
Lighthill's law is the standard result for jet noise. The V/STOL suck-down correlations are to be read
before the constants of §3.3 are tuned (SOURCES.md, "search"). Everything else, how the air thins, the path, the gates, the speeds, the prices a way is solved by and
the reserve, is this spec's choice. The way the way down is found is Li and Todorov's iterated linear-quadratic control, after
Mayne (`docs/provenance.md` §1h).

## Appendix B. The Bishop ring instead

The physically true option 1 of `OPEN_RING_AIR.md`: R about 1,000 km, ω = 3.13 × 10⁻³ rad/s, the floor
moving at 3,132 m/s, walls about 200 km high, open at the top. What changes, section by section:

- **§2, the air.** The function becomes the true hydrostatic profile, p(r) = p₀ exp(−(R² − r²)/2RH):
  1/e at 8.5 km, 1/1,000 at 60 km, 10⁻⁶ at 124 km. Same interface, same tests with new values, no
  fiction left.
- **§3, what it does.** Aerodynamics is no longer small: at 100 m/s near the floor q is 6.1 kPa and the
  wing carries 0.8 of the craft's weight at C_L 0.5. Coriolis is weaker: 2ωv is 0.13 g at 200 m/s.
- **§4, the autoland.** CAPTURE becomes an entry: coming down from above the walls, nearly at rest among
  the stars, the craft meets air turning at up to 3.1 km/s, Mach 9 near the floor. `return.cpp`'s entry
  guidance flies it (the predictor-corrector and Sutton-Graves heating, with the Ring's density profile in
  place of the Earth's). FINAL becomes a real glide and a powered approach, as to 17C, wings flying.
  CONVERT, HOVER and DESCEND are unchanged.
- **The cost.** Thousands of kilometres of floor and wall: streaming and a level of detail from orbit
  down to a pad. In the core, little: the function and the entry's model. In the Unreal project, a world.

The choice between this and the main spec is the owner's; this spec builds the main one because it keeps
the Ring the owner has, and needs no world-sized geometry.
