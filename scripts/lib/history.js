/**
 * @file Per-file history helpers built from the parsed commits: who created a file and when, who changed it
 * last. Used by the sections that list project items (screens, scenes, notebooks, migrations…).
 */

/**
 * @typedef {object} FileHistory
 * @property {string} creator - Person identifier of the oldest commit touching the file.
 * @property {number} created - Unix seconds of that commit.
 * @property {string} lastAuthor - Person identifier of the newest commit touching the file.
 * @property {number} lastModified - Unix seconds of that commit.
 * @property {number} commits - Number of non-merge commits touching the file.
 * @property {string[]} authors - Everyone who touched it, most commits first.
 */

/**
 * Indexes the history of every file.
 * A renamed file counts as created by the rename, because the history is read without rename detection.
 * @param {object[]} commits - Commits with `login`, `time`, `merge` and `files`, newest first.
 * @returns {Map<string, FileHistory>} History per path.
 */
export function fileHistories(commits) {
  const out = new Map();
  const counts = new Map();
  for (let i = commits.length - 1; i >= 0; i--) { // oldest first
    const c = commits[i];
    if (c.merge) continue;
    for (const f of c.files) {
      let h = out.get(f.path);
      if (!h) {
        h = { creator: c.login, created: c.time, lastAuthor: c.login, lastModified: c.time, commits: 0, authors: [] };
        out.set(f.path, h);
        counts.set(f.path, new Map());
      }
      h.lastAuthor = c.login;
      h.lastModified = c.time;
      h.commits++;
      const perAuthor = counts.get(f.path);
      perAuthor.set(c.login, (perAuthor.get(c.login) || 0) + 1);
    }
  }
  for (const [path, h] of out) h.authors = [...counts.get(path)].sort((a, b) => b[1] - a[1]).map(([login]) => login);
  return out;
}

/**
 * Short summary of a file's history for the section outputs.
 * @param {Map<string, FileHistory>} histories - Result of fileHistories().
 * @param {string} path - Repository-relative path.
 * @returns {{creator: string | null, created: number | null, lastModified: number | null, commits: number}} The summary.
 */
export function historyOf(histories, path) {
  const h = histories.get(path);
  return h ? { creator: h.creator, created: h.created, lastModified: h.lastModified, commits: h.commits }
    : { creator: null, created: null, lastModified: null, commits: 0 };
}
