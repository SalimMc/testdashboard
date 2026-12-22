/**
 * @file Tests of the build helpers in scripts/lib/: git log parsing, GitHub client, identities, time,
 * file histories, command-line options and config file reading.
 */

import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { parseArgs } from '../scripts/lib/args.js';
import { parseGitLog, LOG_FORMAT } from '../scripts/lib/gitlog.js';
import { createGitHub, nextLink } from '../scripts/lib/github.js';
import { fileHistories, historyOf } from '../scripts/lib/history.js';
import { createIdentities, isBot } from '../scripts/lib/identities.js';
import { readConfigFile } from '../scripts/lib/output.js';
import { periodSeries, zonedClock } from '../scripts/lib/time.js';
import { median } from '../site/js/shared/item-stats.js';

test('parseGitLog reads headers, numstat lines, binaries and merges', () => {
  const rec = (fields, lines) => `\x1e${fields.join('\x1f')}\n${lines.join('\n')}\n`;
  const text = rec(['aaa', '1700000000', 'Ann', 'ann@x.io', 'p1 p2', 'Merge branch x'], [])
    + rec(['bbb', '1690000000', 'Bob', 'bob@x.io', 'p0', 'feat: add'], ['10\t2\tsrc/a.kt', '-\t-\tlogo.png', '', '3\t0\tsrc/b.kt']);
  const [merge, commit] = parseGitLog(text);
  assert.equal(merge.merge, true);
  assert.equal(merge.files.length, 0);
  assert.deepEqual({ ...commit, files: commit.files.length }, { sha: 'bbb', time: 1690000000, name: 'Bob', email: 'bob@x.io', merge: false, subject: 'feat: add', add: 13, del: 2, files: 3 });
  assert.ok(LOG_FORMAT.includes('%H'));
});

test('nextLink finds the next page', () => {
  assert.equal(nextLink('<https://api.github.com/x?page=2>; rel="next", <https://api.github.com/x?page=5>; rel="last"'), 'https://api.github.com/x?page=2');
  assert.equal(nextLink('<https://api.github.com/x?page=1>; rel="prev"'), null);
  assert.equal(nextLink(null), null);
});

/**
 * Fake fetch answering from a list of responses, recording the requests.
 * @param {object[]} responses - { status, body, link } per call.
 * @returns {Function & {requests: object[]}} The fake.
 */
function fakeFetch(responses) {
  const fn = async (url, init) => {
    fn.requests.push({ url, init });
    const r = responses.shift();
    if (r instanceof Error) throw r;
    return { ok: r.status < 400, status: r.status, json: async () => r.body, headers: { get: (h) => (h === 'link' ? r.link || null : r.headers?.[h] ?? null) } };
  };
  fn.requests = [];
  return fn;
}

test('rest() follows pages up to maxItems and sends the token', async () => {
  const fetchImpl = fakeFetch([{ status: 200, body: [1, 2], link: '<https://api.github.com/p2>; rel="next"' }, { status: 200, body: [3, 4] }]);
  const gh = createGitHub({ token: 't0k', fetchImpl });
  assert.deepEqual(await gh.rest('/x', { all: true, maxItems: 3 }), [1, 2, 3]);
  assert.equal(fetchImpl.requests[0].init.headers.Authorization, 'Bearer t0k');
  assert.equal(gh.calls(), 2);
});

test('rest() retries server errors and network failures, then gives up with a clear message', async () => {
  const ok = createGitHub({ fetchImpl: fakeFetch([{ status: 502 }, new Error('reset'), { status: 200, body: { a: 1 } }]), retryDelayMs: 0 });
  assert.deepEqual(await ok.rest('/x'), { a: 1 });
  const limited = createGitHub({ fetchImpl: fakeFetch([{ status: 403, headers: { 'x-ratelimit-remaining': '0' } }]), retryDelayMs: 0 });
  await assert.rejects(limited.rest('/repos/o/r'), /403 on \/repos\/o\/r \(API rate limit reached\)/);
});

test('graphql() needs a token and surfaces GraphQL errors', async () => {
  await assert.rejects(createGitHub({ fetchImpl: fakeFetch([]) }).graphql('{ x }'), /needs a token/);
  const gh = createGitHub({ token: 't', fetchImpl: fakeFetch([{ status: 200, body: { errors: [{ message: 'boom' }] } }]) });
  await assert.rejects(gh.graphql('{ x }'), /GraphQL: boom/);
});

test('identities resolve emails, noreply addresses and names', () => {
  const ids = createIdentities();
  ids.learn([{ author: { login: 'ann', avatar_url: 'a.png' }, commit: { author: { name: 'Ann A', email: 'Ann@Work.io' } } }]);
  assert.equal(ids.resolve('Whatever', 'ann@work.io'), 'ann');
  assert.equal(ids.resolve('Ann A', 'home@x.io'), 'ann');
  assert.equal(ids.resolve('Bob', '123+bobby@users.noreply.github.com'), 'bobby');
  assert.equal(ids.resolve('Carl', 'carl@x.io'), 'Carl');
  assert.equal(ids.people.ann.avatar, 'a.png');
  assert.equal(ids.people.Carl.url, null);
  assert.ok(isBot('dependabot[bot]') && isBot('renovate') && !isBot('robert'));
});

test('time helpers', () => {
  const s = periodSeries([{ t: Date.UTC(2026, 0, 5) / 1000 }, { t: Date.UTC(2026, 0, 20) / 1000, v: 3 }]);
  assert.deepEqual(s, [{ start: '2026-01-05', v: 1 }, { start: '2026-01-12', v: 0 }, { start: '2026-01-19', v: 3 }]);
  assert.deepEqual(periodSeries([]), []);
  assert.deepEqual(zonedClock('Europe/Zurich')(Date.UTC(2026, 6, 5, 22, 30) / 1000), { weekday: 0, hour: 0, minute: 30, day: Date.UTC(2026, 6, 6) / 86400000 }); // Monday 00:30 summer time
  assert.equal(median([5, 1, 3]), 3);
  assert.equal(median([1, 2, 3, 4]), 2.5);
  assert.equal(median([]), null);
});

test('fileHistories finds creators, last authors and counts', () => {
  const commits = [
    { login: 'b', time: 30, merge: false, files: [{ path: 'a.kt' }] },
    { login: 'x', time: 25, merge: true, files: [{ path: 'a.kt' }] },
    { login: 'a', time: 10, merge: false, files: [{ path: 'a.kt' }, { path: 'b.kt' }] },
  ];
  const h = fileHistories(commits);
  assert.deepEqual(h.get('a.kt'), { creator: 'a', created: 10, lastAuthor: 'b', lastModified: 30, commits: 2, authors: ['a', 'b'] }); // ties keep the order of first appearance
  assert.deepEqual(historyOf(h, 'missing'), { creator: null, created: null, lastModified: null, commits: 0 });
});

test('parseArgs reads flags and environment fallbacks', () => {
  const o = parseArgs(['--out', 'pub', '--host-repo', 'me/dash', '--history', 'h/history.json'], { GITHUB_TOKEN: 'x', CONFIG_PATH: 'host/c.json', GITHUB_REF_NAME: 'dev' });
  assert.deepEqual(o, { config: 'host/c.json', out: 'pub', work: '.work', hostRepo: 'me/dash', hostBranch: 'dev', history: 'h/history.json', token: 'x' });
  assert.throws(() => parseArgs(['--nope', '1'], {}), /Unknown option/);
  assert.throws(() => parseArgs(['--out'], {}), /Missing value/);
});

test('readConfigFile distinguishes missing, blank, invalid and valid files', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cfg-'));
  const file = path.join(dir, 'dashboard.config.json');
  assert.deepEqual(readConfigFile(file), { state: 'missing' });
  fs.writeFileSync(file, '  \n');
  assert.deepEqual(readConfigFile(file), { state: 'missing' });
  fs.writeFileSync(file, '{ nope');
  assert.equal(readConfigFile(file).state, 'invalid');
  fs.writeFileSync(file, '{"target": "o/r"}');
  assert.deepEqual(readConfigFile(file), { state: 'ok', value: { target: 'o/r' } });
});
