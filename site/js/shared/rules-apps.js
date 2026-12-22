/**
 * @file Detection rules of the applications: mobile, desktop, web, games, plugins, data and packages. The other types
 * are in rules-content.js; detect.js adds the weights up. Standard JavaScript only.
 */

import { MANIFEST_PATTERNS } from './frameworks.js';

const { JVM, PY, PKG, CARGO, GOMOD, CSPROJ, COMPOSER, WEBEXT } = MANIFEST_PATTERNS;

/** Framework kinds that make a project an application rather than a package or tool. */
const APP_KINDS = ['frontend', 'fullstack', 'backend', 'game', 'mobile', 'data', 'desktop', 'ai', 'bot'];

/**
 * Whether the project is a package without any application framework (so a package rule may apply).
 * @param {object} p - Probe.
 * @returns {boolean} True when no application framework was found.
 */
const plain = (p) => !APP_KINDS.some((kind) => p.kind(kind));

/** @type {[string, number, string, (probe: object) => boolean][]} [type, weight, reason, test]. */
export const APP_RULES = [
  ['flutter', 14, 'Flutter app', (p) => p.framework('Flutter')],
  ['react-native', 14, 'React Native or Expo app', (p) => p.framework('React Native') || p.framework('Expo')],
  ['kotlin-multiplatform', 12, 'Kotlin Multiplatform plugin', (p) => p.dep(JVM, /kotlin\(["']multiplatform|kotlin\.multiplatform|kotlinMultiplatform/)],
  ['android', 6, 'Gradle applies the Android plugin', (p) => p.dep(JVM, /com\.android\.(application|library)|android\.application|android\.library/)],
  ['android', 4, 'AndroidManifest.xml found', (p) => p.has(/(^|\/)AndroidManifest\.xml$/)],
  ['ios', 6, 'Xcode project found', (p) => p.has(/\.(xcodeproj|xcworkspace)\//)],
  ['ios', 3, 'Swift package', (p) => p.has(/(^|\/)Package\.swift$/)],
  ['ios', 2, 'Swift sources', (p) => p.count(/\.swift$/) >= 3],

  ['browser-extension', 12, 'browser extension manifest', (p) => p.dep(WEBEXT, /"manifest_version"\s*:/)],
  ['vscode-extension', 12, 'VS Code extension manifest', (p) => p.dep(PKG, /"engines"\s*:\s*\{[^}]*"vscode"\s*:/)],
  ['jetbrains-plugin', 12, 'IntelliJ plugin', (p) => p.has(/META-INF\/plugin\.xml$/) || p.dep(JVM, /org\.jetbrains\.intellij/)],
  ['obsidian-plugin', 12, 'Obsidian plugin manifest', (p) => p.dep(WEBEXT, /"minAppVersion"\s*:/)],
  ['figma-plugin', 12, 'Figma plugin', (p) => p.dep(PKG, /"@figma\/plugin-typings"/) || p.dep(WEBEXT, /"editorType"\s*:/)],
  ['editor-plugin', 7, 'Vim, Neovim, Emacs or Sublime Text plugin', (p) => p.has(/^(plugin\/[^/]+\.(vim|lua)|autoload\/[^/]+\.vim|lua\/[^/]+\/init\.lua|[^/]+\.el|[^/]+\.sublime-\w+)$/)],
  ['wordpress', 9, 'WordPress files', (p) => p.has(/(^|\/)(wp-content\/|functions\.php$)/) && p.has(/(^|\/)(style\.css|index\.php)$/)],
  ['github-action', 9, 'action.yml at the root', (p) => p.has(/^action\.ya?ml$/)],
  ['mcp-server', 11, 'Model Context Protocol SDK', (p) => p.dep(PKG, /"@modelcontextprotocol\/sdk"/) || p.dep(PY, /^\s*["']?(mcp|fastmcp)\b/im)],
  ['bot', 8, 'chat bot library', (p) => p.kind('bot')],

  ['desktop', 9, 'desktop framework', (p) => p.kind('desktop')],
  ['desktop', 7, 'Windows desktop project', (p) => p.dep(CSPROJ, /<UseWPF>|<UseWindowsForms>|Avalonia|WindowsAppSDK/i)],
  ['desktop', 5, 'window layout files', (p) => p.has(/\.(xaml|axaml|fxml|ui|qml)$/) && !p.has(/(^|\/)AndroidManifest\.xml$/)],

  ['game-mod', 10, 'mod manifest', (p) => p.has(/(^|\/)(fabric\.mod\.json|mods\.toml|neoforge\.mods\.toml|mcmod\.info|plugin\.yml|pack\.mcmeta|modinfo\.lua)$/)],
  ['game', 8, 'Unity project', (p) => p.has(/(^|\/)ProjectSettings\/ProjectVersion\.txt$/)],
  ['game', 8, 'Godot project', (p) => p.has(/(^|\/)project\.godot$/)],
  ['game', 8, 'Unreal project', (p) => p.has(/\.uproject$/)],
  ['game', 6, 'game library', (p) => p.kind('game')],
  ['game', 2, 'scene files', (p) => p.has(/\.(unity|tscn|umap)$/)],

  ['docs-site', 8, 'documentation generator', (p) => p.kind('docs') || p.has(/(^|\/)(mkdocs\.ya?ml|\.vitepress\/|docusaurus\.config\.[jt]s|_sidebar\.md)/)],
  ['static-site', 7, 'static site generator', (p) => p.has(/^(_config\.ya?ml|hugo\.(toml|ya?ml)|\.eleventy\.js|eleventy\.config\.[cm]?js|gatsby-config\.[jt]s|_quarto\.yml)$/)],
  ['static-site', 5, 'HTML pages without a build', (p) => p.has(/^(docs\/|public\/|src\/)?index\.html$/) && plain(p) && !p.has(PKG)],
  ['component-library', 8, 'Storybook with a published package', (p) => p.has(/(^|\/)\.storybook\//) && p.dep(PKG, /"(main|module|exports)"\s*:/)],
  ['web-fullstack', 7, 'full-stack web framework', (p) => p.kind('fullstack')],
  ['web-frontend', 5, 'front-end framework', (p) => p.kind('frontend')],
  ['web-frontend', 2, 'HTML and CSS files', (p) => p.has(/\.html?$/) && p.has(/\.(css|scss|sass|less)$/)],
  ['web-backend', 5, 'server framework', (p) => p.kind('backend') || p.dep(CSPROJ, /Microsoft\.NET\.Sdk\.Web/)],
  ['web-backend', 3, 'Django manage.py', (p) => p.has(/(^|\/)manage\.py$/)],

  ['ai-app', 6, 'language model SDK', (p) => p.kind('ai')],
  ['machine-learning', 7, 'deep learning library', (p) => ['PyTorch', 'TensorFlow', 'Keras', 'JAX', 'Transformers'].some(p.framework)],
  ['machine-learning', 2, 'training scripts or model files', (p) => p.has(/(^|\/)(train|finetune|fine_tune)[^/]*\.py$|\.(pt|pth|onnx|h5|safetensors)$/)],
  ['data-pipeline', 9, 'data pipeline tool', (p) => p.kind('pipeline') || p.has(/(^|\/)(dbt_project\.yml|dvc\.yaml|Snakefile|nextflow\.config)$/)],
  ['data-science', 3, 'Jupyter notebooks', (p) => p.has(/\.ipynb$/)],
  ['data-science', 3, 'five notebooks or more', (p) => p.count(/\.ipynb$/) >= 5],
  ['data-science', 3, 'data / machine learning libraries', (p) => p.kind('data')],
  ['data-science', 4, 'R notebooks', (p) => p.has(/\.(rmd|qmd)$/i)],

  ['cli', 6, 'package with a command-line entry point', (p) => plain(p) && (p.dep(PY, /\[project\.scripts\]|\[tool\.poetry\.scripts\]|console_scripts/) || p.dep(PKG, /"bin"\s*:/) || p.dep(CARGO, /\[\[bin\]\]/))],
  ['cli', 5, 'program entry point', (p) => plain(p) && ((p.has(CARGO) && p.has(/^src\/main\.rs$/)) || (p.has(GOMOD) && p.has(/^(main\.go|cmd\/)/)) || p.dep(CSPROJ, /<OutputType>Exe/i))],
  ['npm-package', 4, 'publishable package.json', (p) => plain(p) && p.dep(PKG, /"(main|module|exports|files)"\s*:/) && !p.dep(PKG, /"private"\s*:\s*true/)],
  ['python-package', 4, 'Python package manifest', (p) => plain(p) && p.dep(PY, /^\[project\]|^\[tool\.poetry\]|setup\(/m)],
  ['rust-crate', 4, 'Cargo package', (p) => plain(p) && p.dep(CARGO, /^\[package\]/m)],
  ['go-module', 4, 'Go module', (p) => plain(p) && p.has(GOMOD)],
  ['java-library', 4, 'library published to Maven', (p) => plain(p) && p.dep(JVM, /java-library|maven-publish|maven-source-plugin/)],
  ['dotnet-library', 4, '.NET project', (p) => p.has(CSPROJ)],
  ['ruby-gem', 5, 'gemspec', (p) => p.has(/\.gemspec$/)],
  ['php-package', 5, 'Composer library', (p) => p.dep(COMPOSER, /"type"\s*:\s*"library"/)],
  ['r-package', 8, 'R package files', (p) => p.has(/^DESCRIPTION$/) && p.has(/^NAMESPACE$/)],
  ['cpp-library', 5, 'C or C++ build files with public headers', (p) => p.has(/(^|\/)(CMakeLists\.txt|Makefile|meson\.build|conanfile\.(py|txt))$/) && p.has(/(^|\/)include\/.+\.(h|hpp|hh)$/)],
];
