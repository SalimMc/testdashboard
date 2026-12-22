/**
 * @file Picking repositories of a profile: the ones ticked at first, and the commits to read to order them
 * (shared/repo-ranking.js). Pure functions; the data comes from probe.js.
 */

import { later } from '../core/i18n.js';
import { topRepos } from '../shared/repo-ranking.js';

/** Repositories taken at first when the person starts picking. */
export const DEFAULT_PICKS = 5;

/** Periods over which the most active repositories can be measured (0: since the beginning). */
export const ACTIVITY_SPANS = [
  { days: 30, label: later('the last month') }, { days: 90, label: later('the last 3 months') }, { days: 365, label: later('the last year') }, { days: 0, label: later('all time') },
];

/** Period measured at first. */
export const DEFAULT_SPAN = 90;

/**
 * Repositories ticked at first: those of the current config when some are listed, otherwise the most active ones.
 * @param {{repo: string}[]} ranked - Result of rankRepos().
 * @param {string[]} saved - Repositories of the current config (any case), empty when there is none.
 * @param {number} max - Most repositories that can be ticked.
 * @returns {string[]} Repository names.
 */
export function initialPicks(ranked, saved, max) {
  const names = new Set(saved.map((r) => r.toLowerCase()));
  const kept = ranked.filter((r) => names.has(r.repo.toLowerCase()));
  return kept.length ? topRepos(kept, max) : topRepos(ranked, Math.min(DEFAULT_PICKS, max));
}

/**
 * Result pages to read to count commits: all of them when there are few, otherwise pages spread over the results,
 * so that the count stands for the whole period and not only for its last days.
 * @param {number} total - Commits found.
 * @param {number} most - Most pages to read.
 * @returns {number[]} Page numbers (100 commits each), the first one included.
 */
export function samplePages(total, most) {
  const pages = Math.ceil(Math.min(total, 1000) / 100); // GitHub's search only gives the first 1000 results
  if (pages <= most) return Array.from({ length: Math.max(1, pages) }, (_, i) => i + 1);
  return Array.from({ length: most }, (_, i) => 1 + Math.round((i * (pages - 1)) / (most - 1)));
}
