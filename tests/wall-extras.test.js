/**
 * @file The extra scenes of the second screen: their order, what they are made of and what is read from GitHub for them.
 */

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createDeck, roundOf } from '../site/js/wall/extras/deck.js';
import { memoriesOf, projectsOf, questionOf, rhythmsOf, totalsOf } from '../site/js/wall/extras/facts.js';
import { extraCards } from '../site/js/wall/extras/index.js';
import { wallFacts } from '../site/js/wall/facts.js';
import { pageOf } from '../site/js/wall/scene.js';

const section = (id, data) => ({ id, title: id, data });
const heatmap = Array.from({ length: 7 }, (_, day) => Array.from({ length: 24 }, (_, hour) => (hour === 3 ? day + 1 : hour === 14 ? 10 : hour === 15 ? 5 : 0)));
const person = {
  target: { kind: 'group', repos: ['o/a', 'o/b', 'o/c'] }, settings: { account: 'ann' },
  sections: [
    section('work', {
      commits: 30, add: 90000, del: 500, activeDays: 10, medianHoursToMerge: 1.24, first: 1788356037, heatmap, days: [['2026-12-05', 4], ['2026-12-12', 2]],
      repos: [{ repo: 'o/a', commits: 5, prsMerged: 1 }, { repo: 'o/b', commits: 25, prsMerged: 3 }, { repo: 'o/c', commits: 1 }], weeks: ['2026-11-30', '2026-12-07'],
      perRepo: [{ repo: 'o/a', commits: [2, 3], added: [10, 0], merged: [0, 1] }, { repo: 'o/b', commits: [20, 5], added: [1, 2], merged: [0, 0] }],
      languages: [{ language: 'C', lines: 5 }, { language: 'Go', lines: 9 }, { language: 'R', lines: 1 }],
    }),
    section('projects', { repos: [{ repo: 'o/a', label: 'Library', language: 'C', lines: 70, contributors: 3 }, { repo: 'o/b', label: 'Library', language: 'Go', lines: 20, contributors: 1 }] }),
    section('achievements', { list: [{ id: 'commits', value: 30, levels: [10, 100, 1000, 5000], days: ['2026-12-01', null, null, null] }] }),
    { ...section('courses', { courses: [{ folder: 'x', title: '<b>Maths</b>', words: 1200, commits: [1], chapters: [1, 2] }, { folder: 'y', title: 'Empty', words: 0 }] }), repo: 'o/a' },
  ],
};

test('an extra scene comes after every two usual ones, and at the end', () => {
  assert.deepEqual(roundOf(['a', 'b', 'c'], true), ['a', 'b', 'extra:0', 'c', 'extra:1']);
  assert.deepEqual(roundOf(['a', 'b'], true), ['a', 'b', 'extra:0']);
  assert.deepEqual(roundOf(['a'], false), ['a']);
  assert.deepEqual(roundOf([], true), ['extra:0']);
});

test('the deck shows every card before one comes back, changes of kind each time, and keeps the card of a place', () => {
  const kinds = { number: [{ id: 1 }, { id: 2 }, { id: 3 }], quiz: [{ id: 1 }, { id: 2 }, { id: 3 }] };
  const kindOf = (card) => Object.keys(kinds).find((k) => kinds[k].includes(card));
  const draw = createDeck();
  const shown = Array.from({ length: 6 }, (_, i) => draw(`0 ${i}`, kinds));
  assert.equal(new Set(shown).size, 6);
  shown.slice(1).forEach((card, i) => assert.notEqual(kindOf(card), kindOf(shown[i])));
  assert.equal(draw('0 2', kinds), shown[2]);
  assert.ok(draw('1 0', kinds)); // starts again
  assert.equal(draw('1 1', { number: [] }), undefined);
});

test('the facts of a person are theirs, and the rest comes from the projects', () => {
  assert.deepEqual(projectsOf(person).map((p) => [p.repo, p.commits, p.lines, p.people, p.weeks]), [['o/b', 25, 20, 1, [20, 5]], ['o/a', 5, 70, 3, [2, 3]], ['o/c', 1, undefined, 0, []]]);
  assert.deepEqual(rhythmsOf(person).map((r) => [r.id, r.values]), [['commits', [22, 8]], ['added', [11, 2]]]);
  const { commits, night, weekend, words } = totalsOf(person);
  assert.deepEqual([commits, night, words], [30, 28, 1200]);
  assert.ok(Math.abs(weekend - 43 / 133) < 1e-9);
  assert.deepEqual(memoriesOf({ days: [['2026-12-05', 4], ['2026-12-01', 9]] }, '2026-12-12'), [{ ago: 7, day: '2026-12-05', n: 4 }]);
});

test('a question has one answer, hidden among the next ones', () => {
  assert.deepEqual(questionOf('q', [['b', 1], ['a', 2], ['c', 9], ['d', 3], ['e', 4]]), { id: 'q', right: 'c', choices: [['a', 2], ['c', 9], ['d', 3], ['e', 4]] });
  assert.equal(questionOf('q', [['a', 9], ['b', 9], ['c', 1]]), null);
  assert.equal(questionOf('q', [['a', 9], ['b', 0], ['c', 1]]), null);
});

test('every card can be drawn, escapes its texts, and an empty dashboard has none', () => {
  const page = { people: {}, title: 'x' };
  const facts = wallFacts(person, '2026-12-12');
  const cards = extraCards(facts, page, '2026-12-12');
  assert.deepEqual(Object.entries(cards).filter(([, list]) => !list.length).map(([kind]) => kind), ['person']); // the dashboard is about one
  assert.ok(cards.number.some((c) => c.id === 'books'));
  assert.deepEqual(cards.quiz.map((c) => c.id), ['project', 'language', 'weekday', 'hour']);
  for (const { draw } of Object.values(cards).flat()) {
    const html = draw();
    assert.match(html, /^<h2>/);
    assert.doesNotMatch(html, /undefined|NaN|<b>Maths|<script>/);
  }
  const empty = wallFacts({ target: { kind: 'repo', repo: 'o/x' }, sections: [] }, '2026-12-12');
  assert.deepEqual(Object.values(extraCards(empty, page, '2026-12-12')).flat(), []);
});

test('a long list is shown page after page, without a page that is almost empty', () => {
  const list = [1, 2, 3, 4, 5];
  assert.deepEqual([0, 1, 2].map((turn) => pageOf(list, 2, turn)), [[1, 2], [3, 4], [1, 2]]);
  assert.deepEqual(pageOf([1], 4, 3), [1]);
});
