/**
 * @file Renderer of the "Documents" section (data: scripts/analyzers/repo/documents.js).
 */

import { lineChart } from '../core/charts.js';
import { periodLabels } from '../core/dates.js';
import { foldRest } from '../core/fold.js';
import { ago, esc } from '../core/format.js';
import { count, t } from '../core/i18n.js';
import { fileUrl } from '../core/links.js';
import { card, chartBox, kpis, person, pill } from '../core/ui.js';

/** Words read in one minute, for the reading time. */
const READING_SPEED = 230;

/** Counted things: [key of the data, how to write a number of them]. */
const UNITS = [
  ['slides', (n) => count(n, 'slide')], ['formulas', (n) => count(n, 'formula')], ['images', (n) => count(n, 'image')], ['citations', (n) => count(n, 'citation')], ['links', (n) => count(n, 'link')],
];

/**
 * Card of a document.
 * @param {object} d - Document.
 * @param {object} page - Page context.
 * @returns {string} HTML.
 */
function documentCard(d, page) {
  const open = (path, html, attributes = '') => `<a href="${esc(fileUrl(page, path))}" target="_blank" rel="noopener" ${attributes}>${html}</a>`;
  const numbers = [...(d.words ? [count(d.words, 'word'), t('{time} to read', { time: count(Math.max(1, Math.round(d.words / READING_SPEED)), 'minute') })] : []), ...UNITS.filter(([key]) => d[key]).map(([key, say]) => say(d[key]))];
  return `<article class="card document"><header><h3>${open(d.path, `<bdi>${esc(d.title)}</bdi>`)}</h3>${d.pdf ? open(d.pdf, 'PDF', 'class="pill info"') : ''}</header><span class="mono muted small">${esc(d.path)}</span>
    <p class="muted small">${esc(numbers.join(' · '))}</p>${d.todos ? `<p>${pill(t('{n} left to do', { n: d.todos }), 'warn')}</p>` : ''}
    ${d.parts.length ? `<details><summary>${esc(count(d.parts.length, 'part'))}</summary><ol>${d.parts.map((p) => `<li>${open(p.path, `<bdi>${esc(p.title)}</bdi>`)}</li>`).join('')}</ol></details>` : ''}
    <footer>${person(d.creator, page.people)}<span class="muted small">${d.lastModified ? esc(t('changed {ago}', { ago: ago(d.lastModified) })) : ''}</span></footer></article>`;
}

/**
 * Renders the section.
 * @param {HTMLElement} el - Section element.
 * @param {object} data - Section data.
 * @param {object} page - Page context.
 * @returns {void}
 */
export function render(el, data, page) {
  const { totals, documents } = data;
  if (!documents.length) {
    el.innerHTML = card(t('Documents'), `<p class="empty">${esc(t('Nothing found in the files of the project.'))}</p>`);
    return;
  }
  const names = { slides: t('Slides'), formulas: t('Formulas'), images: t('Images'), citations: t('Citations'), links: t('Links') };
  el.innerHTML = `
    ${kpis([[t('Documents'), totals.documents], [t('Words'), totals.words], ...UNITS.filter(([key]) => totals[key]).map(([key]) => [names[key], totals[key]]), ...(totals.todos ? [[t('Left to do'), totals.todos, 'TODO, FIXME']] : [])])}
    ${data.weeks.length > 1 ? card(t('Lines written'), chartBox('documents-lines', true), t('in the documents, at the end of each period')) : ''}
    <div>${foldRest(documents, (some) => `<div class="documents">${some.map((d) => documentCard(d, page)).join('')}</div>`)}</div>`;
  if (data.weeks.length > 1) lineChart('documents-lines', periodLabels(data.weeks), [{ label: t('Lines'), data: data.lines }], { fill: true });
}
