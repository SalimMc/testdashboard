/**
 * @file "Routes & API" section for web projects.
 *
 * Pages and API routes come from file-based routing (lib/routes/file-routes.js); endpoints declared in code
 * come from a regex scan of at most MAX_SCANNED source files (lib/routes/endpoints.js).
 *
 * Output:
 *   { pages: [{ route, file, framework, creator, created }], api: [{ route, file, framework, creator, created }],
 *     endpoints: [{ method, path, file, line }], methods: { GET: n, POST: n, … }, scanned: number }
 */

import { endpointsFromSource, ENDPOINT_FILE } from '../../lib/routes/endpoints.js';
import { routesFromPaths } from '../../lib/routes/file-routes.js';
import { isTestPath } from '../../../site/js/shared/languages.js';

const MAX_SCANNED = 800;
const MAX_ENDPOINTS = 500;

/**
 * Builds the routes section.
 * @param {object} ctx - Repository context.
 * @returns {Promise<object>} The section data described above.
 */
export async function analyze(ctx) {
  const paths = ctx.ownFiles().filter((p) => !isTestPath(p));
  const histories = await ctx.histories();
  const withHistory = (r) => ({ ...r, creator: histories.get(r.file)?.creator ?? null, created: histories.get(r.file)?.created ?? null });
  const { pages, api } = routesFromPaths(paths);

  const sources = paths.filter((p) => ENDPOINT_FILE.test(p)).slice(0, MAX_SCANNED);
  const endpoints = [];
  for (const file of sources) {
    const text = ctx.readText(file);
    if (text) endpoints.push(...endpointsFromSource(file, text));
    if (endpoints.length >= MAX_ENDPOINTS) break;
  }
  const methods = {};
  for (const e of endpoints) methods[e.method] = (methods[e.method] || 0) + 1;
  return {
    pages: pages.map(withHistory),
    api: api.map(withHistory),
    endpoints: endpoints.slice(0, MAX_ENDPOINTS),
    methods,
    scanned: sources.length,
  };
}
