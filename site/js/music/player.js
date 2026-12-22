/**
 * @file Player of the music. It is kept in <body>, over the place a page leaves for it: pages are drawn again when new data arrives, when the
 * theme changes or when the second screen opens, and a player that is moved or drawn again would start over.
 */

import { ENDED, HOST, loadApi, PAUSED, PLAYING } from '../core/youtube.js';
import { neighbor, playlist } from './library.js';

/** How often the start of a track and the place of the player are checked (ms). */
const CHECK_MS = 500;

let current = null; // { track, state, box, player, timer }
let failed = 0; // tracks refused one after the other
const places = []; // { el, pinned }: the last one is covered
const watchers = new Set();
const tell = () => watchers.forEach((draw) => draw());

/**
 * What is played.
 * @returns {{track: object, state: 'starting'|'playing'|'paused'|'ended'|'error'} | null} Nothing when no track was picked.
 */
export const playing = () => current;

/** Puts the player over its place, to be called when the page around it has changed. */
export function cover() {
  const place = places.at(-1);
  if (!current || !place) return;
  const { left, top, width, height } = place.el.getBoundingClientRect();
  if (!width) return; // not shown yet
  const [x, y] = place.pinned ? [0, 0] : [scrollX, scrollY];
  current.box.classList.toggle('pinned', place.pinned);
  Object.assign(current.box.style, { left: `${left + x}px`, top: `${top + y}px`, width: `${width}px`, height: `${height}px` });
}

/**
 * Changes the state. A track that ends leaves its place to the next one, and so does one that YouTube refuses, until all were refused.
 * @param {string} state - New state.
 * @returns {void}
 */
function become(state) {
  if (!current || current.state === state) return;
  current.state = state;
  if (state === 'playing') failed = 0;
  if (state === 'error') failed++;
  if (state === 'ended' || (state === 'error' && failed < playlist().length)) start(neighbor(playlist(), current.track.id, 1) ?? current.track);
  else tell();
}

/** Ends the music. */
export function stop() {
  if (!current) return;
  clearInterval(current.timer);
  current.player?.destroy?.();
  current.box.remove();
  current = null;
  tell();
}

/**
 * State of a track after an event of its player. It plays when its time moves: until then YouTube loads it or shows an advertisement.
 * @param {string} state - State before.
 * @param {number} code - State of the player, as YouTube gives it.
 * @param {number} time - Time of the video (s).
 * @returns {string} State now.
 */
export function nextState(state, code, time) {
  if (code === PAUSED) return 'paused';
  if (code === ENDED) return 'ended';
  if (code === PLAYING) return time > 0 ? 'playing' : 'starting';
  return state;
}

/**
 * Takes what the player says into account, unless it is still about the track before.
 * @param {number} code - State of the player.
 * @returns {void}
 */
function hear(code) {
  const { player, track, state } = current;
  if ([ENDED, PLAYING].includes(code) && player.getVideoData?.()?.video_id !== track.id) return;
  become(nextState(state, code, player.getCurrentTime()));
}

/**
 * Makes the player of a track.
 * @param {object} track - Track.
 * @returns {Promise<void>} Resolves when the player is asked to start.
 */
async function open(track) {
  const box = Object.assign(document.createElement('div'), { className: 'music-video' });
  box.append(document.createElement('div'));
  document.body.append(box);
  const mine = { track, state: 'starting', box, player: null };
  current = mine;
  mine.timer = setInterval(() => {
    if (mine.state === 'starting' && mine.player?.getPlayerState?.() === PLAYING) hear(PLAYING);
    cover(); // nothing tells that the place moved without changing size
  }, CHECK_MS);
  tell();
  cover();
  const only = (act) => (event) => current === mine && act(event); // events of a player that was replaced
  try {
    const YT = await loadApi();
    if (current !== mine) return;
    mine.player = new YT.Player(box.firstChild, {
      host: HOST, width: '100%', height: '100%', videoId: track.id, playerVars: { autoplay: mine.state === 'paused' ? 0 : 1, playsinline: 1, rel: 0 },
      events: {
        onReady: only(({ target }) => (mine.state === 'paused' ? target.pauseVideo() : target.playVideo())), // it may have been paused in the meantime
        onStateChange: only(({ data }) => hear(data)),
        onAutoplayBlocked: only(() => become('paused')),
        onError: only(() => become('error')),
      },
    });
  } catch {
    failed = Infinity; // YouTube cannot be reached: the next track would fail too
    only(() => become('error'))();
  }
}

/**
 * Starts a track, in the same player when there is one: browsers let it go on in a tab that nobody looks at.
 * @param {object} track - Track.
 * @returns {void}
 */
function start(track) {
  if (!current?.player?.loadVideoById) {
    stop();
    open(track);
    return;
  }
  Object.assign(current, { track, state: 'starting' });
  current.player.loadVideoById(track.id);
  tell();
}

/**
 * Plays the track that was picked.
 * @param {object} track - Track (library.js).
 * @returns {void}
 */
export function play(track) {
  failed = 0;
  start(track);
}

/**
 * Goes to the next track of the playlist, or to the one before.
 * @param {number} by - 1 or -1.
 * @returns {void}
 */
export function skip(by) {
  if (current) play(neighbor(playlist(), current.track.id, by) ?? current.track);
}

/** Pauses the music, or goes on. */
export function toggle() {
  if (!current) return;
  const paused = current.state === 'paused';
  if (!current.player?.playVideo) become(paused ? 'starting' : 'paused'); // not ready yet: onReady follows this choice
  else if (paused) current.player.playVideo();
  else current.player.pauseVideo();
}

/**
 * Follows what is played.
 * @param {() => void} draw - Called when the track or its state changes.
 * @param {AbortSignal} [signal] - Ends it.
 * @returns {void}
 */
export function watchPlayer(draw, signal) {
  watchers.add(draw);
  signal?.addEventListener('abort', () => watchers.delete(draw));
}

/**
 * Gives the player a place, over the ones given before. They get it back when this one ends.
 * @param {HTMLElement} el - Place, shown when something is played.
 * @param {{pinned?: boolean, signal?: AbortSignal}} [options] - Whether the place stays there when the page scrolls, and what ends it.
 * @returns {void}
 */
export function attach(el, { pinned = false, signal } = {}) {
  const place = { el, pinned };
  places.push(place);
  const sizes = new ResizeObserver(cover);
  for (const watched of [el, el.parentElement, document.body]) sizes.observe(watched);
  window.addEventListener('resize', cover, { signal });
  signal?.addEventListener('abort', () => {
    sizes.disconnect();
    places.splice(places.indexOf(place), 1);
    queueMicrotask(cover); // once the next page is drawn
  });
}
