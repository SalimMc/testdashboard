/**
 * @file Tests of the badges (records and moments), of the achievements of a person, and of what is kept between builds.
 */

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { badgeTally } from '../scripts/analyzers/repo/badges.js';
import { savedRecords, withChanges } from '../scripts/lib/badges/changes.js';
import { fixedBadges, jubilees } from '../scripts/lib/badges/fixed.js';
import { liveBadges } from '../scripts/lib/badges/live.js';
import { bursts, dayTotals, moments, prefixOf, streakDays } from '../scripts/lib/commit-facts.js';
import { achievementsOf, keepSaved, reachedByBest, reachedByTotal } from '../scripts/lib/milestones.js';
import { comparableRecords, membersOf, nextHistory, parseHistory } from '../scripts/lib/snapshots.js';
import { zonedClock } from '../scripts/lib/time.js';
import { ACHIEVEMENTS, FIXED, UNITS } from '../site/js/sections/awards-catalog.js';
import { LIVE } from '../site/js/sections/awards-live.js';

const at = (text) => Date.parse(`${text}Z`) / 1000;
const clock = zonedClock('UTC');
const commit = (login, time, add, file = 'a.js', subject = 'Add') => ({ login, time: at(time), add, del: 0, subject, repo: 'o/a', files: [{ path: file, add, del: 0 }] });
const commits = [
  commit('ann', '2026-01-01T02:00', 10), commit('ann', '2026-01-01T02:05', 7, 'tests/a.test.js'), commit('bob', '2026-01-02T11:11', 2000, 'b.py', 'fix: oops'),
  commit('ann', '2026-01-02T15:20', 5), commit('bot', '2026-01-02T15:30', 9000),
];
const pull = (login, number, created, merged, closed = merged) => ({ login, number, title: 'Add it', state: 'closed', created_at: `${created}Z`, merged_at: merged && `${merged}Z`, closed_at: `${closed}Z` });
const pulls = [pull('bob', 2, '2026-01-02T00:00', '2026-01-03T00:00'), pull('ann', 1, '2026-01-01T00:00', '2026-01-01T00:30'), pull('ann', 3, '2026-01-04T00:00', null, '2026-01-05T00:00')];
const issues = [{ number: 4, login: 'bob', state: 'closed', state_reason: 'completed', assignees: [{ login: 'ann' }], created_at: '2026-01-01T00:00Z', closed_at: '2026-01-03T00:00Z' }];
const work = { commits, pulls, issues };

test('facts: moments, bursts, streaks, totals of a day and prefixes', () => {
  const when = moments(clock);
  assert.ok(when.night(commits[0]) && when.mirror(commits[2]) && !when.mirror(commits[3]));
  assert.ok(when.mirror({ time: at('2026-01-01T12:34') }) && when.mirror({ time: at('2026-01-01T12:21') }));
  assert.deepEqual(bursts([0, 100, 600, 800]).map((b) => b.v), [1, 2, 3, 2]);
  assert.deepEqual(streakDays([0, 10, 86400, 3 * 86400]).map((d) => d.v), [1, 2, 1]);
  assert.deepEqual(dayTotals(commits.slice(0, 3), (c) => c.add).map((d) => d.v), [10, 17, 2000]);
  assert.equal(prefixOf('feat(app)!: x'), 'feat');
  assert.equal(prefixOf('Add: some'), 'add');
  assert.equal(prefixOf('Hello world'), undefined);
});

test('live badges rank people, the lowest first when it wins, without the hidden ones', () => {
  const live = new Map(liveBadges(work, clock, (login) => login === 'bot').map((b) => [b.id, b.ranking]));
  assert.deepEqual(live.get('commits'), [['ann', 3], ['bob', 1]]);
  assert.deepEqual(live.get('bigbang')[0], ['bob', 2000]);
  assert.deepEqual(live.get('speedrun'), [['ann', 1800], ['bob', 86400]]);
  assert.deepEqual(live.get('solved'), [['ann', 1]]);
  assert.ok(!live.has('novelist')); // not enough pull requests to speak of an average
});

test('fixed badges name who was there, and say nothing about a beginning that was not read', () => {
  const ids = (whole) => fixedBadges(work, whole).map((b) => `${b.id}${b.n || ''} ${b.login}`);
  assert.deepEqual(ids({ commits: true, pulls: true, issues: true }).sort(),
    ['firstmerge ann', 'firsttest ann', 'founder ann', 'funeral ann', 'genesis bob', 'linejubilee1 ann', 'linejubilee10 ann', 'linejubilee100 bob', 'linejubilee1000 bob', 'linejubilee10000 bot'].sort());
  assert.deepEqual(ids({ commits: false, pulls: false, issues: false }), []);
  assert.deepEqual(jubilees(2500, [100, 500], 1000), [100, 500, 1000, 2000]);
});

test('people sharing a record all hold it', () => {
  assert.deepEqual(badgeTally([{ ranking: [['ann', 2], ['bob', 2], ['cid', 1]] }], [{ login: 'bob' }]), [{ login: 'bob', live: 1, fixed: 1 }, { login: 'ann', live: 1, fixed: 0 }]);
});

test('achievements give the day of each level', () => {
  assert.deepEqual(reachedByTotal([{ t: 0 }, { t: 86400, v: 5 }], [1, 5, 10]), { value: 6, days: ['1970-01-01', '1970-01-02', null] });
  assert.deepEqual(reachedByBest([{ t: 0, v: 3 }, { t: 86400, v: 1 }], [3, 4]), { value: 3, days: ['1970-01-01', null] });
  const mine = commits.filter((c) => c.login === 'ann');
  const list = achievementsOf({ commits: mine, pulls: pulls.filter((p) => p.login === 'ann'), opened: [], solved: issues, followers: 12, stars: 0, created: '2020-01-01T00:00:00Z' }, clock, at('2026-02-01T00:00'));
  const get = (id) => list.find((a) => a.id === id);
  assert.deepEqual(get('merged').days, ['2026-01-01', null, null, null]);
  assert.deepEqual(get('veteran').days.map(Boolean), [true, true, true, false]);
  assert.deepEqual([get('followers').days[1], get('stars').days[0], get('night').value, get('quickmerge').value], ['2026-02-01', null, 2, 1]);
  assert.deepEqual(list.map((a) => a.id).sort(), Object.keys(ACHIEVEMENTS).sort());
  for (const a of list) assert.equal(a.levels.length, 4, a.id);
});

test('a level reached is never lost, and keeps its earliest day', () => {
  const { list, saved } = keepSaved([{ id: 'stars', days: ['2026-03-01', null] }], { 'stars:0': '2026-01-01', 'stars:1': '2026-02-01', 'gone:0': '2025-01-01' });
  assert.deepEqual(list[0].days, ['2026-01-01', '2026-02-01']);
  assert.deepEqual(saved, { 'stars:0': '2026-01-01', 'stars:1': '2026-02-01', 'gone:0': '2025-01-01' });
});

test('the history keeps what a build did not compute, and the achievements when the repositories change', () => {
  const before = { snapshots: [{ day: '2026-01-01' }], repos: { 'o/old': [{ day: '2026-01-01' }] }, achievements: { login: 'ann', days: { 'stars:0': '2026-01-01' } } };
  assert.equal(nextHistory(before, [{ id: 'code', data: {} }]), null);
  const next = nextHistory(before, [{ id: 'trends', repo: 'o/a', data: { snapshots: [{ day: '2026-01-02' }] } }]);
  assert.deepEqual(next, { ...before, repos: { ...before.repos, 'o/a': [{ day: '2026-01-02' }] } });
  const file = JSON.stringify({ version: 1, target: { kind: 'group', org: 'o' }, ...next });
  assert.deepEqual(parseHistory(file, { kind: 'group', repos: ['o/a'] }), { ...next, snapshots: [] });
});

test('every badge has a name and a unit', () => {
  for (const b of liveBadges(work, clock, () => false)) assert.ok(UNITS[LIVE[b.id]?.[3]], b.id);
  for (const b of fixedBadges(work, { commits: true, pulls: true, issues: true })) assert.ok(FIXED[b.id], b.id);
  for (const [id, a] of Object.entries(ACHIEVEMENTS)) assert.ok(a[0] && a[1] && a[2] && UNITS[a[3]], id);
});

test('a record that changes hands says who took it, from whom, for two days', () => {
  const badge = (...ranking) => [{ id: 'commits', ranking }];
  const day = 86400;
  assert.deepEqual(withChanges(badge(['ann', 3]), undefined, 0), badge(['ann', 3]), 'the first build knows nothing of before');
  const first = savedRecords(badge(['ann', 3], ['bob', 2]));
  assert.deepEqual(first, { commits: { holders: ['ann'] } });
  const [taken] = withChanges(badge(['bob', 4], ['ann', 3]), first, day);
  assert.deepEqual(taken.taken, { at: day, by: ['bob'], from: ['ann'] });
  const next = savedRecords([taken]);
  assert.deepEqual(withChanges(badge(['bob', 5]), next, 2 * day)[0].taken, taken.taken, 'still said at the next build');
  assert.equal(withChanges(badge(['bob', 5]), next, 4 * day)[0].taken, undefined);
  assert.deepEqual(withChanges(badge(['ann', 3], ['bob', 3]), first, 9)[0].taken, { at: 9, by: ['bob'], from: [] }, 'a tie takes nothing away');
  assert.equal(withChanges(badge(['ann', 1]), {}, 9)[0].taken, undefined, 'nothing is said of a record the previous build did not know');
});

test('the records of a group are only compared between the same repositories', () => {
  const badges = (members, login) => [{ id: 'badges', data: { members, live: [{ id: 'commits', ranking: [[login, 1]] }] } }];
  const ctx = (...repos) => membersOf({ parts: repos.map((repo) => ({ repo })) });
  const history = nextHistory({ snapshots: [], repos: {}, achievements: null }, badges(ctx('o/b', 'o/a'), 'ann'));
  assert.deepEqual(comparableRecords(history, ctx('o/a', 'o/b')), { commits: { holders: ['ann'] } });
  assert.equal(comparableRecords(history, ctx('o/a')), undefined, 'a clone failed');
  const target = { kind: 'group', repos: ['o/a', 'o/b'] };
  assert.deepEqual(parseHistory(JSON.stringify({ version: 1, target, ...history }), target).members, ['o/a', 'o/b']);
  assert.equal(parseHistory(JSON.stringify({ version: 1, target, ...history }), { kind: 'repo', repo: 'o/a' }).members, undefined, 'another target');
  assert.equal(comparableRecords({}, membersOf({})), undefined);
});

test('the holders of the records are kept per repository', () => {
  const live = [{ id: 'commits', ranking: [['ann', 3]] }];
  const next = nextHistory({ snapshots: [], repos: {}, achievements: null }, [{ id: 'badges', data: { live } }, { id: 'badges', repo: 'o/a', data: { live } }]);
  assert.deepEqual(nextHistory(next, [{ id: 'badges', data: { live: [] } }]).records, next.records, 'a build that could not read them forgets nothing');
  const file = (target) => JSON.stringify({ version: 1, target, ...next });
  const group = { kind: 'group', repos: ['o/a'] };
  assert.deepEqual(parseHistory(file(group), group).records, { all: { commits: { holders: ['ann'] } }, 'o/a': { commits: { holders: ['ann'] } } });
  assert.deepEqual(Object.keys(parseHistory(file({ kind: 'group', org: 'o' }), group).records), ['o/a'], 'those of other repositories together mean nothing here');
  assert.deepEqual(parseHistory(JSON.stringify({ version: 1, target: group, records: { all: { commits: { holders: 'ann' } } } }), group).records, { all: {} });
});
