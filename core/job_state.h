// job_state.h — job.cpp's state, kept in oc::State so a run replays. Owned by job.cpp. All of it is nil with no job begun. MIT.
#pragma once

namespace oc {

struct JobRow {
    double is[OC_JOB_FIELDS];
    int stands;              // 1 done, or still holding; 0 not yet; -1 broken
    double got;              // its progress
    double from;             // what was counted already as it began, or where it was a step ago
    double lap;              // rad about the Ring's axis, against its floor
    long long at;            // the step it was settled at
};

struct JobState {
    int now;                 // OC_JOB_ON, _DONE, _LOST; 0 none
    int rows, stage, why, next;
    long long began, over;   // steps
    long long settled;       // the step the last thing to do was done at; 0 not yet
    int chains;              // how many of nerve's chains had ended then, or one fewer if none was running
    double bank;             // what nerve had banked as it began
    int saves;               // and how often the guard had taken the craft
    double contactT, landT, padT;   // the last touches there were then, s
    JobRow row[OC_JOB_ROWS];
};

}   // namespace oc
