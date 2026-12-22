/**
 * @file Builds the data of a configured dashboard: prepares the target (clone, profile or group), detects the
 * project type, picks the sections and runs their analyzers.
 */

import { createGitHub } from './github.js';
import { readBuddies } from './buddies.js';
import { readChannels } from './channels.js';
import { createUserContext } from './context.js';
import { knownFacts } from './known.js';
import { prepareGroup, runGroupSections } from './group.js';
import { readMusic } from './music.js';
import { prepareRepo } from './repo-target.js';
import { comparableRecords, membersOf, parseHistory } from './snapshots.js';
import { followTop } from './top-repos.js';
import { runSections } from '../analyzers/index.js';
import { defaultSections } from '../../site/js/shared/sections.js';
import { accountOf } from '../../site/js/shared/targets.js';

/**
 * Prepares the context of any target.
 * @param {object} config - Normalized config.
 * @param {object} gh - GitHub client.
 * @param {string} workDir - Working folder for clones.
 * @param {(m: string) => void} log - Logger.
 * @returns {Promise<{ctx: object, detection: object | null}>} Context, and the detection of a repository target.
 */
async function prepare(config, gh, workDir, log) {
  const { target } = config;
  if (target.kind === 'repo') return prepareRepo(config, gh, workDir, log);
  if (target.kind === 'group') return { ctx: await prepareGroup(config, gh, workDir, log), detection: null };
  return { ctx: createUserContext({ config, gh, user: await gh.rest(`/users/${target.login}`) }), detection: null };
}

/**
 * Reads what does not depend on the repositories: the music, and what the second screen of a person follows apart from their own work.
 * @param {object} config - Normalized config.
 * @param {object} gh - GitHub client.
 * @param {{saved?: object[], log: (m: string) => void}} options - Channels the previous build found, and logger.
 * @returns {Promise<{music: object[], buddies?: object, channels?: object[]}>} See music.js, buddies.js and channels.js; only the music when the dashboard is not about a person.
 */
async function readFollowed({ target, settings }, gh, { saved, log }) {
  const music = await readMusic(settings.music, { saved, log });
  if (!accountOf(target, settings)) return { music };
  return {
    music,
    ...(settings.buddies.length ? { buddies: await readBuddies(settings.buddies, gh) } : {}),
    ...(settings.channels.length ? { channels: await readChannels(settings.channels, { saved, log }) } : {}),
  };
}

/**
 * Builds the full data.json content of a configured dashboard.
 * @param {object} saved - Normalized config (shared/config.js).
 * @param {{token: string | null, workDir: string, host: object, engine: string, history?: object,
 *   log?: (m: string) => void}} options - Build options; `history`: what earlier builds saved (parseHistory() in scripts/lib/snapshots.js).
 * @returns {Promise<object>} The dashboard data (see docs/data-format.md).
 */
export async function buildDashboard(saved, { token, workDir, host, engine, history = parseHistory(null), log = () => {} }) {
  const gh = createGitHub({ token });
  const config = await followTop(saved, gh, { last: history.followed, log });
  const base = { configured: true, engine, host, generatedAt: new Date().toISOString(), config: saved, target: config.target, settings: config.settings };
  const followed = await readFollowed(config, gh, { saved: history.channels, log });
  let ctx;
  let detection;
  try {
    ({ ctx, detection } = await prepare(config, gh, workDir, log));
  } catch (err) {
    return { ...base, fatal: err.message, sections: [], ...followed }; // the second screen and the music still work
  }
  ctx.history = history.snapshots;
  ctx.saved = history.achievements;
  ctx.records = comparableRecords(history, membersOf(ctx));
  for (const part of ctx.parts || []) Object.assign(part.ctx, { history: history.repos[part.repo], records: history.records?.[part.repo] });
  let sections;
  if (config.target.kind === 'group') sections = await runGroupSections(config, ctx, log);
  else {
    const ids = config.sections || defaultSections(config.target.kind, detection);
    log(`Sections: ${ids.join(', ')}`);
    sections = await runSections(ids, ctx, detection, log);
  }
  const known = await knownFacts(ctx, detection);
  log(`${gh.calls()} API calls`);
  return { ...base, detection, owner: ctx.owner, people: ctx.people || {}, sections, known, ...followed };
}
