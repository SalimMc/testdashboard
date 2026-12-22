/**
 * @file Tests of the data model (classes, enumerations, links, diagram) and of the report on each repository of a group.
 */

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { repoReport, repoState } from '../scripts/lib/repo-report.js';
import { dataClasses, enumerations } from '../scripts/lib/schema/classes.js';
import { entityOf, operationsOf, relationsOf } from '../scripts/lib/schema/links.js';
import { columnsOf } from '../site/js/sections/data-diagram.js';
import { fieldKinds } from '../site/js/sections/data-model.js';
import { pace } from '../site/js/sections/project-report.js';

const entity = (name, fields) => ({ name, fields: Object.entries(fields).map(([n, type]) => ({ name: n, type })) });

test('classes that hold data are read in the folders of the model only', () => {
  const kotlin = 'data class Event(\n  val id: String, // key\n  val tags: Map<String, Int> = mapOf(),\n)\ndata class EventState(val a: Int)\nenum class Kind(val x: Int) { PARTY(1), TALK(2); fun f() = 1 }';
  assert.deepEqual(dataClasses('app/model/Event.kt', kotlin), [{ name: 'Event', source: 'Kotlin', fields: [{ name: 'id', type: 'String' }, { name: 'tags', type: 'Map<String, Int>' }] }]);
  assert.deepEqual(dataClasses('app/ui/Event.kt', kotlin), []);
  assert.deepEqual(enumerations('app/model/Event.kt', kotlin), [{ name: 'Kind', values: ['PARTY', 'TALK'] }]);
  assert.deepEqual(dataClasses('src/models/user.ts', 'export interface User {\n  id: string;\n  name?: string;\n}')[0].fields.map((f) => f.name), ['id', 'name?']);
  assert.deepEqual(dataClasses('Models/User.swift', 'struct User: Codable {\n  let id: String\n  var age: Int = 3\n}')[0].fields.map((f) => f.type), ['String', 'Int']);
});

test('links come from types and from ids', () => {
  const entities = [entity('Event', { id: 'String', owner: 'User' }), entity('User', { friendIds: 'List<String>', eventIds: 'List<String>' }), entity('Task', { eventId: 'String' })];
  assert.deepEqual(relationsOf(entities), [
    { from: 'Event', to: 'User', field: 'owner', many: false, by: 'type' },
    { from: 'User', to: 'Event', field: 'eventIds', many: true, by: 'id' },
    { from: 'Task', to: 'Event', field: 'eventId', many: false, by: 'id' },
  ]);
  const columns = columnsOf(['Event', 'User', 'Task'], relationsOf(entities)); // the circle between Event and User is cut
  assert.ok(columns.get('Task') > columns.get('Event'));
  assert.deepEqual(fieldKinds({ entities, relations: relationsOf(entities) }).map((k) => [k.name, k.value]), [['Links', 3], ['Texts', 1], ['Lists', 1]]);
});

test('collections: what they store and what is done with them', () => {
  const entities = [{ name: 'Chat' }, { name: 'SiteArea' }, { name: 'Company' }];
  assert.deepEqual(['chats', 'areas', 'companies', 'logs'].map((c) => entityOf(c, entities)), ['Chat', 'SiteArea', 'Company', null]);
  assert.deepEqual(operationsOf('ref.document(id).set(x); ref.document(id).delete(); ref.get(); q.addSnapshotListener {}'), { reads: 1, listens: 1, writes: 1, deletes: 1 });
});

const DAY = 86400;
const now = 400 * DAY;

test('state of a repository', () => {
  assert.deepEqual([1, 30, 100, 200].map((days) => repoState(now - days * DAY, false, now)), ['active', 'slow', 'quiet', 'abandoned']);
  assert.deepEqual([repoState(now, true, now), repoState(null, false, now)], ['archived', 'empty']);
});

test('report of a repository: the last 30 days, and the 30 before', () => {
  const iso = (days) => new Date((now - days * DAY) * 1000).toISOString();
  const commits = [[0, 'bot'], [1, 'ann'], [2, 'bob'], [3, 'ann'], [40, 'ann'], [100, 'ann']].map(([days, login]) => ({ sha: `${days}`, subject: 's', login, time: now - days * DAY }));
  const report = repoReport({
    commits, tags: [], archived: false,
    pulls: [{ state: 'closed', merged_at: iso(3) }, { state: 'open', created_at: iso(20), updated_at: iso(10) }, { state: 'open', created_at: iso(20), updated_at: iso(1) }],
    issues: [{ state: 'closed', state_reason: 'completed', created_at: iso(90), closed_at: iso(5) }, { state: 'open', created_at: iso(2) }],
  }, (login) => login === 'bot', now);
  const { state, recent, before, people, merged, solved, opened, waiting, closedIssues, allIssues, latest } = report;
  assert.deepEqual([state, recent, before, people, merged, solved, opened, waiting, closedIssues, allIssues, latest.login], ['active', 3, 1, ['ann', 'bob'], 1, 1, 1, 1, 1, 2, 'ann']);
  assert.equal(pace(report), '200% more commits than in the 30 days before.');
  assert.equal(pace({ ...report, before: 0 }), 'Moving again: nothing in the 30 days before.');
  assert.equal(pace({ ...report, before: 0, isNew: true }), 'Started in the last 30 days.');
  assert.equal(report.isNew, false);
  assert.equal(pace({ state: 'archived', recent: 0, before: 0, latest: null }), 'Nothing was written yet.');
});
