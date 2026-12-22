/**
 * @file The music that plays: what each source gives, the playlist made of them, its list, and what follows a track.
 */

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ENDED, PAUSED, PLAYING } from '../site/js/core/youtube.js';
import { lastTracks, neighbor, withKnown } from '../site/js/music/library.js';
import { lengthText, tracksHtml } from '../site/js/music/picker.js';
import { nextState } from '../site/js/music/player.js';
import { oncePerTitle, readSource } from '../site/js/music/reading.js';

const CHANNEL = { id: 'UCSJ4gkVC6NrvII8umztf0Ow', mode: 'live' };
const live = (title) => ({ title, length: 0 });
const video = (title) => ({ title, length: 600 });
const idsOf = (tracks) => tracks.map((track) => track.id);

/**
 * Player that knows some videos.
 * @param {Record<string, object | null>} lives - What it says of each live of the channel.
 * @param {Record<string, object | null>} [videos] - The same for its last videos.
 * @param {{empty?: number, refused?: boolean}} [options] - How many times the playlist of the lives comes back empty first, and whether an empty one is refused.
 * @returns {{open: Function, closed: () => number}} Player, and how many times it was closed.
 */
function playerOf(lives, videos = {}, { empty = 0, refused = false } = {}) {
  let closed = 0;
  const open = async (list) => {
    const known = list === null ? { ...lives, ...videos } : list.startsWith('UULV') ? lives : videos;
    const ids = list === null || (known === lives && empty-- > 0) ? [] : Object.keys(known);
    return { ids, refused: refused && !ids.length, check: async (id) => known[id], close: () => { closed++; } };
  };
  return { open, closed: () => closed };
}

test('in the mode of the lives, only those on air that can be played here are kept', async () => {
  const { open, closed } = playerOf({ rain: live('rain'), ended: { title: 'old radio', length: 75037431 }, refused: null, piano: live('piano') }, { video: video('video') }, { empty: 1 });
  const steps = [];
  const { tracks, complete } = await readSource(CHANNEL, { open, onFound: (found) => steps.push(found.length) });
  assert.deepEqual(tracks, [{ id: 'rain', title: 'rain', length: 0 }, { id: 'piano', title: 'piano', length: 0 }]);
  assert.equal(complete, true);
  assert.deepEqual(steps, [1, 2]);
  assert.equal(closed(), 3, 'a player is closed even when its playlist came back empty');
});

test('a channel can give its videos, or everything; the lives come last, since they never end', async () => {
  const { open } = playerOf({ rain: live('rain') }, { winter: live('winter'), new: video('new'), old: video('old') });
  assert.deepEqual(idsOf((await readSource({ ...CHANNEL, mode: 'videos' }, { open })).tracks), ['new', 'old']);
  assert.deepEqual(idsOf((await readSource({ ...CHANNEL, mode: 'all' }, { open })).tracks), ['winter', 'new', 'old', 'rain']);
  assert.deepEqual(idsOf((await readSource(CHANNEL, { open })).tracks), ['winter', 'rain'], 'a premiere is among the videos');
});

test('videos given one by one are asked about too', async () => {
  const { open } = playerOf({ rain: live('rain') }, { a: video('a'), private: null });
  assert.deepEqual((await readSource({ videos: ['a', 'private', 'rain'] }, { open })).tracks.map((x) => [x.id, x.length]), [['a', 600], ['rain', 0]]);
});

test('a reading where YouTube did not answer is not complete, unlike a channel without any live', async () => {
  assert.deepEqual(await readSource(CHANNEL, { open: playerOf({}).open }), { tracks: [], complete: false });
  assert.deepEqual(await readSource(CHANNEL, { open: playerOf({}, {}, { refused: true }).open }), { tracks: [], complete: true });
  const { tracks, complete } = await readSource(CHANNEL, { open: playerOf({ rain: live('rain'), slow: undefined }, { old: video('old') }).open });
  assert.deepEqual([idsOf(tracks), complete], [['rain'], false]);
});

test('of two lives with the same title, the oldest stays; two videos can share one', () => {
  const tracks = [{ id: 'new', title: 'a', length: 0 }, { id: 'b', title: 'b', length: 60 }, { id: 'old', title: 'a', length: 0 }, { id: 'again', title: 'b', length: 60 }];
  assert.deepEqual(idsOf(oncePerTitle(tracks)), ['b', 'old', 'again']);
});

test('what is found shows at once, before the tracks of last time', () => {
  const [winter, rain, piano] = ['winter', 'rain', 'piano'].map((title) => ({ id: title, title, length: 0 }));
  assert.deepEqual(withKnown([winter, rain], [rain, piano]), [winter, rain, piano]);
  assert.deepEqual(withKnown([{ ...rain, id: 'again' }], [rain]), [{ ...rain, id: 'again' }], 'a live that started again replaces the old one');
});

test('only what looks like tracks is taken from the memory of the browser', () => {
  const rain = { id: 'rFZHOHl-L8A', title: 'rain', length: 0 };
  assert.deepEqual(lastTracks({ tracks: [null, rain, { id: 'x', title: 'x' }, { id: rain.id }], at: 1000 }), { tracks: [rain], at: 1000 });
  for (const saved of [undefined, {}, { tracks: 'x', at: 'y' }, { tracks: { a: 1 } }]) assert.deepEqual(lastTracks(saved), { tracks: [], at: 0 });
});

test('after the last track comes the first one, and a track that left the list is followed by the first one', () => {
  const list = ['a', 'b', 'c'].map((id) => ({ id }));
  assert.deepEqual(['a', 'c', 'gone'].map((id) => neighbor(list, id, 1).id), ['b', 'a', 'a']);
  assert.equal(neighbor(list, 'a', -1).id, 'c');
  assert.equal(neighbor([], 'a', 1), undefined);
});

test('a track plays once its time moves, and goes on at once after a pause', () => {
  assert.equal(nextState('starting', PLAYING, 0), 'starting', 'an advertisement');
  assert.equal(nextState('starting', PLAYING, 3), 'playing');
  assert.equal(nextState('paused', PLAYING, 8), 'playing');
  assert.equal(nextState('playing', PAUSED, 8), 'paused');
  assert.equal(nextState('playing', ENDED, 8), 'ended');
  assert.equal(nextState('paused', 3, 0), 'paused', 'loading does not change it');
});

test('the list escapes the titles, marks the lives and gives the length of the videos', () => {
  const html = tracksHtml([{ id: 'a', title: '<b>', length: 3765 }, { id: 'b', title: 'b', length: 0 }]);
  assert.match(html, /&lt;b&gt;/);
  assert.match(html, />1:02:45</);
  assert.equal(lengthText(187.4), '3:07');
  assert.equal(html.match(/on-air/g).length, 1);
});
