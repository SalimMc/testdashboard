/**
 * @file Tests of the pure helpers of the section analyzers (scripts/analyzers/).
 */

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { weekdayHourMatrix } from '../scripts/analyzers/repo/activity.js';
import { focusFolder } from '../scripts/lib/sources.js';
import { totalsByPerson } from '../scripts/analyzers/repo/contributors.js';
import { readersFor } from '../scripts/analyzers/repo/data-model.js';
import { assetCategories, engineOf } from '../scripts/analyzers/repo/game.js';
import { summarizeNotebook } from '../scripts/analyzers/repo/notebooks.js';
import { medianHoursToMerge } from '../scripts/analyzers/repo/pull-requests.js';
import { classifyUiFile, featureOf, findScreenUnits } from '../scripts/analyzers/repo/screens.js';
import { daysFromEvents, streaks } from '../scripts/analyzers/user/contributions.js';
import { languagesByRepos } from '../scripts/analyzers/user/languages.js';
import { repoTotals } from '../scripts/analyzers/user/profile.js';
import { createdPerYear } from '../scripts/analyzers/user/repositories.js';
import { countLines } from '../scripts/lib/sources.js';

test('totalsByPerson skips merges and counts PRs and issues', () => {
  const commits = [{ login: 'a', merge: false, add: 5, del: 1, time: 20 }, { login: 'a', merge: true, add: 0, del: 0, time: 30 }, { login: 'a', merge: false, add: 1, del: 0, time: 10 }];
  const rows = totalsByPerson(commits, [{ login: 'a', merged_at: 'x' }, { login: 'b' }, { login: null }], [{ login: 'b', state: 'closed', assignees: [{ login: 'a' }] }]);
  assert.deepEqual(rows.get('a'), {
    login: 'a', commits: 2, merges: 1, add: 6, del: 1, first: 10, last: 20, prsOpened: 1, prsMerged: 1, prsOpen: 0, issuesOpened: 0, issuesSolved: 1,
  });
  assert.equal(rows.get('b').issuesOpened, 1);
});

test('weekdayHourMatrix uses the time zone', () => {
  const grid = weekdayHourMatrix([Date.UTC(2026, 0, 5, 23) / 1000], 'Asia/Tokyo'); // Monday 23:00 UTC = Tuesday 08:00 in Tokyo
  assert.equal(grid[1][8], 1);
  assert.equal(grid.flat().reduce((a, b) => a + b), 1);
});

test('the median time to merge leaves out what is not merged', () => {
  assert.equal(medianHoursToMerge([{ created_at: '2026-01-01T00:00:00Z', merged_at: '2026-01-01T06:00:00Z' }, { created_at: '2026-01-01T00:00:00Z' }]), 6);
  assert.equal(medianHoursToMerge([]), null);
});

test('countLines and the focus folder', () => {
  assert.equal(countLines(''), 0);
  assert.equal(countLines('a\nb'), 2);
  assert.equal(countLines('a\nb\n'), 2);
  const lines = new Map([['app/src/main/java/com/x/ui/A.kt', 90], ['app/src/main/java/com/x/data/B.kt', 90], ['build.gradle', 5]]);
  assert.equal(focusFolder(lines), 'app/src/main/java/com/x/');
  assert.equal(focusFolder(new Map([['a/x.js', 50], ['b/y.js', 50]])), '');
});

test('screens: classification, features and units', () => {
  assert.deepEqual(classifyUiFile('ui/task/CreateTaskScreen.kt'), { key: 'CreateTask', role: 'screen', kind: 'Screen' });
  assert.deepEqual(classifyUiFile('ui/task/CreateTaskViewModel.kt'), { key: 'CreateTask', role: 'viewModel', kind: 'ViewModel' });
  assert.equal(classifyUiFile('App/ContentView.swift').kind, 'View');
  assert.equal(classifyUiFile('App/LoginViewController.swift').kind, 'ViewController');
  assert.equal(classifyUiFile('src/View.swift'), null);
  assert.equal(classifyUiFile('web/ContentView.tsx'), null);
  assert.equal(featureOf('app/src/main/java/x/ui/map/pins/PinScreen.kt'), 'map');
  assert.equal(featureOf('lib/pages/HomePage.dart'), 'pages');
  const units = findScreenUnits(['x/ui/task/CreateTaskScreen.kt', 'x/ui/task/CreateTaskViewModel.kt', 'x/ui/auth/LoginFragment.kt',
    'x/ui/map/MapViewModel.kt', 'test/x/CreateTaskScreenTest.kt']);
  assert.deepEqual(units.map((u) => [u.feature, u.key, Boolean(u.screen), Boolean(u.viewModel), u.tests.length]),
    [['auth', 'Login', true, false, 0], ['map', 'Map', false, true, 0], ['task', 'CreateTask', true, true, 1]]);
});

test('data model readers are picked by extension', () => {
  assert.equal(readersFor('prisma/schema.prisma')[0].name, 'prismaModels');
  assert.equal(readersFor('db/init.sql')[0].name, 'sqlTables');
  assert.deepEqual(readersFor('README.md'), []);
});

test('game helpers', () => {
  assert.equal(engineOf({ reasons: ['Godot project', 'scene files'], frameworks: [] }), 'Godot');
  assert.equal(engineOf({ reasons: ['game library'], frameworks: ['libGDX'] }), 'libGDX');
  assert.equal(engineOf(null), null);
  const sizes = { 'a.png': 10, 'b.PNG': 5, 'c.wav': 7 };
  assert.deepEqual(assetCategories(['a.png', 'b.PNG', 'c.wav', 'd.kt'], (p) => sizes[p]), [{ category: 'Images', files: 2, bytes: 15 }, { category: 'Audio', files: 1, bytes: 7 }]);
});

test('summarizeNotebook counts cells and survives broken JSON', () => {
  const nb = JSON.stringify({ cells: [{ cell_type: 'code', outputs: [1, 2] }, { cell_type: 'markdown' }], metadata: { kernelspec: { display_name: 'Python 3' } } });
  assert.deepEqual(summarizeNotebook(nb), { cells: 2, code: 1, markdown: 1, outputs: 2, kernel: 'Python 3' });
  assert.equal(summarizeNotebook('{oops'), null);
});

test('user helpers: totals, years, languages, streaks, events', () => {
  const repos = [{ stars: 3, forks: 1, fork: false, archived: true, language: 'Go', created: '2024-02-01' }, { stars: 1, forks: 0, fork: true, archived: false, language: 'Go', created: '2026-01-01' }];
  assert.deepEqual(repoTotals(repos), { stars: 4, forks: 1, sources: 1, forked: 1, archived: 1 });
  assert.deepEqual(createdPerYear(repos), { years: ['2024', '2025', '2026'], counts: [1, 0, 1] });
  assert.deepEqual(languagesByRepos(repos), [{ language: 'Go', repos: 2, stars: 4 }]);
  assert.deepEqual(streaks([['d1', 1], ['d2', 2], ['d3', 0], ['d4', 1]]), { longest: 2, current: 1 });
  assert.deepEqual(streaks([['d1', 0], ['d2', 2], ['d3', 1], ['d4', 0]]), { longest: 2, current: 2 }, 'today is not over');
  assert.deepEqual(streaks([]), { longest: 0, current: 0 });
  const days = daysFromEvents([{ created_at: '2026-01-03T10:00:00Z', type: 'PushEvent', payload: { size: 3 } }, { created_at: '2026-01-01T10:00:00Z', type: 'IssuesEvent' }]);
  assert.deepEqual(days, [['2026-01-01', 1], ['2026-01-02', 0], ['2026-01-03', 3]]);
});
