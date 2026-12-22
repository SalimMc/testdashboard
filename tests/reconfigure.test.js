/**
 * @file Tests of reconfiguring a dashboard: the build picks the newest saved config, the setup page starts from the
 * links of the current config, and a rebuilt config keeps custom limits.
 */

import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { findConfigFile, newestConfigName } from '../scripts/lib/output.js';
import { buildConfig, normalizeConfig } from '../site/js/shared/config.js';
import { linksOf, savedFor } from '../site/js/setup/current.js';

test('the newest saved config wins over dashboard.config.json', () => {
  assert.equal(newestConfigName(['2026-12-01T09-00-00Z.json', 'README.md', '2026-12-12T10-30-05Z.json', '2026-11-30T23-59-59Z.json']), '2026-12-12T10-30-05Z.json');
  assert.equal(newestConfigName(['notes.txt']), null);
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'host-'));
  const main = path.join(dir, 'dashboard.config.json');
  assert.equal(findConfigFile(main), main); // no folder
  fs.mkdirSync(path.join(dir, 'dashboard-configs'));
  assert.equal(findConfigFile(main), main); // empty folder
  fs.writeFileSync(path.join(dir, 'dashboard-configs', '2026-12-12T10-30-05Z.json'), '{}');
  assert.equal(findConfigFile(main), path.join(dir, 'dashboard-configs', '2026-12-12T10-30-05Z.json'));
});

test('savedFor keeps the current choices only for the same target', () => {
  const org = { target: { kind: 'group', org: 'SwEnt-FestivAR' } };
  assert.equal(savedFor(org, { kind: 'group', org: 'swent-festivar' }), org);
  assert.equal(savedFor(org, { kind: 'group', org: 'other' }), null);
  assert.equal(savedFor(org, { kind: 'group', repos: ['o/a'] }), null);
  assert.equal(savedFor(org, { kind: 'user', login: 'SwEnt-FestivAR' }), null);
  const list = { target: { kind: 'group', repos: ['o/a'] } };
  assert.equal(savedFor(list, { kind: 'group', repos: ['o/a', 'o/b'] }), list); // a repository added
  assert.equal(savedFor({ target: { kind: 'repo', repo: 'O/A' } }, { kind: 'repo', repo: 'o/a' })?.target.repo, 'O/A');
  assert.equal(savedFor(null, { kind: 'repo', repo: 'o/a' }), null);
});

test('linksOf gives one link per field', () => {
  assert.deepEqual(linksOf(null), ['']);
  assert.deepEqual(linksOf({ target: { kind: 'group', repos: ['o/a', 'o/b'] }, settings: {} }), ['https://github.com/o/a', 'https://github.com/o/b']);
  assert.deepEqual(linksOf({ target: { kind: 'group', org: 'SwEnt-FestivAR' }, settings: {} }), ['https://github.com/SwEnt-FestivAR']);
  assert.deepEqual(linksOf({ target: { kind: 'group', repos: ['t/a'] }, settings: { account: 'me' } }), ['https://github.com/me']); // picked from a profile
});

test('a rebuilt config keeps custom limits only', () => {
  const config = buildConfig({ target: { kind: 'group', org: 'o' }, limits: { commits: 3000, pulls: 1000 } });
  assert.deepEqual(config.limits, { commits: 3000 });
  assert.ok(normalizeConfig(config).ok);
  assert.equal(buildConfig({ target: { kind: 'repo', repo: 'o/a' } }).limits, undefined);
});
