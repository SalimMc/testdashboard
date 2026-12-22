/**
 * @file Tests of the courses of a repository of notes: folders, weeks, titles, chapters, sizes, and their cards.
 */

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { analyze, readSubjects } from '../scripts/analyzers/repo/courses.js';
import { chaptersOf, courseFolders, measure, standalone, titleOf, weekOf, withIncludes } from '../scripts/lib/course-files.js';
import { fileHistories } from '../scripts/lib/history.js';
import { createPeriod } from '../site/js/shared/period.js';
import { render, weekStrip } from '../site/js/sections/courses.js';

const FILES = {
  'README.md': '# Notes', 'subjects.json': '[{"id":"algebra","name":"Linear algebra","weeks":4}]',
  'algebra/course.tex': '\\documentclass{book}\n\\title{Algebra --- \\emph{short}}\n% \\input{week/09}\n\\input{week/01}\n\\input{week/02.tex}\n',
  'algebra/week/01.tex': '\\chapter{Vectors}\nA vector space.\n\\[ x \\]\n', 'algebra/week/02.tex': '\\chapter*{Not numbered}\n\\chapter[Short]{Maps}\n\\begin{align*}a\\end{align*}\n',
  'algebra/week/02.pdf': '', 'algebra/images/a.png': '', 'algebra/cheatsheets/formulas_1.pdf': '',
  'physics/notes/lecture3.md': '# Waves\n## Sound\n## Light\n',
};
const read = (path) => FILES[path] ?? null;
const commit = (login, day, ...paths) => ({ login, merge: false, time: Date.parse(`${day}T10:00:00Z`) / 1000, files: paths.map((path) => ({ path, add: 1, del: 0 })) });
const commits = [commit('bob', '2026-03-10', 'physics/notes/lecture3.md'), commit('ann', '2026-03-02', 'algebra/week/02.tex'), commit('ann', '2026-02-23', 'algebra/course.tex', 'algebra/week/01.tex')];
const ctx = { repo: 'o/notes', ownFiles: () => Object.keys(FILES), readText: read, commits: async () => commits, histories: async () => fileHistories(commits), hidden: (login) => login === 'robot', period: createPeriod({ period: 'week', weekStart: 'monday' }) };

test('a course is the highest folder with documents, not one of its parts', () => {
  assert.deepEqual(courseFolders(Object.keys(FILES)), ['algebra', 'physics']);
  assert.deepEqual(courseFolders(['ba5/algebra/week/1.tex', 'ba5/physics/course.tex', 'macros.tex']), ['ba5/algebra', 'ba5/physics']);
  assert.deepEqual(courseFolders(['main.tex', 'chapters/1.tex', '.github/x.md']), ['']);
  assert.deepEqual(courseFolders(['elec/week 1/a.tex', 'elec/week-02/a.tex', 'maths/course 2/a.tex']), ['elec', 'maths']);
  assert.deepEqual(courseFolders(['README.md', 'CONTRIBUTING.md']), []);
});

test('weeks come from the folders and the names', () => {
  assert.deepEqual(['week/01.tex', 'weeks/week12b.tex', 'Lecture 4.pdf', 'semaine_3/notes.tex', 'course/02.tex', 'week/2026.tex'].map(weekOf), [1, 12, 4, 3, null, null]);
});

test('titles, included files, chapters and sizes', () => {
  assert.equal(titleOf(read('algebra/course.tex')), 'Algebra — short');
  assert.equal(titleOf('\\subtitle{No}\n\\coursetitle{Électronique I}{BA5}'), 'Électronique I');
  assert.equal(titleOf('\\title[Short]{A \\textbf{long {nested {one}}}}'.replace('{one}', 'one')), 'A long nested one');
  assert.equal(titleOf('text'), null);
  const files = withIncludes('algebra/course.tex', read);
  assert.deepEqual(files.map((f) => f.path), ['algebra/course.tex', 'algebra/week/01.tex', 'algebra/week/02.tex']);
  assert.deepEqual(chaptersOf(files).map((c) => c.title), ['Vectors', 'Maps']);
  assert.deepEqual(withIncludes('a.tex', (p) => (p === 'a.tex' ? '\\input{a}' : null)).length, 1); // a file that includes itself
  assert.deepEqual(measure('Hello \\textbf{big} world % no\n$$x$$'), { lines: 2, words: 4, formulas: 1 });
  assert.deepEqual(standalone(['a.tex', 'a.pdf', 'part.tex', 'b.pdf'], (p) => (p === 'a.tex' ? '\\documentclass{book}' : '')), [{ path: 'a.tex', pdf: 'a.pdf' }, { path: 'b.pdf', pdf: 'b.pdf' }]);
  assert.equal(readSubjects('{"a":1}').size, 0);
  assert.deepEqual(readSubjects('[{"id":"a","name":{},"weeks":1000000}]').get('a'), { name: undefined, weeks: undefined });
});

test('the section describes each course, the latest changed first', async () => {
  const { courses, totals, weeks } = await analyze(ctx);
  assert.deepEqual(courses.map((c) => c.title), ['physics', 'Linear algebra']);
  const algebra = courses[1];
  assert.deepEqual([algebra.planned, algebra.images, algebra.formulas, algebra.people, algebra.commits], [4, 1, 2, ['ann'], [1, 1, 0]]);
  assert.deepEqual(algebra.lessons.map((l) => [l.n, l.path]), [[1, 'algebra/week/01.tex'], [2, 'algebra/week/02.tex']]);
  assert.deepEqual(algebra.documents.map((d) => [d.title, d.pdf]), [['Algebra — short', null], ['formulas 1', 'algebra/cheatsheets/formulas_1.pdf']]);
  assert.deepEqual([totals.courses, totals.lessons, weeks.length], [2, 3, 3]);
});

test('the text of a PDF is not counted, whatever the case of its name, and bots are not people', async () => {
  const files = { 'a/scan.PDF': '%PDF one two', 'a/n.md': 'three' };
  const { courses } = await analyze({ ...ctx, ownFiles: () => Object.keys(files), readText: (p) => files[p] ?? null, commits: async () => [commit('robot', '2026-03-02', 'a/n.md')] });
  assert.deepEqual([courses[0].words, courses[0].people], [1, []]);
});

test('weeks without notes are shown as missing', async () => {
  const { courses } = await analyze(ctx);
  const html = weekStrip(courses[1], { target: { kind: 'repo', repo: 'o/notes' } });
  assert.equal(html.match(/<a /g).length, 2);
  assert.ok(html.includes('2 / 4') && html.includes('https://github.com/o/notes/blob/HEAD/algebra/week/01.tex'));
  assert.equal(typeof render, 'function');
});
