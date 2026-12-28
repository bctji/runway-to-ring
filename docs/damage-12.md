# Web 12 · Gear and entry heat

A gear command asks three separate mechanisms to move. Read the handle, accepted target, actual travel and downlocks separately. A request can fail before the doors move. A moving leg can run out of torque, bend, bind or separate. Touching the floor with a tyre is enough to load its brace. Only a seated lock can carry normal wheel loads.

The [portable C++17 provider](../core/systems12/damage.h) uses fictional material and equipment calibrations for this aircraft. The [standalone tests](../test/systems12_damage.cpp) supply controlled air and power inputs. Their results describe this model. They are unsuitable for real aircraft calculations.

## What to try

- **High indicated pressure.** At Mach 1 in 38.886 kPa dynamic pressure, ask for gear. The interlock leaves the doors closed. Slowing down alone keeps the refusal in place. Move the handle up and down for a fresh request, or deliberately use the bypass.
- **Same speed in thin gas.** At Mach 1 and 0.678 kPa, the same cold gear can travel and lock. Bypassing the protection at 38.886 kPa exposes the leaves and struts to damaging loads. A deployed leg remains vulnerable even when the motor has stopped.
- **Interrupted travel.** Removing delivered power holds travel. A powered rotor that cannot turn draws current and heats. Restoring torque can restart a straight mechanism. An overstressed link can remain jammed in either direction.
- **Delayed damage.** A brief dorsal exposure can leave the equipment cool until after the pilot recovers. The hot panel continues to conduct heat through its backing. A failed data lead, damaged coolant feeder and lost port supply have different effects. Look for the order of those changes and compare the two sides.
- **An asymmetric landing.** A warped seated brace can withstand less compression than its mate. An unseated brace can fold on a light strike. A separated leg carries no load, applies no brake and asks for no more motor current.

## The host boundary

Revision `0x000c0001` uses SI and body axes forward, right, down. Wheel indices are nose, port and starboard. Zone indices follow the table below. A branch owns its complete `DamageState`. Initialize a new systems aircraft with `resetDamage`. A restart, replay or prediction must retain the corresponding physical state. The fieldwise `damageHash` excludes padding. A raw compiler struct is unsuitable as a portable file format.

1. Supply `DamageAir.velocity` as craft minus gas velocity at the body reference. Include wind and the rotating atmosphere there once. Supply `rates` as body angular velocity relative to local gas rotation. An optional `legWind` is the additional gas velocity at one bay. Negative `legRho` selects reference density.
2. Call `damageDemand` for the impending interval. This read leaves the branch unchanged. Its pressure check uses local dynamic pressure and the caller's indication validity. A refusal remains latched until a new handle edge or an override. Retraction stays available.
3. Resolve the three motor requests with the power provider. Pass the delivered fractions and actual cooling fraction to `advanceDamage` once for the accepted interval. The power provider owns the electrical debit. The damage provider accounts for the resulting work and winding heat. A typical interval is 20 ms. Pass the same shorter duration to both calls when splitting an interval.
4. Read `damageLoads` for net force and moment at the original body reference. The excluded mass, first moment and diagonal inertia describe **cumulative** detached parts. Subtract them from the intact ship once in the host's mass calculation. Repeated queries never detach another part.
5. Use `gearPoint` for the uncompressed tyre bottom and `contactLimit` to identify a possible strike. A stowed, detached or collapsed leg has zero contact limit. `gearSupport` is zero until downlock. Where lock and impact can coincide, pass the latch state immediately before contact as `priorLock` to both `contactLimit` and `loadGear`. A simultaneous latch cannot carry the initial strike. Apply `loadGear` only for accepted compressive loads. Passing zero clears the last contact reading. The host owns contact timing, spring forces, clearance, brakes and any collision verdict.

### Motion, loads and faults

Full cold travel takes 2.8 s. A normal stroke asks for 4 kW per leg, with the final interval scaled to the remaining travel. A jam or stall can request 9 kW. A disconnected winding cannot draw. The mechanism allocates 6.7 kJ to a full mechanical stroke plus signed hinge work. The winding takes the balance. It opens at 455 K. In the bench case all three motors together receive 33.6 kJ over 140 ticks.

The 16 kPa deployment interlock is a protection setting. Structural damage depends on the actual exposed area, local flow, sustained stress, prior deformation and attachment temperature. The wheel and door samples add body rotation about the reference point and joint motion. Each uses `q = 0.5 × density × speed²`. A bounded coefficient rises through transonic speed. Sideslip affects the two hinges differently. Drag opposes the local velocity. The moment is the cross product `arm × force`.

Travel follows the [aircraft pose schedule](../web/src/craft-shape.js). Small doors open first. The trunnions swing over the middle of the stroke. The telescoping section extends and the large doors close. The downlock seats at the endpoint. The extended tyre bottoms are at (10, 0, 3) and (−3, ±3.5, 3) m. A healthy locked nose brace takes 1.45 MN and each main takes 2.35 MN. An exposed, unlocked link has only 2.5% of the corresponding compressive limit. A strike above the remaining limit folds it.

The retained strain fraction marks bending at 0.08, mechanical binding at 0.40 and separation at 1. A leaf has its own fatigue history. It can separate while the leg stays folded and usable. A missing leaf leaves an exposed cavity. The nose assembly and its leaves account for 180 and 15 kg respectively. Each main and its leaves account for 280 and 21 kg. The failure reason records unknown (0), air load (1), compressive contact (2) or heat-only injury (3). A later mechanical failure takes precedence over earlier weakening.

### Heat routes

| Index and area | Primary exposure | Equipment path |
|---|---|---|
| 0 · Nose | Forward | Protected cap and nose support |
| 1 · Belly | Down | Protected entry surface |
| 2 · Dorsal | Up | Data lead at 348 K, coolant feeder at 374 K, port supply at 410 K |
| 3 · Port | Left | Port actuator and supply at 405 K |
| 4 · Starboard | Right | Starboard actuator and supply at 405 K |
| 5 · Nose bay | Down through the opening | Nose motor and attachment |
| 6 · Port bay | Down through the opening | Port motor and attachment sharing the dorsal rail |
| 7 · Starboard bay | Down through the opening | Starboard motor and independent attachment |

The velocity sign matters. Positive body Z puts the protected belly into the flow. Negative Z exposes the dorsal surface. A roll that preserves the incident body vector preserves that incidence. Display orientation never enters the calculation.

The one-metre reference heating uses the [return model's coefficient](../core/return.cpp) with `1.7415e-4 × sqrt(density) × speed³`. The provider weights it by signed exposure, shadow and openings. Each region stores skin, backing and equipment temperatures. A worn barrier sends a larger share directly into the backing. Skin radiation continues in vacuum. Conduction exchanges heat between finite nodes, including each attachment and winding. Delivered coolant removes heat from equipment. Only the actual equipment temperature can latch a wiring fault. The host routes surviving electrical service and alternate cooling. Heat damage and plastic deformation survive cooldown.

## Reproduce the bench checks

From the repository root in a Visual Studio x64 developer command prompt, use a fresh build directory.

```bat
mkdir build-damage
cd build-damage
cl.exe /nologo /EHsc /std:c++17 /W4 /WX /fp:strict /O2 /utf-8 /I..\core ..\core\systems12\damage.cpp ..\test\systems12_damage.cpp /Fedamage12.exe
damage12.exe
damage12.exe --survey
```

The survey holds the air inputs fixed and prints the resulting histories. The regression suite also exercises moving parts in co-moving gas, opposite flow, wind, unequal densities, jam heating, zero delivery, saved copies and changes to every hashed field.

| Controlled case | Native result |
|---|---|
| A 180 kN main-wheel strike at 7,000 µs | The 6,999 µs lock carried the strike. The braces set to lock at 7,000 and 7,001 µs folded. Neither had a prior lock. |
| Protected +40° incidence, 600 kW/m² reference for 900 s | Hottest skin reached 1,637.5 K. No panel damage or feed loss. |
| Dorsal −40° incidence, 245.74 kW/m² reference for 50 s, then 240 s in vacuum | Dorsal equipment rose from 301.6 K at cutoff to 353.0 K after soak. The data lead failed while the pump survived. A 20 s exposure avoided the fault. |
| Same dorsal input held 120 s, then 240 s in vacuum and 13 s of gear demand at 15.95 kPa | The heated port attachment failed under air load. The starboard and cold-control legs held. The bench supplies motor power and a valid pressure signal independently for this comparison. |

These are fixed-input experiments. A live flight can change attitude, speed, density and electrical service during the same interval. The provider samples air and advances heat and deformation at accepted interval boundaries. The lock timing fixture explicitly splits at the test contact time. It does not establish microsecond collision timing in the flight host.

The geometry uses representative points for the tyre and leaf pair. Hinge coefficients, radiation environment and strengths are simplified development choices. The thermal input saturates at 100 MW/m² to bound out-of-envelope trials. The detached mass leaves through a bookkeeping boundary. This provider does not simulate debris, impact fragments, full inertia tensors, a pressure vessel or occupant injury. A local panel failure alone does not declare a crew loss.
