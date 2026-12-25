// Fingers.h - what is held down now and where the sticks stand, by the engine's names of the keys, and what the desk is to have of it
// (Desk.h, Sticks). For an engine's side that is told of keys one by one as they go down and up, before the game they are taken from
// hears of them. MIT.
#pragma once

#include "Api.h"
#include "Desk.h"

#include <string>
#include <vector>

namespace rtr {

class Fingers {
public:
    // A key gone down, or up: what it asks for, if it is one that is pressed once (Press::Count: it is not). A key held down says so
    // again and again on some machines: only its first is a press.
    RTR_API Press key(const std::string& name, bool down);
    RTR_API void stick(const std::string& name, double value);   // -1 to 1; a trigger 0 to 1
    RTR_API void mouse(double right, double down);               // units since the last
    RTR_API void wheel(double up);
    // All of it as the desk wants it; what the mouse and the wheel brought is taken. turn: rad to a unit of the mouse's way.
    RTR_API Sticks read(double turn);
    // Everything let go: the window has lost the keys, and would not hear of them going up.
    RTR_API void letGo();

private:
    bool held(const char* name) const;
    std::vector<std::string> down_;
    struct Stood {
        std::string name;
        double value;
    };
    std::vector<Stood> sticks_;
    double right_ = 0, under_ = 0, wheel_ = 0;
};

}   // namespace rtr
