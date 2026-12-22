# Sections

Each section is one tab of the dashboard. Its numbers are computed at build time by an analyzer
(`scripts/analyzers/`) and drawn by a renderer (`site/js/sections/`). The exact output of each analyzer is
documented at the top of its file.

Common rules:

- **Merge commits** are left out of per-person counts: they carry no work of their own.
- **Commits are dated when they were written** (author date), not when they reached the default branch.
- **Bots** are hidden from rankings when `settings.hideBots` is on.
- **People** are GitHub logins when GitHub links the commit email to an account, otherwise the git name.
  What one commit teaches (an email, a name) serves for the others, in every repository of the group
  ([decision 21](decisions.md)).
- **Charts count per week or per month** (`settings.period`), in UTC. A week starts on `settings.weekStart` (Monday by
  default). "Per week" below means the chosen period.
- **Long lists are folded** after 12 items (`foldRest()` in `site/js/core/fold.js`).
- **Filters are at the top and apply to the whole page**: in a group, Activity, Pull requests, Issues, Code and Trends by repository.
- **Only mine** (Activity, Pull requests, Issues, Trends; on the dashboard of a person and on the pages of its repositories): their commits, the pull
  requests they opened, the reviews they wrote, and the issues assigned to them, or opened by them when nobody is assigned.

## Repository sections

| Section | Shows | Sources |
|---|---|---|
| **Overview** | description, topics, license, stars, totals, languages by bytes, detected type with its reasons, frameworks and traits | `GET /repos`, `/languages`, git log |
| **Contributors** | per person: commits, lines added/deleted, PRs opened and merged, issues opened, first and last commit; one card per person (commits, merged and open PRs, issues solved, lines), comparison between people, and commits, merged PRs or lines per week of the 8 most active ones | git log, pull requests, issues |
| **Activity** | one page per week, with arrows to go back: commits, lines, PRs merged and opened, issues closed, new screens, who worked and where; **Copy as Markdown**; then, since the beginning: commits and how many per active day, the last 4 full weeks against the 4 before, share of the days with a commit, busiest day, commits per week (on the dashboard of a person, theirs apart from those of the others), lines per week, weekday × hour heatmap in `settings.timezone`, 15 latest commits | git log, pull requests, issues |
| **Pull requests** | open / draft / merged / closed counts, median time to merge, opened and merged per day, open PRs, top mergers; then the **board**, see below. Filters by repository, author, reviewer, inactivity; a button folds everything but the board | `GET /pulls`, GraphQL |
| **Issues** | open / completed / not planned, median time to close, opened and closed per day, labels, open issues; per person: issues assigned now and closed this week. Filters by repository and by person | `GET /issues` |
| **Code** | source files and lines, share of test code, lines per language and per folder (per repository in a group, where a filter shows everything for one repository), biggest files, **hotspots** | clone, git log |
| **Badges** | podium of the people with the most badges; about a hundred records (most commits, night owl, fastest merge…) by family, with their ranking; moments (first commit, 1,000th commit, 100th pull request…), see below | clone, git log, pull requests, issues, GraphQL |
| **Screens** | how far the app is, then every screen by feature with its status, files, people, tests, issues and pull requests, as cards or on a timeline, see below | clone, git log, issues, pull requests and the files of the open ones |
| **Routes & API** | pages and API routes from file-based routing, endpoints declared in code | clone |
| **Data model** | diagram of the entities and their links, what the fields contain, technologies, enumerations, Firestore collections with what the code does with them, each entity with its fields and people, changes to the model over time, migrations, see below | clone, git log |
| **Game content** | engine, scenes, scripts per language, assets per category with sizes | clone, git log |
| **Courses** | for repositories of course notes: share of each course, then per course its size, activity, weeks with notes, documents and chapters, see below | clone, git log |
| **Notebooks** | notebooks with their cells and kernel, data files per format | clone, git log |
| **Components** | what the project is made of, in the words of its type: contracts, circuits, theorems, shaders, language models, bot commands…; how many of each, the biggest ones, the list, see below | clone, git log |
| **Versions** (`package`) | releases (or git tags) with their downloads and rhythm, commits waiting since the latest one; then per manifest: version, license, commands, permissions or inputs, dependencies | `GET /releases`, clone, git log |
| **Infrastructure** | Docker images and their base, Compose services, Kubernetes, Terraform and Bicep resources, GitHub workflows with their triggers and jobs | clone, git log |
| **Documents** | per document: words and reading time, slides, formulas, images, citations, links, what is left to do, its parts and its PDF; lines written over time | clone, git log |
| **Exercises** | solved challenges and assignments, by set; per week, per language, per person | clone, git log |
| **Gallery** | pictures, audio to play, scores, 3D models, fonts, and the tables of a dataset with their rows and columns | clone, git log; the browser loads pictures and audio from `raw.githubusercontent.com` |

### Badges

What changed during the last 24 hours comes first, then the moments, then the records; everything is shown at once.

- **Records** (`scripts/lib/badges/live.js`) belong to the person with the best value today: anybody can take them. People with
  the same value all hold the badge. A click opens the whole ranking. One that has just changed hands is marked "New" for 24 hours and says who took
  it from whom: the build compares the holders with those of the previous one (`scripts/lib/badges/changes.js`,
  [history file](data-format.md#history-file)), so nothing is said at the first build, of a record the
  previous build could not read, or when the repositories of the group are not the same.
- **Moments** (`scripts/lib/badges/fixed.js`) never change hands. Those about a beginning (first commit, jubilees) are left out
  when `limits` cut the history, because the real first one is then unknown. The openers of each period are listed for projects of 30 periods at most.
- The records come by family: commits and hours (`rhythm.js`), code and files (`files.js`), pull requests and reviews
  (`reviews.js`), issues, words and luck (`words.js`). Names, rules and units: `site/js/sections/awards-live.js`; moments and
  [achievements](#achievements): `awards-catalog.js`.
- Hours are in `settings.timezone`, a "period" is a week or a month as in `settings.period`. Commits written by a script count
  like the others. Shares and averages need enough work to mean something (20 commits, 50 changes, 3 pull requests…).
- "Wrote" means lines added, like the authors of the hotspots.
- Reviews, sizes, drafts, first labels and reopenings (`scripts/lib/item-facts.js`) need the token of the build: without it,
  those badges are left out, and the rest of the section is shown.

### Components

Each kind is a rule of `scripts/lib/component-rules.js`: the files it applies to, the pattern of a name, what is counted inside
(functions of a contract, tests of a suite) and the mark of something unfinished (`sorry` in Lean, `Admitted` in Coq). Some rules
only apply to some types, because their words mean something else elsewhere. Tests are left out, except in test suites. The names
shown are in `site/js/sections/components.js`. 2000 files are read per rule, 1000 components are listed.

### Exercises

An exercise is a file or a folder with a number: `day-07/`, `homework3/`, `0001-two-sum.py`, `2020/1.py`. Its set is the folder that
holds it, its author and date those of its first file. Without any number in the repository, each source file is an exercise.

### Hotspots

Score out of 100 = 45% recent activity + 30% files using it + 25% size, each criterion being the rank of the file among the
production files ([decision 18](decisions.md), `scripts/lib/hotspots.js`). The activity of a file is the sum over its commits
of `log2(1 + lines changed) × 0.5 ^ (age in days / 30)`. Each row also gives the authors, by lines added (a click on the main one lists the others with their share): "bus factor 1"
means that one person wrote almost all of it. Tests are hidden by default and scored on the scale of the production files.
The first 15 files are shown, the others (2000 at most) on request.

### Pull request board

One card per open pull request, in the column of its review state: **Draft**, **Needs review** (nobody decided, or somebody
was asked again), **Changes requested**, **Approved** (with the ones approved and merged this week). A card shows its
repository, its checks, its reviewers and an estimated review effort: easy, medium or hard
([decision 19](decisions.md), `scripts/lib/review-effort.js`). A pull request is stale after 3 days without activity. Reviews
need a token: without one, every open pull request is in "Needs review".

### Folders

The "Lines per folder" chart starts where the code branches out: from the root, it goes down while one
subfolder holds 80% of the production lines. In an Android app it lands on
`app/src/main/java/com/company/app/`, so the bars are `ui`, `model`, `data`… instead of a single `app`.

### Screens

A screen is `<Key><Suffix>.<ext>` with a UI suffix (`Screen`, `Fragment`, `Activity`, `Page`,
`ViewController`, or `View` for Swift); its ViewModel is `<Key>ViewModel.<ext>`. The feature is the folder
after `ui/` when there is one, otherwise the screen's parent folder. Test files whose name starts with the
key are counted as its tests.

The **status** is deduced, never typed (`scripts/lib/screen-status.js`):

| Status | Rule |
|---|---|
| Planned | only named in an open issue ("Implement the Saved events screen"); titles about a fix, an improvement or a refactoring do not count |
| In development | the screen or its ViewModel is missing or only in an open pull request, or an issue naming the screen is open |
| Developed | every file is merged and no issue about it is open |
| Finalized | developed, with tests, and unchanged for two weeks |

- A ViewModel is only expected in projects where at least half of the screens have one, and never for a Fragment, an Activity
  or a ViewController.
- An issue is about a screen when its title names it ("event details" = `EventDetails`); short names need "screen" next to them.
- The **timeline** applies the same rules in the past, between the dates of files, tests and issues.
- The files of the 15 most recent open pull requests are read, one API call each.

### Courses

For the type `course-notes` (`scripts/lib/course-files.js`). A **course** is the highest folder holding LaTeX, Typst, Markdown or PDF
documents; folders such as `week/`, `notes/`, `course/`, `cheatsheets/` or `images/` are parts of the folder above them.

- **Title**: `name` in a `subjects.json` at the root (`[{ "id": "folder", "name": "…", "weeks": 14 }]`, as in notes-engine; 60 weeks at most), else the
  `\title{}` of the main document (or a command of its own such as `\coursetitle{}`), else the folder.
- **Weeks**: files numbered in `week/`, `lectures/`… or named `week03`, `lecture 4`… A dashed cell is a week without notes; the
  length is `weeks`, else the last week with notes.
- **Documents**: LaTeX files with a `\documentclass`, Typst and Markdown files, and PDFs without a source.
- **Chapters**: the `\chapter`s of the main document and of the files it includes, else its `\section`s.

### Routes & API

File-based conventions: Next.js (app and pages routers), SvelteKit, Nuxt, Remix flat routes, Astro.
Declarations in code: Express-like routers, Flask, FastAPI, Django `urls.py`, Spring mappings, Ktor routing,
Laravel. At most 800 source files are scanned and 500 endpoints kept.

Recommended for full-stack and back-end projects, and for front ends that use a framework: a plain HTML site
has no routes to find. When nothing is found, the tab shows a single explanation instead of empty tables.

### Data model

Prisma models, SQL `CREATE TABLE`, Django and SQLAlchemy models, Room and JPA `@Entity` classes, Mongoose
models. Firestore collections are counted from `collection("name")` calls, including names passed through
upper-case string constants (`collection(USERS)` with `const val USERS = "users"`).

A project without a schema (Firestore) has its model in classes: Kotlin data classes, Swift `Codable` types, TypeScript
interfaces and the enumerations next to them are read in the folders `model`, `entity`, `domain` and `schema`
(`scripts/lib/schema/classes.js`). Then (`scripts/lib/schema/links.js`):

- **Links**: a field of the type of another entity, or named after it (`eventId`, `chatIds`). The diagram puts an entity that
  holds others on their left; 40 entities are drawn at most, the most linked first.
- **Collections**: the entity stored is guessed from the name (`chats` → `Chat`). Reads, live updates, writes and deletions
  are counted in the files that use the collection: a file that uses two of them counts for both.

## Group sections

A group dashboard (several repositories, or every repository of a person or organization) shows:

| Section | Shows | Sources |
|---|---|---|
| **Profile** | first tab of a group made from an account: the [profile sections](#profile-sections) of the person or organization, and for a person their **work in the repositories**, see below | the account, every member |
| **Projects** | totals; one row per repository with its detected type, language, commits, people, open PRs and issues, lines and last commit, or one card each with a short report, see below; commits, merged PRs or lines added and deleted per week, stacked by repository; repositories that could not be analyzed and why | each member |
| **Contributors, Activity, Pull requests, Issues, Code, Badges, Trends** | the repository sections above, computed on all members together | every member merged |
| **By repository** | one page per repository, with its own sub-pages: Overview, Contributors, Activity, Pull requests, Issues, Code, Badges, Trends, and Screens, Routes & API, Data model, Game content or Notebooks when it has some | that member only |

**The report on a repository** (`scripts/lib/repo-report.js`) says whether it still moves, from its latest commit by a person: active (two
weeks at most), slowing down (two months), quiet (six months), abandoned; or archived, or empty. Then the last 30 days compared
with the 30 before, the pull requests without news for a week, the share of issues solved, the latest tag and the latest commit.

**The dashboard of a person is about them**: on the Profile tab, *Work in the repositories* shows their commits (and share of
the commits of everybody), lines, PRs merged, issues solved, median time to merge, active days, longest streak, one card per
repository, activity per week, languages written, a clock of their hours, latest commits and pull requests
(`scripts/analyzers/user/work.js`). It replaces the group-wide Contributors tab, and their
[achievements](#achievements) replace the Badges tab. The other tabs and the page of each
repository still show the whole team. The dashboard of an organization keeps both tabs.

Which sub-pages a repository has is set by `repoSections` ([configuration.md](configuration.md#keys)), by default the
ones recommended for its type. Switching to another repository keeps the same sub-page open. When a group has a single
repository, the sub-pages that would repeat the group-wide tabs are left out.

How members are merged (`scripts/lib/group-context.js`): file paths start with their repository
(`owner/name/src/a.kt`), so hotspots and biggest files compare repositories, and the Code section shows lines per repository instead of per folder; a person is the same GitHub login in every repository; stars, forks and
watchers are summed. Each member reads at most 500 commits from the API to link authors to accounts (3000 for
a single repository) to keep big groups within the API quota. Star dates are not read for groups: the Trends
stars chart comes from the daily snapshots.

## Since this update

Above the sections, a strip counts the commits, pull requests and issues that moved on GitHub after the build, and lists the last 12 when it
is opened. It stays hidden while nothing happened. The page reads them from the GitHub API every minute while it is
visible, and announces in a corner what has just happened, also on the Settings page; the numbers of the sections wait for the next build. See [decision 23](decisions.md).

## Second screen

The screen button of the top bar opens `#live`, a page made to stay open next to the code. Each part shows up when the dashboard
holds the section it comes from.

| Part | Shows | From |
|---|---|---|
| Scenes, 20 seconds each | today against an ordinary day (average of the days with work among the last 28), with the days in a row: those of the GitHub profile for a person, with any contribution, otherwise those with a commit in the repositories, pull requests to review (drafts left out), commits per day over the last 7 days, commits per person this period, hours of work, a record to take, projects, folders or languages as planets around the picture of the account (the owner of the repositories when the dashboard is not about one, its title when there are several), hotspots. Those whose facts hardly change show another part at each round: commits per person of this period, of the one before, then of all time; projects or folders, then languages; the next hotspots, records and achievements | Trends or Work, Activity, Pull requests, Projects or Code, Badges |
| More scenes for a person | open issues assigned to them, their open pull requests and what each one waits for, the achievements closest to their next level, their year | Issues, Pull requests, Achievements, Contributions or Work |
| Cards between the scenes, one after every two, never the same until all were shown | a project, a course or (when the dashboard is not about one) a person in large; an achievement already won; a question whose answer comes after 8 seconds; a past day, from a week to a year ago; the last six weeks or months; a number: lines written as novels (50 lines a page, 300 pages), paper or hours of typing, tests, nights, weekends… | Work or Projects, Contributors, Courses, Achievements, Activity, Code, Trends |
| News from your buddies (a person, with `settings.buddies`) | the last 7 days. People: what they did in any public repository. Repositories and organizations: what happened there, without the bots, and the last release of a repository when it is less than 30 days old. Commits are put together per repository ("≥" from 30 on: there can be more), pull requests and issues show when they were opened and how they ended; as many rows as fit, at most three per buddy before the others | GitHub API: pull requests and issues of the people every two minutes, commits of three people every two minutes, one repository or organization per minute; the releases come from the build |
| Your accounts (a person, with `settings.accounts`) | four accounts per scene, with what changed since the last visit. Chess.com: ratings, best ones, games, followers, last games; Lichess: ratings, progress, games; GitHub: followers and repositories; GitLab: public activity; Stack Overflow: reputation, gain of the day, badges; Discord: members and people online. A game, a new follower, reputation, a badge, an activity or a new member (servers up to 1,000 members) is announced in large, with who the follower is on GitHub (up to 100 followers) | public API of each site: Chess.com and Lichess every 5 minutes, GitHub, GitLab and Discord every 10, Stack Overflow every 15; shared between the accounts of a same site |
| New videos (a person, with `settings.channels`) | the last videos of the channels without the Shorts, four per channel at most; a new one is announced in large, and a click opens it | the build, then the YouTube player, one channel per minute and each one every 5 minutes at most |
| Live on GitHub | commits, pull requests and issues; what is new is announced in large | GitHub API, every minute |
| Edge of the screen | green, red or orange: last run of the checks on a push, in the most active repository; only a failure is also written, under the time | GitHub API, every two minutes |
| Focus | 25 minutes of work, 5 of rest; goes on when the page is reloaded | the browser |
| Music | a button next to the timer opens the list, in the column or enlarged; what is picked plays in the corner, above the timer. It is the same [music](#the-music) as on the other pages | the YouTube player, when the list is opened |

The dashboard of a person, or of a group with an `account`, only shows what is theirs: the reviews asked from them and not yet given, the records they
hold or where they are second or third, their own days, hours and projects, and the hotspots they wrote at least a quarter of. Only the race of commits
compares everybody, in their repositories. Reviews and issues are read again from GitHub every two minutes, in the ten repositories followed live.

The controls leave after three seconds without moving the pointer. Arrows change the scene, space pauses, F is for full screen. The screen does not go to sleep while the page is visible, where the browser
allows it. See [decision 23](decisions.md).

## The music

The note of the top bar, and the **Music** button of the second screen, open the list of what `settings.music` gives now: videos and lives given one by one, and for each
channel its lives on air (60 at most), its last 30 videos, or both, the lives after the videos since they never end. By default, the lives of Lofi Girl. What is picked plays
in a corner of the page, with buttons to go back, pause, go on to the next track, pick something else or stop. When a track ends, or when YouTube refuses to play it, the next
one of the list starts, and the first one after the last. The music goes on when the page changes, the second screen included; it ends when the page is
closed or reloaded, or on the setup page. There is no button when `settings.music` is `[]`.

## Trends (repositories, groups and profiles)

| Part | Shows | Sources |
|---|---|---|
| **KPIs** | today's value of each metric, with its change over about 30 days | daily snapshots |
| **Rebuilt series** (repository, group) | lines of production code and tests per week, contributors so far, stars (up to 1000) | commits, pull requests, issues, star dates |
| **Rebuilt series** (profile) | repositories created so far, own and forks | `/users/{login}/repos` |
| **Daily charts** (repository, group) | open PRs and issues, with the drafts and the issues nobody is assigned to (these two need the token of the build); screens per status when the project has screens; lines added and deleted, size of the code, commits, PRs opened and merged; weekday × hour heatmap. The last 366 days at most | commits, pull requests, issues, GraphQL |
| **Snapshot charts** | one chart per metric that changed (watchers, followers…) | `history.json` ([workflows.md](workflows.md#history)) |

"Only mine" leaves out what measures a whole project: stars, size of the code, contributors, screens.

Rebuilt series are complete from the first build. Lines are rebuilt **backwards** from today's count, minus the
net changes of later commits, so levels stay right even when `limits.commits` cuts the history (weeks before
the cut are flat). Open pull requests and issues only count the `limits.pulls` / `limits.issues` most recent
ones. Snapshot metrics start at the first build that includes the section.

## Profile sections

| Section | Shows | Sources |
|---|---|---|
| **Profile** | banner in the colors of the picture, with the account's numbers on GitHub next to the name, those of the work of the person and one bar per day; commits, active days and streak are those of the past year everywhere on GitHub, like the calendar below them, and the rest comes from the repositories of the dashboard; avatar, bio, company, location, followers, public repositories, stars and forks earned | `GET /users`, `/users/{login}/repos` |
| **Achievements** | people only: medals from bronze to diamond with the day each level was reached, how many reached each metal, and how far the next level is, see below | git log, pull requests, issues of the members, the account |
| **Repositories** | most starred (forks excluded), recently pushed, repositories created per year, topics | `/users/{login}/repos` |
| **Languages** | main language of every repository; bytes per language of the 15 most recently pushed | `/repos/{repo}/languages` |
| **Contributions** | contribution calendar of the last year, totals per kind, streaks | GraphQL `contributionsCollection` (public events of the last 90 days without a token) |

### Achievements

Only on the dashboard of a person. Each achievement has four levels: bronze, silver, gold, diamond
(`scripts/lib/milestones.js`). The build replays the commits, pull requests and issues of the person to date each level, and
saves the result in `history.json` ([workflows.md](workflows.md#history)): a level reached stays, even when its repository
leaves the dashboard or its commits go over `limits.commits`. Followers and stars have no past: their levels are dated from the
first build that saw them.
