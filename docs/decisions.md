# Implementation decisions

Each entry gives the decision, the reason, and the alternatives that were rejected.

## 1. Everything runs on GitHub, in the owner's repository

**Decision**: a dashboard is a repository created from a template; it calls the engine's reusable workflow
and is served by its own GitHub Pages site.

**Why**: no server to pay for or maintain, no database, no secrets, and each dashboard uses its own Actions
quota and token. The engine repository never computes anything for strangers, which keeps it inside GitHub's
acceptable use of Actions and makes abuse (spam, huge repositories) the owner's own business.

**Rejected**:
- *A public website where anyone pastes a link, computed in the browser*: the anonymous API allows 60
  requests per hour per visitor and cannot clone or run `git log`, so most analyses would be impossible.
- *"Sign in with GitHub" on a static site*: OAuth needs a server to keep the client secret.
- *Analyses triggered by opening an issue on the engine repository*: Actions would compute other people's
  repositories, a grey zone of GitHub's terms, with spam and injection risks to manage.

## 2. Reusable workflow instead of forks

**Decision**: a dashboard repository holds two workflow files that call the engine, and the config; the code is checked out from the
engine at build time, at the `v1` tag.

**Why**: dashboards update themselves when `v1` moves, with no "Sync fork" click and no merge conflict
possible. A broken `main` never reaches users because they follow a tag.

**Rejected**: *forking the engine*. Forks have Actions disabled by default, need manual syncing, and a
workflow token cannot push changes to `.github/workflows/`, so automatic syncing breaks whenever a workflow
changes.

## 3. A missing config file means "show the setup page"

**Decision**: the template contains no `dashboard.config.json`; the build publishes the setup page until one
exists, and the setup page opens GitHub's "new file" editor pre-filled with it.

**Why**: the engine never ships the file, so updates can never conflict with it, and creating it is one
click plus "Commit". A blank file is treated like a missing one, for people who create it by hand.

## 4. One detection module shared by the browser and the build

**Decision**: detection, the config format and the section catalog live in `site/js/shared/` and use only
standard JavaScript.

**Why**: the setup page (API data) and the build (clone) must recommend the same sections. Sharing the code
makes disagreement impossible and lets the same tests cover both.

## 5. Weighted rules for the project type, always overridable

**Decision**: a transparent vote of simple rules on paths and manifest contents, with reasons shown to the
person, and a `projectType` override.

**Why**: projects mix technologies; a rule table is easy to read, test and extend, and its reasons explain
the result. Machine learning or full parsing would be heavier and harder to trust. When the vote is wrong,
the person fixes it in one click.

## 6. Analysis at build time, small pre-aggregated JSON for the site

**Decision**: analyzers compute series and rankings; the site only draws them.

**Why**: the site stays fast on phones even for big repositories, and the heavy work runs once per build
instead of in every visitor's browser. Interactive filters that need raw data can be added per section.

## 7. Lazy, cached context; isolated sections

**Decision**: shared data (commits, pull requests, file histories) is loaded on first use by the context;
each analyzer runs in a `try/catch`.

**Why**: unselected sections cost nothing, shared downloads happen once, and one failing analyzer (an odd
file, an API hiccup) never takes the whole dashboard down.

## 8. Regex readers rather than parsers

**Decision**: routes, endpoints and models are found with regular expressions over text.

**Why**: one engine must read a dozen languages without dependencies and without executing anything.
Regexes are imperfect but safe, fast and good enough for an overview; each reader is unit-tested.

## 9. No dependencies, no bundler

**Decision**: Node built-ins only on the build side; plain ES modules and Chart.js from a CDN on the site.

**Why**: nothing to install in the workflow (faster builds), no supply-chain surface, nothing to keep up to
date, and the code runs as written. Tests use `node:test`.

## 10. A refresh loop instead of cron

**Decision**: the refresh workflow waits, dispatches a build, then dispatches itself.

**Why**: GitHub drops many scheduled runs and disables them after 60 days without commits. This loop was
proven on the original FestivAR dashboard. A daily cron stays in the dashboard repositories only to restart the loop.

## 11. Trends: rebuild what can be rebuilt, snapshot the rest on a `data` branch

**Decision**: series that past events determine (lines per week, open issues, contributors, stars) are
recomputed at every build; the numbers GitHub does not date (followers, watchers…) are saved once a day in
`history.json` on a `data` branch of the dashboard repository.

**Why**: rebuilt charts are complete on day one and never drift; snapshots are the only way to follow the rest.
A separate orphan branch keeps snapshot commits out of `main`, so they never trigger the build or clutter the
history the owner reads, and its size stays tiny (one JSON file). Storing it in the dashboard repository keeps
rule 1 (each dashboard owns everything about itself).

**Rejected**: *committing to `main`* (a push per build would retrigger the build workflow and fill the log);
*keeping history in the Pages artifact* (artifacts expire and cannot be read back reliably); *GitHub Actions
cache* (evicted after 7 days without use).

## 12. Groups: one merged context instead of group-specific analyzers

**Decision**: a group dashboard prepares each member like a repository, then wraps them in one context whose
paths are prefixed with the repository and whose commits, pull requests and issues are concatenated. The
existing analyzers run on it unchanged; only "Projects" is specific to groups. Sections that only make sense
inside one project (screens, routes, data model…) run per member (see decision 15).

**Why**: no second implementation of contributors, activity, code or trends to keep in sync, and every future
improvement of a repository section reaches groups for free. Prefixed paths keep files of different
repositories apart and let links find their repository.

**Rejected**: *merging the outputs of per-repository analyses* (one merge function per section, easy to get
wrong for medians, rankings and hotspots); *one dashboard per repository linked together* (no shared view of
the people and the work, which is the point of a group).

## 13. Each new configuration is a new dated file

**Decision**: the setup page saves a configuration as a new file `dashboard-configs/<UTC time>.json` through
GitHub's "new file" link, and the build reads the newest one (falling back to `dashboard.config.json`).

**Why**: GitHub can open its editor with content filled in (`/new/<branch>/<folder>?filename=…&value=…`) only for
a new file; its "edit" page cannot be prefilled. A new file per save makes reconfiguring a single click on
**Commit changes**, with no copy and paste and no token in the browser. The git history keeps every version anyway.

**Rejected**: *editing `dashboard.config.json` in place* (the person must paste the whole content over the old
one, the step people got wrong); *letting the build delete older files* (the build would need write access to
the default branch, which it does not have, see [security.md](security.md)).

## 14. Picked repositories are a plain list, ordered by the person's commits

**Decision**: picking repositories of a profile on the setup page writes an ordinary group
(`{ "kind": "group", "repos": [ … ] }`). GitHub's commit search orders the candidates over the period the person
chooses, and "take the N most active" ticks them. The sections of the first 10 ticked repositories are read at once,
the others on demand.

**Why**: the build needs nothing new, and the chosen repositories never change by themselves. Commit search finds
the work done in organizations, which the repository list of an account misses, for 4 calls outside the 60 per hour.
With many commits, the pages read are spread over the period so that the counts stand for all of it. A repository that
only copies commits of one of the person's own is left out. Reading a repository on demand keeps accounts with many
repositories within the limit.

**Rejected**: *choosing the most active repositories again at each build* (the dashboard would silently change
subject); *counting commits with one call per repository* (too many calls for an anonymous visitor).

## 15. One "By repository" tab with sub-pages

**Decision**: in a group, the sections of one repository are gathered in a single tab: choose the repository, then one
of its pages (overview, activity, screens…). Every section that a repository dashboard has can be one of them, except
Trends.

**Why**: the top bar stays short with 20 repositories, and a repository keeps the same pages as in its own dashboard,
drawn by the same code. Future sections about one repository get a place without any new navigation.

**Rejected**: *one top-level tab per repository and section* ("Screens · app", unreadable beyond three repositories);
*a repository filter instead of this tab* (special sections have no general tab; [decision 29](#29-filters-apply-to-a-whole-page) adds one to the
sections that do).

## 16. Week or month is chosen in the config, not in the page

**Decision**: the build cuts every series with one period object (`site/js/shared/period.js`): a week starting on any
day, or a calendar month. Date formats are applied by the site from the same settings.

**Why**: `data.json` stays small and every chart agrees. The setup page previews the choice with the same code.

**Rejected**: *sending daily data and grouping in the browser* (about seven times more data for each series).

## 17. The build lends what it has read to the setup page

**Decision**: the build, which has a token, writes the facts about its repositories and their account in `data.json`. The
setup page uses them, remembers its own reads in the browser (an hour for a list of repositories, a day for the rest),
and falls back on older ones when GitHub refuses to answer.

**Why**: the page has no token and GitHub allows 60 anonymous requests per hour and per IP address. Reading everything
again at each opening used them up after a few visits. Now reconfiguring with the same repositories costs none.

**Rejected**: *a token in the page* (it would be public, so anyone could use it); *signing in with GitHub* (it needs a
server, see decision 1); *asking the visitor to paste a token* (a secret to create and to protect, for a page used
once in a while).

## 18. Hotspots are ranked, not measured

**Decision**: the score of a file is 45% recent activity, 30% number of files using it and 25% size. Each criterion is the
rank of the file among the production files. Uses are estimated from the text (imports, class names) without a compiler.

**Why**: a file is risky when it changes now, when others depend on it and when it is too big to read at once. Churn alone
put version files and style sheets first. A change counts for the logarithm of its lines, halved every 30 days, so ten real
changes weigh more than one reformatting. Ranks keep one extreme file from flattening all the others. Languages whose
imports say nothing about files (Go) are scored on the two other criteria.

**Rejected**: *heat only* (the previous score); *a count of bug-fix commits* (it depends on how each team writes its
messages); *a real dependency graph* (one parser per language).

## 19. The effort of a review is estimated from the diff

**Decision**: each open pull request is tagged easy, medium or hard: weighted lines, plus 8 per file and 15 per extra
folder, times 1.3 when it touches workflows, migrations, authentication, payments or access rules. Up to 80 is easy, up to
350 medium. Generated files weigh nothing, tests half, documents a fifth, deleted lines a third.

**Why**: raw line counts call a lock file "hard" and a two-line change to access rules "easy". The tooltip gives the
numbers, so that the tag can be questioned.

**Rejected**: *asking a language model* (a key, a cost, and code sent to a third party).

## 20. Translations are JavaScript files keyed by the English text

**Decision**: `t('Open issues')` looks the English text up in `site/js/i18n/<language>/*.js`. A test reads the sources and
fails when a text is missing, unused, or loses one of its values. Titles, names and labels from GitHub stay as written.

**Why**: the browser imports them without any parser or bundler, only for the language in use, and the code stays readable.
A missing file falls back to English instead of breaking the page. Plural forms follow `Intl.PluralRules`: Czech has four,
Arabic six.

**Rejected**: *XML or JSON files* (the same content, with a loader to write, and a parser in the case of XML); *a translation library* (a dependency);
*automatic translation in the browser* (it also translates code, names and titles).

## 21. People are merged from what their commits have in common

**Decision**: when one commit links an email or a name to an account, every commit with the same email or the same name
belongs to that account, and the repositories of a group share what they learned. At most 10 authors still unknown are
looked up one by one.

**Why**: the same person often commits from two machines with two emails, and appeared twice. Machine emails
(`…@localhost`) are never used as a link.

**Rejected**: *a list of aliases in the config* (emails would become public).

## 22. Display choices of the visitor stay in the browser

**Decision**: language, theme, date format and hours can be changed on the Settings page and are kept in `localStorage`. What
changes the numbers (repositories, period, time zone, bots) stays in the config and goes through **Reconfigure**.

**Why**: visitors read the same dashboard in their own language without changing it for the others.

## 23. Open pages read GitHub for what is new, not for the sections

**Decision**: the page `#live` asks the public API from the visitor's browser: the search of pull requests and issues, and
that of commits, every minute; the checks every second minute. On the dashboard of a person, a third search reads in turn the reviews asked from them and their issues, and up to four more follow their buddies: two for people, two for one repository or organization at a time. It stops while the page is hidden or GitHub refuses.
The other pages make the same two searches every minute, for the strip "Since this update" and the announcements. Which buddies are organizations, and the last
release of the repositories followed, are read by the build: one request each, which would count for the 60 requests per hour of the visitor.

**Why**: `data.json` is up to two hours old, and a page left open next to the code has to say what is happening now. One search
covers every repository and has its own limit (10 per minute), apart from the 60 requests per hour of a connection. GitHub takes
a few minutes at most to index a new commit.

**Rejected**: *computing the sections live* (they need a clone and thousands of requests); *the events API* (a day late on busy repositories and for people, and without titles); *more frequent builds* (minutes of Actions for
pages nobody is looking at).

## 24. Accounts and YouTube channels are read by the visitor's browser

**Decision**: `settings.accounts` and `settings.channels` are read from the public APIs that browsers may call, while the second screen is open. Each
site has one module with the same facts, its own pace and its own pause when it refuses. The last answers stay in `localStorage`: they tell what changed
since the last visit, and make reloads and several tabs share the requests. For YouTube, the official player lists the playlist of a channel
without playing it; the build adds the dates and the identifiers of the channels given by their name.

**Why**: no key, no server and nothing to renew, and a new video or a game is announced within minutes instead of at the next build. A new player is made
for each reading, because one that is used again answers with the previous list; an empty answer is tried again, because about one in ten comes back empty.
The playlist without the Shorts (`UULF…`) is not documented by YouTube, so the one with every video (`UU…`) replaces it when it does not answer.

**Rejected**: *the YouTube Data API* (needs a key, which would be public); *the feeds in the browser* (YouTube does not allow it); *subscribers and
views* (not given without a key); *followers of GitLab* (refused without an account); *X, Instagram, TikTok, LinkedIn* (no public API).

## 25. The most active repositories are chosen again at each build

**Decision**: `target.top` makes the list of a group again at each build, with GitHub's commit search. The period is cut in ten slices, which find the
repositories, then the commits of the first ones are counted exactly. The numbers of the Trends stay for every repository that was ever in the list.
When the search does not answer, the list of the previous build is followed.

**Why**: a search gives its first 1000 results, newest first: an active person would be measured on a few days only. Around thirty searches are what
GitHub allows per minute to a build.

**Rejected**: *the repositories listed by the profile* (those of organizations are missing); *the contributions of GraphQL* (one year at most, and nothing
without a token); *keeping a repository that just left* (more than the number asked for would be cloned).

## 26. The second screen mixes what matters now with cards that change

**Decision**: the usual scenes come back at each round, and a card from a deck comes after every two of them. The deck goes from one kind of card to
another, and shows each card once before any comes back. Cards are made from `data.json` only.

**Why**: what to do and what happens now has to come back often; the rest is only pleasant the first times. A deck never repeats itself too soon, which
a random choice does.

**Rejected**: *a longer fixed list* (the reviews would come back too rarely); *facts from other sites* (one more service would see the visitor's address).

## 27. The music plays in the official player, with its advertisements

**Decision**: what can be played is read when the visitor opens the list, not during the build, which only finds the identifiers of the channels. The player lists the playlist of the
lives of a channel (`UULV…`) and its last videos (`UULF…`, where YouTube puts a premiere, a video shown live when it comes out), then is asked about each one without playing
it: a live on air has a length of 0, one that ended has a very large one, and those YouTube only plays on its own site give an error. What was read less than five minutes ago is not asked about again.
The player stays in `<body>`, over the place that the page or the second screen leaves for it, so that both can be drawn again, or replace each other, without
stopping the music. A track follows another one in the same player: browsers let it go on in a tab that nobody looks at, unlike a new one.
The bar says that a track is starting until its time moves. A new version of the engine, which reloads an open page, waits for the end of the music.

What to take from a channel is written at the end of its link, as YouTube does (`/streams`, `/videos`).

**Why**: a live can end at any time, so a list made by the build would be wrong. One player per playlist is enough, about four seconds per channel, and what was
found last time shows at once. A link that says everything keeps `settings.music` a list like the others, and opens the right page of YouTube.

**Rejected**: *hiding, muting or skipping the advertisements, hiding the video or playing the sound only* (the terms of YouTube forbid it, and the player says nothing about
advertisements); *starting the music by itself* (browsers refuse sound before a click); *the pictures `…_live.jpg`* (they stay after the live ended);
*one entry `{ url, mode }` per channel in the config* (another format to check and to explain, for the same thing).

## 28. The build lists the modules of each page

**Decision**: `copySite` adds to the published pages one `<link rel="modulepreload">` per module they import (`scripts/lib/preload.js`). The pages of
`site/` stay as they are written. Chart.js is deferred, after the script of the theme. `data.json` is asked for at once by a module of its own
(`js/dashboard/data.js`), while the others arrive, and only downloaded again when it has
changed (`cache: 'no-cache'`).

**Why**: without a bundler, the browser found the modules one level of imports after the other: on a first visit, six round trips before anything was
drawn. With the list they all come in one. Measured with 200 ms per request, the first section shows after about 2.2 s instead of 3.6 s,
and the second screen after 2.0 s instead of 3.3 s.

**Rejected**: *a bundler* (decision 9); *a list kept by hand* (a module would be forgotten); *loading the stylesheet of the fonts without waiting for it*
(no gain measured, and the page was laid out again when it arrived).

## 29. Filters apply to a whole page

**Decision**: the filters of a section are in one bar at its top, and everything under it follows. Pull requests and issues are all in
`data.json`, in a few characters each, and the page counts them again. Sections made from commits (Activity, Trends) are built once per repository,
once for the person the dashboard is about and once for both, and the page shows the version asked for.

**Why**: a filter in the middle of a page leaves the reader guessing which numbers it changes. A few thousand items weigh a few dozen kilobytes
once compressed and allow any combination of filters, while tens of thousands of commits would not fit: they only need the repository and the person.
Lists that the page already has (merged pull requests, solved issues) are not written twice.

**Rejected**: *every combination built in advance* (authors × reviewers × repositories); *commits in `data.json`* (several megabytes);
*asking GitHub from the page* (60 requests per hour).

## 30. The engine is its own template

**Decision**: dashboards are created from this repository with **Use this template**. Their workflows call the engine at `v1` like before, and
their first build removes the files of the engine from the copy ([workflows.md](workflows.md#new-copies-of-the-template)).

**Why**: one repository to find, to share and to star, and every dashboard says "generated from SalimMc/Dashboard-maker". The updates do not
change: the copied code never runs, apart from the cleaning. Dashboards created from the former template, Dashboard-starter, call the
same two workflows and keep working.

**Rejected**: *a separate template* (used until 2.12.3: two repositories to explain, and visitors shared between them); *leaving the engine in the
copies* (hundreds of files that look like they matter and do nothing); *a list of the files to remove* (it would be forgotten when a file is
added, and could remove a file of the owner).
