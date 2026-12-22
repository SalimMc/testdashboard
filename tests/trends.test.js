/**
 * @file Tests of the history kept between builds (scripts/lib/snapshots.js), of the rebuilt weekly series
 * (scripts/lib/trends.js) and of the Trends renderer's pure helpers.
 */

import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { MAX_SNAPSHOTS, mergeSnapshot, parseHistory, readHistoryFile, sameTarget, writeHistoryFile } from '../scripts/lib/snapshots.js';
import { cumulativePerPeriod, distinctPerPeriod, linesPerPeriod, MAX_PERIODS, openPerPeriod, periodGrid } from '../scripts/lib/trends.js';
import { unix } from '../scripts/lib/time.js';
import { changeText, referenceSnapshot } from '../site/js/sections/trends.js';
import { isSourcePath } from '../scripts/lib/sources.js';

const repo = { kind: 'repo', repo: 'o/app' };
const file = (snapshots, target = repo) => JSON.stringify({ version: 1, target, snapshots });

const NOTHING = { snapshots: [], repos: {}, achievements: null };

test('parseHistory keeps valid snapshots of the same target, sorted', () => {
  assert.deepEqual(parseHistory(file([{ day: '2026-02-01', stars: 2 }, { day: 'bad' }, { day: '2026-01-01', stars: 1 }]), repo).snapshots.map((s) => s.day), ['2026-01-01', '2026-02-01']);
  assert.deepEqual(parseHistory(file([{ day: '2026-01-01' }]), { kind: 'repo', repo: 'O/APP' }).snapshots.length, 1); // names are case-insensitive
  assert.deepEqual(parseHistory(file([{ day: '2026-01-01' }], { kind: 'repo', repo: 'o/other' }), repo), NOTHING);
  assert.deepEqual(parseHistory('{not json', repo), NOTHING);
  assert.deepEqual(parseHistory(null, repo), NOTHING);
  assert.ok(!sameTarget(repo, { kind: 'user', login: 'o/app' }));
});

test('mergeSnapshot replaces the same day and caps the list', () => {
  const merged = mergeSnapshot([{ day: '2026-01-01', v: 1 }, { day: '2026-01-02', v: 2 }], { day: '2026-01-02', v: 3 });
  assert.deepEqual(merged, [{ day: '2026-01-01', v: 1 }, { day: '2026-01-02', v: 3 }]);
  const many = Array.from({ length: MAX_SNAPSHOTS }, (_, i) => ({ day: new Date(Date.UTC(2020, 0, 1 + i)).toISOString().slice(0, 10) }));
  const capped = mergeSnapshot(many, { day: '2030-01-01' });
  assert.equal(capped.length, MAX_SNAPSHOTS);
  assert.equal(capped.at(-1).day, '2030-01-01');
  assert.equal(capped[0].day, '2020-01-02');
});

test('history files round-trip', () => {
  const f = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'hist-')), 'sub', 'history.json');
  assert.deepEqual(readHistoryFile(f, repo), NOTHING);
  const history = { snapshots: [{ day: '2026-01-01', stars: 4 }], repos: { 'o/b': [{ day: '2026-01-01', stars: 1 }] }, achievements: { login: 'ann', days: { 'commits:0': '2026-01-01' } } };
  writeHistoryFile(f, repo, { ...history, achievements: { login: 'ann', days: { ...history.achievements.days, 'bad key': 'x' } } });
  assert.deepEqual(readHistoryFile(f, repo), history);
  assert.deepEqual(readHistoryFile(null, repo), NOTHING);
});

const weeks = periodGrid(unix('2026-01-05T00:00:00Z'), unix('2026-01-21T00:00:00Z')); // Mondays Jan 5, 12, 19

test('periodGrid lists Mondays with their end, capped', () => {
  assert.deepEqual(weeks.map((w) => w.start), ['2026-01-05', '2026-01-12', '2026-01-19']);
  assert.equal(weeks[0].end, unix('2026-01-12T00:00:00Z'));
  assert.equal(periodGrid(0, unix('2026-01-01T00:00:00Z')).length, MAX_PERIODS);
});

test('openPerPeriod counts items open at the end of each week', () => {
  const items = [
    { created_at: '2026-01-06T00:00:00Z', closed_at: '2026-01-14T00:00:00Z' },
    { created_at: '2026-01-13T00:00:00Z', closed_at: null },
  ];
  assert.deepEqual(openPerPeriod(items, weeks), [1, 1, 1]);
});

test('linesPerPeriod rebuilds levels backwards from today', () => {
  const at = (iso) => unix(iso);
  const commits = [
    { time: at('2026-01-20T00:00:00Z'), merge: false, files: [{ path: 'a.kt', add: 10, del: 0 }, { path: 'a.test.kt', add: 5, del: 0 }] },
    { time: at('2026-01-13T00:00:00Z'), merge: false, files: [{ path: 'a.kt', add: 30, del: 10 }] },
    { time: at('2026-01-14T00:00:00Z'), merge: true, files: [{ path: 'a.kt', add: 999, del: 0 }] },
  ];
  assert.deepEqual(linesPerPeriod(commits, weeks, 100, (p) => !p.includes('test')), [70, 90, 100]);
  assert.deepEqual(linesPerPeriod([], weeks, 5, () => true), [5, 5, 5]);
  const vendored = [{ time: at('2026-01-20T00:00:00Z'), merge: false, files: [{ path: 'node_modules/x/index.js', add: 500, del: 0 }] }];
  assert.deepEqual(linesPerPeriod(vendored, weeks, 100, isSourcePath), [100, 100, 100]); // same files as today's count
});

test('distinctPerPeriod and cumulativePerPeriod count running totals', () => {
  const t = unix('2026-01-13T00:00:00Z');
  assert.deepEqual(distinctPerPeriod([{ t, key: 'a' }, { t: t + 86400 * 7, key: 'a' }, { t: t + 86400 * 7, key: 'b' }], weeks), [0, 1, 2]);
  assert.deepEqual(cumulativePerPeriod([t, t, unix('2026-01-06T00:00:00Z')], weeks, 10), [11, 13, 13]);
});

test('the renderer compares today with a snapshot about a month old', () => {
  const snaps = [{ day: '2026-01-01', s: 1 }, { day: '2026-01-20', s: 2 }, { day: '2026-02-10', s: 5 }, { day: '2026-03-01', s: 9 }];
  assert.equal(referenceSnapshot(snaps).day, '2026-01-20');
  assert.equal(referenceSnapshot([{ day: '2026-03-01' }, { day: '2026-03-02' }]).day, '2026-03-01');
  assert.equal(referenceSnapshot([{ day: '2026-03-01' }]), null);
  assert.match(changeText(9, 2, '2026-01-20'), /^\+7 since /);
  assert.match(changeText(2, 9, '2026-01-20'), /^−7 since /);
  assert.equal(changeText(undefined, 2, '2026-01-20'), '');
});
