/**
 * @file "Achievements" section of the dashboard of a person: levels they reach one after the other and keep forever.
 *
 * Output:
 *   { list: [{ id, value, levels: [4 numbers], days: [4 × YYYY-MM-DD | null] }] (see scripts/lib/milestones.js),
 *     saved: { login, days: { "id:level": YYYY-MM-DD } } (written back to history.json by scripts/build.js, so that a level
 *       stays even when its repository leaves the dashboard) }
 */

import { isSolved } from '../../lib/items.js';
import { achievementsOf, keepSaved } from '../../lib/milestones.js';
import { zonedClock } from '../../lib/time.js';
import { repoTotals } from './profile.js';

/**
 * Builds the section.
 * @param {object} ctx - User context with `group`, the context of the repositories.
 * @param {null} _detection - Unused.
 * @param {number} [now] - Unix seconds.
 * @returns {Promise<object>} The section data described above.
 */
export async function analyze(ctx, _detection, now = Math.floor(Date.now() / 1000)) {
  const { group, login, user } = ctx;
  const [commits, pulls, issues, repos] = await Promise.all([group.commits(), group.pulls(), group.issues(), ctx.repos()]);
  const isTheirs = (x) => x.login?.toLowerCase() === login.toLowerCase();
  const list = achievementsOf({
    commits: commits.filter((c) => isTheirs(c) && !c.merge).sort((a, b) => a.time - b.time), pulls: pulls.filter(isTheirs), opened: issues.filter(isTheirs),
    solved: issues.filter((i) => isSolved(i) && (i.assignees || []).some(isTheirs)), followers: user.followers || 0, stars: repoTotals(repos).stars, created: user.created_at,
  }, zonedClock(ctx.settings.timezone), now);
  const before = group.saved?.login?.toLowerCase() === login.toLowerCase() ? group.saved.days : {};
  const kept = keepSaved(list, before);
  return { list: kept.list, saved: { login, days: kept.saved } };
}
