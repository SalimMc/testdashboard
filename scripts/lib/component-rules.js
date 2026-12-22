/**
 * @file What a project is made of, when its type has its own vocabulary: contracts, circuits, theorems, shaders, language
 * models, bot commands… One rule per kind of component, applied to the files whose name matches. Pure functions.
 */

/**
 * @typedef {object} Rule
 * @property {string} kind - Kind of component; its name and the unit of `holds` are in site/js/sections/components.js.
 * @property {RegExp} file - Files it applies to.
 * @property {RegExp} [find] - Global pattern whose first group is the name of a component; without it, each file is one.
 * @property {RegExp} [holds] - Global pattern counted in each component.
 * @property {RegExp} [end] - Where a component stops, when it is not at the next one of the same kind.
 * @property {RegExp} [todo] - Pattern of an unfinished component.
 * @property {string[]} [only] - Types of project it is limited to, for names that mean something else elsewhere.
 * @property {boolean} [merge] - Whether the same name in several files is one component, counted in `uses`.
 */

const SCRIPT = /\.(py|[cm]?[jt]sx?)$/;
const SOLIDITY_UNIT = /^[ \t]*(?:abstract\s+)?(?:contract|interface|library)\s/m;
const COMMANDS = ['bot', 'cli'];

/** @type {Rule[]} */
export const RULES = [
  { kind: 'contract', file: /\.sol$/, find: /^[ \t]*(?:abstract\s+)?contract\s+(\w+)/gm, holds: /\bfunction\s+\w+/g, end: SOLIDITY_UNIT },
  { kind: 'interface', file: /\.sol$/, find: /^[ \t]*(?:interface|library)\s+(\w+)/gm, holds: /\bfunction\s+\w+/g, end: SOLIDITY_UNIT },
  { kind: 'contract', file: /\.vy$/, holds: /^def\s+\w+/gm }, { kind: 'contract', file: /\.cairo$/, find: /^[ \t]*(?:pub\s+)?mod\s+(\w+)/gm, holds: /\bfn\s+\w+/g },
  { kind: 'circuit', file: /\.s?v$/, find: /^[ \t]*module\s+(\w+)/gm }, { kind: 'circuit', file: /\.vhdl?$/i, find: /^[ \t]*entity\s+(\w+)\s+is\b/gim },
  { kind: 'board', file: /\.(kicad_pcb|brd)$/ }, { kind: 'schematic', file: /\.kicad_sch$/, holds: /\(lib_id\s/g },
  { kind: 'rospackage', file: /(^|\/)package\.xml$/, find: /<name>\s*([^<\s]+)/g, only: ['robotics'] }, { kind: 'launch', file: /\.launch(\.py|\.xml)?$/ }, { kind: 'robot', file: /\.(urdf|xacro)$/ },
  { kind: 'sketch', file: /\.ino$/, holds: /^\w[\w\s*]{0,60}\s+\w+\s*\([^)\n]{0,200}\)\s*\{/gm }, { kind: 'target', file: /(^|\/)platformio\.ini$/, find: /^\[env:([^\]\n]+)\]/gm },
  { kind: 'shader', file: /\.(glsl|frag|vert|hlsl|wgsl|metal|shader|comp|gdshader)$/ },
  { kind: 'grammar', file: /\.(g4|lalrpop|pest|yy?)$/, holds: /^[ \t]*\w+\s*(?:=|:(?!:))/gm },
  { kind: 'theorem', file: /\.lean$/, find: /^[ \t]*(?:@\[[^\]\n]{0,200}\]\s*)?(?:private\s+|protected\s+)?(?:theorem|lemma)\s+([^\s:({[]+)/gm, todo: /\bsorry\b/ },
  { kind: 'theorem', file: /\.v$/, find: /^[ \t]*(?:Theorem|Lemma|Corollary|Proposition)\s+([\w']+)/gm, todo: /\bAdmitted\b|\badmit\b/ },
  { kind: 'theorem', file: /\.thy$/, find: /^[ \t]*(?:theorem|lemma|corollary)\s+([\w']+)/gm, todo: /\bsorry\b/ },
  { kind: 'proof', file: /\.l?agda$|\.idr$/ },
  { kind: 'function', file: /\.(m|jl)$/, find: /^[ \t]*function\s+(?:[^=(\n]{0,200}=\s*)?([\w.!]+)/gm, only: ['scientific'] },
  { kind: 'function', file: /\.f(90|95|03)?$/i, find: /^[ \t]*(?:program|subroutine)\s+(\w+)/gim, only: ['scientific'] },
  { kind: 'message', file: /\.proto$/, find: /^[ \t]*message\s+(\w+)/gm }, { kind: 'service', file: /\.proto$/, find: /^[ \t]*service\s+(\w+)/gm, holds: /\brpc\s+\w+/g },
  { kind: 'path', file: /(^|\/)(openapi|swagger)[^/]*\.ya?ml$/, find: /^ {2}["']?(\/[^\s"':]*)["']?:/gm, holds: /^ {4}(?:get|post|put|patch|delete):/gm },
  { kind: 'path', file: /(^|\/)(openapi|swagger)[^/]*\.json$/, find: /"(\/[^"\s]*)"\s*:\s*\{/g, holds: /"(?:get|post|put|patch|delete)"\s*:\s*\{/g },
  { kind: 'package', file: /.\/(package\.json|Cargo\.toml)$/, find: /^[ \t]*"?name"?\s*[:=]\s*"([^"\n]+)"/m, only: ['monorepo'] },
  { kind: 'suite', file: /\.(spec|test|cy|e2e)\.[cm]?[jt]sx?$|(^|\/)test_[^/]+\.py$|\.robot$/, holds: /^[ \t]*(?:it|test)(?:\.\w+)?\s*\(|^[ \t]*(?:async\s+)?def\s+test_\w+/gm, only: ['test-automation'] },
  { kind: 'network', file: /\.py$/, find: /^class\s+(\w+)\s*\([^)\n]{0,200}(?:Module|keras\.Model|PreTrainedModel)\b/gm, only: ['machine-learning', 'ai-app', 'data-science'] },
  { kind: 'training', file: /(^|\/)(train|finetune|fine_tune)[^/]*\.py$/ },
  { kind: 'pipeline', file: /\.py$/, find: /\bDAG\s*\(\s*(?:dag_id\s*=\s*)?["']([^"'\n]+)/g }, { kind: 'transformation', file: /(^|\/)models\/.+\.sql$/, holds: /\bref\s*\(/g, only: ['data-pipeline'] },
  { kind: 'llm', file: /\.(py|[cm]?[jt]sx?|ya?ml|toml|json)$/, find: /["'`](?:[\w-]{1,40}\/)?((?:claude|gpt|gemini|mistral|llama|deepseek|qwen)-[\w.:-]{1,60}|o[1-9](?:-[\w-]{1,30})?)["'`]/g, only: ['ai-app', 'mcp-server', 'bot'], merge: true },
  { kind: 'prompt', file: /(^|\/)prompts?\/[^/]+\.(md|txt|ya?ml|j2|jinja2?|py|[jt]s)$/ },
  { kind: 'tool', file: SCRIPT, find: /\.(?:tool|registerTool)\(\s*["'`]([\w.-]+)/g, only: ['mcp-server'] }, { kind: 'tool', file: /\.py$/, find: /@\w+\.tool\b[^\n]{0,300}\n\s{0,20}(?:async\s+)?def\s+(\w+)/g, only: ['mcp-server'] },
  { kind: 'command', file: SCRIPT, find: /\.(?:setName|command)\(\s*["'`]([\w:-]+)/g, only: COMMANDS }, { kind: 'command', file: /\.py$/, find: /@\w+(?:\.tree)?\.command\b[^\n]{0,300}\n(?:\s{0,20}@[^\n]{0,300}\n){0,8}\s{0,20}(?:async\s+)?def\s+(\w+)/g, only: COMMANDS },
  { kind: 'story', file: /\.stories\.([jt]sx?|mdx|svelte|vue)$/, holds: /^export const \w+/gm },
  { kind: 'page', file: /\.html?$/, only: ['static-site', 'web-frontend'] },
  { kind: 'config', file: /(^|\/)(\.?(zshrc|zshenv|bashrc|bash_profile|profile|vimrc|gitconfig|inputrc)|init\.(lua|vim|el)|(flake|home|configuration)\.nix|[\w.-]+\.(conf|toml))$/, only: ['dotfiles'] },
  { kind: 'script', file: /\.(sh|bash|zsh|ps1|bat|py|rb|pl|lua)$/i, only: ['scripts', 'dotfiles'] },
];

/**
 * Components written in a file.
 * @param {Rule} rule - Rule of its kind.
 * @param {string} path - File.
 * @param {string} text - Its content.
 * @returns {{kind: string, name: string, file: string, holds?: number, todo?: boolean}[]} Components, in order.
 */
export function componentsIn(rule, path, text) {
  const { kind, find, holds, end, todo } = rule;
  const own = (part) => part.slice(0, Math.max(0, end ? part.search(end) : -1) || undefined);
  const describe = (name, part) => ({ kind, name, file: path, holds: holds && (part.match(holds) || []).length, todo: todo?.test(part) || undefined });
  if (!find) return [describe(path.slice(path.lastIndexOf('/') + 1), text)];
  const found = find.global ? [...text.matchAll(find)] : [find.exec(text)].filter(Boolean);
  return found.map((m, i) => describe(m[1], own(text.slice(m.index + m[0].length, found[i + 1]?.index))));
}
