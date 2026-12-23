// Words.h - what the screen says: the status line, its hint and the readouts, from a Snapshot.
//
// The page's words (web/src/hud.js, dock-hud.js, deck-hud.js, return-view.js, walk-math.js), so that whoever has flown
// the page can read the game; flight/orbit/unreal/tools/words.test.mjs runs both over the same flights and holds them
// equal, letter for letter. The autoland's, the Ring's air's and the director's are the bridge's own, to
// handoff/RING_AIR_SPEC.md, 5.1. Text is UTF-8 in a std::string. MIT.
#pragma once

#include "Api.h"
#include "Flight.h"
#include "Readouts.h"

#include <string>
#include <vector>

namespace rtr {

// A number to so many decimals, as the page's toFixed writes it: to the nearest, a tie away from nought.
RTR_API std::string num(double v, int decimals);
// The same, and a number that rounds to nought reads as nought, not as minus nought.
RTR_API std::string fixed(double v, int decimals);
RTR_API std::string withSign(double v, int decimals);   // +0.02, -1.50, +0.00
RTR_API std::string distance(double m);                 // 812 m, 4.52 km, 25.0 km, 1204 km
RTR_API std::string clockTime(double seconds);          // 12:33, 1:04:09
RTR_API std::string wait(double seconds);               // 45 s, 3:20, 2 h 05 min

struct Status {
    std::string line, hint;
};

// What the screen's words need of the player's own state.
struct Seat {
    double warp = 1;
    bool skipping = false;     // running ahead as fast as the machine can
    const char* view = "";     // which view
    Hands hands;               // the pilot's, for the brakes held on the ground
    bool homeward = false;     // the pilot has taken the controls on the way home: CREW gives them back to that crew
    int lastDeckCrew = OC_AUTO_DECK;   // the deck crew's job last asked: names the propellant it used
};

RTR_API Status status(const Snapshot& s, const Seat& seat);
RTR_API std::vector<std::string> readouts(const Snapshot& s, const Seat& seat);

// What a contact, a touchdown or a crash came to, with the number that decided it against its limit.
RTR_API std::string contactText(const Snapshot& s);
RTR_API std::string crashText(const Snapshot& s);
RTR_API std::string touchdownText(const Snapshot& s);
RTR_API std::string padName(double pad);

// Why a crew refused, by its own number.
RTR_API const char* dockRefusal(int why);
RTR_API const char* deckRefusal(int why);
RTR_API const char* autolandRefusal(int why);
RTR_API const char* deckPhaseWords(int phase);
RTR_API const char* dockPhaseWords(int phase);
RTR_API const char* directorLabel(int phase);           // OC_FD_PH_*
RTR_API const char* sceneName(int scene);               // OC_SCENE_*

// How near the Ring the approach and docking begin (orbit_dock.h), and riding with its deck.
RTR_API bool inReach(const Snapshot& s);
RTR_API double passing(const Snapshot& s);              // m/s against the Ring, in the frame turning with its orbit
RTR_API bool ridingDeck(const Snapshot& s);
RTR_API bool overDeck(const Snapshot& s);               // within the wheel, where the deck's hold makes sense

}   // namespace rtr
