/**
 * @file Renderer of the "Data model" section (data: scripts/analyzers/repo/data-model.js): how the entities hold together
 * (data-diagram.js), what their fields contain, each entity, each collection and what the code does with it, and how the
 * model changed.
 */

import { barChart } from '../core/charts.js';
import { fmtDate, periodLabels, perPeriod } from '../core/dates.js';
import { shareBar } from '../core/figures.js';
import { ago, baseName, esc, fmtNum } from '../core/format.js';
import { count, later, t } from '../core/i18n.js';
import { fileLink } from '../core/links.js';
import { card, chartBox, faces, kpis, person, pill, table } from '../core/ui.js';
import { diagram, wireDiagram } from './data-diagram.js';

/** What a field contains, by its type: the first pattern that matches wins. */
const KINDS = [
  [later('Lists'), /\[\]|\b(Mutable)?(List|Set|Map|Array|Record|JSON|Jsonb?)\b|JSONField|ManyToMany|^\[/i],
  [later('Dates'), /date|time|duration|instant|interval/i], [later('Yes or no'), /bool/i],
  [later('Numbers'), /int|double|float|decimal|number|numeric|long|short|real|serial|byte/i], [later('Texts'), /string|text|char|uuid|email|url|slug|enum/i],
];
const OTHER = later('Other');

/** Operations on a collection: [key, name]. */
const OPERATIONS = [['reads', later('Reads')], ['listens', later('Live updates')], ['writes', later('Writes')], ['deletes', later('Deletions')]];

/**
 * Number of fields of each kind.
 * @param {object} data - Section data.
 * @returns {{name: string, value: number}[]} Kinds with at least one field, most fields first.
 */
export function fieldKinds({ entities, relations = [], enums = [] }) {
  const counts = new Map();
  const add = (name) => counts.set(name, (counts.get(name) || 0) + 1);
  const links = new Set(relations.map((r) => `${r.from}.${r.field}`));
  const choices = new Set(enums.map((e) => e.name));
  for (const e of entities) {
    for (const f of e.fields) {
      if (links.has(`${e.name}.${f.name}`)) add(later('Links'));
      else if (choices.has(f.type.replace(/\W/g, ''))) add(later('Choices'));
      else add(KINDS.find(([, pattern]) => pattern.test(f.type))?.[0] || OTHER);
    }
  }
  return [...counts].map(([name, value]) => ({ name: t(name), value })).sort((a, b) => b.value - a.value);
}

/**
 * Card of an entity (table, model), with its fields.
 * @param {object} e - Entity.
 * @param {object} data - Section data.
 * @param {object} page - Page context.
 * @returns {string} HTML.
 */
function entityCard(e, data, page) {
  const links = new Map((data.relations || []).filter((r) => r.from === e.name).map((r) => [r.field, r.to]));
  const collection = data.collections.find((c) => c.entity === e.name);
  const rows = e.fields.map((f) => `<li><span class="mono">${esc(f.name)}</span>${links.has(f.name) ? pill(`→ ${links.get(f.name)}`, 'info') : `<span class="muted mono">${esc(f.type)}</span>`}</li>`).join('');
  return `<article class="card entity"><header><h3>${esc(e.name)}</h3>${collection ? pill(collection.name, 'ok') : ''}${pill(e.source)}</header>
    <p class="small muted">${esc(count(e.allFields ?? e.fields.length, 'field'))}${e.created ? ` · ${esc(t('Created {date}', { date: fmtDate(e.created) }))}` : ''}${e.changed ? ` · ${esc(t('last change {when}', { when: ago(e.changed) }))}` : ''}</p>
    ${rows ? `<ul>${rows}</ul>` : `<p class="empty">${esc(t('Fields not read.'))}</p>`}<footer>${e.people?.length ? faces(e.people.slice(0, 6), page.people) : ''}${fileLink(page, e.file, baseName(e.file))}</footer></article>`;
}

/**
 * Card of a collection: what it stores, what the code does with it, where and who.
 * @param {object} c - Collection.
 * @param {number} most - Biggest number of operations of one kind, for the bars.
 * @param {object} page - Page context.
 * @returns {string} HTML.
 */
const collectionCard = (c, most, page) => `<article class="card entity"><header><h3 class="mono">${esc(c.name)}</h3>${c.entity ? pill(`→ ${c.entity}`, 'info') : ''}</header>
  <p class="small muted">${esc(`${count(c.refs, 'reference')} · ${count(c.files, 'file')}`)}</p>
  ${c.operations ? `<div class="operations">${OPERATIONS.map(([key, name]) => `<span>${esc(t(name))}</span><div class="track"><div class="fill op-${key}" style="width:${(100 * c.operations[key]) / most}%"></div></div><b>${fmtNum(c.operations[key])}</b>`).join('')}</div>` : ''}
  <footer>${c.people?.length ? faces(c.people.slice(0, 6), page.people) : ''}${(c.paths || []).slice(0, 3).map((p) => fileLink(page, p, baseName(p))).join('')}</footer></article>`;

/**
 * Renders the section.
 * @param {HTMLElement} el - Section element.
 * @param {object} data - Section data.
 * @param {object} page - Page context.
 * @returns {void}
 */
export function render(el, data, page) {
  const { entities, collections, migrations: m, relations = [], enums = [], history } = data;
  const fields = entities.reduce((n, e) => n + (e.allFields ?? e.fields.length), 0);
  const latest = m.latest.map((x) => [fileLink(page, x.file), person(x.creator, page.people), fmtDate(x.created)]);
  const most = Math.max(1, ...collections.flatMap((c) => Object.values(c.operations || {})));
  const drawing = diagram(entities, relations);
  const part = (title, note, body) => `<div class="part"><h2>${esc(title)}</h2><span class="muted small">${esc(note)}</span></div><div class="entities">${body}</div>`;
  const figures = [[t('Entities'), entities.length], [t('Fields'), fields], [t('Links'), relations.length], [t('Choices'), enums.length], [t('Collections'), collections.length], [t('Migrations'), m.count]];
  el.innerHTML = `
    ${kpis(figures.filter(([, n]) => n))}
    ${drawing ? card(t('How it holds together'), drawing, t('point at a box to see its links')) : ''}
    <div class="grid2">
      ${fields ? card(t('What the fields contain'), shareBar(fieldKinds(data), (n) => count(n, 'field'))) : ''}
      ${card(t('Technologies'), `<div class="chips">${data.technologies.map((name) => pill(name, 'info')).join('') || `<span class="muted">${esc(t('None detected.'))}</span>`}</div>
        ${enums.length ? `<h4 class="choices-title">${esc(t('Choices'))}</h4><dl class="choices">${enums.map((e) => `<dt>${fileLink(page, e.file, e.name)}</dt><dd>${e.values.map((v) => pill(v)).join('')}</dd>`).join('')}</dl>` : ''}`)}
    </div>
    ${collections.length ? part(t('Collections'), t('Firestore collections referenced in code; the bars count the calls in the files that use them'), collections.map((c) => collectionCard(c, most, page)).join('')) : ''}
    ${entities.length ? part(t('Entities'), t('every table, model or class that holds data'), entities.map((e) => entityCard(e, data, page)).join('')) : ''}
    ${history?.weeks.length ? card(perPeriod('Changes to the model'), chartBox('datamodel-history', true), t('commits that touched its files')) : ''}
    ${m.count ? `${card(perPeriod('Migrations added'), chartBox('datamodel-migrations', true))}${card(t('Latest migrations'), table([{ label: t('File') }, { label: t('Author') }, { label: t('Added'), num: true }], latest))}` : ''}
    ${!entities.length && !collections.length && !m.count ? card(t('Nothing found'), `<p class="muted">${esc(t('No schema file, model, collection or migration was recognized.'))}</p>`) : ''}`;
  if (drawing) wireDiagram(el);
  if (history?.weeks.length) barChart('datamodel-history', periodLabels(history.weeks), [{ label: t('Commits'), data: history.changes }]);
  if (m.count) barChart('datamodel-migrations', periodLabels(m.weeks), [{ label: t('Migrations'), data: m.added }]);
}
