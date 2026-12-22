/**
 * @file Prepares one repository for analysis: checks its size, clones it read-only and detects its type.
 * Used for a repository dashboard and for each repository of a group (scripts/lib/group.js).
 */

import path from 'node:path';
import { cloneRepo } from './git.js';
import { createRepoContext } from './context.js';
import { detectProject } from '../../site/js/shared/detect.js';
import { manifestPaths } from '../../site/js/shared/frameworks.js';
import { isIgnoredPath } from '../../site/js/shared/languages.js';
import { projectType } from '../../site/js/shared/project-types.js';

/**
 * Prepares a repository: checks it, clones it and detects its type.
 * @param {object} config - Normalized config.
 * @param {object} gh - GitHub client.
 * @param {string} workDir - Working folder for the clones.
 * @param {(m: string) => void} log - Logger.
 * @param {string} [repo] - "owner/name"; defaults to the config target.
 * @param {object} [repoInfo] - GET /repos/{repo} response, when already known (fetched otherwise).
 * @param {object} [ids] - Registry of people shared by the repositories of a group (identities.js); a new one otherwise.
 * @returns {Promise<{repo: string, ctx: object, detection: object}>} Context and detection (type forced by
 *   `projectType` for a repository target).
 */
export async function prepareRepo(config, gh, workDir, log, repo = config.target.repo, repoInfo = null, ids = undefined) {
  const info = repoInfo || await gh.rest(`/repos/${repo}`);
  const sizeMb = Math.round(info.size / 1024);
  if (sizeMb > config.limits.repoSizeMb) {
    throw new Error(`${repo} is ${sizeMb} MB, over the ${config.limits.repoSizeMb} MB limit (raise "limits.repoSizeMb" to allow it).`);
  }
  const dir = path.join(workDir, 'repos', repo.replace('/', '__'));
  log(`Cloning ${repo} (${sizeMb} MB)…`);
  cloneRepo(repo, dir);
  const ctx = createRepoContext({ config, dir, gh, repoInfo: info, repo, ids });
  const paths = ctx.files();
  const manifests = Object.fromEntries(manifestPaths(paths, isIgnoredPath).map((p) => [p, ctx.readText(p) || '']));
  const detected = detectProject({ paths, manifests, repo });
  log(`Detected ${repo}: ${detected.label} (${detected.confidence} confidence)`);
  const forced = config.target.kind === 'repo' && config.projectType && config.projectType !== detected.type;
  const detection = forced ? { ...detected, detectedType: detected.type, type: config.projectType, label: projectType(config.projectType).label } : detected;
  return { repo, ctx, detection };
}
