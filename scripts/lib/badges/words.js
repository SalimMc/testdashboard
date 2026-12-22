/**
 * @file Records about words: titles, messages, and the letters typed in the code. Pure functions.
 */

import { byPerson, counts, mean, most, round, sum, values } from './people.js';

/** Titles under which their average length says nothing. */
const MIN_TITLES = 3;

/** A word of four capitals or more: three would catch API, URL or FAQ. */
const SHOUT = /\b[A-Z]{4,}\b/;

/**
 * Records about titles.
 * @param {object[]} pulls - Pull requests with `login`.
 * @param {object[]} issues - Issues with `login`.
 * @returns {object[]} Records, see live.js.
 */
export function titleRecords(pulls, issues) {
  const lengths = values(byPerson(pulls), (own) => (own.length < MIN_TITLES ? null : round(mean(own, (p) => p.title.length))));
  return [{ id: 'novelist', values: lengths }, { id: 'laconic', lowest: true, values: lengths }, { id: 'capslock', values: counts([...pulls, ...issues].filter((x) => SHOUT.test(x.title))) }];
}

/**
 * Records about what git says of each commit.
 * @param {object[]} commits - Commits of people without merges.
 * @param {Map<string, object>} details - ctx.commitDetails(), by hash.
 * @returns {object[]} Records, see live.js.
 */
export function detailRecords(commits, details) {
  const known = byPerson(commits.filter((c) => details.has(c.sha)).map((c) => ({ login: c.login, ...details.get(c.sha) })));
  const total = (id, key) => ({ id, values: values(known, (own) => sum(own, (c) => c[key] || 0)) });
  return [
    { id: 'storyteller', values: values(known, (own) => round(mean(own, (c) => c.message))) }, total('pair', 'shared'), total('mover', 'moved'), total('lumberjack', 'deleted'),
    total('composable', 'components'), total('pathfinder', 'routes'), total('aaa', 'a'), { id: 'hiss', values: values(known, (own) => most(own, (c) => c.s || 0)) },
    total('banana', 'banana'), total('blank', 'blank'),
  ];
}
