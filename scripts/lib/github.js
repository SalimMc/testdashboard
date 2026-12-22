/**
 * @file Minimal GitHub API client (REST with pagination, and GraphQL) built on the global fetch.
 *
 * Only read endpoints are ever called. The token is optional: in GitHub Actions the workflow passes the
 * automatic GITHUB_TOKEN; without it REST still works (60 requests per hour) and GraphQL is skipped.
 * `fetchImpl` can be replaced in tests.
 */

const API = 'https://api.github.com';
const RETRIES = 3;

/**
 * Extracts the "next page" URL from a Link response header.
 * @param {string | null} header - Value of the Link header.
 * @returns {string | null} The URL of the next page, or null on the last page.
 */
export function nextLink(header) {
  if (!header) return null;
  const m = header.split(',').map((s) => /<([^>]+)>;\s*rel="next"/.exec(s)).find(Boolean);
  return m ? m[1] : null;
}

/**
 * Waits a number of milliseconds.
 * @param {number} ms - Delay.
 * @returns {Promise<void>} Resolves after the delay.
 */
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Creates a client.
 * @param {{token?: string, fetchImpl?: typeof fetch, retryDelayMs?: number}} [options] - Token and test hooks.
 * @returns {{rest: Function, graphql: Function, hasToken: boolean, calls: () => number}} The client.
 */
export function createGitHub({ token, fetchImpl = globalThis.fetch, retryDelayMs = 1000 } = {}) {
  let calls = 0;
  const headers = { Accept: 'application/vnd.github+json', 'User-Agent': 'dashboard-maker', 'X-GitHub-Api-Version': '2022-11-28' };
  if (token) headers.Authorization = `Bearer ${token}`;

  /**
   * Sends one request, retrying server errors and network failures.
   * @param {string} url - Absolute URL.
   * @param {RequestInit} [init] - Extra fetch options.
   * @returns {Promise<Response>} The successful response.
   */
  async function request(url, init = {}) {
    for (let attempt = 1; ; attempt++) {
      calls++;
      let res;
      try {
        res = await fetchImpl(url, { ...init, headers: { ...headers, ...init.headers } });
      } catch (err) {
        if (attempt >= RETRIES) throw err;
        await sleep(retryDelayMs * attempt);
        continue;
      }
      if (res.ok) return res;
      if (res.status >= 500 && attempt < RETRIES) {
        await sleep(retryDelayMs * attempt);
        continue;
      }
      const remaining = res.headers.get('x-ratelimit-remaining');
      const hint = remaining === '0' ? ' (API rate limit reached)' : '';
      throw new Error(`GitHub API ${res.status} on ${url.replace(API, '')}${hint}`);
    }
  }

  /**
   * GET a REST endpoint. With `all`, follows the pages until `maxItems` items were read.
   * @param {string} pathOrUrl - Path such as "/repos/o/r/pulls?state=all&per_page=100", or a full URL.
   * @param {{all?: boolean, maxItems?: number, accept?: string}} [options] - Pagination options, and a media type
   *   replacing the default Accept header (for example "application/vnd.github.star+json" for star dates).
   * @returns {Promise<any>} The JSON body, or the concatenated items of every page.
   */
  async function rest(pathOrUrl, { all = false, maxItems = Infinity, accept } = {}) {
    let url = pathOrUrl.startsWith('http') ? pathOrUrl : API + pathOrUrl;
    const init = accept ? { headers: { Accept: accept } } : {};
    if (!all) return (await request(url, init)).json();
    const items = [];
    while (url && items.length < maxItems) {
      const res = await request(url, init);
      items.push(...(await res.json()));
      url = nextLink(res.headers.get('link'));
    }
    return items.slice(0, maxItems);
  }

  /**
   * Runs a GraphQL query. Requires a token.
   * @param {string} query - GraphQL document.
   * @param {object} [variables] - Query variables.
   * @returns {Promise<any>} The `data` field of the response.
   */
  async function graphql(query, variables = {}) {
    if (!token) throw new Error('GraphQL needs a token');
    const res = await request(`${API}/graphql`, { method: 'POST', body: JSON.stringify({ query, variables }), headers: { 'Content-Type': 'application/json' } });
    const body = await res.json();
    if (body.errors?.length) throw new Error(`GraphQL: ${body.errors[0].message}`);
    return body.data;
  }

  return { rest, graphql, hasToken: Boolean(token), calls: () => calls };
}
