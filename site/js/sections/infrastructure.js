/**
 * @file Renderer of the "Infrastructure" section (data: scripts/analyzers/repo/infrastructure.js).
 */

import { ago, esc } from '../core/format.js';
import { t } from '../core/i18n.js';
import { fileLink } from '../core/links.js';
import { barList, card, kpis, pill, table } from '../core/ui.js';

const chips = (list, tone) => (list.length ? `<div class="chips">${list.map((x) => pill(x, tone)).join('')}</div>` : '—');

/**
 * Renders the section.
 * @param {HTMLElement} el - Section element.
 * @param {object} data - Section data.
 * @param {object} page - Page context.
 * @returns {void}
 */
export function render(el, data, page) {
  const { images, services, resources, types, workflows } = data;
  const part = (list, title, columns, row, note) => (list.length ? `<div class="long">${card(title, table(columns, list.map(row)), note)}</div>` : '');
  const [name, file, ports] = [{ label: t('Name') }, { label: t('File') }, { label: t('Ports') }];
  el.innerHTML = `
    ${kpis([[t('Docker images'), images.length], [t('Services'), services.length], [t('Resources'), data.totals.resources], [t('Workflows'), workflows.length]])}
    ${images.length + services.length + resources.length + workflows.length ? '' : card(t('Infrastructure'), `<p class="empty">${esc(t('Nothing found in the files of the project.'))}</p>`)}
    ${part(services, t('Services'), [name, { label: t('Image') }, ports, file], (s) => [`<b>${esc(s.name)}</b>`, s.image ? `<span class="mono">${esc(s.image)}</span>` : pill(t('built here'), 'info'), chips(s.ports), fileLink(page, s.file)], t('started together by Compose'))}
    ${part(images, t('Docker images'), [file, { label: t('Built from') }, ports, { label: t('Last change'), num: true }], (i) => [fileLink(page, i.file), chips(i.from, 'info'), chips(i.ports), i.lastModified ? esc(ago(i.lastModified)) : '—'])}
    ${types.length ? card(t('Kinds of resources'), barList(types.map((x) => ({ name: x.type, value: x.count })))) : ''}
    ${part(resources, t('Resources'), [name, { label: t('Kind') }, { label: t('Tool') }, file], (r) => [r.name ? `<b><bdi>${esc(r.name)}</bdi></b>` : `<span class="muted">${esc(t('computed name'))}</span>`, `<span class="mono">${esc(r.type)}</span>`, pill(r.tool, 'info'), fileLink(page, r.file)])}
    ${part(workflows, t('Workflows'), [name, { label: t('Started by') }, { label: t('Jobs') }, file], (w) => [`<b><bdi>${esc(w.name || w.file.split('/').pop())}</bdi></b>`, chips(w.triggers, 'info'), chips(w.jobs), fileLink(page, w.file)], 'GitHub Actions')}`;
}
