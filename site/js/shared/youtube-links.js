/**
 * @file Links of YouTube: the channels whose new videos are followed (`settings.channels`), and what makes up the music
 * (`settings.music`). Links are typed by people and end up in URLs, so each form is checked strictly.
 * Shared between the browser and Node: standard JavaScript only.
 */

/** What is taken from a channel for the music: the tab of YouTube its link ends with says which. */
export const MUSIC_MODES = Object.freeze({ live: '/streams', videos: '/videos', all: '' });

/** Channel of the music by default. Its identifier is known, so that nothing has to be asked to YouTube to play it. */
const LOFI_GIRL = Object.freeze({ handle: 'LofiGirl', id: 'UCSJ4gkVC6NrvII8umztf0Ow' });

/** `settings.music` by default: the lives of Lofi Girl. */
export const DEFAULT_MUSIC = Object.freeze([`https://www.youtube.com/@${LOFI_GIRL.handle}${MUSIC_MODES.live}`]);

/**
 * Link without what does not matter: scheme, "www.", what follows "?" or "#", and the last slash.
 * @param {unknown} link - Link.
 * @returns {string} For example "gitlab.com/name".
 */
export const bare = (link) => String(link ?? '').trim().replace(/^https?:\/\//i, '').replace(/^www\./i, '').replace(/[?#].*$/, '').replace(/\/+$/, '');

/**
 * YouTube channel a link leads to.
 * @param {string} link - "youtube.com/@name", "youtube.com/channel/UC…" or "@name".
 * @returns {{id: string | null, handle: string | null, url: string} | null} Identifier or handle, and clean link.
 */
export function parseChannel(link) {
  let text = bare(link).replace(/^m\.youtube/i, 'youtube');
  try {
    text = decodeURIComponent(text);
  } catch {
    return null;
  }
  const id = /^youtube\.com\/channel\/(UC[\w-]{22})(?:\/\w*)?$/i.exec(text)?.[1];
  if (id) return { id, handle: null, url: `https://www.youtube.com/channel/${id}` };
  const handle = /^(?:youtube\.com\/)?@([\p{L}\p{N}._·-]{2,60})(?:\/\w*)?$/iu.exec(text)?.[1];
  return handle ? { id: null, handle, url: `https://www.youtube.com/@${handle}` } : null;
}

/**
 * Video or live a link leads to.
 * @param {string} link - "youtube.com/watch?v=…", "youtube.com/live/…", "youtu.be/…".
 * @returns {string | null} Its identifier.
 */
const videoOf = (link) => /^(?:https?:\/\/)?(?:(?:www|m|music)\.)?(?:youtube\.com\/(?:watch\?(?:[^#]*&)?v=|live\/|shorts\/|embed\/)|youtu\.be\/)([\w-]{11})(?:[/?&#]|$)/i.exec(String(link ?? '').trim())?.[1] ?? null;

/**
 * What a link adds to the music.
 * @param {string} link - Link of a video, a live or a channel.
 * @returns {{video: string, url: string} | {id: string | null, channel: string, mode: 'live'|'videos'|'all', url: string} | null} A video, or
 *   a channel: its identifier when it is known, its own link, and what is taken from it. `url` is the clean link.
 */
export function parseMusic(link) {
  const video = videoOf(link);
  if (video) return { video, url: `https://www.youtube.com/watch?v=${video}` };
  const channel = parseChannel(link);
  if (!channel) return null;
  const mode = /\/(?:streams|live)$/i.test(bare(link)) ? 'live' : /\/videos$/i.test(bare(link)) ? 'videos' : 'all';
  const id = channel.id ?? (channel.handle.toLowerCase() === LOFI_GIRL.handle.toLowerCase() ? LOFI_GIRL.id : null);
  return { id, channel: channel.url, mode, url: channel.url + MUSIC_MODES[mode] };
}
