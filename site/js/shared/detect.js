/**
 * @file Project type detection.
 *
 * Input: every path of the repository plus the content of a few manifest files (see manifestPaths()).
 * Output: the most likely project type, a confidence level, the reasons, the frameworks, the traits and the
 * main languages. Detection is a weighted vote: each rule that matches adds its weight to one type, and the
 * highest total wins (ties go to the type listed first in project-types.js).
 *
 * The same function runs in the setup page (files read through the GitHub API) and in the build
 * (files read from the clone), so both always agree. Standard JavaScript only.
 */

import { PROJECT_TYPES } from './project-types.js';
import { findFrameworks } from './frameworks.js';
import { isIgnoredPath, languageOf, languagesByFiles } from './languages.js';
import { APP_RULES } from './rules-apps.js';
import { CONTENT_RULES } from './rules-content.js';
import { detectTraits } from './traits.js';

/** Type of a project no rule recognizes; it is named after its main language. */
const FALLBACK = 'library';

/** Files written to be read rather than run, for `probe.writing`. */
const WRITING = /\.(tex|sty|cls|md|typ|bib|org|adoc)$/i;

/**
 * Scoring rules. `test` receives the probe; a matching rule adds `weight` to `type` and records `reason`.
 * @type {{type: string, weight: number, reason: string, test: (probe: object) => boolean}[]}
 */
export const RULES = [...APP_RULES, ...CONTENT_RULES].map(([type, weight, reason, test]) => ({ type, weight, reason, test }));

/**
 * Builds the probe: small query helpers over the paths, manifests and frameworks, used by rules and traits.
 * @param {string[]} paths - Project paths (ignored folders already removed).
 * @param {Record<string, string>} manifests - Manifest path -> content.
 * @param {{name: string, kind: string}[]} frameworks - Frameworks found in the manifests.
 * @param {string} [repo] - "owner/name", for the rules about names.
 * @returns {object} The probe: has(re), count(re) and share(re) on the paths; dep(fileRe, contentRe) on the manifests;
 *   framework(name), kind(kind); named(re) on the repository name, `profile` (it is named after its owner); `sources`
 *   (files in a known language), language(name) (its share of them) and `writing` (share of the files written to be read).
 */
export function makeProbe(paths, manifests, frameworks, repo = '') {
  const entries = Object.entries(manifests);
  const [owner, name = ''] = repo.toLowerCase().split('/');
  const languages = paths.map(languageOf).filter(Boolean);
  const writing = paths.filter((p) => WRITING.test(p)).length;
  const code = paths.filter((p) => languageOf(p) && !WRITING.test(p)).length;
  return {
    share: (re) => paths.filter((p) => re.test(p)).length / (paths.length || 1),
    named: (re) => re.test(name),
    profile: Boolean(name) && owner === name,
    sources: languages.length,
    language: (lang) => languages.filter((l) => l === lang).length / (languages.length || 1),
    writing: writing / (writing + code || 1),
    has: (re) => paths.some((p) => re.test(p)),
    count: (re) => paths.reduce((n, p) => n + (re.test(p) ? 1 : 0), 0),
    dep: (fileRe, contentRe) => entries.some(([p, text]) => fileRe.test(p) && contentRe.test(text)),
    framework: (name) => frameworks.some((f) => f.name === name),
    kind: (kind) => frameworks.some((f) => f.kind === kind),
  };
}

/**
 * Adds the scores of all matching rules, then merges "front end + back end" into "full stack".
 * @param {object} probe - Probe from makeProbe().
 * @returns {{scores: Record<string, number>, reasons: Record<string, string[]>}} Score and reasons per type.
 */
export function scoreTypes(probe) {
  const scores = Object.fromEntries(PROJECT_TYPES.map((t) => [t.id, 0]));
  const reasons = Object.fromEntries(PROJECT_TYPES.map((t) => [t.id, []]));
  for (const rule of RULES) {
    if (!rule.test(probe)) continue;
    scores[rule.type] += rule.weight;
    reasons[rule.type].push(rule.reason);
  }
  const front = scores['web-frontend'];
  const back = scores['web-backend'];
  if (front >= 5 && back >= 5 && Math.min(front, back) + 2 > scores['web-fullstack']) {
    scores['web-fullstack'] = Math.min(front, back) + 2;
    reasons['web-fullstack'].push('both a front-end and a server framework');
  }
  return { scores, reasons };
}

/**
 * Detects the type, frameworks, traits and languages of a project.
 * @param {{paths: string[], manifests?: Record<string, string>, repo?: string}} input - Repository paths, manifest
 *   contents and "owner/name".
 * @returns {{type: string, label: string, confidence: 'high'|'medium'|'low', reasons: string[],
 *   scores: Record<string, number>, frameworks: string[], traits: import('./traits.js').Traits,
 *   languages: {language: string, files: number}[]}} The detection result, ready to be stored in data.json.
 */
export function detectProject({ paths, manifests = {}, repo = '' }) {
  const own = paths.filter((p) => !isIgnoredPath(p));
  const frameworks = findFrameworks(manifests);
  const probe = makeProbe(own, manifests, frameworks, repo);
  const { scores, reasons } = scoreTypes(probe);
  const best = PROJECT_TYPES.reduce((a, b) => (scores[b.id] > scores[a.id] ? b : a));
  const score = scores[best.id];
  const languages = languagesByFiles(own);
  return {
    type: best.id,
    label: best.id === FALLBACK && languages.length ? `${languages[0].language} project` : best.label,
    confidence: score >= 6 ? 'high' : score >= 3 ? 'medium' : 'low',
    reasons: reasons[best.id],
    scores: Object.fromEntries(Object.entries(scores).filter(([, n]) => n > 0)),
    frameworks: frameworks.map((f) => f.name),
    traits: detectTraits(probe, own),
    languages,
  };
}
