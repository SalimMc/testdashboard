# Security

## Who runs what

- A dashboard is built by **its owner's** GitHub Actions, in **its owner's** repository, with the automatic
  `GITHUB_TOKEN` of that repository. The engine repository never builds anything for others.
- The token can write only to the dashboard repository, and only with the permissions its workflows grant:
  `contents: write` for the history branch and the banner of the README, `pages: write`, `id-token: write`, plus `actions: write` for the
  refresh loop. Each job of the build then keeps only what it needs
  ([workflows.md](workflows.md#buildyml-build-and-deploy)). It can only *read* public data elsewhere.
- No secret is ever needed or stored. Nothing is sent to any service other than GitHub.

## Threats and mitigations

| Threat | Mitigation |
|---|---|
| **Malicious analyzed repository** (hooks, scripts, build files designed to run code) | Nothing from it is executed: no `npm install`, no Gradle, no scripts. Git runs with `core.hooksPath=/dev/null`, without submodules and without LFS downloads. Files are read as text only. |
| **Path tricks** (symbolic links pointing outside the clone, `../` paths) | `readText()` resolves the path, refuses anything outside the clone, uses `lstat` and reads regular files only. |
| **Huge files or repositories** (exhaust memory or time) | Files over 1 MB are never read; repositories over `limits.repoSizeMb` are refused before cloning; commits, pull requests and issues are capped; the job has a 60-minute timeout. |
| **Command injection through names** | The repository name is validated against GitHub's naming rules (`isRepoFullName`) and git is always called with an argument array, never through a shell. Workflow inputs reach scripts through environment variables, never through `${{ }}` inside `run:` commands. |
| **Cross-site scripting** through titles, descriptions or file names shown on the dashboard | Every value from GitHub goes through `esc()` before `innerHTML`; `core/ui.js` helpers escape for you. |
| **Token leakage** | `actions/checkout` runs with `persist-credentials: false`; the token is passed in the environment, never on a command line; the analyzed clone uses an anonymous HTTPS URL. |
| **Engine supply chain** (dashboards run engine code with their token) | Dashboards pin a tag (`@v1`) of a public repository. Engine code runs only in the build job, whose token is read-only: a faulty or malicious engine version cannot write to the dashboard repository. The jobs that write (`save-history`, `readme`) run a few lines of shell from the workflow file, no engine code. One exception, on the first build of a new copy of the template: the `clean` job runs `scripts/clean-copy.js` of the copy itself, with `contents: write`, to remove the engine from it. The token never reaches beyond the dashboard repository. Owners who want full control can pin a commit SHA instead. |
| **Setup page** | It runs in the visitor's browser and only calls the public GitHub API (read-only, anonymous). The config is committed by the visitor themself in GitHub's own editor. |
| **Second screen**, strip "Since this update" | Same API, without an account: two searches per minute (three on the dashboard of a person, four the first minute: reviews asked from them and issues assigned to them; up to four more when they have buddies) and 30 other requests per hour while the second screen is open, two searches per minute on the other pages, for the repositories of the dashboard only, and on the second screen the public work of the buddies and what happens in the public repositories and organizations followed. They count for the visitor's connection, not for an account. |
| **Accounts and YouTube channels** of the second screen | Only with `settings.accounts` and `settings.channels`, and only while the second screen is open. The links are checked strictly (`site/js/shared/link-lists.js`), since they end up in URLs; every answer goes through `esc()`, and only `https://` links are kept. Nothing is sent but the public identifiers, without any key or cookie. The official script of the YouTube player (`youtube.com/iframe_api`) runs in the page, the only code of another site besides Chart.js: it is loaded only when there are channels, or when the visitor opens the list of the music. |

## Privacy

The dashboard only shows data GitHub already publishes for public repositories and profiles, and, with the settings below, what other sites publish about the accounts listed. Git commit
emails are used to match authors to GitHub accounts but are **never written** to `data.json`. The display choices of a visitor
(language, theme, folded parts, focus timer) stay in their browser. The buddies of `settings.buddies` are written in the public config file and in `data.json`, like `settings.accounts` and `settings.channels`.

Every page loads its fonts from Google Fonts (`fonts.googleapis.com`) and Chart.js from `cdnjs.cloudflare.com`, and shows profile pictures from GitHub: these
services see the IP address of the visitor, as any site does.

With these two settings, the browser of whoever opens the second screen contacts the sites below, which then see its IP address. Each one is
contacted only when it has a link: `api.chess.com`, `lichess.org`, `api.github.com`, `gitlab.com`, `api.stackexchange.com`, `discord.com`; for the
channels `youtube.com`, `youtube-nocookie.com` and `i.ytimg.com`; and the servers of the profile pictures (`images.chesscomfiles.com`, `gravatar.com`,
`cdn.discordapp.com`…). The last answers stay in the browser (`localStorage`). The build reads the pages and feeds of the channels on `youtube.com`.

The music is there without any setting, but contacts nobody until the visitor opens its list: then the official player of YouTube runs in the page as above
(`youtube.com`, `youtube-nocookie.com`, `i.ytimg.com`), and playing something lets YouTube count the view and show its advertisements. The links of `settings.music` are public and checked like the others (`site/js/shared/youtube-links.js`); the build asks `youtube.com` for the identifier of the channels given by their name. The titles go through `esc()`.

Opening a Gallery loads its pictures from GitHub (`raw.githubusercontent.com`).

## Reporting a problem

Open an issue on the engine repository, or contact the maintainer privately for anything exploitable.
