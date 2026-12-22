/**
 * @file Buddies: what the build reads of them, and their news on the second screen (the setting is in link-lists.test.js).
 */

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readBuddies } from '../scripts/lib/buddies.js';
import { addNews, buddies, buddyEvents, buddyReads, buddyRows } from '../site/js/wall/buddies.js';
import { wallFacts } from '../site/js/wall/facts.js';

const NOW = Date.parse('2026-12-12T12:00:00Z');
const target = { kind: 'user', login: 'ann' };
const item = (number, login, more = {}) => ({ number, title: `item ${number}`, user: { login }, state: 'open', repository_url: 'https://api.github.com/repos/o/a', created_at: '2026-12-11T10:00:00Z', updated_at: '2026-12-12T10:00:00Z', ...more });
const commit = (sha, login, time = '2026-12-12T09:00:00Z') => ({ sha, commit: { message: `${sha}\n\nbody`, author: { name: 'bob' }, committer: { date: time } }, author: login && { login, avatar_url: 'a.png' }, repository: { full_name: 'o/a' }, parents: [] });

/** Buddies that are only people. */
const only = (...people) => ({ people, places: [] });

test('the searches take turns, two a minute, and nobody is forgotten', () => {
  const logins = ['a', 'b', 'c', 'd', 'e'];
  const reads = Array.from({ length: 10 }, (_, minute) => buddyReads(minute, only(...logins), NOW));
  assert.ok(reads.every((r) => r.length === 2));
  assert.match(decodeURIComponent(reads[0][0].path), /author:a author:b author:c author:d author:e updated:>=2026-12-05/);
  const names = reads.flat().filter((r) => r.kind === 'buddyCommits').map((r) => /author:(\w)/.exec(decodeURIComponent(r.path))[1]);
  assert.deepEqual(names.slice(0, 5), logins);
  assert.equal(buddyReads(1, only('a'), NOW).length, 1);
  assert.deepEqual(buddyReads(0, only(), NOW), []);
  assert.deepEqual(buddyReads(0, null, NOW), []);
});

test('only the recent work of the buddies is kept', () => {
  const commits = [commit('s1', 'BOB'), commit('s2', 'stranger'), commit('s3', null), commit('s4', 'bob', '2026-11-01T09:00:00Z')];
  assert.deepEqual(buddyEvents('buddyCommits', commits, only('bob'), NOW).map((e) => e.id), ['s1']);
  const items = [item(1, 'bob'), item(2, 'bob', { created_at: '2026-01-01T10:00:00Z' }), item(3, 'eve'), item(4, 'bob', { state: 'closed', closed_at: '2026-12-12T10:00:00Z', pull_request: { merged_at: '2026-12-12T10:00:00Z' } })];
  assert.deepEqual(buddyEvents('buddyItems', items, only('bob'), NOW).map((e) => [e.n, e.kind, e.time]), [[1, 'opened', '2026-12-11T10:00:00Z'], [4, 'merged', '2026-12-12T10:00:00Z']]);
});

test('a busy buddy does not hide the others', () => {
  const news = [...[1, 2, 3, 4, 5].map((n) => ({ login: 'bob', repo: 'o/a', n, kind: 'opened' })), { login: 'cat', repo: 'o/a', n: 6, kind: 'opened' }];
  assert.deepEqual(buddyRows(news).map((r) => r.n), [1, 2, 3, 6, 4, 5]);
});

test('the scene groups commits, escapes titles and is only for a person', () => {
  const news = [...buddyEvents('buddyCommits', [commit('<b>', 'bob'), commit('s2', 'bob')], only('bob'), NOW), ...buddyEvents('buddyItems', [item(1, 'bob')], only('bob'), NOW)];
  assert.deepEqual(buddyRows(news).map((r) => [r.kind, r.times]), [['commit', 2], ['opened', 1]]);
  const steps = ['merged', 'opened'].map((kind) => ({ login: 'bob', repo: 'o/a', n: 1, kind }));
  assert.deepEqual(buddyRows(steps).map((r) => [r.kind, r.times]), [['merged', 1]]);
  const html = buddies({ buddies: { news } }, { people: {}, target });
  assert.match(html, /2 commits/);
  assert.match(html, /&lt;b&gt;/);
  assert.doesNotMatch(html, /undefined|NaN/);
  assert.equal(buddies({ buddies: { news: [] } }, { people: {}, target }), '');
  const settings = { buddies: ['bob'] };
  assert.deepEqual(wallFacts({ target, settings, sections: [] }, '2026-12-12').buddies, { people: ['bob'], places: [], news: [] });
  assert.equal(wallFacts({ target: { kind: 'repo', repo: 'o/a' }, settings, sections: [] }, '2026-12-12').buddies, null);
});

test('repositories and organizations take turns, whoever works there but the bots', () => {
  const followed = { people: ['bob'], places: ['O/a', 'org'] };
  const queries = (minute) => buddyReads(minute, followed, NOW).map((r) => new URLSearchParams(r.path.split('?')[1]).get('q').split(' ')[0]);
  assert.deepEqual(queries(0), ['author:bob', 'author:bob', 'repo:O/a', 'repo:O/a']);
  assert.deepEqual(queries(1), ['author:bob', 'org:org', 'org:org']);
  const elsewhere = { repository: { full_name: 'o/abc' } };
  const commits = [commit('s1', 'eve'), commit('s2', null), commit('s3', 'x[bot]'), { ...commit('s4', 'eve'), ...elsewhere }, { ...commit('s5', 'bob'), ...elsewhere }, { ...commit('s6', 'eve'), repository: { full_name: 'Org/z' } }];
  assert.deepEqual(buddyEvents('buddyCommits', commits, followed, NOW).map((e) => [e.id, e.place]), [['s1', 'O/a'], ['s2', 'O/a'], ['s5', undefined], ['s6', 'org']]);
  const html = buddies({ buddies: { news: buddyEvents('buddyCommits', commits.slice(0, 2), followed, NOW) } }, { people: {}, target });
  assert.match(html, /o\.png.*<bdi>a<\/bdi>.*2 commits.*<bdi>eve<\/bdi>/s);
});

test('the news keep the last events of each buddy', () => {
  const many = Array.from({ length: 70 }, (_, i) => ({ id: `c${i}`, kind: 'commit', place: 'o/a', repo: 'o/a', time: new Date(NOW - i).toISOString() }));
  const calm = { id: 'x', kind: 'commit', login: 'bob', repo: 'o/b', time: new Date(NOW - 1000).toISOString() };
  const met = new Set();
  const { news, changed } = addNews([], [...many, calm], met);
  assert.deepEqual([news.length, news.at(-1).id, changed], [61, 'x', true]);
  assert.equal(addNews(news, many, met).changed, false);
  assert.match(buddies({ buddies: { news } }, { people: {}, target }), /≥ 60 commits/);
});

test('the build finds the organizations and the recent releases', async () => {
  const answers = {
    '/users/Org': { type: 'Organization' }, '/users/bob': { type: 'User' },
    '/repos/o/a/releases/latest': { tag_name: 'v2', name: '', published_at: '2026-12-10T10:00:00Z' }, '/repos/o/old/releases/latest': { tag_name: 'v1', published_at: '2025-12-10T10:00:00Z' },
  };
  const gh = { rest: async (path) => answers[path] || Promise.reject(new Error('404')) };
  const names = ['bob', 'Org', 'ghost', 'o/a', 'o/old', 'o/none'];
  const found = await readBuddies(names, gh, NOW);
  assert.deepEqual(found, { organizations: ['Org'], releases: [{ repo: 'o/a', tag: 'v2', title: 'v2', time: '2026-12-10T10:00:00Z' }] });
  const facts = wallFacts({ target, settings: { buddies: names }, buddies: found, sections: [] }, '2026-12-12');
  assert.deepEqual([facts.buddies.people, facts.buddies.places], [['bob', 'ghost'], ['Org', 'o/a', 'o/old', 'o/none']]);
  const html = buddies(facts, { people: {}, target });
  assert.match(html, /New release.*href="https:\/\/github\.com\/o\/a\/releases\/tag\/v2"/s);
  assert.doesNotMatch(html, /undefined/);
});
