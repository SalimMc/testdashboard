/**
 * @file Renderer of the "Components" section (data: scripts/analyzers/repo/components.js): how many components of each
 * kind, then the list, filtered by kind and by name.
 */

import { $, ago, esc, fmtNum } from '../core/format.js';
import { count, later, t } from '../core/i18n.js';
import { fileLink } from '../core/links.js';
import { barList, card, kpis, onSwitch, person, pill, switcher, table } from '../core/ui.js';

/** Units of what a component holds. */
const functions = (n) => count(n, 'function');
const parts = (n) => count(n, 'part');
const rules = (n) => count(n, 'rule');
const operations = (n) => count(n, 'operation');
const tests = (n) => count(n, 'test');
const references = (n) => count(n, 'reference');
const variants = (n) => count(n, 'variant');

/** Kinds of scripts/lib/component-rules.js: [name of several of them, how to write what one of them holds]. */
export const KINDS = {
  contract: [later('Contracts'), functions], interface: [later('Interfaces and libraries'), functions], circuit: [later('Circuits')], board: [later('Circuit boards')], schematic: [later('Schematics'), parts],
  rospackage: [later('ROS packages')], launch: [later('Launch files')], robot: [later('Robot models')], sketch: [later('Sketches'), functions], target: [later('Target boards')], shader: [later('Shaders')],
  grammar: [later('Grammars'), rules], theorem: [later('Theorems')], proof: [later('Proof files')], function: [later('Functions')], message: [later('Messages')], service: [later('Services'), operations],
  path: [later('API paths'), operations], package: [later('Packages')], suite: [later('Test suites'), tests], network: [later('Neural networks')], training: [later('Training scripts')], pipeline: [later('Pipelines')],
  transformation: [later('Transformations'), references], llm: [later('Language models')], prompt: [later('Prompts')], tool: [later('Tools')], command: [later('Commands')], story: [later('Stories'), variants],
  page: [later('Pages')], config: [later('Configurations')], script: [later('Scripts')],
};

const nameOfKind = (kind) => t(KINDS[kind][0]);

/**
 * What a component holds: "3 functions", "used in 2 files", "unfinished".
 * @param {object} i - Item.
 * @returns {string} HTML.
 */
function details(i) {
  const unit = KINDS[i.kind][1];
  return `${unit && i.holds != null ? `<span class="muted">${esc(unit(i.holds))}</span>` : ''}${i.uses ? `<span class="muted">${esc(t('in {files}', { files: count(i.uses, 'file') }))}</span>` : ''}${i.todo ? pill(t('unfinished'), 'warn') : ''}`;
}

/**
 * Renders the section.
 * @param {HTMLElement} el - Section element.
 * @param {object} data - Section data.
 * @param {object} page - Page context.
 * @returns {void}
 */
export function render(el, data, page) {
  const { kinds, items } = data;
  if (!kinds.length) {
    el.innerHTML = card(t('Components'), `<p class="empty">${esc(t('Nothing found in the files of the project.'))}</p>`);
    return;
  }
  const top = items.filter((i) => i.holds).sort((a, b) => b.holds - a.holds).slice(0, 8);
  el.innerHTML = `
    ${kpis(kinds.map((k) => [nameOfKind(k.kind), k.count, k.todo ? t('{n} unfinished', { n: fmtNum(k.todo) }) : '']))}
    ${top.length > 1 ? card(t('Biggest ones'), barList(top.map((i) => ({ name: i.name, value: i.holds, text: KINDS[i.kind][1](i.holds) })))) : ''}
    <div class="toolbar">${kinds.length > 1 ? switcher('components-kind', [['', t('All')], ...kinds.map((k) => [k.kind, nameOfKind(k.kind)])], '') : ''}
      <input type="search" id="components-query" placeholder="${esc(t('Find by name'))}" aria-label="${esc(t('Find by name'))}"></div>
    <div class="card long" id="components-list"></div>`;
  let kind = '';
  const draw = () => {
    const query = $('#components-query', el).value.trim().toLowerCase();
    const shown = items.filter((i) => (!kind || i.kind === kind) && (!query || `${i.name} ${i.file}`.toLowerCase().includes(query)));
    const rows = shown.map((i) => [`<b><bdi>${esc(i.name)}</bdi></b>`, ...(kinds.length > 1 ? [pill(nameOfKind(i.kind))] : []), details(i), fileLink(page, i.file), person(i.creator, page.people), i.lastModified ? esc(ago(i.lastModified)) : '—']);
    $('#components-list', el).innerHTML = table([{ label: t('Name') }, ...(kinds.length > 1 ? [{ label: t('Kind') }] : []), { label: t('Content') }, { label: t('File') }, { label: t('Created by') }, { label: t('Last change'), num: true }], rows, t('Nothing matches.'));
  };
  onSwitch(el, 'components-kind', (value) => { kind = value; draw(); });
  $('#components-query', el).addEventListener('input', draw);
  draw();
}
