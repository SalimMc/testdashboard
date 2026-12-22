/**
 * @file YouTube channels a person follows: reading during the build, live videos and their scene.
 */

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { channelIdIn, parseFeed, readChannels } from '../scripts/lib/channels.js';
import { nextHistory, parseHistory } from '../scripts/lib/snapshots.js';
import { wallFacts } from '../site/js/wall/facts.js';
import { dated, newIds, shownVideos } from '../site/js/wall/videos/list.js';
import { readChannel } from '../site/js/wall/videos/player.js';
import { videos } from '../site/js/wall/videos/scene.js';

const ID = 'UCsBjURrPoezykLs9EqgamOA';
const LINK = 'https://www.youtube.com/@Fireship';
const id = (n) => `video-${String(n).padStart(5, '0')}`;
const entry = (n, title) => `<entry><yt:videoId>${id(n)}</yt:videoId><title>${title}</title><author><name>Fire &amp; ship</name></author><published>2026-12-1${n}T10:00:00+00:00</published></entry>`;
const feed = `<feed><title>Videos</title>${entry(2, 'A &lt;b&gt; &quot;title&quot;')}${entry(1, 'Old')}<entry><yt:videoId>bad</yt:videoId></entry></feed>`;
const answers = (byPart) => async (url) => {
  const key = Object.keys(byPart).find((part) => url.includes(part));
  return key ? { ok: true, text: async () => byPart[key] } : { ok: false, status: 404 };
};

test('the feed gives the videos, newest first, without entities', () => {
  assert.deepEqual(parseFeed(feed).map((v) => [v.id, v.title, v.channel]), [[id(2), 'A <b> "title"', 'Fire & ship'], [id(1), 'Old', 'Fire & ship']]);
  assert.equal(channelIdIn(`{"externalId":"${ID}"}`), ID);
  assert.equal(channelIdIn('{"externalId":"nope"}'), null);
});

test('a channel is found by its name; without the list of videos, the whole feed is read', async () => {
  const page = { '/@Fireship': `"externalId":"${ID}"` };
  const [channel] = await readChannels([LINK], { fetchImpl: answers({ ...page, [`UULF${ID.slice(2)}`]: feed }) });
  assert.deepEqual([channel.url, channel.id, channel.name, channel.videos.length], [LINK, ID, 'Fire & ship', 2]);
  const [other] = await readChannels([LINK], { fetchImpl: answers({ ...page, [`channel_id=${ID}`]: feed }) });
  assert.equal(other.videos.length, 2);
});

test('when YouTube refuses, the previous result is kept and nothing fails', async () => {
  const said = [];
  const options = { fetchImpl: answers({}), log: (m) => said.push(m) };
  const saved = [{ url: LINK, id: ID, name: 'Fireship', videos: parseFeed(feed) }];
  assert.deepEqual(await readChannels([LINK], { ...options, saved }), saved);
  const [lost] = await readChannels([LINK], options);
  assert.deepEqual([lost.id, lost.name, lost.videos], [null, 'Fireship', []]);
  assert.equal(said.length, 2);
  const [offline] = await readChannels([LINK], { fetchImpl: async () => { throw new Error('offline'); } });
  assert.equal(offline.id, null);
});

test('the channels stay in the history, even without any other section', () => {
  const channels = [{ url: LINK, id: ID, name: 'Fireship', videos: [] }];
  const target = { kind: 'user', login: 'ann' };
  const next = nextHistory(parseHistory(null, target), [], channels);
  assert.deepEqual(parseHistory(JSON.stringify({ version: 1, target, ...next }), target).channels, channels);
  assert.equal(nextHistory({ ...next, channels }, []), null);
});

test('an empty answer is tried again, and never means that there is no video', async () => {
  const asked = [];
  const player = (results) => async (list) => {
    asked.push(list.slice(0, 4));
    return results.shift() || { ids: [], refused: false };
  };
  const [none, some, refused] = [{ ids: [], refused: false }, { ids: [id(1)], refused: false }, { ids: [], refused: true }];
  assert.deepEqual(await readChannel(ID, undefined, player([none, some])), { list: 'UULF', ids: [id(1)] });
  assert.deepEqual(await readChannel(ID, undefined, player([refused, some])), { list: 'UU', ids: [id(1)] });
  assert.equal(await readChannel(ID, 'UULF', player([])), null);
  assert.equal(asked.length, 7);
});

test('new videos are those before the first known one', () => {
  assert.deepEqual(newIds(['b', 'a'], ['d', 'c', 'b', 'a']), ['d', 'c']);
  assert.deepEqual(newIds(['b', 'a'], ['a']), [], 'the last one was removed');
  assert.deepEqual(newIds(['x'], ['d', 'c']), []);
  assert.deepEqual(newIds([], ['d']), []);
  const now = Date.parse('2026-12-12T12:00:00Z');
  assert.equal(dated({ id: 'a' }, now - 300000, now).time, '2026-12-12T12:00:00.000Z');
  assert.deepEqual(Object.keys(dated({ id: 'a' }, now - 86400000, now)), ['id', 'seen']);
});

test('the scene shows the videos of every channel, dated by the build', () => {
  const old = (n) => ({ id: id(n), title: `<i>${n}`, channel: 'A', time: `2026-12-0${n}T10:00:00Z` });
  const channels = [{ id: 'a', name: 'A', videos: [old(5), old(4), old(3), old(2), old(1)] }, { id: 'b', name: 'B', videos: [{ ...old(6), channel: '' }] }, { id: null, name: 'C', videos: [] }];
  const memory = { a: { ids: [id(5)], videos: [{ id: id(5), title: 'found', seen: '2026-12-09T10:00:00Z' }] } };
  assert.deepEqual(shownVideos(channels, memory).map((v) => v.id), [6, 5, 4, 3, 2].map(id));
  assert.equal(shownVideos(channels, {})[0].channel, 'B');
  assert.equal(shownVideos(channels, { b: { ids: [id(7)], videos: [{ id: id(7), title: 'x', seen: '2026-12-11T10:00:00Z' }] } })[0].id, id(7));
  const facts = wallFacts({ target: { kind: 'user', login: 'ann' }, channels, sections: [] });
  assert.match(videos(facts), /data-n="5"/);
  assert.doesNotMatch(videos(facts), /<i>/);
  assert.equal(videos(wallFacts({ target: { kind: 'user', login: 'ann' }, sections: [] })), '');
});
