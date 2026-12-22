/**
 * @file Tests of the workflows: where those of the template run, and the permissions the jobs of the reusable one ask for.
 * GitHub refuses to start a workflow when a job asks for more than the caller grants, so asking for more breaks every existing dashboard.
 */

import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { ENGINE_ROOT } from '../scripts/lib/output.js';

/** Text of a workflow of this repository. */
const workflow = (name) => fs.readFileSync(path.join(ENGINE_ROOT, '.github/workflows', name), 'utf8');

/** What the workflows of the first starter (v1.0.0) grant: the most a job of v1 may ask for. */
const GRANTED = ['contents: read', 'pages: write', 'id-token: write'];

test('the jobs that can write to the dashboard repository run no engine code', () => {
  const jobs = workflow('build.yml').split('\njobs:\n')[1].split(/^ {2}(?=[\w-]+:$)/m).filter(Boolean);
  const free = jobs.filter((job) => !/^ {4}permissions:/m.test(job));
  assert.deepEqual(free.map((job) => job.split(':')[0]), ['save-history', 'readme']);
  for (const job of free) assert.doesNotMatch(job, /actions\/checkout|engine\/|node /);
});

test('build.yml never asks for more than the oldest dashboards grant', () => {
  const lines = workflow('build.yml').split('\n');
  const asked = lines.filter((l) => /^\s+(actions|contents|id-token|issues|packages|pages|pull-requests): (read|write)\b/.test(l)).map((l) => l.trim().replace(/\s+#.*$/, ''));
  assert.ok(asked.includes('contents: read'), 'the build job must stay read-only');
  assert.deepEqual(asked.filter((p) => !GRANTED.includes(p)), []);
  assert.ok(!lines.some((l) => /^\s*permissions:\s*write-all/.test(l)));
});

test('the workflows for the copies of the template never work in the engine or in a fork of it', () => {
  for (const [name, count] of [['dashboard.yml', 2], ['dashboard-refresh.yml', 1]]) {
    const jobs = workflow(name).split('\njobs:\n')[1].split(/^ {2}(?=[\w-]+:$)/m).filter((part) => /^[\w-]+:$/m.test(part) && !/^\s*#/.test(part));
    assert.equal(jobs.length, count, name);
    for (const job of jobs) assert.match(job, /^ {4}if: .*github\.repository != 'SalimMc\/Dashboard-maker' && !github\.event\.repository\.fork/m, name);
  }
});

test('the refresh loop of the copies starts itself again, and the build workflow of the copies', () => {
  assert.match(workflow('dashboard-refresh.yml'), /^ {6}refresh-workflow: dashboard-refresh\.yml$/m);
  assert.match(workflow('refresh.yml'), /build-workflow:[^]*?default: dashboard\.yml/);
});
