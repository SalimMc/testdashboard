/**
 * @file "Exercises" section: solved challenges (LeetCode, Advent of Code…) and the assignments of a course, found in the
 * names of files and folders: "day-07/", "0001-two-sum.py", "homework3/". Without any number, each source file is one.
 *
 * Output:
 *   { sets: [{ name (folder, "" at the root), items: [{ n: number | null, kind: text | null ("day", "homework"…), name, path, files, lines,
 *       languages: [text], creator, created, lastModified }] }] (1000 items at most),
 *     weeks: [YYYY-MM-DD], solved: number[] (new ones per period), languages: [{ language, items }], people: [{ login, items }],
 *     totals: { items, sets, lines } }
 */

import { isTestPath, languageOf } from '../../../site/js/shared/languages.js';
import { countLines } from '../../lib/sources.js';
import { periodSeries } from '../../lib/time.js';

const NAMED = /^(day|homework|assignment|exercise|exercice|problem|challenge|lab|tp|td|hw|pset|serie|kata|level)[-_ ]?0*(\d{1,4})(?!\d)[-_ ]*([^.]*)/i;
const NUMBERED = /^0*(\d{1,4})[-_. ]+([a-z][^.]*)/i;
/** "2020/1.py" or "2020/01/"; with four digits it is a year. */
const BARE = /^0*(\d{1,3})()$/;
const MAX_ITEMS = 1000;

/**
 * Exercise a path belongs to.
 * @param {string} path - Repository-relative path.
 * @returns {{set: string, key: string, n: number, kind: string | null, name: string, path: string} | null} The exercise, or null without a number.
 */
export function exerciseOf(path) {
  const parts = path.split('/');
  for (const [i, full] of parts.entries()) {
    const part = i === parts.length - 1 ? full.replace(/\.\w+$/, '') : full;
    const named = NAMED.exec(part);
    const numbered = named ? null : NUMBERED.exec(part) || BARE.exec(part);
    if (!named && !numbered) continue;
    const [kind, n, name] = named ? [named[1].toLowerCase(), Number(named[2]), named[3]] : [null, Number(numbered[1]), numbered[2]];
    const set = parts.slice(0, i).join('/');
    return { set, key: `${set}|${kind}|${n}|${kind ? '' : name.toLowerCase()}`, n, kind, name: name.replace(/[-_]+/g, ' ').trim(), path: parts.slice(0, i + 1).join('/') };
  }
  return null;
}

/**
 * Adds up how often each value appears.
 * @param {string[]} values - Values.
 * @param {string} name - Key of the value in the result.
 * @returns {object[]} `{ [name], items }`, most frequent first.
 */
function tally(values, name) {
  const counts = new Map();
  for (const v of values) counts.set(v, (counts.get(v) || 0) + 1);
  return [...counts].map(([value, items]) => ({ [name]: value, items })).sort((a, b) => b.items - a.items);
}

/**
 * Builds the section.
 * @param {object} ctx - Repository context.
 * @returns {Promise<object>} The section data described above.
 */
export async function analyze(ctx) {
  const histories = await ctx.histories();
  const sources = ctx.ownFiles().filter((p) => languageOf(p) && !isTestPath(p));
  const numbered = sources.map((file) => ({ file, at: exerciseOf(file) })).filter((x) => x.at);
  const plain = (file) => ({ set: file.split('/').slice(0, -1).join('/'), key: file, n: null, kind: null, name: file.split('/').pop().replace(/\.\w+$/, '').replace(/[-_]+/g, ' '), path: file });
  const items = new Map();
  for (const { file, at } of numbered.length ? numbered : sources.map((f) => ({ file: f, at: plain(f) }))) {
    const { key, ...about } = at;
    const item = items.get(key) || items.set(key, { ...about, files: 0, lines: 0, languages: [], creator: null, created: null, lastModified: null }).get(key);
    const h = histories.get(file);
    item.files++;
    item.lines += countLines(ctx.readText(file) || '');
    if (!item.languages.includes(languageOf(file))) item.languages.push(languageOf(file));
    if (h && (item.created == null || h.created < item.created)) Object.assign(item, { creator: h.creator, created: h.created });
    if (h) item.lastModified = Math.max(item.lastModified || 0, h.lastModified);
  }
  const all = [...items.values()];
  const series = periodSeries(all.filter((i) => i.created).map((i) => ({ t: i.created })), {}, ctx.period);
  const kept = all.slice(0, MAX_ITEMS);
  const sets = [...new Set(kept.map((i) => i.set))].sort((a, b) => a.localeCompare(b, 'en', { numeric: true }));
  return {
    sets: sets.map((name) => ({ name, items: kept.filter((i) => i.set === name).map(({ set: _, ...i }) => i).sort((a, b) => (a.n ?? 0) - (b.n ?? 0) || a.name.localeCompare(b.name)) })),
    weeks: series.map((p) => p.start), solved: series.map((p) => p.v), languages: tally(all.flatMap((i) => i.languages), 'language'),
    people: tally(all.map((i) => i.creator).filter((login) => login && !ctx.hidden(login)), 'login'),
    totals: { items: all.length, sets: new Set(all.map((i) => i.set)).size, lines: all.reduce((n, i) => n + i.lines, 0) },
  };
}
