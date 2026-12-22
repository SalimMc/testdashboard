/**
 * @file The lists of links of the settings: the buddies of a person, their accounts on other sites and the YouTube channels they
 * follow, for their second screen; the music, for every dashboard. Links are typed by people and end up in URLs, so each form is checked strictly.
 * Shared between the browser and Node: standard JavaScript only.
 */

import { LOGIN_RE, parseTarget } from './targets.js';
import { bare, parseChannel, parseMusic } from './youtube-links.js';

/** Sites of the accounts: name, form of a link without its scheme (the first group is the identifier) and link of an identifier. */
export const PLATFORMS = Object.freeze({
  chess: { name: 'Chess.com', link: /^chess\.com\/(?:[a-z]{2}(?:-[a-z]{2})?\/)?member\/([\w-]{2,50})$/i, url: (id) => `https://www.chess.com/member/${id}` },
  lichess: { name: 'Lichess', link: /^lichess\.org\/@\/([\w-]{2,30})$/i, url: (id) => `https://lichess.org/@/${id}` },
  github: { name: 'GitHub', link: /^github\.com\/([A-Za-z0-9-]{1,39})$/i, url: (id) => `https://github.com/${id}` },
  gitlab: { name: 'GitLab', link: /^gitlab\.com\/(\w[\w.-]{0,254})$/i, url: (id) => `https://gitlab.com/${id}` },
  stackoverflow: { name: 'Stack Overflow', link: /^stackoverflow\.com\/users\/(\d{1,12})(?:\/[^/]*)?$/i, url: (id) => `https://stackoverflow.com/users/${id}` },
  discord: { name: 'Discord', link: /^(?:discord\.gg|discord\.com\/invite)\/([\w-]{2,60})$/i, url: (id) => `https://discord.gg/${id}` },
});

/**
 * Account a link leads to.
 * @param {string} link - Link.
 * @returns {{platform: string, id: string, url: string} | null} Site (key of PLATFORMS), identifier and clean link; null when the
 *   site is not known.
 */
export function parseAccount(link) {
  const text = bare(link);
  for (const [platform, { link: form, url }] of Object.entries(PLATFORMS)) {
    const id = form.exec(text)?.[1];
    if (id && (platform !== 'github' || LOGIN_RE.test(id))) return { platform, id, url: url(id) };
  }
  return null;
}

/** Login of a person or an organization of GitHub, "owner/name" of a repository, or null. */
const buddyOf = (link) => {
  const target = parseTarget(link);
  return target?.login ?? target?.repo ?? null;
};

/** Lists by settings key: most entries, what is kept of a link (null when it is not one of the list), and whether only a person has it. */
export const LINK_LISTS = Object.freeze({
  buddies: { max: 10, read: buddyOf, personal: true },
  accounts: { max: 10, read: (link) => parseAccount(link)?.url ?? null, personal: true },
  channels: { max: 10, read: (link) => parseChannel(link)?.url ?? null, personal: true },
  music: { max: 20, read: (link) => parseMusic(link)?.url ?? null, personal: false },
});

/**
 * Reads the links of a list.
 * @param {string} key - Key of LINK_LISTS.
 * @param {unknown[]} links - Links.
 * @returns {{values: string[], wrong: string[]}} What is kept, each one once, and the links that do not belong to the list.
 */
export function readLinks(key, links) {
  const found = links.map((link) => ({ link: String(link), value: LINK_LISTS[key].read(link) }));
  const values = found.map((f) => f.value).filter(Boolean);
  return {
    values: values.filter((value, i) => values.findIndex((v) => v.toLowerCase() === value.toLowerCase()) === i),
    wrong: found.filter((f) => !f.value).map((f) => f.link),
  };
}
