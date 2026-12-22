# Project types and detection

The project type decides which project-specific sections are recommended. It is detected by
[`site/js/shared/detect.js`](../site/js/shared/detect.js) from two inputs:

- **every path** of the repository (from the clone in the build, from the Git Trees API on the setup page);
- **the content of a few manifest files** (`package.json`, `build.gradle(.kts)`, `pom.xml`,
  `requirements*.txt`, `pyproject.toml`, `Gemfile`, `composer.json`, `go.mod`, `Cargo.toml`, `pubspec.yaml`…),
  at most 15, at most 3 folders deep, shallowest first (`manifestPaths()` in `frameworks.js`).

Dependency and build folders (`node_modules/`, `vendor/`, `dist/`, `build/`, `Pods/`…) and lock files are
ignored everywhere (`isIgnoredPath()` in `languages.js`).

## How the vote works

Each rule adds a weight to one type when it matches: applications, plugins and packages in
[`rules-apps.js`](../site/js/shared/rules-apps.js), documents, science, systems and infrastructure in
[`rules-content.js`](../site/js/shared/rules-content.js). The type with the highest total wins; ties go to the type listed
first in [`project-types.js`](../site/js/shared/project-types.js). Package and command-line rules only apply when no
application framework was found, so a Flask app with a `[project.scripts]` entry stays a back end. Some rules also read the
name of the repository (`awesome-…`, `….github.io`, `dotfiles`).

When nothing matches, the type is `library` (1 point always) and the project is named after its main language, for example
"Rust project".

| Family | Type (`projectType`) | Signals (weight) |
|---|---|---|
| mobile | `flutter` | Flutter app (14) |
|  | `react-native` | React Native or Expo app (14) |
|  | `kotlin-multiplatform` | Kotlin Multiplatform plugin (12) |
|  | `android` | Gradle applies the Android plugin (6), AndroidManifest.xml found (4) |
|  | `ios` | Xcode project found (6), Swift package (3), Swift sources (2) |
| plugin | `browser-extension` | browser extension manifest (12) |
|  | `vscode-extension` | VS Code extension manifest (12) |
|  | `jetbrains-plugin` | IntelliJ plugin (12) |
|  | `obsidian-plugin` | Obsidian plugin manifest (12) |
|  | `figma-plugin` | Figma plugin (12) |
|  | `editor-plugin` | Vim, Neovim, Emacs or Sublime Text plugin (7) |
|  | `wordpress` | WordPress files (9) |
|  | `github-action` | action.yml at the root (9) |
|  | `mcp-server` | Model Context Protocol SDK (11) |
|  | `bot` | chat bot library (8) |
| desktop | `desktop` | desktop framework (9), Windows desktop project (7), window layout files (5) |
| game | `game-mod` | mod manifest (10) |
|  | `game` | Unity project (8), Godot project (8), Unreal project (8), game library (6), scene files (2) |
| web | `docs-site` | documentation generator (8) |
|  | `static-site` | static site generator (7), HTML pages without a build (5), GitHub Pages repository (6) |
|  | `component-library` | Storybook with a published package (8) |
|  | `web-fullstack` | full-stack web framework (7); also front end ≥ 5 **and** server ≥ 5 |
|  | `web-frontend` | front-end framework (5), HTML and CSS files (2) |
|  | `web-backend` | server framework (5), Django manage.py (3) |
| data | `ai-app` | language model SDK (6) |
|  | `machine-learning` | deep learning library (7), training scripts or model files (2) |
|  | `data-pipeline` | data pipeline tool (9) |
|  | `data-science` | Jupyter notebooks (3), five notebooks or more (3), data / machine learning libraries (3), R notebooks (4) |
|  | `dataset` | mostly data files, or a `datapackage.json` (6) |
| system | `operating-system` | kernel or boot files (9) |
|  | `compiler` | grammar or compiler stages (6) |
|  | `robotics` | ROS package (9) |
|  | `embedded` | microcontroller project (9) |
|  | `hardware` | circuit or HDL files (9) |
|  | `graphics` | mostly shaders (5) |
|  | `smart-contracts` | Solidity or Hardhat / Foundry project (10) |
| infra | `kubernetes` | Helm chart or Kustomize files (9) |
|  | `infrastructure` | Terraform, Pulumi, Ansible or CloudFormation (9) |
|  | `docker-image` | Dockerfile without an application (4) |
|  | `dotfiles` | shell and editor configuration (9) |
|  | `test-automation` | only end-to-end tests (6) |
|  | `api-spec` | OpenAPI, AsyncAPI or Protocol Buffers (6) |
|  | `database` | mostly SQL (5) |
|  | `monorepo` | workspace of several packages (6) |
| science | `formal-proofs` | proof assistant files (9) |
|  | `scientific` | MATLAB, Julia, Fortran or Mathematica (6) |
|  | `algorithms` | coding challenge solutions (8) |
|  | `coursework` | labs or assignments (5) |
| document | `course-notes` | lectures written in LaTeX, Typst or Markdown (11) |
|  | `resume` | resume file (8) |
|  | `slides` | slide deck (7) |
|  | `book` | book sources (8) |
|  | `latex` | mostly LaTeX or Typst (7) |
|  | `notes` | Obsidian vault (9), mostly Markdown pages (5) |
|  | `awesome-list` | curated list (10) |
|  | `profile-readme` | repository named after its owner, without a package (12) |
|  | `music` | mostly audio files or scores (6) |
|  | `cad` | 3D model files (8) |
|  | `fonts` | font sources (8) |
|  | `design` | mostly images (4) |
| package | `cli` | package with a command-line entry point (6), program entry point (5) |
|  | `npm-package` | publishable package.json (4) |
|  | `python-package` | Python package manifest (4) |
|  | `rust-crate` | Cargo package (4) |
|  | `go-module` | Go module (4) |
|  | `java-library` | library published to Maven (4) |
|  | `dotnet-library` | .NET project (4) |
|  | `ruby-gem` | gemspec (5) |
|  | `php-package` | Composer library (5) |
|  | `r-package` | R package files (8) |
|  | `cpp-library` | C or C++ build files with public headers (5) |
|  | `template` | template repository (7) |
|  | `scripts` | shell, PowerShell or Python scripts (3) |
| other | `library` | no specific framework found (1) |

**Confidence**: high from 6 points, medium from 3, low below.

The person can always override the type, on the setup page or with `projectType` in the config. The
dashboard then shows both the chosen and the detected type.

## Traits

Traits are facts independent of the type ([`traits.js`](../site/js/shared/traits.js)):

| Trait | Detected from | Enables |
|---|---|---|
| `database` | Prisma schema, `.sql` files, `migrations/` folders, Firebase files or SDK, Room, MongoDB, PostgreSQL, MySQL, SQLite, Supabase, SQLAlchemy, Sequelize, TypeORM, Drizzle, Django ORM, JPA | **Data model** |
| `mvvm` | any `*ViewModel.(kt|java|swift|dart|ts|cs)` file | **Screens** |
| `tests` | test folders and test file names of the common ecosystems | shown on Overview |
| `ci` | `.github/workflows/`, GitLab CI, CircleCI, Jenkins, Travis, Azure | shown on Overview |
| `docker` | `Dockerfile`, compose files | shown on Overview |
| `notebooks` | number of `.ipynb` files | **Notebooks** |

## Recommended sections

Generic sections (Overview, Contributors, Activity, Pull requests, Issues, Code) are always recommended.
Project-specific ones follow `recommended()` in [`sections.js`](../site/js/shared/sections.js):

| Section | Recommended when |
|---|---|
| Screens | family is `mobile`, or the `mvvm` trait |
| Courses | type is `course-notes` |
| Components | type with its own vocabulary: `smart-contracts`, `hardware`, `robotics`, `embedded`, `graphics`, `compiler`, `formal-proofs`, `scientific`, `api-spec`, `monorepo`, `test-automation`, `machine-learning`, `data-pipeline`, `ai-app`, `mcp-server`, `bot`, `component-library`, `static-site`, `scripts`, `dotfiles` |
| Versions | packages and plugins (except `template` and `scripts`), `desktop`, `component-library`, `game-mod`, `compiler` |
| Infrastructure | `kubernetes`, `infrastructure`, `docker-image`, or trait `docker` |
| Documents | `resume`, `slides`, `book`, `latex`, `notes`, `awesome-list`, `docs-site` |
| Exercises | `algorithms`, `coursework` |
| Gallery | `design`, `music`, `cad`, `fonts`, `dataset` |
| Routes & API | type is `web-fullstack` or `web-backend`, or `web-frontend` with a framework |
| Data model | at least one database technology |
| Game content | family is `game` |
| Notebooks | type is `data-science`, or the repository has notebooks |

## Adding a type or a framework

- A framework: add an entry to `FRAMEWORKS` in `frameworks.js` with its `kind`. Existing rules already score
  every kind.
- A type: add it to its family in `project-types.js` (the family decides the recommended sections), add a rule to
  `rules-apps.js` or `rules-content.js`, translate its name in `site/js/i18n/<language>/catalog.js`, and add a fixture to
  `tests/detect.test.js`.
