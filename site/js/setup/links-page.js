/**
 * @file First page of the setup: one field per GitHub link (link-rows.js). Pure functions: HTML and checks of the links;
 * js/setup/main.js wires the events.
 */

import { esc } from '../core/format.js';
import { later, t } from '../core/i18n.js';
import { parseTarget } from '../shared/targets.js';
import { linkRows } from './link-rows.js';

/** Text shown next to a link, per kind of target. */
const KINDS = { repo: later('Repository'), user: later('Profile or organization') };

/**
 * Explains why the links cannot make one dashboard: it follows repositories, or one profile or organization.
 * @param {string[]} links - Links, empty fields left out.
 * @param {number} max - Most repositories.
 * @returns {string} Message, empty when the links are fine.
 */
export function linksProblem(links, max) {
  if (!links.length) return t('Paste at least one GitHub link.');
  const targets = links.map(parseTarget);
  const unknown = links.filter((_, i) => !targets[i]);
  if (unknown.length) return t('Not a GitHub repository, profile or organization: {links}', { links: unknown.join(', ') });
  const accounts = [...new Set(targets.filter((x) => x.kind === 'user').map((x) => x.login))];
  if (accounts.length && links.length > 1) {
    const names = accounts.join(` ${t('and')} `);
    return accounts.length === links.length
      ? t('{names} can’t share a dashboard: it follows one profile or one organization. Keep one of them, or paste repository links instead.', { names })
      : t('{names} can’t be combined with repositories. Keep only repository links, or only that profile or organization.', { names });
  }
  if (links.length > max) return t('Up to {max} repositories fit here. Remove {extra}, or follow a whole organization with its link.', { max, extra: links.length - max });
  return '';
}

/**
 * The page.
 * @param {string[]} links - One value per field (at least one).
 * @param {{max: number, problem?: string}} options - Most fields, and why the links were refused.
 * @returns {string} HTML.
 */
export function linksPage(links, { max, problem = '' }) {
  const mark = (link) => {
    if (!problem || !link.trim()) return {}; // the kinds explain why the links were refused
    const kind = parseTarget(link)?.kind;
    return { text: kind ? t(KINDS[kind]) : t('Unknown'), bad: kind !== 'repo' };
  };
  const rows = linkRows(links, { max, add: t('Add another repository'), label: (n) => t('GitHub link {n}', { n }), example: () => 'https://github.com/…', mark });
  return `<form class="links-page" id="linksForm"><div><h2>${esc(t('What should the dashboard follow?'))}</h2>
    <p class="muted">${esc(t('One organization, one profile, or up to {max} public repositories.', { max }))}</p></div>
    ${rows}
    <div class="alert" id="problem" role="alert"${problem ? '' : ' hidden'}>${esc(problem)}</div>
    <div><button class="btn primary big" type="submit">${esc(t('Analyze'))}</button></div></form>`;
}
