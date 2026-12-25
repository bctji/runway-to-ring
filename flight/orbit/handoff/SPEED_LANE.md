# The speed lane's notes

Branch `lane/speed`. The brief: eight lanes put new pictures into the page on one day, each measuring its own cost alone. Measure the
page they make together; make it smooth (60 frames a second and more on an RTX 4090 at 1440p and 4K at ultra, playable on a
laptop's own graphics at medium, on a phone at low no slower than 8acf1c7's page by more than a tenth); and let no shader be
compiled and no texture made for the first time in front of the player. Leave a tool that prints the table again and a test that
fails when a count grows past its limit.

## Tools

- `tools/gl-meter.js`: put into the page before its scripts; counts at WebGL's door. `glMeter.dry` leaves the draws out.
- `tools/speed.mjs`: the table, tier by place, one page or two side by side.

## How to measure Direct3D here

Chrome for Testing's Windows build (storage.googleapis.com/chrome-for-testing-public/145.0.7632.6/win64/chrome-win64.zip) has ANGLE
as libraries of its own and Microsoft's d3dcompiler_47.dll. Under Wine 9 (`apt-get install wine64 mingw-w64 xvfb`), started with a
clean environment (`env -i`; Wine 9 aborts here otherwise), with `d3dcompiler_47=n` in WINEDLLOVERRIDES, a hundred lines of C make
an ES 3 context on D3D11, link the page's programs and time it: the compiler is the real one, only the card is not.
