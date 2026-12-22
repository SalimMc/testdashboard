/**
 * @file Renderer of the "Versions" section (data: scripts/analyzers/repo/package.js): the versions published, and what each
 * manifest says: commands, permissions, dependencies.
 */

import { fmtDate } from '../core/dates.js';
import { foldRest } from '../core/fold.js';
import { $, ago, esc, fmtNum } from '../core/format.js';
import { count, t } from '../core/i18n.js';
import { fileLink } from '../core/links.js';
import { card, kpis, link, pill } from '../core/ui.js';

/**
 * One line per version.
 * @param {object} data - Section data.
 * @returns {string} HTML.
 */
function versions(data) {
  if (!data.versions.length) return `<p class="empty">${esc(t('No version published yet.'))}</p>`;
  const most = Math.max(...data.versions.map((v) => v.downloads || 0));
  const row = (v, i) => `<li${i ? '' : ' class="latest-version"'}><span class="version-dot"></span><div class="grow">${link(v.url, v.tag)}${v.name === v.tag ? '' : ` <span class="muted"><bdi>${esc(v.name)}</bdi></span>`}${i ? '' : pill(t('latest'), 'ok')}${v.prerelease ? pill(t('pre-release'), 'warn') : ''}
    ${most ? `<div class="track"><div class="fill" style="width:${((v.downloads / most) * 100).toFixed(1)}%"></div></div>` : ''}</div>
    ${most ? `<span class="muted small">${esc(count(v.downloads, 'download'))}</span>` : ''}<span class="muted small">${esc(fmtDate(v.time))}</span></li>`;
  return foldRest(data.versions, (some, from) => `<ol class="versions">${some.map((v, i) => row(v, from + i)).join('')}</ol>`, 8);
}

/**
 * Card of a manifest.
 * @param {object} m - Manifest.
 * @param {object} page - Page context.
 * @returns {string} HTML.
 */
function manifest(m, page) {
  const chips = (title, list) => (list.length ? `<h4>${esc(title)} <span class="muted">${fmtNum(list.length)}</span></h4>${foldRest(list, (some) => `<div class="chips">${some.map((x) => `<span class="pill"><bdi>${esc(x)}</bdi></span>`).join('')}</div>`)}` : '');
  const dependencies = (dev) => m.dependencies.filter((d) => d.dev === dev).map((d) => `${d.name}${d.version ? ` ${d.version}` : ''}`);
  return `<article class="card manifest"><div class="card-head"><h3><bdi>${esc(m.name || m.path)}</bdi> ${m.version ? pill(m.version, 'info') : ''}</h3>${m.license ? `<span class="muted small">${esc(m.license)}</span>` : ''}</div>
    ${fileLink(page, m.path)}${chips(t('Commands'), m.commands)}${chips(t('Permissions and inputs'), m.permissions)}${chips(t('Dependencies'), dependencies(false))}${chips(t('Development dependencies'), dependencies(true))}</article>`;
}

/**
 * Renders the section.
 * @param {HTMLElement} el - Section element.
 * @param {object} data - Section data.
 * @param {object} page - Page context.
 * @returns {void}
 */
export function render(el, data, page) {
  const [latest] = data.versions;
  const direct = data.manifests.reduce((n, m) => n + m.dependencies.filter((d) => !d.dev).length, 0);
  el.innerHTML = `
    ${kpis([[t('Latest version'), latest ? latest.tag : '—', latest ? ago(latest.time) : ''], [t('Versions'), data.total, data.medianDays == null ? '' : t('one every {days}', { days: count(data.medianDays, 'day') })],
    ...(data.downloads ? [[t('Downloads'), data.downloads, t('of the files of the releases')]] : []), ...(latest ? [[t('Commits waiting'), data.waiting, t('since the latest version')]] : []), [t('Dependencies'), direct]])}
    ${card(t('Versions'), versions(data), data.releases ? t('GitHub releases') : data.total ? t('git tags') : '')}
    <div class="manifests">${data.manifests.map((m) => manifest(m, page)).join('')}</div>`;
  if (!data.manifests.length) $('.manifests', el).remove();
}
