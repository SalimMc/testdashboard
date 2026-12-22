/**
 * @file Levels of the achievements of a person, with the day each one was reached: the past is replayed event by event, and
 * what earlier builds saved is never lost. Pure functions.
 */

import { isTestPath, languageOf } from '../../site/js/shared/languages.js';
import { bursts, changed, dayTotals, FIX, moments, streakDays } from './commit-facts.js';
import { isSourcePath } from './sources.js';
import { isoDay, unix } from './time.js';

const YEAR = 365.25 * 86400;

/**
 * Days when a total reached each level.
 * @param {{t: number, v?: number}[]} events - Dated amounts (1 when `v` is missing), oldest first.
 * @param {number[]} levels - Levels, lowest first.
 * @returns {{value: number, days: (string | null)[]}} Total today, and one day per level (null: not reached).
 */
export function reachedByTotal(events, levels) {
  let value = 0;
  const days = levels.map(() => null);
  for (const { t, v = 1 } of events) {
    value += v;
    levels.forEach((need, i) => { if (!days[i] && value >= need) days[i] = isoDay(t); });
  }
  return { value, days };
}

/**
 * Days when a record reached each level.
 * @param {{t: number, v: number}[]} points - Values over time, oldest first.
 * @param {number[]} levels - Levels, lowest first.
 * @returns {{value: number, days: (string | null)[]}} Best value, and one day per level.
 */
export function reachedByBest(points, levels) {
  const first = (need) => points.find((p) => p.v >= need);
  return { value: points.reduce((n, p) => Math.max(n, p.v), 0), days: levels.map((need) => (first(need) ? isoDay(first(need).t) : null)) };
}

/**
 * First time each different thing appeared.
 * @param {{t: number, names: string[]}[]} items - Dated lists, oldest first.
 * @returns {{t: number}[]} One event per new name.
 */
function novelties(items) {
  const seen = new Set();
  return items.flatMap(({ t, names }) => names.filter((n) => !seen.has(n) && seen.add(n)).map(() => ({ t })));
}

/**
 * Achievements of a person. Four levels each: bronze, silver, gold, diamond.
 * @param {{commits: object[], pulls: object[], opened: object[], solved: object[], followers: number, stars: number, created: string}} person -
 *   Their commits without merges (oldest first), pull requests, issues opened and solved, and numbers of their account.
 * @param {Function} clock - zonedClock() of the dashboard.
 * @param {number} now - Unix seconds.
 * @returns {{id: string, value: number, levels: number[], days: (string | null)[]}[]} In display order.
 */
export function achievementsOf({ commits, pulls, opened, solved, followers, stars, created }, clock, now) {
  const when = moments(clock);
  const dated = (items, field) => items.filter((x) => x[field]).map((x) => ({ t: unix(x[field]), v: 1 })).sort((a, b) => a.t - b.t);
  const each = (value) => commits.map((c) => ({ t: c.time, v: value(c) }));
  const those = (test) => commits.filter(test).map((c) => ({ t: c.time }));
  const times = commits.map((c) => c.time);
  const merged = pulls.filter((p) => p.merged_at);
  const total = (id, levels, events) => ({ id, levels, ...reachedByTotal(events, levels) });
  const best = (id, levels, points) => ({ id, levels, ...reachedByBest(points, levels) });
  const today = (id, levels, v) => best(id, levels, [{ t: now, v }]);
  const years = Array.from({ length: Math.floor((now - unix(created)) / YEAR) }, (_, i) => ({ t: unix(created) + (i + 1) * YEAR }));
  return [
    total('commits', [10, 100, 1000, 5000], those(() => true)), total('lines', [1000, 10000, 100000, 1000000], each((c) => c.add)), total('deleted', [1000, 10000, 50000, 250000], each((c) => c.del)),
    total('merged', [1, 25, 100, 500], dated(merged, 'merged_at')), total('solved', [1, 10, 50, 200], dated(solved, 'closed_at')), total('opened', [1, 10, 50, 200], dated(opened, 'created_at')),
    best('streak', [3, 7, 14, 30], streakDays(times)), total('activedays', [10, 50, 150, 365], streakDays(times).map(({ t }) => ({ t }))),
    best('volcano', [500, 5000, 20000, 100000], dayTotals(commits, changed)), best('marathon', [10, 25, 50, 100], dayTotals(commits, () => 1)), best('burst', [3, 5, 10, 20], bursts(times)),
    total('night', [1, 25, 100, 500], those(when.night)), total('early', [1, 25, 100, 500], those(when.early)), total('weekend', [1, 50, 250, 1000], those(when.weekend)), total('mirror', [1, 10, 50, 100], those(when.mirror)),
    total('polyglot', [2, 4, 6, 10], novelties(commits.map((c) => ({ t: c.time, names: c.files.filter((f) => f.add && isSourcePath(f.path)).map((f) => languageOf(f.path)) })))),
    total('explorer', [1, 3, 6, 10], novelties(commits.map((c) => ({ t: c.time, names: [c.repo] })))),
    total('tests', [1, 25, 100, 500], those((c) => c.files.some((f) => isTestPath(f.path)))), total('bugs', [1, 25, 100, 500], those((c) => FIX.test(c.subject))),
    total('quickmerge', [1, 10, 50, 200], dated(merged.filter((p) => unix(p.merged_at) - unix(p.created_at) < 3600), 'merged_at')),
    total('veteran', [1, 3, 5, 10], years), today('stars', [1, 10, 100, 1000], stars), today('followers', [1, 10, 100, 1000], followers),
  ];
}

/**
 * Adds what earlier builds saved: a level reached stays reached, on its earliest known day.
 * @param {{id: string, days: (string | null)[]}[]} list - Achievements of this build.
 * @param {Record<string, string>} saved - "id:level" -> day.
 * @returns {{list: object[], saved: Record<string, string>}} Completed achievements, and what to save.
 */
export function keepSaved(list, saved) {
  const out = { ...saved };
  const complete = list.map((a) => ({
    ...a,
    days: a.days.map((day, level) => {
      const key = `${a.id}:${level}`;
      const first = [day, saved[key]].filter(Boolean).sort()[0] || null;
      if (first) out[key] = first;
      return first;
    }),
  }));
  return { list: complete, saved: out };
}
