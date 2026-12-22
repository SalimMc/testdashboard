<!-- dashboard-banner:start (kept up to date by the builds) -->
<p align="center">
  <a href="https://salimmc.github.io/testdashboard/"><img src="https://salimmc.github.io/testdashboard/banner.svg" alt="Open the dashboard" width="640"></a><br>
  <a href="https://salimmc.github.io/testdashboard/"><b>https://salimmc.github.io/testdashboard/</b></a>
</p>
<!-- dashboard-banner:end -->

# My dashboard

A **GitHub dashboard** built by [Dashboard-maker](https://github.com/SalimMc/Dashboard-maker): a static site, hosted for free on
GitHub Pages, that rebuilds by itself every 2 hours.

## Set up (5 minutes)

1. Keep this repository **public**.
2. **Settings → Pages → Build and deployment → Source: GitHub Actions**.
3. **Actions → Build dashboard → Run workflow**. When it is done, open the address it shows
   (`https://<you>.github.io/<repository>/`): it is the setup page.
4. Paste the link of a repository, a profile or organization, or several repository links, click **Analyze**, choose what to show, then click
   **Save on GitHub** and **Commit changes**.

That commit builds your dashboard (2 to 5 minutes). The first build also puts a banner with the link of the site at the top of this README.

## What is in here

| File | Role |
|---|---|
| `.github/workflows/dashboard.yml` | builds the dashboard with the engine and deploys it to Pages |
| `.github/workflows/dashboard-refresh.yml` | rebuilds it every 2 hours |
| `dashboard-configs/` | what to show: one file per saved configuration, the newest is used; created by the setup page |
| `data` branch | created by the builds: `history.json`, one snapshot per day for the Trends tab, and the achievements |

The other workflows (`build.yml`, `refresh.yml`, `ci.yml`) come from the template and do nothing here: you can delete them.
You never need to update anything: the workflows use `@v1`, which always points to the latest v1 release of the engine.

## Change the configuration

Open the settings (the gear at the top right of your dashboard) and click **Reconfigure**: the setup page opens with your current choices. Change
what you want, click **Save on GitHub**, then **Commit changes**: the file is already filled in, nothing to copy.
Reference: [configuration](https://github.com/SalimMc/Dashboard-maker/blob/main/docs/configuration.md) ·
[sections](https://github.com/SalimMc/Dashboard-maker/blob/main/docs/sections.md) ·
[troubleshooting](https://github.com/SalimMc/Dashboard-maker/blob/main/docs/getting-started.md#troubleshooting).

## License

The template and the engine are under the [Apache License 2.0](LICENSE) © 2026 [SalimMc](https://github.com/SalimMc): if you redistribute
them, keep the license and the credit of the [NOTICE](NOTICE) file.
