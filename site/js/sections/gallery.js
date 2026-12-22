/**
 * @file Renderer of the "Gallery" section (data: scripts/analyzers/repo/gallery.js): pictures to look at, audio to play,
 * and lists of the other files.
 */

import { foldRest } from '../core/fold.js';
import { ago, baseName, esc, fmtBytes, fmtNum } from '../core/format.js';
import { count, later, t } from '../core/i18n.js';
import { fileLink, fileUrl, rawUrl } from '../core/links.js';
import { card, kpis, person, table } from '../core/ui.js';

const NAMES = { images: later('Images'), audio: later('Audio'), scores: later('Scores'), models: later('3D models'), fonts: later('Fonts'), tables: later('Data tables') };

/** Pictures and sounds a browser can open. */
const VISIBLE = /\.(png|jpe?g|gif|webp|svg|avif|bmp)$/i;
const PLAYABLE = /\.(mp3|m4a|wav|ogg|opus|flac)$/i;

const picture = (f, page) => `<a class="picture" href="${esc(fileUrl(page, f.path))}" target="_blank" rel="noopener" title="${esc(`${f.path} · ${fmtBytes(f.bytes)}`)}">
  <img src="${esc(rawUrl(page, f.path))}" alt="" loading="lazy"><span><bdi>${esc(baseName(f.path))}</bdi></span></a>`;

const sound = (f, page) => `<li><div class="grow">${fileLink(page, f.path)}</div><audio controls preload="none" src="${esc(rawUrl(page, f.path))}"></audio><span class="muted small">${fmtBytes(f.bytes)}</span></li>`;

/**
 * Table of files; those of a dataset also have their rows and columns.
 * @param {object[]} files - Files.
 * @param {object} page - Page context.
 * @returns {string} HTML.
 */
function list(files, page) {
  const data = files.some((f) => f.rows != null);
  const columns = (f) => (f.columns ? `<div class="chips wide">${f.columns.map((c) => `<span class="pill"><bdi>${esc(c)}</bdi></span>`).join('')}${f.known > f.columns.length ? `<span class="muted small">+${fmtNum(f.known - f.columns.length)}</span>` : ''}</div>` : '—');
  const rows = files.map((f) => [fileLink(page, f.path), ...(data ? [f.rows == null ? '—' : fmtNum(f.rows), columns(f)] : []), fmtBytes(f.bytes), person(f.creator, page.people), f.lastModified ? esc(ago(f.lastModified)) : '—']);
  return table([{ label: t('File') }, ...(data ? [{ label: t('Rows'), num: true }, { label: t('Columns') }] : []), { label: t('Size'), num: true }, { label: t('Created by') }, { label: t('Last change'), num: true }], rows);
}

/**
 * Renders the section.
 * @param {HTMLElement} el - Section element.
 * @param {object} data - Section data.
 * @param {object} page - Page context.
 * @returns {void}
 */
export function render(el, data, page) {
  if (!data.groups.length) {
    el.innerHTML = card(t('Gallery'), `<p class="empty">${esc(t('Nothing found in the files of the project.'))}</p>`);
    return;
  }
  const body = ({ id, items }) => {
    const shown = items.filter((f) => (id === 'images' ? VISIBLE : PLAYABLE).test(f.path) && ['images', 'audio'].includes(id));
    const others = items.filter((f) => !shown.includes(f));
    const open = id === 'images' ? foldRest(shown, (some) => `<div class="pictures">${some.map((f) => picture(f, page)).join('')}</div>`, 24) : foldRest(shown, (some) => `<ul class="list sounds">${some.map((f) => sound(f, page)).join('')}</ul>`);
    return `${shown.length ? open : ''}${others.length ? `<div class="long">${list(others, page)}</div>` : ''}`;
  };
  el.innerHTML = `${kpis(data.groups.map((g) => [t(NAMES[g.id]), g.files, fmtBytes(g.bytes)]))}
    ${data.groups.map((g) => card(t(NAMES[g.id]), body(g), [g.formats.slice(0, 5).map((f) => `${f.format} ${fmtNum(f.files)}`).join(' · '), g.files > g.items.length ? t('the latest {files}', { files: count(g.items.length, 'file') }) : ''].filter(Boolean).join(' · '))).join('')}`;
}
