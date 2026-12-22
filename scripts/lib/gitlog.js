/**
 * @file Reads the commit history of the analyzed repository with `git log --numstat` and parses it.
 * The parser is a pure function so that it can be tested on fixed text.
 */

import { git } from './git.js';

const RS = '\x1e'; // record separator: starts every commit
const US = '\x1f'; // unit separator: between the header fields

/** `git log` format matching parseGitLog(): hash, author time, author name, author email, parents, subject. */
export const LOG_FORMAT = `${RS}%H${US}%at${US}%an${US}%ae${US}%P${US}%s`;

/**
 * @typedef {object} Commit
 * @property {string} sha - Full hash.
 * @property {number} time - Author time, unix seconds (when it was written).
 * @property {string} name - Author name as recorded by git.
 * @property {string} email - Author email as recorded by git.
 * @property {boolean} merge - True for commits with more than one parent.
 * @property {string} subject - First line of the message.
 * @property {number} add - Lines added (binary files count 0).
 * @property {number} del - Lines deleted.
 * @property {{path: string, add: number, del: number}[]} files - Files changed.
 */

/**
 * Parses the output of `git log --format=LOG_FORMAT --numstat --no-renames`.
 * @param {string} text - Raw git output.
 * @returns {Commit[]} Commits in the order git printed them (newest first).
 */
export function parseGitLog(text) {
  const commits = [];
  for (const record of text.split(RS)) {
    if (!record.trim()) continue;
    const [header, ...lines] = record.split('\n');
    const [sha, time, name, email, parents, subject] = header.split(US);
    const commit = { sha, time: Number(time), name, email, merge: parents.trim().split(' ').length > 1, subject, add: 0, del: 0, files: [] };
    for (const line of lines) {
      const m = /^(\d+|-)\t(\d+|-)\t(.+)$/.exec(line);
      if (!m) continue;
      const add = m[1] === '-' ? 0 : Number(m[1]);
      const del = m[2] === '-' ? 0 : Number(m[2]);
      commit.files.push({ path: m[3], add, del });
      commit.add += add;
      commit.del += del;
    }
    commits.push(commit);
  }
  return commits;
}

/**
 * Reads the history of the checked-out branch.
 * @param {string} dir - Repository folder.
 * @param {number} limit - Maximum number of commits (newest kept).
 * @returns {Commit[]} Commits, newest first.
 */
export function readCommits(dir, limit) {
  const out = git(dir, 'log', `--max-count=${limit}`, `--format=${LOG_FORMAT}`, '--numstat', '--no-renames');
  return parseGitLog(out);
}
