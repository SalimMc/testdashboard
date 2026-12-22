/**
 * @file Progress of the screens of an app, deduced from its code, tests, pull requests and issues: planned, in development,
 * developed, finalized. The same rules are replayed in the past for the timeline. Pure functions.
 */

import { unix } from './time.js';

/** Statuses, in progress order. */
export const STATUSES = ['planned', 'in-dev', 'developed', 'finalized'];

/** A developed and tested screen is finalized once it has not changed for this long. */
const STABLE = 14 * 86400;

/** Shorter names ("Map", "Home") must be followed by their role in the title of an issue. */
const CLEAR_NAME = 5;

const PLANNED_RE = /\b(?:the|a|an)\s+([a-z][a-z0-9 ]{1,60}?)\s+(screen|page|viewmodel)s?\b/i;

/** Titles about something that exists already, under another name in the code. */
const EXISTING_RE = /\b(fix\w*|bugs?|refactor\w*|improve\w*|remove\w*)\b/i;
const FILLER_WORDS = /\b(?:the|a|an|to|of|in|for|on|with|and|every|each|all|new|same|other|this|that)\b/i;

/**
 * Letters and digits of a text: "Create a task" and "CreateATask" are the same name.
 * @param {string} text - Text.
 * @returns {string} Normalized text.
 */
const plain = (text) => text.toLowerCase().replace(/[^a-z0-9]/g, '');

/**
 * Issues about each screen: those whose title names it. When a title fits two screens whose names overlap (Event,
 * EventDetails), only the longest one keeps it.
 * @param {string[]} keys - Names of the screens.
 * @param {object[]} issues - Issues with `title`.
 * @returns {Map<string, object[]>} Screen name -> its issues.
 */
export function issuesOfScreens(keys, issues) {
  const names = keys.map((key) => ({ key, name: plain(key) }));
  const out = new Map(keys.map((key) => [key, []]));
  for (const issue of issues) {
    const title = plain(issue.title);
    const named = names.filter(({ name }) => (name.length >= CLEAR_NAME ? title.includes(name) : ['screen', 'page', 'viewmodel'].some((role) => title.includes(name + role))));
    for (const n of named) if (!named.some((other) => other.name !== n.name && other.name.includes(n.name))) out.get(n.key).push(issue);
  }
  return out;
}

/**
 * Screens that only exist in the title of an open issue ("Implement the Saved events screen").
 * @param {{key: string, feature: string}[]} units - Screens found in the code.
 * @param {object[]} issues - Issues with `title` and `state`.
 * @returns {{key: string, feature: string, issues: object[]}[]} Planned screens.
 */
export function plannedScreens(units, issues) {
  const features = new Set(units.map((u) => u.feature));
  const existing = units.map((u) => plain(u.key));
  const found = new Map();
  for (const issue of issues.filter((i) => i.state === 'open' && !EXISTING_RE.test(i.title))) {
    const m = PLANNED_RE.exec(issue.title);
    const words = m ? m[1].split(FILLER_WORDS).pop().trim().split(/\s+/).filter(Boolean) : [];
    const name = plain(words.join(''));
    if (!name || words.length > 4 || existing.some((e) => name.includes(e) || e.includes(name))) continue;
    const feature = words.map((w) => w.toLowerCase().replace(/s$/, '')).find((w) => features.has(w)) || 'other';
    const unit = found.get(name) || found.set(name, { key: words.map((w) => w[0].toUpperCase() + w.slice(1)).join(''), feature, issues: [] }).get(name);
    unit.issues.push(issue);
  }
  return [...found.values()];
}

/**
 * Why a screen is still in development at a date.
 * @param {object} u - Unit with `screen`, `viewModel` (FileInfo or null), `needsViewModel` and `issues`.
 * @param {number} t - Unix seconds.
 * @returns {('screen' | 'viewModel' | 'issues')[]} What is missing, or that issues are open.
 */
export function missingAt(u, t) {
  const merged = (f) => f && !f.inPull && f.created <= t;
  const open = u.issues.some((i) => unix(i.created_at) <= t && !(i.closed_at && unix(i.closed_at) <= t));
  return [!merged(u.screen) && 'screen', u.needsViewModel && !merged(u.viewModel) && 'viewModel', open && 'issues'].filter(Boolean);
}

/**
 * Status of a screen at a date.
 * @param {object} u - Unit, see missingAt(); also `tested` (date of its first test, or null).
 * @param {number} t - Unix seconds.
 * @returns {string | null} One of STATUSES, or null when nothing spoke of it yet.
 */
export function statusAt(u, t) {
  const files = [u.screen, u.viewModel].filter((f) => f && f.created <= t);
  const missing = missingAt(u, t);
  if (!files.length) return missing.includes('issues') ? 'planned' : null;
  if (missing.length) return 'in-dev';
  const stable = files.every((f) => f.lastModified + STABLE <= t);
  return u.tested != null && u.tested <= t && stable ? 'finalized' : 'developed';
}

/**
 * Statuses of a screen over time. They only change when a file or a test is created, when an issue is opened or closed, or
 * when the code has been stable for long enough, so the rules are applied once between each pair of those dates.
 * @param {object} u - Unit, see statusAt().
 * @param {number} now - Unix seconds.
 * @returns {{status: string, from: number, to: number}[]} Periods, oldest first; the last one ends now.
 */
export function statusPeriods(u, now) {
  const files = [u.screen, u.viewModel].filter(Boolean);
  const dates = [...files.flatMap((f) => [f.created, f.lastModified + STABLE]), u.tested, ...u.issues.flatMap((i) => [unix(i.created_at), i.closed_at && unix(i.closed_at)])];
  const cuts = [...new Set(dates)].filter((t) => t && t < now).sort((a, b) => a - b);
  const periods = [];
  cuts.forEach((from, i) => {
    const to = cuts[i + 1] ?? now;
    const status = statusAt(u, from);
    const last = periods.at(-1);
    if (last?.status === status && last.to === from) last.to = to;
    else if (status) periods.push({ status, from, to });
  });
  return periods;
}
