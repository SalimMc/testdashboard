/**
 * @file Consistency tests: every section of the catalog has an analyzer and a renderer, and the catalog
 * recommends the right sections for each kind of project.
 */

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ANALYZERS } from '../scripts/analyzers/index.js';
import { RENDERERS } from '../site/js/sections/index.js';
import { defaultSections, fitsTarget, SECTION_IDS, sectionInfo, sectionsFor } from '../site/js/shared/sections.js';
import { PROJECT_TYPE_IDS, projectType } from '../site/js/shared/project-types.js';

const noTraits = { database: [], mvvm: false, tests: false, ci: false, docker: false, notebooks: 0 };

test('catalog, analyzers and renderers list the same sections', () => {
  assert.deepEqual(Object.keys(ANALYZERS).sort(), [...SECTION_IDS].sort());
  assert.deepEqual(Object.keys(RENDERERS).sort(), [...SECTION_IDS].sort());
  for (const id of SECTION_IDS) {
    assert.equal(typeof ANALYZERS[id].analyze, 'function', id);
    assert.equal(typeof RENDERERS[id].render, 'function', id);
  }
});

test('generic repository sections are always recommended', () => {
  for (const type of PROJECT_TYPE_IDS) {
    const ids = defaultSections('repo', { type, traits: noTraits });
    for (const id of ['overview', 'contributors', 'activity', 'pull-requests', 'issues', 'code']) assert.ok(ids.includes(id), `${type}: ${id}`);
  }
});

test('project-specific sections follow the type and traits', () => {
  assert.ok(defaultSections('repo', { type: 'android', traits: noTraits }).includes('screens'));
  assert.ok(defaultSections('repo', { type: 'web-frontend', frameworks: ['React'], traits: noTraits }).includes('routes'));
  assert.ok(!defaultSections('repo', { type: 'web-frontend', frameworks: [], traits: noTraits }).includes('routes'));
  assert.ok(defaultSections('repo', { type: 'game', traits: noTraits }).includes('game'));
  assert.ok(defaultSections('repo', { type: 'library', traits: { ...noTraits, database: ['SQLite'] } }).includes('data-model'));
  assert.ok(!defaultSections('repo', { type: 'library', traits: noTraits }).includes('screens'));
});

test('user targets get user sections and the shared ones, all recommended', () => {
  const sections = sectionsFor('user', null);
  assert.deepEqual(sections.map((s) => s.id), ['profile', 'repositories', 'languages', 'contributions', 'trends']);
  assert.ok(sections.every((s) => s.isRecommended));
  assert.ok(fitsTarget(sectionInfo('trends'), 'repo') && fitsTarget(sectionInfo('trends'), 'user'));
  assert.ok(!fitsTarget(sectionInfo('profile'), 'repo'));
});

test('unknown project types fall back to "library"', () => {
  assert.equal(projectType('nope').id, 'library');
});
