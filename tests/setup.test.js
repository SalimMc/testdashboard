/**
 * @file Tests of the setup pages: links that go together, the config made from the choices, and the cards that show
 * them.
 */

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { displayCard } from '../site/js/setup/display-card.js';
import { splitLinks } from '../site/js/setup/link-rows.js';
import { linksPage, linksProblem } from '../site/js/setup/links-page.js';
import { reposCard, sectionTable } from '../site/js/setup/repos-view.js';
import { chosenConfig, chosenTarget, createState, generalSections, initialScope, maxRepos, sectionRows } from '../site/js/setup/state.js';
import { normalizeConfig } from '../site/js/shared/config.js';
import { DEFAULT_SETTINGS } from '../site/js/shared/settings.js';

const traits = { database: [], mvvm: false, tests: false, ci: false, docker: false, notebooks: 0 };
const android = { type: 'android', label: 'Android app', confidence: 'high', traits };
const library = { type: 'library', label: 'Library', confidence: 'low', traits };

/**
 * State of a page where repositories o/a (Android) and o/b (library) were read, with o/c not read.
 * @param {object} [changes] - Other values.
 * @param {object} [data] - data.json.
 * @returns {object} State.
 */
const stateWith = (changes = {}, data = {}) => Object.assign(createState(data, 'Europe/Paris'), {
  scope: 'list', repos: ['o/a', 'o/b', 'o/c'].map((repo) => ({ repo })), ticked: new Set(['o/a', 'o/b']),
  detections: new Map([['o/a', { detection: android }], ['o/b', { detection: library }]]), ...changes,
});
const savedConfig = (raw) => ({ config: normalizeConfig(raw).config });

test('links that cannot share a dashboard are explained', () => {
  assert.equal(linksProblem(['o/a', 'https://github.com/o/b'], 10), '');
  assert.equal(linksProblem(['https://github.com/octocat'], 10), '');
  assert.match(linksProblem([], 10), /at least one/);
  assert.match(linksProblem(['https://example.com/a/b'], 10), /Not a GitHub/);
  assert.match(linksProblem(['github.com/org', 'github.com/me'], 10), /org and me can’t share/);
  assert.match(linksProblem(['github.com/org', 'o/a'], 10), /org can’t be combined/);
  assert.match(linksProblem(['o/a', 'o/b', 'o/c'], 2), /Remove 1/);
});

test('the links page has one field per link, with its kind once refused', () => {
  assert.deepEqual(splitLinks(' o/a,\n o/b '), ['o/a', 'o/b']);
  assert.doesNotMatch(linksPage([''], { max: 10 }), /data-remove/);
  const html = linksPage(['github.com/org', 'o/"a'], { max: 2, problem: 'No <b>' });
  assert.equal(html.match(/name="link"/g).length, 2);
  assert.match(html, /Profile or organization/);
  assert.match(html, /No &lt;b&gt;/);
  assert.match(html, /value="o\/&quot;a"/);
  assert.doesNotMatch(html, /data-add/); // full
});

test('the scope shown first is the one of the current config', () => {
  const org = { login: 'Org', type: 'Organization' };
  assert.equal(initialScope(null, org), 'group');
  assert.equal(initialScope(null, { login: 'me', type: 'User' }), 'pick');
  assert.equal(initialScope(savedConfig({ target: 'org' }).config, org), 'profile');
  assert.equal(initialScope(savedConfig({ target: { kind: 'group', repos: ['o/a'] }, settings: { account: 'org' } }).config, org), 'pick');
  assert.equal(initialScope(savedConfig({ target: { kind: 'group', repos: ['o/a'], top: { login: 'org', count: 5, days: 30 } }, settings: { account: 'org' } }).config, org), 'top');
});

test('the target follows the scope and the ticked repositories', () => {
  const account = { login: 'o', type: 'User' };
  assert.deepEqual(chosenTarget(stateWith()), { kind: 'group', repos: ['o/a', 'o/b'] });
  const top = { count: 2, days: 90 };
  assert.deepEqual(chosenTarget(stateWith({ scope: 'top', account, top })), { kind: 'group', repos: ['o/a', 'o/b'], top: { login: 'o', ...top } });
  assert.deepEqual(chosenTarget(stateWith({ scope: 'group', account })), { kind: 'group', org: 'o', exclude: ['o/c'] });
  assert.deepEqual(chosenTarget(stateWith({ scope: 'profile', account })), { kind: 'user', login: 'o' });
  assert.equal(chosenConfig(stateWith({ ticked: new Set() })), null);
  assert.equal(maxRepos(stateWith()), 10);
  assert.ok(maxRepos(stateWith({ scope: 'group', account })) > 10);
});

test('the config keeps only what differs from the recommendations, and is valid', () => {
  const plain = chosenConfig(stateWith());
  assert.equal(plain.repoSections, undefined);
  assert.deepEqual(plain.settings, { timezone: 'Europe/Paris' });
  const chosen = chosenConfig(stateWith({ scope: 'pick', account: { login: 'me', type: 'User' }, chosen: new Map([['o/b', ['code', 'overview']]]), sections: ['projects'] }));
  assert.deepEqual(chosen.repoSections, { 'o/b': ['overview', 'code'] }); // in the order of the catalog
  assert.deepEqual(chosen.sections, ['projects']);
  assert.equal(chosen.settings.account, 'me');
  assert.ok(normalizeConfig(chosen).ok, normalizeConfig(chosen).errors?.join());
});

test('reconfiguring shows the saved choices again', () => {
  const state = stateWith({}, savedConfig({ target: { kind: 'group', repos: ['o/a'] }, sections: ['projects', 'trends'], repoSections: { 'O/A': ['overview'] }, settings: { clock: '12h' } }));
  assert.deepEqual(generalSections(state).filter((s) => s.on).map((s) => s.id), ['projects', 'trends']);
  assert.deepEqual(sectionRows(state)[0].chosen, ['overview']);
  assert.equal(state.settings.clock, '12h');
});

test('the dashboard of a person offers their profile, not the list of contributors', () => {
  const ids = (type) => generalSections(stateWith({ scope: 'pick', account: { login: 'me', type } })).map((s) => s.id);
  assert.ok(!ids('User').includes('contributors'));
  assert.ok(ids('Organization').includes('contributors'));
  const pick = (profile) => chosenConfig(stateWith({ scope: 'pick', account: { login: 'me', type: 'User' }, profile })).profileSections;
  assert.equal(pick(null), undefined);
  assert.deepEqual(pick(['work']), ['work']);
});

test('the general sections are written only when they are not the recommended ones', () => {
  const state = (sections) => stateWith({ scope: 'group', account: { login: 'o', type: 'Organization' }, sections });
  assert.equal(chosenConfig(state(null)).sections, undefined);
  const all = generalSections(state(null)).map((s) => s.id);
  assert.ok(all.includes('badges'));
  assert.deepEqual(chosenConfig(state(all.filter((id) => id !== 'badges'))).sections, all.filter((id) => id !== 'badges'));
});

test('the section table offers special sections only where they were found', () => {
  const html = sectionTable(sectionRows(stateWith({ ticked: new Set(['o/a', 'o/b', 'o/c']) })));
  assert.match(html, /data-repo="o\/a" value="screens"[^>]*checked/);
  assert.doesNotMatch(html, /data-repo="o\/b" value="screens"/);
  assert.match(html, /data-read="o\/c"/); // not read yet: can be asked for
  const alone = sectionTable(sectionRows(stateWith({ ticked: new Set(['o/a']) })));
  assert.doesNotMatch(alone, /value="contributors"/); // the general view already says it
  assert.match(sectionTable([]), /Tick a repository/);
});

test('the repository cells stop at the limit and escape GitHub texts', () => {
  const state = stateWith({ scope: 'pick', repos: [{ repo: 'o/a', description: '<b>', commits: 3 }, { repo: 'o/b' }], ticked: new Set(['o/a']), estimated: true });
  const html = reposCard(state, { max: 1, person: true });
  assert.match(html, /value="o\/a" checked/);
  assert.match(html, /value="o\/b" disabled/);
  assert.match(html, /about 3 commits/);
  assert.match(html, /&lt;b&gt;/);
  assert.match(html, /id="topDays"/);
  assert.doesNotMatch(reposCard(state, { max: 1, person: false }), /id="topDays"/); // organizations: last push only
  const auto = reposCard({ ...state, scope: 'top' }, { max: 10, person: true });
  assert.match(auto, /value="o\/a" checked disabled/); // the build makes the list: nothing to tick
  assert.doesNotMatch(auto, /toggleAll/);
});

test('the display card shows the settings', () => {
  const html = displayCard({ ...DEFAULT_SETTINGS, period: 'month', title: '"x"' }, { title: 'Org', bots: false });
  assert.match(html, /value="month" checked/);
  assert.match(html, /value="&quot;x&quot;"/);
  assert.match(html, /Commits per month/);
  assert.doesNotMatch(html, /hideBots/);
});
