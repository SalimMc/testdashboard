/**
 * @file "Badges" section: who holds which record, and who was there for the great moments.
 *
 * Output:
 *   { live: [{ id, lowest?, ranking: [[login, value, shown?, partner?]], taken?: { at: unix, by: [login], from: [login] } }] (10 people at most, the holder first; people with the same
 *       value as the first one hold it too; `shown`: what to write when it is not the value; `partner`: the second person of a pair),
 *       see scripts/lib/badges/live.js; `taken`: who has just taken it from whom, see scripts/lib/badges/changes.js,
 *     fixed: [{ id, n?, login, t: unix }] (oldest first), see scripts/lib/badges/fixed.js,
 *     tally: [{ login, live, fixed }] (badges of each person, most first),
 *     members?: ["owner/name"] (groups: the repositories that could be read; the holders of the records are only compared between the same ones) }
 */

import { holdersOf, withChanges } from '../../lib/badges/changes.js';
import { fixedBadges } from '../../lib/badges/fixed.js';
import { liveBadges } from '../../lib/badges/live.js';
import { readSources } from '../../lib/sources.js';
import { membersOf } from '../../lib/snapshots.js';
import { zonedClock } from '../../lib/time.js';
import { findScreenUnits } from './screens.js';

const RANKED = 10;

/**
 * Counts the badges of each person; a record shared by several people counts for each of them.
 * @param {{ranking: [string, number][]}[]} live - Live badges.
 * @param {{login: string}[]} fixed - Fixed badges.
 * @returns {{login: string, live: number, fixed: number}[]} Most badges first.
 */
export function badgeTally(live, fixed) {
  const rows = new Map();
  const add = (login, kind) => {
    const row = rows.get(login) || rows.set(login, { login, live: 0, fixed: 0 }).get(login);
    row[kind]++;
  };
  for (const badge of live) for (const login of holdersOf(badge)) add(login, 'live');
  for (const { login } of fixed) add(login, 'fixed');
  return [...rows.values()].sort((a, b) => b.live + b.fixed - a.live - a.fixed || b.live - a.live || a.login.localeCompare(b.login));
}

/**
 * Whether the lists of every repository go back to its beginning, within the limits of the config.
 * @param {object[]} repos - Repository contexts.
 * @returns {Promise<{commits: boolean, pulls: boolean, issues: boolean}>} One answer per list.
 */
async function wholeLists(repos) {
  const each = await Promise.all(repos.map(async ({ limits, commits, pulls, issues }) => {
    const [c, p, i] = [(await commits()).length, (await pulls()).length, await issues()];
    // GitHub counts pull requests as issues: both fill limits.issues
    return { commits: c < limits.commits, pulls: p < limits.pulls, issues: i.length + p < limits.issues || i.some((x) => x.number === 1) };
  }));
  return { commits: each.every((r) => r.commits), pulls: each.every((r) => r.pulls), issues: each.every((r) => r.issues) };
}

/**
 * Screens of the project, with paths as the context writes them.
 * @param {object} ctx - Repository or group context.
 * @returns {{screen: string | null, viewModel: string | null}[]} Units of findScreenUnits().
 */
function screensOf(ctx) {
  if (!ctx.parts) return findScreenUnits(ctx.ownFiles());
  const within = (repo, path) => path && `${repo}/${path}`;
  return ctx.parts.flatMap((p) => screensOf(p.ctx).map((u) => ({ screen: within(p.repo, u.screen), viewModel: within(p.repo, u.viewModel) })));
}

/**
 * Builds the badges section.
 * @param {object} ctx - Repository or group context.
 * @returns {Promise<object>} The section data described above.
 */
export async function analyze(ctx) {
  const [all, pulls, issues, histories, details, facts] = await Promise.all([ctx.commits(), ctx.pulls(), ctx.issues(), ctx.histories(), ctx.commitDetails(), ctx.itemFacts()]);
  const ordered = [...all].sort((a, b) => a.time - b.time);
  const units = screensOf(ctx);
  const work = {
    commits: ordered.filter((c) => !c.merge), merges: ordered.filter((c) => c.merge), pulls, issues, details, facts, period: ctx.period,
    code: { sources: readSources(ctx), histories, screens: units },
    screens: units.map((u) => histories.get(u.screen)).filter(Boolean).map((h) => ({ login: h.creator, t: h.created })),
  };
  const whole = await wholeLists(ctx.parts?.map((p) => p.ctx) || [ctx]);
  const live = withChanges(liveBadges(work, zonedClock(ctx.settings.timezone), ctx.hidden), ctx.records, Math.floor(Date.now() / 1000));
  const fixed = fixedBadges(work, whole).filter((b) => !ctx.hidden(b.login));
  return { live: live.map((b) => ({ ...b, ranking: b.ranking.slice(0, RANKED) })), fixed, tally: badgeTally(live, fixed), ...(ctx.parts && { members: membersOf(ctx) }) };
}
