/**
 * @file Scene of the new videos of the YouTube channels a person follows.
 */

import { ago, esc } from '../../core/format.js';
import { t } from '../../core/i18n.js';
import { thumbnail } from '../../core/youtube.js';
import { scene } from '../scene.js';
import { isRecent } from './list.js';

const MAX_VIDEOS = 6;

/**
 * Card of a video: a click opens it on YouTube.
 * @param {object} video - See list.js.
 * @param {number} i - Position.
 * @returns {string} HTML.
 */
function videoCard(video, i) {
  const { id, title, channel, time } = video;
  const mark = isRecent(video, Date.now()) ? `<b>${esc(t('New'))}</b>` : '';
  return `<li style="--i:${i}"><a href="https://www.youtube.com/watch?v=${esc(id)}" target="_blank" rel="noopener"><span class="video-picture"><img src="${esc(thumbnail(id))}" alt="">${mark}</span><strong dir="auto">${esc(title)}</strong></a>
    <span class="muted"><bdi>${esc(channel)}</bdi>${time ? ` · ${esc(ago(time))}` : ''}</span></li>`;
}

/**
 * The scene.
 * @param {{videos: {list: object[]} | null}} facts - Facts (facts.js).
 * @returns {string} HTML; empty without videos.
 */
export function videos({ videos: known }) {
  const list = (known?.list || []).slice(0, MAX_VIDEOS);
  return list.length ? scene(t('New videos'), `<ul class="wall-videos" data-n="${list.length}">${list.map(videoCard).join('')}</ul>`) : '';
}
