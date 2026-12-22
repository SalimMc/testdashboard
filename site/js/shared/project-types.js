/**
 * @file Catalog of the project types the engine recognizes.
 *
 * The type is shown on the dashboard and its `family` decides which project-specific sections are recommended (see
 * sections.js). Detection rules live in rules-apps.js and rules-content.js; this file only names the types.
 * Shared between the browser and Node: standard JavaScript only.
 */

/**
 * @typedef {object} ProjectType
 * @property {string} id - Stable identifier written in the config (`projectType`).
 * @property {string} label - Human name shown in the setup page and on the dashboard.
 * @property {'mobile'|'desktop'|'web'|'game'|'data'|'package'|'plugin'|'infra'|'system'|'science'|'document'|'other'} family - Group of types.
 */

/** [id, label] of the types of each family, most specific first: ties in the detection go to the first one. */
const FAMILIES = {
  mobile: [['flutter', 'Flutter app'], ['react-native', 'React Native app'], ['kotlin-multiplatform', 'Kotlin Multiplatform app'],
    ['android', 'Android app'], ['ios', 'iOS / macOS app']],
  plugin: [['browser-extension', 'Browser extension'], ['vscode-extension', 'VS Code extension'], ['jetbrains-plugin', 'JetBrains plugin'],
    ['obsidian-plugin', 'Obsidian plugin'], ['figma-plugin', 'Figma plugin'], ['editor-plugin', 'Editor plugin'], ['wordpress', 'WordPress theme or plugin'],
    ['github-action', 'GitHub Action'], ['mcp-server', 'MCP server'], ['bot', 'Chat bot']],
  desktop: [['desktop', 'Desktop app']],
  game: [['game-mod', 'Game mod'], ['game', 'Game']],
  web: [['docs-site', 'Documentation site'], ['static-site', 'Static website'], ['component-library', 'UI component library'],
    ['web-fullstack', 'Full-stack web app'], ['web-frontend', 'Web front end'], ['web-backend', 'Web back end / API']],
  data: [['ai-app', 'AI / LLM app'], ['machine-learning', 'Machine learning'], ['data-pipeline', 'Data pipeline'],
    ['data-science', 'Data science / notebooks'], ['dataset', 'Dataset']],
  system: [['operating-system', 'Operating system / kernel'], ['compiler', 'Compiler / language'], ['robotics', 'Robotics'], ['embedded', 'Embedded / IoT'],
    ['hardware', 'Hardware design'], ['graphics', 'Computer graphics'], ['smart-contracts', 'Smart contracts']],
  infra: [['kubernetes', 'Kubernetes / Helm'], ['infrastructure', 'Infrastructure as code'], ['docker-image', 'Docker image'], ['dotfiles', 'Dotfiles'],
    ['test-automation', 'Test automation'], ['api-spec', 'API specification'], ['database', 'Database / SQL'], ['monorepo', 'Monorepo']],
  science: [['formal-proofs', 'Formal proofs'], ['scientific', 'Scientific computing'], ['algorithms', 'Algorithm solutions'], ['coursework', 'Coursework / exercises']],
  document: [['course-notes', 'Course notes'], ['resume', 'Resume / CV'], ['slides', 'Slides'], ['book', 'Book'], ['latex', 'LaTeX document'],
    ['notes', 'Notes'], ['awesome-list', 'Curated list'], ['profile-readme', 'Profile README'], ['music', 'Music and audio'], ['cad', '3D models / CAD'],
    ['fonts', 'Fonts'], ['design', 'Images and design']],
  package: [['cli', 'Command-line tool'], ['npm-package', 'JavaScript package'], ['python-package', 'Python package'], ['rust-crate', 'Rust crate'],
    ['go-module', 'Go module'], ['java-library', 'Java / Kotlin library'], ['dotnet-library', '.NET library'], ['ruby-gem', 'Ruby gem'],
    ['php-package', 'PHP package'], ['r-package', 'R package'], ['cpp-library', 'C / C++ library'], ['template', 'Project template'], ['scripts', 'Scripts']],
  other: [['library', 'Other project']],
};

/** @type {ProjectType[]} Every known type; "library" is the fallback (its id dates from when it also covered packages and tools). */
export const PROJECT_TYPES = Object.entries(FAMILIES).flatMap(([family, types]) => types.map(([id, label]) => ({ id, label, family })));

/** Identifiers of every known type, for validation. */
export const PROJECT_TYPE_IDS = PROJECT_TYPES.map((t) => t.id);

/**
 * Looks a type up by id.
 * @param {string} id - A type identifier.
 * @returns {ProjectType} The matching type, or the "library" fallback for unknown ids.
 */
export function projectType(id) {
  return PROJECT_TYPES.find((t) => t.id === id) || PROJECT_TYPES[PROJECT_TYPES.length - 1];
}

/**
 * Whether a detected project belongs to a family of types.
 * @param {{type: string}} detection - Result of detectProject().
 * @param {string} family - Family.
 * @returns {boolean} True when it does.
 */
export const inFamily = (detection, family) => projectType(detection.type).family === family;
