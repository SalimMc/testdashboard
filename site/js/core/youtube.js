/**
 * @file The official player of YouTube (https://developers.google.com/youtube/iframe_api_reference), for the new videos of the second screen
 * (js/wall/videos/) and the music. Its script is loaded the first time it is needed.
 */

const SCRIPT = 'https://www.youtube.com/iframe_api';
const TIMEOUT_MS = 12000;
/** Site of the players: the one that keeps no cookie before something is played. */
export const HOST = 'https://www.youtube-nocookie.com';
/** States of a player that are used (https://developers.google.com/youtube/iframe_api_reference#onStateChange). */
export const [ENDED, PLAYING, PAUSED, CUED] = [0, 1, 2, 5];

/**
 * Picture of a video.
 * @param {string} id - Video.
 * @returns {string} URL.
 */
export const thumbnail = (id) => `https://i.ytimg.com/vi/${id}/mqdefault.jpg`;

let loading;

/**
 * Loads the script of YouTube.
 * @returns {Promise<object>} Its `YT` object.
 */
export function loadApi() {
  if (window.YT?.Player) return Promise.resolve(window.YT);
  loading ||= new Promise((resolve, reject) => {
    const script = Object.assign(document.createElement('script'), { src: SCRIPT });
    const fail = () => {
      loading = null; // the next reading tries again
      script.remove();
      document.getElementById('www-widgetapi-script')?.remove(); // the second half of the script
      window.YT = undefined; // left half loaded, it would make the next try do nothing
      reject(new Error('YouTube cannot be reached'));
    };
    const timer = setTimeout(fail, TIMEOUT_MS);
    script.onerror = () => {
      clearTimeout(timer);
      fail();
    };
    window.onYouTubeIframeAPIReady = () => {
      clearTimeout(timer);
      resolve(window.YT);
    };
    document.head.append(script);
  });
  return loading;
}

/**
 * Opens a player on a playlist, or on none, without playing it: out of sight, but on the page, or it would not start. It is a new one each time, since
 * one that is used again answers with the previous playlist.
 * @param {string | null} list - Playlist.
 * @param {{signal?: AbortSignal, onStateChange?: (event: object) => void, onError?: () => void}} [options] - What ends the wait, and the events of the player.
 * @returns {Promise<{player: object, ids: string[], refused: boolean, close: () => void}>} Videos, newest first; none when YouTube does not
 *   answer, `refused` when it says that there is no such playlist. Close it at the end.
 */
export async function openPlaylist(list, { signal, onStateChange = () => {}, onError = () => {} } = {}) {
  const YT = await loadApi();
  const box = Object.assign(document.createElement('div'), { className: 'video-reader' });
  box.setAttribute('aria-hidden', 'true');
  box.append(document.createElement('div'));
  document.body.append(box);
  let player;
  const close = () => {
    player?.destroy?.();
    box.remove();
  };
  const answer = await new Promise((resolve) => {
    const end = (ids, refused = false) => {
      clearTimeout(timer);
      resolve({ ids: (ids || []).filter((id) => /^[\w-]{11}$/.test(id)), refused });
    };
    const timer = setTimeout(end, TIMEOUT_MS);
    signal?.addEventListener('abort', () => end());
    player = new YT.Player(box.firstChild, {
      host: HOST, width: 200, height: 200, playerVars: { ...(list ? { listType: 'playlist', list } : {}), autoplay: 0 },
      events: {
        onStateChange,
        onReady: ({ target }) => end(target.getPlaylist()),
        onError: () => {
          end([], true);
          onError();
        },
      },
    });
  });
  return { player, ...answer, close };
}
