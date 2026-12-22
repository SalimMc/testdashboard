/**
 * @file What `git log --numstat` does not say about the commits, for the badges: length and co-authors of the messages,
 * files moved and deleted, and the letters typed in the code. Only counts are kept, never the messages or the code.
 */

import { gitLines } from './git.js';
import { isSourcePath } from './sources.js';

const RS = '\x1e'; // starts every commit
const US = '\x1f'; // ends its message

/** Lines added from which the letters are not counted: reading them all would take minutes. */
const MAX_LINES = 4_000_000;

/** Components of an interface (Compose, SwiftUI, Flutter). */
const COMPONENT = /@Composable\b|:\s{0,4}some View\b|\bextends State(less|ful)Widget\b/;

/** Calls that move from one screen to another. */
const ROUTE = /\b(navigate|popBackStack|pushNamed|pushReplacement)\(|\brouter\.(push|replace)\(|\bNavigator\.\w{1,40}\(/;

const occurrences = (text, pattern) => (text.match(pattern) || []).length;

/**
 * Reads the messages and the files moved or deleted.
 * @param {AsyncIterable<string>} lines - Output of `git log --name-status`: RS, hash, message and US, then the files.
 * @returns {Promise<Map<string, {message: number, shared: number, moved: number, deleted: number}>>} By hash; `message`:
 *   characters, `shared`: 1 with a co-author.
 */
export async function parseMessages(lines) {
  const out = new Map();
  let current = null;
  let body = null; // lines of the message being read
  for await (const line of lines) {
    let text = line;
    if (line.startsWith(RS)) {
      const space = line.indexOf(' ');
      current = { message: 0, shared: 0, moved: 0, deleted: 0 };
      out.set(line.slice(1, space), current);
      body = [];
      text = line.slice(space + 1);
    }
    if (body) {
      body.push(text.replace(US, ''));
      if (!text.endsWith(US)) continue;
      const message = body.join('\n').trim();
      Object.assign(current, { message: message.length, shared: Number(/^co-authored-by:/im.test(message)) });
      body = null;
    } else if (/^R\d*\t/.test(text)) current.moved++;
    else if (text.startsWith('D\t')) current.deleted++;
  }
  return out;
}

/**
 * Counts letters in the lines added to the source files.
 * @param {AsyncIterable<string>} lines - Output of `git log -p --unified=0`, each commit starting with RS and its hash.
 * @param {number} [limit] - Lines added after which it gives up.
 * @returns {Promise<Map<string, object> | null>} By hash: { a, s (most in one line), banana, blank, components, routes };
 *   null over the limit.
 */
export async function parseLetters(lines, limit = MAX_LINES) {
  const out = new Map();
  let current = null;
  let inside = false; // in the changes of a file, not in its header
  let counted = false;
  let total = 0;
  for await (const line of lines) {
    if (line.startsWith(RS)) {
      current = { a: 0, s: 0, banana: 0, blank: 0, components: 0, routes: 0 };
      out.set(line.slice(1), current);
      inside = false;
    } else if (line.startsWith('diff --git ')) inside = false;
    else if (line.startsWith('@@')) inside = true;
    else if (!inside) {
      if (line.startsWith('+++ ')) counted = line.startsWith('+++ b/') && isSourcePath(line.slice(6).trimEnd());
    } else if (counted && line.startsWith('+')) {
      if (++total > limit) return null;
      const code = line.slice(1);
      current.a += occurrences(code, /a/gi);
      current.s = Math.max(current.s, occurrences(code, /s/gi));
      current.banana += occurrences(code, /[bn]a/gi);
      current.blank += Number(!code.trim());
      current.components += Number(COMPONENT.test(code));
      current.routes += Number(ROUTE.test(code));
    }
  }
  return out;
}

/**
 * Reads the details of the commits of a clone.
 * @param {string} dir - Repository folder.
 * @param {number} limit - Maximum number of commits (newest kept).
 * @returns {Promise<Map<string, object>>} By hash: the counts of parseMessages() and parseLetters().
 */
export async function readCommitDetails(dir, limit) {
  const log = (...options) => gitLines(dir, 'log', `--max-count=${limit}`, '--no-color', ...options);
  const details = await parseMessages(log('-M', '--name-status', `--format=${RS}%H %B${US}`));
  const letters = await parseLetters(log('-p', '--unified=0', '--no-renames', '--no-ext-diff', '--no-textconv', '--no-merges', `--format=${RS}%H`));
  for (const [sha, counts] of letters || []) if (details.has(sha)) Object.assign(details.get(sha), counts);
  return details;
}
