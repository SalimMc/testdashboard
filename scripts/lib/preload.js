/**
 * @file Tells the browser which modules a page needs. Without it, the browser finds the imports of a module only once it has read this
 * module, one level after the other, and a first visit waits for as many round trips as there are levels.
 */

import fs from 'node:fs';
import path from 'node:path';

/** Static imports of a module (`import … from './x.js'`, `export … from './x.js'`, `import './x.js'`); import() is left out, it is not needed at once. */
const IMPORT = /^(?:import|export)\s[^;'"=]*?from\s*['"](\.[^'"]+)['"]|^import\s*['"](\.[^'"]+)['"]/gm;
const MODULE = /<script type="module"[^>]*\ssrc="([^"]+)"/g;

/**
 * Modules loaded by some modules, themselves included.
 * @param {string[]} entries - Paths, relative to the site.
 * @param {(file: string) => string | null} read - Text of a file of the site, null when there is no such file.
 * @returns {string[]} Paths, the entries first, then one level of imports after the other.
 */
export function modulesOf(entries, read) {
  const found = new Set(entries);
  for (const file of found) { // a Set also goes through what is added on the way
    for (const [, from, alone] of (read(file) || '').matchAll(IMPORT)) found.add(path.posix.join(path.posix.dirname(file), from || alone));
  }
  return [...found].filter((file) => read(file) !== null);
}

/**
 * Adds to a page the list of its modules.
 * @param {string} html - Page.
 * @param {(file: string) => string | null} read - See modulesOf().
 * @returns {string} Page with one `<link rel="modulepreload">` per module, before its first script.
 */
export function withPreloads(html, read) {
  const modules = modulesOf([...html.matchAll(MODULE)].map(([, src]) => src), read);
  return html.replace(/^[ \t]*<script\b/m, (script) => `${modules.map((file) => `  <link rel="modulepreload" href="${file}">\n`).join('')}${script}`);
}

/**
 * Adds these lists to the pages of a published folder.
 * @param {string} out - Folder.
 * @returns {void}
 */
export function preloadModules(out) {
  const read = (file) => {
    const full = path.join(out, file);
    return fs.existsSync(full) ? fs.readFileSync(full, 'utf8') : null;
  };
  for (const name of fs.readdirSync(out).filter((n) => n.endsWith('.html'))) fs.writeFileSync(path.join(out, name), withPreloads(read(name), read));
}
