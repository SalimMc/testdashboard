/**
 * @file Puts together the videos read during the build (scripts/lib/channels.js), which have the right dates, and those the
 * browser found since. Pure functions.
 *
 * A video: { id, title, channel, time?, seen? }, `time` being its date (ISO) and `seen` when the browser found it.
 */

/** Most videos of one channel, so that it does not hide the others. */
export const MAX_PER_CHANNEL = 4;
/** A video found less than this after the previous reading has just come out (ms). */
const JUST_OUT = 30 * 60000;

/** Moment a video is sorted by. */
const momentOf = (video) => Date.parse(video.time || video.seen) || 0;

/**
 * Videos that came out since a list was read.
 * @param {string[]} known - Videos of the list, newest first.
 * @param {string[]} ids - Videos now, newest first.
 * @returns {string[]} Those before the first known one; nothing without a known one, since the two lists cannot be compared.
 */
export const newIds = (known, ids) => ids.slice(0, Math.max(0, ids.findIndex((id) => known.includes(id))));

/**
 * Dates a video that was just found.
 * @param {object} video - Video.
 * @param {number | undefined} before - Time of the previous reading (ms).
 * @param {number} now - Time (ms).
 * @returns {object} The video, with its date when it cannot be far from now.
 */
export function dated(video, before, now) {
  const time = new Date(now).toISOString();
  return video.time ? video : now - (before || 0) < JUST_OUT ? { ...video, time } : { ...video, seen: time };
}

/**
 * Videos to show.
 * @param {{id: string | null, name: string, videos: object[]}[]} channels - `channels` of data.json.
 * @param {Record<string, {ids: string[], videos: object[]}>} memory - What the browser remembers, per channel.
 * @returns {object[]} Newest first, each one once; those without any date come last, in the order of their channel.
 */
export function shownVideos(channels, memory) {
  const all = channels.flatMap(({ id, name, videos }) => {
    const { ids = [], videos: found = [] } = memory[id] || {};
    const place = (v) => ids.indexOf(v.id) + 1 || Infinity;
    const known = new Map([...found, ...videos].map((v) => [v.id, { ...v, channel: v.channel || name }]));
    return [...known.values()].sort((a, b) => momentOf(b) - momentOf(a) || place(a) - place(b) || 0).slice(0, MAX_PER_CHANNEL);
  });
  return all.sort((a, b) => momentOf(b) - momentOf(a));
}

/**
 * Whether a video is recent.
 * @param {object} video - Video.
 * @param {number} now - Time (ms).
 * @returns {boolean} True during one day.
 */
export const isRecent = (video, now) => now - momentOf(video) < 86400000;
