/**
 * @file Follows the YouTube channels of a person while the second screen is open, one per minute at most. The build gives their last
 * videos (scripts/lib/channels.js); the new ones are found here.
 */

import { t } from '../../core/i18n.js';
import { readMemory, saveMemory } from '../../core/memory.js';
import { thumbnail } from '../../core/youtube.js';
import { getJson } from '../accounts/read.js';
import { everyMinute } from '../loop.js';
import { dated, MAX_PER_CHANNEL, newIds, shownVideos } from './list.js';
import { readChannel } from './player.js';

const KEY = 'dashboard-videos';
/** A channel is not read more often than this (ms). */
const PACE = 5 * 60000;

/**
 * Follows the channels until the page closes.
 * @param {{channels: object[], list: object[]}} videos - Channels of the build and videos to show (facts.js), kept up to date.
 * @param {{signal: AbortSignal, onChange: () => void, announce: (news: object) => void}} options - See followAccounts().
 * @returns {void}
 */
export function followVideos(videos, { signal, onChange, announce }) {
  const channels = videos.channels.filter((c) => c.id);
  if (!channels.length) return;
  const tried = {}; // last try per channel, also when it failed
  const show = () => {
    const before = JSON.stringify(videos.list);
    videos.list = shownVideos(videos.channels, readMemory(KEY));
    if (JSON.stringify(videos.list) !== before) onChange();
  };
  const details = async (id) => {
    const { title, author_name: channel } = await getJson(`https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(`https://www.youtube.com/watch?v=${id}`)}`, signal);
    return { id, title, channel };
  };

  const read = async (channel, before) => {
    const now = await readChannel(channel.id, before?.list);
    if (!now || signal.aborted) return;
    const known = [...channel.videos, ...(before?.videos || [])];
    const fresh = newIds([...(before?.ids || []), ...channel.videos.map((v) => v.id)], now.ids);
    const found = [];
    for (const id of now.ids.slice(0, MAX_PER_CHANNEL)) {
      const video = known.find((v) => v.id === id) || await details(id).catch(() => null); // a private one has no details
      if (video) found.push(fresh.includes(id) ? dated(video, before?.at, Date.now()) : video);
    }
    if (signal.aborted) return;
    saveMemory(KEY, { [channel.id]: { at: Date.now(), ...now, videos: found } }, channels.map((c) => c.id));
    show();
    if (!before) return; // first reading: nothing is new
    for (const { id, title, channel: name } of found.filter((v) => fresh.includes(v.id))) {
      announce({ icon: '📺', label: t('New video by {name}', { name: name || channel.name }), title, picture: thumbnail(id), symbols: ['📺', '✨', '🎬'] });
    }
  };

  everyMinute(async () => {
    show();
    const memory = readMemory(KEY);
    const last = ({ id }) => Math.max(memory[id]?.at || 0, tried[id] || 0);
    const [channel] = [...channels].sort((a, b) => last(a) - last(b));
    if (Date.now() - last(channel) < PACE - 30000) return;
    tried[channel.id] = Date.now();
    await read(channel, memory[channel.id]).catch((err) => signal.aborted || console.info(`YouTube: ${err.message}`));
  }, signal);
}
