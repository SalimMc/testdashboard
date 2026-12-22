/**
 * @file Live badges: records held by the person with the highest value, or the lowest for `lowest` ones. Anybody can still
 * take them. Titles, rules and units are on the site side (site/js/sections/awards-live.js). Pure functions.
 */

import { isTestPath, languageOf } from '../../../site/js/shared/languages.js';
import { bursts, changed, dayTotals, FIX, moments, OOPS, prefixOf, streakDays } from '../commit-facts.js';
import { isSolved } from '../items.js';
import { isSourcePath } from '../sources.js';
import { unix } from '../time.js';
import { codeRecords, habitRecords } from './files.js';
import { byPerson, counts, most, sum, values } from './people.js';
import { pullRecords, reviewRecords } from './reviews.js';
import { hourRecords, numberRecords, periodRecords } from './rhythm.js';
import { detailRecords, titleRecords } from './words.js';

const peak = (points) => most(points, (p) => p.v);

/**
 * Languages of the source files someone changed.
 * @param {object[]} commits - Commits.
 * @returns {Set<string>} Languages.
 */
const languagesOf = (commits) => new Set(commits.flatMap((c) => c.files.filter((f) => f.add && isSourcePath(f.path)).map((f) => languageOf(f.path))));

/**
 * Weekday and hour slots where only one person ever committed.
 * @param {object[]} commits - Commits of everybody.
 * @param {Function} clock - zonedClock().
 * @returns {[string, number][]} login -> slots.
 */
function lonelyHours(commits, clock) {
  const slots = new Map();
  for (const c of commits) {
    const { weekday, hour } = clock(c.time);
    const slot = weekday * 24 + hour;
    (slots.get(slot) || slots.set(slot, new Set()).get(slot)).add(c.login);
  }
  return values(byPerson([...slots.values()].filter((s) => s.size === 1).map((s) => ({ login: [...s][0] }))), (own) => own.length);
}

/**
 * Records about commits.
 * @param {object[]} commits - Commits of people, without merges, oldest first.
 * @param {Function} clock - zonedClock().
 * @returns {{id: string, values: [string, number][]}[]} Badges.
 */
function commitRecords(commits, clock) {
  const people = byPerson(commits);
  const when = moments(clock);
  const badge = (id, value) => ({ id, values: values(people, value) });
  const counted = (id, test) => badge(id, (own) => own.filter(test).length);
  const times = (own) => own.map((c) => c.time);
  return [
    badge('commits', (own) => own.length), badge('lines', (own) => sum(own, (c) => c.add)), badge('deleted', (own) => sum(own, (c) => c.del)),
    badge('streak', (own) => peak(streakDays(times(own)))), counted('night', when.night), counted('early', when.early), counted('lunch', when.lunch), counted('weekend', when.weekend),
    badge('burst', (own) => peak(bursts(times(own)))), badge('volcano', (own) => peak(dayTotals(own, changed))), badge('bigbang', (own) => most(own, changed)),
    badge('packer', (own) => most(own, (c) => c.files.length)), counted('small', (c) => changed(c) < 10), counted('tests', (c) => c.files.some((f) => isTestPath(f.path))),
    badge('polyglot', (own) => languagesOf(own).size), badge('prefixes', (own) => new Set(own.map((c) => prefixOf(c.subject)).filter(Boolean)).size),
    counted('oops', (c) => OOPS.test(c.subject)), counted('mirror', when.mirror), counted('lucky', (c) => [7, 77, 777].includes(changed(c))),
    counted('palindrome', (c) => changed(c) >= 10 && String(changed(c)) === [...String(changed(c))].reverse().join('')), { id: 'ghost', values: lonelyHours(commits, clock) },
  ];
}

/**
 * Records about pull requests and issues.
 * @param {object[]} pulls - Pull requests with `login`.
 * @param {object[]} issues - Issues with `login`.
 * @returns {{id: string, values: [string, number][], lowest?: boolean}[]} Badges.
 */
function itemRecords(pulls, issues) {
  const merged = byPerson(pulls.filter((p) => p.merged_at));
  const wait = (p) => unix(p.merged_at) - unix(p.created_at);
  const solved = byPerson(issues.filter(isSolved).flatMap((i) => (i.assignees || []).map((a) => ({ login: a.login, time: unix(i.closed_at) - unix(i.created_at) }))));
  const labels = issues.flatMap((i) => (i.assignees || []).map((a) => ({ login: a.login, names: (i.labels || []).map((l) => l.name) })));
  const isBug = (i) => /\bbugs?\b/i.test([i.title, ...(i.labels || []).map((l) => l.name)].join(' '));
  const byOthers = (i) => i.assignees?.length && !i.assignees.some((a) => a.login === i.login);
  const named = (pattern) => counts(pulls.filter((p) => pattern.test(p.title)));
  return [
    { id: 'merged', values: values(merged, (own) => own.length) }, { id: 'speedrun', values: values(merged, (own) => Math.min(...own.map(wait))), lowest: true },
    { id: 'snail', values: values(merged, (own) => most(own, wait)) }, { id: 'graveyard', values: counts(pulls.filter((p) => p.state === 'closed' && !p.merged_at)) },
    { id: 'bugs', values: named(FIX) }, { id: 'refactor', values: named(/\b(refactor\w*|clean\w*)\b/i) }, { id: 'features', values: named(/\b(add\w*|feat\w*|implement\w*)\b/i) },
    { id: 'solved', values: values(solved, (own) => own.length) }, { id: 'coldcase', values: values(solved, (own) => most(own, (i) => i.time)) },
    { id: 'opened', values: counts(issues) }, { id: 'labeler', values: values(byPerson(labels), (own) => new Set(own.flatMap((i) => i.names)).size) },
    { id: 'detective', values: counts(issues.filter((i) => isSolved(i) && isBug(i) && byOthers(i))) }, { id: 'fortune', values: counts(issues.filter((i) => isSolved(i) && unix(i.closed_at) - unix(i.created_at) < 3600)) },
  ];
}

/**
 * Every live badge somebody holds.
 * @param {object} work - { commits (without merges, oldest first), pulls, issues (API items with `login`) }, and what is
 *   known among: details (ctx.commitDetails()), facts (ctx.itemFacts()), code: { sources, histories, screens } and period (ctx.period).
 * @param {Function} clock - zonedClock().
 * @param {(login: string) => boolean} hidden - People left out (bots).
 * @param {number} [now] - Unix seconds.
 * @returns {{id: string, lowest?: boolean, ranking: Array[]}[]} Badges with everybody's value, the holder first: [login, value], then
 *   the number to show when it is not the value, then the second person of a pair.
 */
export function liveBadges({ commits: all, pulls, issues, details, facts, code, period }, clock, hidden, now = Math.floor(Date.now() / 1000)) {
  const commits = all.filter((c) => c.login && !hidden(c.login));
  const records = [
    ...commitRecords(commits, clock), ...hourRecords(commits, clock), ...(period ? periodRecords(commits, period, now) : []), ...numberRecords(commits),
    ...(code ? [...codeRecords(commits, code.sources, code.histories, code.screens), ...habitRecords(commits, code.sources.lines)] : []),
    ...itemRecords(pulls, issues), ...titleRecords(pulls, issues), ...(facts ? [...pullRecords(facts.pulls), ...reviewRecords(facts.pulls, facts.issues)] : []),
    ...(details ? detailRecords(commits, details) : []),
  ];
  return records.map(({ values: ranked, ...badge }) => ({
    ...badge, ranking: ranked.filter(([login, v, , partner]) => login && !hidden(login) && !(partner && hidden(partner)) && (badge.lowest ? v >= 0 : v > 0)).sort((a, b) => (badge.lowest ? a[1] - b[1] : b[1] - a[1])),
  })).filter((b) => b.ranking.length);
}
