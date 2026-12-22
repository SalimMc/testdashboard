/**
 * @file What the player of the music does when a track ends or is refused, with a fake page and a fake player of YouTube.
 */

import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import { ENDED, PLAYING } from '../site/js/core/youtube.js';
import { playlist, setSources } from '../site/js/music/library.js';
import { play, playing, skip, stop, toggle } from '../site/js/music/player.js';

const IDS = ['aaaaaaaaaaa', 'bbbbbbbbbbb', 'ccccccccccc'];
const url = 'https://www.youtube.com/@Chill';
const saved = { [url]: { at: 1, tracks: IDS.map((id) => ({ id, title: id, length: 60 })) } };
let player; // the last one that was made
let made;

/** Player of YouTube that only remembers what it is asked. */
class FakePlayer {
  constructor(el, { videoId, events }) {
    Object.assign(this, { videoId, events, log: [] });
    player = this;
    made++;
  }

  say(data) { this.events.onStateChange({ data, target: this }); }

  getVideoData() { return { video_id: this.videoId }; }

  getCurrentTime() { return 5; }

  getPlayerState() { return -1; }

  loadVideoById(id) { this.videoId = id; }

  playVideo() { this.log.push('play'); }

  pauseVideo() { this.log.push('pause'); }

  destroy() {}
}

const element = () => ({ append() {}, remove() {}, style: {} });
Object.assign(globalThis, {
  localStorage: { getItem: () => JSON.stringify(saved), setItem() {} },
  document: { createElement: element, body: element() },
  window: { YT: { Player: FakePlayer } },
});
setSources([{ url, channel: url, id: 'UCsBjURrPoezykLs9EqgamOA', mode: 'videos' }]);

beforeEach(async () => {
  stop();
  made = 0;
  play(playlist()[0]);
  await new Promise(setImmediate); // the script is there already
});

test.after(stop);

test('when a track ends the next one starts in the same player, and the first one after the last', () => {
  const heard = [];
  for (let i = 0; i < 4; i++) {
    player.say(PLAYING);
    assert.equal(playing().state, 'playing');
    heard.push(player.videoId);
    player.say(ENDED);
    assert.equal(playing().state, 'starting');
  }
  assert.deepEqual(heard, [...IDS, IDS[0]]);
  assert.equal(made, 1);
});

test('what the player still says about the track before is left out', () => {
  player.videoId = IDS[2];
  player.say(ENDED);
  assert.equal(playing().track.id, IDS[0]);
});

test('a track that YouTube refuses is skipped, until all of them were refused', () => {
  player.events.onError();
  player.events.onError();
  assert.deepEqual([playing().track.id, playing().state], [IDS[2], 'starting']);
  player.events.onError();
  assert.deepEqual([playing().track.id, playing().state], [IDS[2], 'error']);
  skip(1);
  assert.deepEqual([playing().track.id, playing().state], [IDS[0], 'starting'], 'a click tries again');
});

test('the buttons go back and pause', () => {
  skip(-1);
  assert.equal(player.videoId, IDS[2]);
  toggle();
  assert.deepEqual(player.log, ['pause']);
});
