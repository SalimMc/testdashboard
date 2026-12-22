/**
 * @file Lists of modules added to the published pages.
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { ENGINE_ROOT } from '../scripts/lib/output.js';
import { modulesOf, withPreloads } from '../scripts/lib/preload.js';

const SITE = path.join(ENGINE_ROOT, 'site');
const readSite = (file) => (fs.existsSync(path.join(SITE, file)) ? fs.readFileSync(path.join(SITE, file), 'utf8') : null);

test('the imports are followed, once each, without import() nor missing files', () => {
  const files = {
    'js/main.js': "import { a } from './a.js';\nimport {\n  b,\n  c,\n} from '../lib/b.js';\nimport './alone.js';\nconst later = () => import('./later.js');\nexport const name = './not-a-module.js';\n",
    'js/a.js': "export { b } from '../lib/b.js';\nimport { gone } from './gone.js';\n",
    'lib/b.js': "import { a } from '../js/a.js';\n",
    'js/alone.js': '', 'js/later.js': '', 'js/not-a-module.js': '',
  };
  assert.deepEqual(modulesOf(['js/main.js'], (file) => files[file] ?? null), ['js/main.js', 'js/a.js', 'lib/b.js', 'js/alone.js']);
});

test('the list comes before the first script of the page', () => {
  const html = '<head>\n  <script src="https://cdn/x.js"></script>\n  <script type="module" src="js/main.js"></script>\n</head>';
  assert.equal(withPreloads(html, () => ''), `<head>\n  <link rel="modulepreload" href="js/main.js">\n${html.slice(7)}`);
});

test('every module of both pages is listed', () => {
  for (const page of ['index.html', 'setup.html']) {
    const listed = [...withPreloads(readSite(page), readSite).matchAll(/rel="modulepreload" href="([^"]+)"/g)].map(([, href]) => href);
    assert.ok(listed.length > 20, page);
    for (const file of listed) {
      const imports = readSite(file).match(/ from '\.[^']+';$/gm) || [];
      for (const line of imports) assert.ok(listed.includes(path.posix.join(path.posix.dirname(file), line.slice(7, -2))), `${file}:${line}`);
    }
  }
});
