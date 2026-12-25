// game-radio.js — the radio, without a browser: what the wheel's dispatcher says while a job is flown, and when. The words are the job's own
// (web/data/jobs.json): one for a thing done, by the thing or by how many of them there are; at so many seconds gone, or left; when the guard has had the
// craft; and at the end. One voice, one line at a time, and nothing twice in a flight. game-log.js shows it. MIT.

const READS = 0.052, LEAST = 2.4;   // s a character, and s a line stands at the least
const SPOKE = 1.4;                  // s: a line this young is not talked over; what comes meanwhile waits, the newest of it
const PATIENT = 20;                 // s between two words on the guard

export const lasts = (words) => Math.max(LEAST, words.length * READS);

const MANY = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine'];
export class Radio {
  // job: a job of readLog's; common: the log's own words, for any of them; tries: how often the guard has been spoken of before, so that it finds another
  constructor(job, common, tries = 0) {
    Object.assign(this, { job, common, tries, stood: job.asks.map(() => 0), saves: 0, savedAt: -1e9, count: 0, told: new Set(), now: null, next: null });
  }

  say(words, t) {
    if (!words || this.told.has(words)) return;
    this.told.add(words);
    if (this.now && t < this.now.t + SPOKE) this.next = words;
    else { this.now = { words, t, until: t + lasts(words) }; this.next = null; }
  }

  // Each frame: the job's readouts and its rows', how each stands and what it has come to. Returns the line that stands now, or ''. t: s since it began.
  hear(j, stands, got = []) {
    const { job } = this, t = j.t;
    job.asks.forEach((q, i) => {
      const is = Math.round(stands[i]);
      if (is > 0 && this.stood[i] <= 0 && !q.keep && !q.kept) {
        const nth = q.must === undefined ? -1 : this.count++;
        this.say(q.said || (nth >= 0 && job.count ? job.count[nth] : ''), t);
      }
      if (is === 0) for (const [at, words] of q.during || []) if (got[i] >= at && got[i] < at + (q.ask === 'hold' ? 3 : 1)) this.say(words, t);   // while it is held, or as they come in, or go
      this.stood[i] = is;
    });
    const limit = job.wave ? { within: job.wave } : job.asks.find((q) => q.keep && q.ask === 'time') || job.asks.find((q) => q.kept && q.ask === 'time');   // the great wave is what time there is, where there is one
    for (const [at, words] of job.after || []) if (t >= at && t < at + 5) this.say(words, t);
    if (limit) for (const [left, words] of job.left || []) if (limit.within - t <= left && limit.within - t > left - 5) this.say(words, t);
    if (j.saved > this.saves) {
      if (t > this.savedAt + PATIENT) { this.savedAt = t; this.say(this.common.saved[this.tries++ % this.common.saved.length], t); }
      this.saves = j.saved;
    }
    if (this.next && t >= this.now.t + SPOKE) { this.now = { words: this.next, t, until: t + lasts(this.next) }; this.next = null; }
    if (this.now && t >= this.now.until) this.now = null;
    return this.now ? this.now.words : '';
  }

  // The last word, for the card at the end.
  // aboard: how many came aboard before it was lost, where somebody does: with some in the craft, "all nine are in the boat" would not be so, and the job may have other words (goneWith).
  static last(job, common, { done, mark, why, aboard = 0 }) {
    if (done) return job.done[mark - 1];
    if (!(why > 0)) return common.wreck;
    const some = Math.round(aboard);
    return some > 0 && job.goneWith ? job.goneWith.replace('%', MANY[some] || String(some)) : job.gone || '';
  }
}
