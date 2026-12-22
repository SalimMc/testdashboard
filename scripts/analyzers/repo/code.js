/**
 * @file "Code" section: size of the code base and where the work happens.
 *
 * Output:
 *   { files, lines, testFiles, testLines,
 *     languages: [{ language, files, lines }] (by lines),
 *     folderBase: string (see focusFolder()), folders: [{ folder, files, lines }] (production subfolders of folderBase, by lines),
 *     biggest: [{ path, lines }] (15),
 *     repos: [{ repo, files, lines }] (groups only, tests excluded, by lines),
 *     perRepo: { "owner/name": this same object for that repository, without its hotspots } (groups only),
 *     hotspots: [{ path, test, score, commits, last: unix, activity, lines, uses: number | null, authors, owners: [{ login, share }] }]
 *       (highest score first, MAX_HOTSPOTS at most, see scripts/lib/hotspots.js) }
 * Only source files (known language, see shared/languages.js) under 1 MB are counted.
 */

import { isTestPath, languageOf } from '../../../site/js/shared/languages.js';
import { fileActivity, rankHotspots } from '../../lib/hotspots.js';
import { focusFolder, readSources } from '../../lib/sources.js';

/** Files listed in each ranking. */
const LISTED = 15;

/** Files ranked one by one, to bound the size of data.json. */
const MAX_HOTSPOTS = 2000;

/**
 * Adds `lines` to a group entry of a map, creating it on first use.
 * @param {Map<string, object>} map - Groups.
 * @param {string} key - Group name.
 * @param {string} field - Name of the key field in the entry.
 * @param {number} lines - Lines of the file.
 * @returns {void}
 */
function addTo(map, key, field, lines) {
  const e = map.get(key) || map.set(key, { [field]: key, files: 0, lines: 0 }).get(key);
  e.files++;
  e.lines += lines;
}

/**
 * Builds the code section.
 * @param {object} ctx - Repository context.
 * @returns {Promise<object>} The section data described above.
 */
export async function analyze(ctx) {
  const { lines, uses } = readSources(ctx);
  const languages = new Map();
  const folders = new Map();
  const repos = new Map();
  let testFiles = 0;
  let testLines = 0;
  const production = new Map();
  for (const [p, n] of lines) {
    addTo(languages, languageOf(p), 'language', n);
    if (isTestPath(p)) {
      testFiles++;
      testLines += n;
    } else production.set(p, n);
  }
  const folderBase = focusFolder(production);
  for (const [p, n] of production) {
    const rest = p.slice(folderBase.length);
    addTo(folders, rest.includes('/') ? rest.slice(0, rest.indexOf('/')) : '(files here)', 'folder', n);
    if (ctx.parts) addTo(repos, p.split('/').slice(0, 2).join('/'), 'repo', n);
  }
  const commits = await ctx.commits();
  const now = commits.length ? commits[0].time : Math.floor(Date.now() / 1000);
  const ranked = rankHotspots({ activity: fileActivity(commits, new Set(lines.keys()), now), lines, uses, isTest: isTestPath });
  const byLines = (a, b) => b.lines - a.lines;
  return {
    files: lines.size,
    lines: [...lines.values()].reduce((a, b) => a + b, 0),
    testFiles,
    testLines,
    languages: [...languages.values()].sort(byLines),
    folderBase,
    folders: [...folders.values()].sort(byLines).slice(0, LISTED),
    repos: ctx.parts ? [...repos.values()].sort(byLines) : undefined,
    perRepo: ctx.parts ? Object.fromEntries(await Promise.all(ctx.parts.map(async (p) => [p.repo, { ...await analyze(p.ctx), hotspots: undefined }]))) : undefined,
    biggest: [...lines].map(([path, n]) => ({ path, lines: n })).sort(byLines).slice(0, LISTED),
    hotspots: ranked.slice(0, MAX_HOTSPOTS),
  };
}
