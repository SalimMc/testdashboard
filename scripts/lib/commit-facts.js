/**
 * @file Facts read in the commits of one person, for the badges and the achievements: odd moments, bursts, streaks, kinds
 * of messages. Pure functions; `clock` is zonedClock() of the dashboard's time zone.
 */

const DAY = 86400;

/** Messages that admit something went wrong. */
export const OOPS = /\b(oops|typos?|wip|fix fix)\b/i;

/** Messages that repair something. */
export const FIX = /\b(fix\w*|bugs?)\b/i;

/**
 * Lines changed by a commit.
 * @param {{add: number, del: number}} c - Commit.
 * @returns {number} Lines added and deleted.
 */
export const changed = (c) => c.add + c.del;

/**
 * Tests on the moment a commit was written.
 * @param {(t: number) => {weekday: number, hour: number, minute: number}} clock - Reads a time (Monday = 0).
 * @returns {Record<string, (c: {time: number}) => boolean>} night, early, lunch, weekend and mirror (11:11, 12:21, 12:34…).
 */
export function moments(clock) {
  const hours = (from, to) => (c) => clock(c.time).hour >= from && clock(c.time).hour < to;
  return {
    night: hours(0, 5), early: hours(5, 9), lunch: hours(12, 14), weekend: (c) => clock(c.time).weekday >= 5,
    mirror: (c) => {
      const { hour, minute } = clock(c.time);
      const digits = `${String(hour).padStart(2, '0')}${String(minute).padStart(2, '0')}`;
      return hour === minute || digits === [...digits].reverse().join('') || '0123456789'.includes(digits);
    },
  };
}

/**
 * Commits written in a short time, at each commit.
 * @param {number[]} times - Unix seconds, oldest first.
 * @param {number} [seconds] - Length of the window.
 * @returns {{t: number, v: number}[]} For each commit, how many there were in the window that it ends.
 */
export function bursts(times, seconds = 600) {
  let from = 0;
  return times.map((t, i) => {
    while (t - times[from] > seconds) from++;
    return { t, v: i - from + 1 };
  });
}

/**
 * Days in a row with a commit, at each active day.
 * @param {number[]} times - Unix seconds, oldest first.
 * @returns {{t: number, v: number}[]} For each active day (UTC), the length of the streak so far.
 */
export function streakDays(times) {
  const out = [];
  for (const t of times) {
    const day = Math.floor(t / DAY);
    const last = out.at(-1);
    const lastDay = last && Math.floor(last.t / DAY);
    if (day !== lastDay) out.push({ t, v: day === lastDay + 1 ? last.v + 1 : 1 });
  }
  return out;
}

/**
 * Totals per day (UTC), at each commit.
 * @param {object[]} commits - Commits, oldest first.
 * @param {(c: object) => number} value - Amount of a commit.
 * @returns {{t: number, v: number}[]} For each commit, the total of its day so far.
 */
export function dayTotals(commits, value) {
  let day = null;
  let sum = 0;
  return commits.map((c) => {
    const its = Math.floor(c.time / DAY);
    sum = (its === day ? sum : 0) + value(c);
    day = its;
    return { t: c.time, v: sum };
  });
}

/**
 * Prefix of a conventional message: "feat(app): …" gives "feat".
 * @param {string} subject - First line of the message.
 * @returns {string | undefined} The prefix in lower case.
 */
export const prefixOf = (subject) => /^(\w{2,12})(\([^)]*\))?!?:/.exec(subject)?.[1].toLowerCase();
