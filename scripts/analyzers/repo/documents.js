/**
 * @file "Documents" section, for what is written to be read: books, reports, slides, resumes, notes, lists of links and
 * documentation sites. The readers are those of the courses (scripts/lib/course-files.js).
 *
 * Output:
 *   { documents: [{ path, pdf: path | null, title, words, formulas, images, citations, links, slides, todos, parts: [{ title, path }] (60 at most),
 *       creator, created, lastModified, commits }] (longest first, 300 at most),
 *     weeks: [YYYY-MM-DD], lines: number[] (lines written so far, at the end of each period),
 *     totals: { documents, words, formulas, images, citations, links, slides, todos } }
 */

import { isTestPath } from '../../../site/js/shared/languages.js';
import { chaptersOf, isCourseDocument, isPdf, measure, standalone, titleOf, withIncludes } from '../../lib/course-files.js';
import { historyOf } from '../../lib/history.js';
import { periodSeries } from '../../lib/time.js';

const LISTED = 300;
const PARTS = 60;

/** Counted things: [key, pattern]. */
const COUNTED = [
  ['images', /\\includegraphics\b|!\[[^\]\n]{0,300}\]\(|#?\bimage\("/g], ['citations', /\\(?:\w*cite\w*|bibitem)\b|\[@[\w:-]+/g],
  ['links', /\bhttps?:\/\/|\[\[[^\]\n]{1,200}\]\]/g], ['slides', /\\begin\{frame\}|\\frame\{|^#slide\b/gm], ['todos', /\b(?:TODO|FIXME)\b|\\todo\b/g],
];

/** What is added up over the documents. */
const SUMMED = ['words', 'formulas', ...COUNTED.map(([key]) => key)];

/**
 * Counts what a document contains.
 * @param {{path: string, text: string}[]} files - The document and the files it includes.
 * @returns {Record<string, number>} One number per key of SUMMED.
 */
export function contentOf(files) {
  const out = Object.fromEntries(SUMMED.map((key) => [key, 0]));
  for (const { text } of files) {
    const { words, formulas } = measure(text);
    out.words += words;
    out.formulas += formulas;
    for (const [key, re] of COUNTED) out[key] += (text.match(re) || []).length;
  }
  return out;
}

/**
 * Documents of the repository. The README is one only when it is the content: a curated list, or a repository with nothing else.
 * @param {string[]} paths - Project paths.
 * @param {(path: string) => string | null} read - Reads a file.
 * @param {string} type - Detected type.
 * @returns {{path: string, pdf: string | null}[]} Documents.
 */
export function documentsOf(paths, read, type) {
  const found = standalone(paths.filter((p) => isCourseDocument(p) && !isTestPath(p)), read);
  const readme = paths.find((p) => /^readme\.md$/i.test(p));
  return readme && (type === 'awesome-list' || !found.length) ? [{ path: readme, pdf: null }, ...found] : found;
}

/**
 * Builds the section.
 * @param {object} ctx - Repository context.
 * @param {object | null} detection - Detection result.
 * @returns {Promise<object>} The section data described above.
 */
export async function analyze(ctx, detection) {
  const [histories, commits] = await Promise.all([ctx.histories(), ctx.commits()]);
  const documents = documentsOf(ctx.ownFiles(), ctx.readText, detection?.type).map(({ path, pdf }) => {
    const files = isPdf(path) ? [] : withIncludes(path, ctx.readText);
    const name = path.split('/').pop().replace(/\.\w+$/, '').replace(/[_-]+/g, ' ');
    return { path, pdf, title: (files.length && titleOf(files[0].text)) || name, ...contentOf(files), parts: chaptersOf(files).slice(0, PARTS), ...historyOf(histories, path) };
  }).sort((a, b) => b.words - a.words || a.path.localeCompare(b.path));
  const written = commits.map((c) => ({ t: c.time, v: c.files.filter((f) => isCourseDocument(f.path) && !isPdf(f.path)).reduce((n, f) => n + f.add - f.del, 0) }));
  const series = periodSeries(written, {}, ctx.period);
  let sum = 0;
  return {
    documents: documents.slice(0, LISTED), weeks: series.map((p) => p.start), lines: series.map((p) => Math.max(0, sum += p.v)),
    totals: { documents: documents.length, ...Object.fromEntries(SUMMED.map((key) => [key, documents.reduce((n, d) => n + d[key], 0)])) },
  };
}
