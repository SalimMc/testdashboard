/**
 * @file GitHub accounts: followers, and who the new ones are. The 60 requests per hour of a connection are shared with the checks
 * (js/wall/github.js), so the list of followers is read only when their number changed, and only when it fits in one page.
 */

const PAGE = 100;

/** @type {import('./index.js').Reader} */
export const github = {
  every: 10,
  async read(id, get, before) {
    const path = `https://api.github.com/users/${id}`;
    const user = await get(path);
    const same = before?.fans && before.counts.followers === user.followers;
    const fans = user.followers > PAGE ? null : same ? before.fans : (await get(`${path}/followers?per_page=${PAGE}`)).map((f) => f.login);
    return { name: user.name || user.login, picture: user.avatar_url, counts: { followers: user.followers, repositories: user.public_repos }, fans, lines: [] };
  },
};
