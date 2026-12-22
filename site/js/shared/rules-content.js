/**
 * @file Detection rules of everything that is not an application: documents, science, systems, infrastructure and
 * learning projects, from the files, their languages and the repository name (rules-apps.js has the others).
 * Standard JavaScript only.
 */

import { MANIFEST_PATTERNS } from './frameworks.js';

const { PKG, PY } = MANIFEST_PATTERNS;
const COURSE = /(course|cours|lecture|lesson|week|chapter|exercise|homework|cheat-?sheet|exam(?!ple))[^/]*(\/[^/]+)?\.(tex|md|typ)$/i;
const AUDIO = /\.(mp3|m4a|wav|flac|ogg|mid|midi|mscz|ly)$/i;
const IMAGE = /\.(png|jpe?g|svg|webp|gif|psd|ai|sketch|fig|xd)$/i;
const SHADER = /\.(glsl|frag|vert|hlsl|wgsl|metal|shader|comp)$/;

/**
 * Whether the repository holds hardly any source code.
 * @param {object} p - Probe.
 * @returns {boolean} True with at most 2 source files.
 */
const noCode = (p) => p.sources <= 2;

/** @type {[string, number, string, (probe: object) => boolean][]} [type, weight, reason, test]. */
export const CONTENT_RULES = [
  ['operating-system', 9, 'kernel or boot files', (p) => p.has(/(^|\/)(Kconfig|linker\.ld|grub\.cfg|boot(loader)?\.(asm|s))$/i) && p.has(/\.(c|rs|asm|s)$/i)],
  ['compiler', 6, 'grammar or compiler stages', (p) => p.has(/\.(g4|lalrpop|yy?|lex|pest)$/) || (p.has(/(^|\/)(lexer|tokenizer)[^/]*\.\w+$/i) && p.has(/(^|\/)(parser|codegen|compiler)[^/]*\.\w+$/i))],
  ['robotics', 9, 'ROS package', (p) => p.has(/\.(urdf|xacro|launch\.py)$/) || (p.has(/(^|\/)package\.xml$/) && p.has(/\.launch$|(^|\/)launch\//))],
  ['embedded', 9, 'microcontroller project', (p) => p.has(/(^|\/)(platformio\.ini|sdkconfig(\.defaults)?|west\.yml)$|\.(ino|ioc)$/)],
  ['hardware', 9, 'circuit or HDL files', (p) => p.has(/\.(kicad_pcb|kicad_sch|brd|vhdl?|sv|xdc|qsf)$/i) || p.count(/\.v$/) >= 2],
  ['graphics', 5, 'mostly shaders', (p) => p.count(SHADER) >= 3 && p.share(SHADER) > 0.15],
  ['smart-contracts', 10, 'Solidity or Hardhat / Foundry project', (p) => p.has(/\.(sol|vy|cairo)$|(^|\/)(hardhat\.config\.[jt]s|foundry\.toml|truffle-config\.js)$/)],

  ['kubernetes', 9, 'Helm chart or Kustomize files', (p) => p.has(/(^|\/)(Chart\.yaml|kustomization\.ya?ml|helmfile\.ya?ml)$/)],
  ['infrastructure', 9, 'Terraform, Pulumi, Ansible or CloudFormation', (p) => p.has(/\.(tf|bicep)$|(^|\/)(Pulumi\.yaml|ansible\.cfg|playbook\.ya?ml|serverless\.ya?ml|cdk\.json)$/)],
  ['docker-image', 4, 'Dockerfile without an application', (p) => p.has(/(^|\/)Dockerfile$/) && noCode(p)],
  ['dotfiles', 9, 'shell and editor configuration', (p) => p.named(/^\.?dotfiles?$|^nix(os)?-config$/) || p.count(/(^|\/)\.?(zshrc|bashrc|vimrc|tmux\.conf|gitconfig|init\.lua|flake\.nix|home\.nix)$/) >= 2],
  ['test-automation', 6, 'only end-to-end tests', (p) => p.has(/(^|\/)(playwright|cypress|wdio)\.(config|conf)\.[jt]s$/) && !p.kind('frontend') && !p.kind('fullstack')],
  ['api-spec', 6, 'OpenAPI, AsyncAPI or Protocol Buffers', (p) => p.has(/(^|\/)(openapi|swagger|asyncapi)\.(ya?ml|json)$/) || p.count(/\.proto$/) >= 2],
  ['database', 5, 'mostly SQL', (p) => p.language('SQL') > 0.5],
  ['monorepo', 6, 'workspace of several packages', (p) => p.has(/^(pnpm-workspace\.yaml|lerna\.json|nx\.json|turbo\.json|rush\.json|WORKSPACE(\.bazel)?|MODULE\.bazel)$/) && p.count(PKG) >= 3],

  ['formal-proofs', 9, 'proof assistant files', (p) => p.has(/\.(lean|agda|thy|idr)$|(^|\/)_CoqProject$/)],
  ['scientific', 6, 'MATLAB, Julia, Fortran or Mathematica', (p) => p.share(/\.(mlx|slx|jl|f90|f95|f03|nb|wl)$/i) > 0.15 || (p.count(/\.m$/) >= 3 && !p.has(/\.h$|\.xcodeproj\//))],
  ['algorithms', 8, 'coding challenge solutions', (p) => p.named(/leetcode|advent-?of-?code|\baoc\b|codeforces|hackerrank|project-?euler|kattis|codewars/) || p.count(/(^|\/)(day[-_ ]?\d+|\d{1,4}[-_.][\w-]+)\.(py|js|ts|java|kt|c|cpp|rs|go|rb|swift|cs)$/i) >= 10],
  ['coursework', 5, 'labs or assignments', (p) => p.sources > 0 && p.count(/(^|\/)(homework|assignment|exercise|lab|tp|td|hw|pset|serie)[-_ ]?\d+/i) >= 3],

  ['course-notes', 11, 'lectures written in LaTeX, Typst or Markdown', (p) => p.count(COURSE) >= 3 && p.writing > 0.6],
  ['resume', 8, 'resume file', (p) => p.has(/(^|\/)(resume|cv|curriculum)[^/]*\.(tex|typ|md|json|html)$/i) && (p.sources <= 10 || p.language('TeX') > 0.5)],
  ['slides', 7, 'slide deck', (p) => p.has(/(^|\/)(slides?|presentation|talk)[^/]*\.(md|tex|html|typ|key|pptx)$/i) && p.sources <= 10],
  ['book', 8, 'book sources', (p) => p.has(/(^|\/)(book\.toml|SUMMARY\.md|_bookdown\.yml)$/) || p.count(/(^|\/)chapters?\/[^/]+\.(tex|md|adoc|typ)$/i) >= 4],
  ['latex', 7, 'mostly LaTeX or Typst', (p) => p.language('TeX') > 0.5 || p.has(/\.typ$/)],
  ['notes', 9, 'Obsidian vault', (p) => p.has(/^\.obsidian\//)],
  ['notes', 5, 'mostly Markdown pages', (p) => p.count(/\.(md|org|adoc)$/i) >= 8 && noCode(p)],
  ['awesome-list', 10, 'curated list', (p) => p.named(/^awesome\b(?!-(cv|resume))/)],
  ['profile-readme', 12, 'repository named after its owner', (p) => p.profile && p.has(/^README\.md$/i) && !p.has(PKG) && !p.has(PY) && p.sources <= 10],
  ['music', 6, 'mostly audio files or scores', (p) => p.share(AUDIO) > 0.3],
  ['cad', 8, '3D model files', (p) => p.has(/\.(scad|step|stp|f3d|fcstd|sldprt|blend)$/i) || p.count(/\.(stl|3mf)$/i) >= 2],
  ['fonts', 8, 'font sources', (p) => p.has(/\.(glyphs|ufo|sfd)(\/|$)/) || p.share(/\.(ttf|otf|woff2?)$/i) > 0.4],
  ['design', 4, 'mostly images', (p) => p.share(IMAGE) > 0.7 && noCode(p)],
  ['dataset', 6, 'mostly data files', (p) => p.share(/\.(csv|tsv|parquet|jsonl|geojson|xlsx?)$/i) > 0.5 || p.has(/^datapackage\.json$/)],

  ['template', 7, 'template repository', (p) => p.named(/(^|[-_])(template|boilerplate|starter|skeleton)([-_]|$)/) || p.has(/(^|\/)(cookiecutter\.json|copier\.ya?ml)$/)],
  ['static-site', 6, 'GitHub Pages repository', (p) => p.named(/\.github\.io$/)],
  ['scripts', 3, 'shell, PowerShell or Python scripts', (p) => p.sources > 0 && !p.has(PKG) && !p.has(PY) && p.share(/\.(sh|bash|ps1|bat|py|rb|pl|lua)$/i) > 0.5],
  ['library', 1, 'no specific framework found', () => true],
];
