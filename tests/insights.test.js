/**
 * @file Estimates made from the sources and the commits: who uses a file, hotspots, and effort of a review.
 */

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { fileActivity, ownersOf, percentile, rankHotspots } from '../scripts/lib/hotspots.js';
import { countUses } from '../scripts/lib/references.js';
import { lineWeight, reviewEffort } from '../scripts/lib/review-effort.js';
import { countLines, isSourcePath } from '../scripts/lib/sources.js';

const DAY = 86400;
const NOW = 100 * DAY;

test('uses: imports are followed to the nearest file of that name', () => {
  const uses = countUses(new Map(Object.entries({
    'app/main.js': "import { a } from './util.js';\nimport b from './lib/index.js';",
    'app/page.js': "const x = require('./util');",
    'app/util.js': '', 'other/util.js': '', 'app/lib/index.js': '',
    'notes/main.tex': '\\input{macros}', 'notes/macros.tex': '',
    'srv/app.py': 'from srv.db import connect\nimport srv.mail', 'srv/db.py': '', 'srv/mail.py': '', 'cmd/run.go': 'import "fmt"',
  })));
  assert.equal(uses.get('app/util.js'), 2);
  assert.equal(uses.get('other/util.js'), 0);
  assert.equal(uses.get('app/lib/index.js'), 1);
  assert.equal(uses.get('notes/macros.tex'), 1);
  assert.deepEqual([uses.get('srv/db.py'), uses.get('srv/mail.py')], [1, 1]);
  assert.equal(uses.has('cmd/run.go'), false, 'no signal for Go');
});

test('uses: a class named in another file counts once per file, and not in the files left out', () => {
  const texts = new Map(Object.entries({
    'a/Repo.kt': 'class Repo', 'a/Screen.kt': 'val r = Repo(); Repo()', 'b/RepoTest.kt': 'Repo()',
  }));
  assert.equal(countUses(texts).get('a/Repo.kt'), 2);
  assert.equal(countUses(texts, (p) => !p.includes('Test')).get('a/Repo.kt'), 1);
});

test('sources: lines and which files count', () => {
  assert.deepEqual(['', 'a', 'a\n', 'a\nb'].map(countLines), [0, 1, 1, 2]);
  assert.deepEqual(['src/a.js', 'node_modules/x/a.js', 'n.ipynb', 'logo.png'].map(isSourcePath), [true, false, false, false]);
});

test('hotspots: a change weighs less as it gets older, merges and deleted files are left out', () => {
  const change = (time, add, login = 'ann', merge = false) => ({ login, time, merge, files: [{ path: 'a.js', add, del: 0 }, { path: 'gone.js', add: 5, del: 5 }] });
  const activity = fileActivity([change(NOW, 3), change(NOW - 30 * DAY, 3, 'bob'), change(NOW, 900, 'bob', true)], new Set(['a.js']), NOW);
  assert.deepEqual([...activity.keys()], ['a.js']);
  const a = activity.get('a.js');
  assert.equal(a.commits, 2);
  assert.equal(a.heat, 3); // log2(1 + 3) + half of it
  assert.deepEqual(ownersOf(a.added), [{ login: 'ann', share: 50 }, { login: 'bob', share: 50 }]);
});

test('hotspots: ranks are compared, tests are scored apart and unknown uses change nothing', () => {
  assert.deepEqual([1, 5, 5, 9].map(percentile([1, 5, 5, 9])), [12.5, 50, 50, 87.5]);
  const entry = (heat) => ({ commits: 1, last: NOW, heat, added: new Map([['ann', 1]]) });
  const input = {
    activity: new Map([['big.js', entry(9)], ['mid.js', entry(5)], ['small.js', entry(1)], ['a.test.js', entry(99)]]),
    lines: new Map([['big.js', 900], ['mid.js', 90], ['small.js', 9], ['a.test.js', 10]]),
    uses: new Map([['big.js', 4], ['mid.js', 2], ['small.js', 0]]), isTest: (p) => p.includes('.test.'),
  };
  const files = rankHotspots(input).filter((f) => !f.test);
  assert.deepEqual(files.map((f) => [f.path, f.score]), [['big.js', 83], ['mid.js', 50], ['small.js', 17]]);
  assert.deepEqual(rankHotspots({ ...input, uses: new Map() }).filter((f) => !f.test).map((f) => [f.score, f.uses]), [[83, null], [50, null], [17, null]]);
});

test('review effort: size, spread and sensitive files; generated files weigh nothing', () => {
  const level = (files, totals = { add: 0, del: 0, files: files.length }) => reviewEffort(files, totals).level;
  const file = (path, add, del = 0) => ({ path, add, del });
  assert.equal(level([file('src/a.js', 20)]), 'easy');
  assert.equal(level([file('src/a.js', 200)]), 'medium');
  assert.equal(level([file('src/a.js', 400)]), 'hard');
  assert.equal(level([file('src/a.js', 5), file('node_modules/x.js', 9000)]), 'easy');
  assert.equal(level([file('src/a.js', 60)]), 'easy');
  assert.deepEqual(reviewEffort([file('src/auth/a.js', 60)], { add: 60, del: 0, files: 1 }), { level: 'medium', lines: 60, folders: 1, sensitive: true });
  assert.equal(level([], { add: 2000, del: 10, files: 30 }), 'hard', 'only the totals are known');
  assert.ok(lineWeight('src/a.js') > lineWeight('src/a.test.js') && lineWeight('src/a.test.js') > lineWeight('README.md'));
});
