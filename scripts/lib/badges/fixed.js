/**
 * @file Fixed badges: single moments of the past (first commit, 1,000th commit, 100th pull request…) that nobody can take
 * away. Pure functions.
 */

import { isTestPath } from '../../../site/js/shared/languages.js';
import { unix } from '../time.js';
import { peers } from './reviews.js';

/** Periods from which their openers are not listed any more: an old project would have hundreds. */
const MAX_OPENERS = 30;

/** Message of a commit that brings the main branch into another one. */
const CATCH_UP = /^Merge (remote-tracking )?branch '(origin\/)?(main|master|develop|dev)' into /;

/**
 * Jubilees reached by a count.
 * @param {number} total - Count.
 * @param {number[]} first - First jubilees.
 * @param {number} step - Distance between the next ones.
 * @returns {number[]} Jubilees, smallest first.
 */
export function jubilees(total, first, step) {
  const out = first.filter((n) => n <= total);
  for (let n = step * Math.ceil((first.at(-1) + 1) / step); n <= total; n += step) out.push(n);
  return out;
}

/**
 * First of several moments.
 * @param {({login: string | null, t: number} | null)[]} moments - Moments.
 * @returns {{login: string | null, t: number} | undefined} The oldest one.
 */
const earliest = (moments) => moments.filter((m) => m?.t).sort((a, b) => a.t - b.t)[0];

/**
 * Who wrote the first commit of each period.
 * @param {object[]} commits - Commits without merges, oldest first.
 * @param {import('../../../site/js/shared/period.js').Period} period - ctx.period.
 * @returns {{login: string, t: number, n: number}[]} One per period with a commit, `n` from 1; none for a project older than MAX_OPENERS periods.
 */
export function openers(commits, period) {
  const out = [];
  let n = 1;
  let start = period.start(commits[0].time);
  for (const c of commits) {
    for (; start < period.start(c.time); start = period.next(start)) n++;
    if (n > MAX_OPENERS) return [];
    if (out.at(-1)?.n !== n) out.push({ login: c.login, t: c.time, n });
  }
  return out;
}

/**
 * Fixed badges of a project.
 * @param {object} work - { commits (without merges, oldest first), pulls, issues (API items, any order) }, and what is known among:
 *   merges (merge commits, oldest first), facts (ctx.itemFacts()), screens ({ login, t } of the files of screens) and period (ctx.period).
 * @param {{commits: boolean, pulls: boolean, issues: boolean}} whole - Whether each list goes back to the beginning: the
 *   first ones are unknown otherwise.
 * @returns {{id: string, n?: number, login: string, t: number}[]} Badges, oldest first; `n`: which jubilee.
 */
export function fixedBadges({ commits, pulls, issues, merges = [], facts, screens = [], period }, whole) {
  const out = [];
  const add = (id, login, t, n) => login && out.push({ id, n, login, t });
  const oldest = (items, field) => items.filter((x) => x[field]).sort((a, b) => unix(a[field]) - unix(b[field]));
  if (whole.commits && commits.length) {
    const firstOf = (id, test) => {
      const c = commits.find(test);
      if (c) add(id, c.login, c.time);
    };
    firstOf('founder', () => true);
    firstOf('firsttest', (c) => c.files.some((f) => isTestPath(f.path)));
    firstOf('firstrevert', (c) => /^Revert\b/.test(c.subject));
    for (const n of jubilees(commits.length, [100, 500], 1000)) add('commitjubilee', commits[n - 1].login, commits[n - 1].time, n);
    const catchUp = merges.find((c) => CATCH_UP.test(c.subject));
    if (catchUp) add('firstconflict', catchUp.login, catchUp.time);
    const screen = earliest(screens);
    if (screen) add('firstscreen', screen.login, screen.t);
    for (const o of period ? openers(commits, period) : []) add('opener', o.login, o.t, o.n);
    const lines = jubilees(commits.reduce((n, c) => n + c.add, 0), [1, 10, 100, 1000, 10000, 50000], 100000);
    let total = 0;
    for (const c of commits) {
      total += c.add;
      while (lines.length && lines[0] <= total) add('linejubilee', c.login, c.time, lines.shift());
    }
  }
  const everyHundred = (id, items) => {
    for (let n = 100; n <= items.length; n += 100) add(id, items[n - 1].login, unix(items[n - 1].created_at), n);
  };
  if (whole.pulls) {
    const [merge] = oldest(pulls, 'merged_at');
    const [funeral] = oldest(pulls.filter((p) => !p.merged_at), 'closed_at');
    if (merge) add('firstmerge', merge.login, unix(merge.merged_at));
    if (funeral) add('funeral', funeral.login, unix(funeral.closed_at));
    everyHundred('pulljubilee', oldest(pulls, 'created_at'));
  }
  if (whole.issues) {
    const list = oldest(issues, 'created_at');
    if (list.length) add('genesis', list[0].login, unix(list[0].created_at));
    everyHundred('issuejubilee', list);
  }
  const critic = facts && whole.pulls && earliest(facts.pulls.flatMap(peers).map((r) => ({ login: r.login, t: r.time })));
  const pullLabel = facts && whole.pulls && earliest(facts.pulls.map((p) => p.label));
  const issueLabel = facts && whole.issues && earliest(facts.issues.map((i) => i.label));
  if (critic) add('firstcritic', critic.login, critic.t);
  if (pullLabel) add('pullbaptism', pullLabel.login, pullLabel.t);
  if (issueLabel) add('baptism', issueLabel.login, issueLabel.t);
  return out.sort((a, b) => a.t - b.t);
}
