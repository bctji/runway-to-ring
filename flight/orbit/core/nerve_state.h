// nerve_state.h — nerve.cpp's state, kept in oc::State so a run replays. Owned by nerve.cpp. All of it is nil while it is off. MIT.
#pragma once

namespace oc {

const int NERVE_ACTS = 32;     // room for as many kinds as there may come to be
const int NERVE_CALLS = 4;     // how many of the last acts are kept: two or three can end in one step

struct NerveCall { int act, nth; double size, worth; long long at; };
const int NERVE_SEEN = 64;     // how many things a chain remembers having done something at: the oldest is forgotten first
struct NerveSeen { int act, at, times; };

struct NerveDoing {            // what acts are made of, while they are being done; forgotten when the craft is another's
    int left, right, pairFor;  // the towers it goes between, counted from 1, and for how many steps;
    double apart, apartFast, apartLean;    // the narrowest that has been, m, how fast it was gone through, and the sine of the lean
    int shaved, roofed;        // the wall it goes past and the roof it goes over, counted from 1,
    double shave, shaveFast, roof, roofFast;   // the nearest yet, m, and how fast
    double brink, brinkFast;   // the least s that were left before what it flies at; nought: it flies at nothing
    double low, lowFor;        // lower than it is wide: the lowest, m, and for how long, s
    double back, backFor;      // on its back: the nearest, m, and for how long, s
    double rolled, rollLow;    // rad about its nose; and the lowest meanwhile, m
    double looped, loopLow, loopSlack;     // rad nose over tail; m; and for how long, s, it has not pulled
    double course, turned, turnLoad;       // rad: the way over the ground a step ago, and how far it has turned one way; g
    int coursed;               // whether there was a step ago
    int town;                  // the downtown it came into under the roofs, counted from 1; -1 it has been over them; 0 out of any
    double townFor, townE, townN, townFast;    // s, where it came in, m, and how fast
    double slid;               // m/s backward
    double still, stillGap;    // s of standing still, and m from what
    int under;                 // what stands on legs over it, counted from 1,
    double roomy, underFast;   // the least there was between, m, and how fast
};

struct NerveState {
    int on;                    // OC_NERVE_*
    int why;                   // OC_NERVE_NO_*
    double gap, past;          // m to the nearest solid thing, and m/s past it,
    double way[3];             // and the way there, from the start point's axes
    double runs, hot;          // points a second, and how near and fast, 0 to 1
    double loose;              // of a point: what has run since the last whole one
    double idle;               // s it has run since the last act: one gets used to anything
    int guarded;               // whether the guard had the craft a step ago
    int bangs;                 // how often it had gone up through Mach 1 a step ago
    // the chain, in whole points
    double sum, left;          // and s until it melts, near nothing
    int links;
    int had[NERVE_ACTS];       // of each act, how often it is in it,
    NerveSeen seen[NERVE_SEEN];    // and at what: a wall, a roof, a gap
    int things;                // things seen so far: number n at n % NERVE_SEEN
    // the flight
    double bank, best;
    int count[NERVE_ACTS];
    double size[NERVE_ACTS];   // of each act, its best size
    int called;                // acts called; the last of them, number n at n % NERVE_CALLS
    NerveCall calls[NERVE_CALLS];
    int ends, end, endLinks;   // chains ended; the last,
    double endWorth;
    long long endAt;
    NerveDoing doing;
};

}   // namespace oc
