/**
 * @file Accounts of a person on other sites, on the second screen: reading, changes, memory and scenes.
 */

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { changesOf } from '../site/js/wall/accounts/changes.js';
import { gameLines } from '../site/js/wall/accounts/chess.js';
import { paceOf, remember } from '../site/js/wall/accounts/follow.js';
import { READERS } from '../site/js/wall/accounts/index.js';
import { waitOf } from '../site/js/wall/accounts/read.js';
import { ACCOUNT_SCENES } from '../site/js/wall/accounts/scene.js';
import { clockHtml } from '../site/js/wall/clock.js';
import { wallFacts } from '../site/js/wall/facts.js';

const MINUTE = 60000;
/** Answers by end of URL; every URL asked is kept in `asked`. */
const site = (answers, asked = []) => async (url) => {
  asked.push(url);
  const key = Object.keys(answers).find((end) => url.endsWith(end));
  assert.ok(key !== undefined, `unexpected request: ${url}`);
  return answers[key];
};
const facts = (more = {}) => ({ name: 'ann', counts: {}, lines: [], ...more });
const game = (me, other) => ({ url: 'https://www.chess.com/game/live/1', end_time: 1700000000, time_class: 'blitz', white: { username: 'Ann', rating: 1500, result: me }, black: { username: 'bob', rating: 1490, result: other } });

test('Chess.com: the games are read again only after a new one', async () => {
  const stats = { chess_blitz: { last: { rating: 1500, date: 2 }, best: { rating: 1600 }, record: { win: 3, loss: 2, draw: 1 } } };
  const asked = [];
  const get = site({ '/ann': { username: 'ann', avatar: 'javascript:x', followers: 4 }, '/stats': stats, '': { games: [game('win', 'resigned')] } }, asked);
  const first = await READERS.chess.read('Ann', get);
  assert.deepEqual([first.games, first.counts, first.ratings, first.picture], [{ win: 3, draw: 1, loss: 2 }, { followers: 4 }, [{ id: 'blitz', value: 1500, best: 1600 }], undefined]);
  assert.equal(first.lines[0].title, 'bob (1490)');
  assert.equal(asked.length, 3);
  assert.equal((await READERS.chess.read('Ann', get, first)).lines, first.lines);
  assert.equal(asked.length, 5);
  assert.deepEqual(gameLines([game('win', 'resigned'), game('agreed', 'agreed'), game('resigned', 'win')], 'ann').map((l) => l.icon), ['♟️', '🤝', '🏆']);
});

test('GitHub: the followers are listed only when their number changed and is small', async () => {
  const asked = [];
  const read = (followers, before) => READERS.github.read('ann', site({ '/ann': { login: 'ann', followers }, 'per_page=100': [{ login: 'bob' }] }, asked), before);
  const first = await read(1);
  assert.deepEqual(first.fans, ['bob']);
  await read(1, first);
  assert.equal((await read(5000, first)).fans, null);
  assert.equal(asked.length, 4);
});

test('GitLab, Stack Overflow, Lichess and Discord give the same facts', async () => {
  const lab = await READERS.gitlab.read('ann', site({ 'username=ann': [{ id: 7, name: 'Ann', web_url: 'https://gitlab.com/ann' }], 'per_page=4': [{ id: 9, action_name: 'pushed to', created_at: '2026-12-12T10:00:00Z', push_data: { commit_title: 'Fix' } }] }));
  assert.deepEqual([lab.lines[0].id, lab.lines[0].title], [9, 'Fix']);
  await assert.rejects(READERS.gitlab.read('ann', site({ 'username=ann': [] })), { missing: true });
  const stack = await READERS.stackoverflow.read('22', site({ stackoverflow: { items: [{ display_name: 'J&#252;rgen', reputation: 10, reputation_change_day: 2, badge_counts: { gold: 1, bronze: 2 } }], backoff: 30 } }));
  assert.deepEqual([stack.name, stack.counts, stack.wait], ['Jürgen', { reputation: 10, today: 2, badges: 3 }, 30]);
  const chess = await READERS.lichess.read('ann', site({ '/ann': { username: 'ann', count: { win: 1, draw: 0, loss: 2 }, perfs: { blitz: { games: 3, rating: 1500, prog: 12 }, rapid: { games: 0, rating: 1500 } } } }));
  assert.deepEqual(chess.ratings, [{ id: 'blitz', value: 1500, trend: 12 }]);
  const server = await READERS.discord.read('abc', site({ 'with_counts=true': { guild: { id: '1', name: 'Guild', icon: 'a' }, approximate_member_count: 12, approximate_presence_count: 3 } }));
  assert.deepEqual([server.name, server.counts], ['Guild', { members: 12, online: 3 }]);
});

test('only good news and games are announced, and nothing on the first reading', () => {
  assert.deepEqual(changesOf(undefined, facts({ counts: { followers: 9 } })), []);
  const news = changesOf(facts({ counts: { followers: 1, reputation: 10, badges: 1 }, fans: ['bob'] }), facts({ counts: { followers: 2, reputation: 25, badges: 2 }, fans: ['cat', 'bob'] }));
  assert.deepEqual(news.map((n) => [n.label, n.title]), [['1 new follower', 'cat'], ['Reputation gained', '+15'], ['1 new badge', 'ann']]);
  assert.deepEqual(changesOf(facts({ counts: { followers: 5, members: 3 } }), facts({ counts: { followers: 4, members: 2 } })), []);
  assert.equal(changesOf(facts({ counts: { members: 10 } }), facts({ counts: { members: 12 } })).length, 1);
  assert.equal(changesOf(facts({ counts: { members: 50000 } }), facts({ counts: { members: 50010 } })).length, 0);
  assert.equal(changesOf(facts({ counts: {} }), facts({ counts: { followers: 4 } })).length, 0, 'a count that was not known');
});

test('a game won, lost, or several at once', () => {
  const at = (win, loss, value) => facts({ games: { win, draw: 0, loss }, ratings: [{ id: 'blitz', value }] });
  assert.deepEqual(changesOf(at(1, 1, 1500), at(2, 1, 1508)).map((n) => [n.label, n.title]), [['Game won', 'Blitz 1,508 (+8)']]);
  assert.equal(changesOf(at(1, 1, 1500), at(1, 2, 1492))[0].label, 'Game lost');
  assert.equal(changesOf(at(1, 1, 1500), at(3, 2, 1500))[0].label, '3 new games');
  assert.deepEqual(changesOf(at(1, 1, 1500), at(1, 1, 1500)), []);
});

test('the last visit stays the reference until the next one', () => {
  const [pace, visit] = [5 * MINUTE, 100 * MINUTE];
  const first = remember(undefined, 'a', pace, visit);
  const second = remember(first, 'b', pace, visit + pace);
  assert.deepEqual([first.base, second.base, second.now], ['a', 'a', 'b']);
  assert.equal(remember(second, 'c', pace, visit + 60 * MINUTE).base, 'b');
});

test('the accounts of a site share its pace, and a site that refuses is left alone', () => {
  const list = [{ platform: 'chess' }, { platform: 'chess' }, { platform: 'stackoverflow' }];
  assert.deepEqual(list.map((a) => paceOf(a, list) / MINUTE), [10, 10, 15]);
  const until = (headers) => waitOf({ get: (name) => headers[name] ?? null }, 0) / MINUTE;
  assert.deepEqual([until({ 'retry-after': '5' }), until({ 'retry-after': '120' }), until({}), until({ 'x-ratelimit-remaining': '0', 'x-ratelimit-reset': '1800' })], [1, 2, 10, 30]);
});

test('the scenes show four accounts each, escaped, with what moved', () => {
  const accounts = Array.from({ length: 5 }, (_, i) => `https://lichess.org/@/ann${i}`);
  const all = wallFacts({ target: { kind: 'user', login: 'ann' }, settings: { accounts }, sections: [] });
  assert.equal(ACCOUNT_SCENES.accounts(all), '');
  for (const url of accounts.slice(1)) all.accounts.state[url] = { base: facts({ counts: { followers: 3 } }), now: facts({ name: '<b>', counts: { followers: 5 } }) };
  all.accounts.missing.add(accounts[0]);
  const html = ACCOUNT_SCENES.accounts(all);
  assert.match(html, /data-n="4"/);
  assert.match(html, /This account was not found/);
  assert.match(html, /class="up" dir="ltr">\+2</);
  assert.doesNotMatch(html, /<b>/);
  assert.match(ACCOUNT_SCENES.accounts2(all), /data-n="1"/);
  assert.equal(ACCOUNT_SCENES.accounts3(all), '');
  assert.equal(ACCOUNT_SCENES.accounts(wallFacts({ target: { kind: 'repo', repo: 'o/a' }, settings: { accounts }, sections: [] })), '');
});

test('only the digits that change roll', () => {
  assert.doesNotMatch(clockHtml('23:02'), /rolls/);
  assert.equal(clockHtml('23:03', '23:02').match(/rolls/g).length, 1);
  assert.match(clockHtml('23:03', '23:02'), /<i>3<\/i><i aria-hidden="true">2<\/i>/);
  assert.equal(clockHtml('10:00', '9:59').match(/rolls/g).length, 4);
});
