/**
 * @file Source files of a repository: their lines, and how many other files use each one. Files are read once per
 * build and the result is shared by the Code, Trends, Projects and Screens sections.
 */

import { isIgnoredPath, isTestPath, languageOf } from '../../site/js/shared/languages.js';
import { countUses } from './references.js';

/**
 * Number of lines of a text.
 * @param {string} text - File content.
 * @returns {number} Lines, counting a last line without newline.
 */
export function countLines(text) {
  if (!text) return 0;
  let n = 0;
  for (let i = 0; i < text.length; i++) if (text.charCodeAt(i) === 10) n++;
  return text.endsWith('\n') ? n : n + 1;
}

/**
 * Whether a path is counted as source code.
 * @param {string} path - Repository-relative path.
 * @returns {boolean} True for the project's own files in a known language other than notebooks
 *   (dependencies and build output excluded).
 */
export function isSourcePath(path) {
  const language = languageOf(path);
  return Boolean(language) && language !== 'Jupyter Notebook' && !isIgnoredPath(path);
}

/**
 * Finds the folder where the code really branches out: starting at the root, goes down while a single
 * subfolder holds at least 80% of the lines (app/src/main/java/com/acme/… in an Android project).
 * @param {Map<string, number>} lines - Path -> lines (production files).
 * @returns {string} The folder, "" for the root, otherwise ending with "/".
 */
export function focusFolder(lines) {
  const total = [...lines.values()].reduce((a, b) => a + b, 0);
  let base = '';
  for (;;) {
    const children = new Map();
    for (const [p, n] of lines) {
      if (!p.startsWith(base)) continue;
      const rest = p.slice(base.length);
      if (!rest.includes('/')) continue;
      const child = rest.slice(0, rest.indexOf('/') + 1);
      children.set(child, (children.get(child) || 0) + n);
    }
    const [top] = [...children].sort((a, b) => b[1] - a[1]);
    if (!top || top[1] < total * 0.8 || children.size === 0) return base;
    base += top[0];
  }
}

const cache = new WeakMap();

/**
 * Reads the source files of a context, once. A group context reuses the results of its members
 * (scripts/lib/group-context.js), with prefixed paths, so no file is read twice.
 * @param {object} ctx - Repository or group context.
 * @returns {{lines: Map<string, number>, uses: Map<string, number>}} Lines per path, and number of production files
 *   using each one (references.js).
 */
export function readSources(ctx) {
  if (cache.has(ctx)) return cache.get(ctx);
  let out;
  if (ctx.parts) {
    out = { lines: new Map(), uses: new Map() };
    for (const part of ctx.parts) {
      const own = readSources(part.ctx);
      for (const field of ['lines', 'uses']) for (const [p, n] of own[field]) out[field].set(`${part.repo}/${p}`, n);
    }
  } else {
    const texts = new Map();
    for (const p of ctx.ownFiles().filter(isSourcePath)) {
      const text = ctx.readText(p);
      if (text != null) texts.set(p, text);
    }
    out = { lines: new Map([...texts].map(([p, text]) => [p, countLines(text)])), uses: countUses(texts, (p) => !isTestPath(p)) };
  }
  cache.set(ctx, out);
  return out;
}

/**
 * Lines of every source file.
 * @param {object} ctx - Repository or group context.
 * @returns {Map<string, number>} Path -> lines.
 */
export const sourceLines = (ctx) => readSources(ctx).lines;
