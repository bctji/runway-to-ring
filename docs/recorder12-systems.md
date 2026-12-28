# Reading the systems recorder · Web 12

The black box can show why a gear command fell short, when the aircraft lost power and how heat reached equipment beneath the skin. The **Systems** label in the recording list identifies flights with these channels. Classic and earlier recordings keep the flight charts they originally captured.

## Find the first change

1. In a Systems flight, press **Shift+M** to mark the current recording. An impact or a completed stop also saves a clip. Press **Shift+K** and choose **Review**. The report pauses flight.
2. Select **First fault**, **First damage** or **Peak heat**. These search the numerical samples in the visible span. A disabled button means the span has no matching reading. A fault present at the left edge may have started earlier.
3. Select **Systems only** in the event filter. Use **Previous** and **Next** to inspect changes, including several on the same tick. Use the arrow keys to move one 20 ms step or hold Shift to move a second. **1 s** and **10 s** zoom around the selected tick. **Last 30 s** goes to the end of the recording.
4. Choose **Inspect systems** for the physical readings, sensor status, latest switch request and changes in that interval. **Back to chart** returns to the same tick. Choose another chart to compare what happened at the same time.
5. **Save HTML** keeps the interactive report offline. **Save JSONL** keeps the numerical observations, code labels and event list. In a headset, exit VR on the same device to use the full report and download controls.

### Why did a wheel fail to lock?

Start with **Gear travel**. A request at 100% asks for extension. Check the actual travel of all three legs and each downlock. A leg can be extended without a lock. An invalid sensor means the indication was unavailable to the aircraft. The recorder still shows the simulated physical position.

Choose the individual leg’s **gear** chart for local dynamic pressure, contact load, hinge moment and accumulated strain. Its **motor** chart compares electrical input, temperature, permanent thermal weakening and motion. A motor drawing power with no travel provides different evidence from a motor with no power. Look for the reported state and damage reason. A separated door and a missing leg have independent indications.

### Where did the power go?

Use **Power and control** for both feed voltages, total load and available thrust and control authority. **Flight** shows requested and measured propulsion. A limit gives the available fraction. The actual thrust depends on the command, drive response and propellant.

**Sources and current** shows the remaining energy in each source and battery. **Power transfer** shows each source, the tie, ground power and battery in kW. Positive tie power runs from right to left. Negative runs left to right. Positive battery power means discharge and negative means charging. Compare switch requests with the delivered power and fault flags. A powered display can have invalid data.

### What happened after the heat peaked?

Choose a zone’s **heat** chart. Follow incident heat flux, skin temperature, temperature at the equipment underneath, barrier damage and available cooling. Equipment can keep warming while the skin cools. Check later ticks for damage, loss of sensor validity or a reduction in available authority. The peak shortcut uses the hottest recorded skin temperature across the eight zones.

## What the recording proves

The first sample is the state at the start of the recorded span. Each subsequent tick captures a committed flight observation. Voltage, contacts, reserves and validity describe the end state. Source watts, current and delivered motor power describe the accepted interval. The original flight force channels retain their own timing at the first physics evaluation. Markers on the same tick do not establish the order of changes inside that interval.

The report shows the reason supplied by the aircraft for damage. It cannot resolve every contributing load. A switch entry shows the latest observed command serial and any denial. Several actions between observations can leave only the last command visible. Compare the subsequent physical state before concluding a request succeeded. A dash means unavailable. A missing observation stays empty, with no travel or damage inferred across it.

**3D replay** uses the recorded leg and door states alongside the last 30 seconds of motion. **Watch my arrival** uses the available Ring history. The in-tab **Flight Film** stores physical poses at its own marks and thins older footage. Use the black box for exact tick timing. Reviewing, seeking and exporting have no control over the live aircraft.

## Local storage and data format

The rolling buffer keeps 15,001 observations over five minutes, or 1,501 in the 30-second mode. Changing the duration retains the available tail. **Recorder off** clears the unsaved window. The newest three impacts, two bookmarks and one stop roll over separately. A clip labeled **Session** needs exporting before the page closes. Browser storage and disk limits still apply.

Web 12 uses the existing local archive and version 1 recording envelope. A Systems flight adds an independently versioned `systems` header and named numeric columns after the 110 original fields. Older readers can use their familiar columns. For a Classic flight the extra header and channels are absent. Version 1 of the systems extension uses `ship12/web-1` and 233 total 64-bit fields. Five minutes of numeric rows occupy 27,961,864 bytes. The shorter window uses 2,797,864 bytes. The movie, Ring motion and browser overhead are additional.

The JSONL header lists the column names in the order used by each tick’s `values` array. Read by name. A value of `null` marks an unavailable channel. Boolean fields use 0 and 1. HTML and JSONL contain the measurements and event descriptions. The game keeps the movie and Ring motion locally.

| Fields | How to interpret them |
| --- | --- |
| `tick`, `sysTick`, `sysStarted` | Absolute flight tick, matching equipment observation tick and equipment commissioning tick at 50 Hz |
| `sysFeedLV`, `sysCurrentLA`, `sysSourceL`, `sysSourceLW`, `sysSourceLK` | Left bus volts, source amps, remaining energy fraction, watts and kelvin. Replace L with R for the other side. |
| `sysOnlineL`, `sysDisplayL`, `sysSensorL` | Source online, display powered and sensor valid. Right-side fields use R. |
| `sysTieOpen`, `sysTie`, `sysTieW` | Open-tie switch, actual closed tie and signed transfer watts |
| `sysGroundRequested`, `sysGround`, `sysGroundW` | Ground supply requested, connected and delivering watts |
| `sysLoadKW`, `sysBattery`, `sysBatteryW`, `sysShed`, `sysHeater` | Total kW, battery fraction, signed watts, load shedding and heater switch |
| `sysAuthority`, `sysControl`, `sysBias`, `sysCooling`, `sysPumpUs` | Thrust and control authority fractions, normalized right-minus-left drive bias, cooling fraction and remaining pump pulse in microseconds |
| `sysFault`, `sysEvents` | Current flags and events seen during the accepted interval. Bit 0 maps to the first entry in `systems.faultBits` or `systems.eventBits`. |
| `sysSwitches`, `sysCommand`, `sysSerial`, `sysDenied` | Latched switches, latest action code, sequence number and refusal mask. Action values are keys in `systems.commands`. |
| `sysGearDown`, `sysOverride`, `sysInhibit` | Requested position, override and inhibition code. Use `systems.inhibits` for the labels. |
| `sysNosePos`, `sysNoseDoor`, `sysNoseInner`, `sysNoseLocked`, `sysNoseValid` | Leg and two door positions, downlock and sensor validity. Replace Nose with Left or Right for the mains. |
| `sysNoseState`, `sysNoseDoorLost`, `sysNoseReason`, `sysLostKg` | Leg condition, door loss, reported damage reason and cumulative detached mass. Code labels are in `systems.states` and `systems.reasons`. |
| `sysNoseQPa`, `sysNoseForceN`, `sysNoseHingeNm`, `sysNoseStrain` | Local dynamic pressure in Pa, applied contact compression in N, signed hinge moment in N·m and retained strain fraction |
| `sysNoseMotorW`, `sysNoseMotorK`, `sysNoseHeatSet` | Motor input watts, temperature in kelvin and permanent thermal weakening fraction |
| `sysPortBayK`, `sysPortBayEquipmentK`, `sysPortBayFluxWm2`, `sysPortBayDamage` | Skin and equipment temperatures in kelvin, incident W/m² and damage fraction. Replace PortBay with any name from `systems.zones` in the same capitalization style. |
| `sysMaxSkinK`, `sysMaxDamage` | Highest skin temperature and damage across zones at the selected tick |

The recorder keeps at most 4,096 event markers. Under sustained switching it drops older frequent transitions first. When this affects the visible span, the report warns that markers were dropped. `systems.trimmedThrough` records the latest affected tick. The numerical rows remain intact.
