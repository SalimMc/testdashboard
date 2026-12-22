/**
 * @file Tests of the filters of the sections: the items the page counts again (site/js/shared/item-*.js), the versions of a section
 * written by the build (scripts/lib/scopes.js), and what the renderers do with both.
 */

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { snapshot } from '../scripts/analyzers/repo/trends.js';
import { screensPerDay, dailySeries } from '../scripts/lib/daily.js';
import { buildViews, scopesOf } from '../scripts/lib/scopes.js';
import { periodNumbers } from '../scripts/lib/period-details.js';
import { filterBar, filtersText } from '../site/js/core/filters.js';
import { paceOf } from '../site/js/sections/activity.js';
import { filteredPeriod } from '../site/js/sections/activity-period.js';
import { filterIssues, issuesPerPerson } from '../site/js/sections/issues.js';
import { filterPulls } from '../site/js/sections/pull-requests.js';
import { chartsOf } from '../site/js/sections/trends-daily.js';
import { isTheirIssue, packItems, unpackItems } from '../site/js/shared/item-rows.js';
import { countPerDay, countPerName, isCut, issueNumbers, pullNumbers } from '../site/js/shared/item-stats.js';
import { viewKey, viewOf } from '../site/js/shared/views.js';

const DAY = 86400;
const at = (day) => Date.parse(`${day}T12:00:00Z`) / 1000;
const item = (login, repo, state, created, closed = null, people = [], labels = []) => ({ login, repo, state, created: at(created), closed: closed && at(closed), updated: closed ? null : at(created), people, labels });

test('items survive packing, also without a repository or an author', () => {
  const items = [item('ann', 'o/a', 'merged', '2026-01-01', '2026-01-02', ['bob'], ['bug', 'ui']), item(null, undefined, 'open', '2026-01-03')];
  assert.deepEqual(unpackItems(JSON.parse(JSON.stringify(packItems(items)))), items);
});

test('numbers of pull requests and issues', () => {
  const pulls = [item('ann', 'o/a', 'merged', '2026-01-01', '2026-01-02'), item('ann', 'o/a', 'draft', '2026-01-01'), item('bob', 'o/a', 'open', '2026-01-01'), item('bob', 'o/a', 'closed', '2026-01-01', '2026-01-09')];
  assert.deepEqual(pullNumbers(pulls), { open: 2, draft: 1, merged: 1, closedUnmerged: 1, medianHoursToMerge: 24 });
  assert.equal(pullNumbers([]).medianHoursToMerge, null);
  const issues = [item('ann', 'o/a', 'completed', '2026-01-01', '2026-01-03', [], ['bug']), item('ann', 'o/a', 'not_planned', '2026-01-01', '2026-01-02'), item('ann', 'o/a', 'open', '2026-01-01', null, [], ['bug', 'ui'])];
  assert.deepEqual(issueNumbers(issues), { open: 1, completed: 1, notPlanned: 1, medianDaysToClose: 1.5 });
  assert.deepEqual(countPerName(issues, (i) => i.labels), [{ name: 'bug', open: 1, total: 2 }, { name: 'ui', open: 1, total: 1 }]);
});

test('counts per day go up to today, over a year at most', () => {
  assert.deepEqual(countPerDay({ a: [at('2026-01-01')], b: [at('2026-01-02'), at('2026-01-02')] }, at('2026-01-03')), { days: ['2026-01-01', '2026-01-02', '2026-01-03'], a: [1, 0, 0], b: [0, 2, 0] });
  assert.equal(countPerDay({ a: [0] }, at('2026-01-03')).days.length, 366);
  assert.deepEqual([isCut([0], at('2026-01-03')), isCut([at('2026-01-01')], at('2026-01-03'))], [true, false]);
  assert.deepEqual(countPerDay({ a: [] }, at('2026-01-03')), { days: ['2026-01-03'], a: [0] });
});

test('an issue is theirs when they are assigned, or opened it and nobody is', () => {
  assert.deepEqual([{ login: 'bob', people: ['ann'] }, { login: 'ann', people: [] }, { login: 'ann', people: ['bob'] }].map((i) => isTheirIssue(i, 'ann')), [true, true, false]);
});

const commit = (login, repo) => ({ login, repo });
const hidden = (login) => login === 'ci';
const group = (owner) => {
  const part = (repo) => ({ repo, ctx: { repo, kind: 'repo', history: [repo], hidden } });
  return {
    kind: 'group', owner, hidden, parts: [part('o/a'), part('o/b')], itemFacts: async () => null,
    commits: async () => [commit('ann', 'o/a'), commit('bob', 'o/a')], pulls: async () => [commit('ann', 'o/b')],
    issues: async () => [{ login: 'bob', repo: 'o/a', assignees: [{ login: 'ann' }] }, { login: 'ann', repo: 'o/a', assignees: [{ login: 'bob' }] }, { login: 'ann', repo: 'o/b', assignees: [{ login: 'ci' }] }],
  };
};

test('scopes: each repository, the person, and both', async () => {
  const scopes = new Map(scopesOf(group('ann')).map((s) => [s.key, s.ctx]));
  assert.deepEqual([...scopes.keys()], ['o/a', 'o/b', 'mine', 'o/a|mine', 'o/b|mine']);
  assert.equal((await scopes.get('o/a').commits()).length, 2);
  assert.deepEqual(scopes.get('o/a').history, ['o/a'], 'the snapshots of the repository itself');
  assert.equal((await scopes.get('mine').commits()).length, 1);
  assert.deepEqual((await scopes.get('mine').issues()).map((i) => i.login), ['bob', 'ann'], 'the one assigned to them, and theirs that only a hidden bot has');
  assert.deepEqual([(await scopes.get('o/b|mine').pulls()).length, scopes.get('o/b|mine').mine, scopes.get('o/b|mine').base.repo], [1, true, 'o/b']);
  assert.deepEqual(scopesOf(group()).map((s) => s.key), ['o/a', 'o/b'], 'no "mine" without a person');
  assert.deepEqual(scopesOf({ kind: 'repo' }), []);
});

test('the numbers of the trends leave out hidden bots, like their charts', async () => {
  const open = (login) => ({ login, state: 'open' });
  assert.deepEqual(await snapshot({ mine: true, hidden, commits: async () => [], pulls: async () => [open('ann'), open('ci')], issues: async () => [open('ann')] }), { openPulls: 1, openIssues: 1 });
});

test('views: the empty ones are left out, and read back by their filters', async () => {
  const views = await buildViews({ ...group('ann'), pulls: async () => [], issues: async () => [] }, async (scope) => (await scope.commits()).length);
  assert.deepEqual(views, { 'o/a': 2, mine: 1, 'o/a|mine': 1 });
  assert.equal(viewKey({}), '');
  assert.equal(viewOf({ views }, { repo: 'o/a', mine: true }), 1);
  assert.equal(viewOf({ views }, { repo: 'o/b', mine: false }), null);
  const data = { views };
  assert.equal(viewOf(data, { repo: '', mine: false }), data);
});

test('a filtered period: numbers of the view, lists of the whole period', () => {
  const whole = { start: '2026-01-05', commits: 9, merged: [{ login: 'ann', repo: 'o/a' }, { login: 'bob', repo: 'o/a' }], solved: [{ login: 'bob', repo: 'o/a', people: ['ann'] }], screens: [{ login: 'bob', repo: 'o/a' }] };
  const data = { periods: [whole], views: { mine: { periods: periodNumbers([{ start: '2026-01-05', commits: 4, merged: [] }, { start: '2026-01-12', commits: 0 }]) } } };
  assert.equal(data.views.mine.periods.length, 1);
  assert.equal(filteredPeriod(whole, data, {}, 'ann'), whole);
  const mine = filteredPeriod(whole, data, { mine: true }, 'ann');
  assert.deepEqual([mine.commits, mine.merged.length, mine.solved.length, mine.screens.length], [4, 1, 1, 0]);
  assert.equal(filteredPeriod(whole, data, { repo: 'o/b' }, 'ann').commits, 0, 'nothing happened there');
});

test('the pace compares full periods only', () => {
  const pace = paceOf({ commits: [1, 1, 1, 1, 2, 2, 2, 2, 50], activeDays: 10, since: 0 }, 20 * DAY);
  assert.deepEqual(pace, { total: 62, perDay: 6.2, share: 50, latest: 8, change: 4 });
  assert.deepEqual([paceOf({ commits: [3], activeDays: 1, since: 0 }, 10).latest, paceOf({ commits: [1, 1, 1, 1, 1], activeDays: 1, since: 0 }, 10).change], [null, null]);
});

test('every filter of the pull requests applies to all of the section', () => {
  const now = Date.now();
  const iso = (days) => new Date(now - days * DAY * 1000).toISOString();
  const all = [item('ann', 'o/a', 'merged', '2026-01-01', '2026-01-02', ['bob']), item('bob', 'o/b', 'open', '2026-01-01')];
  const done = { repo: 'o/a', add: 1, del: 0 };
  const data = { open: [{ login: 'bob', repo: 'o/b', people: [], updated: iso(9) }], board: {
    staleDays: 3, cards: [{ login: 'bob', repo: 'o/b', reviewers: [], people: ['ann'], updated: iso(9) }, { login: 'ann', repo: 'o/a', reviewers: [], people: [], updated: iso(1) }],
    reviewed: [{ login: 'bob', author: 'ann', reviewers: ['bob'], ...done }], merged: [{ login: 'ann', author: 'ann', reviewers: ['bob'], ...done }] } };
  const sizes = (filters) => {
    const { items, open, board } = filterPulls(data, all, filters, 'ann');
    return [items.length, open.length, board.cards.length, board.reviewed.length, board.merged.length];
  };
  assert.deepEqual(sizes({}), [2, 1, 2, 1, 1]);
  assert.deepEqual(sizes({ mine: true }), [1, 0, 1, 0, 1], 'a review belongs to who wrote it');
  assert.deepEqual(sizes({ repo: 'o/b' }), [1, 1, 1, 0, 0]);
  assert.deepEqual(sizes({ author: 'ann' }), [1, 0, 1, 1, 1]);
  assert.deepEqual(sizes({ reviewer: 'bob' }), [1, 0, 0, 1, 1]);
  assert.deepEqual(sizes({ reviewer: 'ann' }), [0, 0, 1, 0, 0], 'also when their review was dismissed');
  assert.deepEqual(sizes({ stale: true }), [1, 1, 1, 0, 0]);
});

test('issues of a person, and who has what to do', () => {
  const open = [{ login: 'bob', assignees: ['ann', 'bob'], repo: 'o/a' }, { login: 'ann', assignees: [], repo: 'o/a' }, { login: 'ann', assignees: ['bob'], repo: 'o/b' }];
  const data = { open, solved: [{ login: 'bob', people: ['ann'], repo: 'o/b' }] };
  const mine = filterIssues(data, [], '', ['ann']);
  assert.deepEqual([mine.open.length, mine.solved.length], [2, 1]);
  assert.deepEqual(issuesPerPerson(mine, ['ann']).map((p) => [p.login, p.assigned.length, p.solved.length]), [['ann', 1, 1]]);
  assert.deepEqual(issuesPerPerson(filterIssues(data, [], 'o/b', []), []).map((p) => p.login), ['ann', 'bob']);
});

test('the bar: no "only mine" without a person, no repository without a choice', () => {
  const page = { repos: ['o/a', 'o/b'], people: { ann: { name: 'Ann' } } };
  assert.equal(filterBar({ repos: ['o/a'], people: {} }), '');
  assert.ok(!filterBar(page).includes('filter-mine'));
  assert.match(filterBar({ ...page, owner: 'ann' }), /filter-repo.*filter-mine/s);
  assert.equal(filtersText({ repo: 'o/a', mine: true }, { ...page, owner: 'ann' }), 'a · Ann');
});

test('open items and screens per day: what GitHub did not say is left out', () => {
  const api = { number: 1, created_at: '2026-01-01T00:00:00Z', closed_at: null };
  const base = { commits: [], pulls: [api], issues: [api], lines: null, isSource: () => true };
  const known = { pulls: [{ number: 1, drafts: [[at('2026-01-01'), at('2026-01-02')]] }, { number: 9, drafts: [[0, null]] }], issues: [{ number: 1, unassigned: [[at('2026-01-02'), null]] }] };
  const daily = dailySeries({ ...base, facts: known }, at('2026-01-03'));
  assert.deepEqual([daily.open, daily.openIssues, daily.drafts, daily.unassigned], [[1, 1, 1], [1, 1, 1], [1, 0, 0], [0, 1, 1]]);
  assert.deepEqual(chartsOf(dailySeries(base, at('2026-01-03'))).map((c) => [c.id, c.lines.length]), [['open', 2], ['lines', 2], ['commits', 1], ['pulls', 2]]);
  const now = at('2026-01-02');
  const days = [{ end: at('2026-01-01') + DAY / 2 }, { end: at('2026-01-02') + DAY / 2 }];
  const screen = [{ status: 'in-dev', from: at('2026-01-01'), to: at('2026-01-02') - 60 }, { status: 'developed', from: at('2026-01-02') - 60, to: now }];
  assert.deepEqual(screensPerDay([screen], days, now), { planned: [0, 0], 'in-dev': [1, 0], developed: [0, 1], finalized: [0, 0] });
});
