/**
 * @file Renderer of the "Routes & API" section (data: scripts/analyzers/repo/routes.js).
 */

import { fmtDate } from '../core/dates.js';
import { esc } from '../core/format.js';
import { count, t } from '../core/i18n.js';
import { card, kpis, person, pill, table } from '../core/ui.js';
import { fileLink } from '../core/links.js';

/** Pill color per HTTP method. */
const TONE = { GET: 'ok', POST: 'info', PUT: 'warn', PATCH: 'warn', DELETE: 'bad' };

/**
 * Rows of a file-based route table.
 * @param {object[]} routes - Pages or API routes.
 * @param {object} page - Page context.
 * @returns {string[][]} Table rows.
 */
const routeRows = (routes, page) => routes.map((r) => [`<code>${esc(r.route)}</code>`, fileLink(page, r.file), esc(r.framework), person(r.creator, page.people), fmtDate(r.created)]);

/**
 * Renders the section.
 * @param {HTMLElement} el - Section element.
 * @param {object} data - Section data.
 * @param {object} page - Page context.
 * @returns {void}
 */
export function render(el, data, page) {
  if (!data.pages.length && !data.api.length && !data.endpoints.length) {
    el.innerHTML = card(t('Routes & API'), `<p class="muted">${esc(t('No pages or API endpoints found in {files}. This section reads file-based routing (Next.js, Nuxt, SvelteKit, Remix, Astro) and route declarations (Express, Flask, FastAPI, Django, Spring, Ktor, Laravel); a plain HTML site has none. You can remove it from the settings.',
      { files: count(data.scanned, 'source file') }))}</p>`);
    return;
  }
  const cols = [{ label: t('Route') }, { label: t('File') }, { label: t('Framework') }, { label: t('Created by') }, { label: t('Created'), num: true }];
  const endpointRows = data.endpoints.map((e) => [pill(e.method, TONE[e.method] || ''), `<code>${esc(e.path)}</code>`, `${fileLink(page, e.file)}<span class="muted small">:${e.line}</span>`]);
  el.innerHTML = `
    ${kpis([[t('Pages'), data.pages.length], [t('API routes'), data.api.length], [t('Endpoints in code'), data.endpoints.length],
    ...Object.entries(data.methods).slice(0, 3).map(([m, n]) => [m, n])])}
    ${card(t('Pages'), table(cols, routeRows(data.pages, page), t('No file-based pages found.')), t('from file-based routing'))}
    ${card(t('API routes'), table(cols, routeRows(data.api, page), t('No file-based API routes found.')))}
    ${card(t('Endpoints in code'), table([{ label: t('Method') }, { label: t('Path') }, { label: t('File') }], endpointRows, t('No endpoint declarations found.')),
    `${count(data.scanned, 'source file')} · Express, Flask, FastAPI, Django, Spring, Ktor, Laravel`)}`;
}
