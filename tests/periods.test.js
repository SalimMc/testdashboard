/**
 * @file What happened in each period and on each day, the Markdown copy of a week, and one person behind several names.
 */

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { dailySeries, MAX_DAYS, sumPerDay } from '../scripts/lib/daily.js';
import { createIdentities } from '../scripts/lib/identities.js';
import { compactIssue, isSolved } from '../scripts/lib/items.js';
import { periodDetails } from '../scripts/lib/period-details.js';
import { useDictionary } from '../site/js/core/i18n.js';
import { activityMarkdown, mdTable, mdText } from '../site/js/sections/activity-markdown.js';
import { createPeriod } from '../site/js/shared/period.js';

const at = (iso) => Date.parse(iso) / 1000;
const NOW = at('2026-12-11T12:00:00Z');
const commit = (iso, login, add, del, repo) => ({ time: at(iso), login, add, del, repo, files: [{ path: 'a.js', add, del }] });
const commits = [commit('2026-12-09T10:00:00Z', 'ann', 10, 2, 'o/a'), commit('2026-12-08T10:00:00Z', 'ann', 5, 0, 'o/b'), commit('2026-12-01T10:00:00Z', 'bob', 7, 1, 'o/a')];
const pulls = [{ number: 4, title: 'A | B', login: 'ann', repo: 'o/a', state: 'closed', created_at: '2026-12-01T00:00:00Z', merged_at: '2026-12-08T00:00:00Z', closed_at: '2026-12-08T00:00:00Z' }];
const issue = (number, state_reason) => ({ number, title: 'Bug', login: 'ann', state: 'closed', state_reason, created_at: '2026-12-02T00:00:00Z', closed_at: '2026-12-09T00:00:00Z', assignees: [{ login: 'bob' }], labels: [], repo: 'o/a' });
const issues = [issue(1, 'completed'), issue(2, 'not_planned')];
const screens = [{ key: 'Home', feature: 'main', login: 'ann', created: at('2026-12-09T00:00:00Z') }];
const periods = () => periodDetails({ commits, pulls, issues, screens }, NOW, createPeriod());

test('each event goes to its week', () => {
  const [before, current] = periods();
  assert.equal(current.start, '2026-12-07');
  assert.deepEqual([current.commits, current.add, current.del, current.prsMerged, current.prsOpened, current.issuesSolved, current.screens.length], [2, 15, 2, 1, 0, 1, 1]);
  assert.deepEqual([before.commits, before.prsOpened, before.issuesOpened, before.issuesSolved], [1, 1, 2, 0]);
  assert.deepEqual(current.people, [['ann', 2]]);
  assert.deepEqual(current.repos, [['o/a', 1], ['o/b', 1]]);
  assert.deepEqual([current.merged[0].n, current.solved[0].people], [4, ['bob']]);
  assert.equal(periodDetails({ commits: [], pulls: [], issues: [] }, NOW, createPeriod()).length, 1, 'an empty project still has the current week');
});

test('solved issues leave out "not planned" and duplicates', () => {
  assert.deepEqual([issues[0], issues[1], issue(3, 'duplicate'), { state: 'open' }, { state: 'closed' }].map(isSolved), [true, false, false, false, true]);
  assert.deepEqual(compactIssue(issues[0]), { n: 1, title: 'Bug', login: 'ann', created: '2026-12-02T00:00:00Z', people: ['bob'], labels: [], repo: 'o/a' });
});

test('daily series: one value per day, the last year at most', () => {
  const daily = dailySeries({ commits, pulls, issues, lines: 100, isSource: () => true }, NOW);
  assert.equal(daily.days[0], '2026-12-01');
  assert.equal(daily.days.length, 11);
  assert.deepEqual([daily.add[0], daily.add[7], daily.del[8], daily.commits[8]], [7, 5, 2, 1]);
  assert.deepEqual([daily.opened[0], daily.merged[7], daily.open[0], daily.open[7]], [1, 1, 1, 0]);
  assert.deepEqual([daily.size.at(-1), daily.size[7], daily.size[0]], [100, 92, 87]);
  assert.equal(daily.cut, false);
  const old = dailySeries({ commits: [...commits, commit('2020-01-01T00:00:00Z', 'ann', 1, 0)], pulls, issues, lines: 100, isSource: () => true }, NOW);
  assert.deepEqual([old.cut, old.days.length], [true, MAX_DAYS]);
  assert.deepEqual(sumPerDay([], [{ t: 1 }]), []);
});

test('Markdown: GitHub texts cannot break the table nor notify anybody', () => {
  assert.equal(mdText('a|b *c* [d]\n<e>'), 'a\\|b \\*c\\* \\[d\\] \\<e\\>');
  assert.doesNotMatch(mdText('hi @octocat'), /@octocat/);
  assert.equal(mdTable(['A', 'N:'], [['x', '1']]), '| A | N |\n| --- | ---: |\n| x | 1 |');
  useDictionary('en', {});
  const page = { people: { ann: { login: 'ann', name: 'Ann', url: 'https://github.com/ann' } }, target: { kind: 'group' } };
  const text = activityMarkdown(periods().at(-1), { title: 'Team', url: 'https://o.github.io/d/', page, hasScreens: true });
  assert.match(text, /^## 📊 Team/);
  assert.match(text, /\| \[Ann\]\(https:\/\/github\.com\/ann\) \| 2 \| █{10} 100% \|/);
  assert.match(text, /\[#4\]\(https:\/\/github\.com\/o\/a\/issues\/4\) A \\\| B \| a \|/);
  assert.match(text, /New screens \(1\)/);
});

test('identities: what one commit teaches serves for the others', () => {
  const ids = createIdentities();
  ids.learn([{ author: { login: 'sam-gh', avatar_url: 'x' }, commit: { author: { name: 'Sam Doe', email: 'sam@work.com' } } }]);
  ids.learnGit([{ name: 'sam', email: 'other@mail.com' }, { name: 'Sám  DOE', email: 'other@mail.com' }]);
  assert.equal(ids.resolve('sam', 'other@mail.com'), 'sam-gh', 'the second commit links the email of the first one');
  assert.equal(ids.resolve('sam', 'new@mail.com'), 'sam-gh');
  assert.equal(ids.resolve('Unknown', 'x@y.com'), 'Unknown');
  assert.deepEqual(Object.keys(ids.people), ['sam-gh', 'Unknown']);
});

test('identities: an app is a bot even when its account has another name', () => {
  const ids = createIdentities();
  ids.learn([{ author: { login: 'Copilot', avatar_url: 'x' }, commit: { author: { name: 'copilot-swe-agent[bot]', email: 'c@x.com' } } }]);
  ids.resolve('copilot-swe-agent[bot]', 'c@x.com');
  assert.ok(ids.people.Copilot.bot);
});

test('identities: the email of a machine is not a person', () => {
  const ids = createIdentities();
  ids.learnGit([{ name: 'ann', email: '12+ann@users.noreply.github.com' }, { name: 'ann', email: 'root@localhost' }]);
  assert.equal(ids.resolve('ann b', 'root@localhost'), 'ann b');
  assert.equal(ids.resolve('ann', 'root@localhost'), 'ann');
});
