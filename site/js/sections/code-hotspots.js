/**
 * @file "Hotspots" card of the Code section (score: scripts/lib/hotspots.js).
 */

import { ago, baseName, esc, fmtNum } from '../core/format.js';
import { count, t } from '../core/i18n.js';
import { fileLink, fileLocation } from '../core/links.js';
import { controlCard, face, nameOf, pill, repoTag } from '../core/ui.js';

/** Files shown before the visitor asks for all of them. */
const LISTED = 15;

/** Share of the lines from which a file depends on one person. */
const ONE_OWNER = 80;

/**
 * Who knows the file: its main author and how many others there are (a click lists them), then how exposed it is.
 * @param {object} h - Hotspot.
 * @param {object} page - Page context.
 * @param {boolean} solo - Whether the whole project has one author: depending on them is then no news.
 * @returns {string} HTML of two cells.
 */
function owners(h, page, solo) {
  const [main] = h.owners;
  if (!main) return '<td></td><td></td>';
  const risk = !solo && main.share >= ONE_OWNER;
  const name = ({ login, share }, more = '') => `<span class="person">${face(login, page.people)}<bdi>${esc(nameOf(login, page.people))}</bdi> <b>${share}%</b>${more}</span>`;
  const others = h.owners.slice(1);
  const hiddenOnes = h.authors - h.owners.length;
  const list = `${others.map((o) => `<li>${name(o)}</li>`).join('')}${hiddenOnes > 0 ? `<li class="muted small">${esc(t('{n} more', { n: fmtNum(hiddenOnes) }))}</li>` : ''}`;
  return `<td>${others.length ? `<details class="owners"><summary title="${esc(t('Show every author'))}">${name(main, ` <span class="muted">+${h.authors - 1}</span>`)}</summary><ul>${list}</ul></details>` : name(main)}</td>
    <td>${risk ? `<span title="${esc(t('One person wrote at least {n}% of it', { n: ONE_OWNER }))}">${pill(t('bus factor 1'), 'warn')}</span>` : pill(count(h.authors, 'author'))}</td>`;
}

/**
 * Table row of a hotspot.
 * @param {object} h - Hotspot.
 * @param {number} i - Rank, from 0.
 * @param {object} page - Page context.
 * @param {boolean} solo - See owners().
 * @returns {string} HTML.
 */
function row(h, i, page, solo) {
  const { repo, rel } = fileLocation(page, h.path);
  const folder = rel.split('/').slice(0, -1).slice(-3).join('/');
  const facts = [h.uses == null ? '' : t('used by {files}', { files: count(h.uses, 'file') }), t('activity {n}', { n: fmtNum(h.activity) }), count(h.lines, 'line')];
  return `<tr><td class="rank">${i + 1}</td>
    <td>${fileLink(page, h.path, baseName(rel))} ${page.target.kind === 'group' ? repoTag(repo) : ''}<div class="muted small path">${esc(folder || '/')}</div></td>
    <td><div class="score"><b>${h.score}</b><div class="track"><div class="fill" style="width:${h.score}%"></div></div></div></td>
    <td class="muted small">${esc(facts.filter(Boolean).join(' · '))}<br>${esc(t('last change {when}', { when: ago(h.last) }))}</td>${owners(h, page, solo)}</tr>`;
}

/**
 * The card; wire it with wireHotspots().
 * @returns {string} HTML.
 */
export const hotspotCard = () => controlCard(t('Hotspots'), `<label class="check"><input type="checkbox" id="hot-tests"> ${esc(t('Include tests'))}</label>`,
  `<p class="muted small">${esc(t('Score out of 100 = 45% recent activity (each change counts for its size, and half as much every 30 days) + 30% files that use it + 25% size in lines. Each criterion is the rank of the file among the others. The files at the top are central, changing now and big: a bug there spreads, so they deserve the most care in review.'))}</p>
  <div class="table-box"><table class="table hotspots"><tbody id="hot-rows"></tbody></table></div>
  <button type="button" class="btn" id="hot-all" hidden></button>`);

/**
 * Fills the card and wires its checkbox and its button.
 * @param {HTMLElement} el - Section element.
 * @param {object[]} hotspots - Files, highest score first.
 * @param {object} page - Page context.
 * @returns {void}
 */
export function wireHotspots(el, hotspots, page) {
  const solo = hotspots.every((h) => h.authors <= 1);
  const tests = el.querySelector('#hot-tests');
  const more = el.querySelector('#hot-all');
  let all = false;
  const draw = () => {
    const files = hotspots.filter((h) => tests.checked || !h.test);
    const shown = all ? files : files.slice(0, LISTED);
    more.hidden = files.length <= LISTED;
    more.textContent = all ? t('Show less') : t('Show all {n} files', { n: fmtNum(files.length) });
    el.querySelector('#hot-rows').innerHTML = shown.map((h, i) => row(h, i, page, solo)).join('') || `<tr><td class="empty">${esc(t('Nothing yet.'))}</td></tr>`;
  };
  tests.addEventListener('change', draw);
  more.addEventListener('click', () => {
    all = !all;
    draw();
  });
  draw();
}
