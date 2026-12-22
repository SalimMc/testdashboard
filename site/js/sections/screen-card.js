/**
 * @file Card of a screen: its status, the files of the screen and of its ViewModel (who started them, who changed them
 * last), its tests, and the issues and pull requests about it.
 */

import { fmtDate } from '../core/dates.js';
import { ago, baseName, esc } from '../core/format.js';
import { count, t } from '../core/i18n.js';
import { fileLink, itemLink, itemUrl } from '../core/links.js';
import { avatar, faces, nameOf, pill } from '../core/ui.js';
import { statusBadge } from './screen-status.js';

/**
 * Link to a pull request.
 * @param {number} n - Number.
 * @param {object} page - Page context.
 * @param {string} tone - Tone of the pill.
 * @param {string} text - Plain text.
 * @returns {string} HTML.
 */
const pullPill = (n, page, tone, text) => `<a href="${esc(itemUrl(page, { n }))}" target="_blank" rel="noopener">${pill(text, tone)}</a>`;

/**
 * Half of a card: one file.
 * @param {string} kind - "Screen", "ViewModel"…
 * @param {object | null} f - FileInfo, or null.
 * @param {object} page - Page context.
 * @returns {string} HTML.
 */
function fileBlock(kind, f, page) {
  if (!f) return `<div class="file missing">${esc(t('No {kind}', { kind: t(kind) }))}</div>`;
  const others = f.people.filter((login) => login !== f.creator);
  const history = !f.creator ? esc(t('older than the analyzed history (see limits.commits)')) : `${esc(t('Created {date}', { date: fmtDate(f.created) }))}<br>
    ${esc(count(f.lines, 'line'))}${f.inPull ? '' : ` · ${esc(count(f.commits, 'commit'))}<br>${esc(t('Last change {ago} by {name}', { ago: ago(f.lastModified), name: nameOf(f.lastAuthor, page.people) }))}`}`;
  return `<div class="file"><div class="file-kind">${esc(t(kind))}${f.inPull ? pullPill(f.inPull, page, 'warn', t('only in PR {n}', { n: `#${f.inPull}` })) : ''}</div>
    ${f.inPull ? `<span class="mono">${esc(baseName(f.path))}</span>` : fileLink(page, f.path, baseName(f.path))}
    ${f.creator ? `<div class="file-author">${avatar(f.creator, page.people)}<div><span class="muted small">${esc(t('Initial author'))}</span><b><bdi>${esc(nameOf(f.creator, page.people))}</bdi></b></div></div>` : ''}
    <p class="muted small">${history}</p>${others.length ? `<p class="muted small file-also">${esc(t('Also:'))} ${faces(others.slice(0, 8), page.people)}</p>` : ''}</div>`;
}

/**
 * Pill about the tests of a kind.
 * @param {string[]} files - Test files.
 * @param {string} yes - Text when there are some.
 * @param {string} no - Text when there is none.
 * @returns {string} HTML.
 */
const tests = (files, yes, no) => (files.length ? `<span class="pill ok" title="${esc(files.map(baseName).join(', '))}">✓ ${esc(yes)}</span>` : pill(`✗ ${no}`, 'bad'));

/**
 * The card.
 * @param {object} u - Unit.
 * @param {object} page - Page context.
 * @returns {string} HTML.
 */
export function screenCard(u, page) {
  const people = [...new Set(u.issues.flatMap((i) => i.people))];
  const planned = u.status === 'planned';
  const issues = u.issues.length ? `<details${planned ? ' open' : ''}><summary>${esc(count(u.issues.length, 'open issue'))} ${people.length ? faces(people, page.people) : `<span class="minus small">${esc(t('nobody assigned'))}</span>`}</summary>
    <ul class="list">${u.issues.map((i) => `<li>${itemLink(page, i)}</li>`).join('')}</ul></details>` : pill(t('no open issue'));
  const files = planned ? `<p class="muted small">${esc(t('Not in the code yet. First issue on {date}.', { date: fmtDate(u.asked) }))}</p>`
    : `<div class="files${u.viewModel || u.needsViewModel ? '' : ' single'}">${fileBlock(u.kind === 'ViewModel' ? 'Screen' : u.kind, u.screen, page)}${u.viewModel || u.needsViewModel ? fileBlock('ViewModel', u.viewModel, page) : ''}</div>`;
  return `<article class="unit status-${u.status}"><header><h4>${esc(u.key)}</h4>${statusBadge(u)}</header>${files}
    <footer>${issues}${planned ? '' : tests(u.tests.ui, count(u.tests.ui.length, 'UI test file'), t('no UI test')) + tests(u.tests.unit, count(u.tests.unit.length, 'unit test file'), t('no unit test'))}
      ${u.pulls.map((n) => pullPill(n, page, 'info', `PR #${n}`)).join('')}</footer></article>`;
}
