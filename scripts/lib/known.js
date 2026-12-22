/**
 * @file GitHub facts written in data.json for the setup page, so that reconfiguring a dashboard costs the visitor
 * few of their 60 anonymous API calls per hour (docs/decisions.md, 17).
 */

import { accountFacts, factKey, groupFacts, repoFacts, reposPath } from '../../site/js/shared/github-facts.js';

/**
 * Analyzed repositories of a context.
 * @param {object} ctx - Context of any kind.
 * @param {object | null} detection - Detection of a repository target.
 * @returns {{repo: string, ctx: object, detection: object}[]} Repositories; none for a profile.
 */
const partsOf = (ctx, detection) => ({ group: ctx.parts, repo: [{ repo: ctx.repo, ctx, detection }] })[ctx.kind] || [];

/**
 * Collects the facts: the analyzed repositories, and the account they all belong to (2 API calls) with its
 * repositories. The account is left out when they have several owners or when GitHub does not answer.
 * @param {object} ctx - Context of any kind.
 * @param {object | null} detection - Detection of a repository target.
 * @returns {Promise<Record<string, object>>} Facts by factKey().
 */
export async function knownFacts(ctx, detection) {
  const known = {};
  const parts = partsOf(ctx, detection);
  for (const part of parts) {
    const { detectedType, ...rest } = part.detection;
    known[factKey('repo', part.repo)] = repoFacts(part.ctx.repoInfo);
    known[factKey('detection', part.repo)] = { ...rest, type: detectedType || rest.type }; // what was detected, not what the config forces
  }
  const owners = ctx.login ? [ctx.login] : [...new Set(parts.map((p) => p.repo.split('/')[0].toLowerCase()))];
  if (owners.length !== 1) return known;
  const [login] = owners;
  try {
    const [user, repos] = await Promise.all([ctx.user || ctx.gh.rest(`/users/${login}`), ctx.gh.rest(reposPath(login))]);
    known[factKey('account', login)] = accountFacts(user);
    known[factKey('repos', login)] = groupFacts(repos);
  } catch {
    // Optional: the setup page reads them itself.
  }
  return known;
}
