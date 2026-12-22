/**
 * @file What the second screen shows, taken from data.json: the day, the week, what waits for a review, the projects and
 * the records. Every part is optional, because a dashboard only holds the sections that were picked. The dashboard of a person
 * shows what is theirs (owner-facts.js). Pure functions.
 */

import { isWholeYear } from '../sections/profile-figures.js';
import { parseAccount } from '../shared/link-lists.js';
import { buddyFacts, dataOf, ownerFacts, ownerOf } from './owner-facts.js';
import { shownVideos } from './videos/list.js';

/** Days the usual day is computed on. */
const RECENT_DAYS = 28;
const MAX_REPOS = 10;
const MAX_PLANETS = 8;
const MAX_RUNNERS = 6;
/** Hotspots kept, shown a few at a time. */
const MAX_FILES = 12;
/** Galaxy, in percent of its width: radius of the sun, room for a name under each orbit, widest planet; and the smallest planet, as a part of the biggest. */
const [SUN, GAP, MAX_WIDE, MIN_PLANET] = [8.5, 4, 14, 0.3];
/** Part of a file, in percent, from which it is also the business of the person. */
const MY_SHARE = 25;

/**
 * Repositories followed live: those with the most commits in the current period first, then the ones pushed last.
 * @param {object} data - data.json content.
 * @returns {string[]} "owner/name", ten at most.
 */
export function wallRepos(data) {
  const { target, known = {} } = data;
  const listed = target.repo ? [target.repo] : target.repos || dataOf(data, 'projects')?.repos.map((r) => r.repo) || dataOf(data, 'repositories')?.recent.map((r) => r.full) || [];
  const pushed = (repo) => known[`repo:${repo.toLowerCase()}`]?.pushed || '';
  const busy = new Map(dataOf(data, 'activity')?.periods?.at(-1)?.repos);
  return [...listed].sort((a, b) => (busy.get(b) || 0) - (busy.get(a) || 0) || pushed(b).localeCompare(pushed(a))).slice(0, MAX_REPOS);
}

/**
 * Days of work, oldest first: those of the person the dashboard is about, or of everybody.
 * @param {object} data - data.json content.
 * @returns {{days: [string, number][], word: 'commit'|'contribution'} | null} Count per day, and what is counted.
 */
function workDays(data) {
  const own = dataOf(data, 'work')?.days;
  if (own?.length) return { days: own, word: 'commit' };
  const daily = !ownerOf(data) && dataOf(data, 'trends')?.daily;
  if (daily?.days?.length) return { days: daily.days.map((day, i) => [day, daily.commits[i]]), word: 'commit' };
  const days = dataOf(data, 'contributions')?.days;
  return days?.length ? { days, word: 'contribution' } : null;
}

/**
 * The day compared with the usual ones.
 * @param {object} data - data.json content.
 * @param {string} today - Day, YYYY-MM-DD.
 * @returns {{n: number, usual: number, past: number, counted: boolean, everywhere: boolean, days: [string, number][], word: string} | null}
 *   Count of today, of an ordinary day of work, days in a row with some until yesterday, whether today has some, and every
 *   day. The days in a row of a person are those of their GitHub profile (`everywhere`) when the whole year is known.
 */
export function dayFacts(data, today) {
  const work = workDays(data);
  if (!work) return null;
  const before = work.days.filter(([day]) => day < today);
  const busy = before.slice(-RECENT_DAYS).map(([, n]) => n).filter(Boolean);
  const n = work.days.find(([day]) => day === today)?.[1] || 0;
  const contributions = ownerOf(data) && dataOf(data, 'contributions');
  const everywhere = Boolean(contributions) && isWholeYear(contributions);
  const counts = new Map(everywhere ? contributions.days : work.days);
  let past = 0;
  for (let at = Date.parse(today) - 86400000; counts.get(new Date(at).toISOString().slice(0, 10)); at -= 86400000) past++;
  return { ...work, n, usual: busy.length ? Math.round(busy.reduce((a, b) => a + b, 0) / busy.length) : 0, past, counted: Boolean(counts.get(today)), everywhere };
}

/**
 * Days in a row with work. Today counts from its first commit, also one seen live, and is not missing until it is over.
 * @param {{n: number, past: number, counted: boolean}} day - From dayFacts().
 * @returns {number} Days.
 */
export const streakOf = ({ n, past, counted }) => past + (n || counted ? 1 : 0);

/**
 * The last days, today included.
 * @param {{days: [string, number][], n: number} | null} day - From dayFacts().
 * @param {string} today - Day, YYYY-MM-DD.
 * @param {number} [length=7] - How many.
 * @returns {[string, number][]} Count per day, oldest first.
 */
export function lastDays(day, today, length = 7) {
  const counts = new Map(day?.days);
  return Array.from({ length }, (_, i) => new Date(Date.parse(today) - (length - 1 - i) * 86400000).toISOString().slice(0, 10))
    .map((date) => [date, date === today ? day?.n || 0 : counts.get(date) || 0]);
}

/**
 * Languages of the person, or of the code.
 * @param {object} data - data.json content.
 * @returns {{language: string, lines: number}[] | undefined} Most lines first.
 */
const languagesOf = (data) => dataOf(data, 'work')?.languages || dataOf(data, 'code')?.languages;

/**
 * Planets of the galaxies: the projects, or the folders of the only one, then the languages.
 * @param {object} data - data.json content.
 * @returns {{name: string, size: number, n: number, word: 'commit'|'line'|'byte'}[][]} One list per galaxy that is known, biggest
 *   first; `size` from 0 to 1.
 */
export function skiesOf(data) {
  const projects = dataOf(data, 'work')?.repos || dataOf(data, 'projects')?.repos;
  const folders = dataOf(data, 'code')?.folders;
  const places = projects?.length > 1 ? projects.map((r) => ({ name: r.repo, n: r.commits || 0, word: 'commit' })) : (folders || []).map((f) => ({ name: f.folder, n: f.lines, word: 'line' }));
  const languages = languagesOf(data)?.map((l) => ({ name: l.language, n: l.lines, word: 'line' })) || (dataOf(data, 'languages')?.byBytes || []).map((l) => ({ name: l.language, n: l.bytes, word: 'byte' }));
  return [places, languages].map((bodies) => {
    const shown = bodies.filter((b) => b.n).sort((a, b) => b.n - a.n).slice(0, MAX_PLANETS);
    return shown.map((b) => ({ ...b, size: Math.sqrt(b.n / shown[0].n) }));
  }).filter((shown) => shown.length);
}

/**
 * Places the planets so that none ever touches another one: those of an orbit turn together, evenly spaced, and orbits are as
 * far from each other as their biggest planets and a name need. The biggest planet is alone on the first one.
 * @param {{size: number}[]} bodies - A list of skiesOf(), biggest first.
 * @returns {{far: number, wide: number, from: number, lap: number}[]} The same planets with their distance from the sun and their
 *   width, in percent of the width of the galaxy, their first angle (degrees) and the time of a turn (seconds).
 */
export function orbitsOf(bodies) {
  const rest = bodies.length - 1;
  const second = rest > 3 ? Math.floor(rest / 2) : rest;
  const orbits = [bodies.slice(0, 1), bodies.slice(1, 1 + second), bodies.slice(1 + second)].filter((o) => o.length);
  const sizeOf = (b) => Math.max(MIN_PLANET, b.size);
  const unit = Math.min(MAX_WIDE, (50 - SUN - (orbits.length + 1) * GAP) / orbits.reduce((sum, [first]) => sum + sizeOf(first), 0));
  let edge = SUN;
  return orbits.flatMap((orbit, i) => {
    const widest = sizeOf(orbit[0]) * unit;
    const far = edge + GAP + widest / 2;
    edge = far + widest / 2;
    return orbit.map((b, k) => ({ ...b, far, wide: sizeOf(b) * unit, from: i * 70 + (k * 360) / orbit.length, lap: 44 + i * 26 }));
  });
}

/**
 * People by commits, most first: in the current period, in the one before and since the beginning.
 * @param {{start: string, end: number, people: [string, number][]}[]} periods - Periods of the Activity section.
 * @returns {{people: [string, number][], when: 'now'|'always'|object}[]} Races; `when` is the period for the one before.
 */
export function racesOf(periods) {
  if (!periods.length) return [];
  const all = new Map();
  for (const [login, n] of periods.flatMap((p) => p.people)) all.set(login, (all.get(login) || 0) + n);
  const before = periods.length > 1 ? [{ when: periods.at(-2), people: periods.at(-2).people }, { when: 'always', people: [...all].sort((a, b) => b[1] - a[1]) }] : [];
  return [{ when: 'now', people: periods.at(-1).people }, ...before].map((r) => ({ ...r, people: r.people.slice(0, MAX_RUNNERS) }));
}

/**
 * Everything the scenes need.
 * @param {object} data - data.json content.
 * @param {string} today - Day, YYYY-MM-DD.
 * @returns {object} Facts; those that are unknown are null or empty. `me` holds those of the person, or is null.
 */
export function wallFacts(data, today) {
  const each = (id) => data.sections.filter((s) => s.id === id && !s.error && (s.repo || data.target.repo)); // not those that merge a group
  const activity = dataOf(data, 'activity');
  const board = dataOf(data, 'pull-requests')?.board;
  const open = (board?.cards || []).filter((c) => !c.merged && c.column !== 'draft');
  const me = ownerFacts(data);
  const heatmap = (me && dataOf(data, 'work')?.heatmap) || activity?.heatmap;
  const ofMine = (h) => !me || h.owners?.some((o) => o.login === me.login && o.share >= MY_SHARE);
  return {
    data, // for the extra scenes (extras/)
    me,
    buddies: me && buddyFacts(data), // then live (buddies.js)
    accounts: me && { list: (data.settings?.accounts || []).map(parseAccount).filter(Boolean), state: {}, missing: new Set() }, // read live (accounts/)
    videos: me && { channels: data.channels || [], list: shownVideos(data.channels || [], {}) }, // then live (videos/)
    today: dayFacts(data, today),
    races: racesOf(activity?.periods || []),
    hours: heatmap && [...Array(24).keys()].map((h) => heatmap.reduce((n, day) => n + day[h], 0)),
    waiting: me ? me.waiting : board && open.sort((a, b) => a.updated.localeCompare(b.updated)),
    skies: skiesOf(data),
    records: me ? me.records : each('badges').flatMap((s) => s.data.live.map((badge) => ({ ...badge, repo: s.repo }))),
    hotspots: each('code').flatMap((s) => (s.data.hotspots || []).filter((h) => !h.test && ofMine(h)).slice(0, MAX_FILES).map((h) => ({ ...h, repo: s.repo || data.target.repo }))).sort((a, b) => b.score - a.score).slice(0, MAX_FILES),
    commits: activity?.recent || dataOf(data, 'work')?.recent || [],
  };
}
