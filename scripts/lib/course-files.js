/**
 * @file Reads the folders of a repository of notes: which ones are courses, their documents, weeks, chapters and size. Works
 * with LaTeX, Typst and Markdown. Pure functions: files are read through the `read` function they receive.
 */

const DOCUMENT = /\.(tex|typ|md|pdf)$/i;
const PDF = /\.pdf$/i;
const SOURCE = /\.(tex|typ|md)$/i;
const META = /(^|\/)[A-Z][A-Z_-]+(\.[a-z]+)?\.md$/; // README.md, CONTRIBUTING.md…

/** Folders that hold a part of a course: the course is the folder above them. */
const PART = /^(weeks?|semaines?|lectures?|lessons?|s[ée]ances?|chapters?|chapitres?|notes?|courses?|cours|src|tex|latex|pdfs?|docs?|cheat-?sheets?|exercis?ces?|exercises?|series?|homeworks?|exams?|midterms?|quiz(zes)?|slides?|summar(y|ies)|images?|img|figures?|assets?)([-_ ]?\d+)?$/i;

const WEEK = /(?:^|\/)(?:weeks?|semaines?|lectures?|lessons?|s[ée]ances?)(?:\/\D*?|[-_ ]?)(\d{1,2})(?!\d)/i;

/** What stands between the braces of a command, with braces inside it on two levels. */
const INSIDE = String.raw`\{((?:[^{}]|\{(?:[^{}]|\{[^{}]*\})*\})+)\}`;

const TITLE = new RegExp(String.raw`^[ \t]*\\(?!sub)\w*title(?:\[[^\]]{0,300}\])?${INSIDE}`, 'm');
const CHAPTER = new RegExp(String.raw`^[ \t]*\\chapter(?:\[[^\]]{0,300}\])?${INSIDE}`, 'gm');
const SECTION = new RegExp(String.raw`^[ \t]*\\(?:cv)?section(?:\[[^\]]{0,300}\])?${INSIDE}`, 'gm');

/**
 * Whether a file is a PDF.
 * @param {string} path - Path.
 * @returns {boolean} True for a PDF: its text is never read.
 */
export const isPdf = (path) => PDF.test(path);

/**
 * Whether a file is a document of a course.
 * @param {string} path - Repository-relative path.
 * @returns {boolean} True for sources and PDFs that are not about the repository itself.
 */
export const isCourseDocument = (path) => DOCUMENT.test(path) && !META.test(path) && !path.startsWith('.');

/**
 * Folders that hold a course: the highest ones with a document, without the folders that are a part of one
 * ("analysis/week/01.tex" belongs to "analysis"). A repository with one document at its root is one course, "".
 * @param {string[]} paths - Project paths.
 * @returns {string[]} Folders, in alphabetical order.
 */
export function courseFolders(paths) {
  const folders = new Set();
  for (const path of paths.filter(isCourseDocument)) {
    const parts = path.split('/').slice(0, -1);
    while (parts.length && PART.test(parts.at(-1))) parts.pop();
    folders.add(parts.join('/'));
  }
  if (folders.size > 1) folders.delete('');
  const inside = (folder) => [...folders].some((other) => other !== folder && other && folder.startsWith(`${other}/`));
  return [...folders].filter((f) => !inside(f)).sort();
}

/**
 * Week or lecture a file is about.
 * @param {string} path - Path inside the course.
 * @returns {number | null} Its number, or null.
 */
export const weekOf = (path) => Number(WEEK.exec(path)?.[1]) || null;

/**
 * Plain text of a LaTeX title.
 * @param {string} text - LaTeX.
 * @returns {string} Text without commands.
 */
const clean = (text) => text.replace(/\\(?:texorpdfstring)\{[^{}]*\}/g, '').replace(/\\[a-zA-Z]+\*?/g, '').replace(/---/g, '—').replace(/--/g, '–').replace(/[{}$~\\]/g, ' ').replace(/\s+/g, ' ').trim();

/**
 * Title written in a document.
 * @param {string} text - Source.
 * @returns {string | null} `\title{…}` (or a command of its own, such as `\coursetitle{…}`), or the first heading of a Markdown page.
 */
export function titleOf(text) {
  const found = TITLE.exec(text)?.[1] ?? /^#\s+(.+)$/m.exec(text)?.[1];
  return (found && clean(found)) || null;
}

/**
 * A document followed by the files it includes, in reading order.
 * @param {string} path - LaTeX file.
 * @param {(path: string) => string | null} read - Reads a file of the repository.
 * @returns {{path: string, text: string}[]} Files; those that cannot be read are left out.
 */
export function withIncludes(path, read) {
  const folder = path.slice(0, path.lastIndexOf('/') + 1);
  const seen = new Set();
  const visit = (...places) => { // LaTeX reads from the folder it runs in: that of the document, or the root
    const file = places.find((p) => !seen.has(p) && read(p) != null);
    if (!file) return [];
    const text = read(file);
    seen.add(file);
    const names = [...text.replace(/(^|[^\\])%.*$/gm, '$1').matchAll(/\\(?:input|include|subfile)\{([^{}]+)\}/g)].map((m) => m[1].trim().replace(/^\.\//, ''));
    return [{ path: file, text }, ...names.map((name) => (/\.\w+$/.test(name) ? name : `${name}.tex`)).flatMap((name) => visit(`${folder}${name}`, name))];
  };
  return visit(path);
}

/**
 * Chapters of a document: its `\chapter`s, or else its `\section`s, or the second-level headings of a Markdown page.
 * @param {{path: string, text: string}[]} files - Result of withIncludes().
 * @returns {{title: string, path: string}[]} Chapters, in reading order.
 */
export function chaptersOf(files) {
  const find = (re) => files.flatMap(({ path, text }) => [...text.matchAll(re)].map((m) => ({ title: clean(m[1]), path }))).filter((c) => c.title);
  const chapters = find(CHAPTER);
  const sections = () => find(SECTION);
  const level = [() => chapters, sections, () => find(/^##\s+(.+)$/gm), () => find(/^=\s+(.+)$/gm)].find((list) => list().length);
  return level ? level() : [];
}

/**
 * Size of a source.
 * @param {string} text - LaTeX, Typst or Markdown.
 * @returns {{lines: number, words: number, formulas: number}} Lines, words without the commands, and displayed formulas.
 */
export function measure(text) {
  const source = text.replace(/(^|[^\\])%.*$/gm, '$1');
  const blocks = (source.match(/\\begin\{(?:equation|align|gather|multline|eqnarray|displaymath)\*?\}|\\\[/g) || []).length + Math.floor((source.match(/\$\$/g) || []).length / 2);
  const words = source.replace(/\\[a-zA-Z]+\*?(\[[^\]]{0,300}\])?/g, ' ').match(/\p{L}[\p{L}'’-]*/gu) || [];
  return { lines: text.split('\n').length, words: words.length, formulas: blocks };
}

/**
 * Documents of a course that are read on their own: sources that are not included by another one, and PDFs without a source.
 * @param {string[]} paths - Documents of the course.
 * @param {(path: string) => string | null} read - Reads a file.
 * @returns {{path: string, pdf: string | null}[]} Documents, with the PDF compiled next to their source.
 */
export function standalone(paths, read) {
  const base = (p) => p.replace(/\.\w+$/, '');
  const sources = paths.filter((p) => SOURCE.test(p) && (!/\.tex$/i.test(p) || /^[ \t]*\\documentclass/m.test(read(p) || '')));
  const written = new Set(sources.map(base));
  const pdfs = new Map(paths.filter(isPdf).map((p) => [base(p), p]));
  return [...sources.map((path) => ({ path, pdf: pdfs.get(base(path)) || null })), ...[...pdfs].filter(([b]) => !written.has(b)).map(([, path]) => ({ path, pdf: path }))];
}
