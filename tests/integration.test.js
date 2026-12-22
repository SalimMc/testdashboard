/**
 * @file End-to-end test of the repository pipeline without network: a real temporary git repository,
 * a fake GitHub client, the real context and every repository analyzer.
 */

import fs from 'node:fs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createGitRepo } from './helpers/git-repo.js';
import { runSections } from '../scripts/analyzers/index.js';
import { screenPeriods } from '../scripts/analyzers/repo/screens.js';
import { createRepoContext } from '../scripts/lib/context.js';
import { normalizeConfig } from '../site/js/shared/config.js';
import { detectProject } from '../site/js/shared/detect.js';
import { fitsTarget, SECTIONS } from '../site/js/shared/sections.js';

/**
 * Creates a small Android-like git repository with two authors.
 * @returns {string} Its folder.
 */
function makeRepo() {
  const { dir, commit } = createGitRepo();
  commit('Ann', 'ann@x.io', '2026-01-05T10:00:00Z', { 'app/build.gradle.kts': 'plugins { id("com.android.application") }\n', 'app/src/main/AndroidManifest.xml': '<manifest/>\n' });
  commit('Bob', '7+bob@users.noreply.github.com', '2026-01-06T15:00:00Z', {
    'app/src/main/java/x/ui/home/HomeScreen.kt': 'fun Home() {}\n',
    'app/src/main/java/x/ui/home/HomeViewModel.kt': 'class HomeViewModel\nconst val USERS = "users"\nval q = db.collection(USERS)\n',
  });
  commit('Ann', 'ann@x.io', '2026-01-13T09:00:00Z', { 'app/src/test/java/x/HomeViewModelTest.kt': 'class T\n', 'app/src/main/java/x/ui/home/HomeScreen.kt': 'fun Home() {}\n// v2\n' });
  return dir;
}

/** Fake GitHub client returning canned API data. */
const fakeGh = {
  hasToken: false,
  calls: () => 0,
  rest: async (p) => {
    if (p.includes('/commits')) return [{ author: { login: 'ann', avatar_url: 'a.png' }, commit: { author: { name: 'Ann', email: 'ann@x.io' } } }];
    if (p.includes('/pulls')) return [{ number: 1, title: 'Home', state: 'closed', user: { login: 'bob' }, created_at: '2026-01-06T10:00:00Z', merged_at: '2026-01-06T12:00:00Z' }];
    if (p.includes('/issues')) return [{ number: 2, title: 'Bug', state: 'open', user: { login: 'ann' }, created_at: '2026-01-07T10:00:00Z', labels: [], assignees: [] }, { number: 3, title: 'Old', state: 'closed', user: { login: 'ann' }, created_at: '2026-01-07T10:00:00Z', closed_at: '2026-01-08T10:00:00Z', labels: [], assignees: [{ login: 'ci[bot]', type: 'Bot' }] }, { number: 1, pull_request: {} }];
    if (p.includes('/languages')) return { Kotlin: 120 };
    if (p.includes('/releases')) return [];
    if (p.includes('/stargazers')) return [{ starred_at: '2026-01-06T10:00:00Z' }, { starred_at: '2026-01-14T10:00:00Z' }];
    throw new Error(`unexpected ${p}`);
  },
};

test('every repository section builds from a real clone', async () => {
  const dir = makeRepo();
  const { config } = normalizeConfig({ target: 'o/app', settings: { timezone: 'UTC' } });
  const ctx = createRepoContext({ config, dir, gh: fakeGh, repoInfo: { stargazers_count: 2, forks_count: 0, default_branch: 'main', topics: [], created_at: '2026-01-05T08:00:00Z' } });
  ctx.history = [{ day: '2000-01-01', stars: 0 }];
  const detection = detectProject({ paths: ctx.files(), manifests: { 'app/build.gradle.kts': ctx.readText('app/build.gradle.kts') } });
  assert.equal(detection.type, 'android');

  const ids = SECTIONS.filter((s) => fitsTarget(s, 'repo')).map((s) => s.id);
  const sections = Object.fromEntries((await runSections(ids, ctx, detection)).map((s) => [s.id, s]));
  for (const id of ids) assert.equal(sections[id].error, undefined, `${id}: ${sections[id].error}`);

  const { overview, contributors, activity, screens } = Object.fromEntries(Object.entries(sections).map(([k, v]) => [k, v.data]));
  assert.deepEqual(overview.totals, { commits: 3, contributors: 2, files: 5, openPulls: 0, openIssues: 1 });
  assert.deepEqual(contributors.people.map((p) => [p.login, p.commits, p.prsMerged]), [['ann', 2, 0], ['bob', 1, 1]]);
  assert.deepEqual(activity.commits.slice(0, 2), [2, 1]);
  assert.equal(activity.commits.length, activity.periods.length, 'up to now, like the periods');
  assert.deepEqual(activity.views, {}, 'nothing to filter in a repository that is not about a person');
  assert.deepEqual(activity.periods.flatMap((p) => p.solved).map((i) => i.people), [[]], 'a hidden bot is nobody');
  assert.equal(activity.heatmap[1][15], 1); // Bob, Tuesday 15:00 UTC
  assert.deepEqual(screens.counts, { units: 1, planned: 0, 'in-dev': 0, developed: 0, finalized: 1 });
  const later = Math.floor(Date.now() / 1000) + 60;
  assert.equal((await screenPeriods(ctx, later))[0].at(-1).to, later, 'what is still going on does not end when another section read it');
  assert.equal(screens.units[0].screen.creator, 'bob');
  assert.equal(screens.units[0].screen.commits, 2);
  assert.deepEqual(sections['data-model'].data.collections.map(({ name, refs, files }) => ({ name, refs, files })), [{ name: 'users', refs: 1, files: 1 }]);
  assert.ok(sections.badges.data.live.some((b) => b.id === 'storyteller') && sections.badges.data.fixed.some((b) => b.id === 'firstscreen'));
  assert.equal(sections.code.data.testFiles, 1);

  const trends = sections.trends.data;
  assert.equal(trends.snapshots.length, 2);
  assert.equal(trends.snapshots[0].day, '2000-01-01');
  const today = trends.snapshots[1];
  assert.deepEqual([today.stars, today.openIssues, today.contributors, today.testLines], [2, 1, 2, sections.code.data.testLines]);
  assert.equal(today.lines + today.testLines, sections.code.data.lines);
  const code = trends.series.find((s) => s.id === 'code');
  assert.equal(code.lines[0].data.at(-1), today.lines);
  assert.equal(trends.series.find((s) => s.id === 'stars').lines[0].data.at(-1), 2);
  assert.equal(trends.series.find((s) => s.id === 'contributors').lines[0].data.at(-1), 2);
});

test('readText refuses paths outside the clone', () => {
  const dir = makeRepo();
  const { config } = normalizeConfig({ target: 'o/app' });
  const ctx = createRepoContext({ config, dir, gh: fakeGh, repoInfo: {} });
  assert.equal(ctx.readText('../../etc/passwd'), null);
  assert.equal(ctx.readText('missing.txt'), null);
  assert.match(ctx.readText('app/build.gradle.kts'), /android/);
});

test('commits are sorted by the date of writing, whatever their order in git', async () => {
  const { dir, commit } = createGitRepo();
  for (const day of ['2026-01-20', '2026-01-02', '2026-01-10']) commit('Ann', 'ann@x.io', `${day}T10:00:00Z`, { [`${day}.js`]: 'let a;\n' });
  const { config } = normalizeConfig({ target: 'o/app', settings: { timezone: 'UTC' } });
  const ctx = createRepoContext({ config, dir, gh: fakeGh, repoInfo: {} });
  const days = (await ctx.commits()).map((c) => new Date(c.time * 1000).toISOString().slice(0, 10));
  fs.rmSync(dir, { recursive: true, force: true });
  assert.deepEqual(days, ['2026-01-20', '2026-01-10', '2026-01-02']);
});
