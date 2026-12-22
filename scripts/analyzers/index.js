/**
 * @file Analyzer registry: section id -> analyzer module, and the runner that builds every selected section.
 *
 * Adding a section = one analyzer here + one renderer in site/js/sections/index.js + one entry in
 * site/js/shared/sections.js (see docs/analyzers.md).
 */

import * as overview from './repo/overview.js';
import * as contributors from './repo/contributors.js';
import * as activity from './repo/activity.js';
import * as pullRequests from './repo/pull-requests.js';
import * as issues from './repo/issues.js';
import * as code from './repo/code.js';
import * as screens from './repo/screens.js';
import * as routes from './repo/routes.js';
import * as dataModel from './repo/data-model.js';
import * as game from './repo/game.js';
import * as notebooks from './repo/notebooks.js';
import * as profile from './user/profile.js';
import * as repositories from './user/repositories.js';
import * as languages from './user/languages.js';
import * as contributions from './user/contributions.js';
import * as achievements from './user/achievements.js';
import * as courses from './repo/courses.js';
import * as packageSection from './repo/package.js';
import * as infrastructure from './repo/infrastructure.js';
import * as documents from './repo/documents.js';
import * as exercises from './repo/exercises.js';
import * as gallery from './repo/gallery.js';
import * as components from './repo/components.js';
import * as badges from './repo/badges.js';
import * as work from './user/work.js';
import * as trends from './trends.js';
import * as projects from './group/projects.js';
import { sectionInfo } from '../../site/js/shared/sections.js';

/** @type {Record<string, {analyze: (ctx: object, detection: object | null) => Promise<object>}>} */
export const ANALYZERS = {
  overview, projects, contributors, activity, 'pull-requests': pullRequests, issues, code,
  screens, routes, 'data-model': dataModel, game, notebooks,
  profile, repositories, languages, contributions, work, achievements, badges, courses,
  package: packageSection, infrastructure, documents, exercises, gallery, components, trends,
};

/**
 * Runs the analyzers of the selected sections, one after the other (they share the context caches).
 * A failing analyzer does not stop the build: its section carries the error message instead of data.
 * @param {string[]} ids - Section ids, in display order.
 * @param {object} ctx - Repository or user context.
 * @param {object | null} detection - Detection result (null for user targets).
 * @param {(message: string) => void} [log] - Progress logger.
 * @returns {Promise<{id: string, title: string, data?: object, error?: string}[]>} One entry per section.
 */
export async function runSections(ids, ctx, detection, log = () => {}) {
  const out = [];
  for (const id of ids) {
    const title = sectionInfo(id)?.title || id;
    const started = Date.now();
    try {
      const data = await ANALYZERS[id].analyze(ctx, detection);
      out.push({ id, title, data });
      log(`  ✓ ${id} (${Date.now() - started} ms)`);
    } catch (err) {
      out.push({ id, title, error: err.message });
      log(`  ✗ ${id}: ${err.message}`);
    }
  }
  return out;
}
