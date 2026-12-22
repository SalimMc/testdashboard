/**
 * @file The second screen of the dashboard of a person only shows what is theirs.
 */

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { wallFacts } from '../site/js/wall/facts.js';
import { goalsOf, ownerOf } from '../site/js/wall/owner-facts.js';
import { SCENES } from '../site/js/wall/scenes.js';

const TODAY = '2026-12-12';
const section = (id, data, more = {}) => ({ id, title: id, data, ...more });
const pull = (n, login, reviewers, more = {}) => ({ n, repo: 'o/a', title: `pull ${n}`, login, updated: `2026-12-0${n}`, column: 'review', reviewers, ...more });
const asked = (login) => ({ login, state: 'requested' });
const group = {
  target: { kind: 'group', repos: ['o/a', 'o/b'] }, settings: { account: 'ann' },
  sections: [
    section('work', { days: [['2026-12-11', 2], [TODAY, 3]], heatmap: [[...Array(23).fill(0), 5]], add: 90000, repos: [] }),
    section('trends', { daily: { days: [TODAY], commits: [40] } }),
    section('activity', { periods: [{ people: [['bob', 30], ['ann', 5]] }], heatmap: [[9, ...Array(23).fill(0)]], added: [1] }),
    section('pull-requests', { board: { reviewsKnown: true, cards: [
      pull(1, 'bob', [asked('ann')]), pull(2, 'bob', [asked('cat')]), pull(3, 'bob', [{ login: 'ann', state: 'approved' }]),
      pull(4, 'bob', [asked('ann')], { column: 'draft' }), pull(5, 'ann', [], { column: 'approved' }),
    ] } }),
    section('issues', { open: [{ n: 8, repo: 'o/a', title: 'mine', created: TODAY, assignees: ['ann'] }, { n: 9, title: 'theirs', created: TODAY, assignees: ['bob'] }] }),
    section('badges', { live: [
      { id: 'commits', ranking: [['bob', 9], ['ann', 5]] }, { id: 'lines', ranking: [['ann', 9], ['bob', 5]] }, { id: 'merged', ranking: [['ann', 9]] },
      { id: 'deleted', ranking: [['bob', 9], ['cat', 8], ['dan', 7], ['ann', 1]] },
    ] }, { repo: 'o/a' }),
  ],
};

test('the facts are those of the account the dashboard was made for', () => {
  const facts = wallFacts(group, TODAY);
  assert.deepEqual([facts.today.n, facts.hours[23], facts.hours[0]], [3, 5, 0]);
  assert.deepEqual(facts.waiting.map((c) => c.n), [1]); // asked from ann, and not a draft
  assert.deepEqual([facts.me.pulls.map((c) => c.n), facts.me.issues.map((i) => i.n)], [[5], [8]]);
  assert.deepEqual(facts.records.map((r) => [r.id, r.place]), [['commits', 2], ['lines', 1]]); // against somebody, among the first three
});

test('repositories and organizations are about everybody', () => {
  const team = { ...group, settings: {} };
  assert.equal(ownerOf(team), null);
  assert.equal(ownerOf({ target: { kind: 'user', org: 'o' }, sections: [] }), null);
  assert.equal(ownerOf({ ...group, sections: [section('profile', { type: 'Organization' })] }), null);
  assert.deepEqual(wallFacts(team, TODAY).waiting.map((c) => c.n), [1, 2, 3, 5]);
});

test('reviews that are not known do not count as none', () => {
  const unknown = { ...group, sections: [section('pull-requests', { board: { reviewsKnown: false, cards: [] } })] };
  assert.equal(wallFacts(unknown, TODAY).waiting, null);
});

test('the closest achievements come first, and the finished ones are left out', () => {
  const list = [
    { id: 'lines', value: 20, levels: [10, 100], days: ['2026-01-01', null] }, { id: 'streak', value: 26, levels: [3, 30], days: ['2026-01-01', null] },
    { id: 'commits', value: 99, levels: [10], days: ['2026-01-01'] }, { id: 'stars', value: 0, levels: [1], days: [null] },
  ];
  assert.deepEqual(goalsOf({ target: {}, sections: [section('achievements', { list })] }).map((g) => [g.id, g.next, g.level]), [['streak', 30, 2], ['lines', 100, 2]]);
});

test('every scene of a person can be drawn', () => {
  const full = { ...group, sections: [...group.sections, section('contributions', { days: [['2026-12-10', 1], ['2026-12-11', 4], [TODAY, 2]] }), section('achievements', { list: [{ id: 'streak', value: 2, levels: [3], days: [null] }] })] };
  const facts = wallFacts(full, TODAY);
  const page = { people: {}, title: 'ann', target: full.target };
  const shown = Object.keys(SCENES).filter((name) => SCENES[name](facts, page, 0));
  assert.deepEqual(['today', 'reviews', 'race', 'issues', 'pulls', 'record', 'goals', 'year', 'hours'].filter((name) => !shown.includes(name)), []);
  assert.doesNotMatch(shown.map((name) => SCENES[name](facts, page, 0)).join(''), /undefined|NaN/);
});
