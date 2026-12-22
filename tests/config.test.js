/**
 * @file Tests of site/js/shared/config.js: validation and defaults of dashboard.config.json, the config
 * written by the setup page, and the "new file" link.
 */

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildConfig, DEFAULT_LIMITS, newFileUrl, normalizeConfig } from '../site/js/shared/config.js';
import { DEFAULT_SETTINGS, isTimeZone } from '../site/js/shared/settings.js';

test('a minimal config gets every default', () => {
  const { ok, config } = normalizeConfig({ target: { kind: 'repo', repo: 'o/r' } });
  assert.ok(ok);
  assert.deepEqual(config, {
    version: 1, target: { kind: 'repo', repo: 'o/r' }, projectType: null, sections: null, repoSections: null, profileSections: null,
    settings: { ...DEFAULT_SETTINGS }, limits: { ...DEFAULT_LIMITS },
  });
});

test('the target may be written as a plain link', () => {
  assert.deepEqual(normalizeConfig({ target: 'https://github.com/octocat' }).config.target, { kind: 'user', login: 'octocat' });
});

test('every mistake is reported at once', () => {
  const { ok, errors } = normalizeConfig({
    version: 9, target: { kind: 'repo', repo: 'bad' }, projectType: 'spaceship', sections: ['overview', 'nope'],
    settings: { timezone: 'Mars/Olympus' }, limits: { commits: -1, speed: 3 },
  });
  assert.equal(ok, false);
  assert.equal(errors.length, 7, errors.join('\n'));
});

test('sections must match the target kind and are de-duplicated', () => {
  assert.match(normalizeConfig({ target: 'octocat', sections: ['overview'] }).errors[0], /for repo targets/);
  assert.deepEqual(normalizeConfig({ target: 'o/r', sections: ['code', 'code', 'overview'] }).config.sections, ['code', 'overview']);
});

test('settings and limits are applied', () => {
  const { config } = normalizeConfig({ target: 'o/r', settings: { title: 'My app', timezone: 'Europe/Zurich', hideBots: false }, limits: { commits: 500 } });
  assert.deepEqual(config.settings, { ...DEFAULT_SETTINGS, title: 'My app', timezone: 'Europe/Zurich', hideBots: false });
  assert.equal(config.limits.commits, 500);
  assert.equal(config.limits.pulls, DEFAULT_LIMITS.pulls);
});

test('non-object configs are rejected', () => {
  for (const raw of [null, [], 'text', 3]) assert.equal(normalizeConfig(raw).ok, false);
});

test('buildConfig drops defaults and keeps a stable order', () => {
  const config = buildConfig({ target: { kind: 'repo', repo: 'o/r' }, sections: ['overview'], settings: { title: null, timezone: 'UTC', hideBots: true } });
  assert.deepEqual(config, { version: 1, target: { kind: 'repo', repo: 'o/r' }, sections: ['overview'] });
  assert.deepEqual(Object.keys(buildConfig({ target: { kind: 'user', login: 'x' }, projectType: 'game', settings: { timezone: 'Europe/Paris' } })),
    ['version', 'target', 'projectType', 'settings']);
  assert.ok(normalizeConfig(config).ok);
});

test('newFileUrl opens the GitHub editor with a new dated config file filled in', () => {
  const url = new URL(newFileUrl('me/dash', 'main', '{"a": 1}\n', new Date('2026-12-12T10:30:05.123Z')));
  assert.equal(url.origin + url.pathname, 'https://github.com/me/dash/new/main/dashboard-configs');
  assert.equal(url.searchParams.get('filename'), '2026-12-12T10-30-05Z.json');
  assert.equal(url.searchParams.get('value'), '{"a": 1}\n');
});

test('isTimeZone knows IANA names only', () => {
  assert.ok(isTimeZone('Europe/Zurich'));
  assert.ok(!isTimeZone('Nowhere/City'));
  assert.ok(!isTimeZone(''));
});

test('every example config is valid', async () => {
  const { readdirSync, readFileSync } = await import('node:fs');
  const dir = new URL('../examples/', import.meta.url);
  for (const name of readdirSync(dir)) {
    const result = normalizeConfig(JSON.parse(readFileSync(new URL(name, dir), 'utf8')));
    assert.ok(result.ok, `${name}: ${result.errors.join(', ')}`);
  }
});
