/**
 * @file Tests of group dashboards: group targets and config, the catalog's group rules, the merged context of two
 * real temporary repositories, the member list of an organization and the order of the sections.
 */

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createGitRepo } from './helpers/git-repo.js';
import { createRepoContext } from '../scripts/lib/context.js';
import { createGroupContext, groupInfo, splitGroupPath } from '../scripts/lib/group-context.js';
import { listGroupRepos, memberSections, runGroupSections } from '../scripts/lib/group.js';
import { normalizeConfig } from '../site/js/shared/config.js';
import { fitsTarget, repoSectionsFor, sectionInfo, sectionsFor } from '../site/js/shared/sections.js';
import { normalizeGroup, parseTargets, targetLabel, targetUrl } from '../site/js/shared/targets.js';
import { fileLocation } from '../site/js/core/links.js';

const SHARED = ['overview', 'contributors', 'activity', 'pull-requests', 'issues', 'code']; // every repository has them, then the badges at the end
const noTraits = { database: [], mvvm: false, tests: false, ci: false, docker: false, notebooks: 0 };

test('parseTargets turns several repository links into a group', () => {
  assert.deepEqual(parseTargets('https://github.com/o/a, o/b\no/A'), { kind: 'group', repos: ['o/A', 'o/b'] }); // duplicates differ only by case
  assert.deepEqual(parseTargets('o/a'), { kind: 'repo', repo: 'o/a' });
  assert.deepEqual(parseTargets('github.com/octocat'), { kind: 'user', login: 'octocat' });
  assert.equal(parseTargets('o/a octocat'), null); // profiles cannot join a group of repositories
  assert.equal(parseTargets('o/a not a link!'), null);
});

test('normalizeGroup accepts a repository list or an organization with exclusions', () => {
  assert.deepEqual(normalizeGroup({ kind: 'group', org: 'Org', exclude: ['Org/old'] }), { kind: 'group', org: 'Org', exclude: ['Org/old'] });
  assert.deepEqual(normalizeGroup({ kind: 'group', org: 'Org', exclude: [] }), { kind: 'group', org: 'Org' });
  for (const bad of [{ kind: 'group' }, { kind: 'group', repos: [] }, { kind: 'group', repos: ['nope'] }, { kind: 'group', org: 'O', repos: ['o/a'] },
    { kind: 'group', repos: ['o/a'], exclude: ['o/b'] }, { kind: 'group', org: '-bad' }]) assert.equal(normalizeGroup(bad), null, JSON.stringify(bad));
  assert.equal(targetLabel({ kind: 'group', org: 'Org' }), '@Org repositories');
  assert.equal(targetLabel({ kind: 'group', repos: ['o/a', 'o/b'] }), '2 repositories');
  assert.equal(targetUrl({ kind: 'group', repos: ['o/a', 'x/b'] }), 'https://github.com/o');
});

test('group configs validate sections, repoSections and limits', () => {
  const ok = normalizeConfig({ target: { kind: 'group', org: 'Org' }, sections: ['projects', 'code', 'trends'], repoSections: { 'Org/app': ['screens'] }, limits: { groupRepos: 5 } });
  assert.ok(ok.ok, ok.errors.join());
  assert.deepEqual(ok.config.repoSections, { 'Org/app': ['screens'] });
  assert.equal(ok.config.limits.groupRepos, 5);
  const bad = normalizeConfig({ target: { kind: 'group', org: 'Org' }, sections: ['overview'], repoSections: { 'Org/app': ['projects'] } });
  assert.equal(bad.errors.length, 2);
  assert.ok(!normalizeConfig({ target: 'o/a', repoSections: {} }).ok); // only for groups
});

test('the catalog splits repository sections into group-wide and per-repository ones', () => {
  assert.deepEqual(sectionsFor('group', null).map((s) => s.id), ['projects', 'contributors', 'activity', 'pull-requests', 'issues', 'code', 'trends', 'badges']);
  assert.ok(!fitsTarget(sectionInfo('projects'), 'repo') && !fitsTarget(sectionInfo('screens'), 'group'));
  const android = repoSectionsFor({ type: 'android', traits: noTraits });
  assert.deepEqual(android.filter((s) => s.isRecommended).map((s) => s.id), [...SHARED, 'screens', 'trends', 'badges']);
});

test('the merged context prefixes paths and merges history of every member', async () => {
  const a = createGitRepo();
  a.commit('Ann', 'ann@x.io', '2026-01-05T10:00:00Z', { 'src/a.kt': 'fun a() {}\n' });
  const b = createGitRepo();
  b.commit('Bob', 'bob@x.io', '2026-01-07T10:00:00Z', { 'src/b.kt': 'fun b() {}\nfun c() {}\n' });
  const { config } = normalizeConfig({ target: { kind: 'group', repos: ['o/a', 'o/b'] } });
  const gh = { rest: async (p) => (/\/pulls\?/.test(p) ? [{ number: 1, state: 'open', user: { login: 'bob' }, created_at: '2026-01-08T00:00:00Z' }] : []) };
  const member = (repo, dir, stars) => ({ repo, detection: { type: 'library', label: 'Library', confidence: 'low', traits: noTraits },
    ctx: createRepoContext({ config, dir, gh, repo, repoInfo: { stargazers_count: stars, created_at: '2026-01-01T00:00:00Z' } }) });
  const ctx = createGroupContext({ config, gh, parts: [member('o/a', a.dir, 1), member('o/b', b.dir, 2)] });
  assert.deepEqual(ctx.ownFiles().sort(), ['o/a/src/a.kt', 'o/b/src/b.kt']);
  assert.equal(ctx.readText('o/b/src/b.kt'), 'fun b() {}\nfun c() {}\n');
  assert.equal(ctx.readText('o/zzz/x'), null);
  const commits = await ctx.commits();
  assert.deepEqual(commits.map((c) => [c.repo, c.files[0].path]), [['o/b', 'o/b/src/b.kt'], ['o/a', 'o/a/src/a.kt']]);
  assert.deepEqual((await ctx.pulls()).map((p) => p.repo), ['o/a', 'o/b']);
  assert.equal(ctx.repoInfo.stargazers_count, 3);
  assert.deepEqual(splitGroupPath(ctx.parts, 'o/a/src/a.kt').rel, 'src/a.kt');

  const sections = await runGroupSections({ ...config, sections: ['projects', 'code', 'trends'], repoSections: { 'o/a': ['screens'], 'o/b': ['overview', 'activity'] } }, ctx, () => {});
  assert.deepEqual(sections.map((s) => s.key || s.id), ['projects', 'code', 'trends', 'screens--o--a', 'overview--o--b', 'activity--o--b']);
  assert.ok(sections.every((s) => !s.error), sections.map((s) => s.error).join());
  const projects = sections[0].data;
  assert.deepEqual(projects.totals, { repos: 2, commits: 2, contributors: 2, openPulls: 2, openIssues: 0, stars: 3, add: 3, del: 0 });
  assert.equal(projects.perRepo.length, 2);
  assert.equal(sections[1].data.lines, 3);
});

test('memberSections uses repoSections, then the detection', () => {
  const config = { repoSections: { 'O/App': ['routes'] } };
  assert.deepEqual(memberSections(config, { repo: 'o/app', detection: null }), ['routes']);
  assert.deepEqual(memberSections({ repoSections: { 'o/app': ['code', 'badges', 'trends'] } }, { repo: 'o/app' }), ['code', 'trends', 'badges'], 'badges last, also in older lists');
  assert.deepEqual(memberSections({}, { repo: 'o/web', detection: { type: 'web-backend', traits: noTraits } }), [...SHARED, 'routes', 'trends', 'badges']);
});

test('an organization group keeps live, non-excluded repositories within the limit', async () => {
  const repo = (name, extra = {}) => ({ full_name: `Org/${name}`, fork: false, archived: false, size: 10, ...extra });
  const gh = { rest: async () => [repo('a'), repo('fork', { fork: true }), repo('old', { archived: true }), repo('empty', { size: 0 }), repo('skip'), repo('b'), repo('c')] };
  const config = { target: { kind: 'group', org: 'Org', exclude: ['org/SKIP'] }, limits: { repos: 300, groupRepos: 2 } };
  const { infos, skipped } = await listGroupRepos(config, gh);
  assert.deepEqual(infos.map((r) => r.full_name), ['Org/a', 'Org/b']);
  assert.deepEqual(skipped.map((s) => s.repo), ['Org/c']);
});

test('listed repositories that are missing or empty are skipped, not fatal', async () => {
  const gh = { rest: async (p) => (p.endsWith('/gone') ? Promise.reject(new Error('GitHub API 404')) : { full_name: p.slice(7), size: p.endsWith('/empty') ? 0 : 5 }) };
  const config = { target: { kind: 'group', repos: ['o/a', 'o/gone', 'o/empty'] }, limits: { groupRepos: 20 } };
  const { infos, skipped } = await listGroupRepos(config, gh);
  assert.deepEqual(infos.map((r) => r.full_name), ['o/a']);
  assert.deepEqual(skipped, [{ repo: 'o/gone', reason: 'GitHub API 404' }, { repo: 'o/empty', reason: 'empty repository' }]);
});

test('group facts and file links follow the member repository', () => {
  assert.deepEqual(groupInfo([{ stargazers_count: 1, created_at: '2026-02-01' }, { stargazers_count: 2, forks_count: 1, created_at: '2026-01-01' }]),
    { stargazers_count: 3, forks_count: 1, subscribers_count: 0, created_at: '2026-01-01' });
  assert.deepEqual(fileLocation({ target: { kind: 'group' } }, 'o/a/src/x.kt'), { repo: 'o/a', rel: 'src/x.kt' });
  assert.deepEqual(fileLocation({ target: { kind: 'repo', repo: 'o/a' } }, 'src/x.kt'), { repo: 'o/a', rel: 'src/x.kt' });
});
