/**
 * @file Renderer of the "Courses" section (data: scripts/analyzers/repo/courses.js): how much each course weighs, then one
 * card per course with its weeks, documents and chapters.
 */

import { fmtDate } from '../core/dates.js';
import { shareBar, sparkline } from '../core/figures.js';
import { foldRest } from '../core/fold.js';
import { $, ago, baseName, esc, fmtNum } from '../core/format.js';
import { count, t } from '../core/i18n.js';
import { fileUrl } from '../core/links.js';
import { card, faces, kpis, onSwitch, switcher } from '../core/ui.js';

/** Courses with their own color in the bar; the others are added up. */
const COLORS = 7;

const ORDERS = {
  recent: (a, b) => (b.last || 0) - (a.last || 0), size: (a, b) => b.words - a.words, name: (a, b) => a.title.localeCompare(b.title),
};

/**
 * Link to a file of the repository.
 * @param {object} page - Page context.
 * @param {string} path - File.
 * @param {string} html - Content of the link, already escaped.
 * @param {string} [attributes] - Other attributes.
 * @returns {string} HTML.
 */
const open = (page, path, html, attributes = '') => `<a href="${esc(fileUrl(page, path))}" target="_blank" rel="noopener" ${attributes}>${html}</a>`;

/**
 * One cell per week of the course: those with notes open them.
 * @param {object} course - Course.
 * @param {object} page - Page context.
 * @returns {string} HTML; empty for a course without weeks.
 */
export function weekStrip(course, page) {
  if (!course.lessons.length) return '';
  const known = new Map(course.lessons.map((l) => [l.n, l]));
  const length = Math.max(course.planned || 0, course.lessons.at(-1).n);
  const cell = (n) => {
    const lesson = known.get(n);
    const title = lesson ? `${baseName(lesson.path)}${lesson.last ? ` · ${fmtDate(lesson.last)}` : ''}` : t('no notes');
    return lesson ? open(page, lesson.path, n, `title="${esc(title)}"`) : `<span title="${esc(title)}">${n}</span>`;
  };
  return `<div class="course-part"><h4>${esc(t('Weeks with notes'))} <span class="muted" dir="ltr">${fmtNum(known.size)} / ${fmtNum(length)}</span></h4>
    <div class="weeks">${Array.from({ length }, (_, i) => cell(i + 1)).join('')}</div></div>`;
}

/**
 * Card of a course.
 * @param {object} c - Course.
 * @param {number} tone - Number of its color.
 * @param {object} page - Page context.
 * @returns {string} HTML.
 */
function courseCard(c, tone, page) {
  const numbers = [count(c.words, 'word'), count(c.lines, 'line'), c.formulas && count(c.formulas, 'formula'), c.images && count(c.images, 'image')].filter(Boolean);
  const documents = foldRest(c.documents, (some) => `<ul class="course-docs">${some.map((d) => `<li>${open(page, d.path, `<bdi>${esc(d.title)}</bdi>`, 'class="grow"')}
    ${d.pdf ? open(page, d.pdf, 'PDF', 'class="pill info"') : ''}<span class="muted small">${d.last ? esc(ago(d.last)) : ''}</span></li>`).join('')}</ul>`, 4);
  const chapters = `<details class="course-part"><summary>${esc(count(c.chapters.length, 'chapter'))}</summary><ol>${c.chapters.map((ch) => `<li>${open(page, ch.path, `<bdi>${esc(ch.title)}</bdi>`)}</li>`).join('')}</ol></details>`;
  return `<article class="card course" style="--tone:var(--cat-${tone})"><header><h3><bdi>${esc(c.title)}</bdi></h3>${c.folder ? `<span class="mono muted small">${esc(c.folder)}/</span>` : ''}</header>
    <p class="muted small">${esc(numbers.join(' · '))}</p>${sparkline(c.commits)}${weekStrip(c, page)}
    ${c.documents.length ? `<div class="course-part"><h4>${esc(t('Documents'))}</h4>${documents}</div>` : ''}${c.chapters.length ? chapters : ''}
    <footer>${faces(c.people.slice(0, 8), page.people)}<span class="muted small">${c.last ? esc(t('changed {ago}', { ago: ago(c.last) })) : ''}</span></footer></article>`;
}

/**
 * Renders the section.
 * @param {HTMLElement} el - Section element.
 * @param {object} data - Section data.
 * @param {object} page - Page context.
 * @returns {void}
 */
export function render(el, data, page) {
  if (!data.courses.length) {
    el.innerHTML = card(t('Courses'), `<p class="empty">${esc(t('Nothing yet.'))}</p>`);
    return;
  }
  const { totals } = data;
  const bySize = [...data.courses].sort(ORDERS.size);
  const tones = new Map(bySize.map((c, i) => [c.folder, Math.min(i, COLORS) + 1]));
  const rest = bySize.slice(COLORS).reduce((n, c) => n + c.words, 0);
  const parts = bySize.slice(0, COLORS).map((c) => ({ name: c.title, value: c.words }));
  el.innerHTML = `
    ${kpis([[t('Courses'), totals.courses], [t('Weeks with notes'), totals.lessons], [t('Words'), totals.words], [t('Formulas'), totals.formulas], [t('Images'), totals.images]])}
    ${data.courses.length > 1 ? card(t('Size of the courses'), shareBar(rest ? [...parts, { name: t('Other'), value: rest }] : parts, (n) => count(n, 'word')), t('words, without the LaTeX commands')) : ''}
    ${data.courses.length > 1 ? `<div class="toolbar">${switcher('courses-order', [['recent', t('Latest change')], ['size', t('Size')], ['name', t('Name')]], 'recent')}</div>` : ''}
    <div class="courses"></div>`;
  const draw = (order) => { $('.courses', el).innerHTML = [...data.courses].sort(ORDERS[order]).map((c) => courseCard(c, tones.get(c.folder), page)).join(''); };
  onSwitch(el, 'courses-order', draw);
  draw('recent');
}
