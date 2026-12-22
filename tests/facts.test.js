/**
 * @file Tests of the GitHub facts shared by the build and the setup page: what the build writes in data.json, and
 * the memory that spares the visitor's anonymous requests.
 */

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { knownFacts } from '../scripts/lib/known.js';
import { FRESH, openMemory, recall } from '../site/js/setup/memory.js';
import { limitMessage } from '../site/js/setup/probe.js';

const repo = (name) => ({ full_name: name, description: null, language: 'Go', pushed_at: '2026-01-01T00:00:00Z', size: 5, fork: false, archived: false });
const gh = { rest: async (p) => (p.includes('/repos') ? [repo('O/a'), { ...repo('O/fork'), fork: true }] : { login: 'O', type: 'Organization', bio: 'x' }) };
const member = (name, detection = { type: 'library' }) => ({ repo: name, detection, ctx: { repoInfo: repo(name) } });

/**
 * Storage in memory, like localStorage.
 * @returns {{getItem: (k: string) => string | null, setItem: (k: string, v: string) => void}} Storage.
 */
function fakeStorage() {
  const items = new Map();
  return { getItem: (k) => items.get(k) ?? null, setItem: (k, v) => items.set(k, v) };
}
const never = () => assert.fail('GitHub should not be asked');

test('the build writes the repositories it read and the account they belong to', async () => {
  const known = await knownFacts({ kind: 'group', gh, parts: [member('O/a'), member('O/b')] }, null);
  assert.deepEqual(Object.keys(known).sort(), ['account:o', 'detection:o/a', 'detection:o/b', 'repo:o/a', 'repo:o/b', 'repos:o']);
  assert.deepEqual(known['account:o'], { login: 'O', type: 'Organization' });
  assert.deepEqual(known['repos:o'].map((r) => r.repo), ['O/a']); // no fork
});

test('several owners, a silent GitHub and a forced type are handled', async () => {
  const two = await knownFacts({ kind: 'group', gh, parts: [member('o/a'), member('x/b')] }, null);
  assert.equal(two['account:o'], undefined);
  const silent = { rest: async () => { throw new Error('GitHub API 500'); } };
  const one = await knownFacts({ kind: 'repo', repo: 'o/a', gh: silent, repoInfo: repo('o/a') }, { type: 'game', detectedType: 'library' });
  assert.deepEqual(Object.keys(one), ['repo:o/a', 'detection:o/a']);
  assert.deepEqual(one['detection:o/a'], { type: 'library' });
});

test('facts of the build and of earlier visits are used while fresh', async () => {
  const storage = fakeStorage();
  const now = Date.parse('2026-01-01T12:00:00Z');
  const data = { engine: '1', known: { 'account:o': 'built' }, generatedAt: '2026-01-01T11:30:00Z' };
  openMemory(storage, data, now);
  assert.equal(await recall('account:o', FRESH.short, never, now), 'built');
  assert.equal(await recall('repo:o/a', FRESH.short, async () => 'read', now), 'read');
  openMemory(storage, data, now); // page opened again
  assert.equal(await recall('repo:o/a', FRESH.short, never, now), 'read');
  assert.equal(await recall('repo:o/a', FRESH.short, async () => 'newer', now + FRESH.short), 'newer');
  openMemory(storage, { engine: '2' }, now);
  assert.equal(await recall('repo:o/a', FRESH.short, async () => 'other version', now), 'other version');
});

test('an old fact replaces an unavailable GitHub, not a missing target', async () => {
  const now = Date.parse('2026-01-02T12:00:00Z');
  openMemory(null, { known: { 'account:o': 'old' }, generatedAt: '2026-01-01T11:30:00Z' }, now); // no storage either
  const fail = (extra) => async () => { throw Object.assign(new Error('no'), extra); };
  assert.equal(await recall('account:o', FRESH.short, fail({ unavailable: true }), now), 'old');
  await assert.rejects(recall('account:o', FRESH.short, fail({}), now));
  await assert.rejects(recall('account:x', FRESH.short, fail({ unavailable: true }), now));
});

test('the limit message says when to come back', () => {
  assert.match(limitMessage('1797084608'), /Try again at \d/);
  assert.match(limitMessage(null), /in a few minutes/);
});
