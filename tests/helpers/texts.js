/**
 * @file Lists the texts of the interface that dictionaries must translate, by reading the sources: the first argument
 * of t(), later(), count(), perPeriod() and thisPeriod(), the [data-t] texts of the pages, and the texts of the data
 * and of the catalogs that reach t() through a variable (sections, project types, trends, game assets).
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { PROJECT_TYPES } from '../../site/js/shared/project-types.js';
import { SECTIONS } from '../../site/js/shared/sections.js';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const read = (file) => fs.readFileSync(path.join(ROOT, file), 'utf8');
const STRING = String.raw`'((?:[^'\\]|\\.)*)'`;

/**
 * First group of every match, with its escapes resolved.
 * @param {string} text - Source.
 * @param {string} re - Regular expression.
 * @returns {string[]} Texts.
 */
const all = (text, re) => [...text.matchAll(new RegExp(re, 'g'))].map((m) => m[1].replace(/\\(.)/g, '$1'));

/**
 * Words given to count(): the second argument, after any expression.
 * @param {string} source - Source.
 * @returns {string[]} Words.
 */
function countedWords(source) {
  return [...source.matchAll(/\bcount\(/g)].map((m) => {
    let i = m.index + m[0].length;
    for (let depth = 0; depth || source[i] !== ','; i++) depth += { '(': 1, ')': -1 }[source[i]] || 0;
    return /^,\s*'(\w[\w ]*)'/.exec(source.slice(i))?.[1];
  }).filter(Boolean);
}

/**
 * Texts of the JavaScript files of a folder of the site, and of its subfolders.
 * @param {string} folder - Folder of site/js.
 * @returns {string[]} Keys of the dictionaries.
 */
function folderTexts(folder) {
  const source = fs.readdirSync(path.join(ROOT, 'site/js', folder), { recursive: true }).filter((f) => f.endsWith('.js')).map((f) => read(`site/js/${folder}/${f}`)).join('\n').replace(/\/\*\*[\s\S]*?\*\//g, '');
  const periods = (name, word) => all(source, String.raw`\b${name}\(${STRING}`).flatMap((what) => ['week', 'month'].map((p) => `${what} ${word} ${p}`));
  return [...all(source, String.raw`\b(?:t|later)\(\s*${STRING}`), ...countedWords(source).map((w) => `# ${w}`),
    ...periods('perPeriod', 'per'), ...periods('thisPeriod', 'this')];
}

/**
 * Texts of a page.
 * @param {'dashboard'|'setup'} page - Page.
 * @returns {Set<string>} Keys its dictionaries must hold.
 */
export function pageTexts(page) {
  const [html, folders] = page === 'setup' ? ['site/setup.html', ['core', 'setup']] : ['site/index.html', ['core', 'dashboard', 'music', 'sections', 'wall']];
  const data = page === 'setup' ? [] : [
    ...['repo', 'user'].flatMap((kind) => all(read(`scripts/analyzers/${kind}/trends.js`), String.raw`\b(?:label|title|note): ${STRING}`)),
    ...all(read('scripts/analyzers/repo/game.js'), String.raw`\bcategory: ${STRING}`), 'empty repository',
  ];
  const catalog = [...SECTIONS.flatMap((s) => (page === 'setup' ? [s.title, s.description] : [s.title])), ...PROJECT_TYPES.map((t) => t.label)];
  return new Set([...folders.flatMap(folderTexts), ...all(read(html), 'data-t(?:-title)?="([^"]+)"'), ...data, ...catalog].filter(Boolean));
}
