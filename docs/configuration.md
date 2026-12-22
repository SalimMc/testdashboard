# Configuration: `dashboard.config.json`

The config file sits in your dashboard repository. It is validated by
[`site/js/shared/config.js`](../site/js/shared/config.js), the same module the setup page uses to write it.

## Where the build finds it

1. The **newest file of `dashboard-configs/`**, when that folder holds a `.json` file. Names are UTC times
   (`2026-12-12T10-30-05Z.json`), so the newest sorts last. The setup page saves every configuration there as a
   new file, because GitHub opens its editor with content filled in only for a new file: reconfiguring is one
   click on **Commit changes**, with nothing to copy. Older files are ignored; delete them whenever you like.
2. Otherwise **`dashboard.config.json`** at the root (written by hand, or by setup pages before v1.3.0).

To edit by hand, change the newest file of `dashboard-configs/` (or, without that folder, `dashboard.config.json`).
The build log prints which file it used (`Config: …`), and `data.json` carries it as `configFile`.

- **Missing or blank file**: the build publishes the setup page.
- **Invalid file**: the build publishes the setup page with the list of problems, and adds them as
  annotations on the workflow run. Nothing is guessed: every mistake is reported at once.
- **Valid file**: the build publishes the dashboard.

## Complete example

```json
{
  "version": 1,
  "target": { "kind": "repo", "repo": "owner/name" },
  "projectType": "web-fullstack",
  "sections": ["overview", "contributors", "activity", "pull-requests", "issues", "code", "routes", "data-model"],
  "settings": { "title": "My project", "timezone": "Europe/Paris", "hideBots": true },
  "limits": { "commits": 20000, "pulls": 1000, "issues": 1000, "repoSizeMb": 1500, "repos": 300, "groupRepos": 20 }
}
```

A group of repositories:

```json
{
  "version": 1,
  "target": { "kind": "group", "org": "SwEnt-FestivAR", "exclude": ["SwEnt-FestivAR/demos"] },
  "sections": ["projects", "contributors", "activity", "pull-requests", "issues", "code", "trends"],
  "repoSections": { "SwEnt-FestivAR/FestivAR": ["overview", "activity", "screens", "data-model"] },
  "settings": { "period": "month", "dateFormat": "month-day", "clock": "12h" }
}
```

More examples: [`examples/`](../examples).

## Keys

| Key | Required | Default | Meaning |
|---|---|---|---|
| `version` | no | `1` | Version of the config format. Only `1` exists. |
| `target` | **yes** | | What the dashboard is about, see below. |
| `projectType` | no | detected | Forces the project type (repositories only). One of the ids in [project-types.md](project-types.md). |
| `sections` | no | recommended | Tabs to show, in this order. Without it, the sections recommended for the detected type are shown. For a group: the group-wide tabs. |
| `repoSections` | no | recommended | Groups only: the pages of each member in the **By repository** tab, `{"owner/name": ["overview", "screens", …]}`. The list is complete: what is not in it is not shown. The pages follow its order, except `badges`, always last. Members not listed get the sections recommended for their detected type, at every build. |
| `profileSections` | no | all | Groups made from an account (`settings.account`, or an `org` target): the parts of the **Profile** tab, among `profile`, `achievements` and `work` (people only), `contributions`, `languages`, `repositories`. `[]` removes the tab. |
| `settings.title` | no | the account or the repositories | Title in the top bar and the browser tab (120 characters at most). |
| `settings.timezone` | no | `UTC` | IANA time zone (`Europe/Zurich`) used for "when people commit" and for hours. Weeks and months are counted in UTC. |
| `settings.hideBots` | no | `true` | Leaves bots (Dependabot, Renovate, `*[bot]`) out of rankings and charts. |
| `settings.period` | no | `week` | What one point of the charts stands for: `week`, or `month` (from its 1st to its last day). |
| `settings.weekStart` | no | `monday` | First day of the week, `monday` to `sunday`: where weeks are cut, and the first row of the heatmap. |
| `settings.dateFormat` | no | `day-month` | `day-month` (7 Dec), `month-day` (Dec 7), `numeric` (07/12) or `week-number` (W50 on the charts per week, 7 Dec elsewhere). |
| `settings.clock` | no | `24h` | `24h` (14:30) or `12h` (2:30 PM). |
| `settings.account` | no | none | Login whose name and picture the dashboard takes. The setup page writes it when the repositories were picked from a profile. |
| `settings.buddies` | no | none | Dashboard of a person only: up to 10 people, organizations or repositories of GitHub (login, `owner/name` or link) whose news the [second screen](sections.md#second-screen) shows. The list is public, like the whole file. |
| `settings.accounts` | no | none | Dashboard of a person only: up to 10 links to their accounts on other sites, for the second screen: `chess.com/member/…`, `lichess.org/@/…`, `github.com/…`, `gitlab.com/…`, `stackoverflow.com/users/…` and `discord.gg/…` (the invitation of a server; pick one that never expires). Public too. |
| `settings.channels` | no | none | Dashboard of a person only: up to 10 YouTube channels whose new videos the second screen shows: `youtube.com/@…` or `youtube.com/channel/UC…`. Public too. |
| `settings.music` | no | the lives of [Lofi Girl](https://www.youtube.com/@LofiGirl/streams) | Any dashboard: up to 20 YouTube links that make up its [music](sections.md#the-music), played in this order. A video or a live (`youtube.com/watch?v=…`, `youtu.be/…`), or a channel, whose link says what is taken from it: `youtube.com/@…/streams` for its lives on air, `youtube.com/@…/videos` for its last videos, `youtube.com/@…` for both. `[]` turns the music off. Public too. |
| `limits.commits` | no | `20000` | Most recent commits analyzed. Older commits are ignored. |
| `limits.pulls` | no | `1000` | Most recent pull requests read from the API. |
| `limits.issues` | no | `1000` | Most recent issues read from the API (the API mixes in pull requests, which are then dropped). |
| `limits.repoSizeMb` | no | `1500` | Repositories bigger than this are refused instead of cloned. |
| `limits.repos` | no | `300` | Repositories of a profile (or of a group's `org`) read from the API. |
| `limits.groupRepos` | no | `20` | Members of a group analyzed (each one is cloned). With `org`, the most recently pushed ones. The other limits apply to each member. |

Unknown keys in `settings` are ignored; unknown keys in `limits` are errors (they usually are typos).

## `target`

Five forms are accepted:

```json
{ "target": { "kind": "repo", "repo": "owner/name" } }
{ "target": { "kind": "user", "login": "name" } }
{ "target": { "kind": "group", "repos": ["owner/a", "owner/b"] } }
{ "target": { "kind": "group", "org": "name", "exclude": ["name/old"] } }
{ "target": { "kind": "group", "repos": ["owner/a", "owner/b"], "top": { "login": "name", "count": 10, "days": 90 } } }
```

A **group** follows several repositories together. With `repos`, exactly those; with `org` (a person or an
organization), every public repository that is not a fork, archived or empty, read again at each build, so new
repositories join by themselves; `exclude` leaves some out.

With `top` (and `repos`), the list is made again at each build: the `count` repositories where `login` has the most commits over the last
`days` days (`0`: all time), even when an organization hosts them, then their last pushed ones when there are not enough. Forks and private
repositories are left out. For an organization, the last pushed ones. A repository leaves the dashboard when another one passes it; its
Trends are kept, and go on when it comes back. `repos` is the list used when GitHub does not answer and no earlier build saved another one. Add
`settings.account` with the same login for the **Profile** tab, as the setup page does. `limits.groupRepos` still applies.

or simply a link or name, parsed like the setup page does:

```json
{ "target": "https://github.com/owner/name" }
{ "target": "octocat" }
```

`user` works for people and organizations. Every target must be public: the build reads it with the
automatic `GITHUB_TOKEN`, which cannot see private repositories of other accounts.

## `sections`

| Target | Section ids |
|---|---|
| `repo` | `overview`, `contributors`, `activity`, `pull-requests`, `issues`, `code`, `badges`, `screens`, `routes`, `data-model`, `game`, `notebooks`, `courses`, `components`, `package`, `infrastructure`, `documents`, `exercises`, `gallery`, `trends` |
| `user` | `profile`, `repositories`, `languages`, `contributions`, `trends` |
| `group` (`sections`) | `projects`, `contributors`, `activity`, `pull-requests`, `issues`, `code`, `badges`, `trends` |
| `group` (`repoSections`) | `overview`, `contributors`, `activity`, `pull-requests`, `issues`, `code`, `badges`, `screens`, `routes`, `data-model`, `game`, `notebooks`, `courses`, `components`, `package`, `infrastructure`, `documents`, `exercises`, `gallery`, `trends` |
| `group` (`profileSections`) | `profile`, `achievements`, `work`, `contributions`, `languages`, `repositories` |

Without the key, the recommended sections are shown, with those that later versions add. The setup page writes it only when the
choice is not the recommended one; a dashboard whose config lists its sections keeps exactly these.

A section of the wrong target kind is an error. On the dashboard of a person, `contributors` and `badges` in `sections` are
ignored: the **Profile** tab shows their own work and achievements instead. What each one shows: [sections.md](sections.md).
