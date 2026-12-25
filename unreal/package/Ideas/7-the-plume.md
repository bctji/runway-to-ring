# 7 · The plume and the mist

**One idea makes the plume right at every height: the gas leaves the bell at the pressure the bell expands it to, whatever is outside.** Low down the air is thicker than that and squeezes it into a column narrower than the mouth. High up it swells past it. In space it fans out as far as a gas can turn. Where the
two pressures differ, shocks bounce down the column: the diamonds. There are none where they agree, which for this bell is at 8.5 km.

With g = 1.25 for the hot gas, a chamber at 1.4 MPa times the throttle, a throat of 0.42 m and a mouth of 1.0 m radius, p the pressure of the air outside:

    Mach the gas comes to        M = sqrt( ((chamber / p)^((g-1)/g) - 1) · 2/(g-1) )
    area over the throat's       A(M) = ( (2/(g+1)) (1 + (g-1)/2 · M²) )^((g+1)/(2(g-1))) / M
    radius of the column         r = 0.42 · sqrt(A(M))
    from diamond to diamond      1.306 · 2 r · sqrt(M² - 1)
    how far it stays itself      2 r · (4.2 + 1.1 M²)
    how it turns at the lip      v(M) - v(2.98), by Prandtl and Meyer's v: outward if more than nought, squeezed if less
    how strong the diamonds      0.3 + 0.7 · min(1, |ln(p / 33,000 Pa)| / 0.8), at full throttle

| height | radius | from diamond to diamond | length to draw | turns at the lip |
|---|---|---|---|---|
| 0 | 0.69 m | 3.8 m | 26 m | 18° inward |
| 8.5 km | 1.0 m | 7.4 m | 42 m | not at all, and the diamonds are at their faintest |
| 20 km | 1.9 m | 20 m | 82 m | 23° outward |
| 45 km | 8 m | 140 m, too far to see | 157 m | 55° |
| space | a faint wide fan | none | 176 m | 93° and more |

`plume.csv` has it kilometre by kilometre.

**Its light.** Brightest where the eye looks through it longest, which is its axis; white-blue at the mouth and in the diamonds, bluer and thinner outward and downstream, ragged only where the air has mixed in; as bright for each metre as the gas is thick, so by 1/r². It lights the tail and the ground from some three metres behind the mouth. Off, it is off: the bells
go on glowing for a while.

**The mist over the wings** is what makes a hard pull seen. Drawn down in the suction over the wing, air cools at once, `T · (p_low / p)^(2/7)`, and what water it can no longer hold falls out as drops. The suction: over the whole upper side `2.4 sin a sqrt(cos a)` of the air's push q; in the two vortices' cores `40 sin² a (0.25 + 0.75 cos a)` of it,
never more than 86 % of the pressure there is. So: none high up, where there is no water; two white ropes in a turn low down; the whole back white in a hard pull in damp air; and when the vortices burst (page 4) the ropes are gone and a ragged wake is there instead.

**The trail** forms where the exhaust's water meets air cold enough, by Schmidt and Appleman: from about 6.5 km up on a standard day; it lasts seconds in dry air, a minute and more in damp.

**In the source.** `web/src/fx-math.js` (the page; not in this package, but every formula of it is above): `GAMMA = 1.25`, `CHAMBER = 1.4e6`, `1.306 * 2 * radius * Math.sqrt(mach * mach - 1)`, `2 * radius * (4.2 + 1.1 * mach * mach)`, `0.3 + 0.7 * Math.min(1, off / 0.8)`, `core: 40 * s * s * (0.25 + 0.75 * c), sheet: 2.4 * s * Math.sqrt(c + 0.02)`, `most = 0.86`.
`web/src/craft-shape.js`: `throat: 0.42, exit: 1.0`
