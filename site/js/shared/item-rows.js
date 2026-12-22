/**
 * @file Every pull request or issue in a few characters each, so that data.json can hold them all and the page can count
 * again when the visitor filters them. Packed by the build, unpacked by the page.
 */

/**
 * @typedef {object} Item
 * @property {string | null} login - Author.
 * @property {string} [repo] - "owner/name", in a group.
 * @property {string} state - Pull request: 'open', 'draft', 'merged' or 'closed'. Issue: 'open', 'completed' or 'not_planned'.
 * @property {number} created - Unix seconds.
 * @property {number | null} closed - Unix seconds, also for a merge; null while it is open.
 * @property {number | null} updated - Unix seconds; only kept for the open ones.
 * @property {string[]} people - Reviewers of a pull request, assignees of an issue.
 * @property {string[]} labels - Names of the labels.
 */

/**
 * Packs items: one array per item, where every text is replaced by its place in a list of names.
 * @param {Item[]} items - Items.
 * @returns {{names: string[], rows: Array[]}} Rows: [login, repo, state, created, closed, updated, people, labels], 0 for what is missing.
 */
export function packItems(items) {
  const places = new Map();
  const place = (name) => (name ? places.get(name) || places.set(name, places.size + 1).get(name) : 0);
  const rows = items.map((i) => [place(i.login), place(i.repo), place(i.state), i.created, i.closed || 0, i.updated || 0, i.people.map(place), i.labels.map(place)]);
  return { names: [...places.keys()], rows };
}

/**
 * Reads what packItems() wrote.
 * @param {{names: string[], rows: Array[]}} packed - Packed items.
 * @returns {Item[]} The items, in the same order.
 */
export function unpackItems({ names, rows }) {
  const name = (place) => names[place - 1];
  return rows.map(([login, repo, state, created, closed, updated, people, labels]) => ({
    login: name(login) || null, repo: name(repo), state: name(state), created, closed: closed || null, updated: updated || null, people: people.map(name), labels: labels.map(name),
  }));
}

/**
 * Whether an issue belongs to somebody: they are assigned to it, or they opened it and nobody is.
 * @param {{login: string | null, people: string[]}} issue - Issue, `people` being its assignees.
 * @param {string} login - Person.
 * @returns {boolean} True when it is theirs.
 */
export const isTheirIssue = (issue, login) => (issue.people.length ? issue.people.includes(login) : issue.login === login);
