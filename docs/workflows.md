# Workflows

The engine ships two **reusable workflows** (`on: workflow_call`). A dashboard repository calls them from
its own workflows; they then run in the dashboard repository, with its token and permissions.

## `build.yml`: build and deploy

Caller (`.github/workflows/dashboard.yml` of the dashboard repository):

```yaml
on:
  push:
    branches: [main]
  workflow_dispatch:
permissions:
  contents: write
  pages: write
  id-token: write
concurrency:
  group: pages
  cancel-in-progress: false
jobs:
  dashboard:
    uses: SalimMc/Dashboard-maker/.github/workflows/build.yml@v1
```

| Input | Default | Meaning |
|---|---|---|
| `engine-ref` | `v1` | Engine version to check out. Keep it equal to the ref after `@`. |
| `engine-repository` | `SalimMc/Dashboard-maker` | Engine repository; change it only to run a fork of the engine. |
| `config-path` | `dashboard.config.json` | Config file in the caller's repository. The newest file of `dashboard-configs/` next to it wins ([configuration.md](configuration.md#where-the-build-finds-it)). |
| `readme-banner` | `true` | Keep a banner with the link of the site at the top of the README ([below](#readme-banner)). |

Jobs, each with only the permissions it needs:

| Job | Permissions | Does |
|---|---|---|
| **build** | `contents: read` | check out the caller's repository into `host/` and the engine into `engine/` (both without persisted credentials), set up Node 24, read the history ([below](#history)), run `node engine/scripts/build.js --out public --history history/history.json`, upload `public/` as the Pages artifact and `history.json` as the `dashboard-history` artifact (kept one day) |
| **save-history** | the caller's | only when the build produced `history.json`: commit it to the `data` branch and push. A few shell lines, no engine code |
| **deploy** | `pages: write`, `id-token: write` | `actions/configure-pages` then `actions/deploy-pages` into the `github-pages` environment |
| **readme** | the caller's | put the link of the site at the top of the README of the caller's repository. A few shell lines, no engine code |

All engine code runs in **build**, whose token cannot write anything, even to the dashboard repository. The
jobs able to write run no code from the engine or from the analyzed repository.

Why `engine-ref` exists: a called workflow cannot know which ref it was called with, so it cannot check out
"its own" code by itself. The default is set to the major tag the file is published under (see
[versioning.md](versioning.md)).

### Permissions

| Permission | Why |
|---|---|
| `contents: write` | check out the caller's repository (build, read-only); push `history.json` to its `data` branch (save-history) and the banner to its README (readme). With `contents: read`, everything works except these two |
| `pages: write` | deploy to Pages |
| `id-token: write` | required by `actions/deploy-pages` to prove the deployment's origin |

The caller grants the union of what its jobs need; the build and deploy jobs of `build.yml` then narrow it down.
`save-history` and `readme` declare nothing and get what the caller grants: GitHub refuses to start the whole workflow when
a job asks for more than that, and dashboards created before v1.1.0 grant `contents: read`
(`tests/workflows.test.js` checks that no job asks for more than they do). The analyzed
repository needs no permission at all: it is public and only read.

### History

The Trends section saves one snapshot per day (stars, open issues, lines of code, followers…) for the whole dashboard and
for each repository, the Badges sections who holds each record, the Achievements section the day of each level reached, `settings.channels` the last videos of the YouTube channels, and `settings.music` the identifiers of the channels given by their name, in `history.json` on a `data` branch **of the dashboard repository**, created by the first build. Nothing is
written to the engine or to the analyzed repository.

- *Read* (build job): `history.json` of the `data` branch through the contents API; none on the first build. When GitHub
  answers with an error, the dashboard is built without history and nothing is saved, so that the file is never replaced by an empty one.
- *Build*: `--history history/history.json` reads the previous snapshots and writes them back with today's
  (the last build of a day replaces the earlier one). The snapshots of another target are ignored.
- *Save* (save-history job): fetch `data` (or start an orphan branch), replace `history.json`, commit as
  `github-actions[bot]` and push, only when the file changed. The push is never forced; when it fails (missing
  `contents: write`, or a concurrent push) the dashboard is deployed anyway, a warning explains it, and the next
  build tries again.

The token is passed per command with `http.extraheader`, never stored in `.git/config`. Pushes made with
the automatic token start no workflow, so saving the history cannot loop. Without the Trends, Badges and Achievements sections nor YouTube channels, no
branch is created. Format of the file: [data-format.md](data-format.md#history-file).

### README banner

After each deployment, the README of the dashboard repository starts with a banner that links to the site (`site/banner.svg`, served by
the site itself), between two comments: `<!-- dashboard-banner:start … -->` and `<!-- dashboard-banner:end -->`. Only what is between
them is ever replaced, and a commit is made only when it changes: the first time, or when the address of the site does. The commit is
made by `github-actions[bot]` with the automatic token, so it starts no build. A repository without a Markdown README, or a refused
write, only gives a warning. To do without it:

```yaml
    uses: SalimMc/Dashboard-maker/.github/workflows/build.yml@v1
    with:
      readme-banner: false
```

## `refresh.yml`: rebuild loop

GitHub delays or drops `schedule` runs (often down to one a day) and disables them after 60 days without a
commit. So the rhythm does not rely on cron: each run **waits**, **starts the build workflow**, then
**starts itself again** with `workflow_dispatch`, which the automatic token is allowed to trigger.

Caller (`.github/workflows/dashboard-refresh.yml` of the dashboard repository; `refresh.yml` in those created from the former
Dashboard-starter, which need no input):

```yaml
on:
  push:
    branches: [main]
  schedule:
    - cron: '23 5 * * *'   # restarts the loop if it ever stopped
  workflow_dispatch:
permissions:
  actions: write
concurrency:
  group: refresh
  cancel-in-progress: false
jobs:
  refresh:
    uses: SalimMc/Dashboard-maker/.github/workflows/refresh.yml@v1
    with:
      refresh-workflow: dashboard-refresh.yml
```

| Input | Default | Meaning |
|---|---|---|
| `interval-minutes` | `120` | Minutes between builds, clamped to 5–340 (a job lasts 6 hours at most). |
| `build-workflow` | `dashboard.yml` | File name of the caller's build workflow. |
| `refresh-workflow` | `refresh.yml` | File name of the caller's refresh workflow. |

**Exactly one loop is alive**: with `cancel-in-progress: false`, a concurrency group keeps one running run
and one pending run, and a newer pending run replaces the older one. Pushes and crons therefore never reset
the timer of a running loop, and they revive the loop if it stopped (a failed dispatch, an outage).

The waiting job uses Actions minutes, which are free and unlimited on public repositories.

## New copies of the template

This repository is a template: **Use this template** copies all of it, engine included. `dashboard.yml` and `dashboard-refresh.yml` are for these
copies, and skip their jobs in Dashboard-maker and in its forks. Before the build, the `clean` job of `dashboard.yml`:

1. asks GitHub which template the repository was created from, and whether `scripts/clean-copy.js` is still there. In any other case it
   stops: a clone pushed by hand or a cleaned copy is never touched;
2. runs `scripts/clean-copy.js`, which removes the files that are still the same as in the first commit, puts `template/README.md` in the place of
   the README of the engine, and commits. Files added or changed by the owner stay, as well as the license, the notice and `.github/`;
3. pushes with the automatic token, never forced. A failure gives a warning, the dashboard is built all the same, and the next build tries again.

GitHub does not let the automatic token change workflows, so `build.yml`, `refresh.yml` and `ci.yml` stay in the copies, where nothing
starts them or their job is skipped. The owner can delete them.

## `ci.yml`

Runs `npm test` on every push and pull request of the engine and of its forks.
