/**
 * @file A person without any repository: the setup page still gives a config, and the build still gives the second screen what it
 * follows apart from GitHub work.
 */

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { buildDashboard } from '../scripts/lib/dashboard.js';
import { readTarget } from '../site/js/setup/read-target.js';
import { chosenConfig, createState } from '../site/js/setup/state.js';
import { normalizeConfig } from '../site/js/shared/config.js';
import { wallFacts } from '../site/js/wall/facts.js';

/**
 * Answers the requests of a test instead of the network.
 * @param {object} t - Test context.
 * @param {Record<string, object>} answers - Answer per end of URL path; anything else is not found.
 * @returns {void}
 */
function answerWith(t, answers) {
  t.mock.method(globalThis, 'fetch', async (url) => {
    const { pathname } = new URL(url);
    const body = Object.entries(answers).find(([end]) => pathname.endsWith(end))?.[1];
    return new Response(JSON.stringify(body ?? {}), { status: body ? 200 : 404 });
  });
}

test('the setup page shows the profile when there is nothing to tick, and keeps the accounts', async (t) => {
  const strangers = { total_count: 500, items: [{ sha: 'a', author: { login: 'stranger' }, repository: { full_name: 'stranger/app' } }] };
  answerWith(t, { '/users/ann': { login: 'ann', type: 'User' }, '/users/ann/repos': [], '/search/commits': strangers });
  const state = createState({}, 'UTC');
  await readTarget(state, { kind: 'user', login: 'ann' });
  assert.equal(state.scope, 'profile');
  state.settings.accounts = ['https://lichess.org/@/ann'];
  const config = chosenConfig(state);
  assert.deepEqual(config.target, { kind: 'user', login: 'ann' });
  assert.deepEqual(config.settings.accounts, state.settings.accounts);
});

test('the same when GitHub refuses to search the commits of an account without any', async (t) => {
  answerWith(t, { '/users/eve': { login: 'eve', type: 'User' }, '/users/eve/repos': [] });
  const state = createState({}, 'UTC');
  await readTarget(state, { kind: 'user', login: 'eve' });
  assert.equal(state.scope, 'profile');
});

test('a dashboard whose repositories cannot be analyzed still has a second screen', async (t) => {
  answerWith(t, {});
  const url = 'https://www.youtube.com/@Fireship';
  const settings = { account: 'ann', accounts: ['https://lichess.org/@/ann'], channels: [url], buddies: ['o/a'] };
  const { config } = normalizeConfig({ version: 1, target: { kind: 'group', repos: ['ann/empty'] }, settings });
  const channels = [{ url, id: 'UCsBjURrPoezykLs9EqgamOA', name: 'Fireship', videos: [{ id: 'video-00001', title: 'New', channel: 'Fireship', time: '2026-12-12T10:00:00Z' }] }];
  const data = await buildDashboard(config, { token: null, workDir: '.', host: {}, engine: '0', history: { snapshots: [], repos: {}, achievements: null, channels } });
  assert.match(data.fatal, /could be analyzed/);
  const facts = wallFacts(data, '2026-12-13');
  assert.equal(facts.accounts.list[0].platform, 'lichess');
  assert.equal(facts.videos.list.length, 1);
  assert.deepEqual(facts.buddies.places, ['o/a']);
});
