# `data.json`

`data.json` is the only contract between the build (`scripts/`) and the site (`site/`). The build writes it
next to the site files; both pages read it.

## Not configured

```json
{ "configured": false, "engine": "1.0.0", "host": { "repo": "me/my-dashboard", "branch": "main" }, "errors": [] }
```

- `host`: the dashboard repository and its default branch, used by the setup page for its GitHub links.
- `errors`: validation messages when a config file exists but is invalid (empty when there is no file).

## Configured

```jsonc
{
  "configured": true,
  "engine": "1.0.0",                         // engine version (package.json)
  "host": { "repo": "me/my-dashboard", "branch": "main" },
  "generatedAt": "2026-12-11T20:00:00.000Z",
  "configFile": "dashboard-configs/2026-12-12T10-30-05Z.json", // config file used, relative to the repository
  "config": { … },                           // the normalized config: the setup page starts from it when reconfiguring
  "target": { "kind": "repo", "repo": "owner/name" },
  "settings": { "title": null, "timezone": "UTC", "period": "week", … }, // every key, see configuration.md
  "fatal": "…",                              // only when the target could not be prepared: `sections` is empty then, and only `music`, `buddies` and `channels` follow
  "detection": { … } | null,                 // repositories only, see below
  "people": { "<login>": { "login", "name", "avatar", "url", "bot" } },
  "sections": [
    { "id": "overview", "title": "Overview", "data": { … } },
    { "id": "code", "title": "Code", "error": "message" },  // a failed analyzer
    { "id": "screens", "key": "screens--owner--app", "title": "Screens · app", "repo": "owner/app", "data": { … } }
  ],
  "known": { "repo:owner/name": { … }, … },   // facts for the setup page, see below
  "buddies": { "organizations": ["login"], "releases": [{ "repo", "tag", "title", "time" }] }, // only with settings.buddies (a person): which ones are organizations, recent releases of the repositories
  "music": [{ "url", "video" } | { "url", "channel", "id": "UC…" | null, "mode": "live" | "videos" | "all" }], // settings.music; `id` is null when YouTube never gave it
  "channels": [{ "url", "id": "UC…" | null, "name", "videos": [{ "id", "title", "channel", "time" }] }] // only with settings.channels (a person)
}
```

In a **group** dashboard, `target` is the group (`{ "kind": "group", "org": … }` or `{ … "repos": [ … ] }`),
`detection` is null (each member's type is in the Projects section), and the sections of one repository come last, with `repo` and a
unique `key`. The site uses `key || id` for the URL hash, `id` to pick the renderer, gathers the entries with a `repo`
in the "By repository" tab, and renders them as if the dashboard were about `repo`. An `overview` entry also carries the
`detection` of its repository. File paths in group-wide sections start with their repository
(`owner/name/path`), and recent commits, pull requests and issues carry `repo`.

### `detection`

```jsonc
{
  "type": "android", "label": "Android app", "confidence": "high",
  "reasons": ["Gradle applies the Android plugin", "AndroidManifest.xml found"],
  "scores": { "android": 10, "ios": 0, … },
  "frameworks": ["Jetpack Compose"],
  "traits": { "database": ["Firebase"], "mvvm": true, "tests": true, "ci": true, "docker": false, "notebooks": 0 },
  "languages": [{ "language": "Kotlin", "files": 734 }],
  "detectedType": "library"                  // only when the config forced another type
}
```

### `known`

GitHub facts that the build has read and the setup page would otherwise ask for, by `factKey()`
(`site/js/shared/github-facts.js`): `repo:owner/name` and `detection:owner/name` of each analyzed repository,
`account:login` and `repos:login` when they all belong to the same account. Written by `scripts/lib/known.js`, read by
`site/js/setup/memory.js`.

### `owner`

Login of the person a group is about (`settings.account`), for the filter "Only mine"; null for any other group, absent for the dashboard of
a repository.

### `people`

Every person seen in commits, pull requests and issues, keyed by identifier. `url` is null for git authors
GitHub could not link to an account; their identifier is then their git name.

### `sections[].tab`

`'profile'` on the sections about the account of a group: the site shows all of them on one page.

### `sections[].data`

Each analyzer documents its output at the top of its file, under "Output":

| Section | File |
|---|---|
| overview, contributors, activity, pull-requests, issues, code, badges | `scripts/analyzers/repo/<id>.js` |
| screens, courses, routes, data-model, game, notebooks, components, package, infrastructure, documents, exercises, gallery | `scripts/analyzers/repo/<id>.js` |
| profile, achievements, work, repositories, languages, contributions | `scripts/analyzers/user/<id>.js` |
| trends (every kind) | `scripts/analyzers/trends.js`, with `repo/trends.js` (repositories and groups) and `user/trends.js` |
| projects (groups) | `scripts/analyzers/group/projects.js` |

Conventions: timestamps are unix seconds unless the field holds an ISO string from the API (`created`,
`pushed`…); series over time are parallel arrays: `weeks[i]` is the first day of the period of `values[i]`, a week
or a month depending on `settings.period` (the key keeps its first name). Pull requests and issues are written in the compact
form of `scripts/lib/items.js`; the site rebuilds their links.

What the page filters comes in two forms ([decision 29](decisions.md)):

- `all` (pull-requests, issues): every item, packed by `site/js/shared/item-rows.js`; the page counts them with `item-stats.js`.
- `views` (activity, trends): the data of the section for `owner/name`, for `mine` and for `owner/name|mine`, with the keys of
  `site/js/shared/views.js`. A version with nothing in it is left out.

## History file

`history.json`, on the `data` branch of the dashboard repository (see [workflows.md](workflows.md#history)),
written by `scripts/lib/snapshots.js`:

```json
{ "version": 1, "target": { "kind": "repo", "repo": "owner/name" },
  "snapshots": [{ "day": "2026-12-12", "stars": 4, "openIssues": 2, "lines": 18583 }],
  "repos": { "owner/name": [{ "day": "2026-12-12", "stars": 4 }] },
  "records": { "all": { "commits": { "holders": ["octocat"], "taken": { "at": 1765540800, "by": ["octocat"], "from": ["hubot"] } } } },
  "achievements": { "login": "octocat", "days": { "commits:0": "2026-09-02" } },
  "channels": [{ "url": "https://www.youtube.com/@name", "id": "UC…", "name": "Name", "videos": [] }] }
```

One snapshot per day, sorted, at most 1500. Metric keys are listed in `METRICS` of
`scripts/analyzers/repo/trends.js` and `scripts/analyzers/user/trends.js`. New keys may be added in v1;
missing keys in old snapshots are simply not drawn. The snapshots of a file whose `target` differs from the config are ignored
(and replaced), so retargeting a dashboard starts a new history.

- `repos` (groups): the snapshots of each repository, for the Trends of its own page. They stay when it leaves the dashboard, and go on when it comes back.
- `records`: who holds each record of the Badges sections, of the whole dashboard (`all`) and of each repository, and its last change, kept two days. `members`: the repositories that `all` is
  about; when they are not the same at the next build, nothing is compared.
- `target.repos` with `target.top`: the repositories of the last build, followed again when GitHub's search does not answer.
- `achievements` (dashboard of a person): `id:level` (0 to 3) -> first day the level was reached. A level is never removed, and the
  earliest known day wins. They stay when the target changes, as long as the dashboard is about the same person.
- `channels` (with `settings.channels`): what was read last of each YouTube channel, used again when YouTube refuses. The channels of `settings.music` given by their name are there too, without videos, for their identifier.

## Compatibility

The site and the build always come from the same engine version (both are deployed together), so
`data.json` can change freely between versions. Only `dashboard.config.json` must stay compatible within a
major version ([versioning.md](versioning.md)).
