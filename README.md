<div align="center">

<img src="site/logo.svg" alt="" width="72">

# Dashboard-maker

**Turn any GitHub repository or profile into a beautiful live dashboard.**<br>
Free, hosted on GitHub Pages, refreshed by itself. No server, no secret, no code to write.

### [Live demo](https://salimmc.github.io/Dashboard-SalimMc/) · [Create yours](https://github.com/SalimMc/Dashboard-maker/generate) · [Documentation](docs/README.md)

[![License: Apache 2.0](https://img.shields.io/badge/license-Apache%202.0-7657f5)](LICENSE)
[![Dependencies: none](https://img.shields.io/badge/dependencies-none-7657f5)](package.json)
[![Themes: 21](https://img.shields.io/badge/themes-21-7657f5)](#make-it-yours)

<a href="https://salimmc.github.io/Dashboard-SalimMc/"><img src="docs/images/demo.webp" alt="A tour of a dashboard: the profile and its achievements, the trends, a repository, the second screen and some themes" width="100%"></a>

</div>

## Why

Most GitHub stats tools give you a picture for your README. Dashboard-maker gives you **a whole website**:

- **It adapts to the project.** It recognizes about 70 types (Android app, web site, game, data science, course notes…) and adds the pages
  that make sense: screens of an app, routes of an API, data model, notebooks.
- **It goes into the code.** Hotspots, lines per language and per folder, tests, pull requests waiting for a review, trends over time.
- **It is fun.** Achievements to unlock, records to take from your teammates, a galaxy of your repositories.
- **It looks after itself.** It rebuilds every two hours, and receives new versions without any change on your side.

## Create your dashboard

1. **[Use this template](https://github.com/SalimMc/Dashboard-maker/generate)** to create your repository, and keep it public (a fork does not work).
2. **Settings → Pages → Source: GitHub Actions**.
3. **Actions → Build dashboard → Run workflow**, then open your site: it shows a setup page.
4. Paste a repository link, a profile or organization link, or several repository links, choose what to show, click
   **Save on GitHub**, then **Commit changes**.

A few minutes later your dashboard is live. Step by step, with
troubleshooting: [docs/getting-started.md](docs/getting-started.md).

## A look inside

| A page for each repository | Trends over time |
|---|---|
| ![Overview of an Android app: totals, detected type, frameworks and languages](docs/images/project.webp) | ![Trends: stars, contributors and lines of code over time](docs/images/trends.webp) |
| **A second screen to leave open next to the code** | **A profile with achievements** |
| ![Second screen: galaxy of the repositories, live events, clock and focus timer](docs/images/second-screen.webp) | ![Profile of a person: commits, lines, pull requests, streak and achievements](docs/images/profile.webp) |

### Make it yours

Each visitor picks one of 21 themes, light or dark, and reads the dashboard in English, French, Spanish, Czech or Arabic. The second screen has a
focus timer, and a playlist of YouTube lives, videos and channels, chosen in the setup, plays on every page.

![The themes to choose from in the settings](docs/images/themes.webp)

## What it shows

| For a repository | For a group of repositories | For a profile |
|---|---|---|
| Overview, Contributors, Activity, Pull requests, Issues, Code (hotspots, languages, folders), Badges, Trends | Projects (one row per repository), then Contributors, Activity, Pull requests, Issues, Code, Badges and Trends over all of them; for a person, a Profile page with their work and their achievements | Profile, Repositories, Languages, Contributions, Trends |
| plus, depending on the project: Screens, Routes & API, Data model, Game content, Notebooks, Courses, Components, Versions, Infrastructure, Documents, Exercises, Gallery | plus **By repository**: the pages of each one, with the tabs its code calls for | |

Details: [docs/sections.md](docs/sections.md). Configuration reference:
[docs/configuration.md](docs/configuration.md). What it cannot know: [docs/limitations.md](docs/limitations.md).

## How it works

Your repository starts as a copy of this one, and its first build removes what a dashboard does not need: two short workflows and its
configuration (`dashboard-configs/`) do all the work. Its workflow calls
this repository's reusable workflow (`build.yml@v1`), which checks out this engine, clones the target
read-only, analyzes it, and deploys the static site to your Pages. Everything runs with your repository's own
automatic token. Read [docs/architecture.md](docs/architecture.md) and
[docs/decisions.md](docs/decisions.md).

## Contributing

Ideas, bug reports, translations and code are welcome: [CONTRIBUTING.md](CONTRIBUTING.md). To run the engine on your computer (Node 20+, nothing to install):

```bash
cp examples/profile.config.json dashboard.config.json
npm run build && npm run serve   # http://localhost:8080
npm test
```

If Dashboard-maker is useful to you, a star helps other people find it.

## License

[Apache License 2.0](LICENSE) © 2026 [SalimMc](https://github.com/SalimMc). You may use, change and share the code, also commercially. If you
redistribute it, modified or not, keep the license, the copyright and the credit of the [NOTICE](NOTICE) file.
