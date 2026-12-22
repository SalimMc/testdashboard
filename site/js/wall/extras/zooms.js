/**
 * @file Extra scenes about a single thing: a project, a course, a person or an achievement already won.
 */

import { fmtDate } from '../../core/dates.js';
import { sparkline } from '../../core/figures.js';
import { baseName, esc } from '../../core/format.js';
import { later, t } from '../../core/i18n.js';
import { typeName } from '../../core/identity.js';
import { counter } from '../../core/motion.js';
import { avatar, nameOf } from '../../core/ui.js';
import { medal } from '../../sections/achievements.js';
import { ACHIEVEMENTS } from '../../sections/awards-catalog.js';
import { dataOf } from '../owner-facts.js';
import { scene } from '../scene.js';
import { coursesOf, peopleOf, projectsOf } from './facts.js';

/** Marks of the projects, one after the other. */
const MARKS = ['🚀', '🛠️', '🧩', '🪐', '🌋', '🎛️', '🧭', '🔭'];

const icon = (text) => `<span class="wall-icon">${text}</span>`;

/**
 * Scene about one thing.
 * @param {string} title - Title.
 * @param {{mark: string, name: string, note?: string, numbers: [string, number | undefined][], weeks: number[]}} about - Mark (HTML), name, line
 *   under it, numbers with their names (those that are not known are left out) and commits per period.
 * @returns {string} HTML.
 */
const zoom = (title, { mark, name, note, numbers, weeks }) => scene(title, `<div class="wall-zoom"><header>${mark}<div><h3 dir="auto">${esc(name)}</h3>${note ? `<p class="muted">${esc(note)}</p>` : ''}</div></header>
  <dl class="wall-facts">${numbers.filter(([, n]) => n).map(([what, n]) => `<div><dt>${esc(t(what))}</dt><dd>${counter(n)}</dd></div>`).join('')}</dl>
  ${weeks.some(Boolean) ? sparkline(weeks) : ''}</div>`);

/**
 * Cards of the projects.
 * @param {object} data - data.json content.
 * @returns {{id: string, draw: () => string}[]} Cards; none for a single repository, the whole screen is about it.
 */
export function projectCards(data) {
  const projects = projectsOf(data);
  return projects.length < 2 ? [] : projects.map((p, i) => ({
    id: p.repo,
    draw: () => zoom(t('Zoom on a project'), {
      mark: icon(MARKS[i % MARKS.length]), name: baseName(p.repo), note: [p.label && typeName(p.label), p.language].filter(Boolean).join(' · '), weeks: p.weeks,
      numbers: [[later('Commits'), p.commits], [later('Lines of code'), p.lines], [later('PRs merged'), p.merged], [later('Contributors'), p.people > 1 ? p.people : 0]],
    }),
  }));
}

/**
 * Cards of the courses.
 * @param {object} data - data.json content.
 * @returns {{id: string, draw: () => string}[]} Cards.
 */
export const courseCards = (data) => coursesOf(data).map((c) => ({
  id: c.folder,
  draw: () => zoom(t('Zoom on a course'), {
    mark: icon('📚'), name: c.title, weeks: c.commits || [],
    numbers: [[later('Words'), c.words], [later('Formulas'), c.formulas], [later('Images'), c.images], [later('Chapters'), c.chapters?.length]],
  }),
}));

/**
 * Cards of the people, on a dashboard that is not about one of them.
 * @param {object} data - data.json content.
 * @param {object} page - Page context.
 * @returns {{id: string, draw: () => string}[]} Cards.
 */
export const personCards = (data, page) => peopleOf(data).map((p) => ({
  id: p.login,
  draw: () => zoom(t('Zoom on a person'), {
    mark: avatar(p.login, page.people) || icon('👤'), name: nameOf(p.login, page.people), note: p.first && t('since {date}', { date: fmtDate(p.first) }), weeks: p.weeks,
    numbers: [[later('Commits'), p.commits], [later('PRs merged'), p.prsMerged], [later('Issues solved'), p.issuesSolved], [later('Lines added'), p.add]],
  }),
}));

/**
 * Cards of the achievements already won.
 * @param {object} data - data.json content.
 * @returns {{id: string, draw: () => string}[]} Cards.
 */
export const medalCards = (data) => (dataOf(data, 'achievements')?.list || []).filter((a) => a.days[0] && ACHIEVEMENTS[a.id]).map(({ id, value, days }) => ({
  id,
  draw: () => {
    const [mark, name, rule] = ACHIEVEMENTS[id];
    const won = days.filter(Boolean);
    return scene(t('In your trophy case'), `<div class="wall-trophy">${medal(mark, won.length)}<div><h3>${esc(t(name))}</h3><p class="muted">${esc(t(rule))}</p><b class="wall-big">${counter(value)}</b><p>${esc(t('won on {date}', { date: fmtDate(won.at(-1)) }))}</p></div></div>`);
  },
}));
