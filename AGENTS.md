# AGENTS.md

Guide for AI coding agents and the humans driving them. Read it before changing anything.

## What this repository is

The engine of Dashboard-maker: it builds a static dashboard for a public GitHub repository or profile and is
run by dashboard repositories through the reusable workflow `.github/workflows/build.yml` (see
[docs/architecture.md](docs/architecture.md)). Users create
their repository from this one with **Use this template**; its first build removes the engine from it (`scripts/clean-copy.js`).

## Rules

1. **Short files**: no `.js`, `.css` or `.html` file over 220 lines (`tests/quality.test.js` fails). Split by responsibility.
2. **Modular**: respect the module boundaries in [docs/architecture.md](docs/architecture.md#module-boundaries).
3. **Documented in English**: a `@file` JSDoc header in every JavaScript file, JSDoc on every export, the
   output of every analyzer in its header. Update the relevant page of `docs/` with every behavior change.
4. **Tested**: new logic ships with `node:test` tests; keep logic in pure exported functions. Run `npm test`.
5. **No dependencies, no bundler, no framework.** Node built-ins on the build side; ES modules + Chart.js (CDN) on the site.
6. **`site/js/shared/` is environment-free**: no DOM, no Node built-ins. It runs in both.
7. **Security** ([docs/security.md](docs/security.md)): never execute code of the analyzed repository; read
   files only through `ctx.readText()`; call git with argument arrays; escape GitHub data with `esc()`.
8. **Compatibility**: within v1, never remove or rename a config key, a section id or a workflow input
   ([docs/versioning.md](docs/versioning.md)). Dashboards follow the `v1` tag, not `main`.
9. **Style** ([docs/styling.md](docs/styling.md)): design tokens only (no raw colors), reuse the building blocks of
   `site/js/core/ui.js` and `charts.js`, change a pattern in one place, and check both themes, both pages and a
   phone width in the browser.
10. **Review every set of changes before committing.** Re-read the whole diff (`git diff`) and check that it
    fits the existing code: no duplicated logic (reuse or extract a shared helper instead), modules with one
    responsibility, files under 220 lines, `@file` and JSDoc up to date, docs and tests updated, no dead code
    or leftover debug output. Fix what you find, then run `npm test`.

## Common tasks

- Add a section: [docs/analyzers.md](docs/analyzers.md).
- Add a project type or framework: [docs/project-types.md](docs/project-types.md#adding-a-type-or-a-framework).
- Release: [docs/versioning.md](docs/versioning.md#releasing).
- Try a change on a real repository: [docs/development.md](docs/development.md#build-a-dashboard-locally).
