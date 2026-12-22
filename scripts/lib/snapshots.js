/**
 * @file What is kept between builds, in `history.json` on the `data` branch of the dashboard repository: daily snapshots,
 * the holders of the records, the achievements of a person and the YouTube channels they follow.
 *
 * File format (docs/data-format.md#history-file):
 *   { version: 1, target: { kind, repo | login | org }, snapshots: [{ day: "YYYY-MM-DD", <metric>: number, … }],
 *     repos?: { "owner/name": snapshots } (those of each repository of a group),
 *     records?: { "owner/name" | "all": { id: { holders, taken? } } } (badges/changes.js; "all": of the whole dashboard),
 *     members?: ["owner/name"] (groups: the repositories "all" is about),
 *     achievements?: { login, days: { "id:level": "YYYY-MM-DD" } }, channels?: [{ url, id, name, videos }] (channels.js) }
 * Snapshots are sorted by day, one per day (the last build of a day replaces the earlier ones) and capped at
 * MAX_SNAPSHOTS. The snapshots written for another target are ignored, so that retargeting a dashboard starts a new
 * history instead of mixing two projects. Those of `repos`, their records and the achievements name their owner: they always stay.
 */

import fs from 'node:fs';
import path from 'node:path';
import { readRecords, savedRecords } from './badges/changes.js';
import { isRepoFullName } from '../../site/js/shared/targets.js';

/** Format version of history.json. */
export const HISTORY_VERSION = 1;

/** Snapshots kept (about four years of daily builds). */
export const MAX_SNAPSHOTS = 1500;

/** Key of the records of the whole dashboard, next to those of each repository of a group. */
export const WHOLE = 'all';

/**
 * Repositories of a group that could be read.
 * @param {object} ctx - Context of any target.
 * @returns {string[] | undefined} "owner/name", sorted; undefined when it is not a group.
 */
export const membersOf = (ctx) => ctx.parts?.map((p) => p.repo).sort();

/**
 * Records of the whole dashboard to compare with. A repository that comes, leaves or could not be cloned changes who is first without
 * anybody doing anything: then there is nothing to compare.
 * @param {object} history - See parseHistory().
 * @param {string[]} [members] - Repositories read by this build, see membersOf().
 * @returns {Record<string, object> | undefined} Holders by record.
 */
export const comparableRecords = ({ records, members: before }, members) => (String(before) === String(members) ? records?.[WHOLE] : undefined);

const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Whether two targets designate the same repository, profile or organization (case-insensitive, like GitHub names). All the
 * lists of repositories are the same target: adding a repository does not start a new history.
 * @param {object | undefined} a - Target.
 * @param {object | undefined} b - Target.
 * @returns {boolean} True when they are the same.
 */
export function sameTarget(a, b) {
  if (!a || !b || a.kind !== b.kind) return false;
  const key = (t) => String({ repo: t.repo, user: t.login, group: t.org }[t.kind]).toLowerCase();
  return key(a) === key(b);
}

/**
 * Reads the achievements saved in a history file, keeping only well-formed days.
 * @param {object} raw - `achievements` of the file.
 * @returns {{login: string, days: Record<string, string>} | null} The achievements, or null.
 */
function readAchievements(raw) {
  if (typeof raw?.login !== 'string' || !raw.days) return null;
  return { login: raw.login, days: Object.fromEntries(Object.entries(raw.days).filter(([key, day]) => /^[a-z]+:\d$/.test(key) && DAY_RE.test(day))) };
}

/**
 * Reads the repositories followed by the previous build, when the list is made again at each one (top-repos.js).
 * @param {object} before - Target of the file.
 * @param {object} target - Target of the dashboard being built.
 * @returns {{followed?: string[]}} The list, or nothing when it was made for another account.
 */
const readFollowed = (before, target) => (target.top && before?.top?.login === target.top.login && before.repos?.length && before.repos.every(isRepoFullName) ? { followed: before.repos } : {});

/**
 * Reads the YouTube channels saved in a history file.
 * @param {unknown} raw - `channels` of the file.
 * @returns {{channels?: object[]}} The well-formed ones, or nothing without any.
 */
function readSavedChannels(raw) {
  const channels = Array.isArray(raw) ? raw.filter((c) => typeof c?.url === 'string' && Array.isArray(c.videos)) : [];
  return channels.length ? { channels } : {};
}

/**
 * Reads the holders of the records saved in a history file.
 * @param {object} raw - Content of the file: `records`, and `members` for a group.
 * @param {boolean} same - Whether the file was written for the same target: otherwise, only those of the repositories still make sense.
 * @returns {{records?: Record<string, object>, members?: string[]}} Records per repository, or nothing without any.
 */
function readSavedRecords({ records: raw, members }, same) {
  const records = Object.entries(raw || {}).filter(([key]) => same || key !== WHOLE).map(([key, list]) => [key, readRecords(list)]);
  return records.length ? { records: Object.fromEntries(records), ...(same && Array.isArray(members) && { members: members.map(String) }) } : {};
}

/**
 * Well-formed snapshots of a list.
 * @param {unknown} list - Snapshots of the file.
 * @returns {object[]} Snapshots sorted by day.
 */
const readSnapshots = (list) => (Array.isArray(list) ? list.filter((s) => s && DAY_RE.test(s.day)).sort((a, b) => a.day.localeCompare(b.day)) : []);

/**
 * Reads the content of a history file, keeping only well-formed entries.
 * @param {string | null} text - Content of history.json, or null when there is none.
 * @param {object} target - Target of the dashboard being built.
 * @returns {{snapshots: object[], repos: Record<string, object[]>, achievements: object | null, records?: object, members?: string[], channels?: object[], followed?: string[]}} Snapshots sorted by day;
 *   nothing for a missing or invalid file.
 */
export function parseHistory(text, target) {
  const nothing = { snapshots: [], repos: {}, achievements: null };
  if (!text) return nothing;
  let raw;
  try {
    raw = JSON.parse(text);
  } catch {
    return nothing;
  }
  if (raw?.version !== HISTORY_VERSION) return nothing;
  const repos = Object.fromEntries(Object.entries(raw.repos || {}).map(([repo, list]) => [repo, readSnapshots(list)]));
  const same = sameTarget(raw.target, target);
  return { snapshots: same ? readSnapshots(raw.snapshots) : [], repos, achievements: readAchievements(raw.achievements), ...readSavedRecords(raw, same), ...readSavedChannels(raw.channels), ...readFollowed(raw.target, target) };
}

/**
 * What to store after a build: what it computed, and the rest unchanged.
 * @param {{snapshots: object[], repos: Record<string, object[]>, achievements: object | null}} history - What was stored.
 * @param {object[]} [sections] - Section entries of data.json.
 * @param {object[]} [channels] - YouTube channels just read; those of before are forgotten when there are none any more.
 * @returns {object | null} New history, or null when the build computed nothing to keep.
 */
export function nextHistory(history, sections = [], channels = []) {
  const done = (id) => sections.filter((s) => s.id === id && s.data);
  const [trends, achievements, badges] = [done('trends'), done('achievements'), done('badges')];
  if (!trends.length && !achievements.length && !badges.length && !channels.length) return null;
  const members = badges.find((s) => !s.repo)?.data.members || history.members;
  const before = { ...history.records, [WHOLE]: comparableRecords(history, members) };
  const records = { ...history.records, ...Object.fromEntries(badges.map(({ repo = WHOLE, data }) => [repo, { ...before[repo], ...savedRecords(data.live) }])) }; // a record GitHub did not answer about keeps its holders
  return {
    snapshots: trends.find((s) => !s.repo)?.data.snapshots || history.snapshots,
    repos: { ...history.repos, ...Object.fromEntries(trends.filter((s) => s.repo).map((s) => [s.repo, s.data.snapshots])) },
    achievements: achievements[0]?.data.saved || history.achievements,
    ...(Object.keys(records).length ? { records, members } : {}),
    ...(channels.length ? { channels } : {}),
  };
}

/**
 * Adds a snapshot, replacing the one of the same day, and drops the oldest beyond MAX_SNAPSHOTS.
 * @param {object[]} snapshots - Sorted snapshots (not modified).
 * @param {object} snapshot - New snapshot with its `day`.
 * @returns {object[]} New sorted list.
 */
export function mergeSnapshot(snapshots, snapshot) {
  const kept = snapshots.filter((s) => s.day !== snapshot.day);
  kept.push(snapshot);
  kept.sort((a, b) => a.day.localeCompare(b.day));
  return kept.slice(-MAX_SNAPSHOTS);
}

/**
 * Reads the history file of the build, if any.
 * @param {string | null} file - Path given with --history, or null.
 * @param {object} target - Target of the dashboard.
 * @returns {object} What earlier builds saved (see parseHistory()), nothing without a file.
 */
export function readHistoryFile(file, target) {
  return parseHistory(file && fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : null, target);
}

/**
 * Writes the history file.
 * @param {string} file - Path given with --history.
 * @param {object} target - Target of the dashboard.
 * @param {{snapshots: object[], repos: Record<string, object[]>, achievements: object | null, records?: object, members?: string[], channels?: object[]}} history - What to store.
 * @returns {void}
 */
export function writeHistoryFile(file, target, { snapshots, repos, achievements, records, members, channels }) {
  fs.mkdirSync(path.dirname(path.resolve(file)), { recursive: true });
  fs.writeFileSync(file, `${JSON.stringify({ version: HISTORY_VERSION, target, snapshots, repos: Object.keys(repos).length ? repos : undefined, achievements: achievements || undefined, records, members, channels })}\n`);
}
