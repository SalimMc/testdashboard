/**
 * @file Tests of the sections about what is installed, deployed, read, solved or looked at.
 */

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { analyze as documents } from '../scripts/analyzers/repo/documents.js';
import { analyze as exercises, exerciseOf } from '../scripts/analyzers/repo/exercises.js';
import { analyze as gallery, describeTable } from '../scripts/analyzers/repo/gallery.js';
import { analyze as infrastructure } from '../scripts/analyzers/repo/infrastructure.js';
import { analyze as packageSection } from '../scripts/analyzers/repo/package.js';
import { readCompose, readDockerfile, readKubernetes, readTerraform, readWorkflow } from '../scripts/lib/infra-files.js';
import { readManifest } from '../scripts/lib/manifests.js';
import { defaultSections } from '../site/js/shared/sections.js';
import { fakeContext } from './helpers/context.js';

const brief = (path, text) => {
  const m = readManifest(path, text);
  return [m.name, m.version, m.commands, m.dependencies.map((d) => `${d.name} ${d.version}${d.dev ? ' dev' : ''}`)];
};

test('manifests of the main ecosystems', () => {
  assert.deepEqual(brief('package.json', '{"name":"a","version":"1.0.0","bin":{"run":"x.js"},"dependencies":{"b":"^2"},"devDependencies":{"c":"3"}}'), ['a', '1.0.0', ['run'], ['b ^2', 'c 3 dev']]);
  assert.deepEqual(brief('Cargo.toml', '[package]\nname = "a"\nversion = "0.1.0"\n\n[[bin]]\nname = "tool"\npath = "x"\n\n[dependencies]\nserde = { version = "1.0", features = ["derive"] }\nrand = "0.8"\n\n[dev-dependencies]\nd = "1"\n'), ['a', '0.1.0', ['tool'], ['serde 1.0', 'rand 0.8', 'd 1 dev']]);
  assert.deepEqual(brief('pyproject.toml', '[project]\nname = "a"\nversion = "2"\ndependencies = [\n  "requests[socks]>=2.0",\n  "rich",\n]\n\n[project.scripts]\nacme = "a:main"\n'), ['a', '2', ['acme'], ['requests >=2.0', 'rich ']]);
  assert.deepEqual(brief('requirements-dev.txt', '# tools\npytest==8 # x\n-r base.txt\n')[3], ['pytest ==8 dev']);
  assert.deepEqual(brief('go.mod', 'module x.io/a\n\nrequire (\n\tgithub.com/b/c v1.2.3\n\tgithub.com/d/e v1.0.0 // indirect\n)\n'), ['x.io/a', null, [], ['github.com/b/c v1.2.3']]);
  assert.deepEqual(brief('a.csproj', '<Version>3.1</Version><PackageReference Include="N" Version="13" />'), [null, '3.1', [], ['N 13']]);
  assert.deepEqual(brief('build.gradle.kts', 'version = "1.2"\ndependencies {\n  implementation("g:a:1")\n  testImplementation("g:t:2")\n}\n'), [null, '1.2', [], ['g:a 1', 'g:t 2 dev']]);
  assert.deepEqual(brief('x.gemspec', "s.name = 'x'\ns.add_dependency 'rack', '~> 2'\ns.add_development_dependency 'rspec'\n")[3], ['rack ~> 2', 'rspec  dev']);
  assert.deepEqual(brief('DESCRIPTION', 'Package: a\nVersion: 1\nImports: dplyr (>= 1.0),\n    rlang\nSuggests: x\n'), ['a', '1', [], ['dplyr >= 1.0', 'rlang ']]);
  assert.deepEqual(readManifest('manifest.json', '{"name":"a","permissions":["tabs",{}],"host_permissions":["*://x/*"]}').permissions, ['tabs', '*://x/*']);
  assert.deepEqual(readManifest('action.yml', 'name: My action\ninputs:\n  token:\n    description: t\n  path:\n    default: .\nruns:\n  using: node20\n').permissions, ['token', 'path']);
  assert.equal(readManifest('package.json', '{oops'), null);
  assert.equal(readManifest('package.json', 'null'), null);
});

test('versions come from the releases, or else from the tags', async () => {
  const release = (tag, day, downloads) => ({ tag_name: tag, name: '', published_at: `${day}T00:00:00Z`, html_url: 'u', assets: [{ download_count: downloads }] });
  const released = await packageSection(fakeContext({ 'package.json': '{"name":"a"}' }, { releases: [release('v2', '2026-02-11', 5), release('v1', '2026-02-01', 7), { draft: true }] }));
  assert.deepEqual([released.versions.map((v) => v.tag), released.downloads, released.medianDays, released.waiting, released.releases], [['v2', 'v1'], 12, 10, 1, true]);
  const tagged = await packageSection(fakeContext({}, { tags: [{ tag: 'v1', time: 1e9 }] }));
  assert.deepEqual([tagged.versions[0].url, tagged.medianDays, tagged.manifests, tagged.releases], ['https://github.com/o/r/releases/tag/v1', null, [], false]);
  assert.equal((await packageSection(fakeContext({}))).waiting, 0);
});

test('infrastructure files', async () => {
  assert.deepEqual(readDockerfile('FROM --platform=x node:20 AS build\nFROM build\nFROM nginx\nEXPOSE 80 443/tcp\n'), { from: ['node:20', 'nginx'], ports: ['80', '443/tcp'] });
  assert.deepEqual(readCompose('version: "3"\nservices:\n  web:\n    build: .\n    ports:\n      - "80:80"\n      - 443:443\n    image_x: no\n  # note\n  db:\n    image: "postgres:16"\nvolumes:\n  data:\n'), [{ name: 'web', image: null, ports: ['80:80', '443:443'] }, { name: 'db', image: 'postgres:16', ports: [] }]);
  assert.deepEqual(readKubernetes('apiVersion: v1\nkind: Service\nmetadata:\n  labels:\n    a: b\n  name: web\n---\napiVersion: apps/v1\nkind: Deployment\nmetadata:\n  name: {{ .x }}\n---\nfoo: 1\n'), [{ type: 'Service', name: 'web' }, { type: 'Deployment', name: null }]);
  assert.deepEqual(readTerraform('resource "aws_s3_bucket" "logs" {\n}\ndata "aws_ami" "u" {}\nvariable "region" {}\n').map((r) => `${r.type} ${r.name}`), ['aws_s3_bucket logs', 'data.aws_ami u', 'variable region']);
  assert.deepEqual(readWorkflow('name: CI\non:\n  push:\n    branches: [main]\n  schedule:\n    - cron: "0 0 * * *"\njobs:\n  test:\n    steps:\n      - run: x\n  lint:\n    steps: []\n'), { name: 'CI', triggers: ['push', 'schedule'], jobs: ['test', 'lint'] });
  assert.deepEqual([readWorkflow('on: [push, pull_request]\n').triggers, readWorkflow('on:\n  - push\n').triggers, readWorkflow('"on": push\n').triggers], [['push', 'pull_request'], ['push'], ['push']]);
  const data = await infrastructure(fakeContext({ Dockerfile: 'FROM a', 'compose.yaml': 'services:\n  a:\n    image: b\n', 'main.tf': 'variable "a" {}\nvariable "b" {}', '.github/workflows/ci.yml': 'on: push' }));
  assert.deepEqual([data.images.length, data.services.length, data.types, data.workflows.length], [1, 1, [{ type: 'variable', tool: 'Terraform', count: 2 }], 1]);
});

test('documents: content, parts and the README of a list', async () => {
  const data = await documents(fakeContext({ 'README.md': '# R', 'thesis.tex': '\\documentclass{a}\n\\title{My thesis}\n\\input{one}\n\\todo{x}', 'one.tex': '\\chapter{One}\nthree little words \\cite{a}\n\\includegraphics{b}', 'cv.pdf': '' }), { type: 'latex' });
  assert.deepEqual(data.documents.map((d) => [d.title, d.parts.length, d.citations, d.images, d.todos]), [['My thesis', 1, 1, 1, 1], ['cv', 0, 0, 0, 0]]);
  assert.equal(data.lines.at(-1), 7);
  const list = await documents(fakeContext({ 'README.md': '# Awesome\n## Tools\n[a](https://a.io)', 'more.md': 'x' }), { type: 'awesome-list' });
  assert.deepEqual([list.documents[0].title, list.totals.links, list.documents.length], ['Awesome', 1, 2]);
  const cv = await documents(fakeContext({ 'examples/cv.tex': '\\documentclass{a}\n\\input{examples/cv/work.tex}', 'examples/cv/work.tex': '\\cvsection{Work}\nan engineer' }), { type: 'resume' });
  assert.deepEqual(cv.documents.map((d) => [d.title, d.parts.map((p) => p.title)]), [['cv', ['Work']]]);
  assert.deepEqual((await documents(fakeContext({}), null)).documents, []);
});

test('exercises are found in the names of files and folders', async () => {
  const found = (p) => { const e = exerciseOf(p); return e && [e.set, e.kind, e.n, e.name]; };
  assert.deepEqual(found('2025/day-07/main.py'), ['2025', 'day', 7, '']);
  assert.deepEqual(found('leetcode/0001-two-sum.py'), ['leetcode', null, 1, 'two sum']);
  assert.deepEqual(found('homework3_graphs/a.c'), ['', 'homework', 3, 'graphs']);
  assert.deepEqual([found('2020/1.py'), found('2020/04/a.py')], [['2020', null, 1, ''], ['2020', null, 4, '']]);
  assert.equal(found('src/main.py'), null);
  assert.equal(found('daylight/a.py'), null);
  const data = await exercises(fakeContext({ '2025/day1/a.py': 'x\ny', '2025/day1/a.rs': 'x', '2025/day2.py': 'x', 'utils.py': '' }));
  assert.deepEqual([data.totals, data.sets[0].items.map((i) => [i.n, i.files, i.languages]), data.people, data.solved], [{ items: 2, sets: 1, lines: 4 }, [[1, 2, ['Python', 'Rust']], [2, 1, ['Python']]], [{ login: 'ann', items: 2 }], [2]]);
  assert.deepEqual((await exercises(fakeContext({ 'two-sum.py': '' }))).sets[0].items[0].name, 'two sum');
});

test('gallery: groups of files and tables of a dataset', async () => {
  const { groups } = await gallery(fakeContext({ 'a.PNG': 'x', 'b.svg': 'xy', 'song.mid': '', 'data.csv': 'id;name\n1;a\n2;b\n' }));
  assert.deepEqual(groups.map((g) => [g.id, g.files, g.bytes]), [['images', 2, 3], ['scores', 1, 0], ['tables', 1, 16]]);
  assert.deepEqual([groups[2].items[0].rows, groups[2].items[0].columns], [2, ['id', 'name']]);
  assert.deepEqual(describeTable(''), { rows: 0, columns: [''], known: 1 });
});

test('each family of types gets its section', () => {
  const traits = { database: [], mvvm: false, tests: false, ci: false, docker: false, notebooks: 0 };
  const special = (type, more) => defaultSections('repo', { type, traits: { ...traits, ...more } }).filter((id) => ['components', 'package', 'infrastructure', 'documents', 'exercises', 'gallery'].includes(id));
  assert.deepEqual(['rust-crate', 'desktop', 'kubernetes', 'book', 'algorithms', 'music', 'bot', 'template', 'course-notes'].map((type) => special(type).join(' ')),
    ['package', 'package', 'infrastructure', 'documents', 'exercises', 'gallery', 'components package', '', '']);
  assert.deepEqual(special('android', { docker: true }), ['infrastructure']);
});
