/**
 * @file The dictionaries: each language translates every text of both pages, with the same values and plural forms.
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { ENGINE_ROOT } from '../scripts/lib/output.js';
import { count, isRtl, LANGUAGES, pickLanguage, t, useDictionary } from '../site/js/core/i18n.js';
import { typeName } from '../site/js/core/identity.js';
import { pageTexts } from './helpers/texts.js';

/** Dictionary files loaded by each page (TEXTS in js/dashboard/main.js and js/setup/main.js). */
const FILES = { dashboard: ['common', 'catalog', 'dashboard', 'sections', 'awards', 'records', 'project', 'special', 'wall'], setup: ['common', 'catalog', 'setup'] };
const values = (text) => (text.match(/\{\w+\}/g) || []).sort();

for (const { id, locale } of LANGUAGES.slice(1)) {
  test(`${id}: every text of both pages is translated, and nothing else`, async () => {
    const all = new Set();
    for (const [page, files] of Object.entries(FILES)) {
      const texts = Object.assign({}, ...await Promise.all(files.map(async (f) => (await import(`../site/js/i18n/${id}/${f}.js`)).default)));
      const needed = pageTexts(page);
      assert.deepEqual([...needed].filter((k) => !texts[k]), [], `missing for the ${page}`);
      const known = new Set([...pageTexts('dashboard'), ...pageTexts('setup')]);
      assert.deepEqual(Object.keys(texts).filter((k) => !known.has(k)), [], 'no longer used');
      for (const [key, text] of Object.entries(texts)) {
        all.add(key);
        if (key.startsWith('# ')) assert.deepEqual(Object.keys(text).sort(), expectedForms(locale), key);
        else assert.deepEqual(values(text), values(key), key);
      }
    }
    assert.ok(all.size > 500);
  });
}

/**
 * Plural forms a dictionary must hold: those of the whole numbers up to 200 and of decimals.
 * @param {string} locale - Locale.
 * @returns {string[]} Sorted plural categories.
 */
function expectedForms(locale) {
  const rules = new Intl.PluralRules(locale);
  return [...new Set([1.5, ...Array.from({ length: 201 }, (_, i) => i)].map((n) => rules.select(n)))].sort();
}

test('t() and count() use the dictionary, and English without one', () => {
  useDictionary('en', {});
  assert.equal(count(1, 'repository', 'repositories'), '1 repository');
  assert.equal(count(1200, 'line'), '1,200 lines');
  assert.equal(t('updated {when}', { when: '$& now' }), 'updated $& now');
  useDictionary('cs', { '# file': { one: '# soubor', few: '# soubory', many: '# souboru', other: '# souborů' }, Open: 'Otevřené' });
  assert.deepEqual([1, 3, 1.5, 7].map((n) => count(n, 'file')), ['1 soubor', '3 soubory', '1,5 souboru', '7 souborů']);
  assert.equal(t('Open'), 'Otevřené');
  assert.equal(isRtl(), false);
  useDictionary('ar', {});
  assert.equal(isRtl(), true);
  useDictionary('en', {});
});

test('the first language is the choice made before, then the browser’s, then English', () => {
  assert.equal(pickLanguage('es', ['fr-CH']), 'es');
  assert.equal(pickLanguage(null, ['de-CH', 'fr-CH', 'en']), 'fr');
  assert.equal(pickLanguage('xx', ['de']), 'en');
});

test('a project known by its language only has a translated name', () => {
  useDictionary('fr', { '{language} project': 'Projet {language}', Monorepo: 'Monorepo', 'Other project': 'Autre projet' });
  assert.deepEqual(['Rust project', 'Other project', 'Monorepo'].map(typeName), ['Projet Rust', 'Autre projet', 'Monorepo']);
  useDictionary('en', {});
});

test('every language has a flag', () => {
  const flags = fs.readdirSync(path.join(ENGINE_ROOT, 'site', 'flags')).sort();
  assert.deepEqual(flags, LANGUAGES.map((l) => `${l.id}.svg`).sort());
});
