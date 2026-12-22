/**
 * @file Numbers about pull requests and issues. The page computes them again each time the visitor filters a section, from
 * the items of data.json (item-rows.js). Pure functions.
 */

const DAY = 86400;

/** Longest chart per day: older projects show their last year. */
const MAX_DAYS = 366;

/**
 * Median of a list of numbers.
 * @param {number[]} values - Numbers.
 * @returns {number | null} The median, or null for an empty list.
 */
export function median(values) {
  if (!values.length) return null;
  const s = [...values].sort((a, b) => a - b);
  const mid = s.length >> 1;
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
}

/**
 * Median time to merge.
 * @param {{created: number, closed: number}[]} merged - Merged pull requests, in unix seconds.
 * @returns {number | null} Hours with two decimals, at least 0.01 (a merge within seconds is not shown as 0); null without a merge.
 */
export function medianHours(merged) {
  const h = median(merged.map((p) => (p.closed - p.created) / 3600));
  return h == null ? null : Math.max(0.01, Math.round(h * 100) / 100);
}

/**
 * Numbers of a list of pull requests.
 * @param {import('./item-rows.js').Item[]} items - Pull requests.
 * @returns {{open: number, draft: number, merged: number, closedUnmerged: number, medianHoursToMerge: number | null}} `open` includes the drafts.
 */
export function pullNumbers(items) {
  const of = (...states) => items.filter((i) => states.includes(i.state));
  return { open: of('open', 'draft').length, draft: of('draft').length, merged: of('merged').length, closedUnmerged: of('closed').length, medianHoursToMerge: medianHours(of('merged')) };
}

/**
 * Numbers of a list of issues.
 * @param {import('./item-rows.js').Item[]} items - Issues.
 * @returns {{open: number, completed: number, notPlanned: number, medianDaysToClose: number | null}} Numbers.
 */
export function issueNumbers(items) {
  const of = (state) => items.filter((i) => i.state === state).length;
  const days = median(items.filter((i) => i.closed).map((i) => (i.closed - i.created) / DAY));
  return { open: of('open'), completed: of('completed'), notPlanned: of('not_planned'), medianDaysToClose: days == null ? null : Math.round(days * 10) / 10 };
}

/**
 * Whether countPerDay() leaves events out because they are too old.
 * @param {number[]} times - Dates, unix seconds.
 * @param {number} now - Unix seconds.
 * @returns {boolean} True when some are.
 */
export const isCut = (times, now) => times.some((t) => Math.floor(t / DAY) <= Math.floor(now / DAY) - MAX_DAYS);

/**
 * Counts events per day, from the first one to now.
 * @param {Record<string, number[]>} events - Name of the series -> dates, unix seconds.
 * @param {number} now - Unix seconds.
 * @returns {Record<string, (string | number)[]>} `days` (YYYY-MM-DD, the last year at most) and one count per day for each series.
 */
export function countPerDay(events, now) {
  const dayOf = (t) => Math.floor(t / DAY);
  const last = dayOf(now);
  const first = Math.max(last - MAX_DAYS + 1, Object.values(events).flat().reduce((a, t) => Math.min(a, dayOf(t)), last));
  const days = Array.from({ length: last - first + 1 }, (_, i) => new Date((first + i) * DAY * 1000).toISOString().slice(0, 10));
  const series = Object.entries(events).map(([name, times]) => {
    const counts = days.map(() => 0);
    for (const t of times) if (dayOf(t) >= first && dayOf(t) <= last) counts[dayOf(t) - first]++;
    return [name, counts];
  });
  return { days, ...Object.fromEntries(series) };
}

/**
 * Counts items per name: labels of issues, authors of pull requests.
 * @param {import('./item-rows.js').Item[]} items - Items.
 * @param {(item: object) => (string | null)[]} namesOf - Names of one.
 * @returns {{name: string, open: number, total: number}[]} Most items first.
 */
export function countPerName(items, namesOf) {
  const names = new Map();
  for (const item of items) {
    for (const name of namesOf(item).filter(Boolean)) {
      const entry = names.get(name) || names.set(name, { name, open: 0, total: 0 }).get(name);
      entry.total++;
      if (!item.closed) entry.open++;
    }
  }
  return [...names.values()].sort((a, b) => b.total - a.total || a.name.localeCompare(b.name));
}

/**
 * Pull requests and lines per person.
 * @param {{login: string, add: number, del: number}[]} rows - One row per person and pull request.
 * @returns {{login: string, pulls: number, add: number, del: number}[]} People, most lines first.
 */
export function linesPerPerson(rows) {
  const people = new Map();
  for (const { login, add, del } of rows) {
    const p = people.get(login) || people.set(login, { login, pulls: 0, add: 0, del: 0 }).get(login);
    p.pulls++;
    p.add += add;
    p.del += del;
  }
  return [...people.values()].sort((a, b) => b.add + b.del - a.add - a.del);
}
