/**
 * @file Estimates how hard a pull request is to review, from the files it changes: easy, medium or hard.
 *
 * Effort = lines to read (tests, documents and deletions weigh less; generated files nothing) + 8 per file + 15 per
 * extra folder, and 30% more when it touches something sensitive (docs/decisions.md, 19). Pure functions.
 */

import { isIgnoredPath, isTestPath, languageOf } from '../../site/js/shared/languages.js';

/** Highest effort of each level; above the last one, a review is hard. */
export const LEVELS = [['easy', 80], ['medium', 350]];

const SENSITIVE = /(^|\/)(\.github\/workflows|migrations?|auth\w*|security|payments?)\/|(^|\/)(schema\.\w+|firestore\.rules|storage\.rules|Dockerfile|AndroidManifest\.xml)$/i;

/**
 * Weight of one line of a file in the effort.
 * @param {string} path - Path of the file.
 * @returns {number} 0 for what nobody reads (lock files, build output, images), up to 1 for code.
 */
export function lineWeight(path) {
  if (isIgnoredPath(path)) return 0;
  if (isTestPath(path)) return 0.5;
  const language = languageOf(path);
  if (language) return 1;
  return /\.(md|txt|rst|adoc|json|ya?ml|toml|xml|csv|svg)$/i.test(path) ? 0.2 : 0.1;
}

/**
 * Estimates the review of a pull request.
 * @param {{path: string, add: number, del: number}[]} files - Files changed, as far as they are known.
 * @param {{add: number, del: number, files: number}} totals - Totals given by GitHub, used when `files` is empty or cut.
 * @returns {{level: 'easy'|'medium'|'hard', lines: number, folders: number, sensitive: boolean}} Level, with what it is based on:
 *   weighted lines, number of folders and whether something sensitive changes.
 */
export function reviewEffort(files, totals) {
  const weigh = (f, weight) => (f.add + f.del * 0.3) * weight;
  const read = files.filter((f) => lineWeight(f.path) > 0);
  const rest = { add: totals.add - files.reduce((n, f) => n + f.add, 0), del: totals.del - files.reduce((n, f) => n + f.del, 0) };
  const unknown = Math.max(0, totals.files - files.length);
  const lines = read.reduce((n, f) => n + weigh(f, lineWeight(f.path)), 0) + (unknown ? weigh(rest, 0.8) : 0);
  const folders = new Set(read.map((f) => f.path.split('/').slice(0, -1).join('/'))).size || 1;
  const sensitive = read.some((f) => SENSITIVE.test(f.path));
  const effort = (lines + 8 * (read.length + unknown) + 15 * (folders - 1)) * (sensitive ? 1.3 : 1);
  return { level: LEVELS.find(([, max]) => effort <= max)?.[0] || 'hard', lines: Math.round(lines), folders, sensitive };
}
