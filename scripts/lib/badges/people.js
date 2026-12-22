/**
 * @file Small tools shared by the records: grouping the work by person and giving each of them a value.
 *
 * A value is a number, `null` when there is too little to judge, or `[number, shown]` when people are ranked by
 * something else than what is written on the badge.
 */

/**
 * Groups items by person.
 * @param {object[]} items - Items with `login`.
 * @returns {Map<string, object[]>} login -> their items, in the same order.
 */
export function byPerson(items) {
  const groups = new Map();
  for (const x of items) if (x.login) (groups.get(x.login) || groups.set(x.login, []).get(x.login)).push(x);
  return groups;
}

/**
 * Value of each person.
 * @param {Map<string, object[]>} groups - byPerson().
 * @param {(own: object[], login: string) => number | null | [number, number]} value - Their value.
 * @returns {Array[]} [login, value] or [login, value, shown]; people without a value are left out.
 */
export const values = (groups, value) => [...groups].map(([login, items]) => [login, value(items, login)]).filter(([, v]) => v != null).map(([login, v]) => [login, ...[v].flat()]);

/**
 * Number of items of each person.
 * @param {object[]} items - Items with `login`.
 * @returns {[string, number][]} [login, count].
 */
export const counts = (items) => values(byPerson(items), (own) => own.length);

/**
 * Sum over items.
 * @param {object[]} items - Items.
 * @param {(x: object) => number} value - Amount of one.
 * @returns {number} The sum.
 */
export const sum = (items, value) => items.reduce((n, x) => n + value(x), 0);

/**
 * Biggest value over items, at least 0.
 * @param {object[]} items - Items.
 * @param {(x: object) => number} value - Value of one.
 * @returns {number} The maximum.
 */
export const most = (items, value) => items.reduce((n, x) => Math.max(n, value(x)), 0);

/**
 * Average over items.
 * @param {object[]} items - Items, at least one.
 * @param {(x: object) => number} value - Value of one.
 * @returns {number} The average.
 */
export const mean = (items, value) => sum(items, value) / items.length;

/**
 * Rounds a number.
 * @param {number} n - Number.
 * @param {number} [digits] - Decimals.
 * @returns {number} The rounded number.
 */
export const round = (n, digits = 0) => Math.round(n * 10 ** digits) / 10 ** digits;
