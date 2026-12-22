/**
 * @file "Courses" section: the courses of a repository of notes, found from its folders (scripts/lib/course-files.js).
 *
 * Output:
 *   { weeks: [YYYY-MM-DD] (first day of each period of `commits`),
 *     courses: [{ folder, title, lines, words, formulas, images, people: [login], created: unix, last: unix,
 *       commits: number[] (per period), chapters: [{ title, path }] (of its main document),
 *       lessons: [{ n, path, last }] (weeks or lectures with notes), planned: number | null (weeks of the course),
 *       documents: [{ path, title, pdf: path | null, last }] (the others, main one first) }],
 *     totals: { courses, words, formulas, images, lessons } }
 * Names and lengths can be given by a `subjects.json` at the root, as in notes-engine: [{ id: folder, name, weeks? }].
 */

import { chaptersOf, courseFolders, isCourseDocument, isPdf, measure, standalone, titleOf, weekOf, withIncludes } from '../../lib/course-files.js';
import { periodSeries } from '../../lib/time.js';

const IMAGE = /\.(png|jpe?g|svg|gif|webp|pdf_tex|tikz)$/i;

/** Longest course: one cell per week is drawn. */
const MAX_WEEKS = 60;

/** Names of the document that holds the whole course, best first. */
const MAIN = [/^(courses?|cours|main|notes?|index|lectures?)\.\w+$/i, /^(courses?|cours|main|notes?)\w*\.\w+$/i];

/**
 * Names and lengths of the courses written in `subjects.json`.
 * @param {string | null} text - Content of the file.
 * @returns {Map<string, {name?: string, weeks?: number}>} Folder -> entry; empty for another format.
 */
export function readSubjects(text) {
  try {
    const list = JSON.parse(text);
    return new Map((Array.isArray(list) ? list : []).filter((s) => typeof s?.id === 'string').map(({ id, name, weeks }) => [id, {
      name: typeof name === 'string' ? name : undefined, weeks: Number.isInteger(weeks) && weeks > 0 && weeks <= MAX_WEEKS ? weeks : undefined,
    }]));
  } catch {
    return new Map();
  }
}

/**
 * One course.
 * @param {string} folder - Its folder, "" for the whole repository.
 * @param {object} repo - What was read of the repository: { paths, read, histories, commits, subjects, range, period, name, hidden }.
 * @returns {object} Course, see the output above.
 */
function readCourse(folder, { paths, read, histories, commits, subjects, range, period, name, hidden }) {
  const prefix = folder && `${folder}/`;
  const inside = (path) => path.slice(prefix.length);
  const own = paths.filter((p) => p.startsWith(prefix));
  const documents = own.filter(isCourseDocument);
  const last = (path) => histories.get(path)?.lastModified ?? null;
  const rank = (path) => [...MAIN.map((re) => re.test(inside(path))), true].indexOf(true);
  const alone = standalone(documents, read);
  const main = alone.map((d) => d.path).filter((p) => !weekOf(inside(p)) && !isPdf(p)).sort((a, b) => rank(a) - rank(b) || a.length - b.length)[0];
  const size = { lines: 0, words: 0, formulas: 0 };
  for (const path of documents.filter((p) => !isPdf(p))) for (const [key, n] of Object.entries(measure(read(path) || ''))) size[key] += n;

  const lessons = new Map(); // a source is better than the PDF made from it
  for (const path of [...documents].sort((a, b) => isPdf(a) - isPdf(b))) {
    const n = weekOf(inside(path));
    if (n && !lessons.has(n)) lessons.set(n, { n, path, last: last(path) });
  }
  const touched = commits.filter((c) => !c.merge && c.files.some((f) => f.path.startsWith(prefix)));
  const counts = new Map();
  for (const c of touched) counts.set(c.login, (counts.get(c.login) || 0) + 1);
  const subject = subjects.get(folder);
  return {
    folder, title: subject?.name || (main && titleOf(read(main) || '')) || folder.split('/').pop() || name, ...size,
    images: own.filter((p) => IMAGE.test(p)).length, people: [...counts].filter(([login]) => !hidden(login)).sort((a, b) => b[1] - a[1]).map(([login]) => login),
    created: touched.at(-1)?.time ?? null, last: touched[0]?.time ?? null, commits: periodSeries(touched.map((c) => ({ t: c.time })), range, period).map((p) => p.v),
    chapters: main ? chaptersOf(withIncludes(main, read)) : [], lessons: [...lessons.values()].sort((a, b) => a.n - b.n), planned: subject?.weeks ?? null,
    documents: alone.filter((d) => !weekOf(inside(d.path))).sort((a, b) => (b.path === main) - (a.path === main) || rank(a.path) - rank(b.path) || a.path.localeCompare(b.path))
      .map((d) => ({ ...d, title: (!isPdf(d.path) && titleOf(read(d.path) || '')) || inside(d.path).split('/').pop().replace(/\.\w+$/, '').replace(/[_-]+/g, ' '), last: last(d.path) })),
  };
}

/**
 * Builds the courses section.
 * @param {object} ctx - Repository context.
 * @returns {Promise<object>} The section data described above.
 */
export async function analyze(ctx) {
  const [commits, histories] = await Promise.all([ctx.commits(), ctx.histories()]);
  const range = commits.length ? { from: commits.at(-1).time, to: commits[0].time } : {};
  const repo = { paths: ctx.ownFiles(), read: ctx.readText, histories, commits, range, period: ctx.period, subjects: readSubjects(ctx.readText('subjects.json')), name: ctx.repo.split('/')[1], hidden: ctx.hidden };
  const courses = courseFolders(repo.paths).map((folder) => readCourse(folder, repo)).sort((a, b) => (b.last || 0) - (a.last || 0));
  const sum = (value) => courses.reduce((n, c) => n + value(c), 0);
  return {
    weeks: periodSeries([], range, ctx.period).map((p) => p.start), courses,
    totals: { courses: courses.length, words: sum((c) => c.words), formulas: sum((c) => c.formulas), images: sum((c) => c.images), lessons: sum((c) => c.lessons.length) },
  };
}
