/**
 * @file The themes: each one in the gallery has its colors for light and dark, and its texts can be read.
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { ENGINE_ROOT } from '../scripts/lib/output.js';
import { plainColor } from '../site/js/core/format.js';
import { countAt } from '../site/js/core/motion.js';
import { DEFAULT_THEME, THEMES, themeGallery } from '../site/js/dashboard/themes.js';

const css = (file) => fs.readFileSync(path.join(ENGINE_ROOT, 'site', 'css', file), 'utf8');

/**
 * Colors of a block.
 * @param {string} body - Declarations.
 * @returns {Record<string, string>} Token -> hexadecimal color.
 */
const tokens = (body) => Object.fromEntries([...body.matchAll(/--([\w-]+): (#[0-9a-f]{6});/g)].map((m) => [m[1], m[2]]));

/** "theme light" or "theme dark" -> its colors. */
const blocks = new Map([...css('themes.css').matchAll(/\[data-palette="(\w+)"\]\[data-theme="(\w+)"\] \{([^}]*)\}/g)].map((m) => [`${m[1]} ${m[2]}`, tokens(m[3])]));
const base = css('base.css');
const light = tokens(base.slice(base.indexOf(':root, [data-theme] {'), base.indexOf('@media')));
blocks.set(`${DEFAULT_THEME} light`, light);
blocks.set(`${DEFAULT_THEME} dark`, { ...light, ...tokens(base.slice(base.indexOf('[data-theme="dark"] {'), base.indexOf('* {'))) });

const luminance = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4))
  .reduce((sum, c, i) => sum + c * [0.2126, 0.7152, 0.0722][i], 0);
const contrast = (a, b) => {
  const [low, high] = [luminance(a), luminance(b)].sort((x, y) => x - y);
  return (high + 0.05) / (low + 0.05);
};

test('every theme of the gallery has both modes, and no other exists', () => {
  assert.deepEqual([...blocks.keys()].sort(), THEMES.flatMap(({ id }) => [`${id} light`, `${id} dark`]).sort());
  const names = Object.keys(blocks.get('nord light')).sort();
  for (const [name, colors] of blocks) if (!name.startsWith(DEFAULT_THEME)) assert.deepEqual(Object.keys(colors).sort(), names, name);
});

test('texts can be read in every theme, and series are visible on their card', () => {
  const weak = [];
  for (const [name, c] of blocks) {
    const check = (front, back, least) => contrast(c[front], c[back]) < least && weak.push(`${name}: ${front} on ${back} ${contrast(c[front], c[back]).toFixed(2)}`);
    check('text', 'surface', 7);
    check('text', 'bg', 7);
    check('muted', 'surface', 4.5);
    check('accent', 'surface', 4.5);
    check('on-accent', 'accent', 4.5);
    for (let i = 1; i <= 8; i++) check(`cat-${i}`, 'surface', name.startsWith(DEFAULT_THEME) ? 2.3 : 2.6);
  }
  assert.deepEqual(weak, []);
});

test('charts get a plain color from one beyond sRGB', () => {
  assert.equal(plainColor('color(display-p3 0 .7 1)'), '#00b3ff');
  assert.equal(plainColor('#18b0ff'), '#18b0ff');
});

test('the gallery shows each theme in both modes, and ticks the one in use', () => {
  const html = themeGallery('jazz');
  assert.equal(html.match(/data-theme="light"/g).length, THEMES.length);
  assert.equal(html.match(/data-theme="dark"/g).length, THEMES.length);
  assert.match(html, /value="jazz" checked/);
  assert.ok(!html.includes(`data-palette="${DEFAULT_THEME}"`)); // its colors are those of base.css
});

test('a number counts up to its exact value, with its decimals', () => {
  assert.equal(countAt(1234, 0), 0);
  assert.equal(countAt(1234, 1), 1234);
  assert.equal(countAt(9.5, 2), 9.5);
  assert.ok(Number.isInteger(countAt(1234, 0.37)));
});
