/**
 * @file Tests of the list of repositories made again at each build (scripts/lib/top-repos.js), and of what the history keeps
 * when a repository leaves that list and comes back.
 */

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { nextHistory, parseHistory } from '../scripts/lib/snapshots.js';
import { followTop, slicesOf } from '../scripts/lib/top-repos.js';
import { normalizeConfig } from '../site/js/shared/config.js';

const NOW = Date.parse('2026-12-12T12:00:00Z');
const top = { login: 'me', count: 2, days: 90 };
const { config } = normalizeConfig({ target: { kind: 'group', repos: ['me/old'], top }, settings: { account: 'me' } });

/**
 * GitHub client where a person has commits.
 * @param {Record<string, number>} counts - Repository -> commits of the period.
 * @param {string} [type] - Type of the account.
 * @returns {{rest: Function, searches: string[]}} Client, and the searches it received.
 */
function githubWith(counts, type = 'User') {
  const searches = [];
  const rest = async (path) => {
    if (path === '/users/me') return { login: 'me', type };
    if (path.startsWith('/users/me/repos')) return ['me/recent', 'me/old'].map((full_name) => ({ full_name, size: 1, fork: false, archived: false }));
    const q = new URL(`https://x${path}`).searchParams.get('q');
    searches.push(q);
    const repo = /repo:(\S+)/.exec(q)?.[1];
    if (repo) return { total_count: counts[repo], items: [] };
    const items = Object.keys(counts).map((full_name) => ({ sha: full_name, author: { login: full_name.startsWith('stranger/') ? 'other' : 'Me' }, repository: { full_name, fork: full_name.startsWith('copy/'), private: false } }));
    return { total_count: items.length, items };
  };
  return { rest, searches };
}

test('the build follows the repositories with the most commits of now, whoever hosts them', async () => {
  const gh = githubWith({ 'me/old': 3, 'team/app': 40, 'team/lib': 12, 'copy/x': 99 });
  const { target } = await followTop(config, gh, { now: NOW });
  assert.deepEqual(target, { kind: 'group', repos: ['team/app', 'team/lib'], top });
  assert.ok(gh.searches.length <= 30, 'GitHub allows 30 searches a minute');
  assert.ok(gh.searches.includes('author:me repo:team/app author-date:>=2026-09-13'));
  assert.deepEqual(config.target.repos, ['me/old']); // the config itself does not change
});

test('commits of strangers, which GitHub gives for a login it cannot search, are left out', async () => {
  const { target } = await followTop(config, githubWith({ 'stranger/app': 40 }), { now: NOW });
  assert.deepEqual(target.repos, ['me/recent', 'me/old']);
});

test('an organization follows its last pushed repositories, and the other targets stay as they are', async () => {
  const gh = githubWith({}, 'Organization');
  assert.deepEqual((await followTop(config, gh, { now: NOW })).target.repos, ['me/recent', 'me/old']);
  assert.equal(gh.searches.length, 0);
  const listed = normalizeConfig({ target: { kind: 'group', repos: ['o/a'] } }).config;
  assert.equal(await followTop(listed, null), listed);
});

test('when GitHub does not answer, the repositories of the previous build stay', async () => {
  const gh = { rest: async () => { throw new Error('GitHub API 403'); } };
  assert.deepEqual((await followTop(config, gh, { last: ['team/app'] })).target.repos, ['team/app']);
  assert.deepEqual((await followTop(config, gh)).target.repos, ['me/old']);
});

test('slicesOf covers the whole period without overlap', () => {
  const slices = slicesOf(90, NOW);
  assert.equal(slices.length, 10);
  assert.equal(slices[0], 'author-date:2026-12-03T12:00:00Z..2026-12-12T11:59:59Z');
  assert.match(slices[1], /\.\.2026-12-03T11:59:59Z$/);
  assert.match(slicesOf(0, NOW).at(-1), /^author-date:<=/);
});

test('the snapshots of a repository stay while it is out of the list, and go on when it comes back', () => {
  const trends = (day, ...repos) => [{ id: 'trends', data: { snapshots: [{ day }] } }, ...repos.map((repo) => ({ id: 'trends', repo, data: { snapshots: [{ day, forks: 1 }] } }))];
  const read = (history, repos, next) => parseHistory(JSON.stringify({ version: 1, target: { kind: 'group', repos, top }, ...history }), next);
  const picked = { version: 1, target: { kind: 'group', repos: ['o/a'] }, snapshots: [{ day: '2026-01-01' }], repos: { 'o/a': [{ day: '2026-01-01', forks: 1 }] } };
  const first = parseHistory(JSON.stringify(picked), config.target);
  assert.deepEqual(first.snapshots, picked.snapshots); // from a list that was picked to the automatic one
  const out = read(nextHistory(first, trends('2026-01-02', 'o/b')), ['o/b'], config.target);
  assert.deepEqual(out.repos['o/a'], picked.repos['o/a']);
  assert.deepEqual(out.followed, ['o/b']);
  assert.deepEqual(read(nextHistory(out, trends('2026-01-03', 'o/b')), ['o/b'], config.target).repos['o/a'], picked.repos['o/a']);
});

test('a wrong automatic list is refused', () => {
  for (const bad of [{ ...top, count: 0 }, { ...top, days: -1 }, { ...top, login: '-x' }, {}]) {
    assert.equal(normalizeConfig({ target: { kind: 'group', repos: ['o/a'], top: bad } }).ok, false, JSON.stringify(bad));
  }
});
