/**
 * @file Tests of the families of records (scripts/lib/badges/) and of the details they are read from
 * (scripts/lib/commit-details.js, scripts/lib/item-facts.js).
 */

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { habits } from '../scripts/lib/badges/files.js';
import { fixedBadges, openers } from '../scripts/lib/badges/fixed.js';
import { liveBadges } from '../scripts/lib/badges/live.js';
import { pullRecords, reviewRecords } from '../scripts/lib/badges/reviews.js';
import { hourSpread, isPrime, numberRecords, periodRecords, underFullMoon } from '../scripts/lib/badges/rhythm.js';
import { detailRecords, titleRecords } from '../scripts/lib/badges/words.js';
import { parseLetters, parseMessages } from '../scripts/lib/commit-details.js';
import { createGitHub } from '../scripts/lib/github.js';
import { draftSpans, readItemFacts, unassignedSpans } from '../scripts/lib/item-facts.js';
import { zonedClock } from '../scripts/lib/time.js';
import { FIXED, UNITS } from '../site/js/sections/awards-catalog.js';
import { FAMILIES, LIVE } from '../site/js/sections/awards-live.js';
import { DEFAULT_PERIOD } from '../site/js/shared/period.js';

const at = (text) => Date.parse(`${text}Z`) / 1000;
const iso = (text) => `${text}Z`;
const commit = (login, time, add, del = 0, path = 'src/a.js', subject = 'Add') => ({ sha: `${login}${time}`, login, time: at(time), add, del, subject, files: [{ path, add, del }] });
const ranking = (records, id) => records.find((r) => r.id === id).values;

test('odd hours and odd numbers', () => {
  assert.deepEqual([1, 2, 9, 11, 25, 97].map(isPrime), [false, true, false, true, false, true]);
  assert.ok(underFullMoon(at('2000-01-21T10:00')) && !underFullMoon(at('2000-01-06T10:00')));
  assert.ok(hourSpread([23.5, 0.5]) < 1); // both around midnight
  const commits = [commit('ann', '2026-01-01T02:30', 14), commit('ann', '2026-01-01T07:00', 7), commit('bob', '2026-01-01T23:59', 10, 20)];
  const live = new Map(liveBadges({ commits, pulls: [], issues: [] }, zonedClock('UTC'), () => false).map((b) => [b.id, b.ranking]));
  assert.deepEqual(live.get('insomniac'), [['ann', 1]]);
  assert.deepEqual(live.get('salt'), [['ann', 1]]); // 7 lines at 7
  assert.deepEqual(live.get('midnight')[0], ['bob', 60, 86340]);
  assert.deepEqual(live.get('yoyo'), [['bob', 1]]);
  assert.deepEqual(live.get('lastword').map(([login]) => login), ['bob']);
  assert.ok(!live.has('monday')); // too few commits for a share
});

test('the balance between added and deleted shows the share, not the distance', () => {
  assert.deepEqual(ranking(numberRecords([commit('ann', '2026-01-01T10:00', 600, 400)]), 'tightrope'), [['ann', 10, 60]]);
  assert.deepEqual(ranking(numberRecords([commit('ann', '2026-01-01T10:00', 6, 4)]), 'tightrope'), []);
});

test('periods: who opens them, who closes them, and the current one is not over', () => {
  const commits = [commit('ann', '2026-01-05T10:00', 1), commit('bob', '2026-01-11T20:00', 1), commit('bob', '2026-01-13T10:00', 1), commit('ann', '2026-01-14T10:00', 1)];
  const records = periodRecords(commits, DEFAULT_PERIOD, at('2026-01-15T10:00'));
  assert.deepEqual(ranking(records, 'firstin'), [['ann', 1], ['bob', 1]]);
  assert.deepEqual(ranking(records, 'sunset'), [['bob', 1]]);
  assert.deepEqual(ranking(records, 'lastminute'), [['bob', 1]]);
  assert.deepEqual(openers(commits, DEFAULT_PERIOD).map((o) => [o.login, o.n]), [['ann', 1], ['bob', 2]]);
  assert.deepEqual(openers([...commits, commit('ann', '2028-01-01T10:00', 1)], DEFAULT_PERIOD), []); // too old to list them all
});

test('habits: lines that come back, files woken up, fires and copies', () => {
  const people = habits([
    commit('ann', '2026-01-01T10:00', 10), commit('bob', '2026-01-01T10:30', 1), commit('ann', '2026-01-03T10:00', 0, 4), commit('ann', '2026-01-20T10:00', 0, 5),
    commit('bob', '2026-03-01T10:00', 1), commit('bob', '2026-03-01T11:00', 3, 0, 'src/b.js'), commit('bob', '2026-03-01T12:00', 3, 0, 'tests/b.test.js'),
  ], (path) => path.split('/')[0]);
  const [ann, bob] = [people.get('ann'), people.get('bob')];
  assert.deepEqual([ann.boomerang, ann.fires, ann.copied, ann.folders.size], [4, 0, 0, 1]);
  assert.deepEqual([bob.fires, bob.revived, bob.copied, bob.tests, bob.widest, bob.parts.size], [1, 1, 1, 1, 2, 2]);
});

test('files: what is in the code today belongs to who wrote it', () => {
  const commits = [commit('ann', '2026-01-01T10:00', 90), commit('bob', '2026-01-02T10:00', 10), commit('bob', '2026-01-03T10:00', 50, 0, 'src/model/User.kt'), commit('bob', '2026-01-03T11:00', 70, 0, 'gone.js')];
  const code = {
    sources: { lines: new Map([['src/a.js', 100], ['src/model/User.kt', 50]]), uses: new Map([['src/a.js', 3]]) },
    histories: new Map([['src/a.js', { creator: 'ann', created: 5, authors: ['ann', 'bob'] }], ['src/model/User.kt', { creator: 'bob', created: 9, authors: ['bob'] }]]),
    screens: [{ screen: 'src/a.js', viewModel: null }],
  };
  const live = new Map(liveBadges({ commits, pulls: [], issues: [], code }, zonedClock('UTC'), () => false).map((b) => [b.id, b.ranking]));
  assert.deepEqual(live.get('modellines'), [['bob', 50]]);
  assert.deepEqual(live.get('landlord'), [['ann', 1], ['bob', 1]]);
  assert.deepEqual(live.get('gravity'), [['ann', 3]]);
  assert.deepEqual(live.get('dinosaur')[0], ['ann', 5]);
  assert.deepEqual(live.get('screens'), [['ann', 1]]);
  assert.deepEqual(live.get('nomad'), [['ann', 1], ['bob', 1]]);
});

const lines = async function* (text) { yield* text.split('\n'); };

test('the details of the commits are counted, never kept', async () => {
  const log = await parseMessages(lines('\x1eaaa Add it\n\nCo-authored-by: Bob <b@x>\x1f\n\nR100\told.js\tnew.js\nD\tgone.js\nM\tc.js\n\x1ebbb R2 is a message\x1f\n'));
  assert.deepEqual(log.get('aaa'), { message: 33, shared: 1, moved: 1, deleted: 1 });
  assert.deepEqual(log.get('bbb'), { message: 15, shared: 0, moved: 0, deleted: 0 });
  const patch = '\x1eaaa\n\ndiff --git a/a.kt b/a.kt\n--- a/a.kt\n+++ b/a.kt\n@@ -0,0 +1,3 @@\n+@Composable\n+\n+banana.navigate("sass")\n-old\ndiff --git a/a.md b/a.md\n--- a/a.md\n+++ b/a.md\n@@ -1 +1 @@\n+aaaa';
  assert.deepEqual((await parseLetters(lines(patch))).get('aaa'), { a: 7, s: 3, banana: 4, blank: 1, components: 1, routes: 1 });
  assert.equal(await parseLetters(lines(patch), 1), null);
  assert.deepEqual(ranking(detailRecords([{ sha: 'aaa', login: 'ann' }, { sha: 'zzz', login: 'bob' }], log), 'pair'), [['ann', 1]]);
});

const user = (login, type = 'User') => ({ __typename: type, login, avatarUrl: '' });
const review = (login, state, time, comments = 0) => ({ author: user(login), state, submittedAt: iso(time), comments: { totalCount: comments } });
const event = (type, time, more) => ({ __typename: type, createdAt: iso(time), ...more });
const node = (number, author, reviews, events = [], more = {}) => ({
  number, createdAt: iso('2026-01-01T00:00'), mergedAt: iso('2026-01-05T00:00'), closedAt: iso('2026-01-05T00:00'), isDraft: false, additions: 10, deletions: 100, author: user(author),
  commits: { totalCount: 1, nodes: [{ commit: { authoredDate: iso('2025-12-31T00:00') } }] }, reviews: { nodes: reviews }, switches: { nodes: events.filter((e) => /Draft|Ready/.test(e.__typename)) }, timelineItems: { nodes: events.filter((e) => !/Draft|Ready/.test(e.__typename)) }, ...more,
});

test('the facts of pull requests and issues make the records about reviews', async () => {
  const page = (nodes) => ({ repository: { items: { pageInfo: { hasNextPage: false, endCursor: null }, nodes } } });
  const gh = { hasToken: true, graphql: async (query) => page(query.includes('pullRequests(') ? [
    node(1, 'ann', [review('bot', 'COMMENTED', '2026-01-02T00:00'), review('bob', 'CHANGES_REQUESTED', '2026-01-03T12:00', 4), review('ann', 'COMMENTED', '2026-01-03T13:00', 2), review('bob', 'APPROVED', '2026-01-04T00:00')].map((r, i) => (i ? r : { ...r, author: user('bot', 'Bot') })),
      [event('ReviewRequestedEvent', '2026-01-03T11:00', { requestedReviewer: user('bob') }), event('LabeledEvent', '2026-01-01T02:00', { actor: user('ann') })]),
    node(2, 'bob', [review('ann', 'APPROVED', '2026-01-01T01:00')]),
  ] : [{ number: 3, createdAt: iso('2026-01-01T00:00'), closedAt: null, assigns: { nodes: [] }, timelineItems: { nodes: [event('LabeledEvent', '2026-01-01T01:00', { actor: user('bob') }), event('ReopenedEvent', '2026-01-02T00:00', { actor: user('ann') })] } }]) };
  const facts = await readItemFacts({ gh, repo: 'o/a', limits: { pulls: 100, issues: 100 }, seen: (u) => u.login });
  const records = [...pullRecords(facts.pulls), ...reviewRecords(facts.pulls, facts.issues)];
  assert.deepEqual(ranking(records, 'sauron'), [['bob', 2], ['ann', 1]]);
  assert.deepEqual(ranking(records, 'flawless'), [['bob', 1]]);
  assert.deepEqual(ranking(records, 'buddies'), [['ann', 3, 3, 'bob']]);
  assert.deepEqual(ranking(records, 'savior'), [['bob', 1]]);
  assert.deepEqual(ranking(records, 'flash'), [['bob', 3600]]);
  assert.deepEqual(ranking(records, 'narcissus'), [['ann', 2]]);
  assert.deepEqual(ranking(records, 'dejavu'), [['ann', 1]]);
  assert.deepEqual(ranking(records, 'wizard'), [['ann', 10], ['bob', 10]]);
  assert.deepEqual(ranking(records, 'slowburn')[0], ['ann', 5 * 86400]);

  const moments = fixedBadges({ commits: [], pulls: [], issues: [], facts }, { commits: false, pulls: true, issues: true });
  assert.deepEqual(moments.map((b) => `${b.id} ${b.login}`), ['firstcritic ann', 'baptism bob', 'pullbaptism ann']);
  const hidden = liveBadges({ commits: [], pulls: [], issues: [], facts }, zonedClock('UTC'), (login) => login === 'bob');
  assert.ok(!hidden.some((b) => b.id === 'buddies'));
  assert.equal(await readItemFacts({ gh: { hasToken: false } }), null);
  assert.equal(await readItemFacts({ gh: { hasToken: true, graphql: async () => { throw new Error('refused'); } }, repo: 'o/a', limits: { pulls: 1, issues: 1 } }), null);
});

test('GitHub accepts the queries', { skip: !process.env.GITHUB_TOKEN && 'needs GITHUB_TOKEN' }, async () => {
  const gh = createGitHub({ token: process.env.GITHUB_TOKEN });
  const facts = await readItemFacts({ gh, repo: 'cli/cli', limits: { pulls: 50, issues: 100 }, seen: (u) => u.login });
  assert.deepEqual([facts.pulls.length, facts.issues.length], [50, 100]);
});

test('times as a draft, and without anybody assigned', () => {
  const ready = (time) => event('ReadyForReviewEvent', time);
  const back = (time) => event('ConvertToDraftEvent', time);
  const pull = { createdAt: iso('2026-01-01T00:00'), closedAt: iso('2026-01-01T10:00'), isDraft: false };
  const open = at('2026-01-01T00:00');
  assert.deepEqual(draftSpans(pull, []), []);
  assert.deepEqual(draftSpans(pull, [ready('2026-01-01T01:00'), back('2026-01-01T09:00')]), [[open, open + 3600], [open + 9 * 3600, open + 10 * 3600]]);
  assert.deepEqual(draftSpans({ ...pull, isDraft: true, closedAt: null }, []), [[open, null]]);
  const assign = (type, login, time) => ({ ...event(type, time), assignee: { login } });
  const nodes = [assign('AssignedEvent', 'ann', '2026-01-01T01:00'), assign('AssignedEvent', 'bob', '2026-01-01T02:00'), assign('UnassignedEvent', 'ann', '2026-01-01T03:00'), assign('UnassignedEvent', 'bob', '2026-01-01T04:00'),
    assign('AssignedEvent', 'ann', '2026-01-01T11:00')];
  assert.deepEqual(unassignedSpans({ ...pull, assigns: { nodes } }), [[open, open + 3600], [open + 4 * 3600, open + 10 * 3600]], 'nothing counts once it is closed');
});

test('titles: long, short and shouted', () => {
  const pulls = ['Fix', 'Fix', 'STOP it now'].map((title) => ({ login: 'ann', title }));
  const records = titleRecords(pulls, [{ login: 'bob', title: 'The API' }]);
  assert.deepEqual(ranking(records, 'novelist'), [['ann', 6]]);
  assert.deepEqual(ranking(records, 'capslock'), [['ann', 1]]);
});

test('first conflict and first screen', () => {
  const merges = [{ login: 'ann', time: 1, subject: "Merge branch 'feature' into main" }, { login: 'bob', time: 2, subject: "Merge remote-tracking branch 'origin/main' into feature" }];
  const ids = fixedBadges({ commits: [commit('ann', '2026-01-01T10:00', 1)], pulls: [], issues: [], merges, screens: [{ login: 'bob', t: 4 }, { login: 'ann', t: 3 }] }, { commits: true, pulls: true, issues: true }).map((b) => `${b.id}${b.n || ''} ${b.login}`);
  assert.deepEqual(ids, ['firstconflict bob', 'firstscreen ann', 'founder ann', 'linejubilee1 ann']);
});

test('every record and moment has its texts, once', () => {
  assert.equal(Object.keys(LIVE).length, FAMILIES.reduce((n, [, records]) => n + Object.keys(records).length, 0));
  for (const [id, [icon, name, rule, unit]] of Object.entries(LIVE)) assert.ok(icon && name && rule && UNITS[unit], id);
  assert.equal(new Set(Object.values(LIVE).map(([, name]) => name)).size, Object.keys(LIVE).length);
  for (const id of ['firstcritic', 'firstconflict', 'baptism', 'pullbaptism', 'firstscreen', 'opener']) assert.ok(FIXED[id], id);
  assert.deepEqual([UNITS.clock(50700), UNITS.instant(86354), UNITS.percent(69)], ['14:05', '23:59:14', '69%']);
});
