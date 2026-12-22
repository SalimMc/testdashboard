/**
 * @file What the second screen shows of the person a dashboard is about: the reviews asked from them, their pull requests and
 * issues, the records they hold or could take, their next achievements, their year and their buddies. Pure functions.
 */

import { accountOf } from '../shared/targets.js';

/**
 * Data of a section about the whole dashboard.
 * @param {object} data - data.json content.
 * @param {string} id - Section id.
 * @returns {object | undefined} Its data, when it was built.
 */
export const dataOf = (data, id) => data.sections.find((s) => s.id === id && !s.repo && !s.error)?.data;

/**
 * Person a dashboard is about.
 * @param {object} data - data.json content.
 * @returns {string | null} Login; null for repositories, and for an organization.
 */
export function ownerOf(data) {
  if (dataOf(data, 'profile')?.type === 'Organization' || data.target.org) return null;
  return accountOf(data.target, data.settings);
}

/**
 * Buddies of the person, before anything is read live (buddies.js).
 * @param {object} data - data.json content.
 * @returns {{people: string[], places: string[], news: object[]} | null} Logins of people, then organizations and "owner/name", and the last
 *   releases as events (github.js), newest first; null without buddies.
 */
export function buddyFacts({ settings, buddies: { organizations = [], releases = [] } = {} }) {
  const names = settings?.buddies || [];
  if (!names.length) return null;
  const isPlace = (name) => name.includes('/') || organizations.includes(name);
  return {
    people: names.filter((name) => !isPlace(name)),
    places: names.filter(isPlace),
    news: releases.map((r) => ({ ...r, id: `${r.repo}@${r.tag}`, kind: 'release', place: r.repo })).sort((a, b) => b.time.localeCompare(a.time)),
  };
}

/**
 * Records of the person: those to take first, the closest ones before, then those they hold.
 * @param {object} data - data.json content.
 * @param {string} login - Person.
 * @returns {{id: string, ranking: Array[], repo?: string, place: number}[]} Live badges where they are among the first three,
 *   against somebody.
 */
function recordsOf(data, login) {
  const badges = data.sections.filter((s) => s.id === 'badges' && !s.error && s.data?.live).flatMap((s) => s.data.live.map((b) => ({ ...b, repo: s.repo })));
  return badges.map((b) => {
    const mine = b.ranking.find(([who, , , partner]) => who === login || partner === login);
    return { ...b, place: mine ? b.ranking.findIndex((r) => r[1] === mine[1]) + 1 : 0 };
  }).filter((b) => b.ranking.length > 1 && b.place >= 1 && b.place <= 3);
}

/**
 * Achievements whose next level is the closest.
 * @param {object} data - data.json content.
 * @returns {{id: string, value: number, next: number, level: number}[]} Closest first; `level` is the one to reach, from 1.
 */
export const goalsOf = (data) => (dataOf(data, 'achievements')?.list || [])
  .map(({ id, value, levels, days }) => ({ id, value, next: levels[days.filter(Boolean).length], level: days.filter(Boolean).length + 1 }))
  .filter((a) => a.next && a.value)
  .sort((a, b) => b.value / b.next - a.value / a.next);

/**
 * Facts of the person.
 * @param {object} data - data.json content.
 * @returns {{login: string, waiting: object[] | null, pulls: object[], issues: object[], records: object[], goals: object[], year: [string, number][]} | null}
 *   `waiting`: pull requests whose review is asked from them, the oldest activity first, null when the reviewers are not known;
 *   `year`: contributions or commits per day. Null when the dashboard is not about a person.
 */
export function ownerFacts(data) {
  const login = ownerOf(data);
  if (!login) return null;
  const board = dataOf(data, 'pull-requests')?.board;
  const open = (board?.cards || []).filter((c) => !c.merged).sort((a, b) => a.updated.localeCompare(b.updated));
  return {
    login,
    waiting: board?.reviewsKnown ? open.filter((c) => c.column !== 'draft' && c.reviewers.some((r) => r.login === login && r.state === 'requested')) : null,
    pulls: open.filter((c) => c.login === login),
    issues: (dataOf(data, 'issues')?.open || []).filter((i) => i.assignees.includes(login)),
    records: recordsOf(data, login),
    goals: goalsOf(data),
    year: dataOf(data, 'contributions')?.days || dataOf(data, 'work')?.days || [],
  };
}
