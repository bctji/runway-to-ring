// Ground.h - a host's ground, for the core to go by (orbit_skyline.h, oc_ground_by).
//
// The core asks the ground's height some tens of times a step, or some hundreds with the guard on and hills near, on its own
// thread, and wants the same answer to the same question: no trace into a game's world can serve that. So the heights are kept
// here in two grids about the craft, a fine one near it and a coarse one as far ahead as the guard looks, and the game fills
// them on its own thread, so many places a frame, in whatever way it knows its ground. A grid's points stand at whole numbers
// of its step of latitude and longitude, wherever the craft is, so that a point keeps its height from one grid to the next.
// The coarse one keeps the highest of five places for each point: what lies between must not be lower than what is there. The fine
// one is about the craft to 0.88 km at the least, the coarse one to 14 km; further off the ground is taken to go on as at the edge. MIT.
#pragma once

#include "Api.h"

#include <atomic>
#include <vector>

namespace rtr {

class Ground {
public:
    struct Spot {
        double lat = 0, lon = 0;   // degrees
    };

    RTR_API Ground();
    Ground(const Ground&) = delete;
    Ground& operator=(const Ground&) = delete;

    // ---- the game's side: one thread ----
    // The craft is here now: the grids are to be about it. Far over the highest hills there may be (OVER_ALL), none are wanted.
    RTR_API void about(double lat, double lon, double height);
    // The next places whose heights are wanted, `most` of them at the most; how many there are. told() answers them.
    RTR_API int wanted(Spot* out, int most);
    // m over the core's sphere, the height of the sea, for the places wanted() gave last, in their order.
    RTR_API void told(const double* metres, int count);
    // Both grids are whole: a flight may begin.
    bool ready() const { return whole_[0] && whole_[1]; }

    // ---- the core's side: one thread ----
    // What oc_ground_by is given, with this as its `who`.
    RTR_API static double height(double lat, double lon, void* ground);
    RTR_API double at(double lat, double lon);

    static constexpr double HIGHEST = 9000;    // m: no ground on any Earth is higher
    static constexpr double OVER_ALL = 14000;  // m: from here up the guard has no use for hills

private:
    static constexpr int SHEETS = 2, MOST = 129;
    struct Kind {
        int points;            // a side
        double step;           // degrees of latitude
        int shift;             // points the craft may be off the middle before the grid is made again about it
        int each;              // places asked for each point, the highest kept
    };
    static const Kind KINDS[SHEETS];
    struct Sheet {
        long long row = 0, column = 0;   // its first point's, in steps
        int widen = 1;                   // steps of longitude to one of latitude: more toward the poles
        std::vector<float> h;
    };
    static int widenAt(double lat);
    void begin(int k, double lat, double lon);

    // the grid being made, its points still wanted, and the last whole one, for copying from
    Sheet made_[SHEETS], kept_[SHEETS];
    std::vector<int> missing_[SHEETS];
    size_t next_[SHEETS] = {};           // of the missing, the first not asked for
    size_t place_[SHEETS] = {};          // and how many of its places have been
    bool whole_[SHEETS] = {}, making_[SHEETS] = {};
    struct Asked {
        int sheet, point;
    };
    std::vector<Asked> asked_;
    size_t owed_[SHEETS] = {};           // places asked for and not yet answered

    // handed over by its number, as a Frame is (Link.h): the game writes `back`, the core reads `front`, and they change by the middle one
    static constexpr unsigned FRESH = 4;
    Sheet slot_[SHEETS][3];
    std::atomic<unsigned> middle_[SHEETS];
    unsigned back_[SHEETS], front_[SHEETS];
    bool any_[SHEETS] = {};
};

}   // namespace rtr
