/**
 * @file What to take from a channel of the music: its lives, its videos or both, chosen next to its link in the Music card
 * (links-card.js). The choice is written in the link itself, whose end YouTube uses for the same thing.
 */

import { esc } from '../core/format.js';
import { later, t } from '../core/i18n.js';
import { MUSIC_MODES, parseMusic } from '../shared/youtube-links.js';

const TEXTS = { live: later('Lives'), videos: later('Videos'), all: later('All') };

/**
 * Choice of a link.
 * @param {string} link - Link, as typed.
 * @param {number} i - Position of its field.
 * @returns {string} HTML; empty when it is not a channel.
 */
export function modesHtml(link, i) {
  const { mode } = parseMusic(link) ?? {};
  if (!mode) return '';
  const options = Object.keys(MUSIC_MODES).map((id) => `<label><input type="radio" name="mode-${i}" value="${id}"${id === mode ? ' checked' : ''}><span>${esc(t(TEXTS[id]))}</span></label>`);
  return `<div class="segments link-modes" role="radiogroup" aria-label="${esc(t('What to play from this channel'))}">${options.join('')}</div>`;
}

/**
 * Link of a channel with another choice.
 * @param {string} link - Link of a channel.
 * @param {string} mode - Key of MUSIC_MODES.
 * @returns {string} Link.
 */
export const withMode = (link, mode) => parseMusic(link).channel + MUSIC_MODES[mode];
