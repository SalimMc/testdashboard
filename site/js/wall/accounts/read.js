/**
 * @file Reads the public APIs of other sites from the visitor's browser, without any key or cookie.
 */

const MINUTE = 60000;
/** Wait when a site refuses without saying for how long. */
const DEFAULT_WAIT = 10 * MINUTE;

/**
 * A site that does not answer.
 * @param {string} message - Why.
 * @param {{missing?: boolean, until?: number}} facts - Whether the account does not exist, or until when (ms) the site must be left alone.
 * @returns {Error} Error with these facts.
 */
export const failure = (message, facts = {}) => Object.assign(new Error(message), facts);

/**
 * Until when a site that refuses must be left alone: at least one minute.
 * @param {{get: (name: string) => string | null}} headers - Headers of the answer.
 * @param {number} now - Time (ms).
 * @returns {number} Time (ms).
 */
export function waitOf(headers, now) {
  const reset = headers.get('x-ratelimit-remaining') === '0' ? Number(headers.get('x-ratelimit-reset')) * 1000 : 0;
  const after = Number(headers.get('retry-after')) * 1000;
  return Math.max(now + MINUTE, reset || now + (after || DEFAULT_WAIT));
}

/**
 * Reads JSON.
 * @param {string} url - URL.
 * @param {AbortSignal} signal - Ends the request.
 * @returns {Promise<any>} The answer. Throws failure() otherwise.
 */
export async function getJson(url, signal) {
  const res = await fetch(url, { signal, credentials: 'omit', referrerPolicy: 'no-referrer' });
  if (res.ok) return res.json();
  if (res.status === 404 || res.status === 410) throw failure('not found', { missing: true });
  throw failure(`answered ${res.status}`, [403, 429].includes(res.status) ? { until: waitOf(res.headers, Date.now()) } : {});
}

/**
 * Link given by a site, if it is a web address.
 * @param {unknown} url - Link.
 * @returns {string | undefined} The link, or nothing.
 */
export const webUrl = (url) => (/^https:\/\//.test(url) ? url : undefined);
