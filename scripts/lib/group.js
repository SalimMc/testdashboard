/**
 * @file Group targets: lists the member repositories, prepares each one and runs the sections.
 *
 * The profile sections of the account the group was made from come first; the site shows them on one "Profile" page.
 * Group-wide sections run once on the merged context (scripts/lib/group-context.js). The sections of each member
 * (activity, code, screens…) run on its own context and are shown on the "By repository" page: their entry in
 * data.json carries `repo` and a unique `key` (docs/data-format.md).
 */

import { prepareRepo } from './repo-target.js';
import { createGroupContext } from './group-context.js';
import { runProfile } from './group-profile.js';
import { createIdentities } from './identities.js';
import { runSections } from '../analyzers/index.js';
import { defaultSections, repoSectionsFor, sectionInfo, TEAM_SECTIONS } from '../../site/js/shared/sections.js';
import { reposPath } from '../../site/js/shared/github-facts.js';
import { isGroupCandidate } from '../../site/js/shared/targets.js';

/**
 * Lists the member repositories of a group with their GET /repos data, within limits.groupRepos.
 * With `org`, keeps the public repositories that are neither forks, archived, empty nor excluded, most
 * recently pushed first.
 * @param {object} config - Normalized config with a group target.
 * @param {object} gh - GitHub client.
 * @returns {Promise<{infos: object[], skipped: {repo: string, reason: string}[]}>} Members to analyze, and repositories
 *   left out: over the limit, and (listed repositories only) not found or empty.
 */
export async function listGroupRepos(config, gh) {
  const { target, limits } = config;
  const skipped = [];
  let infos;
  if (target.org) {
    const excluded = new Set((target.exclude || []).map((r) => r.toLowerCase()));
    const all = await gh.rest(reposPath(target.org), { all: true, maxItems: limits.repos });
    infos = all.filter((r) => isGroupCandidate(r) && !excluded.has(r.full_name.toLowerCase()));
  } else {
    const found = await Promise.all(target.repos.map((repo) => gh.rest(`/repos/${repo}`).catch((err) => ({ full_name: repo, error: err.message }))));
    for (const r of found.filter((x) => x.error || !(x.size > 0))) skipped.push({ repo: r.full_name, reason: r.error || 'empty repository' });
    infos = found.filter((x) => !x.error && x.size > 0);
  }
  for (const r of infos.slice(limits.groupRepos)) skipped.push({ repo: r.full_name, reason: `over limits.groupRepos (${limits.groupRepos})` });
  return { infos: infos.slice(0, limits.groupRepos), skipped };
}

/**
 * Prepares every member (size check, clone, detection). A member that fails is skipped, not fatal.
 * @param {object} config - Normalized config with a group target.
 * @param {object} gh - GitHub client.
 * @param {string} workDir - Working folder for the clones.
 * @param {(m: string) => void} log - Logger.
 * @returns {Promise<object>} The group context, with `skipped: [{repo, reason}]`.
 */
export async function prepareGroup(config, gh, workDir, log) {
  const { infos, skipped } = await listGroupRepos(config, gh);
  const parts = [];
  const ids = createIdentities();
  for (const info of infos) {
    try {
      parts.push(await prepareRepo(config, gh, workDir, log, info.full_name, info, ids));
    } catch (err) {
      skipped.push({ repo: info.full_name, reason: err.message });
      log(`  skipped ${info.full_name}: ${err.message}`);
    }
  }
  if (!parts.length) throw new Error(`No repository of the group could be analyzed${skipped.length ? `: ${skipped.map((s) => s.reason).join('; ')}` : ''}.`);
  return Object.assign(createGroupContext({ config, gh, parts }), { skipped });
}

/**
 * Section ids of the page of a member: from `repoSections` when listed there, otherwise recommended. The badges are always last, also in the
 * lists made when they were not.
 * @param {object} config - Normalized config.
 * @param {{repo: string, detection: object}} part - Member.
 * @returns {string[]} Section ids.
 */
export function memberSections(config, part) {
  const listed = Object.entries(config.repoSections || {}).find(([repo]) => repo.toLowerCase() === part.repo.toLowerCase());
  return listed ? [...listed[1].filter((id) => id !== 'badges'), ...listed[1].filter((id) => id === 'badges')] : repoSectionsFor(part.detection).filter((s) => s.isRecommended).map((s) => s.id);
}

/**
 * Runs the profile sections, the group-wide sections, then those of each member. With a single member, the sections that the group
 * already shows are not repeated for it.
 * @param {object} config - Normalized config.
 * @param {object} ctx - Group context.
 * @param {(m: string) => void} log - Logger.
 * @returns {Promise<object[]>} Section entries for data.json.
 */
export async function runGroupSections(config, ctx, log) {
  const { sections: profile, person } = await runProfile(config, ctx, log);
  for (const { ctx: each } of [{ ctx }, ...ctx.parts]) each.owner = person; // the filter "mine" of every section
  const ids = (config.sections || defaultSections('group', null)).filter((id) => !person || !TEAM_SECTIONS.includes(id));
  log(`Sections: ${ids.join(', ')}`);
  const out = [...profile, ...await runSections(ids, ctx, null, log)];
  const alone = ctx.parts.length === 1;
  for (const part of ctx.parts) {
    const own = memberSections(config, part).filter((id) => !alone || sectionInfo(id).group === 'per-repo');
    log(`${part.repo}: ${own.join(', ') || 'no section of its own'}`);
    for (const s of await runSections(own, part.ctx, part.detection, log)) {
      out.push({ ...s, key: `${s.id}--${part.repo.replace('/', '--')}`, repo: part.repo, detection: s.id === 'overview' ? part.detection : undefined });
    }
  }
  return out;
}
