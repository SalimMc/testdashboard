/**
 * @file Which source files use which: how many other files of the project refer to each one, from their text alone.
 *
 * Two signals, depending on the language:
 *   - languages that name a file after its main class (Kotlin, Java, Swift, C#…): the class name appears in the text;
 *   - languages that import files by path (JavaScript, Python, CSS, C, LaTeX…): an import resolves to the file.
 * It is an estimate (no compiler is run), good enough to tell a central file from an isolated one. Languages with
 * neither signal (Go imports whole packages, for example) get no count. Pure functions.
 */

import { languageOf } from '../../site/js/shared/languages.js';

const BY_CLASS = new Set(['Kotlin', 'Java', 'Scala', 'Groovy', 'Swift', 'Objective-C', 'C#', 'PHP']);

const WEB = [/\bfrom\s*["']([^"'\n]+)["']/g, /\b(?:import|require)\s*\(?\s*["']([^"'\n]+)["']/g, /@(?:import|use|forward)\s+(?:url\()?["']([^"'\n]+)["']/g,
  /\b(?:src|href)\s*=\s*["']([^"'\n]+)["']/g];
const C_LIKE = [/^\s*#\s*include\s*["<]([^">\n]+)[">]/gm];
const TEX = [/\\(?:input|include|subfile|usepackage|documentclass|RequirePackage)(?:\[[^\]]*\])?\{([^}\n]+)\}/g];

/** Import patterns per language; each one captures a path. */
const IMPORTS = {
  JavaScript: WEB, TypeScript: WEB, Vue: WEB, Svelte: WEB, Astro: WEB, HTML: WEB, CSS: WEB, SCSS: WEB, Less: WEB,
  Dart: [/\b(?:import|export|part)\s+["'](?:package:[^/]+\/)?([^"'\n]+)["']/g],
  C: C_LIKE, 'C++': C_LIKE, GLSL: C_LIKE, HLSL: C_LIKE, TeX: TEX,
  Ruby: [/\brequire(?:_relative)?\s+["']([^"'\n]+)["']/g], Lua: [/\brequire\s*\(?\s*["']([^"'\n]+)["']/g],
  Rust: [/^\s*(?:pub\s+)?mod\s+(\w+)\s*;/gm, /\buse\s+crate::([\w:]+)/g],
  Python: [/^\s*import\s+([\w.]+)/gm],
};

const FROM = /^\s*from\s+([\w.]+)\s+import\s+\(?([^()\n]+(?:\n[^()]*?(?=\)))?)/gm;

/**
 * Paths imported by a file, with "/" between folders and without "./".
 * @param {string} language - Language of the file.
 * @param {string} text - Its content.
 * @returns {string[]} Imported paths, as written.
 */
export function importsOf(language, text) {
  const out = [];
  for (const re of IMPORTS[language] || []) {
    for (const m of text.matchAll(re)) {
      if (language === 'TeX') out.push(...m[1].split(','));
      else out.push(language === 'Python' || language === 'Lua' ? m[1].replaceAll('.', '/') : m[1].replaceAll('::', '/'));
    }
  }
  if (language === 'Python') {
    for (const [, module, names] of text.matchAll(FROM)) {
      const base = module.replaceAll('.', '/');
      out.push(base, ...names.split(',').map((n) => `${base}/${n.trim().split(/\s/)[0]}`));
    }
  }
  return out.map((s) => s.trim().replace(/[?#].*$/, '').replace(/^[./@~]+/, '')).filter(Boolean);
}

/**
 * Path under which a file is imported: without its extension, and the folder itself for index files.
 * @param {string} path - Repository-relative path.
 * @returns {string} Key.
 */
const importKey = (path) => path.replace(/\.\w+$/, '').replace(/\/(index|__init__|mod)$/, '');

/**
 * Length of the beginning two paths share, to choose between files with the same name.
 * @param {string} a - Path.
 * @param {string} b - Path.
 * @returns {number} Common characters.
 */
function shared(a, b) {
  let n = 0;
  while (n < a.length && a[n] === b[n]) n++;
  return n;
}

/**
 * Counts how many other files refer to each file.
 * @param {Map<string, string>} texts - Path -> content of the source files.
 * @param {(path: string) => boolean} [counts] - Files whose references count (production code, for example).
 * @returns {Map<string, number>} Path -> files using it; a path whose language gives no signal is absent.
 */
export function countUses(texts, counts = () => true) {
  const uses = new Map();
  const classes = new Map(); // class name -> paths
  const files = new Map(); // last segment of the import key -> [{ key, path }]
  const add = (map, key, value) => (map.get(key) || map.set(key, []).get(key)).push(value);
  for (const path of texts.keys()) {
    const language = languageOf(path);
    const key = importKey(path);
    if (BY_CLASS.has(language)) add(classes, key.slice(key.lastIndexOf('/') + 1), path);
    else if (IMPORTS[language]) add(files, key.slice(key.lastIndexOf('/') + 1), { key, path });
    else continue;
    uses.set(path, 0);
  }
  for (const [path, text] of texts) {
    if (!counts(path)) continue;
    const language = languageOf(path);
    const found = new Set();
    if (BY_CLASS.has(language)) {
      for (const word of new Set(text.match(/\b[A-Z]\w*/g))) for (const p of classes.get(word) || []) found.add(p);
    }
    for (const spec of importsOf(language, text)) {
      const key = files.has(spec.slice(spec.lastIndexOf('/') + 1)) ? spec : importKey(spec);
      const same = (files.get(key.slice(key.lastIndexOf('/') + 1)) || []).filter((f) => f.path !== path && (f.key === key || f.key.endsWith(`/${key}`)));
      if (same.length) found.add(same.reduce((a, b) => (shared(b.path, path) > shared(a.path, path) ? b : a)).path);
    }
    found.delete(path);
    for (const p of found) uses.set(p, uses.get(p) + 1);
  }
  return uses;
}
