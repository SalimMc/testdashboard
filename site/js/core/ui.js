/**
 * @file Reusable HTML pieces for the section renderers. Every function returns an HTML string; callers
 * insert it with innerHTML. Values coming from GitHub are escaped here, so renderers pass raw data, and texts of the
 * interface already translated (i18n.js).
 */

import { foldRest } from './fold.js';
import { $$, baseName, esc, fmtNum } from './format.js';
import { t } from './i18n.js';
import { counter } from './motion.js';

/**
 * A card with a title, an optional grey note and a body.
 * @param {string} title - Title (plain text).
 * @param {string} body - Body (HTML).
 * @param {string} [note] - Grey note next to the title (plain text).
 * @returns {string} HTML.
 */
export const card = (title, body, note = '') => `<div class="card"><div class="card-head"><h3>${esc(title)}</h3>${note ? `<span class="muted small">${esc(note)}</span>` : ''}</div>${body}</div>`;

/**
 * A card whose head holds controls (HTML) instead of a note.
 * @param {string} title - Title (plain text).
 * @param {string} controls - Controls (HTML), such as switcher().
 * @param {string} body - Body (HTML).
 * @returns {string} HTML.
 */
export const controlCard = (title, controls, body) => `<div class="card"><div class="card-head"><h3>${esc(title)}</h3>${controls}</div>${body}</div>`;

/**
 * A red card explaining an error.
 * @param {string} title - Title.
 * @param {string} message - Error message (plain text).
 * @returns {string} HTML.
 */
export const errorCard = (title, message) => `<div class="card error"><div class="card-head"><h3>${esc(title)}</h3></div><p>${esc(message)}</p></div>`;

/**
 * Row of KPI tiles.
 * @param {[string, string | number, string?][]} items - [label, value, subtitle]; numbers are formatted.
 * @returns {string} HTML.
 */
export const kpis = (items) => `<div class="kpis">${items.map(([label, value, sub]) => `<div class="kpi"><div class="l">${esc(label)}</div>
  <div class="v">${typeof value === 'number' ? counter(value) : esc(value)}</div>${sub ? `<div class="muted small">${esc(sub)}</div>` : ''}</div>`).join('')}</div>`;

/**
 * A table. Cells are HTML (escape data with esc() or use the helpers of this file).
 * @param {{label: string, num?: boolean}[]} columns - Headers; `num` right-aligns the column.
 * @param {string[][]} rows - Cell HTML per row.
 * @param {string} [empty] - Text when there is no row.
 * @returns {string} HTML.
 */
export function table(columns, rows, empty = t('Nothing yet.')) {
  if (!rows.length) return `<div class="empty">${esc(empty)}</div>`;
  const head = columns.map((c) => `<th class="${c.num ? 'n' : ''}">${esc(c.label)}</th>`).join('');
  const body = rows.map((r) => `<tr>${r.map((cell, i) => `<td class="${columns[i]?.num ? 'n' : ''}">${cell}</td>`).join('')}</tr>`).join('');
  return `<div class="table-box"><table class="table"><thead><tr>${head}</tr></thead><tbody>${body}</tbody></table></div>`;
}

/**
 * Link opening in a new tab.
 * @param {string} href - URL.
 * @param {string} label - Link text (plain text).
 * @returns {string} HTML.
 */
export const link = (href, label) => `<a href="${esc(href)}" target="_blank" rel="noopener">${esc(label)}</a>`;

/**
 * Picture of a person.
 * @param {string} login - Person identifier.
 * @param {Record<string, object>} people - Person records from data.json.
 * @returns {string} HTML; empty when there is no picture.
 */
export const avatar = (login, people) => (people[login]?.avatar ? `<img class="avatar" src="${esc(people[login].avatar)}" alt="" loading="lazy">` : '');

/**
 * Name of a person.
 * @param {string} login - Person identifier.
 * @param {Record<string, object>} people - Person records from data.json.
 * @returns {string} Plain text.
 */
export const nameOf = (login, people) => people[login]?.name || login;

/**
 * Picture of a person, or the first letter of their name when they have none.
 * @param {string} login - Person identifier.
 * @param {Record<string, object>} people - Person records from data.json.
 * @returns {string} HTML.
 */
export const face = (login, people) => avatar(login, people) || `<i class="avatar">${esc([...nameOf(login, people)][0])}</i>`;

/**
 * Pictures of people, side by side.
 * @param {string[]} logins - Person identifiers.
 * @param {Record<string, object>} people - Person records from data.json.
 * @returns {string} HTML.
 */
export const faces = (logins, people) => `<span class="faces">${logins.map((login) => `<span title="${esc(nameOf(login, people))}">${face(login, people)}</span>`).join('')}</span>`;

/**
 * Picture (or first letter) and name of a person, linked to their GitHub profile when known.
 * @param {string | null} login - Person identifier.
 * @param {Record<string, object>} people - Person records from data.json.
 * @returns {string} HTML.
 */
export function person(login, people = {}) {
  if (!login) return `<span class="muted">${esc(t('unknown'))}</span>`;
  const url = people[login]?.url;
  const inner = `${face(login, people)}<bdi>${esc(nameOf(login, people))}</bdi>`;
  return url ? `<a class="person" href="${esc(url)}" target="_blank" rel="noopener">${inner}</a>` : `<span class="person">${inner}</span>`;
}

/**
 * Small rounded tag.
 * @param {string} text - Tag text.
 * @param {''|'ok'|'bad'|'warn'|'info'} [tone=''] - Color.
 * @returns {string} HTML.
 */
export const pill = (text, tone = '') => `<span class="pill ${tone}">${esc(text)}</span>`;

/**
 * GitHub label with its own color.
 * @param {{name: string, color: string}} l - Label.
 * @returns {string} HTML.
 */
export const label = (l) => `<span class="label" style="color:#${esc(l.color)};border-color:#${esc(l.color)}">${esc(l.name)}</span>`;

/**
 * Tag naming the repository of a pull request, an issue or a commit, in group dashboards.
 * @param {string | undefined} repo - "owner/name"; nothing is shown without it.
 * @returns {string} HTML.
 */
export const repoTag = (repo) => (repo ? `<span class="pill info" title="${esc(repo)}"><bdi>${esc(baseName(repo))}</bdi></span>` : '');

/**
 * Lines added in green and deleted in red.
 * @param {number} add - Lines added.
 * @param {number} del - Lines deleted.
 * @returns {string} HTML.
 */
export const lineChange = (add, del) => `<span class="lines" dir="ltr"><span class="plus">+${fmtNum(add)}</span> <span class="minus">−${fmtNum(del)}</span></span>`;

/**
 * Buttons choosing what a card shows; wire them with onSwitch().
 * @param {string} name - Name of the switch, unique in the section.
 * @param {[string, string][]} options - [value, text].
 * @param {string} current - Value chosen.
 * @returns {string} HTML.
 */
export const switcher = (name, options, current) => `<div class="tabs small" data-switch="${esc(name)}">${options.map(([value, text]) => `<button type="button"
  data-value="${esc(value)}" aria-pressed="${value === current}">${esc(text)}</button>`).join('')}</div>`;

/**
 * Wires the buttons of a switcher().
 * @param {HTMLElement} el - Element holding it.
 * @param {string} name - Name of the switch.
 * @param {(value: string) => void} onChoice - Called with the value chosen.
 * @returns {void}
 */
export function onSwitch(el, name, onChoice) {
  const buttons = $$(`[data-switch="${name}"] button`, el);
  for (const button of buttons) {
    button.addEventListener('click', () => {
      buttons.forEach((b) => b.setAttribute('aria-pressed', b === button));
      onChoice(button.dataset.value);
    });
  }
}

/**
 * Horizontal bars, each a share of the biggest value; a long list is folded.
 * @param {{name: string, value: number, text?: string}[]} rows - Bars, in display order.
 * @returns {string} HTML.
 */
export function barList(rows) {
  if (!rows.length) return `<div class="empty">${esc(t('Nothing yet.'))}</div>`;
  const max = Math.max(...rows.map((r) => r.value), 1);
  return foldRest(rows, (part) => `<div class="bar-list">${part.map((r) => `<div class="row"><span class="mono" dir="auto">${esc(r.name)}</span>
    <div class="track"><div class="fill" style="width:${(r.value / max) * 100}%"></div></div><span class="muted small">${esc(r.text ?? fmtNum(r.value))}</span></div>`).join('')}</div>`);
}

/**
 * An empty canvas inside a box that gives it its height, for charts.js.
 * @param {string} id - Chart name, unique in the section.
 * @param {boolean} [short=false] - Smaller height.
 * @returns {string} HTML.
 */
export const chartBox = (id, short = false) => `<div class="chart-box${short ? ' short' : ''}"><canvas data-chart="${esc(id)}"></canvas></div>`;
