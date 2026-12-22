/**
 * @file Pages and API routes of frameworks with file-based routing, read from the paths alone.
 *
 * Supported conventions:
 *   Next.js app router   app/<route>/page.tsx, API: app/<route>/route.ts  ("(group)" folders are dropped)
 *   Next.js pages router pages/<route>.tsx, API: pages/api/<route>.ts      (_app, _document… are skipped)
 *   SvelteKit            src/routes/<route>/+page.svelte, API: +server.ts
 *   Nuxt                 pages/<route>.vue, API: server/api/<route>.ts
 *   Remix (flat routes)  app/routes/<a.b>.tsx  (dots become slashes)
 *   Astro                src/pages/<route>.astro|md, API: src/pages/<route>.ts
 */

const SCRIPT = '(?:t|j)sx?';

/**
 * Normalizes a route built from folders: drops route groups, index segments and duplicate slashes.
 * @param {string} route - Raw route such as "/(marketing)/blog/index".
 * @returns {string} Clean route such as "/blog".
 */
export function cleanRoute(route) {
  const parts = route.split('/').filter((s) => s && !/^\(.*\)$/.test(s) && s !== 'index');
  return `/${parts.join('/')}`;
}

/**
 * Conventions: a regex on the path (capturing the route part), whether it is an API route, and the framework.
 * @type {{re: RegExp, api: boolean, framework: string, map?: (s: string) => string}[]}
 */
const CONVENTIONS = [
  { re: new RegExp(`(?:^|/)(?:src/)?app/(.*?)/?page\\.(?:${SCRIPT}|mdx)$`), api: false, framework: 'Next.js' },
  { re: new RegExp(`(?:^|/)(?:src/)?app/(.*?)/?route\\.${SCRIPT}$`), api: true, framework: 'Next.js' },
  { re: new RegExp(`(?:^|/)(?:src/)?pages/api/(.+)\\.${SCRIPT}$`), api: true, framework: 'Next.js', map: (s) => `api/${s}` },
  { re: /(?:^|\/)src\/routes\/(.*?)\/?\+page\.svelte$/, api: false, framework: 'SvelteKit' },
  { re: new RegExp(`(?:^|/)src/routes/(.*?)/?\\+server\\.${SCRIPT}$`), api: true, framework: 'SvelteKit' },
  { re: /(?:^|\/)server\/api\/(.+)\.(?:t|j)s$/, api: true, framework: 'Nuxt', map: (s) => `api/${s}` },
  { re: /(?:^|\/)pages\/(.+)\.vue$/, api: false, framework: 'Nuxt' },
  { re: new RegExp(`(?:^|/)app/routes/([^/]+)\\.${SCRIPT}$`), api: false, framework: 'Remix', map: (s) => s.replace(/\./g, '/').replace(/^_index$/, '') },
  { re: /(?:^|\/)src\/pages\/(.+)\.(?:astro|md|mdx)$/, api: false, framework: 'Astro' },
  { re: new RegExp(`(?:^|/)(?:src/)?pages/(?!api/)(.+)\\.${SCRIPT}$`), api: false, framework: 'Next.js' },
];

/**
 * Finds the pages and API routes declared by file-based routing.
 * @param {string[]} paths - Project paths (no tests, no ignored folders).
 * @returns {{pages: {route: string, file: string, framework: string}[], api: {route: string, file: string, framework: string}[]}} Routes sorted by route.
 */
export function routesFromPaths(paths) {
  const pages = [];
  const api = [];
  for (const file of paths) {
    for (const conv of CONVENTIONS) {
      const m = conv.re.exec(file);
      if (!m) continue;
      const name = file.slice(file.lastIndexOf('/') + 1);
      if (!conv.api && /^_(app|document|error|layout)\b/.test(name)) break;
      const raw = conv.map ? conv.map(m[1]) : m[1];
      (conv.api ? api : pages).push({ route: cleanRoute(raw), file, framework: conv.framework });
      break;
    }
  }
  const byRoute = (a, b) => a.route.localeCompare(b.route) || a.file.localeCompare(b.file);
  return { pages: pages.sort(byRoute), api: api.sort(byRoute) };
}
