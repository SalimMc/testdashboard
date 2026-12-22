# Adding or changing a section

A section is made of four pieces, all keyed by the same id (for example `releases`):

| Piece | File | Role |
|---|---|---|
| Catalog entry | `site/js/shared/sections.js` | id, target kind, title, description, `recommended(detection)` |
| Analyzer | `scripts/analyzers/<repo|user>/<id>.js` | computes the section data at build time |
| Analyzer registration | `scripts/analyzers/index.js` | maps the id to the module |
| Renderer + registration | `site/js/sections/<id>.js`, `site/js/sections/index.js` | draws the tab |

`tests/registry.test.js` fails if one of them is missing.

## The analyzer

```js
/**
 * @file "Releases" section: published releases and their rhythm.
 *
 * Output:
 *   { releases: [{ tag, name, published, author }], perMonth: [...] }
 */

/**
 * Builds the releases section.
 * @param {object} ctx - Repository context (scripts/lib/context.js).
 * @param {object | null} detection - Detection result.
 * @returns {Promise<object>} The section data described above.
 */
export async function analyze(ctx, detection) {
  const releases = await ctx.gh.rest(`/repos/${ctx.repo}/releases?per_page=100`, { all: true, maxItems: 200 });
  return { releases: releases.map((r) => ({ tag: r.tag_name, name: r.name, published: r.published_at, author: r.author?.login })) };
}
```

Rules:

- **Return plain JSON**, small: the site downloads all of it. Pre-aggregate (series per period, top 15…).
- **Document the output** in the file header: it is the contract with the renderer.
- **Use the context** for shared data so it is loaded once: never call `git log` or list pull requests yourself.
- **Keep pure helpers exported** (parsing, counting) and test them in `tests/analyzers.test.js`.
- **Never execute repository code**, and read files only through `ctx.readText()` (see [security.md](security.md)).
- Throwing is fine: the section shows the error and the other sections still build.

### Context members

Repository context (`createRepoContext`):

| Member | Type | Content |
|---|---|---|
| `kind` | string | `'repo'` (`'group'` for a group context, below) |
| `repo`, `dir` | string | `owner/name`, clone folder |
| `settings`, `limits` | object | normalized config values |
| `repoInfo` | object | `GET /repos/{repo}` response |
| `gh` | client | `rest(path, { all, maxItems })`, `graphql(query, vars)`, `hasToken` |
| `files()` / `ownFiles()` | `string[]` | every tracked path / without dependencies and build output |
| `commits()` | `Promise<Commit[]>` | newest first, with `login` (see `scripts/lib/gitlog.js`) |
| `histories()` | `Promise<Map>` | creator, last author and commit count per path (`scripts/lib/history.js`) |
| `pulls()`, `issues()` | `Promise<object[]>` | API objects with `login` (issues exclude pull requests) |
| `period` | `Period` | week or month of the charts: pass it to the helpers of `time.js` and `trends.js` |
| `tags()` | `{tag, time}[]` | git tags, latest first (not in a group context) |
| `commitDetails()` | `Promise<Map>` | per commit hash: length and co-authors of the message, files moved and deleted, letters typed (`scripts/lib/commit-details.js`) |
| `itemFacts()` | `Promise<object \| null>` | sizes, drafts, reviews, requests, first labels and reopenings (`scripts/lib/item-facts.js`); null without a token |
| `people` | object | identities seen so far |
| `hidden(login)` | boolean | true for bots when `hideBots` |
| `history` | `object[]` | previous daily snapshots, for the Trends section (`scripts/lib/snapshots.js`); `[]` without `--history`. Members of a group have their own |
| `records` | `object` | holders of the records at the previous build, for the Badges section (`scripts/lib/badges/changes.js`); undefined without `--history` |
| `owner` | `string \| null` | login of the person a group is about, also on the contexts of its members: see `scopesOf()` in `scripts/lib/scopes.js` for a section that can be filtered |
| `readText(path)`, `fileSize(path)` | | safe file access |

Group context (`createGroupContext`, `scripts/lib/group-context.js`): the same members as a repository context,
merged over every member (paths prefixed with `owner/name/`, items carrying `repo`), with `kind: 'group'`,
`repo: null`, summed `repoInfo`, and `parts` (`[{ repo, ctx, detection }]`, each member's own context). An
analyzer listed with `group: 'merged'` in the catalog must work on it: use only context members, never `ctx.repo`
or `ctx.dir`. Per-repository sections (`group: 'per-repo'`) always receive a repository context.

User context (`createUserContext`): `login`, `user` (`GET /users/{login}`), `gh`, `settings`, `limits`,
`repos()` (owned repositories, most recently pushed first), `history` (as above), and on the Profile tab of a group
`group`, its group context.

## The renderer

```js
/**
 * @file Renderer of the "Releases" section (data: scripts/analyzers/repo/releases.js).
 */
import { card, table } from '../core/ui.js';
import { fmtDate } from '../core/dates.js';
import { esc } from '../core/format.js';

/**
 * Renders the section.
 * @param {HTMLElement} el - Section element.
 * @param {object} data - Section data.
 * @param {object} page - Page context: target, repos, owner, host, settings, detection, people.
 * @returns {void}
 */
export function render(el, data, page) {
  el.innerHTML = card('Releases', table([{ label: 'Tag' }, { label: 'Published', num: true }],
    data.releases.map((r) => [esc(r.tag), fmtDate(r.published)])));
}
```

Rules:

- **Escape every value from GitHub** with `esc()` or use the helpers of `core/ui.js`, which escape for you.
- Give each `chartBox()` a name that is unique in the section (`releases-perMonth`) and pass it to the functions of
  `core/charts.js`. Only the open section is in the page, so other repositories can use the same names.
- Put the filters in one `filterBar()` at the top (`core/filters.js`), and draw everything under it in `wireFilters()`.
- Write dates with `core/dates.js`, so that they follow the settings.
- Draw charts after setting `innerHTML`, with `core/charts.js`; they follow the theme automatically.

## The catalog entry

```js
{ id: 'releases', target: 'repo', title: 'Releases', description: 'Published releases and their rhythm.', recommended: (d) => d.type === 'library' },
```

Order in `SECTIONS` is the default tab order. Then document the section in [sections.md](sections.md) and
its id in [configuration.md](configuration.md).
