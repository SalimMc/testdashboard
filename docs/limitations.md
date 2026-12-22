# Limitations

| Limitation | Why | Workaround |
|---|---|---|
| **Public targets only** | The automatic `GITHUB_TOKEN` cannot read private repositories of other accounts. | Add a fine-grained token as a secret and pass it to the build (not supported out of the box yet). |
| **Dashboards are public** | GitHub Pages of a public repository are public; Pages on private repositories needs a paid plan. | Only public data is shown anyway. |
| **Pages must be enabled by hand** | A workflow token cannot turn on Pages. | One setting, see [getting-started.md](getting-started.md). |
| **History is capped** | `limits.commits`, `limits.pulls`, `limits.issues` keep builds within minutes. Files older than the analyzed history show no creator. | Raise the limits in the config. |
| **Authors GitHub cannot link** keep their git name, and one person whose emails and names have nothing in common may appear twice; two people with the same git name are merged | Git only records a name and an email ([decision 21](decisions.md)). | Link the email to the GitHub account. |
| **Detection is heuristic** | It reads paths and manifests, not the code. | Set `projectType`, pick sections by hand. |
| **Uses of a file** (hotspots) are estimated from imports and class names; Go has none | No code is parsed ([decision 18](decisions.md)). | — |
| **Badges count lines added**, not who owns each line today | `git blame` on every file would take minutes. | — |
| **Badges about reviews** are missing without a token, and read 50 reviews per pull request | Only GraphQL gives them in bulk. | Nothing to do on GitHub: the build has a token. |
| **Letters of the badges** (Banana, Hissss…) are left out over 4 million lines added | The whole history of the code is read once. | — |
| **Links of a data model** are guessed from types and names | No code is executed or fully parsed. | — |
| **Review effort** knows the size and place of a change, not its difficulty | It is computed from the diff ([decision 19](decisions.md)). | The tooltip gives its numbers. |
| **Reasons of the detection and error messages of the build** are in English in every language | They come from the build. | — |
| **Regex readers miss unusual code** (routes built dynamically, models declared indirectly) | No code is executed or fully parsed. | — |
| **Notebooks over 1 MB** (large outputs) are counted with 0 cells | Files over 1 MB are not read, for safety. | Clear outputs before committing. |
| **Profile contributions** show public contributions only, and without a token only 90 days of events | That is what the GitHub API exposes. | — |
| **Setup page** can make 60 API calls per hour per connection (shared by everyone behind the same IP address) | The page runs in the visitor's browser, without a token: anything in it would be public. | What the build or this browser has already read costs nothing. Otherwise wait for the time shown, or write the config by hand from [the examples](../examples). |
| **Snapshot metrics start at the first build** (watchers, followers…) | GitHub does not publish their past values. Lines, open issues, contributors and stars are rebuilt from history instead. | — |
| **Groups cost one clone per member** and more API calls | Each member is cloned and read. | `limits.groupRepos` (20) caps the members; lower the other limits for big organizations. |
| **The setup page takes at most 10 listed or picked repositories** | 2 anonymous API calls each, of 60 per hour. | Choose all the repositories of an account, or write the config by hand (`limits.groupRepos`, 20 by default). |
| **The most active repositories of a person** are measured on public commits, and estimated from 400 of them when there are more ("about" is shown) | GitHub's commit search gives 100 commits per call, 10 calls a minute and the first 1000 results only. It trusts the author and date written in each commit: famous names are sometimes used by others. | It only ticks the repositories: check them. |
| **Picked repositories do not change by themselves** | The list is fixed when it is saved ([decision 14](decisions.md)). | **Reconfigure**, or follow all the repositories of the account. |
| **Weeks and months are cut in UTC** | One rule for every series, whatever the time zone. | — |
| **Activity lists** the 1500 most recent merged pull requests and solved issues; older weeks only have their numbers | `data.json` stays small. | — |
| **Star dates** are read only up to 1000 stars | One API call per 100 stars. | Snapshots take over from the first build. |
