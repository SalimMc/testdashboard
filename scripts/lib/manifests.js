/**
 * @file Reads what a package or a plugin says about itself in its manifest: name, version, commands, permissions and
 * dependencies. Small parsers for the parts needed, not complete TOML or YAML readers. Pure functions.
 */

/**
 * @typedef {object} Manifest
 * @property {string | null} name - Name of the package.
 * @property {string | null} version - Its version.
 * @property {string | null} license - Its license.
 * @property {string[]} commands - Commands it adds (terminal, or palette of the editor it extends).
 * @property {string[]} permissions - What a plugin asks for.
 * @property {{name: string, version: string, dev: boolean}[]} dependencies - Direct dependencies.
 */

const text = (v) => (typeof v === 'string' ? v : null);
const names = (list) => (Array.isArray(list) ? list.filter((x) => typeof x === 'string') : []);
const entries = (object, dev) => Object.entries(object && typeof object === 'object' ? object : {}).map(([name, v]) => ({ name, version: typeof v === 'string' ? v : text(v?.version) || '', dev }));
const matches = (source, re, dev = false) => [...source.matchAll(re)].map((m) => ({ name: m[1], version: (m[2] || '').trim(), dev }));
const field = (source, re) => re.exec(source)?.[1] ?? null;

/**
 * Lines of a TOML table.
 * @param {string} toml - File.
 * @param {string} name - Name of the table.
 * @returns {string} Its content, "" without it.
 */
export function tomlTable(toml, name) {
  const lines = toml.split(/\r?\n/);
  const start = lines.findIndex((l) => l.trim() === `[${name}]`);
  if (start < 0) return '';
  const end = lines.findIndex((l, i) => i > start && /^[ \t]*\[/.test(l));
  return lines.slice(start + 1, end < 0 ? undefined : end).join('\n');
}

const tomlText = (table, key) => field(table, new RegExp(`^[ \\t]*${key}\\s*=\\s*["']([^"'\\n]*)["']`, 'm'));
const tomlKeys = (table, dev = false) => matches(table, /^[ \t]*["']?([\w.-]+)["']?\s*=\s*(?:\{[^\n]*?version\s*=\s*)?["']?([^"'\n{}]*)/gm, dev);

/** A Python requirement: "requests[socks]>=2.0 ; python_version > '3'". */
const requirement = (line, dev) => {
  const m = /^[ \t]*([A-Za-z][\w.-]*)\s*(?:\[[^\]]*\])?\s*([^;#]*)/.exec(line);
  return m && { name: m[1], version: m[2].trim(), dev };
};

/**
 * Strings of a TOML list.
 * @param {string} table - Content of a table.
 * @param {string} key - Name of the list.
 * @returns {string[]} Its strings.
 */
function tomlList(table, key) {
  const start = new RegExp(`^[ \\t]*${key}\\s*=\\s*\\[`, 'm').exec(table);
  if (!start) return [];
  const rest = table.slice(start.index + start[0].length);
  const end = /^[ \t]*\]|\]\s*$/m.exec(rest);
  return [...rest.slice(0, end ? end.index : undefined).matchAll(/"([^"\n]*)"|'([^'\n]*)'/g)].map((m) => m[1] ?? m[2]);
}

/** @param {string} source - package.json or manifest.json. @returns {Partial<Manifest>} What it says. */
function fromJson(source) {
  const p = JSON.parse(source);
  const bin = typeof p.bin === 'string' ? [text(p.name)] : Object.keys(p.bin || {});
  const palette = (Array.isArray(p.contributes?.commands) ? p.contributes.commands : []).map((c) => c?.title);
  return {
    name: text(p.displayName) || text(p.name), version: text(p.version), license: text(p.license), commands: names([...bin, ...palette]),
    permissions: [...new Set([...names(p.permissions), ...names(p.optional_permissions), ...names(p.host_permissions)])],
    dependencies: [...entries(p.dependencies, false), ...entries(p.require, false), ...entries(p.devDependencies, true), ...entries(p['require-dev'], true)],
  };
}

/** @param {string} source - Cargo.toml. @returns {Partial<Manifest>} What it says. */
function fromCargo(source) {
  const about = tomlTable(source, 'package');
  return {
    name: tomlText(about, 'name'), version: tomlText(about, 'version'), license: tomlText(about, 'license'),
    commands: [...source.matchAll(/^\[\[bin\]\]\s*\n(?:[^[\n]*\n)*?\s*name\s*=\s*"([^"\n]+)"/gm)].map((m) => m[1]),
    dependencies: [...tomlKeys(tomlTable(source, 'dependencies')), ...tomlKeys(tomlTable(source, 'dev-dependencies'), true)],
  };
}

/** @param {string} source - pyproject.toml. @returns {Partial<Manifest>} What it says. */
function fromPyproject(source) {
  const [project, poetry] = [tomlTable(source, 'project'), tomlTable(source, 'tool.poetry')];
  const about = project || poetry;
  const list = tomlList(project, 'dependencies').map((line) => requirement(line, false));
  return {
    name: tomlText(about, 'name'), version: tomlText(about, 'version'), license: tomlText(about, 'license'),
    commands: [...tomlKeys(tomlTable(source, 'project.scripts')), ...tomlKeys(tomlTable(source, 'tool.poetry.scripts'))].map((d) => d.name),
    dependencies: [...list, ...tomlKeys(tomlTable(source, 'tool.poetry.dependencies')).filter((d) => d.name !== 'python'), ...tomlKeys(tomlTable(source, 'tool.poetry.group.dev.dependencies'), true)],
  };
}

/** @param {string} source - action.yml of a GitHub Action: its inputs are what it asks for. @returns {Partial<Manifest>} What it says. */
function fromAction(source) {
  const inputs = /^inputs:[ \t]*\r?\n((?:[ \t]+[^\n]*\n|[ \t]*\r?\n)*)/m.exec(`${source}\n`)?.[1] || '';
  return { name: field(source, /^name:\s*["']?([^"'\n]+)/m)?.trim(), permissions: [...inputs.matchAll(/^ {2}([\w-]+):/gm)].map((m) => m[1]) };
}

const csproj = (s) => ({ name: field(s, /<(?:PackageId|AssemblyName)>([^<]+)</), version: field(s, /<Version>([^<]+)</), dependencies: matches(s, /<PackageReference\s+Include="([^"]+)"(?:\s+Version="([^"]+)")?/g) });
const gradle = (s) => ({ version: field(s, /^[ \t]*version\s*=\s*["']([^"'\n]+)/m), dependencies: [...matches(s, /^[ \t]*(?:implementation|api|compileOnly|runtimeOnly)[\s(]+["']([^"':\n]+:[^"':\n]+):?([^"'\n]*)/gm), ...matches(s, /^[ \t]*\w*[tT]estImplementation[\s(]+["']([^"':\n]+:[^"':\n]+):?([^"'\n]*)/gm, true)] });
const goMod = (s) => ({ name: field(s, /^module\s+(\S+)/m), dependencies: matches(s, /^[ \t]*(?:require\s+)?([\w-]+\.[\w./~-]+)\s+(v[\w.+-]+)(?![^\n]*\/\/ indirect)/gm) });
const gem = (s) => ({ name: field(s, /\.name\s*=\s*["']([^"'\n]+)/), version: field(s, /\.version\s*=\s*["']([^"'\n]+)/), dependencies: [...matches(s, /^[ \t]*(?:gem|\w+\.add(?:_runtime)?_dependency)[\s(]+["']([^"'\n]+)["'](?:\s*,\s*["']([^"'\n]+))?/gm), ...matches(s, /add_development_dependency[\s(]+["']([^"'\n]+)["'](?:\s*,\s*["']([^"'\n]+))?/g, true)] });
const rPackage = (s) => ({ name: field(s, /^Package:\s*(\S+)/m), version: field(s, /^Version:\s*(\S+)/m), license: field(s, /^License:\s*([^\n]+)/m), dependencies: matches(/^Imports:([^\n]*(?:\n[ \t]+[^\n]*)*)/m.exec(s)?.[1] || '', /([A-Za-z][\w.]*)\s*(?:\(([^)\n]{0,60})\))?/g) });

/** [file, reader]. */
const READERS = [
  [/(^|\/)(package|manifest|composer|fabric\.mod)\.json$/, fromJson], [/(^|\/)Cargo\.toml$/, fromCargo], [/(^|\/)pyproject\.toml$/, fromPyproject],
  [/(^|\/)requirements[^/]*\.txt$/, (s, path) => ({ dependencies: s.split('\n').map((l) => requirement(l, /dev|test/.test(path))) })], [/^action\.ya?ml$/, fromAction],
  [/(^|\/)go\.mod$/, goMod], [/\.(cs|fs|vb)proj$/, csproj], [/(^|\/)build\.gradle(\.kts)?$/, gradle], [/(^|\/)Gemfile$|\.gemspec$/, gem], [/^DESCRIPTION$/, rPackage],
];

/**
 * Whether a file is a manifest that can be read.
 * @param {string} path - Repository-relative path.
 * @returns {boolean} True when readManifest() knows it.
 */
export const isManifest = (path) => READERS.some(([re]) => re.test(path));

/**
 * Reads a manifest.
 * @param {string} path - Its path, which tells its format.
 * @param {string} source - Its content.
 * @returns {Manifest | null} What it says, or null when it cannot be read.
 */
export function readManifest(path, source) {
  const reader = READERS.find(([re]) => re.test(path))?.[1];
  try {
    const found = reader(source, path);
    return { name: null, version: null, license: null, commands: [], permissions: [], ...found, dependencies: (found.dependencies || []).filter(Boolean) };
  } catch {
    return null;
  }
}
