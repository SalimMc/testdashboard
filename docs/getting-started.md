# Getting started

You get your own dashboard by creating a repository from [Dashboard-maker](https://github.com/SalimMc/Dashboard-maker), which is a template.
The first build removes the code of the engine from your copy: it keeps the workflow files and, once configured, your configuration
(`dashboard-configs/`). The code that runs always comes from Dashboard-maker, so your dashboard receives every improvement automatically.

## 1. Create your repository

1. Open [Dashboard-maker](https://github.com/SalimMc/Dashboard-maker) and click **Use this template →
   Create a new repository**. Do not fork it: a fork is for changing the engine, and builds no dashboard.
2. Give it any name (for example `my-dashboard`) and keep it **Public** (GitHub Pages is free for public
   repositories, and Actions minutes are free there too).

## 2. Turn on GitHub Pages

In your new repository: **Settings → Pages → Build and deployment → Source: GitHub Actions**.

This is the only setting GitHub does not let a workflow change by itself.

## 3. Run the first build

Open the **Actions** tab, pick **Build dashboard** and click **Run workflow**. After about a minute the run
shows the address of your site (`https://<you>.github.io/<repository>/`). Because there is no configuration
yet, the site shows the **setup page**.

## 4. Configure it on the setup page

1. **The links.** Paste the link of a public repository (`https://github.com/owner/name`), or of a profile or
   organization (`https://github.com/name`). To follow several repositories, click **Add another repository**: one
   link per field, 10 at most. Links that cannot share a dashboard (a profile with a repository, two organizations)
   are refused with the reason. Click **Analyze**: the page reads them with the public GitHub API.
2. **The config**, on a second page (**Change the links** goes back):
   - *What to show*, for a profile or organization: **repositories you pick** (10 at most), **the most
     active ones** (chosen again at each build, 10 at most), **all its repositories** (new ones join by themselves), or **the profile only** (already chosen
     when there is no repository to tick: the second screen can still show buddies, accounts and channels, and play the music).
     With repositories, a **Profile** tab about the person or organization comes with them.
   - *Repositories*: tick the ones to include. For a person, choose how many to take (1 to 10) and over which period
     (last month, 3 months, year, all time): the ones with the most commits by that person are ticked, even when an
     organization hosts them.
   - *General view*: the tabs that add up all the repositories (or the tabs of the single repository, with its
     project type).
   - *Each repository on its own*: one row per repository, one column per page of the **By repository** tab. Screens,
     routes, data model… are offered only where they were found in the code.
   - *Display*: title, time zone (search by city, country or `UTC+2`), one point per week or per month, first day of
     the week, date and hour formats, with a preview.
3. Click **Save on GitHub**. GitHub opens its editor with the configuration filled in (a new file of
   `dashboard-configs/`): click **Commit changes**.

The commit starts a new build. Two to five minutes later, reload your site: the dashboard is there.

## 5. Keep it fresh

Your repository includes a **Refresh dashboard** workflow that rebuilds every two hours. It starts on the first
push; you can also start it by hand from the Actions tab. See [workflows.md](workflows.md#refreshyml-rebuild-loop).
An open dashboard takes the new data by itself every hour at five past, and when you come back to its tab: no need to reload the page.

## Changing the configuration later

Open the settings (the gear at the top right of your dashboard) and click **Reconfigure**. The setup page opens with your current configuration
already analyzed and every choice as you left it: tick or untick sections and repositories, change the display, or go back to
**Change the links**. Then click **Save on GitHub** and **Commit changes**:
GitHub opens with the new file already filled in, there is nothing to copy. The next build uses it.

You can also edit the file directly on GitHub (see [where the build finds it](configuration.md#where-the-build-finds-it)).
Every key is described in [configuration.md](configuration.md).

## Troubleshooting

| Symptom | Fix |
|---|---|
| The deploy job fails with "Get Pages site failed" | Pages is not enabled, see step 2. |
| The code of the engine is still in the repository after the first build | Harmless: the next build tries again. The step *Remove the files of the engine* of the **clean** job says why it failed. |
| The run fails with "workflow was not found" or a permission error | The repository must be public, and **Settings → Actions → General → Workflow permissions** must allow reading. |
| The run ends at once with "startup failure" | The workflow asks GitHub for more rights than `dashboard.yml` grants. Compare its `permissions` with [the ones listed here](workflows.md#permissions). |
| The setup page says the 60 requests per hour are used | Come back at the time it shows, or write the config by hand from [the examples](../examples). Reconfiguring with the same repositories or account needs no request. |
| The dashboard shows a red "could not be built" card | Read the message: a wrong repository name, a private repository, or a repository over the size limit (`limits.repoSizeMb`). The same message is shown as an annotation on the workflow run. |
