/**
 * @file Fills the setup state (state.js) from GitHub: what the links are, the repositories of an account, and the
 * ones a person works on the most. Each function changes the state in place; probe.js makes the requests.
 */

import { later, t } from '../core/i18n.js';
import { projectType } from '../shared/project-types.js';
import { savedFor } from './current.js';
import { probeCommits, probeOrgRepos, probeRepo, probeRepos, probeUser } from './probe.js';
import { rankRepos, topRepos } from '../shared/repo-ranking.js';
import { initialPicks } from './ranking.js';
import { initialScope, maxRepos } from './state.js';

/** Shown when the commit search does not answer. */
const SEARCH_BUSY = later('GitHub’s commit search did not answer, so the repositories are in order of last push. Wait a minute, then choose the period again.');

/**
 * Orders the repositories of an account, by the commits of the person over the chosen period.
 * @param {object} state - Page state.
 * @returns {Promise<void>} Resolves when `state.repos` is ready.
 */
async function rankByActivity(state) {
  const { login, type } = state.account;
  const found = type === 'User' ? await probeCommits(login, state.top.days) : { commits: [], scale: 1 };
  if (!found) state.notice = t(SEARCH_BUSY);
  state.repos = rankRepos(state.own, found?.commits || [], found?.scale);
  state.estimated = Boolean(found && found.scale > 1);
}

/**
 * Ticks the most active repositories, after a change of their number or of the period.
 * @param {object} state - Page state.
 * @param {boolean} newPeriod - Whether commits must be counted again.
 * @returns {Promise<void>} Resolves when the state is ready.
 */
export async function takeTop(state, newPeriod) {
  if (newPeriod) await rankByActivity(state);
  state.ticked = new Set(topRepos(state.repos, state.top.count));
}

/**
 * Changes what is shown of an account and prepares its repositories.
 * @param {object} state - Page state.
 * @param {'pick'|'top'|'group'|'profile'} scope - Choice.
 * @returns {Promise<void>} Resolves when the state is ready.
 */
export async function setScope(state, scope) {
  const { login } = state.account;
  if (scope !== 'profile') state.own ??= await probeOrgRepos(login);
  const mine = state.saved?.settings.account?.toLowerCase() === login.toLowerCase() && state.saved.target;
  const shown = state.scope === 'top' ? [...state.ticked] : mine?.repos || []; // leaving the automatic list starts from it
  const first = !state.scope;
  Object.assign(state, { scope, sections: null, estimated: false });
  if (scope === 'top') {
    if (first && mine?.top) state.top = { count: Math.min(mine.top.count, maxRepos(state)), days: mine.top.days };
    await takeTop(state, true);
  } else if (scope === 'pick') {
    await rankByActivity(state);
    state.ticked = new Set(initialPicks(state.repos, shown, maxRepos(state)));
    state.top.count = state.ticked.size || state.top.count;
  } else if (scope === 'group') {
    const saved = savedFor(state.saved, { kind: 'group', org: login });
    const out = new Set((saved?.target.exclude || []).map((r) => r.toLowerCase()));
    state.repos = state.own;
    state.ticked = new Set(state.own.map((r) => r.repo).filter((r) => !out.has(r.toLowerCase())));
  }
}

/**
 * Reads the links into the state.
 * @param {object} state - Page state, just reset.
 * @param {object} target - Parsed links.
 * @returns {Promise<void>} Resolves when the config page can be drawn.
 */
export async function readTarget(state, target) {
  if (target.kind === 'user') {
    state.account = await probeUser(target.login);
    await setScope(state, initialScope(state.saved, state.account));
    if (!state.repos.length) await setScope(state, 'profile'); // nothing to tick: the profile can still be saved
  } else if (target.kind === 'repo') {
    const { detection } = await probeRepo(target.repo);
    const type = savedFor(state.saved, target)?.projectType || detection.type;
    Object.assign(state, { scope: 'repo', detection: { ...detection, type, label: projectType(type).label, detectedType: detection.type } });
  } else {
    const found = await probeRepos(target.repos);
    Object.assign(state, {
      scope: 'list', repos: found.map((r) => r.row), ticked: new Set(found.map((r) => r.row.repo)),
      detections: new Map(found.map((r) => [r.row.repo, { detection: r.detection }])),
    });
  }
  state.target = target;
}
