/**
 * @file File classification helpers: language of a file from its extension, and paths to leave out of
 * every analysis (dependencies, build output, generated files).
 * Shared between the browser and Node: standard JavaScript only.
 */

/** Extension (lower case, without the dot) -> language name. Only source and markup languages are listed. */
const EXTENSIONS = {
  kt: 'Kotlin', kts: 'Kotlin', java: 'Java', scala: 'Scala', groovy: 'Groovy', gradle: 'Groovy',
  swift: 'Swift', m: 'Objective-C', mm: 'Objective-C', dart: 'Dart',
  js: 'JavaScript', mjs: 'JavaScript', cjs: 'JavaScript', jsx: 'JavaScript', ts: 'TypeScript', tsx: 'TypeScript',
  vue: 'Vue', svelte: 'Svelte', astro: 'Astro', html: 'HTML', htm: 'HTML', css: 'CSS', scss: 'SCSS', sass: 'SCSS', less: 'Less',
  py: 'Python', ipynb: 'Jupyter Notebook', r: 'R', jl: 'Julia',
  rb: 'Ruby', php: 'PHP', go: 'Go', rs: 'Rust', c: 'C', h: 'C', cpp: 'C++', cc: 'C++', cxx: 'C++', hpp: 'C++',
  cs: 'C#', fs: 'F#', vb: 'Visual Basic', lua: 'Lua', gd: 'GDScript', gdshader: 'GDShader', shader: 'ShaderLab',
  hlsl: 'HLSL', glsl: 'GLSL', ex: 'Elixir', exs: 'Elixir', erl: 'Erlang', hs: 'Haskell', ml: 'OCaml', clj: 'Clojure',
  sql: 'SQL', prisma: 'Prisma', graphql: 'GraphQL', sh: 'Shell', bash: 'Shell', ps1: 'PowerShell', bat: 'Batchfile',
  tex: 'TeX', sty: 'TeX', cls: 'TeX', asm: 'Assembly', s: 'Assembly', zig: 'Zig', nim: 'Nim', sol: 'Solidity', tf: 'HCL', pl: 'Perl',
};

/** Path patterns that never describe the project's own code: dependencies, build output, IDE files, minified bundles. */
const IGNORED = [
  /(^|\/)(node_modules|vendor|bower_components|Pods|Carthage|third[_-]party|external)\//,
  /(^|\/)(dist|build|out|target|bin|obj|\.next|\.nuxt|\.svelte-kit|\.gradle|\.idea|\.vscode|__pycache__|\.venv|venv|Library|Temp)\//,
  /\.min\.(js|css)$/, /(^|\/)(package-lock\.json|yarn\.lock|pnpm-lock\.yaml|poetry\.lock|Cargo\.lock|composer\.lock|Gemfile\.lock)$/,
];

/**
 * Language of a file, from its extension.
 * @param {string} path - Repository-relative path.
 * @returns {string | null} The language name, or null for data, images and unknown extensions.
 */
export function languageOf(path) {
  const dot = path.lastIndexOf('.');
  if (dot < 0 || dot < path.lastIndexOf('/')) return null;
  return EXTENSIONS[path.slice(dot + 1).toLowerCase()] || null;
}

/**
 * Whether a path should be left out of the analyses (dependencies, build output, lock files…).
 * @param {string} path - Repository-relative path.
 * @returns {boolean} True when the file is not part of the project's own code.
 */
export function isIgnoredPath(path) {
  return IGNORED.some((re) => re.test(path));
}

/**
 * Whether a path looks like a test file or lives in a test folder.
 * @param {string} path - Repository-relative path.
 * @returns {boolean} True for test files of the common ecosystems (JS, Kotlin/Java, Python, Go, Swift, C#…).
 */
export function isTestPath(path) {
  return /(^|\/)(tests?|__tests__|spec|specs|androidTest|testFixtures)\//i.test(path)
    || /\.(test|spec)\.[cm]?[jt]sx?$/.test(path)
    || /(Tests?|Spec)\.(kt|java|swift|cs|scala)$/.test(path)
    || /(^|\/)test_[^/]+\.py$|_test\.(py|go)$/.test(path);
}

/**
 * Counts files per language, most used first.
 * @param {string[]} paths - Repository-relative paths (ignored paths are skipped).
 * @param {number} [limit=8] - Maximum number of languages returned.
 * @returns {{language: string, files: number}[]} Languages with their number of files.
 */
export function languagesByFiles(paths, limit = 8) {
  const counts = new Map();
  for (const p of paths) {
    if (isIgnoredPath(p)) continue;
    const lang = languageOf(p);
    if (lang) counts.set(lang, (counts.get(lang) || 0) + 1);
  }
  return [...counts].map(([language, files]) => ({ language, files }))
    .sort((a, b) => b.files - a.files || a.language.localeCompare(b.language)).slice(0, limit);
}
