/**
 * @file The music setting: which links are understood, what the config keeps, and what the build looks for.
 */

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { channelsToKeep, readMusic } from '../scripts/lib/music.js';
import { buildConfig, normalizeConfig } from '../site/js/shared/config.js';
import { readLinks } from '../site/js/shared/link-lists.js';
import { DEFAULT_MUSIC, parseMusic } from '../site/js/shared/youtube-links.js';

const target = { kind: 'repo', repo: 'o/a' };
const ID = 'UCsBjURrPoezykLs9EqgamOA';

test('a video or a live is recognized in any form of its link', () => {
  for (const link of ['https://www.youtube.com/watch?v=jfKfPfyJRdk', 'youtube.com/watch?list=PLx&v=jfKfPfyJRdk&t=3', 'https://youtu.be/jfKfPfyJRdk?si=x', 'https://m.youtube.com/live/jfKfPfyJRdk', 'https://music.youtube.com/watch?v=jfKfPfyJRdk']) {
    assert.deepEqual(parseMusic(link), { video: 'jfKfPfyJRdk', url: 'https://www.youtube.com/watch?v=jfKfPfyJRdk' }, link);
  }
  for (const wrong of ['youtube.com/watch?v=short', 'youtube.com/watch?v=jfKfPfyJRdkTooLong', 'https://example.com/watch?v=jfKfPfyJRdk', 'evil.com/youtu.be/jfKfPfyJRdk', 'youtube.com/playlist?list=PL1', '', null]) assert.equal(parseMusic(wrong), null, String(wrong));
});

test('the end of the link of a channel says what is taken from it', () => {
  const modes = { '@Chill': 'all', 'youtube.com/@Chill/featured': 'all', 'youtube.com/@Chill/streams': 'live', 'youtube.com/@Chill/live': 'live', 'youtube.com/@Chill/videos/': 'videos' };
  for (const [link, mode] of Object.entries(modes)) {
    const music = parseMusic(link);
    assert.equal(music.mode, mode, link);
    assert.deepEqual(parseMusic(music.url), music, 'a clean link reads the same');
  }
  assert.equal(parseMusic(`https://www.youtube.com/channel/${ID}/streams`).id, ID);
  assert.match(parseMusic(DEFAULT_MUSIC[0]).id, /^UC/, 'nothing to ask for the default channel');
});

test('without the setting it is the default one, and an empty list turns the music off', () => {
  assert.deepEqual(normalizeConfig({ target }).config.settings.music, DEFAULT_MUSIC);
  assert.equal(buildConfig({ target, settings: { music: [...DEFAULT_MUSIC] } }).settings, undefined);
  const off = buildConfig({ target, settings: { music: [] } });
  assert.deepEqual(off.settings, { music: [] });
  assert.deepEqual(normalizeConfig(off).config.settings.music, []);
  assert.deepEqual(readLinks('music', ['@Chill/streams', '@Chill/videos', '@chill/streams']).values.length, 2, 'the same channel can be there for its lives and for its videos');
});

test('the build only asks for the channels whose identifier is not known', async () => {
  const asked = [];
  const fetchImpl = async (url) => {
    asked.push(url);
    return url.endsWith('@Gone') ? { ok: false, status: 404 } : { ok: true, text: async () => `"externalId":"${ID}"` };
  };
  const logs = [];
  const links = [...DEFAULT_MUSIC, 'https://youtu.be/jfKfPfyJRdk', '@Chill/videos', '@Known', '@Gone'];
  const music = await readMusic(links, { fetchImpl, saved: [{ url: 'https://www.youtube.com/@Known', id: 'UCknown' }], log: (m) => logs.push(m) });
  assert.deepEqual(asked, ['https://www.youtube.com/@Chill', 'https://www.youtube.com/@Gone']);
  assert.deepEqual(music.map((m) => m.video ?? m.id), [parseMusic(DEFAULT_MUSIC[0]).id, 'jfKfPfyJRdk', ID, 'UCknown', null]);
  assert.match(logs.join(), /@Gone.*404/);
  const followed = [{ url: 'https://www.youtube.com/@Known', id: 'UCknown', videos: [1] }];
  assert.deepEqual(channelsToKeep(followed, music), [...followed, { url: 'https://www.youtube.com/@Chill', id: ID, videos: [] }]);
  assert.deepEqual(channelsToKeep(undefined, await readMusic(DEFAULT_MUSIC)), []);
});
