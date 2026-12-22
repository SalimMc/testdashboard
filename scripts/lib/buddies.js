/**
 * @file What the second screen cannot find alone about the buddies of `settings.buddies`: which ones are organizations (their name
 * looks like the login of a person), and the last release of the repositories (GitHub has no search for them). Nothing fails
 * when GitHub does not answer.
 */

/** Days a release stays news. */
const RELEASE_DAYS = 30;

/**
 * Reads the buddies.
 * @param {string[]} names - Logins and "owner/name".
 * @param {object} gh - GitHub client (github.js).
 * @param {number} [now] - Time (ms).
 * @returns {Promise<{organizations: string[], releases: {repo: string, tag: string, title: string, time: string}[]}>} The names that are
 *   organizations, and the last release of each repository when it is recent, drafts and pre-releases left out; `time` is an ISO date.
 */
export async function readBuddies(names, gh, now = Date.now()) {
  const read = (path) => gh.rest(path).catch(() => null); // renamed, deleted or without any release
  const organizations = [];
  const releases = [];
  for (const name of names) {
    if (name.includes('/')) {
      const last = await read(`/repos/${name}/releases/latest`);
      if (Date.parse(last?.published_at) > now - RELEASE_DAYS * 86400000) releases.push({ repo: name, tag: last.tag_name, title: last.name || last.tag_name, time: last.published_at });
    } else if ((await read(`/users/${name}`))?.type === 'Organization') organizations.push(name);
  }
  return { organizations, releases };
}
