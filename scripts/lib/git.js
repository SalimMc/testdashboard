/**
 * @file Git access: clone the analyzed repository and read it safely.
 *
 * Security rules (see docs/security.md): the analyzed repository is untrusted. Git is always called with an
 * argument array (never through a shell), the repository name is validated before it reaches a URL, LFS files
 * and hooks are never fetched or run, and files are read only if they are regular files under a size cap.
 */

import { execFileSync, spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { createInterface } from 'node:readline';
import { isRepoFullName } from '../../site/js/shared/targets.js';

/** Files bigger than this are never read as text (they are counted, not parsed). */
export const MAX_TEXT_BYTES = 1024 * 1024;

const GIT_ENV = { ...process.env, GIT_TERMINAL_PROMPT: '0', GIT_LFS_SKIP_SMUDGE: '1' };

/**
 * Runs git in a repository and returns its standard output.
 * @param {string} dir - Repository folder.
 * @param {...string} args - Git arguments.
 * @returns {string} Standard output, as UTF-8.
 */
export function git(dir, ...args) {
  return execFileSync('git', ['-C', dir, '-c', 'core.hooksPath=/dev/null', ...args], {
    encoding: 'utf8', maxBuffer: 1 << 30, env: GIT_ENV, stdio: ['ignore', 'pipe', 'pipe'],
  });
}

/**
 * Runs git in a repository and gives its standard output line by line, for outputs too big to be held in memory.
 * @param {string} dir - Repository folder.
 * @param {...string} args - Git arguments.
 * @returns {AsyncGenerator<string>} Lines; git is stopped when the reader stops.
 */
export async function* gitLines(dir, ...args) {
  const child = spawn('git', ['-C', dir, '-c', 'core.hooksPath=/dev/null', ...args], { env: GIT_ENV, stdio: ['ignore', 'pipe', 'ignore'] });
  const ended = new Promise((resolve, reject) => {
    child.once('error', reject);
    child.once('close', resolve);
  });
  ended.catch(() => {}); // thrown below, once the output is read
  try {
    yield* createInterface({ input: child.stdout, crlfDelay: Infinity });
    const code = await ended;
    if (code) throw new Error(`git ${args[0]} stopped with code ${code}`);
  } finally {
    child.kill();
  }
}

/**
 * Clones a public GitHub repository with its full history (needed for authors and dates).
 * Does nothing when the folder already holds a clone, which makes local re-runs fast.
 * @param {string} repo - "owner/name", validated again here because it goes into a URL.
 * @param {string} dir - Destination folder.
 * @returns {void}
 */
export function cloneRepo(repo, dir) {
  if (!isRepoFullName(repo)) throw new Error(`Invalid repository name: ${repo}`);
  if (fs.existsSync(path.join(dir, '.git'))) return;
  fs.mkdirSync(path.dirname(dir), { recursive: true });
  execFileSync('git', ['-c', 'core.hooksPath=/dev/null', 'clone', '--quiet', '--no-recurse-submodules', `https://github.com/${repo}.git`, dir], {
    stdio: ['ignore', 'inherit', 'inherit'], env: GIT_ENV,
  });
}

/**
 * Lists the files tracked on the checked-out branch.
 * @param {string} dir - Repository folder.
 * @returns {string[]} Repository-relative paths with forward slashes.
 */
export function listFiles(dir) {
  return git(dir, 'ls-files', '-z').split('\0').filter(Boolean);
}

/**
 * Lists the tags, latest first.
 * @param {string} dir - Repository folder.
 * @returns {{tag: string, time: number}[]} Names and dates (unix seconds): of the tag, or of its commit for a lightweight one.
 */
export function listTags(dir) {
  return git(dir, 'for-each-ref', 'refs/tags', '--sort=-creatordate', '--format=%(creatordate:unix) %(refname:strip=2)').split('\n').filter(Boolean)
    .map((line) => ({ time: Number(line.slice(0, line.indexOf(' '))), tag: line.slice(line.indexOf(' ') + 1) })).filter((t) => t.time);
}

/**
 * Reads a tracked file as text, refusing symbolic links, paths leaving the clone and files over MAX_TEXT_BYTES.
 * @param {string} dir - Repository folder.
 * @param {string} rel - Repository-relative path.
 * @returns {string | null} The content, or null when the file cannot or should not be read.
 */
export function readText(dir, rel) {
  const root = path.resolve(dir);
  const file = path.resolve(root, rel);
  if (!file.startsWith(root + path.sep)) return null;
  try {
    const st = fs.lstatSync(file);
    if (!st.isFile() || st.size > MAX_TEXT_BYTES) return null;
    const text = fs.readFileSync(file, 'utf8');
    return text.includes('\0') ? null : text;
  } catch {
    return null;
  }
}

/**
 * Size of a tracked file in bytes, without following symbolic links.
 * @param {string} dir - Repository folder.
 * @param {string} rel - Repository-relative path.
 * @returns {number} The size, or 0 when the file is missing or not a regular file.
 */
export function fileSize(dir, rel) {
  try {
    const st = fs.lstatSync(path.join(dir, rel));
    return st.isFile() ? st.size : 0;
  } catch {
    return 0;
  }
}
