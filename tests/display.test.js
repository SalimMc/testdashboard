/**
 * @file Tests of how the dashboard shows time and finds its way: settings, periods, date formats, time zone search,
 * name and picture, and the tabs of the "By repository" page.
 */

import { afterEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { fmtDateTime, fmtHour, periodLabels, perPeriod, setDateStyle, weekdayOrder } from '../site/js/core/dates.js';
import { fmtNum } from '../site/js/core/format.js';
import { foldRest, LISTED } from '../site/js/core/fold.js';
import { intl, useDictionary } from '../site/js/core/i18n.js';
import { defaultTitle, largePictureOf, LOGO, pictureOf } from '../site/js/core/identity.js';
import { untilNextCheck, updateFor } from '../site/js/dashboard/live.js';
import { BY_REPO, repoHash, repoNav, resolveHash, sameSection, tabLinks } from '../site/js/dashboard/tabs.js';
import { fmtHours } from '../site/js/sections/pull-requests.js';
import { searchZones } from '../site/js/setup/timezones.js';
import { createPeriod } from '../site/js/shared/period.js';
import { DEFAULT_SETTINGS, readSettings, WEEKDAYS } from '../site/js/shared/settings.js';

const at = (iso) => Date.parse(`${iso}T15:00:00Z`) / 1000;
const day = (t) => new Date(t * 1000).toISOString().slice(0, 10);

afterEach(() => setDateStyle());

test('settings accept only known choices', () => {
  const errors = [];
  assert.deepEqual(readSettings({ period: 'month', weekStart: 'sunday', clock: '12h', account: 'octocat' }, errors),
    { ...DEFAULT_SETTINGS, period: 'month', weekStart: 'sunday', clock: '12h', account: 'octocat' });
  assert.deepEqual(errors, []);
  readSettings({ period: 'year', weekStart: 'mon', dateFormat: 'iso', clock: '25h', account: 'not a login' }, errors);
  assert.equal(errors.length, 5, errors.join('\n'));
});

test('a week can start on any day', () => {
  const starts = WEEKDAYS.map((weekStart) => day(createPeriod({ period: 'week', weekStart }).start(at('2026-12-12')))); // a Saturday
  assert.deepEqual(starts, ['2026-12-07', '2026-12-08', '2026-12-09', '2026-12-10', '2026-12-11', '2026-12-12', '2026-12-06']);
  const week = createPeriod({ period: 'week', weekStart: 'monday' });
  assert.equal(day(week.next(week.start(at('2026-12-31')))), '2027-01-04');
});

test('a month goes from its first to its last day', () => {
  const month = createPeriod({ period: 'month', weekStart: 'monday' });
  assert.equal(day(month.start(at('2026-02-28'))), '2026-02-01');
  assert.equal(day(month.next(month.start(at('2026-12-31')))), '2027-01-01');
});

test('labels follow the date format', () => {
  const weeks = ['2026-11-30', '2026-12-07'];
  assert.deepEqual(periodLabels(weeks), ['30 Nov', '7 Dec']);
  const labelsWith = (settings) => {
    setDateStyle(settings);
    return periodLabels(weeks);
  };
  assert.deepEqual(labelsWith({ dateFormat: 'month-day' }), ['Nov 30', 'Dec 7']);
  assert.deepEqual(labelsWith({ dateFormat: 'numeric' }), ['30/11', '07/12']);
  assert.deepEqual(labelsWith({ dateFormat: 'week-number' }), ['W49', 'W50']);
  assert.deepEqual(periodLabels(['2026-12-28', '2027-01-04']), ['W53 2026', 'W1 2027']);
  assert.deepEqual(labelsWith({ period: 'month' }), ['Nov 2026', 'Dec 2026']);
  assert.equal(perPeriod('Commits'), 'Commits per month');
});

test('hours and weekdays follow the settings', () => {
  assert.equal(fmtHour(14), '14:00');
  setDateStyle({ clock: '12h', timezone: 'Asia/Tokyo', weekStart: 'sunday' });
  assert.deepEqual([0, 12, 14].map(fmtHour), ['12 AM', '12 PM', '2 PM']);
  assert.equal(fmtDateTime('2026-12-12T20:05:00Z'), '13 Dec 2026, 5:05 AM');
  assert.deepEqual(weekdayOrder().slice(0, 2), [{ index: 6, name: 'Sun' }, { index: 0, name: 'Mon' }]);
});

test('time zones are found by city, country or offset', () => {
  const zones = (query) => searchZones(query).map((z) => z.zone);
  assert.deepEqual(zones('Suisse'), ['Europe/Zurich']);
  assert.ok(zones('new york').includes('America/New_York'));
  assert.ok(zones('utc+9').includes('Asia/Tokyo'));
  assert.ok(zones('UTC +09').includes('Asia/Tokyo'));
  assert.ok(searchZones('utc+1').every((z) => z.offset === 'UTC+1'));
  assert.deepEqual(zones('atlantis'), []);
});

test('an account gives its picture and its name, repositories give the logo', () => {
  const list = { kind: 'group', repos: ['o/a', 'o/b'] };
  assert.match(pictureOf({ kind: 'user', login: 'octocat' }, {}), /^https:\/\/github\.com\/octocat\.png/);
  assert.match(pictureOf(list, { account: 'me' }), /\/me\.png/);
  assert.equal(pictureOf({ kind: 'repo', repo: 'o/a' }, {}), LOGO);
  assert.equal(pictureOf(list, {}), LOGO);
  assert.equal(defaultTitle(list, { account: 'me' }), 'me');
  assert.equal(defaultTitle({ kind: 'group', org: 'Org' }), 'Org');
});

const entry = (id, repo) => (repo ? { id, repo, title: id, key: `${id}--${repo.replace('/', '--')}` } : { id, title: id });

test('the sections of each repository are gathered in one tab', () => {
  const sections = [entry('projects'), entry('overview', 'o/a'), entry('activity', 'o/a'), entry('overview', 'o/b')];
  const [projects, a, aActivity, b] = sections;
  assert.deepEqual(resolveHash(sections, ''), { tab: 'projects', section: projects });
  assert.deepEqual(resolveHash(sections, BY_REPO), { tab: BY_REPO, section: a });
  assert.equal(resolveHash(sections, repoHash(sections, a.repo).slice(1)).section, a);
  assert.equal(repoHash(sections, 'o/unknown'), null);
  assert.deepEqual(resolveHash(sections, 'activity--o--a'), { tab: BY_REPO, section: aActivity });
  assert.equal(sameSection(sections, 'o/b', 'activity'), b); // no such page there: its first one
  assert.equal(tabLinks(sections, BY_REPO).match(/<a /g).length, 2);
  assert.doesNotMatch(tabLinks([projects], 'projects'), /By repository/);
  const nav = repoNav(sections, aActivity);
  assert.match(nav, /pick-pill on" href="#activity--o--a"/);
  assert.match(nav, /href="#overview--o--b"/);
});

test('a long list shows its first items and folds the others', () => {
  const html = (n) => foldRest(Array.from({ length: n }, (_, i) => i), (part, from) => `[${from}:${part.length}]`);
  assert.equal(html(LISTED), `[0:${LISTED}]`);
  assert.match(html(LISTED + 3), /^\[0:12\]<details class="rest"><summary>3 more<\/summary>\[12:3\]<\/details>$/);
});

test('an open page checks every hour at five past, and only changes with new data', () => {
  assert.equal(untilNextCheck(new Date(2026, 11, 12, 10, 4)), 60000);
  assert.equal(untilNextCheck(new Date(2026, 11, 12, 10, 5)), 3600000);
  assert.equal(untilNextCheck(new Date(2026, 11, 12, 10, 35)), 1800000);
  const shown = { configured: true, engine: '1.0.0', generatedAt: 'a' };
  assert.equal(updateFor(shown, { ...shown }), 'keep');
  assert.equal(updateFor(shown, { ...shown, generatedAt: 'b' }), 'draw');
  assert.equal(updateFor(shown, { ...shown, generatedAt: 'b', engine: '1.1.0' }), 'reload');
  assert.equal(updateFor(shown, { configured: false }), 'reload');
});

test('the time to merge is in hours, then in days from two days', () => {
  assert.deepEqual([null, 0.01, 1, 3.46, 60].map(fmtHours), ['—', '0.01 hours', '1 hour', '3.46 hours', '2.5 days']);
});

test('a formatter is kept, and changes with the language', () => {
  assert.equal(intl('NumberFormat'), intl('NumberFormat'));
  assert.notEqual(intl('DateTimeFormat', { month: 'short' }), intl('DateTimeFormat', { month: 'long' }));
  assert.equal(fmtNum(1234.5), '1,234.5');
  useDictionary('es', {});
  assert.equal(fmtNum(12345.5), '12.345,5');
  useDictionary('en', {});
});

test('the large picture is the one of the account, or of the only owner of the repositories', () => {
  const login = (target, settings) => /com\/(.+)\.png/.exec(largePictureOf(target, settings) || '')?.[1];
  assert.equal(login({ kind: 'group', repos: ['o/a', 'p/b'] }, { account: 'ann' }), 'ann');
  assert.equal(login({ kind: 'group', org: 'Org' }), 'Org');
  assert.equal(login({ kind: 'user', login: 'bob' }), 'bob');
  assert.equal(login({ kind: 'repo', repo: 'o/a' }), 'o');
  assert.equal(login({ kind: 'group', repos: ['O/a', 'o/b'] }), 'o');
  assert.equal(largePictureOf({ kind: 'group', repos: ['o/a', 'p/b'] }), null);
});
