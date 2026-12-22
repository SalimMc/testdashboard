/**
 * @file Catalog of the frameworks and libraries recognized in manifest files (package.json, build.gradle,
 * requirements.txt…), and the list of manifest files worth reading.
 *
 * A framework entry belongs to one `kind`, which detect.js turns into project-type scores:
 * frontend, fullstack, backend, game, data, pipeline, ai, bot, desktop, docs, mobile.
 * Shared between the browser and Node: standard JavaScript only.
 */

const PKG = /(^|\/)package\.json$/;
const JVM = /(^|\/)(build\.gradle(\.kts)?|pom\.xml|libs\.versions\.toml)$/;
const PY = /(^|\/)(requirements[^/]*\.txt|pyproject\.toml|Pipfile|setup\.py|environment\.ya?ml)$/;
const GEM = /(^|\/)Gemfile$/;
const COMPOSER = /(^|\/)composer\.json$/;
const GOMOD = /(^|\/)go\.mod$/;
const CARGO = /(^|\/)Cargo\.toml$/;
const PUBSPEC = /(^|\/)pubspec\.yaml$/;
const CSPROJ = /\.(cs|fs|vb)proj$/;
const WEBEXT = /(^|\/)manifest\.json$/; // browser extensions, Obsidian and Figma plugins

/** Manifest file patterns, used both to pick the files to download and to match framework rules. */
export const MANIFEST_PATTERNS = { PKG, JVM, PY, GEM, COMPOSER, GOMOD, CARGO, PUBSPEC, CSPROJ, WEBEXT };

/**
 * @typedef {object} Framework
 * @property {string} name - Display name.
 * @property {'frontend'|'fullstack'|'backend'|'game'|'data'|'pipeline'|'ai'|'bot'|'desktop'|'docs'|'mobile'} kind - What it says about the project.
 * @property {RegExp} file - Manifest files it is declared in.
 * @property {RegExp} re - Pattern found in the manifest content when the framework is used.
 */

/** @type {Framework[]} */
export const FRAMEWORKS = [
  { name: 'React', kind: 'frontend', file: PKG, re: /"react"\s*:/ },
  { name: 'Vue', kind: 'frontend', file: PKG, re: /"vue"\s*:/ },
  { name: 'Svelte', kind: 'frontend', file: PKG, re: /"svelte"\s*:/ },
  { name: 'Angular', kind: 'frontend', file: PKG, re: /"@angular\/core"\s*:/ },
  { name: 'Solid', kind: 'frontend', file: PKG, re: /"solid-js"\s*:/ },
  { name: 'Preact', kind: 'frontend', file: PKG, re: /"preact"\s*:/ },
  { name: 'Astro', kind: 'frontend', file: PKG, re: /"astro"\s*:/ },
  { name: 'Gatsby', kind: 'frontend', file: PKG, re: /"gatsby"\s*:/ },
  { name: 'Three.js', kind: 'frontend', file: PKG, re: /"three"\s*:/ },
  { name: 'Next.js', kind: 'fullstack', file: PKG, re: /"next"\s*:/ },
  { name: 'Nuxt', kind: 'fullstack', file: PKG, re: /"nuxt"\s*:/ },
  { name: 'SvelteKit', kind: 'fullstack', file: PKG, re: /"@sveltejs\/kit"\s*:/ },
  { name: 'Remix', kind: 'fullstack', file: PKG, re: /"@remix-run\/(node|react)"\s*:/ },
  { name: 'Express', kind: 'backend', file: PKG, re: /"express"\s*:/ },
  { name: 'Fastify', kind: 'backend', file: PKG, re: /"fastify"\s*:/ },
  { name: 'Koa', kind: 'backend', file: PKG, re: /"koa"\s*:/ },
  { name: 'Hono', kind: 'backend', file: PKG, re: /"hono"\s*:/ },
  { name: 'NestJS', kind: 'backend', file: PKG, re: /"@nestjs\/core"\s*:/ },
  { name: 'Django', kind: 'backend', file: PY, re: /^\s*["']?django\b/im },
  { name: 'Flask', kind: 'backend', file: PY, re: /^\s*["']?flask\b/im },
  { name: 'FastAPI', kind: 'backend', file: PY, re: /^\s*["']?fastapi\b/im },
  { name: 'Spring Boot', kind: 'backend', file: JVM, re: /spring-boot/ },
  { name: 'Quarkus', kind: 'backend', file: JVM, re: /io\.quarkus/ },
  { name: 'Ktor', kind: 'backend', file: JVM, re: /io\.ktor:ktor-server|ktor-server-/ },
  { name: 'Rails', kind: 'backend', file: GEM, re: /gem\s+["']rails["']/ },
  { name: 'Sinatra', kind: 'backend', file: GEM, re: /gem\s+["']sinatra["']/ },
  { name: 'Laravel', kind: 'backend', file: COMPOSER, re: /"laravel\/framework"/ },
  { name: 'Symfony', kind: 'backend', file: COMPOSER, re: /"symfony\/framework-bundle"/ },
  { name: 'Gin', kind: 'backend', file: GOMOD, re: /gin-gonic\/gin/ },
  { name: 'Echo', kind: 'backend', file: GOMOD, re: /labstack\/echo/ },
  { name: 'Fiber', kind: 'backend', file: GOMOD, re: /gofiber\/fiber/ },
  { name: 'Actix', kind: 'backend', file: CARGO, re: /actix-web/ },
  { name: 'Axum', kind: 'backend', file: CARGO, re: /^\s*axum\s*=/m },
  { name: 'libGDX', kind: 'game', file: JVM, re: /com\.badlogicgames\.gdx|gdxVersion/ },
  { name: 'LWJGL', kind: 'game', file: JVM, re: /org\.lwjgl/ },
  { name: 'Pygame', kind: 'game', file: PY, re: /^\s*["']?pygame\b/im },
  { name: 'Phaser', kind: 'game', file: PKG, re: /"phaser"\s*:/ },
  { name: 'Bevy', kind: 'game', file: CARGO, re: /^\s*bevy\s*=/m },
  { name: 'pandas', kind: 'data', file: PY, re: /^\s*["']?pandas\b/im },
  { name: 'NumPy', kind: 'data', file: PY, re: /^\s*["']?numpy\b/im },
  { name: 'scikit-learn', kind: 'data', file: PY, re: /^\s*["']?scikit-learn\b/im },
  { name: 'PyTorch', kind: 'data', file: PY, re: /^\s*["']?torch\b/im },
  { name: 'TensorFlow', kind: 'data', file: PY, re: /^\s*["']?tensorflow\b/im },
  { name: 'Keras', kind: 'data', file: PY, re: /^\s*["']?keras\b/im },
  { name: 'JAX', kind: 'data', file: PY, re: /^\s*["']?jax\b/im },
  { name: 'Transformers', kind: 'data', file: PY, re: /^\s*["']?transformers\b/im },
  { name: 'Streamlit', kind: 'data', file: PY, re: /^\s*["']?streamlit\b/im },
  { name: 'Airflow', kind: 'pipeline', file: PY, re: /^\s*["']?apache-airflow\b/im },
  { name: 'Spark', kind: 'pipeline', file: PY, re: /^\s*["']?pyspark\b/im },
  { name: 'Anthropic SDK', kind: 'ai', file: PKG, re: /"@anthropic-ai\/sdk"\s*:/ },
  { name: 'OpenAI SDK', kind: 'ai', file: PKG, re: /"openai"\s*:/ },
  { name: 'LangChain', kind: 'ai', file: PKG, re: /"langchain"\s*:/ },
  { name: 'Anthropic SDK (Python)', kind: 'ai', file: PY, re: /^\s*["']?anthropic\b/im },
  { name: 'OpenAI SDK (Python)', kind: 'ai', file: PY, re: /^\s*["']?openai\b/im },
  { name: 'LangChain (Python)', kind: 'ai', file: PY, re: /^\s*["']?langchain\b/im },
  { name: 'discord.js', kind: 'bot', file: PKG, re: /"discord\.js"\s*:/ },
  { name: 'Telegraf / grammY', kind: 'bot', file: PKG, re: /"(telegraf|grammy)"\s*:/ },
  { name: 'Slack Bolt', kind: 'bot', file: PKG, re: /"@slack\/bolt"\s*:/ },
  { name: 'discord.py', kind: 'bot', file: PY, re: /^\s*["']?(discord\.py|py-cord|nextcord)\b/im },
  { name: 'python-telegram-bot', kind: 'bot', file: PY, re: /^\s*["']?(python-telegram-bot|aiogram)\b/im },
  { name: 'Electron', kind: 'desktop', file: PKG, re: /"electron"\s*:/ },
  { name: 'Tauri', kind: 'desktop', file: CARGO, re: /^\s*tauri\s*=/m },
  { name: 'Qt', kind: 'desktop', file: PY, re: /^\s*["']?(pyqt\d|pyside\d)\b/im },
  { name: 'Compose Desktop', kind: 'desktop', file: JVM, re: /compose\.desktop/ },
  { name: 'JavaFX', kind: 'desktop', file: JVM, re: /org\.openjfx/ },
  { name: 'Docusaurus', kind: 'docs', file: PKG, re: /"@docusaurus\/core"\s*:/ },
  { name: 'VitePress', kind: 'docs', file: PKG, re: /"vitepress"\s*:/ },
  { name: 'React Native', kind: 'mobile', file: PKG, re: /"react-native"\s*:/ },
  { name: 'Expo', kind: 'mobile', file: PKG, re: /"expo"\s*:/ },
  { name: 'Jetpack Compose', kind: 'mobile', file: JVM, re: /androidx\.compose|compose\s*=\s*true/ },
  { name: 'Flutter', kind: 'mobile', file: PUBSPEC, re: /^\s*flutter\s*:/m },
];

const MANIFEST_ANY = new RegExp(Object.values(MANIFEST_PATTERNS).map((re) => re.source).join('|'));

/**
 * Picks the manifest files worth downloading or reading, shallowest first.
 * Only files at most 3 folders deep are kept, so a monorepo's main manifests win over examples.
 * @param {string[]} paths - Every path of the repository.
 * @param {(path: string) => boolean} isIgnored - Filter for dependency and build folders.
 * @param {number} [limit=15] - Maximum number of files returned.
 * @returns {string[]} Paths of the manifest files to read.
 */
export function manifestPaths(paths, isIgnored, limit = 15) {
  return paths
    .filter((p) => MANIFEST_ANY.test(p) && p.split('/').length <= 4 && !isIgnored(p))
    .sort((a, b) => a.split('/').length - b.split('/').length || a.localeCompare(b))
    .slice(0, limit);
}

/**
 * Lists the frameworks declared in the given manifests.
 * @param {Record<string, string>} manifests - Manifest path -> file content.
 * @returns {Framework[]} The recognized frameworks, in catalog order, without duplicates.
 */
export function findFrameworks(manifests) {
  const entries = Object.entries(manifests);
  return FRAMEWORKS.filter((f) => entries.some(([path, text]) => f.file.test(path) && f.re.test(text)));
}
