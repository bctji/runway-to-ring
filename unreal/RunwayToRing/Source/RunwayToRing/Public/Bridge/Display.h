// Display.h - the pilot's display as strokes and words on a screen of so many units across, all of it worked out here, so that an
// engine's side has only to draw them: the mark of the way the craft goes, the guard's sign about it, the nose and the ladder of
// the horizon in the cockpit, the few numbers, what flies and what to do next. For a guest (Desk.h, Options), whose host has a
// head-up display of its own that is not to be touched. MIT.
#pragma once

#include "Api.h"
#include "Desk.h"

#include <string>
#include <vector>

namespace rtr {

struct Stroke {
    double x0 = 0, y0 = 0, x1 = 0, y1 = 0, thick = 1;   // units, from the left and from the top
    unsigned rgba = 0xffffffffu;                        // red highest, sRGB
};
struct Letters {
    double x = 0, y = 0;                                // y: their top
    int size = 10;                                      // points; a letter of the fixed-width face is about 0.8 units wide to each
    int lean = -1;                                      // -1: from x on; 0: about x; 1: up to x
    unsigned rgba = 0xffffffffu;
    std::string text;
};
struct Display {
    std::vector<Stroke> strokes;
    std::vector<Letters> letters;
};
struct Screen {
    double wide = 1920, tall = 1080;
    double across = 90;                                 // the field of view from side to side, degrees
};

// Where on the screen a place in the world is, for an eye there: false behind it, or off the screen.
RTR_API bool onScreen(const Pose& eye, Vec3 at, const Screen& s, double* x, double* y);
RTR_API void layOut(const Picture& p, const Screen& s, Display* out);

}   // namespace rtr
