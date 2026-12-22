# Architecture

## The big picture

Two repositories take part in every dashboard:

- **The engine** (this repository): all the code, the site, and two *reusable workflows*.
- **A dashboard repository** (created from this one with **Use this template**, then cleaned by its first build, see
  [workflows.md](workflows.md#new-copies-of-the-template)): two short workflows that call the engine, and its configuration (`dashboard-configs/*.json`, or
  `dashboard.config.json`).

```mermaid
flowchart LR
  subgraph Dashboard repository
    W[dashboard.yml] -->|uses build.yml@v1| B
    C[dashboard.config.json]
  end
  subgraph Engine run in GitHub Actions
    B[build.yml] --> S[scripts/build.js]
    S -->|reads| C
    S -->|git clone, read only| T[(Analyzed repository)]
    S -->|REST + GraphQL, read only| A[(GitHub API)]
    S --> D[public/ = site + data.json]
  end
  D -->|deploy-pages| P[GitHub Pages]
  P --> V[Visitor's browser]
```

The engine runs inside the dashboard repository's own Actions: with its token, its minutes and its Pages
site. The engine repository never runs anything for others. See [decisions.md](decisions.md) for why.

## Build pipeline

`scripts/build.js` does, in order:

1. **Copy `site/`** to the output folder (`public/` in Actions, `dist/` locally), and list in its pages the modules they load
   (`scripts/lib/preload.js`, [decision 28](decisions.md)).
2. **Read the config** (`scripts/lib/output.js` → `readConfigFile`). Missing → write
   `data.json = { configured: false }` and stop: the site shows the setup page.
3. **Validate** with `normalizeConfig()` (`site/js/shared/config.js`). Errors → same as missing, with the
   messages.
4. **Prepare the target** (`scripts/lib/dashboard.js`):
   - repository: check its size, clone it (`scripts/lib/git.js`), detect its type
     (`site/js/shared/detect.js`) from its paths and manifest files;
   - profile: read the user;
   - group (`scripts/lib/group.js`): with `top`, make the list of repositories again (`scripts/lib/top-repos.js`); list the
     members (`repos`, or the live repositories of `org`), prepare each
     one like a repository (`scripts/lib/repo-target.js`), and merge them into one context
     (`scripts/lib/group-context.js`) on which the group-wide analyzers run unchanged; per-repository sections
     run on each member's own context.
5. **Create the context** (`scripts/lib/context.js`): lazy, cached loaders for commits, pull requests,
   issues, file histories…
6. **Run the analyzers** of the selected sections (`scripts/analyzers/index.js`). Each returns plain JSON;
   a failing analyzer only marks its own section as failed.
7. **Add the facts the setup page needs** (`scripts/lib/known.js`), so that reconfiguring costs the visitor few
   requests.
8. **Write `data.json`** ([data-format.md](data-format.md)) and, with `--history`, the updated
   `history.json` (`scripts/lib/snapshots.js`): the previous snapshots are read before step 4 and given to the
   Trends analyzer as `ctx.history`.

## The site

The site is static HTML, CSS and native ES modules, plus Chart.js from a CDN. It has two pages:

- `index.html` + `js/dashboard/main.js`: loads `data.json`; if not configured, redirects to the setup
  page; otherwise shows the section named in the URL hash. Only the open section is in the page. `tabs.js` decides
  the tabs: one per group-wide section, then "By repository", which gathers the sections carrying a `repo`. Above 900 px
  the top bar keeps to one line: the tabs get closer when they do not fit, then scroll. `#settings`
  (`settings.js`) links to the setup page and holds the display choices of the visitor. `#live` (`js/wall/`) is the second screen:
  `facts.js` takes what it shows from `data.json` (`owner-facts.js` for what belongs to the person of a profile), `scenes.js` and `scenes-owner.js` draw it, and `feed.js` reads GitHub every minute. Above the sections, `since.js` says what happened on GitHub since the build, and announces what happens. The music (`js/music/`) belongs to the whole page, so that it goes on when the sections or the second screen are drawn. An open page looks for new data every hour at five past and when the visitor comes back to it (`live.js`) and redraws itself in
  place; it reloads when the engine version changed too.
- `setup.html` + `js/setup/main.js`: the setup, in two pages of one document: the links, then `#config`. It reads
  the target with the public GitHub API from the visitor's browser, runs the **same** detection code as the build, and
  generates the config. `state.js` holds the choices and turns them into a config without touching the DOM;
  `read-target.js` fills it from GitHub; `links-page.js`, `config-page.js` and the cards draw it.

## Shared code

`site/js/shared/` is imported by both the browser and Node. It holds everything both sides must agree on:
target parsing, the config format and its settings, the order of the repositories of a person (`repo-ranking.js`), the periods of the charts (week or month), the project types, the framework catalog, the detection rules and the
section catalog. It uses only standard JavaScript (no DOM, no Node built-ins). This is why the setup page and
the build always detect the same type.

## Folder layout

```
.
├── .github/workflows/
│   ├── build.yml            reusable: build + deploy a dashboard (called by dashboard repositories)
│   ├── refresh.yml          reusable: rebuild loop every N minutes
│   ├── dashboard.yml        for the copies of this template: clean the new copy, then call build.yml
│   ├── dashboard-refresh.yml  for the copies too: call refresh.yml
│   └── ci.yml               tests of this repository
├── docs/                    this documentation
├── examples/                example configs
├── scripts/                 build side (Node, no dependencies)
│   ├── build.js             entry point
│   ├── serve.js             local static server
│   ├── clean-copy.js        removes the engine from a new copy of the template (run in the copy)
│   ├── lib/                 infrastructure: args, git, git log, GitHub client, identities, context,
│   │   │                    file histories, time helpers, output, preload (modules of the pages), snapshots (history.json), known (facts
│   │   │                    for the setup page),
│   │   │                    trends (series rebuilt from past events), repo-target (clone + detect
│   │   │                    one repository), group, group-context, group-profile and top-repos
│   │   │                    (group targets), period-values (numbers of the charts per week),
│   │   │                    sources, references and hotspots (risky files), reviews, review-effort and
│   │   │                    pull-board (pull requests), period-details (Activity), daily (series per
│   │   │                    day), scopes (the same context filtered by repository or person), items, commit-facts, commit-details and item-facts (Badges), milestones
│   │   │                    (Achievements), screen-status (Screens), course-files (Courses and
│   │   │                    Documents), component-rules (Components), manifests (Versions),
│   │   │                    infra-files (Infrastructure), repo-report (cards of Projects)
│   │   ├── badges/          records (live, with one module per family), moments (fixed) and records that changed hands (changes)
│   │   ├── routes/          readers of file-based routes and endpoint declarations
│   │   └── schema/          readers of SQL / Prisma schemas, ORM models and data classes; links between them
│   └── analyzers/           one module per section: repo/*.js and user/*.js, registry in index.js;
│                            trends.js serves every kind (repo/trends.js, user/trends.js); group/ for groups
├── template/README.md       README of the dashboards created from this repository
├── site/                    published as is
│   ├── index.html, setup.html, logo.svg, banner.svg (README of the dashboards)
│   ├── flags/               one picture per language, for the language menu
│   ├── css/                 base.css (shared), dashboard.css, boards.css, profile.css, awards.css, screens.css,
│   │                        courses.css, special.css, data-model.css, wall.css, wall-scenes.css, wall-sites.css, wall-extras.css, music.css, setup.css, themes.css, themes-special.css, themes-armor.css, motion.css
│   └── js/
│       ├── shared/          code shared with the build (see above); item-rows, item-stats and views: what the filters of the page need; rules-apps and rules-content: detection rules
│       ├── core/            browser helpers: format, ui (HTML pieces), charts, dates (formats of the settings),
│       │                    identity (name and picture), links (files, commits, items), theme, theme-start, motion, media (buttons of what plays), youtube (the official player), memory (last answers of other sites), dialog, i18n (languages), language-menu,
│       │                    metric-chart, period-chart, filters, fold, figures (small drawings), tint (colors of a picture), choices, preferences (of the visitor)
│       ├── i18n/            one folder per language: common, catalog, dashboard, sections, awards, records, project, special, wall, setup
│       ├── sections/        one renderer per section, registry in index.js; parts of the big ones next to them
│       │                    (activity-period, activity-markdown, pull-board, code-hotspots, trends-daily, profile-figures, awards-catalog, awards-live, ranking, data-diagram, project-report,
│       │                    screen-card, screen-status, screen-timeline)
│       ├── dashboard/       dashboard page entry, tabs, settings page, themes (gallery), data (reads data.json), live (new data in an open page), since (what happened after the build)
│       ├── music/           the music, on every page: library (the playlist), reading (what YouTube plays now), player, bar (its buttons), picker (the list), dock (button of the top bar, corner of the pages)
│       ├── wall/            second screen: entry, facts and owner-facts, scene (frame), scenes and scenes-owner, feed, event-view and github (what happens now), buddies (news of the people, organizations and repositories followed), accounts/ (the person on other sites, one module per site), videos/ (YouTube channels), corner (the timer and the music), extras/ (cards between the scenes: one file per kind, deck picks the next one), news (announcements, also on the other pages), loop (reading every minute), clock, focus (timer)
│       └── setup/           setup: entry, state and read-target (choices), probe (GitHub reads), memory (what was
│                            already read), ranking
│                            (picking repositories), current (reconfiguring), link-rows (one field per link), links-page and config-page
│                            with its cards: repos-view, display-card, links-card (buddies, accounts, channels, and the music with its music-modes), timezone-field, timezones
└── tests/                   node:test suites, including the code-rule checks
```

## Module boundaries

| Layer | May import | Must not import |
|---|---|---|
| `site/js/shared/` | other shared modules | DOM, Node built-ins, anything else |
| `site/js/core/` | `shared/` | `sections/`, pages |
| `site/js/sections/` | `core/`, `shared/` | pages, other sections except their own parts (shared helpers such as `fileLink` live in `core/`) |
| `site/js/music/` | `core/` | pages, `wall/` |
| `site/js/wall/` | `core/`, `shared/`, `music/`, the catalogs and medals of `sections/` (`awards-catalog`, `awards-live`, `ranking`, `achievements`) | pages |
| `scripts/lib/` | `site/js/shared/`, Node built-ins | `scripts/analyzers/` (except the orchestrators: `dashboard.js`, `group.js`, `group-profile.js`) |
| `scripts/analyzers/` | `scripts/lib/`, `site/js/shared/` | other analyzers (except exported pure helpers) |
