/**
 * @file Renderer of the "Overview" section (data: scripts/analyzers/repo/overview.js).
 */

import { doughnut } from '../core/charts.js';
import { fmtDate } from '../core/dates.js';
import { esc, fmtBytes, ago } from '../core/format.js';
import { later, t } from '../core/i18n.js';
import { typeName } from '../core/identity.js';
import { card, chartBox, kpis, link, pill } from '../core/ui.js';

/** Text and tone of the confidence of the detection. */
const CONFIDENCE = { high: [later('high confidence'), 'ok'], medium: [later('medium confidence'), 'warn'], low: [later('low confidence'), 'warn'] };

/**
 * Detected project type, frameworks and traits.
 * @param {object | null} d - Detection from data.json.
 * @returns {string} HTML.
 */
function detectionCard(d) {
  if (!d) return '';
  const [confidence, tone] = CONFIDENCE[d.confidence];
  const traits = [d.traits.mvvm && 'MVVM', d.traits.tests && t('Tests'), d.traits.ci && 'CI', d.traits.docker && 'Docker', ...d.traits.database].filter(Boolean);
  const forced = d.detectedType ? `<p class="muted small">${esc(t('Type set in the config (detected: {type}).', { type: d.detectedType }))}</p>` : '';
  return card(t('Project type'), `<h2>${esc(typeName(d.label))}</h2>
    <p class="muted">${pill(t(confidence), tone)} <bdi lang="en">${esc(d.reasons.join(' · '))}</bdi></p>${forced}
    <div class="chips">${[...d.frameworks.map((f) => pill(f, 'info')), ...traits.map((t) => pill(t))].join('')}</div>`);
}

/**
 * Renders the section.
 * @param {HTMLElement} el - Section element.
 * @param {object} data - Section data.
 * @param {object} page - Page context (detection, people, target…).
 * @returns {void}
 */
export function render(el, data, page) {
  const { totals } = data;
  const facts = [
    data.description && `<p dir="auto">${esc(data.description)}</p>`,
    `<p class="muted small">${esc([t('Created {date}', { date: fmtDate(data.created) }), t('last push {when}', { when: ago(data.pushed) }), t('default branch {name}', { name: data.defaultBranch }),
      data.license, data.archived && t('archived')].filter(Boolean).join(' · '))}</p>`,
    data.homepage && `<p>${link(data.homepage, data.homepage)}</p>`,
    data.topics.length && `<div class="chips">${data.topics.map((x) => pill(x)).join('')}</div>`,
  ].filter(Boolean).join('');
  el.innerHTML = `
    ${kpis([[t('Commits'), totals.commits], [t('Contributors'), totals.contributors], [t('Open pull requests'), totals.openPulls], [t('Open issues'), totals.openIssues], [t('Stars'), data.stars], [t('Files'), totals.files]])}
    <div class="grid2">${card(t('About'), facts, data.firstCommit ? t('first commit {date}', { date: fmtDate(data.firstCommit) }) : '')}${detectionCard(page.detection)}</div>
    ${card(t('Languages'), chartBox('overview-langs', true), t('by bytes, as computed by GitHub'))}`;
  const langs = data.languages.slice(0, 8);
  doughnut('overview-langs', langs.map((l) => `${l.language} (${fmtBytes(l.bytes)})`), langs.map((l) => l.bytes));
}
