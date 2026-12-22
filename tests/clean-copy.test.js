/**
 * @file Tests of the cleaning of a new copy of the template: what is removed, what stays.
 */

import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { cleanCopy, COPY_README, filesToRemove } from '../scripts/clean-copy.js';
import { listFiles } from '../scripts/lib/git.js';
import { ENGINE_ROOT } from '../scripts/lib/output.js';
import { createGitRepo } from './helpers/git-repo.js';

const TEMPLATE = {
  '.github/workflows/dashboard.yml': 'on: push', '.gitattributes': '* text=auto', LICENSE: 'Apache', NOTICE: 'SalimMc',
  'README.md': 'The engine', [COPY_README]: 'My dashboard', 'scripts/build.js': 'build', 'docs/été.md': 'accents', 'package.json': '{}',
};
const KEPT = ['.gitattributes', '.github/workflows/dashboard.yml', 'LICENSE', 'NOTICE', 'README.md'];

/** A repository with the template as its first commit, then the given commits. */
function copy(...commits) {
  const repo = createGitRepo();
  [TEMPLATE, ...commits].forEach((files) => repo.commit('Paul', 'paul@example.com', '2026-01-01T10:00:00Z', files));
  return repo.dir;
}
const readme = (dir) => fs.readFileSync(path.join(dir, 'README.md'), 'utf8');

test('only unchanged files of the template are removed', () => {
  const first = new Map([['a.js', '1'], ['b.js', '2'], ['.github/x.yml', '3'], ['LICENSE', '4']]);
  assert.deepEqual(filesToRemove(first, new Map([...first, ['b.js', '9'], ['new.js', '1']])), ['a.js']);
});

test('a new copy becomes a dashboard repository, once', () => {
  const dir = copy();
  assert.equal(cleanCopy(dir), 5);
  assert.deepEqual(listFiles(dir).sort(), KEPT);
  assert.equal(readme(dir), 'My dashboard');
  assert.equal(cleanCopy(dir), 0, 'nothing left to remove');
});

test('what the owner added or changed stays', () => {
  const dir = copy({ 'dashboard-configs/1.json': '{}', 'docs/notes.md': 'mine', 'README.md': 'Paul' });
  cleanCopy(dir);
  assert.deepEqual(listFiles(dir).sort(), [...KEPT, 'dashboard-configs/1.json', 'docs/notes.md'].sort());
  assert.equal(readme(dir), 'Paul');
});

test('the README given to the copies exists', () => {
  assert.ok(fs.existsSync(path.join(ENGINE_ROOT, COPY_README)));
});
