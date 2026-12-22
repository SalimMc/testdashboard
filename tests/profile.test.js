/**
 * @file Tests of the "Profile" page of a group made from an account: which sections it has, what it replaces, the work of
 * a person in the repositories, and its tab.
 */

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { analyze, languagesWritten } from '../scripts/analyzers/user/work.js';
import { runGroupSections } from '../scripts/lib/group.js';
import { onPage, resolveHash, tabLinks } from '../site/js/dashboard/tabs.js';
import { socialNumbers } from '../site/js/sections/profile.js';
import { useDictionary } from '../site/js/core/i18n.js';
import { workFigures } from '../site/js/sections/profile-figures.js';
import { normalizeConfig } from '../site/js/shared/config.js';
import { createPeriod } from '../site/js/shared/period.js';
import { dayClock, shareBar, skyline, sparkline } from '../site/js/core/figures.js';
import { huesOf } from '../site/js/core/tint.js';
import { PROFILE_SECTIONS, profileSectionsFor } from '../site/js/shared/sections.js';

const NOW = Date.parse('2026-12-11T12:00:00Z') / 1000;
const commit = (repo, login, day, add, merge = false) => ({
  repo, login, merge, add, del: 1, sha: 'a', subject: 'Add', time: Date.parse(`${day}T10:00:00Z`) / 1000, files: [{ path: `${repo}/a.js`, add, del: 1 }, { path: `${repo}/pic.png`, add: 0, del: 0 }],
});
const pull = { number: 1, title: 'A', login: 'Ann', repo: 'o/a', state: 'closed', created_at: '2026-12-08T00:00:00Z', merged_at: '2026-12-08T03:00:00Z', closed_at: '2026-12-08T03:00:00Z' };
const period = createPeriod({ period: 'week', weekStart: 'monday' });

/**
 * Group of two repositories where Ann works with Bob.
 * @param {object} gh - GitHub client.
 * @returns {object} Group context, without members of its own.
 */
const groupWith = (gh) => ({
  gh, period, settings: { timezone: 'UTC' }, parts: ['o/a', 'o/b', 'o/c'].map((repo) => ({ repo, ctx: { repoInfo: { description: 'Notes' } } })), hidden: () => false,
  commits: async () => [commit('o/a', 'Ann', '2026-12-09', 10), commit('o/a', 'Ann', '2026-12-08', 5), commit('o/b', 'bob', '2026-12-08', 70), commit('o/b', 'Ann', '2026-12-01', 2), commit('o/b', 'Ann', '2026-12-01', 0, true)],
  pulls: async () => [pull, { ...pull, login: 'bob', repo: 'o/c' }], issues: async () => [],
});

test('the work of a person counts only theirs, in each repository', async () => {
  const data = await analyze({ login: 'ann', group: groupWith(), settings: { timezone: 'UTC' } }, null, NOW);
  assert.deepEqual([data.commits, data.merges, data.add, data.prsMerged, data.allCommits, data.activeDays, data.longestStreak, data.medianHoursToMerge], [3, 1, 17, 1, 4, 3, 2, 3]);
  assert.deepEqual(data.repos.map((r) => [r.repo, r.commits, r.allCommits]), [['o/a', 2, 2], ['o/b', 1, 2]]);
  assert.deepEqual(data.perRepo[0].commits.slice(-2), [0, 2]);
  assert.equal(data.perRepo[0].commits.length, data.weeks.length);
  assert.deepEqual([data.days[0], data.days.at(-1), data.days.length], [['2026-12-01', 1], ['2026-12-11', 0], 11]);
  assert.deepEqual([data.recent.length, data.pulls.length, data.login], [3, 1, undefined]);
  const nobody = await analyze({ login: 'zoe', group: groupWith(), settings: { timezone: 'UTC' } }, null, NOW);
  assert.deepEqual([nobody.commits, nobody.merges, nobody.prsMerged, nobody.repos, nobody.medianHoursToMerge], [0, 0, 0, [], null]);
});

test('the languages written come from the lines added in source files', () => {
  assert.deepEqual(languagesWritten([commit('o/a', 'ann', '2026-12-09', 10)]), [{ language: 'JavaScript', lines: 10 }]);
});

test('the dashboard of a person shows their work instead of the contributors', async () => {
  const config = (extra) => ({ ...normalizeConfig({ target: { kind: 'group', repos: ['o/a'] }, sections: ['contributors'], settings: { account: 'ann' }, ...extra }).config });
  const idsFor = async (type, extra = { profileSections: ['profile', 'work'] }) => {
    const gh = { rest: async (path) => { if (!type) throw new Error('Not found'); return path.includes('/repos') ? [] : { login: 'ann', type }; } };
    const group = { ...groupWith(gh), parts: [], ids: undefined, people: {} };
    return (await runGroupSections(config(extra), group, () => {})).map((s) => [s.id, s.tab, Boolean(s.error)]);
  };
  assert.deepEqual(await idsFor('User'), [['profile', 'profile', false], ['work', 'profile', false]]);
  assert.deepEqual(await idsFor('Organization'), [['profile', 'profile', false], ['contributors', undefined, false]]);
  assert.deepEqual(await idsFor(null), [['profile', 'profile', true], ['contributors', undefined, false]]); // the repositories are still shown
  assert.deepEqual(await idsFor('User', { profileSections: [] }), []);
  assert.deepEqual(await idsFor('User', { settings: {} }), [['contributors', undefined, false]]); // not about an account
});

test('organizations have no work of their own, and the config keeps the choice', () => {
  assert.deepEqual(profileSectionsFor('User'), PROFILE_SECTIONS);
  assert.ok(!profileSectionsFor('Organization').includes('work'));
  const read = (profileSections) => normalizeConfig({ target: { kind: 'group', repos: ['o/a'] }, profileSections });
  assert.deepEqual(read(['work', 'profile']).config.profileSections, ['work', 'profile']);
  assert.ok(!read(['code']).ok);
});

test('the profile sections are one tab', () => {
  const sections = [{ id: 'profile', title: 'Profile', tab: 'profile' }, { id: 'work', title: 'Work', tab: 'profile' }, { id: 'code', title: 'Code' }];
  assert.equal(resolveHash(sections, '').tab, 'profile');
  assert.equal(resolveHash(sections, 'work').tab, 'profile');
  assert.deepEqual(onPage(sections, sections[1]).map((s) => s.id), ['profile', 'work']);
  assert.equal(tabLinks(sections, 'profile').match(/<a /g).length, 2);
});

test('the banner takes the two strongest colors of the picture', () => {
  const [red, blue, grey] = [[255, 0, 0, 255], [0, 0, 255, 255], [120, 120, 120, 255]];
  assert.deepEqual(huesOf([...red, ...blue, ...blue, ...grey]).map((h) => Math.round(h / 60) % 6), [4, 0]);
  assert.deepEqual(huesOf(grey), []);
});

test('drawings keep to their box, also without data', () => {
  assert.equal(skyline([['2026-12-01', 0]], String), '');
  assert.match(skyline([['2026-12-01', 5], ['2026-12-02', 0]], (n) => `${n} <b>`), /5 &lt;b&gt;"><i style="height:100\.0%;--i:0"/);
  assert.match(sparkline([0, 4]), /points="0\.00,30\.00 100\.00,2\.00"/);
  assert.equal(dayClock(new Array(24).fill(0), 'x').match(/class="ray"/g).length, 24);
  assert.ok(!dayClock(new Array(24).fill(0), 'x').includes('class="big"')); // no busiest hour without commits
  assert.match(shareBar([{ name: 'A', value: 3 }, { name: 'B', value: 1 }]), /A · 75%/);
});

test('the banner shows the year of GitHub when it is known, the repositories of the dashboard otherwise', () => {
  const work = { commits: 12, allCommits: 24, add: 1, del: 0, prsMerged: 0, issuesSolved: 0, issuesOpened: 0, activeDays: 3, longestStreak: 2, first: null };
  const year = { source: 'graphql', kinds: { commits: 345 }, days: [['2026-01-01', 1], ['2026-01-02', 0]], longestStreak: 67 };
  assert.match(workFigures(work, year), /345[^]*past year[^]*67 days/);
  assert.match(workFigures(work, { ...year, source: 'events', kinds: null }), />12<[^]*50%[^]*2 days/);
  assert.match(workFigures(work), />12</);
});

test('the numbers of the account: each with its word, in the singular for one', () => {
  const html = socialNumbers({ followers: 6, following: 1600, publicRepos: 11, totals: { stars: 0, forks: 1 } });
  assert.match(html, /<dt>Followers<\/dt><dd>6<\/dd>[^]*<dd>1,600<\/dd>[^]*<b>11<\/b> repositories<[^]*<b>0<\/b> stars<[^]*<b>1<\/b> fork</);
  assert.ok(!html.includes('undefined'), 'every icon exists');
  useDictionary('ar', { '# fork': { one: 'نسخة واحدة', other: '# نسخة' } });
  assert.match(socialNumbers({ followers: 0, following: 0, publicRepos: 0, totals: { stars: 0, forks: 1 } }), /<b>نسخة واحدة<\/b>/, 'a number written as a word');
  useDictionary('en', {});
});
