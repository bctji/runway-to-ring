# Electrical systems in Edition 12

The Systems aircraft has two independent energy stores and a protected cross-tie. Try the same gear extension with the coolant boost running, with boost finished and with the left bus shorted. Watch the difference between a request, electrical delivery and an actual lock.

## Diagnosing a slow extension

| Observation | Likely path | What to check |
|---|---|---|
| A source is offline and both buses are lit | The remaining source carries both sides over the tie. | Look for a 120 ms transfer, heater shedding and limited motor power. |
| The left side is dark and the right is healthy | The tie is open, precharging, inhibited or protecting a short. | Check the left source trip, bus short and tie command separately. A short blocks service on that side too. |
| The screen is lit but sensor data is absent | The sensing path has failed or is acquiring a fresh sample. | Check data validity. Wait through recovery and issue a new gear request if the previous attempt was inhibited. |
| The handle is down and one leg is unmoving | The leg may have no feed, too little torque, a jam or an open protector. | Compare its delivered watts with motion, lock and protection. A cooled breaker can reset. A physical jam can immediately put it under load again. |
| Both mains are dark and controls still work | The independent standby pack is discharging. | Check remaining charge. Standby cannot drive the wheels or energize either main bus. |

### Flight calibration

Each 80 kWh pack stores 288 MJ. A live supply consumes 300 W for its own equipment plus the DC conversion input. Output follows `V = 280 − 0.060 I`, with 94% upstream efficiency, a 150 A current ceiling and at most 40 kW delivered per side. The solver uses the low-current solution of `P = V I`. Heat includes conversion losses and droop. Each power section has an 8,600 J/K thermal capacity and exchanges heat with its local bay at 90 W/K. The bay temperature is a prescribed boundary during the electrical step. Current derates above 343.15 K and a 378.15 K trip latches. A reset requires cooling to 343.15 K or below and usable stored energy. These are fictional equipment settings.

A source trip opens the affected source. Isolation holds it disconnected until reset. Either condition leaves an intact bus eligible for transfer from the other side. A latched distribution short takes its bus out of service and vetoes a tie close or reset. The automatic tie cannot parallel sources. It requires enough capacity for both essential controllers, 120 ms of uninterrupted precharge and a continuous donor. The tie carries at most 30 kW in either direction. Positive tie power flows from right to left. The link is ideal within that limit.

The ordinary left demand is 14 kW, including a 4 kW heater. The right requires 16 kW, including 3 kW for coolant flow. A boost adds 6 kW for one second. Pump shutdown removes its draw and its cooling. Each healthy control lane takes 1.2 kW. Display feeds require another 800 W each. A returning display takes 300 ms to boot. The data path needs 100 ms of healthy sampling. Both timers restart when their respective feeds fail.

Essential controls, instruments, cooling and the remaining fixed services have priority. The heater sheds under overload and stays shed through an ongoing move. The three left-fed motor branches share remaining capacity in proportion to admitted demand. A normal leg requests 4 kW and a locked rotor can request 9 kW. Each stalled branch accumulates squared current exposure using delivered power relative to the regulated 9 kW rating. A full stall trips after 420 ms. Without stall current, the normalized exposure falls by 0.20 per second. Reset requires 0.18 or less. A motor with a blown thermal fuse, a jammed mechanism and an absent leg remain separate physical conditions.

The 1 kWh reserve supplies only the 1.2 kW standby controller when both mains are lost. It discharges at 92% efficiency and charges at 90% efficiency from up to 1.6 kW of spare DC capacity. Positive battery watts mean discharge. Service power requires an explicit request and physical availability. It opens the pack feeds, provides up to 40 kW separately to each intact side and can recharge standby. Loss of the service interlock disconnects it and clears the request. Neither service nor a reset refills the main packs. Main propulsion has its own propellant inventory.

For service, stop on the runway or deck with all three legs supporting the aircraft, the brake above 50% and the drive at idle. The interlock requires less than 0.15 m/s relative to the local ground or rotating deck. Orbital speed does not count against a parked aircraft.

## Reproducible measurements

The portable test measures ideal actuator work at the regulated motor terminals. It uses the flight electrical provider, including its upstream pack losses. The optional flight adapter test also exercises real leg travel and lock at negligible aerodynamic load. Begin the single-source comparisons after transfer has settled. Each run commands the same 6 kJ pump pulse and requests 33.6 kJ of gear work.

| Case | Motor input | Completion | Work in the last tick |
|---|---|---|---|
| Both sources, overlapping boost | 12 kW | 140 ticks, 2.80 s | 240 J |
| Left source tripped, boost finished | 12 kW after heater shed | 140 ticks, 2.80 s | 240 J |
| Same trip, boost during travel | 8 kW for one second, then up to 12 kW | 157 ticks, 3.14 s | 160 J |
| Left distribution short | 0 W | No travel during 180 observed ticks | 0 J |

During overlap the surviving source can supply 40 kW. After shedding, fixed services and the boost consume 32 kW. The remaining 8 kW reaches the motors. After one second they have 25.6 kJ left to receive. Another 106 full ticks deliver 25.44 kJ and a partial final request accounts for the remaining 160 J. The model derives the delay from available power.

**In the playable Power transfer exercise, the fault and pump pulse start together.** The first six ticks go to tie precharge. Motor power begins at tick 7, overlaps the remaining 44 ticks of boost and reaches all three locks at tick 161, or 3.22 s. The settled-transfer bench above isolates the effect of moving the pulse by one second. The Healthy arrival exercise starts with the same stowed legs and reaches all three locks at tick 140. [The approach checks](../web/test/airframe12.test.mjs) exercise both starts.

The independent event fixture uses a 1 kW ideal load and a 1 kg/s test valve. A trip at 7,000 µs yields 7 J and 0.007 kg. Starting with 0.005 kg stops the flow at 5,000 µs while electrical draw continues to the trip. Separate runs cover both tick boundaries, one and ten integration pieces, repeated reads, recovery before the trip, simultaneous trip and close, and lock at 6,999, 7,000 or 7,001 µs against contact at 7,000 µs. Only a prior lock supports initial contact. This valve is a timing test with its own inventory. It never touches flight propellant.

## Portable API and timing

[power.h](../core/systems12/power.h) defines revision `0x000c0001`. [power.cpp](../core/systems12/power.cpp) owns the electrical calculations. [ship.cpp](../core/systems12/ship.cpp) owns the flight binding. A left/right mask uses bits 0 and 1. The three motor bits mean nose, port main and starboard main in that order. Quantities are in SI units except explicitly named integer microseconds.

1. Create a separate `initialPower()` state for each aircraft. Keep the whole state when copying a branch. The host owns tick identity, ordering and deduplication. It may start at a nonzero tick.
2. Apply an ordered switch edge with `commandPower` or submit it through `PowerInput.action` once. Do not use both for the same edge. The return value is a bit mask of refused actions. Availability checks such as service interlock can also produce refusals during the step.
3. Fill in equipment temperatures, availability, cooling and per-leg electrical requests. `previewPower` predicts on a copy. `advancePower` commits one 20 ms interval to its argument only if `accepted` is true. Repeated queries, discarded forecasts and replay rows never advance live equipment.
4. Read integrated work and time-averaged power, current and delivery fractions separately from endpoint voltage, limits, contact state and valid data. An idle branch reports zero delivered fraction. At a trip exactly on the endpoint a branch can report work and an open protector together. A source reset acknowledges a switch operation. Verify physical delivery and fresh data independently.

The event coordinator searches for the earliest electrical crossing from the same pre-event state. It charges only the accepted segment, resolves simultaneous events together and evaluates the remainder with the new topology. Protection precedes a conflicting reconnection. Trips round up to the first representable microsecond. Energy exhaustion rounds down and any residual smaller than one microsecond of supply is accounted as dissipated energy. A bounded solve discards the trial on failure. Source temperatures use the initial rate over each accepted segment. The host passes one requested motor load and one local bay temperature per side for the tick. It applies delivered fractions to the mechanical model once. The electrical coordinator does not integrate aircraft motion.

The step exposes two energy balances. In the first equation the battery is positive on discharge and negative on charge. The second uses actual stored energy changes across both main packs and the reserve.

```text
(sourceL_W + sourceR_W + ground_W + battery_W) × 0.020
    = base_J + coolant_J + sum(leg_J)

stored_before_J − stored_after_J + ground_W × 0.020
    = base_J + coolant_J + sum(leg_J) + loss_J
```

### Command bits

| Bit value | Action | Effect |
|---|---|---|
| 1, 2 | `P_ISOLATE_L`, `P_ISOLATE_R` | Hold a source disconnected. |
| 4, 8 | `P_RESET_L`, `P_RESET_R` | Release isolation or clear an eligible trip. |
| 16, 32 | `P_FAULT_L`, `P_FAULT_R` | Trip the selected source. |
| 64, 128 | `P_SHORT_L`, `P_SHORT_R` | Latch a distribution short. |
| 256, 512 | `P_SHED`, `P_RESTORE` | Disable or permit the heater. Automatic shedding still applies. |
| 1,024, 2,048 | `P_GROUND_ON`, `P_GROUND_OFF` | Request or release external service. |
| 4,096 | `P_RESET_GEAR` | Reset each cooled motor protector. Hot branches remain latched. |
| 8,192 | `P_PUMP` | Request one second of coolant boost. A repeat during the pulse cannot extend it. |
| 16,384, 32,768 | `P_TIE_OPEN`, `P_TIE_AUTO` | Hold the tie open or permit automatic transfer. |

### Snapshots and tests

`savePower` and `restorePower` exchange exactly 150 bytes in little-endian field order. They preserve a 64-bit tick, inventory, temperatures, protection history, pending events, switch states, precharge, boost, boot and sampling timers. The format includes a revision and a 32-bit FNV-1a consistency check. Restore validates into a temporary value and rejects unsupported revisions, malformed data and impossible combinations. This is the electrical component of a simulation save. Reconstructing a whole flight also requires the matching physical, control and host state.

From the project root, build [the portable fixture](../test/systems12_power.cpp) with a C++17 compiler. The second command adds the actual flight adapter, damage and gear tests.

```sh
c++ -std=c++17 -O2 -ffp-contract=off core/systems12/power.cpp test/systems12_power.cpp -o power-test
c++ -std=c++17 -O2 -ffp-contract=off -DSHIP12_WITH_HOST core/systems12/power.cpp core/systems12/damage.cpp core/systems12/ship.cpp test/systems12_power.cpp -o power-flight-test
```

For the WebAssembly run use Emscripten 6.0.12 and Node. Add `-sWASM=0` for the JavaScript fallback. The pinned compiler marks that mode deprecated.

```sh
em++ -std=c++17 -O3 -ffp-contract=off -DSHIP12_WITH_HOST core/systems12/power.cpp core/systems12/damage.cpp core/systems12/ship.cpp test/systems12_power.cpp -sENVIRONMENT=node -sFILESYSTEM=0 -sSINGLE_FILE=1 -o power-flight.js
node power-flight.js
```

A successful run exits zero and prints a `WIRE=` line. Pass its 300 hexadecimal characters as the sole argument to another build to restore a partially elapsed transfer, step once and emit the next row. Compare that result with an uninterrupted run using the same input. The first snapshot starts above 2⁵³. The command line keeps the identity as bytes throughout. Defining `SHIP12_NO_MAIN` exposes `extern "C" int systems12_power_tests()` for a separate test runner.
