/**
 * @file Project traits: facts that hold whatever the project type is (it uses a database, follows MVVM,
 * has tests, CI, Docker…). They switch on optional sections such as "Data model".
 * Shared between the browser and Node: standard JavaScript only.
 */

import { isTestPath } from './languages.js';

const ANY_MANIFEST = /(^|\/)(package\.json|build\.gradle(\.kts)?|pom\.xml|libs\.versions\.toml|requirements[^/]*\.txt|pyproject\.toml|Pipfile|Gemfile|composer\.json|go\.mod|Cargo\.toml|pubspec\.yaml)$/;

/**
 * Database technologies: a name, and a test on the probe (see detect.js for the probe helpers).
 * @type {{name: string, test: (probe: object) => boolean}[]}
 */
const DATABASES = [
  { name: 'Prisma', test: (p) => p.has(/(^|\/)schema\.prisma$/) },
  { name: 'SQL files', test: (p) => p.count(/\.sql$/) > 0 },
  { name: 'Migrations', test: (p) => p.has(/(^|\/)(migrations?|migrate|db\/migrate)\/[^/]+$/) },
  { name: 'Firebase', test: (p) => p.has(/(^|\/)(google-services\.json|firebase\.json|firestore\.rules)$/) || p.dep(ANY_MANIFEST, /firebase/i) },
  { name: 'Room', test: (p) => p.dep(ANY_MANIFEST, /androidx\.room/) },
  { name: 'MongoDB', test: (p) => p.dep(ANY_MANIFEST, /mongoose|mongodb|pymongo|motor\b/i) },
  { name: 'PostgreSQL', test: (p) => p.dep(ANY_MANIFEST, /"pg"\s*:|psycopg|postgres|org\.postgresql/i) },
  { name: 'MySQL', test: (p) => p.dep(ANY_MANIFEST, /mysql/i) },
  { name: 'SQLite', test: (p) => p.dep(ANY_MANIFEST, /sqlite/i) || p.has(/\.(sqlite3?|db)$/) },
  { name: 'Supabase', test: (p) => p.dep(ANY_MANIFEST, /supabase/i) },
  { name: 'SQLAlchemy', test: (p) => p.dep(ANY_MANIFEST, /sqlalchemy/i) },
  { name: 'Sequelize', test: (p) => p.dep(ANY_MANIFEST, /"sequelize"\s*:/) },
  { name: 'TypeORM', test: (p) => p.dep(ANY_MANIFEST, /"typeorm"\s*:/) },
  { name: 'Drizzle', test: (p) => p.dep(ANY_MANIFEST, /"drizzle-orm"\s*:/) },
  { name: 'Django ORM', test: (p) => p.framework('Django') && p.has(/(^|\/)models\.py$/) },
  { name: 'JPA / Hibernate', test: (p) => p.dep(ANY_MANIFEST, /spring-boot-starter-data-jpa|hibernate/) },
];

/**
 * @typedef {object} Traits
 * @property {string[]} database - Database technologies found (empty when none).
 * @property {boolean} mvvm - At least one *ViewModel file exists.
 * @property {boolean} tests - Test files or folders exist.
 * @property {boolean} ci - A CI configuration exists (GitHub Actions, GitLab CI, CircleCI…).
 * @property {boolean} docker - A Dockerfile or compose file exists.
 * @property {number} notebooks - Number of Jupyter notebooks.
 */

/**
 * Computes the traits of a project.
 * @param {object} probe - Probe built by detect.js (has, count, dep, framework).
 * @param {string[]} paths - Project paths, already without ignored folders.
 * @returns {Traits} The traits.
 */
export function detectTraits(probe, paths) {
  return {
    database: DATABASES.filter((d) => d.test(probe)).map((d) => d.name),
    mvvm: probe.has(/ViewModel\.(kt|java|swift|ts|dart|cs)$/),
    tests: paths.some(isTestPath),
    ci: probe.has(/^(\.github\/workflows\/|\.gitlab-ci\.yml$|\.circleci\/|Jenkinsfile$|\.travis\.yml$|azure-pipelines\.yml$)/),
    docker: probe.has(/(^|\/)(Dockerfile|docker-compose\.ya?ml|compose\.ya?ml)$/),
    notebooks: probe.count(/\.ipynb$/),
  };
}
