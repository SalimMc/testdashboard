/**
 * @file Test helper: a repository context made from a list of files and commits, without git nor network.
 */

import { fileHistories } from '../../scripts/lib/history.js';
import { createPeriod } from '../../site/js/shared/period.js';

/**
 * Creates the context.
 * @param {Record<string, string>} files - Path -> content.
 * @param {{commits?: object[], releases?: object[], tags?: object[]}} [more] - Commits, newest first (one commit by "ann" with every
 *   file by default), API releases and git tags.
 * @returns {object} What the analyzers of a repository use.
 */
export function fakeContext(files, { commits, releases = [], tags = [] } = {}) {
  const all = commits || [{ login: 'ann', merge: false, time: Date.parse('2026-03-02T10:00:00Z') / 1000, files: Object.entries(files).map(([path, text]) => ({ path, add: text.split('\n').length, del: 0 })) }];
  return {
    repo: 'o/r', ownFiles: () => Object.keys(files), readText: (path) => files[path] ?? null, fileSize: (path) => (files[path] || '').length,
    commits: async () => all, histories: async () => fileHistories(all), tags: () => tags, hidden: (login) => login === 'robot',
    gh: { rest: async () => releases }, period: createPeriod({ period: 'week', weekStart: 'monday' }),
  };
}
