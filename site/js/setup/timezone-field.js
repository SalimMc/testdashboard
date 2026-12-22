/**
 * @file Time zone field of the config page: a text field that searches while typing (timezones.js) and a list to
 * choose from, with the mouse or with the arrow keys, Enter and Escape.
 */

import { $, esc } from '../core/format.js';
import { t } from '../core/i18n.js';
import { searchZones, zoneName, zoneOffset } from './timezones.js';

/**
 * Text of the field when it is not being searched.
 * @param {string} zone - IANA name.
 * @returns {string} "Europe/Paris (UTC+1)".
 */
const shown = (zone) => `${zoneName(zone)} (${zoneOffset(zone)})`;

/**
 * HTML of the field.
 * @param {string} zone - Current zone.
 * @returns {string} HTML.
 */
export const timezoneField = (zone) => `<div class="combo" id="zone"><input type="text" id="timezone" role="combobox" aria-expanded="false" aria-controls="zoneList"
  aria-autocomplete="list" autocomplete="off" spellcheck="false" placeholder="${esc(t('City, country or UTC+2'))}" value="${esc(shown(zone))}">
  <div class="combo-list" id="zoneList" role="listbox" hidden></div></div>`;

/**
 * Wires the field.
 * @param {string} current - Current zone.
 * @param {(zone: string) => void} onPick - Called with the chosen zone.
 * @returns {void}
 */
export function wireTimezone(current, onPick) {
  const input = $('#timezone');
  const list = $('#zoneList');
  let zone = current;
  let found = [];
  let active = 0;

  const mark = () => [...list.querySelectorAll('[role=option]')].forEach((o, i) => {
    o.setAttribute('aria-selected', String(i === active));
    if (i === active) o.scrollIntoView({ block: 'nearest' });
  });
  const search = (query) => {
    found = searchZones(query);
    active = 0;
    list.innerHTML = found.map((z, i) => `<div class="combo-option" role="option" data-i="${i}"><span>${esc(zoneName(z.zone))}</span><span class="muted">${esc(z.offset)}</span></div>`).join('')
      || `<p class="muted">${esc(t('No time zone found.'))}</p>`;
    list.hidden = false;
    input.setAttribute('aria-expanded', 'true');
    mark();
  };
  const close = (picked) => {
    if (picked) onPick(zone = picked);
    list.hidden = true;
    input.setAttribute('aria-expanded', 'false');
    input.value = shown(zone);
  };

  input.addEventListener('focus', () => {
    input.value = '';
    search('');
  });
  input.addEventListener('input', () => search(input.value));
  input.addEventListener('blur', () => close());
  input.addEventListener('keydown', (e) => {
    const step = { ArrowDown: 1, ArrowUp: -1 }[e.key];
    if (step) {
      e.preventDefault();
      active = Math.max(0, Math.min(found.length - 1, active + step));
      mark();
    } else if (e.key === 'Enter' || e.key === 'Escape') {
      e.preventDefault();
      if (!list.hidden) close(e.key === 'Enter' ? found[active]?.zone : null);
      input.blur();
    }
  });
  list.addEventListener('mousedown', (e) => {
    e.preventDefault(); // keeps the focus in the field: blur would close the list before the click
    const option = e.target.closest('[role=option]');
    if (!option) return;
    close(found[option.dataset.i].zone);
    input.blur();
  });
}
