/**
 * @file Tests of site/js/shared/targets.js: parsing what people type into repository or profile targets.
 */

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isRepoFullName, parseTarget, targetLabel, targetUrl } from '../site/js/shared/targets.js';

test('parseTarget accepts repository URLs in every common form', () => {
  for (const input of ['https://github.com/owner/repo', 'github.com/owner/repo', 'http://www.github.com/owner/repo/', 'owner/repo',
    'https://github.com/owner/repo.git', 'https://github.com/owner/repo/tree/main/src', '  owner/repo  ', 'https://github.com/owner/repo?tab=readme']) {
    assert.deepEqual(parseTarget(input), { kind: 'repo', repo: 'owner/repo' }, input);
  }
});

test('parseTarget accepts profiles', () => {
  for (const input of ['https://github.com/octocat', 'octocat', '@octocat', 'github.com/octocat/']) {
    assert.deepEqual(parseTarget(input), { kind: 'user', login: 'octocat' }, input);
  }
});

test('parseTarget rejects names GitHub would refuse', () => {
  for (const input of ['', '   ', 'https://github.com/', '-bad/repo', 'owner/..', 'own er/repo', 'a/b;rm -rf', 'owner/repo name', 42, null]) {
    assert.equal(parseTarget(input), null, String(input));
  }
});

test('isRepoFullName validates both parts', () => {
  assert.ok(isRepoFullName('SwEnt-FestivAR/FestivAR'));
  assert.ok(isRepoFullName('a/b.c_d-e'));
  assert.ok(!isRepoFullName('a/b/c'));
  assert.ok(!isRepoFullName('a--b/c'));
  assert.ok(!isRepoFullName('a/.'));
});

test('targetLabel and targetUrl describe a target', () => {
  assert.equal(targetLabel({ kind: 'repo', repo: 'o/r' }), 'o/r');
  assert.equal(targetLabel({ kind: 'user', login: 'me' }), '@me');
  assert.equal(targetUrl({ kind: 'user', login: 'me' }), 'https://github.com/me');
  assert.equal(targetUrl({ kind: 'repo', repo: 'o/r' }), 'https://github.com/o/r');
});
