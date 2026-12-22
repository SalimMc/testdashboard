/**
 * @file "Screens" section: UI screens and their ViewModels, for mobile and MVVM projects.
 *
 * A screen is a file named <Key><Suffix>.<ext> with a UI suffix (Screen, Fragment, Activity, Page,
 * ViewController, or View for Swift). A ViewModel is <Key>ViewModel.<ext>. Files sharing the same <Key>
 * form one unit: CreateTaskScreen.kt + CreateTaskViewModel.kt -> unit "CreateTask". Test files are skipped.
 * The feature of a unit is the folder after "ui/" (Android convention) or else the screen's parent folder.
 *
 * Screens named in the files of the open pull requests or only in an open issue are there too. The status of each unit and its
 * past ones come from scripts/lib/screen-status.js.
 *
 * Output:
 *   { units: [{ key, feature, kind, status, missing: ['screen' | 'viewModel' | 'issues'], periods: [{ status, from, to }],
 *       screen: FileInfo | null, viewModel: FileInfo | null, needsViewModel, tests: { ui: [path], unit: [path] },
 *       issues: [open issue, see scripts/lib/items.js], asked: unix | null (first issue about it), pulls: [number] }],
 *     counts: { units, planned, 'in-dev', developed, finalized } }
 *   FileInfo = { path, lines, creator, created, lastAuthor, lastModified, commits, people: [login], inPull?: number }
 */

import { compactIssue } from '../../lib/items.js';
import { issuesOfScreens, missingAt, plannedScreens, STATUSES, statusAt, statusPeriods } from '../../lib/screen-status.js';
import { isTestPath } from '../../../site/js/shared/languages.js';
import { countLines } from '../../lib/sources.js';
import { unix } from '../../lib/time.js';

/** UI suffixes, longest first so that "ViewController" wins over "View". `ext` lists the allowed extensions. */
const UI_SUFFIXES = [
  { suffix: 'ViewController', ext: /\.(swift|m)$/ },
  { suffix: 'Screen', ext: /\.(kt|java|dart|swift|tsx|jsx|ts|js)$/ },
  { suffix: 'Fragment', ext: /\.(kt|java)$/ },
  { suffix: 'Activity', ext: /\.(kt|java)$/ },
  { suffix: 'Page', ext: /\.(dart|kt|swift)$/ },
  { suffix: 'View', ext: /\.swift$/ },
];
/** Kinds of screens that hold their own logic. */
const WITHOUT_VIEW_MODEL = new Set(['Fragment', 'ViewController', 'Activity']);

/** Open pull requests whose files are read. */
const MAX_PULLS = 15;

/** Tests that run the interface. */
const UI_TEST = /androidTest|uitests?|e2e|integration_test|cypress|playwright/i;

const VIEW_MODEL = /ViewModel\.(kt|java|swift|dart|ts|cs)$/;

/**
 * Classifies one path as a screen, a ViewModel or neither.
 * @param {string} path - Repository-relative path.
 * @returns {{key: string, role: 'screen'|'viewModel', kind: string} | null} The role, or null.
 */
export function classifyUiFile(path) {
  const file = path.slice(path.lastIndexOf('/') + 1);
  const base = file.slice(0, file.lastIndexOf('.'));
  if (VIEW_MODEL.test(file)) {
    const key = base.slice(0, -'ViewModel'.length);
    return key ? { key, role: 'viewModel', kind: 'ViewModel' } : null;
  }
  for (const { suffix, ext } of UI_SUFFIXES) {
    if (base.endsWith(suffix) && ext.test(file) && base.length > suffix.length) {
      return { key: base.slice(0, -suffix.length), role: 'screen', kind: suffix };
    }
  }
  return null;
}

/**
 * Feature (group) of a UI file: the folder after "ui/" when there is one, else the parent folder.
 * @param {string} path - Repository-relative path.
 * @returns {string} The feature name, "(root)" for files at the root.
 */
export function featureOf(path) {
  const parts = path.split('/');
  const ui = parts.lastIndexOf('ui');
  if (ui >= 0 && ui < parts.length - 2) return parts[ui + 1];
  return parts.length > 1 ? parts[parts.length - 2] : '(root)';
}

/**
 * Groups screens and ViewModels into units.
 * @param {string[]} paths - Project paths.
 * @returns {{key: string, feature: string, kind: string, screen: string | null, viewModel: string | null, tests: string[]}[]} Units sorted by feature then key.
 */
export function findScreenUnits(paths) {
  const units = new Map();
  const tests = paths.filter(isTestPath);
  for (const path of paths) {
    if (isTestPath(path)) continue;
    const c = classifyUiFile(path);
    if (!c) continue;
    const unit = units.get(c.key) || units.set(c.key, { key: c.key, feature: featureOf(path), kind: c.kind, screen: null, viewModel: null, tests: [] }).get(c.key);
    if (c.role === 'viewModel') unit.viewModel ||= path;
    else if (!unit.screen) Object.assign(unit, { screen: path, kind: c.kind, feature: featureOf(path) });
  }
  for (const unit of units.values()) {
    unit.tests = tests.filter((t) => t.slice(t.lastIndexOf('/') + 1).startsWith(unit.key)).slice(0, 10);
  }
  return [...units.values()].sort((a, b) => a.feature.localeCompare(b.feature) || a.key.localeCompare(b.key));
}

/**
 * Screens of a repository or of a group with the date of their first file, for the weeks of the Activity section.
 * @param {object} ctx - Repository or group context.
 * @returns {Promise<{key: string, feature: string, login: string, created: number, repo?: string}[]>} Screens whose creation is known.
 */
export async function datedScreens(ctx) {
  if (ctx.parts) return (await Promise.all(ctx.parts.map(async (p) => (await datedScreens(p.ctx)).map((s) => ({ ...s, repo: p.repo }))))).flat();
  const histories = await ctx.histories();
  return findScreenUnits(ctx.ownFiles()).filter((u) => u.screen && histories.has(u.screen))
    .map((u) => ({ key: u.key, feature: u.feature, login: histories.get(u.screen).creator, created: histories.get(u.screen).created }));
}

/**
 * Files of the open pull requests, the most recent ones only: one API call each.
 * @param {object} ctx - Repository context.
 * @returns {Promise<{pull: object, files: object[]}[]>} Pull requests with the files they leave in the project.
 */
async function openPullFiles(ctx) {
  const open = (await ctx.pulls()).filter((p) => p.state === 'open').slice(0, MAX_PULLS);
  const files = (p) => ctx.gh.rest(`/repos/${ctx.repo}/pulls/${p.number}/files?per_page=100`).catch(() => []);
  return Promise.all(open.map(async (pull) => ({ pull, files: (await files(pull)).filter((f) => f.status !== 'removed') })));
}

/**
 * Adds what the open pull requests bring: files that are not merged yet, and who works on which screen.
 * @param {object[]} units - Units with FileInfo; completed in place.
 * @param {{pull: object, files: object[]}[]} pulls - Result of openPullFiles().
 * @returns {object[]} The units, with the new ones.
 */
export function withPulls(units, pulls) {
  const all = new Map(units.map((u) => [u.key, u]));
  for (const { pull, files } of pulls) {
    for (const unit of findScreenUnits(files.map((f) => f.filename))) {
      const known = all.get(unit.key) || all.set(unit.key, { ...unit, screen: null, viewModel: null, tests: { ui: [], unit: [] }, tested: null, pulls: [] }).get(unit.key);
      if (!known.pulls.includes(pull.number)) known.pulls.push(pull.number);
      for (const slot of ['screen', 'viewModel']) {
        if (!unit[slot] || known[slot]) continue;
        const created = unix(pull.created_at);
        known[slot] = { path: unit[slot], lines: files.find((f) => f.filename === unit[slot]).additions, creator: pull.login, created, lastAuthor: pull.login, lastModified: created, commits: 0, people: [pull.login], inPull: pull.number };
      }
    }
  }
  return [...all.values()];
}

/**
 * Units of the code with the history of their files and tests.
 * @param {object} ctx - Repository context.
 * @returns {Promise<object[]>} Units with FileInfo, `tests`, `tested` (date of the first test) and `pulls`.
 */
async function codeUnits(ctx) {
  const [histories, commits] = await Promise.all([ctx.histories(), ctx.commits()]);
  const start = commits.at(-1)?.time || 0; // files older than the analyzed history
  const info = (path) => {
    if (!path) return null;
    const h = histories.get(path) || { creator: null, created: start, lastAuthor: null, lastModified: start, commits: 0, authors: [] };
    return { path, lines: countLines(ctx.readText(path) || ''), creator: h.creator, created: h.created, lastAuthor: h.lastAuthor, lastModified: h.lastModified, commits: h.commits, people: h.authors.filter((login) => !ctx.hidden(login)) };
  };
  return findScreenUnits(ctx.ownFiles()).map((u) => ({
    ...u, screen: info(u.screen), viewModel: info(u.viewModel), pulls: [],
    tests: { ui: u.tests.filter((t) => UI_TEST.test(t)), unit: u.tests.filter((t) => !UI_TEST.test(t)) },
    tested: u.tests.length ? Math.min(...u.tests.map((t) => histories.get(t)?.created ?? start)) : null,
  }));
}

/**
 * Screens with their status, now and in the past.
 * @param {object} ctx - Repository context.
 * @param {number} now - Unix seconds.
 * @returns {Promise<object[]>} `units` of the section.
 */
async function readUnits(ctx, now) {
  const [code, pulls, issues] = await Promise.all([codeUnits(ctx), openPullFiles(ctx), ctx.issues()]);
  const found = withPulls(code, pulls);
  const screens = found.filter((u) => u.screen);
  const mvvm = screens.filter((u) => u.viewModel).length * 2 >= screens.length; // otherwise ViewModels are not how this project works
  const about = issuesOfScreens(found.map((u) => u.key), issues);
  const planned = plannedScreens(found, issues).map((u) => ({ ...u, kind: 'Screen', screen: null, viewModel: null, tests: { ui: [], unit: [] }, tested: null, pulls: [] }));
  return [...found.map((u) => ({ ...u, issues: about.get(u.key) })), ...planned].map(({ tested, ...u }) => {
    const unit = { ...u, tested, needsViewModel: mvvm && !WITHOUT_VIEW_MODEL.has(u.kind) };
    const open = u.issues.filter((i) => i.state === 'open');
    const asked = u.issues.length ? Math.min(...u.issues.map((i) => unix(i.created_at))) : null;
    return { ...u, needsViewModel: unit.needsViewModel, status: statusAt(unit, now), missing: missingAt(unit, now), periods: statusPeriods(unit, now), issues: open.map(compactIssue), asked };
  }).sort((a, b) => a.feature.localeCompare(b.feature) || a.key.localeCompare(b.key));
}

const known = new WeakMap();

/**
 * Screens of a repository, read once: the Screens and the Trends sections share them.
 * @param {object} ctx - Repository context.
 * @param {number} now - Unix seconds.
 * @returns {{at: number, units: Promise<object[]>}} `units` of the section, and when they were read.
 */
const unitsOf = (ctx, now) => known.get(ctx) || known.set(ctx, { at: now, units: readUnits(ctx, now) }).get(ctx);

/**
 * Past statuses of the screens of a repository or of a group, for the Trends section.
 * @param {object} ctx - Repository or group context.
 * @param {number} now - Unix seconds.
 * @returns {Promise<{status: string, from: number, to: number}[][]>} Periods of each screen; nothing for a project without any screen in its code.
 */
export async function screenPeriods(ctx, now) {
  if (ctx.parts) return (await Promise.all(ctx.parts.map((p) => screenPeriods(p.ctx, now)))).flat();
  if (!findScreenUnits(ctx.ownFiles()).some((u) => u.screen)) return [];
  const { at, units } = unitsOf(ctx, now);
  return (await units).map((u) => u.periods.map((p) => (p.to === at ? { ...p, to: now } : p))); // read a moment ago by another section: still going on
}

/**
 * Builds the screens section.
 * @param {object} ctx - Repository context.
 * @param {object} [_detection] - Unused.
 * @param {number} [now] - Unix seconds.
 * @returns {Promise<object>} The section data described above.
 */
export async function analyze(ctx, _detection, now = Math.floor(Date.now() / 1000)) {
  const units = await unitsOf(ctx, now).units;
  return { units, counts: { units: units.length, ...Object.fromEntries(STATUSES.map((s) => [s, units.filter((u) => u.status === s).length])) } };
}
