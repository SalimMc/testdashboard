/**
 * @file Code rules enforced by the test suite (see AGENTS.md and docs/development.md):
 *   - no source file longer than MAX_LINES lines;
 *   - every JavaScript file starts with a @file comment;
 *   - every exported function or constant is preceded by a JSDoc comment.
 */

import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { ENGINE_ROOT } from '../scripts/lib/output.js';

const MAX_LINES = 220;
const FOLDERS = ['scripts', 'site', 'tests'];

/**
 * Lists the files of a folder recursively.
 * @param {string} dir - Folder.
 * @returns {string[]} Absolute paths.
 */
function walk(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(dir, e.name)) : [path.join(dir, e.name)]));
}

const files = FOLDERS.flatMap((f) => walk(path.join(ENGINE_ROOT, f))).filter((f) => /\.(js|css|html)$/.test(f));
const rel = (f) => path.relative(ENGINE_ROOT, f).replace(/\\/g, '/');

test(`no file is longer than ${MAX_LINES} lines`, () => {
  const long = files.map((f) => [rel(f), fs.readFileSync(f, 'utf8').split('\n').length]).filter(([, n]) => n > MAX_LINES);
  assert.deepEqual(long, [], 'split these files into smaller modules');
});

test('every JavaScript file starts with a @file comment', () => {
  const missing = files.filter((f) => f.endsWith('.js') && !/^\/\*\*\s*\n\s*\*\s*@file /.test(fs.readFileSync(f, 'utf8'))).map(rel);
  assert.deepEqual(missing, []);
});

test('every export is documented with JSDoc', () => {
  const undocumented = [];
  for (const f of files.filter((x) => x.endsWith('.js') && !x.includes(`${path.sep}tests${path.sep}`))) {
    const lines = fs.readFileSync(f, 'utf8').split('\n');
    lines.forEach((line, i) => {
      if (!/^export (async )?(function|const)\b/.test(line)) return;
      let j = i - 1;
      while (j >= 0 && lines[j].trim() === '') j--;
      if (!lines[j]?.trim().endsWith('*/')) undocumented.push(`${rel(f)}:${i + 1}`);
    });
  }
  assert.deepEqual(undocumented, []);
});
