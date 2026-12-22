/**
 * @file Lists of links followed by the second screen of a person: buddies, accounts and YouTube channels, in the settings and on
 * the setup page.
 */

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { linkCards, linksAlert } from '../site/js/setup/links-card.js';
import { withMode } from '../site/js/setup/music-modes.js';
import { buildConfig, normalizeConfig } from '../site/js/shared/config.js';
import { LINK_LISTS, parseAccount, PLATFORMS, readLinks } from '../site/js/shared/link-lists.js';
import { DEFAULT_SETTINGS } from '../site/js/shared/settings.js';
import { parseChannel } from '../site/js/shared/youtube-links.js';
import { READERS } from '../site/js/wall/accounts/index.js';

const target = { kind: 'user', login: 'ann' };
const PERSONAL = Object.keys(LINK_LISTS).filter((key) => LINK_LISTS[key].personal);
const CHANNEL = 'https://www.youtube.com/channel/UCsBjURrPoezykLs9EqgamOA';

test('buddies are people, organizations or repositories, each one once', () => {
  assert.deepEqual(readLinks('buddies', ['https://github.com/Bob', '@cat', 'bob', 'https://github.com/O/a/pulls', 'o/A', 'github.com/orgs/Org/repositories', 'a/b c', '?']), { values: ['Bob', 'cat', 'O/a', 'Org'], wrong: ['a/b c', '?'] });
});

test('the site of an account is recognized from its link', () => {
  const links = {
    'https://www.chess.com/member/Erik/': 'chess:Erik', 'chess.com/fr/member/erik': 'chess:erik', 'https://lichess.org/@/thibault': 'lichess:thibault',
    'github.com/torvalds': 'github:torvalds', 'https://gitlab.com/some.one': 'gitlab:some.one', 'https://stackoverflow.com/users/22656/jon-skeet?tab=profile': 'stackoverflow:22656',
    'https://discord.gg/abc-D': 'discord:abc-D', 'https://discord.com/invite/abc#x': 'discord:abc',
  };
  for (const [link, expected] of Object.entries(links)) {
    const { platform, id, url } = parseAccount(link);
    assert.equal(`${platform}:${id}`, expected);
    assert.deepEqual(parseAccount(url), { platform, id, url }, 'a clean link reads the same');
  }
  for (const wrong of ['https://example.com/x', 'chess.com/member/../x', 'github.com/o/repo', 'gitlab.com/a/b', 'stackoverflow.com/questions/1', 'javascript:alert(1)', '', null]) assert.equal(parseAccount(wrong), null);
  assert.deepEqual(Object.keys(READERS).sort(), Object.keys(PLATFORMS).sort());
});

test('a channel is a name or an identifier', () => {
  assert.deepEqual(parseChannel('https://m.youtube.com/@Fireship/videos'), { id: null, handle: 'Fireship', url: 'https://www.youtube.com/@Fireship' });
  assert.equal(parseChannel(`${CHANNEL}/`).id, 'UCsBjURrPoezykLs9EqgamOA');
  assert.equal(parseChannel('youtube.com/@%C3%A9t%C3%A9').handle, 'été');
  for (const wrong of ['youtube.com/watch?v=abc', 'youtube.com/channel/UCshort', '@a/../b', '@<b>', '%']) assert.equal(parseChannel(wrong), null);
});

test('the config keeps the lists, and refuses what does not belong to them', () => {
  const settings = { buddies: ['bob'], accounts: ['https://lichess.org/@/ann'], channels: [CHANNEL] };
  const config = buildConfig({ target, settings });
  assert.deepEqual(config.settings, settings);
  assert.deepEqual(normalizeConfig(config).config.settings, { ...DEFAULT_SETTINGS, ...settings });
  assert.equal(buildConfig({ target, settings: { buddies: [], accounts: [], channels: [] } }).settings, undefined);
  for (const [key, { max }] of Object.entries(LINK_LISTS)) {
    const many = Array.from({ length: max + 1 }, (_, i) => ({ buddies: `b${i}`, accounts: `https://lichess.org/@/b${i}`, channels: `@channel${i}`, music: `@channel${i}` })[key]);
    for (const wrong of [['https://example.com'], [3], { a: 1 }, many]) assert.equal(normalizeConfig({ target, settings: { [key]: wrong } }).ok, false);
    assert.equal(normalizeConfig({ target, settings: { [key]: many.slice(1) } }).ok, true);
  }
});

test('the cards list the links, escaped, and say what is wrong', () => {
  const html = linkCards({ buddies: ['o/a', 'cat'], accounts: ['https://lichess.org/@/ann'], channels: ['https://www.youtube.com/@Fireship'] }, PERSONAL);
  assert.equal(html.match(/name="link"/g).length, 4, 'one field per link');
  assert.match(html, /value="https:\/\/github\.com\/cat"/);
  assert.match(html, /value="https:\/\/github\.com\/o\/a"/);
  assert.match(html, /cat\.png/);
  assert.match(html, /\/o\.png/, 'a repository has the picture of its owner');
  assert.match(html, /pill">Lichess</);
  assert.match(html, /pill">YouTube</);
  const empty = linkCards({ buddies: [], accounts: [], channels: [] }, PERSONAL);
  assert.equal(empty.match(/name="link"/g).length, 3, 'an empty field to start with');
  assert.doesNotMatch(empty, /data-remove|link-mark/);
  assert.equal(linkCards({ buddies: Array(10).fill('bob'), accounts: [], channels: [] }, PERSONAL).match(/data-add/g).length, 2, 'a full list has no button');
  assert.match(linksAlert('buddies', { values: [], wrong: ['o/a'] }), /o\/a/);
  assert.match(linksAlert('channels', { values: Array(11).fill('x'), wrong: [] }), /10/);
  assert.equal(linksAlert('accounts', { values: ['x'], wrong: [] }), '');
});

test('what to take from a channel of the music is chosen next to its link, which keeps it', () => {
  const html = linkCards({ music: ['https://www.youtube.com/@Chill/streams', 'https://www.youtube.com/watch?v=jfKfPfyJRdk'] }, ['music']);
  assert.equal(html.match(/link-modes/g).length, 1, 'not for a video');
  assert.match(html, /name="mode-0" value="live" checked/);
  assert.match(html, /pill">Channel<[\s\S]*pill">Video</);
  assert.equal(withMode('youtube.com/@Chill/streams', 'videos'), 'https://www.youtube.com/@Chill/videos');
  assert.equal(withMode('@Chill/videos', 'all'), 'https://www.youtube.com/@Chill');
});
