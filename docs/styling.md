# Styling guide

How the look of the site is organized, and how to change it without breaking a theme, a page or a chart.

## Where things live

| File | Content |
|---|---|
| `site/css/base.css` | design tokens (colors, radius, shadow) for light and dark themes; elements shared by both pages: top bar, cards, grids, pills, buttons, scroll bars |
| `site/css/themes.css` | colors of the themes, for light and dark |
| `site/css/themes-special.css` | gallery of the settings; fonts, shapes and backgrounds of the themes that have their own |
| `site/css/themes-armor.css` | the same for Jarvis and Mark III, which share their shapes; their stronger colors on screens that go beyond sRGB |
| `site/css/motion.css` | movement: cards that appear, answers to the pointer, windows over the page |
| `site/css/wall.css`, `wall-scenes.css`, `wall-sites.css`, `wall-extras.css` | dashboard page only: second screen, its later scenes, those about other sites, and the cards between them |
| `site/css/music.css` | dashboard page only: the music: player, bar and list, on the pages and in the corner of the second screen with the timer |
| `site/css/boards.css` | dashboard page only: week navigation, pull request board, issues per person, hotspots, settings |
| `site/css/dashboard.css` | dashboard page only: tabs, KPIs, tables, people, charts, heatmap, calendar |
| `site/css/profile.css` | dashboard page only: banner of the profile, cards of the work of a person and of the projects of a group, clock of the day |
| `site/css/awards.css` | dashboard page only: medals, podium, badges; the classes `metal-0` … `metal-4` give the metal of a level |
| `site/css/screens.css` | dashboard page only: cards and timeline of the screens; the classes `status-…` give the color of a status (tokens `--s-…`) |
| `site/css/courses.css` | dashboard page only: cards of the courses |
| `site/css/special.css` | dashboard page only: components, versions, infrastructure, documents, exercises, gallery |
| `site/css/data-model.css` | dashboard page only: diagram, entities and collections of the data model |
| `site/css/setup.css` | setup page only: links, cells to tick, section table, display card |
| `site/logo.svg` | generic logo: top bar and browser tab of dashboards about repositories |
| `site/banner.svg` | banner that the builds put in the README of a dashboard repository |
| `site/js/core/identity.js` | name and picture: the GitHub picture of the profile or organization, the logo otherwise; the large picture, also of the owner of the repositories |
| `site/js/core/dates.js` | every date, hour and period label, written as `settings` asks: never format a date elsewhere |
| `site/js/core/ui.js` | HTML building blocks: `card`, `kpis`, `table`, `pill`, `person`, `barList`, `chartBox`… |
| `site/js/core/i18n.js` | languages: `t()` for a text, `count()` for a number with its word; dictionaries in `site/js/i18n/` |
| `site/js/core/metric-chart.js` | a chart per week with a switch: commits, merged PRs, lines changed |
| `site/js/core/period-chart.js` | a line chart with one point per day, from dated events |
| `site/js/core/filters.js` | the bar of filters at the top of a section, and the selectors it is made of |
| `site/js/core/fold.js` | parts that fold, remembered in the browser, and the button for all of them; long lists cut after 12 items |
| `site/js/core/choices.js`, `preferences.js` | choices drawn as segments; display preferences of the visitor |
| `site/js/core/links.js` | links to files, commits, pull requests and issues on GitHub, for repository and group dashboards (`fileLink`, `commitUrl`, `itemLink`) |
| `site/js/core/charts.js` | every chart: Chart.js defaults (grid, ticks, legend), `lineChart`, `barChart`, `doughnut`, `heatmap`, `calendar` |
| `site/js/core/figures.js` | small drawings without Chart.js: skyline, sparkline, clock of 24 hours, bar of shares, outlined icons |
| `site/js/core/tint.js` | colors taken from a picture, to tint the banner of the profile |
| `site/js/core/motion.js` | `enter()` (cards rise, numbers count up), `counter()` for such a number, `burst()` |
| `site/js/core/media.js` | buttons of what plays: their symbols, and `drawToggle()` for one that pauses |
| `site/js/core/dialog.js` | `openDialog()`: a window that grows from the element that opened it |
| `site/js/dashboard/themes.js` | list of the themes and their gallery |
| `site/js/core/theme.js` | the theme (`<html data-palette>`) and its mode, light or dark (`<html data-theme>`); the new look spreads in a circle from the button (View Transitions), or changes at once where that is not supported or motion is reduced |

## Rules

1. **Tokens only.** Colors, radius and shadow come from `var(--token)`, never raw values in rules or in
   JavaScript. A new color is a new token, defined for light (`:root`) **and** dark (both dark blocks of
   `base.css`: the system-preference one and `[data-theme="dark"]`, which must stay identical), and in every theme of
   `themes.css` unless the same value suits them all.
   The dark theme is near-black (`--bg`): cards stand out by their border, not by a lighter background.
2. **Series colors** are `--cat-1` … `--cat-8`, read by `seriesColor(i)`. Change the palette there; charts,
   legends and doughnuts follow.
3. **One building block per pattern.** A card is `card()`, a number tile is `kpis()`, a chart is
   `chartBox()` + a `core/charts.js` function. Renderers compose them and add no CSS of their own. When a
   pattern is missing, add it to `ui.js` / `charts.js` (and its CSS to `base.css` or `dashboard.css`) so every
   section can use it.
4. **Change a pattern in one place.** Restyling cards, KPIs or charts means editing the block and its CSS,
   never patching sections one by one.
5. **Chart defaults are global** (`drawChart`): grid, tick colors, integer ticks, legend hidden for a single
   series. Per-chart options are for real exceptions.
6. **Responsive**: grids collapse to one column on narrow screens (`@media` at the end of each file); check
   a phone width (375 px) after a change.
7. **Animations are short and optional**: the last rule of `motion.css` stops them all for `prefers-reduced-motion`, and JavaScript
   asks `isStill()`. They play when a page opens, never when it is only drawn again (theme, language, new data).
8. **Every text goes through `t()`**, with whole sentences and `{values}`, never pieces glued together: the order of words
   changes with the language. A text reaching `t()` through a variable is marked with `later()`. Add the translations to
   every language: `npm test` lists the missing ones.
9. **Both reading directions.** Arabic reads from right to left: use logical properties (`margin-inline-start`,
   `text-align: start`), never left and right. Names and titles from GitHub go in `<bdi>`, paths and code stay left to right,
   and arrows have the class `arrow`, which turns them. Time always runs from left to right in the charts.
10. **Check both themes and both pages** in the browser (`npm run build && npm run serve`, theme button,
   `setup.html`) before committing a visual change, and one page in Arabic.

## Adding a theme

1. Add it to `THEMES` in `site/js/dashboard/themes.js`. The name of a known palette is the same in every language; another one
   goes through `later()` and the dictionaries.
2. Add its two blocks to `site/css/themes.css`, `[data-palette="<id>"][data-theme="light"]` and `"dark"`, with the same tokens as the
   others. Put the eight `--cat-…` in an order where neighbours stay distinct, also for color-blind people.
3. Fonts, shapes and backgrounds go to `themes-special.css`, in rules starting with `:root[data-palette="<id>"]`.
   Colors beyond sRGB go in `@media (color-gamut: p3)`, written `color(display-p3 r g b)`: `css()` of
   `site/js/core/format.js` gives charts the closest plain color.
4. Run `npm test`: it checks that both modes are complete and that the texts contrast enough.

## Adding a language

1. Add it to `LANGUAGES` in `site/js/core/i18n.js` (`rtl: true` when it reads from right to left).
2. Copy `site/js/i18n/fr/` to `site/js/i18n/<id>/` and translate the values; keep the keys and the `{values}`. An entry starting
   with `#` holds one form per plural category of the language.
3. Draw its flag in `site/flags/<id>.svg` (60 × 40): the language menu shows it next to the code of the language.
4. Run `npm test`: it lists what is missing.
