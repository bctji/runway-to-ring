# Web 18 · Gateway freight

Web 18 added two reusable delivery vehicles to [the Web 17 service and landing model](play-17.md). In [Web 19](play-19.md), use the **Spaceport** button, then **Deliveries**. For a direct desktop visit use `?port=tanker`, `?port=cargo` or `?port=freight`. On a secure headset build select **Enter VR** with both controllers. A fresh VR session starts parked on Pad 2.

## Watch an arrival

Leave the cockpit, ride up to Gateway and wait at the window. On a fresh parked start Brine 18 is due in about 145 seconds of simulation time, and Freight 22 about a minute later. The left wrist announces live movements. With a normal open Ring walk and a free hand you can also press **B** and request the next flight. Resume with B. A pause holds time, an occupied berth defers the arrival and a full store can refuse the load. Viewing a personal recording never reserves a stand.

In the seated view, choose **B → Spaceport → T1 · Brine 18** or **C2 · Freight 22** and resume. The camera follows an actual delivery. Picking an available vehicle early calls it in now. The normal walker stays out of the vehicle’s fenced work area. The incoming engine is silent above the air, then joins the same delayed sound field as the other traffic.

- The tanker has a 16 t delivery tank independent of its landing propellant. Cargo carries 6 t of containers.
- Think of the last approach as falling toward a moving wall. Brine starts 424 m above the deck at its center. The station’s air reaches zero at 300 m. The controller models spin, Coriolis deflection, wind and local density. Ordinary atmospheric fins would have no effect for the first part.
- Look for the legs to extend and the engine to slow the descent. A powered return needs its own fuel. The receiving arm cannot connect until a successful landing and supported dwell. The depot credits material as it actually arrives.
- Continuous service needs a clear corridor. An occupied stand can hold, go around or force a diversion. A diverted rocket can remain on the reserve apron with its payload intact. A hard impact does not earn a delivery.

## Take the remote controls

The remote only operates while Zero-One is stationary, shut down and braked. **Watch** uses automatic guidance. In **Assist** the left stick trims ground motion and the right stick adjusts the descent. **Manual** commands steering and throttle, with leg sequencing still automated. Keep the controlled vehicle in the protected lane. A departure or recovery can supersede your command.

- In VR press B for Spaceport, choose **Assist** or **Manual**, release controls and press B to resume. Press A to return the booster to automatic flight. Select **Divert** to send it toward the reserve apron. Choose **Zero-One** to return to the ship.
- On desktop use **WASD** relative to the monitor and **Space / Shift** for lift or throttle. Choose **Watch** for automatic guidance or **Back to ship** to leave the monitor. Press **V** to leave the remote view.

## Fill Zero-One

Watch Brine unload, then return to the ship. At **Full tank** choose **Refuel**, then run the simulation. The initial 12.40 t depot plus 16 t from Brine brings total stock to 28.40 t. With 3.68 t aboard the practice ship, adding 26.32 t leaves exactly 2.08 t in stores. No container weight enters the propellant gauge.

After unloading and a dwell, the delivery vehicle can disconnect, climb and coast past the rim. Handover ends at the station boundary. Another flight needs room for a full load. This model covers terminal operations in the Ring, without an offsite economy. Reloading the page resets the practice inventory. The vehicles are original fictional designs with simplified tilt, legs, engine spool, contact, propellant and wash models. There is no live ATC or remote service.

The headless checks run via `node tools/web-check.mjs freight-host18 booster18 booster-view18 booster-native18 booster-return18`. The Chrome rehearsals use `node qa/freight18.mjs screen build-web/index.html` and `node qa/freight18.mjs headset build-web/index.html --vr` with simulated controller poses. Physical Quest performance still needs separate measurement.
