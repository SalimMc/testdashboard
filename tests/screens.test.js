/**
 * @file Tests of the progress of the screens: issues and pull requests about them, statuses now and in the past, filters.
 */

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { withPulls } from '../scripts/analyzers/repo/screens.js';
import { issuesOfScreens, missingAt, plannedScreens, statusAt, statusPeriods } from '../scripts/lib/screen-status.js';
import { screenCard } from '../site/js/sections/screen-card.js';
import { ticks, timeline } from '../site/js/sections/screen-timeline.js';
import { filterUnits } from '../site/js/sections/screens.js';

const DAY = 86400;
const at = (day) => Date.parse('2026-01-01T00:00:00Z') / 1000 + day * DAY;
const iso = (day) => new Date(at(day) * 1000).toISOString();
const issue = (number, title, opened = 0, closed) => ({ number, title, state: closed == null ? 'open' : 'closed', created_at: iso(opened), closed_at: closed == null ? null : iso(closed) });
const file = (path, created, last = created) => ({ path, lines: 3, creator: 'ann', created: at(created), lastAuthor: 'bob', lastModified: at(last), commits: 2, people: ['ann', 'bob'] });
const unit = { key: 'Login', feature: 'auth', kind: 'Screen', screen: file('a/LoginScreen.kt', 2), viewModel: file('a/LoginViewModel.kt', 4, 10), needsViewModel: true, tested: at(6), issues: [issue(1, 'Login', 0, 8)] };

test('an issue belongs to the screens its title names, the most precise one first', () => {
  const issues = [issue(1, 'Fix the event details'), issue(2, 'Add an Event screen'), issue(3, 'Map the data'), issue(4, 'Open the map screen')];
  const numbers = [...issuesOfScreens(['Event', 'EventDetails', 'Map'], issues)].map(([key, list]) => [key, list.map((i) => i.number)]);
  assert.deepEqual(numbers, [['Event', [2]], ['EventDetails', [1]], ['Map', [4]]]);
});

test('screens that only exist in an open issue are planned', () => {
  const issues = [issue(1, 'Implement the Saved events screen', 0), issue(2, 'Polish the login screen', 0), issue(3, 'Check that every screen works', 0), issue(4, 'Build the Old thing screen', 0, 1)];
  assert.deepEqual(plannedScreens([{ key: 'Login', feature: 'event' }], issues).map((u) => [u.key, u.feature, u.issues.length]), [['SavedEvents', 'event', 1]]);
  assert.deepEqual(plannedScreens([], [{ title: 'Fix the bug on the home page', state: 'open' }]), []); // it exists already
});

test('the status follows the files, the issues and the tests over time', () => {
  assert.deepEqual([0, 2, 5, 9, 30].map((day) => statusAt(unit, at(day))), ['planned', 'in-dev', 'in-dev', 'developed', 'finalized']);
  assert.equal(statusAt(unit, at(-1)), null);
  assert.deepEqual(missingAt(unit, at(3)), ['viewModel', 'issues']);
  assert.deepEqual(statusPeriods(unit, at(30)).map((p) => [p.status, (p.from - at(0)) / DAY, (p.to - at(0)) / DAY]),
    [['planned', 0, 2], ['in-dev', 2, 8], ['developed', 8, 24], ['finalized', 24, 30]]);
  assert.equal(statusAt({ ...unit, tested: null }, at(30)), 'developed');
  assert.equal(statusAt({ ...unit, viewModel: null, needsViewModel: false }, at(30)), 'finalized');
  assert.equal(statusAt({ ...unit, screen: { ...unit.screen, inPull: 5 } }, at(30)), 'in-dev');
});

test('open pull requests add the files that are not merged yet', () => {
  const pull = { number: 7, login: 'cid', created_at: iso(1) };
  const files = ['ui/auth/LoginViewModel.kt', 'ui/auth/SignUpScreen.kt'].map((filename) => ({ filename, additions: 12 }));
  const [login, signUp] = withPulls([{ key: 'Login', screen: unit.screen, viewModel: null, pulls: [] }], [{ pull, files }]);
  assert.deepEqual([login.viewModel.inPull, login.viewModel.creator, login.screen.inPull, login.pulls], [7, 'cid', undefined, [7]]);
  assert.deepEqual([signUp.feature, signUp.screen.lines, signUp.viewModel], ['auth', 12, null]);
});

test('screens are filtered, drawn as cards and on a timeline', () => {
  const shown = { ...unit, status: 'in-dev', missing: ['issues'], periods: statusPeriods(unit, at(30)), tests: { ui: [], unit: ['t/LoginTest.kt'] }, issues: [{ n: 3, title: '<b>Bug</b>', people: ['bob'], labels: [] }], asked: at(0), pulls: [9] };
  const units = [shown, { ...shown, key: 'Map', feature: 'map', status: 'developed', issues: [], screen: null }];
  const keys = (by) => filterUnits(units, by).map((u) => u.key);
  assert.deepEqual([keys({}), keys({ query: 'logins' }), keys({ feature: 'map' }), keys({ status: 'developed' }), keys({ issues: true }), keys({ author: 'bob' })], [['Login', 'Map'], ['Login'], ['Map'], ['Map'], ['Login'], []]);
  const page = { target: { repo: 'o/a' }, people: {}, branches: {} };
  const html = screenCard(shown, page);
  assert.ok(html.includes('status-in-dev') && html.includes('&lt;b&gt;Bug') && !html.includes('<b>Bug') && html.includes('PR #9'));
  assert.equal(timeline(units).match(/class="tl-name"/g).length, 2);
  assert.equal(ticks(at(0), at(300)).length <= 9, true);
});
