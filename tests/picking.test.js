/**
 * @file Tests of picking repositories on the setup page: their order, the ones ticked at first, and the
 * per-repository sections written in the config.
 */

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mergeRepoSections } from '../site/js/setup/current.js';
import { DEFAULT_PICKS, initialPicks, samplePages } from '../site/js/setup/ranking.js';
import { rankRepos, topRepos } from '../site/js/shared/repo-ranking.js';

let count = 0;
const commit = (full_name, extra = {}, sha = `sha${count++}`) => ({ sha, repository: { full_name, description: null, fork: false, private: false, ...extra } });

test('rankRepos puts the repositories with the most recent commits first, whoever hosts them', () => {
  const own = [{ repo: 'me/new', description: 'n' }, { repo: 'me/main', description: 'm' }, { repo: 'me/old', description: null }];
  const ranked = rankRepos(own, [commit('team/app'), commit('Me/Main'), commit('team/app'), commit('x/fork', { fork: true })]);
  assert.deepEqual(ranked.map((r) => [r.repo, r.commits]), [['team/app', 2], ['me/main', 1], ['me/new', 0], ['me/old', 0]]);
  assert.equal(rankRepos(own, [commit('team/app')], 4.2)[0].commits, 4); // a sample: each commit stands for several
  assert.deepEqual(topRepos(ranked, 2), ['team/app', 'me/main']);
  assert.deepEqual(rankRepos(own, []).map((r) => r.repo), ['me/new', 'me/main', 'me/old']); // search unavailable
});

test('initialPicks starts from the current config, otherwise from the first repositories', () => {
  const ranked = Array.from({ length: 12 }, (_, i) => ({ repo: `o/r${i}` }));
  assert.equal(initialPicks(ranked, [], 10).length, DEFAULT_PICKS);
  assert.deepEqual(initialPicks(ranked, [], 2), ['o/r0', 'o/r1']);
  assert.deepEqual(initialPicks(ranked, ['O/R7', 'other/x'], 10), ['o/r7']);
  assert.equal(initialPicks(ranked, ['other/x'], 10).length, DEFAULT_PICKS); // a list about something else
});

test('mergeRepoSections writes changed choices, keeps unseen ones and drops repositories out of the group', () => {
  const saved = { 'o/a': ['screens'], 'O/B': ['routes'], 'o/gone': ['game'] };
  const shown = [{ repo: 'o/b', picked: ['screens'], recommended: ['screens'] }, { repo: 'o/c', picked: [], recommended: ['routes'] }];
  assert.deepEqual(mergeRepoSections(saved, shown, { kind: 'group', repos: ['o/a', 'o/b', 'o/c'] }), { 'o/a': ['screens'], 'o/c': [] });
  assert.deepEqual(mergeRepoSections(saved, [], { kind: 'group', org: 'o', exclude: ['O/Gone'] }), { 'o/a': ['screens'], 'O/B': ['routes'] });
  assert.deepEqual(mergeRepoSections(saved, shown, { kind: 'group', repos: ['o/b'], top: {} }), { 'o/a': ['screens'], 'o/gone': ['game'], 'o/c': [] }); // they can come back
  assert.deepEqual(mergeRepoSections(null, [], { kind: 'repo', repo: 'o/a' }), {});
});

test('a copy of a repository of the profile does not count as its activity', () => {
  const ranked = rankRepos([{ repo: 'me/font' }], [commit('copy/font', {}, 'x'), commit('me/font', {}, 'x'), commit('team/app', {}, 'y')]);
  assert.deepEqual(ranked.map((r) => [r.repo, r.commits]), [['me/font', 1], ['team/app', 1]]);
});

test('samplePages reads everything, or pages spread over the results', () => {
  assert.deepEqual(samplePages(0, 4), [1]);
  assert.deepEqual(samplePages(250, 4), [1, 2, 3]);
  assert.deepEqual(samplePages(90000, 4), [1, 4, 7, 10]);
});
