/**
 * @file Hotspots: the files where a mistake costs the most now, because they are changing, used by others and big.
 *
 * Score out of 100 = 45% recent activity + 30% files using it + 25% size (docs/decisions.md, 18). Each criterion is
 * the rank of the file among the production files, so that one extreme value does not flatten the others. When the
 * uses of a file cannot be read (references.js), the two other criteria share its weight. Pure functions.
 */

/** Share of the score of each criterion. */
export const WEIGHTS = { activity: 0.45, uses: 0.3, lines: 0.25 };

/** Authors named for each file; the others are only counted. */
const MAX_OWNERS = 10;

/** A change counts half as much after this many days. */
export const HALF_LIFE_DAYS = 30;

/**
 * Recent activity and authors of each file. A change is worth the logarithm of its lines, halved every HALF_LIFE_DAYS.
 * @param {object[]} commits - Commits with `login`, `time`, `merge` and `files`.
 * @param {Set<string>} existing - Paths that still exist (deleted files are skipped).
 * @param {number} now - Reference time, unix seconds.
 * @returns {Map<string, {commits: number, last: number, heat: number, added: Map<string, number>}>} Per path; `added`:
 *   lines added by each person.
 */
export function fileActivity(commits, existing, now) {
  const out = new Map();
  for (const c of commits) {
    if (c.merge) continue;
    const weight = 0.5 ** ((now - c.time) / 86400 / HALF_LIFE_DAYS);
    for (const f of c.files) {
      if (!existing.has(f.path)) continue;
      const e = out.get(f.path) || out.set(f.path, { commits: 0, last: 0, heat: 0, added: new Map() }).get(f.path);
      e.commits++;
      e.last = Math.max(e.last, c.time);
      e.heat += weight * Math.log2(1 + f.add + f.del);
      e.added.set(c.login, (e.added.get(c.login) || 0) + f.add);
    }
  }
  return out;
}

/**
 * Creates a function giving the rank of a value among others, from 0 to 100; equal values share the middle rank.
 * @param {number[]} values - Values to rank against.
 * @returns {(x: number) => number} Rank.
 */
export function percentile(values) {
  const sorted = [...values].sort((a, b) => a - b);
  const before = (x, orEqual) => { // binary search: number of values below x (or equal to it)
    let lo = 0;
    let hi = sorted.length;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (sorted[mid] < x || (orEqual && sorted[mid] === x)) lo = mid + 1;
      else hi = mid;
    }
    return lo;
  };
  return (x) => (sorted.length ? (50 * (before(x, false) + before(x, true))) / sorted.length : 0);
}

/**
 * Who wrote a file, by lines added.
 * @param {Map<string, number>} added - Lines added per person.
 * @returns {{login: string, share: number}[]} People, most lines first, with their share in percent.
 */
export function ownersOf(added) {
  const total = [...added.values()].reduce((a, b) => a + b, 0);
  const even = 100 / added.size; // only deletions are known: nobody stands out
  return [...added].map(([login, n]) => ({ login, share: Math.round(total ? (n / total) * 100 : even) }))
    .sort((a, b) => b.share - a.share);
}

/**
 * Ranks the files of a project.
 * @param {{activity: Map<string, object>, lines: Map<string, number>, uses: Map<string, number>, isTest: (path: string) => boolean}} input -
 *   fileActivity(), sources (sources.js) and the test to tell tests apart: they are scored on the scale of the
 *   production files, which are never compared with them.
 * @returns {{path: string, test: boolean, score: number, commits: number, last: number, activity: number, lines: number,
 *   uses: number | null, authors: number, owners: {login: string, share: number}[]}[]} Files, highest score first.
 */
export function rankHotspots({ activity, lines, uses, isTest }) {
  const files = [...activity].map(([path, a]) => ({ path, a, lines: lines.get(path), uses: uses.get(path) ?? null, test: isTest(path) }));
  const scale = files.filter((f) => !f.test);
  const rank = {
    activity: percentile(scale.map((f) => f.a.heat)),
    uses: percentile(scale.filter((f) => f.uses != null).map((f) => f.uses)),
    lines: percentile(scale.map((f) => f.lines)),
  };
  return files.map((f) => {
    const known = WEIGHTS.activity + WEIGHTS.lines + (f.uses == null ? 0 : WEIGHTS.uses);
    const points = WEIGHTS.activity * rank.activity(f.a.heat) + WEIGHTS.lines * rank.lines(f.lines) + (f.uses == null ? 0 : WEIGHTS.uses * rank.uses(f.uses));
    const owners = ownersOf(f.a.added);
    return {
      path: f.path, test: f.test, score: Math.round(points / known), commits: f.a.commits, last: f.a.last, activity: Math.round(f.a.heat * 10) / 10,
      lines: f.lines, uses: f.uses, authors: owners.length, owners: owners.slice(0, MAX_OWNERS),
    };
  }).sort((a, b) => b.score - a.score || b.activity - a.activity);
}
