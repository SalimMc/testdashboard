# Documentation

Dashboard-maker builds a static dashboard for any public GitHub repository or profile. It runs entirely on
GitHub: a reusable GitHub Actions workflow builds the dashboard, and GitHub Pages serves it. There is no
server, no database and no secret to set up.

This folder documents how it works and why it is built this way.

| Document | For | Content |
|---|---|---|
| [getting-started.md](getting-started.md) | Users | Create your own dashboard from the template in five minutes |
| [configuration.md](configuration.md) | Users | Every key of `dashboard.config.json` |
| [sections.md](sections.md) | Users | What each tab of the dashboard shows and where its numbers come from |
| [project-types.md](project-types.md) | Users, contributors | How the project type is detected and which sections it enables |
| [architecture.md](architecture.md) | Contributors | Components, data flow, folder layout |
| [workflows.md](workflows.md) | Contributors | The reusable workflows, their inputs and permissions |
| [data-format.md](data-format.md) | Contributors | The `data.json` contract between the build and the site |
| [analyzers.md](analyzers.md) | Contributors | How to add or change a section |
| [styling.md](styling.md) | Contributors | Design tokens, building blocks and how to change the look |
| [development.md](development.md) | Contributors | Local setup, tests, code rules |
| [versioning.md](versioning.md) | Maintainers | Engine versions, the `v1` tag and releases |
| [security.md](security.md) | Everyone | Threat model and the rules that keep it safe |
| [decisions.md](decisions.md) | Contributors | Implementation choices and the alternatives that were rejected |
| [limitations.md](limitations.md) | Everyone | What the dashboard cannot know, and why |
