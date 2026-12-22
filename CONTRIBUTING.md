# Contributing

Thank you for helping! Bug reports, ideas, translations and code are all welcome.

## Report a bug or suggest an idea

[Open an issue](https://github.com/SalimMc/Dashboard-maker/issues). For a bug, please give:

- the link of your dashboard, or of the repository or profile it shows;
- what you expected and what you saw, with a screenshot if it is visual;
- the failing step of the **Actions** tab, if the build failed.

Check [Limitations](docs/limitations.md) first: some things cannot be known from GitHub's public data.
For a vulnerability, contact the maintainer privately instead: [docs/security.md](docs/security.md).

## Change the code

1. Fork the repository and create a branch. Node.js 20 or newer is enough: there is nothing to install.
2. Build a dashboard locally: [docs/development.md](docs/development.md#build-a-dashboard-locally).
3. Follow the [code rules](docs/development.md#code-rules): short modules, tests, documentation in English, no dependencies.
4. Run `npm test`, then open a pull request that says what changes and why, with a screenshot if it is visible.

For a large change, open an issue first so that we agree on the idea before you spend time on it.

Good places to start:

| I want to… | Read |
|---|---|
| add a section | [docs/analyzers.md](docs/analyzers.md) |
| support a project type or a framework | [docs/project-types.md](docs/project-types.md#adding-a-type-or-a-framework) |
| change the look | [docs/styling.md](docs/styling.md) |

## License of contributions

Contributions are made under the [Apache License 2.0](LICENSE), the license of the project.
