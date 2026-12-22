/**
 * @file Turns a new copy of this repository ("Use this template") into a dashboard repository: removes the engine, which the
 * workflows of the copy read from Dashboard-maker, and puts the README of a dashboard in place. Commits, but does not push.
 *
 * Run once, by the `clean` job of .github/workflows/dashboard.yml, which checks that the repository really is such a copy.
 * Only files that are still as the template gave them are removed: what the owner added or changed stays.
 *
 * Usage: node scripts/clean-copy.js   (from the root of the copy, with its full git history)
 */

import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { git } from './lib/git.js';

/** README of a dashboard repository, which takes the place of the one of the engine. */
export const COPY_README = 'template/README.md';

/** What a dashboard repository keeps from the template. GitHub refuses changes of workflows made by a workflow. */
const KEPT = /^(\.github\/|(LICENSE|NOTICE|\.gitattributes)$)/;

/**
 * Chooses the files to remove from a copy.
 * @param {Map<string, string>} first - Files of the first commit: path -> hash of the content.
 * @param {Map<string, string>} now - Files of the current commit, in the same form.
 * @returns {string[]} Paths that come from the template, did not change since, and are of no use to a dashboard.
 */
export function filesToRemove(first, now) {
  return [...now].filter(([file, hash]) => first.get(file) === hash && !KEPT.test(file)).map(([file]) => file);
}

/**
 * Lists the files of a commit.
 * @param {string} dir - Repository folder.
 * @param {string} commit - Commit.
 * @returns {Map<string, string>} Path -> hash of the content.
 */
function filesOf(dir, commit) {
  return new Map(git(dir, 'ls-tree', '-r', '-z', commit).split('\0').filter(Boolean).map((line) => {
    const [info, file] = line.split('\t');
    return [file, info.split(' ')[2]];
  }));
}

/**
 * Cleans a copy and commits the result.
 * @param {string} dir - Folder of the copy, on its branch, with its full history.
 * @returns {number} Number of files removed.
 */
export function cleanCopy(dir) {
  const roots = git(dir, 'rev-list', '--max-parents=0', 'HEAD').trim().split('\n');
  if (roots.length !== 1) throw new Error('This repository has several first commits: it is not a new copy of the template.');
  const now = filesOf(dir, 'HEAD');
  const removed = filesToRemove(filesOf(dir, roots[0]), now);
  if (!removed.length) return 0;
  git(dir, 'rm', '-q', '--', ...removed);
  if (removed.includes('README.md') && now.has(COPY_README)) {
    git(dir, 'update-index', '--add', '--cacheinfo', `100644,${now.get(COPY_README)},README.md`);
    git(dir, 'checkout', '--', 'README.md');
  }
  git(dir, '-c', 'user.name=github-actions[bot]', '-c', 'user.email=41898282+github-actions[bot]@users.noreply.github.com',
    'commit', '-q', '-m', 'Keep only the files of the dashboard');
  return removed.length;
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  console.log(`${cleanCopy(process.cwd())} files of the engine removed.`);
}
