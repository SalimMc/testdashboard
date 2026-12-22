/**
 * @file The music of `settings.music`: the build only finds the identifier of the channels given by their name, which the browser cannot
 * do. What they play is read by the browser (site/js/music/), since a live can end at any time.
 */

import { parseMusic } from '../../site/js/shared/youtube-links.js';
import { findChannelId } from './channels.js';

/**
 * Reads the links of the music.
 * @param {readonly string[]} links - Links of the config.
 * @param {{saved?: object[], log?: (m: string) => void, fetchImpl?: typeof fetch}} [options] - Channels the previous build found
 *   (snapshots.js), logger and test hook.
 * @returns {Promise<({url: string, video: string} | {url: string, channel: string, id: string | null, mode: string})[]>} What parseMusic()
 *   says of each link; `id` is null when YouTube never gave it.
 */
export function readMusic(links, { saved = [], log = () => {}, fetchImpl } = {}) {
  return Promise.all(links.map(async (link) => {
    const music = parseMusic(link);
    if (music.video || music.id) return music;
    const id = saved.find((c) => c.url === music.channel)?.id || await findChannelId(music.channel, fetchImpl).catch((err) => {
      log(`Music of ${music.channel}: ${err.message}`);
      return null;
    });
    return { ...music, id };
  }));
}

/**
 * Channels to write in the history file, so that the next builds do not ask again.
 * @param {object[]} [channels] - Channels followed for their videos (channels.js).
 * @param {object[]} [music] - From readMusic().
 * @returns {object[]} Those followed, then the others whose identifier had to be asked for; each one once.
 */
export function channelsToKeep(channels = [], music = []) {
  const asked = music.filter((m) => m.id && !parseMusic(m.url).id).map(({ channel: url, id }) => ({ url, id, videos: [] }));
  return [...channels, ...asked].filter(({ url }, i, all) => all.findIndex((c) => c.url === url) === i);
}
