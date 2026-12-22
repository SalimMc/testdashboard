# Versioning and releases

Dashboard repositories call the engine with a **compatibility tag**:

```yaml
uses: SalimMc/Dashboard-maker/.github/workflows/build.yml@v1
```

`v1` is a *moving* tag: it always points to the latest release that works with the dashboards that call it. Moving it is how every
dashboard receives a new version at its next build, without any change on its side.

The tag says what a release is compatible with; the version number says how much it brings. **2.0.0** (themes, second screen,
animations) broke nothing, so `v1` points to it and no dashboard has to change.

## What may change under the same tag

| May change under `v1` | Needs a new tag, `v2` |
|---|---|
| new sections, new detection rules, new frameworks | removing or renaming a config key or a section id |
| new optional config keys | changing the meaning of an existing key |
| `data.json` (site and build ship together) | changing the inputs of the reusable workflows incompatibly |
| look and feel of the site | requiring new permissions from callers |

## Releasing

1. Develop on `main`. Dashboards never run it, so it may be broken for a while, except what new copies of the template take from it:
   `dashboard.yml`, `dashboard-refresh.yml`, `scripts/clean-copy.js` and `template/README.md`. The copies keep these workflows as they
   were on that day: a release cannot correct them.
2. When it is ready: tests pass (`npm test`), a local build of a repository and a profile works. After moving
   `v1` (step 4), check that the next run of a real dashboard succeeds: a workflow that GitHub refuses to start
   shows nothing in the engine's own tests.
3. Bump `version` in `package.json` (a new minor for features, a new major for a milestone), commit.
4. Tag the exact version and move the compatibility tag:

   ```bash
   git tag v2.1.0
   git tag -f v1
   git push origin v2.1.0
   git push -f origin v1
   ```

   Every dashboard picks the release up at its next build (two hours at most with the refresh loop).

## Starting the tag `v2`

Only for a change of the right column above.

1. In `.github/workflows/build.yml` and `refresh.yml`, change the default of `engine-ref` to `v2`.
2. Bump `CONFIG_VERSION` in `site/js/shared/config.js` if the config format changed, and accept or migrate
   version 1 files where possible.
3. Tag the release and `v2`. Update `dashboard.yml` and `dashboard-refresh.yml` to call `@v2`.

Dashboards on `@v1` keep working on the last release `v1` points to, until their owner switches.
