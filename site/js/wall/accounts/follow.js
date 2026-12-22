/**
 * @file Follows the accounts of a person on other sites while the second screen is open. Each site is read at its own pace, one
 * request at a time; one that fails or refuses holds back nobody else and leaves what is shown.
 */

import { readMemory, saveMemory } from '../../core/memory.js';
import { everyMinute } from '../loop.js';
import { changesOf } from './changes.js';
import { READERS } from './index.js';
import { getJson } from './read.js';

const KEY = 'dashboard-accounts';
const MINUTE = 60000;
/** Without any reading for this long, the next one starts a new visit. */
const VISIT_GAP = 30 * MINUTE;

/**
 * Time between two readings of an account: the pace of its site, shared by its accounts, so that the requests to a site do not
 * depend on how many there are.
 * @param {{platform: string}} account - Account.
 * @param {{platform: string}[]} list - Every account.
 * @returns {number} Milliseconds.
 */
export const paceOf = ({ platform }, list) => READERS[platform].every * list.filter((a) => a.platform === platform).length * MINUTE;

/**
 * What is remembered after a reading.
 * @param {{at: number, now: object, base: object} | undefined} entry - What was remembered.
 * @param {object} facts - Facts just read.
 * @param {number} pace - From paceOf().
 * @param {number} time - Time (ms).
 * @returns {{at: number, now: object, base: object}} Time of the reading, its facts, and those of the end of the last visit, which
 *   the scene compares with.
 */
export function remember(entry, facts, pace, time) {
  const isNewVisit = entry && time - entry.at > Math.max(VISIT_GAP, 3 * pace);
  return { at: time, now: facts, base: !entry ? facts : isNewVisit ? entry.now : entry.base };
}

/**
 * Follows the accounts until the page closes.
 * @param {{list: object[], state: Record<string, object>, missing: Set<string>}} accounts - Accounts (facts.js), kept up to date: what is
 *   remembered per link, and the links that lead nowhere.
 * @param {{signal: AbortSignal, onChange: () => void, announce: (news: object) => void}} options - What ends it, what to do when
 *   something changed and how to announce it (news.js).
 * @returns {void}
 */
export function followAccounts(accounts, { signal, onChange, announce }) {
  const { list } = accounts;
  if (!list.length) return;
  const links = list.map((a) => a.url);
  const held = {}; // until when a site is left alone
  const tried = {}; // last try per link, also when it failed
  const recall = () => { // another tab can have read them
    const before = JSON.stringify(accounts.state);
    accounts.state = Object.fromEntries(Object.entries(readMemory(KEY)).filter(([link, entry]) => links.includes(link) && entry?.now?.counts && entry.base));
    if (JSON.stringify(accounts.state) !== before) onChange();
  };

  const read = async (account) => {
    const { platform, id, url } = account;
    const pace = paceOf(account, list);
    const entry = accounts.state[url];
    const last = Math.max(entry?.at || 0, tried[url] || 0);
    if (Date.now() < (held[platform] || 0) || Date.now() - last < pace - MINUTE / 2) return;
    tried[url] = Date.now();
    try {
      const { wait, ...facts } = await READERS[platform].read(id, (link) => getJson(link, signal), entry?.now);
      if (wait) held[platform] = Date.now() + wait * 1000;
      accounts.missing.delete(url);
      accounts.state[url] = remember(entry, facts, pace, Date.now());
      saveMemory(KEY, { [url]: accounts.state[url] }, links);
      if (JSON.stringify(entry?.now) !== JSON.stringify(facts)) onChange(); // else the scene would start again for nothing
      changesOf(entry?.now, facts).forEach((news) => announce({ ...news, picture: facts.picture }));
    } catch (err) {
      if (signal.aborted) return;
      if (err.until) held[platform] = err.until;
      console.info(`${platform}: ${err.message}`);
      if (!err.missing || accounts.missing.has(url)) return;
      accounts.missing.add(url);
      onChange();
    }
  };

  everyMinute(async () => {
    recall();
    await Promise.all(Object.keys(READERS).map(async (platform) => {
      for (const account of list.filter((a) => a.platform === platform)) if (!signal.aborted) await read(account);
    }));
  }, signal);
}
