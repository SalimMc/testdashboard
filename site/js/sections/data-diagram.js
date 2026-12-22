/**
 * @file Diagram of a data model: one box per entity with its main fields, and a curve from each field to the entity it
 * holds or names. Those that hold the others are on the left. Like the charts, it reads from left to right in every language.
 */

import { $$, esc, fmtNum } from '../core/format.js';
import { t } from '../core/i18n.js';

const [WIDTH, GAP_X, GAP_Y, HEAD, ROW, LISTED] = [196, 90, 20, 32, 19, 6];

/** Entities drawn at most, the most linked first. */
const MAX_BOXES = 40;

/**
 * Column of each entity: one more than the entities above it. An entity that names another one by its id (`task.eventId`) is
 * under it; links that go round in circles are ignored.
 * @param {string[]} names - Entities.
 * @param {{from: string, to: string, many: boolean, by: string}[]} relations - Links between them.
 * @returns {Map<string, number>} Name -> column, from 0.
 */
export function columnsOf(names, relations) {
  const above = new Map(names.map((n) => [n, new Set()]));
  for (const r of relations) {
    const [parent, child] = r.by === 'id' && !r.many ? [r.to, r.from] : [r.from, r.to];
    above.get(child)?.add(parent);
  }
  const columns = new Map();
  const visit = (name, path) => {
    if (columns.has(name)) return columns.get(name);
    const parents = [...above.get(name)].filter((p) => above.has(p) && !path.includes(p));
    const column = Math.max(-1, ...parents.map((p) => visit(p, [...path, name]))) + 1;
    columns.set(name, column);
    return column;
  };
  for (const name of names) visit(name, [name]);
  return columns;
}

/**
 * Places the boxes.
 * @param {object[]} entities - Entities.
 * @param {object[]} relations - Links.
 * @returns {{boxes: Map<string, object>, width: number, height: number}} Boxes by name: { entity, fields, x, y, height }.
 */
function layout(entities, relations) {
  const columns = columnsOf(entities.map((e) => e.name), relations);
  const links = (name) => relations.filter((r) => r.from === name || r.to === name).length;
  const bottoms = [];
  const boxes = new Map();
  for (const entity of [...entities].sort((a, b) => links(b.name) - links(a.name))) {
    const column = columns.get(entity.name);
    const linked = (f) => relations.some((r) => r.from === entity.name && r.field === f.name);
    const fields = [...entity.fields.filter(linked), ...entity.fields.filter((f) => !linked(f))].slice(0, LISTED);
    const height = HEAD + fields.length * ROW + ((entity.allFields ?? entity.fields.length) > fields.length ? ROW : 0) + 8;
    const y = bottoms[column] || 0;
    boxes.set(entity.name, { entity, fields, height, y, x: column * (WIDTH + GAP_X) });
    bottoms[column] = y + height + GAP_Y;
  }
  const tallest = Math.max(...bottoms.map((b) => b || 0)) - GAP_Y;
  for (const box of boxes.values()) box.y += (tallest - (bottoms[box.x / (WIDTH + GAP_X)] - GAP_Y)) / 2; // each column in the middle
  return { boxes, height: tallest, width: bottoms.length * (WIDTH + GAP_X) - GAP_X };
}

/**
 * Curve of a link.
 * @param {object} r - Link.
 * @param {Map<string, object>} boxes - Boxes.
 * @returns {string} SVG.
 */
function curve(r, boxes) {
  const [a, b] = [boxes.get(r.from), boxes.get(r.to)];
  const row = a.fields.findIndex((f) => f.name === r.field);
  const y1 = a.y + HEAD + (row < 0 ? a.fields.length + 0.5 : row + 0.5) * ROW;
  const y2 = b.y + HEAD / 2;
  const side = b.x > a.x ? 1 : -1; // in the same column, both ends are on the left
  const [x1, x2] = [a.x + (side > 0 ? WIDTH : 0), b.x + (b.x < a.x ? WIDTH : 0)];
  const [c1, c2] = [x1 + side * 55, x2 + (b.x < a.x ? 55 : -55)];
  return `<g class="link${r.many ? ' many' : ''}" data-from="${esc(r.from)}" data-to="${esc(r.to)}"><title>${esc(`${r.from}.${r.field} → ${r.to}`)}</title>
    <path d="M${x1} ${y1}C${c1} ${y1} ${c2} ${y2} ${x2} ${y2}"/><circle cx="${x2}" cy="${y2}" r="${r.many ? 5 : 3.5}"/></g>`;
}

/**
 * Cuts a text too long for a box.
 * @param {string} text - Text.
 * @param {number} max - Characters.
 * @returns {string} Plain text.
 */
const cut = (text, max) => (text.length > max ? `${text.slice(0, max - 1)}…` : text);

/**
 * Box of an entity.
 * @param {object} box - See layout().
 * @returns {string} SVG.
 */
function drawBox({ entity, fields, x, y, height }) {
  const rest = (entity.allFields ?? entity.fields.length) - fields.length;
  const line = (f, i) => `<text x="12" y="${HEAD + i * ROW + 14}">${esc(cut(f.name, 16))}</text><text class="type" x="${WIDTH - 12}" y="${HEAD + i * ROW + 14}">${esc(cut(f.type, 13))}</text>`;
  return `<g class="box" tabindex="0" data-name="${esc(entity.name)}" transform="translate(${x} ${y})"><title>${esc(entity.name)}</title><rect width="${WIDTH}" height="${height}" rx="10"/>
    <path class="head" d="M0 ${HEAD}V10a10 10 0 0 1 10-10H${WIDTH - 10}a10 10 0 0 1 10 10V${HEAD}Z"/><text class="name" x="12" y="21">${esc(cut(entity.name, 24))}</text>
    ${fields.map(line).join('')}${rest > 0 ? `<text class="type start" x="12" y="${HEAD + fields.length * ROW + 14}">${esc(t('{n} more', { n: fmtNum(rest) }))}</text>` : ''}</g>`;
}

/**
 * The diagram; wire it with wireDiagram().
 * @param {object[]} entities - Entities.
 * @param {object[]} relations - Links between them.
 * @returns {string} SVG; empty without links.
 */
export function diagram(entities, relations) {
  const count = (name) => relations.filter((r) => r.from === name || r.to === name).length;
  const byName = new Map(entities.map((e) => [e.name, e])); // two entities with the same name are one box
  const drawn = [...byName.values()].filter((e) => count(e.name)).sort((a, b) => count(b.name) - count(a.name)).slice(0, MAX_BOXES);
  const links = relations.filter((r) => [r.from, r.to].every((name) => drawn.some((e) => e.name === name)));
  if (!links.length) return '';
  const { boxes, width, height } = layout(drawn, links);
  return `<div class="diagram-box"><svg class="diagram" viewBox="-70 -6 ${width + 82} ${height + 12}" style="min-width:${Math.round((width + 82) * 0.8)}px;max-width:${width + 82}px" role="img" aria-label="${esc(t('Diagram'))}">
    ${links.map((r) => curve(r, boxes)).join('')}${[...boxes.values()].map(drawBox).join('')}</svg></div>`;
}

/**
 * Shows the links of the box under the pointer, or of the one that has the focus.
 * @param {HTMLElement} el - Section element.
 * @returns {void}
 */
export function wireDiagram(el) {
  const svg = el.querySelector('.diagram');
  const links = $$('.diagram .link', el).map((link) => ({ link, ends: [link.dataset.from, link.dataset.to] }));
  for (const box of $$('.diagram .box', el)) {
    const show = (on) => {
      svg.classList.toggle('focus', on);
      for (const { link, ends } of links) link.classList.toggle('on', on && ends.includes(box.dataset.name));
    };
    for (const [event, on] of [['pointerenter', true], ['pointerleave', false], ['focus', true], ['blur', false]]) box.addEventListener(event, () => show(on));
  }
}
