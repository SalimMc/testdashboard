/**
 * @file "Components" section: what a project is made of, in the words of its type (scripts/lib/component-rules.js).
 *
 * Output:
 *   { kinds: [{ kind, count, todo }] (in the order of the rules; `todo`: unfinished ones),
 *     items: [{ kind, name, file, holds?: number (functions, rules, tests… inside it), todo?: true, uses?: number (files that name it),
 *       creator, created, lastModified, commits }] (1000 at most) }
 */

import { isTestPath } from '../../../site/js/shared/languages.js';
import { componentsIn, RULES } from '../../lib/component-rules.js';
import { historyOf } from '../../lib/history.js';

const MAX_FILES = 2000;
const LISTED = 1000;

/**
 * One entry per name.
 * @param {object[]} items - Components of one rule.
 * @returns {object[]} The first one of each name, with `uses`: how many files name it.
 */
export function mergeNames(items) {
  const files = new Map();
  for (const i of items) (files.get(i.name) || files.set(i.name, new Set()).get(i.name)).add(i.file);
  return [...files].map(([name, its]) => ({ ...items.find((i) => i.name === name), uses: its.size })).sort((a, b) => b.uses - a.uses);
}

/**
 * Builds the section.
 * @param {object} ctx - Repository context.
 * @param {object | null} detection - Detection result.
 * @returns {Promise<object>} The section data described above.
 */
export async function analyze(ctx, detection) {
  const histories = await ctx.histories();
  const paths = ctx.ownFiles();
  const items = RULES.filter((r) => !r.only || r.only.includes(detection?.type)).flatMap((rule) => {
    const files = paths.filter((p) => rule.file.test(p) && (rule.kind === 'suite' || !isTestPath(p))).slice(0, MAX_FILES);
    const found = files.flatMap((p) => componentsIn(rule, p, (rule.find || rule.holds) ? ctx.readText(p) || '' : ''));
    return rule.merge ? mergeNames(found) : found;
  });
  const kinds = [...new Set(items.map((i) => i.kind))].map((kind) => {
    const its = items.filter((i) => i.kind === kind);
    return { kind, count: its.length, todo: its.filter((i) => i.todo).length };
  });
  return { kinds, items: items.slice(0, LISTED).map((i) => ({ ...i, ...historyOf(histories, i.file) })) };
}
