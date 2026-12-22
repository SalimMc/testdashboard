# Development

## Requirements

- Node.js 20 or newer (the workflows use 24). No `npm install`: there are no dependencies.
- Git.

## Build a dashboard locally

```bash
# 1. a config at the root (ignored by git)
cp examples/profile.config.json dashboard.config.json

# 2. build into dist/ (clones go to .work/, reused on the next run)
npm run build

# 3. serve it
npm run serve          # http://localhost:8080
```

Without `GITHUB_TOKEN`, the GitHub API allows 60 requests per hour: lower `limits` in the config for big
repositories, or export a token with no scope (`export GITHUB_TOKEN=…`). The token is read from the
environment only, never from the command line.

To preview the setup page, build without a config (`rm dashboard.config.json && npm run build`).
Options of `scripts/build.js`: see the header of `scripts/lib/args.js`. To try the Trends history locally,
add `-- --history .cache/history.json`: each run adds or replaces today's snapshot in that file.

## Tests

```bash
npm test
```

`node:test`, no framework. Suites:

| File | Covers |
|---|---|
| `tests/targets.test.js`, `tests/config.test.js` | target parsing, config validation, setup output |
| `tests/detect.test.js` | detection on one fictional repository per type |
| `tests/registry.test.js` | catalog, analyzers and renderers stay in sync; recommendations |
| `tests/trends.test.js` | history file, rebuilt series, change shown under the Trends KPIs |
| `tests/display.test.js` | settings, periods, date formats, time zone search, name and picture, tabs |
| `tests/setup.test.js` | setup pages: links that go together, config made from the choices, cards |
| `tests/picking.test.js`, `tests/reconfigure.test.js` | order of the repositories to pick; current config kept when reconfiguring |
| `tests/group.test.js` | group targets, merged context, pages of each member |
| `tests/facts.test.js` | facts the build gives to the setup page, memory of the page, request limit |
| `tests/profile.test.js` | Profile tab of a group, work of a person |
| `tests/insights.test.js` | uses of a file, hotspots, review effort |
| `tests/awards.test.js`, `tests/badges.test.js` | records, moments and achievements; details of commits, pull requests and issues they are read from (one test asks the real GitHub API when `GITHUB_TOKEN` is set) |
| `tests/data-model.test.js` | data classes, links and diagram of a data model; report on each repository of a group |
| `tests/filters.test.js` | filters of the sections: items counted by the page, versions written by the build, what each filter keeps |
| `tests/board.test.js` | pull request board; one test asks the real GitHub API when `GITHUB_TOKEN` is set |
| `tests/periods.test.js` | weeks of the Activity section, its Markdown copy, daily series, people merged |
| `tests/components.test.js`, `tests/special.test.js` | Components, with one small project per type; Versions, Infrastructure, Documents, Exercises, Gallery |
| `tests/music.test.js`, `tests/music-player.test.js`, `tests/music-follow.test.js` | links of the music and identifiers found by the build; tracks read from YouTube and their list; what follows a track (fake player) |
| `tests/i18n.test.js` | every text is translated in every language, plural forms |
| `tests/lib.test.js` | git log parser, GitHub client (fake fetch), identities, time, histories, options |
| `tests/parsers.test.js` | routes, endpoints, SQL, Prisma, ORM models, Firestore |
| `tests/analyzers.test.js` | pure helpers of every analyzer |
| `tests/workflows.test.js`, `tests/clean-copy.test.js` | permissions and conditions of the workflows; what is removed from a new copy of the template |
| `tests/integration.test.js` | a real temporary git repository through the context and every repository analyzer, with a fake API |
| `tests/quality.test.js` | the code rules below |

## Code rules

They are enforced by `tests/quality.test.js` where a machine can check them:

1. **Short files**: no `.js`, `.css` or `.html` file over 220 lines. Split by responsibility.
2. **Modular**: one responsibility per module; follow the boundaries in [architecture.md](architecture.md).
3. **Documented**: every JavaScript file starts with a `@file` JSDoc comment explaining its role; every
   export has a JSDoc comment with its parameters and return value. Analyzers document their output.
4. **Tested**: new logic comes with tests. Keep logic in pure exported functions so it can be tested
   without the network or the DOM.
5. **No dependencies, no bundler**: Node built-ins on the build side; plain ES modules and Chart.js (CDN)
   on the site.
6. **Shared code is environment-free**: `site/js/shared/` uses neither the DOM nor Node built-ins.
7. **Safe by default**: escape GitHub data in HTML, never execute analyzed code ([security.md](security.md)).
8. **English** for code, comments and documentation.
9. **Consistent look**: design tokens and shared building blocks only ([styling.md](styling.md)).
10. **Review before committing**: re-read the whole diff for duplication, modularity, file length,
    documentation and tests, as listed in [AGENTS.md](../AGENTS.md#rules).

## Code style

Two-space indentation, single quotes, semicolons, trailing commas in multi-line literals, `const` by default,
arrow functions for short callbacks. Names say what things are (`periodSeries`, not `ps`).
