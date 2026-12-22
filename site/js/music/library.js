/**
 * @file The playlist of the dashboard: what each link of `settings.music` plays now, one after the other. It is read from YouTube when the list
 * opens, not before; what was found the last time shows at once.
 *
 * A track: { id, title, length }, the length being in seconds, and 0 for a live on air.
 */

import { readMemory, saveMemory } from '../core/memory.js';
import { isLive, readSource } from './reading.js';

const KEY = 'dashboard-music';
/** Time during which a source is not read again (ms). */
const FRESH_MS = 5 * 60000;

let sources = []; // `music` of data.json, without the channels that were not found
let reading = null;
let silent = false;
const lists = new Map(); // link -> { tracks, at }
const watchers = new Set();
const tell = () => watchers.forEach((draw) => draw());

/**
 * Reads what was saved in the browser, where anything may have been written.
 * @param {{tracks?: unknown, at?: unknown}} [saved] - Saved value.
 * @returns {{tracks: object[], at: number}} Tracks of last time, and when all of them were read (0 when some were not).
 */
export function lastTracks({ tracks, at } = {}) {
  const known = (Array.isArray(tracks) ? tracks : []).filter((x) => /^[\w-]{11}$/.test(x?.id) && typeof x.title === 'string' && x.length >= 0);
  return { tracks: known.map(({ id, title, length }) => ({ id, title, length: Number(length) })), at: Number(at) || 0 };
}

/**
 * Tracks to show while a source is read: those found, then the others of last time. A live that started again has another identifier and the
 * same title.
 * @param {object[]} found - Tracks found so far.
 * @param {object[]} known - Tracks of last time.
 * @returns {object[]} Tracks.
 */
export const withKnown = (found, known) => [...found, ...known.filter((old) => !found.some((x) => x.id === old.id || (isLive(x) && isLive(old) && x.title === old.title)))];

/**
 * Track that comes before or after another one.
 * @param {object[]} list - Playlist.
 * @param {string} id - Track.
 * @param {number} by - 1 for the next one, -1 for the one before.
 * @returns {object | undefined} Track; after the last one comes the first, which also follows a track that left the list.
 */
export function neighbor(list, id, by) {
  const at = list.findIndex((track) => track.id === id);
  return at < 0 ? list[0] : list[(at + by + list.length) % list.length];
}

/**
 * Gives the links of the dashboard.
 * @param {object[]} [music] - `music` of data.json.
 * @returns {void}
 */
export function setSources(music = []) {
  sources = music.filter((source) => source.video || source.id);
  const memory = readMemory(KEY);
  for (const { url } of sources) if (!lists.has(url)) lists.set(url, lastTracks(memory[url]));
}

/**
 * Whether the dashboard has music.
 * @returns {boolean} False when every link was removed from the settings, or when no channel was found.
 */
export const hasMusic = () => sources.length > 0;

/**
 * The playlist, as far as it is known.
 * @returns {object[]} Tracks in the order of the links, each one once.
 */
export function playlist() {
  const all = sources.flatMap(({ url }) => lists.get(url).tracks);
  return all.filter((track, i) => all.findIndex((x) => x.id === track.id) === i);
}

/**
 * State of the reading.
 * @returns {'reading'|'silent'|'done'} "silent" when YouTube did not answer about a source.
 */
export const readingState = () => (reading ? 'reading' : silent ? 'silent' : 'done');

/**
 * Reads a group of sources together, and saves what they play.
 * @param {object} what - See readSource().
 * @param {(track: object) => string} linkOf - Link of the settings a track comes from.
 * @param {string[]} links - Links of the group.
 * @returns {Promise<void>} Resolves when it is done, also when YouTube does not answer.
 */
async function readGroup(what, linkOf, links) {
  const before = new Map(links.map((url) => [url, lists.get(url).tracks]));
  const keep = (tracks, { at, known }) => links.forEach((url) => {
    const found = tracks.filter((track) => linkOf(track) === url);
    lists.set(url, { tracks: known ? withKnown(found, before.get(url)) : found, at });
  });
  const onFound = (tracks) => {
    keep(tracks, { at: 0, known: true });
    tell();
  };
  const { tracks, complete } = await readSource(what, { onFound }).catch(() => ({ tracks: [], complete: false }));
  keep(tracks, { at: complete ? Date.now() : 0, known: !complete }); // what was not asked about may still be on air
  if (!complete && !tracks.length) silent = true;
  saveMemory(KEY, Object.fromEntries(links.map((url) => [url, lists.get(url)])), sources.map(({ url }) => url));
}

/**
 * Reads the sources that were not read a moment ago: the videos given one by one together, then each channel.
 * @returns {Promise<void>} Resolves when the playlist is up to date. One that is already being read goes on.
 */
export function refresh() {
  const old = ({ url }) => {
    const age = Date.now() - lists.get(url).at;
    return !(age >= 0 && age < FRESH_MS);
  };
  const videos = sources.filter((source) => source.video && old(source));
  const channels = sources.filter((source) => source.id && old(source));
  if (reading || !(videos.length + channels.length)) return reading ?? Promise.resolve();
  const read = async () => {
    silent = false;
    const linkOf = new Map(videos.map(({ video, url }) => [video, url]));
    if (videos.length) await readGroup({ videos: videos.map((v) => v.video) }, ({ id }) => linkOf.get(id), [...linkOf.values()]);
    for (const channel of channels) await readGroup(channel, () => channel.url, [channel.url]);
  };
  reading = read().finally(() => {
    reading = null;
    tell();
  });
  tell();
  return reading;
}

/**
 * Follows the playlist.
 * @param {() => void} draw - Called when the playlist or the state of the reading changes.
 * @param {AbortSignal} signal - Ends it.
 * @returns {void}
 */
export function watchPlaylist(draw, signal) {
  watchers.add(draw);
  signal.addEventListener('abort', () => watchers.delete(draw));
}
