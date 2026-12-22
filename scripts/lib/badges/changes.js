/**
 * @file Records that have just changed hands: the holders of each build are kept in the history (scripts/lib/snapshots.js) and
 * compared with those of the next one. Pure functions.
 */

/** A change is forgotten after this long; the page shows those of the last day. */
const KEPT = 2 * 86400;

/**
 * People who hold a record.
 * @param {{ranking: Array[]}} record - Live badge.
 * @returns {string[]} Those with the first value, and the partner of a pair.
 */
export const holdersOf = ({ ranking }) => [...new Set(ranking.filter(([, value]) => value === ranking[0][1]).flatMap(([login, , , partner]) => [login, partner]).filter(Boolean))];

/**
 * Adds to the records who has just taken them, and from whom.
 * @param {object[]} live - Live badges.
 * @param {Record<string, {holders: string[], taken?: object}>} [before] - What the previous build saved. Nothing is said of a record it did not
 *   know: GitHub may not have answered, or the engine may be older.
 * @param {number} now - Unix seconds.
 * @returns {object[]} The badges, with `taken: { at: unix, by: [login], from: [login] }` on those that changed in the last two days.
 *   `by` is new among the holders; `from` lost the record: nobody when they share it now.
 */
export function withChanges(live, before, now) {
  return live.map((badge) => {
    const old = before?.[badge.id];
    if (!old) return badge;
    const holders = holdersOf(badge);
    const by = holders.filter((login) => !old.holders.includes(login));
    if (by.length) return { ...badge, taken: { at: now, by, from: old.holders.filter((login) => !holders.includes(login)) } };
    const recent = old.taken && now - old.taken.at < KEPT && old.taken.by.some((login) => holders.includes(login));
    return recent ? { ...badge, taken: old.taken } : badge;
  });
}

/**
 * What the next build needs to know.
 * @param {object[]} live - Live badges of withChanges().
 * @returns {Record<string, {holders: string[], taken?: object}>} By record.
 */
export const savedRecords = (live) => Object.fromEntries(live.map((b) => [b.id, { holders: holdersOf(b), ...(b.taken && { taken: b.taken }) }]));

/**
 * Reads what savedRecords() wrote, keeping only well-formed entries.
 * @param {unknown} raw - Records of the history file.
 * @returns {Record<string, {holders: string[], taken?: object}>} By record.
 */
export function readRecords(raw) {
  const isNames = (list) => Array.isArray(list) && list.every((name) => typeof name === 'string');
  const isTaken = (x) => Number.isFinite(x?.at) && isNames(x.by) && isNames(x.from);
  return Object.fromEntries(Object.entries(raw || {}).filter(([, r]) => isNames(r?.holders)).map(([id, r]) => [id, { holders: r.holders, ...(isTaken(r.taken) && { taken: r.taken }) }]));
}
