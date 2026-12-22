/**
 * @file Renderer registry: section id -> module exporting render(el, data, page).
 * Must list the same ids as scripts/analyzers/index.js and site/js/shared/sections.js (a test checks it).
 */

import * as overview from './overview.js';
import * as contributors from './contributors.js';
import * as activity from './activity.js';
import * as pullRequests from './pull-requests.js';
import * as issues from './issues.js';
import * as code from './code.js';
import * as screens from './screens.js';
import * as routes from './routes.js';
import * as dataModel from './data-model.js';
import * as game from './game.js';
import * as notebooks from './notebooks.js';
import * as profile from './profile.js';
import * as repositories from './repositories.js';
import * as languages from './languages.js';
import * as contributions from './contributions.js';
import * as achievements from './achievements.js';
import * as courses from './courses.js';
import * as packageSection from './package.js';
import * as infrastructure from './infrastructure.js';
import * as documents from './documents.js';
import * as exercises from './exercises.js';
import * as gallery from './gallery.js';
import * as components from './components.js';
import * as badges from './badges.js';
import * as work from './work.js';
import * as trends from './trends.js';
import * as projects from './projects.js';

/** @type {Record<string, {render: (el: HTMLElement, data: object, page: object) => void}>} */
export const RENDERERS = {
  overview, projects, contributors, activity, 'pull-requests': pullRequests, issues, code,
  screens, routes, 'data-model': dataModel, game, notebooks,
  profile, repositories, languages, contributions, work, achievements, badges, courses,
  package: packageSection, infrastructure, documents, exercises, gallery, components, trends,
};
