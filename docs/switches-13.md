# Cockpit switches · Web 13

Choose **Fly** in the headset and look down to either side. Point a free index finger at a control, wait for its cyan corners and check the name and reading across the top of the panel. Move close enough to touch it and tap the index trigger. A pale flash accompanies the press. An amber **BLOCKED** message means the command was refused.

A middle-finger grip still picks up the stick or throttle wherever you grab. To use fine movement next to a panel, hold the index trigger before bringing the hand into contact, then squeeze. The captured hand can pass over switches without operating them. Release the grip and trigger before trying to press a switch.

| Right panel | What to look for |
| --- | --- |
| AP | The selected pilot or assistance mode. Guided flights distinguish HAND and DEMO. |
| GUARD | Protection setting. FLY indicates active recovery. |
| LAW | FREE, CALM or the stabilized flight reference. |
| VECTOR | Thrust vectoring setting. |
| DIRECTOR | Flight director setting. |
| TIE | Tap the rotary selector to change between OPEN and AUTO. You can also hold the trigger and twist toward the upper-left stop for OPEN or upper-right for AUTO. TIED and the green bar indicate an actual closed connection. |

| Left panel | What to look for |
| --- | --- |
| GEAR | The white wheel moves with the handle. In an equipped flight, LOCKED requires all three valid locks. NO DATA, INHIBIT, MOVING and damage indications can persist with the handle down. Retraction is blocked with weight on the wheels. |
| BRAKE | The amber grip moves between the brake settings. |
| L COVER and R COVER | Tap one release to retract the striped shutter into its pocket. The other guard stays in place. |
| L DRIVE and R DRIVE | Release the trigger, wait for the key to rise and tap the drive control to cut or restore that side. Its cover closes again. The outside window preserves the switch indication. RUN is a switch position. Available thrust still depends on the equipment. |

The tie and drive circuits require an equipped flight. Use **B** and **Ship Systems** to choose one or equip the current flight. An unpowered bank loses its status lamps. Its fixed lettering, physical handles and the interaction highlight remain visible. The existing controller shortcuts and seated menu remain available.

## Placement and verification

The controls share the seat transform and stay in place when the pilot turns. Both eyes use a single sample. The two rear brackets meet the original side consoles. The forward guide, armrest grips and center escape handle have separate working space.

`xr-switches13-layout.js` defines the two banks and the twelve frozen seat-space centers in `SWITCHES13`. `hit13(tip)` returns the nearest eligible control, its center and the straight-line distance in metres. Hover reaches 100 mm from the center, subject to a 44 mm horizontal and 37 mm vertical half-width in the panel, with 21 mm of inward tolerance. The gutters between adjacent targets are inert. `Touch13` owns the 45 mm contact gate, fresh trigger, flight commands, feedback and protection checks.

`Switches13.draw(ctx, xr, frame, now)` takes the adjudicated snapshot once before the eye renders. The keys travel 6 mm. The independent guards retract above each drive key and allow contact after 145 ms. An early press requires release and another press. A persistent mipmapped texture contains the legends. The light pipes change vertex colors independently of the key press animation. All hardware is opaque and depth-tested with the gloves. Call `hide()` outside the live seat and `dispose()` before tearing down the console.

`Rotor13` measures relative wrist rotation around the selector shaft. A 30° turn commits once at the chosen stop. A steady tap of up to 350 ms toggles on release. Squeezing a grip, losing tracking or moving off the selector cancels the gesture. A partial turn previews the pointer position while the circuit lamp continues to show the actual contact.

Run `node --test web/test/xr-switches13.test.mjs` from the game root. The CPU suite checks gloved reaches from both hands, grip precedence, neutral stereo sightlines, actual mesh intersections, movement, dark indications and disposal. With the two browser flight modules present it also exercises the parked gear interlock, independent guarded drive isolation and restart, and bus selector through the real input handler in WebAssembly and fallback JavaScript. Repeated draws must preserve the flight hash.

These checks use synthetic poses. Readability through headset optics, controller fit and comfort still need a wearer’s check.
