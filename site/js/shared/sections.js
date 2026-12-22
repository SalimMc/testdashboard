/**
 * @file Catalog of the dashboard sections.
 *
 * A section is one tab of the dashboard. Each one has an analyzer on the build side
 * (scripts/analyzers/<target>/<id>.js) and a renderer on the site side (site/js/sections/<id>.js),
 * both found by the section id. `recommended` decides whether the setup page ticks it by default:
 * generic sections always, project-specific ones only when the detection says they will have content.
 * Shared between the browser and Node: standard JavaScript only.
 */

import { inFamily } from './project-types.js';

/**
 * @typedef {object} SectionInfo
 * @property {string} id - Stable identifier, written in dashboard.config.json.
 * @property {'repo'|'user'|'group'|'any'|'person'} target - Kind of target the section works on ('any': all of them;
 *   'person': only the Profile page of a group made from a person).
 * @property {'merged'|'per-repo'} [group] - How a repository section joins a group dashboard. 'merged': once on all the
 *   repositories together, and on the page of each repository; 'per-repo': only on the page of each repository.
 *   Without it, the section is not used in groups.
 * @property {string} title - Tab title.
 * @property {string} description - What the section shows, for the setup page.
 * @property {(detection: object) => boolean} recommended - Whether to tick it by default for this detection.
 */

const always = () => true;
/** Routes need a server, or a front-end framework with file-based routing: plain HTML sites have none. */
const hasRoutes = (d) => ['web-fullstack', 'web-backend'].includes(d.type) || (d.type === 'web-frontend' && d.frameworks?.length > 0);

/** Types that people install, besides the packages and the plugins. */
const INSTALLED = ['desktop', 'component-library', 'game-mod', 'compiler'];
const SERVERS = ['kubernetes', 'infrastructure', 'docker-image'];
/** Types written to be read; course notes have their own section. */
const WRITTEN = ['resume', 'slides', 'book', 'latex', 'notes', 'awesome-list', 'docs-site'];
const MEDIA = ['design', 'music', 'cad', 'fonts', 'dataset'];
/** Types with their own vocabulary: see scripts/lib/component-rules.js. */
const WITH_COMPONENTS = ['smart-contracts', 'hardware', 'robotics', 'embedded', 'graphics', 'compiler', 'formal-proofs', 'scientific', 'api-spec', 'monorepo',
  'test-automation', 'machine-learning', 'data-pipeline', 'ai-app', 'mcp-server', 'bot', 'component-library', 'static-site', 'scripts', 'dotfiles'];
const isInstalled = (d) => INSTALLED.includes(d.type) || inFamily(d, 'plugin') || (inFamily(d, 'package') && !['template', 'scripts'].includes(d.type));

/** @type {SectionInfo[]} In display order. */
export const SECTIONS = [
  { id: 'overview', target: 'repo', group: 'per-repo', title: 'Overview', description: 'Repository facts, totals, languages and the detected project type.', recommended: always },
  { id: 'projects', target: 'group', title: 'Projects', description: 'Every repository of the group with its type, activity and open work, and totals.', recommended: always },
  { id: 'contributors', target: 'repo', group: 'merged', title: 'Contributors', description: 'Commits, lines, pull requests and issues per person, and who is active each week.', recommended: always },
  { id: 'activity', target: 'repo', group: 'merged', title: 'Activity', description: 'Commits and lines per week, when the team commits (weekday × hour) and the latest commits.', recommended: always },
  { id: 'pull-requests', target: 'repo', group: 'merged', title: 'Pull requests', description: 'Open pull requests, merges per day and time to merge.', recommended: always },
  { id: 'issues', target: 'repo', group: 'merged', title: 'Issues', description: 'Open issues, issues opened and closed per day, labels and time to close.', recommended: always },
  { id: 'code', target: 'repo', group: 'merged', title: 'Code', description: 'Lines per language and folder, biggest files and hotspots (files changed often and recently).', recommended: always },
  { id: 'screens', target: 'repo', group: 'per-repo', title: 'Screens', description: 'UI screens paired with their ViewModels (Android, iOS, Flutter, MVVM projects).', recommended: (d) => inFamily(d, 'mobile') || d.traits.mvvm },
  { id: 'routes', target: 'repo', group: 'per-repo', title: 'Routes & API', description: 'Pages of the site and API endpoints, from file-based routing and route declarations.', recommended: hasRoutes },
  { id: 'data-model', target: 'repo', group: 'per-repo', title: 'Data model', description: 'Database tables, models, collections and migrations.', recommended: (d) => d.traits.database.length > 0 },
  { id: 'game', target: 'repo', group: 'per-repo', title: 'Game content', description: 'Engine, scenes, scripts and assets (images, sounds, models…).', recommended: (d) => inFamily(d, 'game') },
  { id: 'notebooks', target: 'repo', group: 'per-repo', title: 'Notebooks', description: 'Jupyter notebooks with their cells, and the data files of the repository.', recommended: (d) => d.type === 'data-science' || d.traits.notebooks > 0 },
  { id: 'courses', target: 'repo', group: 'per-repo', title: 'Courses', description: 'The courses of a repository of notes, from its folders: weeks, documents, chapters and size.', recommended: (d) => d.type === 'course-notes' },
  { id: 'components', target: 'repo', group: 'per-repo', title: 'Components', description: 'What the project is made of, in the words of its type: contracts, circuits, theorems, shaders, language models, bot commands…', recommended: (d) => WITH_COMPONENTS.includes(d.type) },
  { id: 'package', target: 'repo', group: 'per-repo', title: 'Versions', description: 'Releases and their rhythm, commands, permissions and dependencies of what people install.', recommended: isInstalled },
  { id: 'infrastructure', target: 'repo', group: 'per-repo', title: 'Infrastructure', description: 'Docker images and services, Kubernetes and Terraform resources, and GitHub workflows.', recommended: (d) => SERVERS.includes(d.type) || d.traits.docker },
  { id: 'documents', target: 'repo', group: 'per-repo', title: 'Documents', description: 'Books, reports, slides and notes: size, parts, citations, links and what is left to do.', recommended: (d) => WRITTEN.includes(d.type) },
  { id: 'exercises', target: 'repo', group: 'per-repo', title: 'Exercises', description: 'Challenges and assignments solved, in which language and at what pace.', recommended: (d) => ['algorithms', 'coursework'].includes(d.type) },
  { id: 'gallery', target: 'repo', group: 'per-repo', title: 'Gallery', description: 'Pictures, audio, scores, 3D models, fonts and data tables of the repository.', recommended: (d) => MEDIA.includes(d.type) },
  { id: 'profile', target: 'user', title: 'Profile', description: 'Who the person or organization is, followers and totals.', recommended: always },
  { id: 'repositories', target: 'user', title: 'Repositories', description: 'Most starred and most recently pushed repositories.', recommended: always },
  { id: 'languages', target: 'user', title: 'Languages', description: 'Languages used across the repositories.', recommended: always },
  { id: 'contributions', target: 'user', title: 'Contributions', description: 'Contribution calendar of the last year and totals per kind.', recommended: always },
  { id: 'work', target: 'person', title: 'Work in the repositories', description: 'Commits, lines, pull requests, issues, languages and rhythm of this person in the repositories of the dashboard.', recommended: always },
  { id: 'achievements', target: 'person', title: 'Achievements', description: 'Levels this person reaches one after the other, with their date. They are saved and never lost.', recommended: always },
  { id: 'trends', target: 'any', group: 'merged', title: 'Trends', description: 'How stars, open issues, code size, contributors (or followers) evolve, rebuilt from history and saved at every build.', recommended: always },
  // always the last one: what people do comes first
  { id: 'badges', target: 'repo', group: 'merged', title: 'Badges', description: 'Who holds which record (most commits, night owl, fastest merge…), and who was there for the great moments.', recommended: always },
];

/** Profile sections, in their order on the Profile page of a group made from an account (`profileSections` of the config). */
export const PROFILE_SECTIONS = ['profile', 'achievements', 'work', 'contributions', 'languages', 'repositories'];

/** General sections about everybody: on the dashboard of a person, their work and their achievements replace them. */
export const TEAM_SECTIONS = ['contributors', 'badges'];

/**
 * Sections of the Profile page of an account.
 * @param {string} type - "User" or "Organization".
 * @returns {string[]} Section ids, in display order.
 */
export const profileSectionsFor = (type) => PROFILE_SECTIONS.filter((id) => type === 'User' || sectionInfo(id).target !== 'person');

/** Every section id, for validation. */
export const SECTION_IDS = SECTIONS.map((s) => s.id);

/**
 * Looks a section up by id.
 * @param {string} id - Section identifier.
 * @returns {SectionInfo | undefined} The section, or undefined when unknown.
 */
export function sectionInfo(id) {
  return SECTIONS.find((s) => s.id === id);
}

/**
 * Whether a section can be listed in the `sections` of a config for a kind of target. For groups, these are the
 * group-wide sections; those of each repository go in `repoSections` (see repoSectionsFor()).
 * @param {SectionInfo} info - Section.
 * @param {'repo'|'user'|'group'} kind - Target kind.
 * @returns {boolean} True when the section works on that kind of target.
 */
export function fitsTarget(info, kind) {
  return info.target === kind || info.target === 'any' || (kind === 'group' && info.group === 'merged');
}

/**
 * Sections available for a target kind, each flagged as recommended or not for a detection.
 * @param {'repo'|'user'|'group'} kind - Target kind.
 * @param {object | null} detection - Result of detectProject(), or null for user and group targets (all recommended).
 * @returns {(SectionInfo & {isRecommended: boolean})[]} Sections in display order.
 */
export function sectionsFor(kind, detection) {
  return SECTIONS.filter((s) => fitsTarget(s, kind))
    .map((s) => ({ ...s, isRecommended: kind !== 'repo' || !detection ? true : s.recommended(detection) }));
}

/**
 * Whether a section can be on the page of one repository of a group (listed in `repoSections`).
 * @param {SectionInfo | undefined} info - Section.
 * @returns {boolean} True for the repository sections that groups use.
 */
export const isPerRepo = (info) => Boolean(info?.group);

/**
 * Sections of the page of one repository of a group, flagged as recommended or not for its detection.
 * @param {object} detection - Result of detectProject() for that repository.
 * @returns {(SectionInfo & {isRecommended: boolean})[]} Sections in display order.
 */
export function repoSectionsFor(detection) {
  return SECTIONS.filter(isPerRepo).map((s) => ({ ...s, isRecommended: s.recommended(detection) }));
}

/**
 * Ids of the sections to show when the config does not list them.
 * @param {'repo'|'user'|'group'} kind - Target kind.
 * @param {object | null} detection - Result of detectProject(), or null for user and group targets.
 * @returns {string[]} Recommended section ids, in display order.
 */
export function defaultSections(kind, detection) {
  return sectionsFor(kind, detection).filter((s) => s.isRecommended).map((s) => s.id);
}
