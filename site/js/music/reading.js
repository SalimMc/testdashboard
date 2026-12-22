/**
 * @file What a source of the music plays now, read by the browser: the lives on air and the last videos of a channel, or videos given one by
 * one. The official player gives the playlists of a channel, then is asked about each video, without playing it: a live on air has no
 * length, unlike one that ended.
 */

import { CUED, openPlaylist } from '../core/youtube.js';

/** Longest wait for one video (ms). */
const ONE_MS = 4000;
/** Tries of a playlist, which sometimes comes back empty. */
const TRIES = 3;
/** A video longer than this (s) is a live that ended. */
const TOO_LONG = 86400;

/**
 * Whether something is a live on air.
 * @param {{length: number}} video - Video or track, with its length (s).
 * @returns {boolean} False for a video, or a live that ended.
 */
export const isLive = (video) => video.length === 0;

const isVideo = (video) => video.length > 0 && video.length < TOO_LONG;

/**
 * Where to look, per choice (MUSIC_MODES of js/shared/youtube-links.js): beginning of the playlist, how many of its first videos to ask about and
 * which ones to keep. Followed by the identifier of a channel without "UC", "UULV" names the playlist of its lives, and "UULF" the one of its videos
 * (not documented by YouTube), where a premiere is too, a video shown live when it comes out.
 */
const PARTS = {
  live: [{ list: 'UULF', max: 5, keep: isLive }, { list: 'UULV', max: 60, keep: isLive }],
  videos: [{ list: 'UULF', max: 30, keep: isVideo }],
  all: [{ list: 'UULF', max: 30, keep: (video) => isLive(video) || isVideo(video) }, { list: 'UULV', max: 60, keep: isLive }],
};

/**
 * Opens a player to ask about videos.
 * @param {string | null} list - Playlist, or null without any.
 * @returns {Promise<{ids: string[], refused: boolean, check: (id: string) => Promise<{title: string, length: number} | null | undefined>,
 *   close: () => void}>} Videos of the playlist, newest first (`refused` when there is no such playlist); `check` gives what the player knows of one, null when
 *   YouTube only plays it on its own site, undefined when it does not answer.
 */
async function openReader(list) {
  let asked = null;
  let answer = () => {};
  const { player, ids, refused, close } = await openPlaylist(list, {
    onError: () => answer(null),
    onStateChange: ({ data, target }) => {
      const { video_id: id, title } = target.getVideoData();
      if (asked && id === asked && data === CUED) answer({ title, length: target.getDuration() });
    },
  });
  const check = (id) => new Promise((resolve) => {
    const timer = setTimeout(resolve, ONE_MS);
    answer = (video) => {
      clearTimeout(timer);
      resolve(video);
    };
    asked = id;
    player.cueVideoById(id);
  });
  return { ids, refused, check, close };
}

/**
 * Leaves out the lives that have the title of another one: the oldest, at the end of the list, is the one that stays.
 * @param {object[]} tracks - Tracks, newest first.
 * @returns {object[]} In the same order.
 */
export const oncePerTitle = (tracks) => tracks.filter((track, i) => !isLive(track) || !tracks.slice(i + 1).some((other) => isLive(other) && other.title === track.title));

/**
 * Asks about the videos of one part.
 * @param {{list?: string, ids?: string[], max: number, keep: (video: object) => boolean}} part - Playlist or videos, how many to ask about, and which ones to keep.
 * @param {{onFound: (tracks: object[]) => void, open: typeof openReader}} options - See readSource().
 * @returns {Promise<boolean>} Whether YouTube answered about every video.
 */
async function readPart({ list = null, ids: given, max, keep }, { onFound, open }) {
  for (let i = 0; i < TRIES; i++) {
    const reader = await open(list);
    const ids = (given || reader.ids).slice(0, max);
    const tracks = [];
    let complete = true;
    try {
      for (const id of ids) {
        const video = await reader.check(id);
        if (video === undefined) complete = false;
        if (!video?.title || !keep(video)) continue;
        tracks.push({ id, title: video.title, length: video.length });
        onFound([...tracks]);
      }
    } finally {
      reader.close();
    }
    if (ids.length) return complete;
    if (reader.refused) return true; // a channel without any live has no such playlist
  }
  return false;
}

/**
 * Reads what a source plays.
 * @param {{id: string, mode: 'live'|'videos'|'all'} | {videos: string[]}} source - Channel ("UC…") and what is taken from it, or videos.
 * @param {{onFound?: (tracks: object[]) => void, open?: typeof openReader}} [options] - Called with the tracks found so far, and how the player is
 *   opened (replaced in tests).
 * @returns {Promise<{tracks: {id: string, title: string, length: number}[], complete: boolean}>} Tracks, and whether YouTube answered
 *   about all of them.
 */
export async function readSource({ id, mode, videos }, { onFound = () => {}, open = openReader } = {}) {
  const parts = videos ? [{ ids: videos, max: videos.length, keep: (video) => isLive(video) || isVideo(video) }] : PARTS[mode].map((part) => ({ ...part, list: part.list + id.slice(2) }));
  const found = parts.map(() => []);
  const all = () => oncePerTitle(found.flat());
  const answered = await Promise.all(parts.map((part, i) => readPart(part, {
    open,
    onFound: (tracks) => {
      found[i] = tracks;
      onFound(all());
    },
  })));
  return { tracks: all(), complete: answered.every(Boolean) };
}
