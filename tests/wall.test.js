/**
 * @file The second screen: facts taken from data.json, reads of GitHub, focus timer and scenes.
 */

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { eventsSince } from '../site/js/dashboard/since.js';
import { places } from '../site/js/sections/ranking.js';
import { dayFacts, lastDays, orbitsOf, racesOf, skiesOf, streakOf, wallFacts, wallRepos } from '../site/js/wall/facts.js';
import { clockOf, focusAt } from '../site/js/wall/focus.js';
import { commitEvents, itemEvents, mergeFeed, mergeOpen, nextReads, openItems, runState, searches } from '../site/js/wall/github.js';
import { newsAmong } from '../site/js/wall/news.js';
import { SCENES } from '../site/js/wall/scenes.js';

const MINUTE = 60000;
const section = (id, data, more = {}) => ({ id, title: id, data, ...more });
const work = (days) => ({ target: { kind: 'user', login: 'ann' }, sections: [section('work', { days })] });

test('the day is compared with the days of work before it, and a quiet morning keeps the streak', () => {
  const data = work([['2026-12-08', 9], ['2026-12-09', 0], ['2026-12-10', 4], ['2026-12-11', 8]]);
  const day = dayFacts(data, '2026-12-12');
  assert.deepEqual([day.n, day.usual, streakOf(day), day.word, day.everywhere], [0, 7, 2, 'commit', false]);
  assert.equal(streakOf({ ...day, n: 1 }), 3, 'a first commit seen live');
  assert.equal(streakOf(dayFacts(data, '2026-12-11')), 2);
  assert.equal(streakOf(dayFacts(data, '2026-12-14')), 0);
  assert.equal(dayFacts({ target: {}, sections: [] }, '2026-12-12'), null);
});

test('the days in a row of a person are those of GitHub, when the whole year is known', () => {
  const data = work([['2026-12-10', 4], ['2026-12-11', 0], ['2026-12-12', 1]]);
  const days = [['2026-12-09', 1], ['2026-12-10', 5], ['2026-12-11', 2], ['2026-12-12', 0]];
  const on = (source) => dayFacts({ ...data, sections: [...data.sections, section('contributions', { source, days })] }, '2026-12-12');
  assert.deepEqual([streakOf(on('graphql')), on('graphql').everywhere, on('graphql').n], [4, true, 1]);
  assert.equal(streakOf(on('events')), 1);
});

test('the last days end today, with the live count', () => {
  assert.deepEqual(lastDays({ days: [['2026-12-10', 4], ['2026-12-12', 1]], n: 3 }, '2026-12-12', 3), [['2026-12-10', 4], ['2026-12-11', 0], ['2026-12-12', 3]]);
});

test('planets never touch each other nor the sun, and stay in the galaxy', () => {
  for (let n = 3; n <= 8; n++) {
    for (const size of [() => 1, (i) => 1 / (i + 1), (i) => (i ? 0.1 : 1)]) {
      const placed = orbitsOf(Array.from({ length: n }, (_, i) => ({ size: size(i) })));
      assert.equal(placed.length, n);
      placed.forEach((a, i) => {
        assert.ok(a.far - a.wide / 2 > 8.5 && a.far + a.wide / 2 <= 50, `${n} planets: inside`);
        for (const b of placed.slice(i + 1)) {
          const apart = a.far === b.far ? 2 * a.far * Math.sin((Math.abs(a.from - b.from) * Math.PI) / 360) : Math.abs(a.far - b.far);
          assert.ok(apart > (a.wide + b.wide) / 2 + 1, `${n} planets: ${apart}`);
        }
      });
    }
  }
});

test('repositories with the most commits of the period are followed first, then the last pushed', () => {
  const data = {
    target: { kind: 'group', repos: ['o/a', 'o/b', 'o/c'] }, known: { 'repo:o/a': { pushed: '2026-01-01' }, 'repo:o/c': { pushed: '2026-02-01' } },
    sections: [section('activity', { periods: [{ repos: [['o/a', 9]] }, { repos: [['o/b', 3]] }] })],
  };
  assert.deepEqual(wallRepos(data), ['o/b', 'o/c', 'o/a']);
  assert.deepEqual(wallRepos({ target: { kind: 'repo', repo: 'o/x' }, sections: [] }), ['o/x']);
  assert.deepEqual(wallRepos({ target: { kind: 'user', login: 'ann' }, sections: [] }), []);
});

test('a dashboard without sections has no scene, and one repository turns its folders into planets', () => {
  const empty = wallFacts({ target: { kind: 'repo', repo: 'o/x' }, sections: [] }, '2026-12-12');
  assert.deepEqual(Object.keys(SCENES).filter((name) => SCENES[name](empty, { people: {}, title: 'x' }, 0)), []);
  const folders = [{ folder: 'lib', lines: 25 }, { folder: 'app', lines: 100 }, { folder: 'void', lines: 0 }];
  assert.deepEqual(skiesOf({ target: { repo: 'o/x' }, sections: [section('code', { folders })] })[0].map((p) => [p.name, p.size]), [['app', 1], ['lib', 0.5]]);
  assert.deepEqual(skiesOf({ target: {}, sections: [section('languages', { byBytes: [{ language: 'C', bytes: 4 }] })] })[0].map((p) => [p.name, p.word]), [['C', 'byte']]);
});

test('the race goes from this period to the one before, then to all of them', () => {
  const races = racesOf([{ people: [['ann', 9], ['bob', 1]] }, { people: [['bob', 12]] }]);
  assert.deepEqual(races.map((r) => r.people), [[['bob', 12]], [['ann', 9], ['bob', 1]], [['bob', 13], ['ann', 9]]]);
  assert.equal(racesOf([{ people: [['ann', 1]] }]).length, 1);
  assert.deepEqual(racesOf([]), []);
});

test('reads stay well under the limits of a connection, and cover every repository each minute', () => {
  const minutes = Array.from({ length: 60 }, (_, minute) => nextReads(minute, ['o/a', 'o/b'], '2026-12-01'));
  assert.ok(minutes.flat().filter((r) => r.limit === 'core').length <= 30); // 60 per hour
  for (const reads of minutes) {
    const searches = reads.filter((r) => r.limit === 'search').map((r) => decodeURIComponent(r.path));
    assert.deepEqual([searches.length, searches.every((path) => path.includes('repo:o/a repo:o/b'))], [2, true]); // 10 per minute
  }
  assert.match(decodeURIComponent(minutes[1][1].path), /committer-date:>=2026-12-01/);
  assert.equal(nextReads(0, [], '2026-12-01').length, 0);
});

test('the reviews and the issues of a person are read in turn', () => {
  const kinds = [0, 1, 2].map((minute) => nextReads(minute, ['o/a'], '2026-12-01', 'ann').map((r) => r.kind));
  assert.deepEqual(kinds, [['items', 'commits', 'reviews', 'issues', 'runs'], ['items', 'commits', 'issues'], ['items', 'commits', 'reviews', 'runs']]);
  assert.match(decodeURIComponent(nextReads(0, ['o/a'], '2026-12-01', 'ann')[2].path), /repo:o\/a is:open is:pr draft:false review-requested:ann$/);
  const [open] = openItems([{ number: 7, title: 'x', user: { login: 'bob' }, repository_url: 'https://api.github.com/repos/o/a', created_at: 'c', updated_at: 'u' }]);
  assert.deepEqual([open.n, open.repo, open.login, open.updated], [7, 'o/a', 'bob', 'u']);
});

test('items and commits become events, and only the new ones are news', () => {
  const item = { number: 7, title: 'x', user: { login: 'ann' }, repository_url: 'https://api.github.com/repos/o/a', created_at: '2026-12-01T10:00:00Z', updated_at: '2026-12-02T10:00:00Z', state: 'open' };
  const events = itemEvents([item, { ...item, number: 8, state: 'closed', closed_at: '2026-12-02T09:00:00Z' }, { ...item, number: 9, state: 'closed', pull_request: { merged_at: '2026-12-02T11:00:00Z' } }, { ...item, number: 10, updated_at: item.created_at }]);
  assert.deepEqual(events.map((e) => [e.n, e.kind, e.pull, e.repo]), [[7, 'updated', false, 'o/a'], [8, 'closed', false, 'o/a'], [9, 'merged', true, 'o/a'], [10, 'opened', false, 'o/a']]);
  const [commit] = commitEvents([{ sha: 's1', repository: { full_name: 'o/a' }, commit: { message: 'Fix\n\nWhy', author: { name: 'Ann' }, committer: { date: '2026-12-02T13:00:00.000+01:00' } }, author: null }]);
  assert.deepEqual([commit.title, commit.login, commit.repo, commit.time], ['Fix', 'Ann', 'o/a', '2026-12-02T12:00:00.000Z']);
  assert.equal(commitEvents([{ sha: 'm', parents: [{}, {}] }]).length, 0); // a merge commit
  const seen = new Set(events.slice(0, 2).map((e) => e.id));
  const { feed, fresh } = mergeFeed(events.slice(0, 2), [...events, commit], seen, 3);
  assert.deepEqual(fresh.map((e) => e.id), ['s1', 'o/a#9:merged', 'o/a#10:opened']);
  assert.deepEqual(feed.map((e) => e.id), ['s1', 'o/a#9:merged', 'o/a#7:updated']);
  assert.deepEqual(mergeFeed(feed, events, seen, 3).fresh, []); // also those that left the feed
  const again = mergeFeed(feed, [{ ...events[0], time: '2026-12-03T10:00:00Z' }], seen, 3);
  assert.deepEqual([again.fresh.length, again.feed[0].id, again.feed.length], [0, 'o/a#7:updated', 3]);
});

test('the checks are passed, failed or running; a cancelled run says nothing', () => {
  const state = (status, conclusion) => runState({ workflow_runs: [{ status, conclusion }] })?.state;
  assert.deepEqual([state('completed', 'success'), state('completed', 'failure'), state('in_progress', null), state('completed', 'cancelled'), runState({})], ['ok', 'bad', 'pending', undefined, null]);
});

test('the focus timer alternates 25 minutes of work and 5 of rest', () => {
  assert.equal(focusAt(null, 5).phase, 'idle');
  assert.equal(focusAt(1, 9 * 60 * MINUTE).phase, 'idle'); // forgotten the day before
  const at = (minutes) => focusAt(1, 1 + minutes * MINUTE);
  assert.deepEqual([at(10).phase, at(10).left / MINUTE, at(10).part, at(10).round], ['work', 15, 0.4, 0]);
  assert.deepEqual([at(26).phase, at(26).left / MINUTE, at(26).round], ['rest', 4, 1]);
  assert.deepEqual([at(31).phase, at(31).round], ['work', 1]);
  assert.deepEqual([clockOf(25 * MINUTE), clockOf(59500), clockOf(1)], ['25:00', '01:00', '00:01']);
});

test('equal values share a place in a ranking', () => {
  assert.deepEqual(places([['a', 9], ['b', 9], ['c', 4], ['d', 1]]), [1, 1, 3, 4]);
});

test('the strip of the pages counts what happened after the build only', () => {
  const since = '2026-12-12T10:00:00.000Z';
  const item = (number, more) => ({ number, title: 'x', state: 'open', repository_url: 'https://api.github.com/repos/o/a', created_at: '2026-12-01T00:00:00Z', updated_at: '2026-12-12T11:00:00Z', ...more });
  const commit = (sha, date) => ({ sha, repository: { full_name: 'o/a' }, commit: { message: 'm', committer: { date } } });
  const items = { items: [
    item(1, { pull_request: {} }),
    item(2),
    item(3, { pull_request: { merged_at: '2026-12-02T00:00:00Z' }, state: 'closed' }), // a comment on a pull request merged before
  ] };
  const commits = { total_count: 2, items: [commit('new', '2026-12-12T13:00:00.000+01:00'), commit('old', '2026-12-12T09:59:00Z')] };
  const found = eventsSince({ items, commits }, since);
  assert.deepEqual([found.commits, found.pulls, found.issues, found.events[0].id], [1, 1, 1, 'new']);
  assert.equal(eventsSince({ commits: { ...commits, total_count: 250 } }, since).commits, 250);
  assert.deepEqual(eventsSince({}, since).events, []);
  const paths = searches(['o/a'], { commits: since, items: since, max: 100 }).map((r) => decodeURIComponent(r.path));
  assert.ok(paths.every((path) => path.includes(`:>=${since}`) && path.includes('per_page=100')));
});

test('items read live replace those of their repositories only', () => {
  const [a, b, c] = [{ repo: 'o/a', n: 1 }, { repo: 'o/b', n: 2 }, { repo: 'o/a', n: 3 }];
  assert.deepEqual(mergeOpen([a, b], [c], ['o/a']), { items: [c, b], changed: true });
  assert.equal(mergeOpen([b, a], [a], ['o/a']).changed, false);
  assert.deepEqual(mergeOpen(null, [], ['o/a']), { items: [], changed: true });
});

test('what happens is announced once, whatever the page', () => {
  const from = Date.parse('2026-12-12T10:00:00Z');
  const event = (id, kind, time) => ({ id, kind, time: `2026-12-12T${time}Z` });
  const events = [event('u', 'updated', '10:06:00'), event('b', 'commit', '10:05:00'), event('a', 'opened', '10:04:00'), event('old', 'commit', '09:50:00')];
  assert.equal(newsAmong(events, from).id, 'b');
  assert.equal(newsAmong(events, from), undefined, 'neither again, nor the ones it was picked among');
  assert.equal(newsAmong([event('c', 'merged', '10:07:00'), ...events], from).id, 'c');
});
