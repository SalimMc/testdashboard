/**
 * @file Second page of the setup, "Config of the dashboard of …": draws the page state (state.js) and changes it.
 * Each card is drawn again alone, so that typing or ticking never loses the focus elsewhere. The config follows
 * every change; saving opens GitHub's editor with it as a new file: one click on "Commit changes".
 */

import { $, esc } from '../core/format.js';
import { count, t } from '../core/i18n.js';
import { defaultTitle, pictureOf, showPicture } from '../core/identity.js';
import { CONFIG_DIR, newFileUrl } from '../shared/config.js';
import { PROJECT_TYPES, projectType } from '../shared/project-types.js';
import { displayCard, wireDisplay } from './display-card.js';
import { linkCards, wireLinkCards } from './links-card.js';
import { detectRepo, MAX_PROBED } from './probe.js';
import { reposCard, scopeCard, sectionTable } from './repos-view.js';
import { chosenConfig, chosenSettings, chosenTarget, generalSections, isPerson, maxRepos, offeredLists, profileSections, sectionRows } from './state.js';

/**
 * Section to tick.
 * @param {object} s - Section of the catalog with `on`.
 * @param {string} name - Name of the checkbox.
 * @returns {string} HTML.
 */
const cell = (s, name) => `<label class="cell"><input type="checkbox" name="${name}" value="${esc(s.id)}"${s.on ? ' checked' : ''}><span><b>${esc(t(s.title))}</b><span class="muted small">${esc(t(s.description))}</span></span></label>`;

/**
 * Cards of the general sections.
 * @param {object} state - Page state.
 * @returns {string} HTML.
 */
function sectionsView(state) {
  const sections = generalSections(state);
  const others = sections.filter((s) => !s.isRecommended);
  const d = state.detection;
  const type = d ? `<label class="type-pick">${esc(t('Project type'))} <select id="projectType">${PROJECT_TYPES.map((p) => `<option value="${p.id}"${p.id === d.type ? ' selected' : ''}>${esc(t(p.label))}</option>`).join('')}</select></label>` : '';
  const [title, note] = state.repos.length && state.scope !== 'profile' ? [t('General view'), t('Tabs that add up all the selected repositories.')] : [t('Tabs'), t('What the dashboard shows.')];
  return `<div class="card-head"><div><h3>${esc(title)}</h3><p class="muted small">${esc(note)}</p></div>${type}</div>
    <div class="cells">${sections.filter((s) => s.isRecommended).map((s) => cell(s, 'section')).join('')}</div>
    ${others.length ? `<details><summary>${esc(t('Other tabs, probably empty for this project'))}</summary><div class="cells">${others.map((s) => cell(s, 'section')).join('')}</div></details>` : ''}`;
}

/**
 * Card of the Profile page of a group made from an account.
 * @param {object} state - Page state.
 * @returns {string} HTML; empty for the other dashboards.
 */
function profileCard(state) {
  const sections = profileSections(state);
  return sections.length ? `<section class="card"><div class="card-head"><div><h3>${esc(t('Profile'))}</h3><p class="muted small">${esc(t('One tab about {name}, next to the repositories.', { name: state.account.login }))}</p></div></div>
    <div class="cells">${sections.map((s) => cell(s, 'profileSection')).join('')}</div></section>` : '';
}

/**
 * Writes the summary, the config text and the GitHub link.
 * @param {object} state - Page state.
 * @returns {void}
 */
function drawSave(state) {
  const config = chosenConfig(state);
  const text = config ? `${JSON.stringify(config, null, 2)}\n` : '';
  const repos = state.repos.length ? Math.min(state.ticked.size, maxRepos(state)) : 0;
  const tabs = generalSections(state).filter((s) => s.on).length + (profileSections(state).some((s) => s.on) ? 1 : 0);
  $('#summary').innerHTML = config
    ? `<b>${esc(state.scope === 'profile' || !repos ? defaultTitle(config.target) : count(repos, 'repository', 'repositories'))}</b><span class="muted"> · ${esc(`${count(tabs, 'tab')}. ${state.host.repo
      ? t('GitHub opens with the file ready: click “Commit changes”, and the dashboard is rebuilt in 2 to 5 minutes.') : t('Local preview: the dashboard repository is unknown, copy the file below.')}`)}</span>`
    : `<b>${esc(state.repos.length ? t('Tick at least one repository.') : t('No public repository.'))}</b>`;
  $('#output').value = text;
  const save = $('#save');
  if (config && state.host.repo) save.href = newFileUrl(state.host.repo, state.host.branch, text);
  else save.removeAttribute('href');
}

/**
 * Reads the files of repositories to know their sections, then draws the table again.
 * @param {object} state - Page state.
 * @param {string[]} repos - Repositories to read.
 * @returns {Promise<void>} Resolves when all are read.
 */
async function readSections(state, repos) {
  const { detections } = state;
  for (const repo of repos) detections.set(repo, { loading: true });
  drawTable(state);
  await Promise.all(repos.map(async (repo) => {
    detections.set(repo, await detectRepo(repo).then((detection) => ({ detection }), (err) => ({ error: err.message })));
    if (state.detections === detections && $('#table')) { // still the same links, on this page
      drawTable(state);
      drawSave(state);
    }
  }));
}

/**
 * Draws the section table.
 * @param {object} state - Page state.
 * @returns {void}
 */
function drawTable(state) {
  $('#table').innerHTML = sectionTable(sectionRows(state));
}

/**
 * Draws what depends on the ticked repositories, and reads the ones not read yet (within the anonymous API limit).
 * @param {object} state - Page state.
 * @returns {void}
 */
function drawRepos(state) {
  $('#repos').innerHTML = reposCard(state, { max: maxRepos(state), person: isPerson(state) });
  drawTable(state);
  drawSave(state);
  const missing = sectionRows(state).filter((r) => r.status === 'auto').map((r) => r.repo).slice(0, Math.max(0, MAX_PROBED - state.detections.size));
  if (missing.length) readSections(state, missing);
}

/**
 * Handles ticks and selects.
 * @param {object} state - Page state.
 * @param {HTMLInputElement | HTMLSelectElement} field - Changed field.
 * @param {{onScope: (scope: string) => void, onTop: () => void}} actions - What needs GitHub to be read (main.js).
 * @returns {void}
 */
function change(state, field, { onScope, onTop }) {
  const { name, id, value, checked } = field;
  if (name === 'scope') onScope(value);
  else if (id === 'topCount' || id === 'topDays') {
    state.top[id === 'topCount' ? 'count' : 'days'] = Number(value);
    onTop(id === 'topDays');
  } else if (name === 'member') {
    if (checked) state.ticked.add(value);
    else state.ticked.delete(value);
    drawRepos(state);
    $(`[name=member][value="${CSS.escape(value)}"]`)?.focus();
  } else if (name === 'section') {
    const on = generalSections(state).filter((s) => (s.id === value ? checked : s.on));
    state.sections = on.map((s) => s.id);
    drawSave(state);
  } else if (name === 'profileSection') {
    state.profile = profileSections(state).filter((s) => (s.id === value ? checked : s.on)).map((s) => s.id);
    drawSave(state);
  } else if (name === 'repoSection') {
    const now = sectionRows(state).find((r) => r.repo === field.dataset.repo).chosen;
    state.chosen.set(field.dataset.repo, checked ? [...now, value] : now.filter((x) => x !== value));
    drawSave(state);
  } else if (id === 'projectType') {
    state.detection = { ...state.detection, type: value, label: projectType(value).label };
    state.sections = generalSections({ ...state, saved: null, sections: null }).filter((s) => s.on).map((s) => s.id); // recommended for this type
    $('#sections').innerHTML = sectionsView(state);
    drawSave(state);
  }
}

/**
 * Handles buttons.
 * @param {object} state - Page state.
 * @param {HTMLElement} target - Clicked element.
 * @returns {void}
 */
function click(state, target) {
  if (target.id === 'toggleAll') {
    const names = state.repos.map((r) => r.repo).slice(0, state.scope === 'pick' ? maxRepos(state) : undefined);
    state.ticked = new Set(state.ticked.size >= names.length ? [] : names);
    drawRepos(state);
  } else if (target.dataset.read) readSections(state, [target.dataset.read]);
  else if (target.id === 'copy') navigator.clipboard.writeText($('#output').value).then(() => { target.textContent = t('Copied ✓'); });
}

/**
 * Draws the page and wires its events.
 * @param {HTMLElement} main - Element to fill.
 * @param {object} state - Page state, with a target.
 * @param {{onScope: (scope: string) => void, onTop: (newPeriod: boolean) => void}} actions - What needs GitHub to be read (main.js).
 * @returns {void}
 */
export function drawConfigPage(main, state, actions) {
  const target = state.account ? { kind: 'user', login: state.account.login } : chosenTarget(state) || state.target;
  const settings = chosenSettings(state);
  const several = state.repos.length > 0 && state.scope !== 'profile';
  main.innerHTML = `<div class="stack" id="config"><div class="config-title"><img src="${esc(pictureOf(target, settings))}" alt=""><h2>${esc(t('Config of the dashboard of {name}', { name: defaultTitle(target) }))}</h2></div>
    ${state.account ? scopeCard(state.scope) : ''}
    ${several ? '<section class="card" id="repos"></section>' : ''}${profileCard(state)}<section class="card" id="sections">${sectionsView(state)}</section>
    ${several ? `<section class="card"><div class="card-head"><div><h3>${esc(t('Each repository on its own'))}</h3><p class="muted small">${esc(t('Pages of the "By repository" tab. Only what was found in the code of a repository is offered.'))}</p></div></div><div id="table"></div></section>` : ''}
    ${displayCard(state.settings, { title: defaultTitle(target, settings), bots: state.scope !== 'profile' })}${linkCards(state.settings, offeredLists(state))}
    <div class="card save-bar"><span id="summary"></span><a class="btn primary" id="save" target="_blank" rel="noopener">${esc(t('Save on GitHub'))}</a></div>
    <details><summary>${esc(t('See the configuration file'))}</summary><p class="muted small">${esc(t('Saved as a new file of {folder}; the newest one is used.', { folder: `${CONFIG_DIR}/` }))}</p>
      <textarea id="output" rows="12" dir="ltr" readonly aria-label="${esc(t('Configuration file'))}"></textarea><button class="btn" id="copy" type="button">${esc(t('Copy'))}</button></details></div>`;
  showPicture(pictureOf(target, settings));
  $('#config').addEventListener('change', (e) => change(state, e.target, actions));
  $('#config').addEventListener('click', (e) => click(state, e.target));
  wireDisplay(state.settings, () => drawSave(state));
  wireLinkCards(state.settings, offeredLists(state), () => drawSave(state));
  if (several) drawRepos(state);
  else drawSave(state);
}
