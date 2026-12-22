/**
 * @file Tests of the "Components" section: one small project per kind of vocabulary.
 */

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { analyze } from '../scripts/analyzers/repo/components.js';
import { RULES } from '../scripts/lib/component-rules.js';
import { KINDS } from '../site/js/sections/components.js';
import { fakeContext } from './helpers/context.js';

/** [type, files, "kind name holds" found]. */
const PROJECTS = [
  ['smart-contracts', { 'src/Token.sol': 'interface IToken { function a() external; }\nabstract contract Base {}\ncontract Token is Base {\n  function mint() public {}\n  function burn() public {}\n}\n', 'test/T.sol': 'contract T {}' }, ['contract Base 0', 'contract Token 2', 'interface IToken 1']],
  ['hardware', { 'alu.v': 'module alu (input a);\nendmodule\nmodule adder(input b);\nendmodule\n', 'uart.vhd': 'ENTITY uart IS\n', 'board.kicad_pcb': '(x)' }, ['circuit alu', 'circuit adder', 'circuit uart', 'board board.kicad_pcb']],
  ['robotics', { 'nav/package.xml': '<package><name>nav</name></package>', 'nav/launch/go.launch.py': '', 'arm.urdf': '' }, ['rospackage nav', 'launch go.launch.py', 'robot arm.urdf']],
  ['embedded', { 'blink.ino': 'void setup() {\n}\nvoid loop() {\n}\n', 'platformio.ini': '[env:uno]\nboard = uno\n[env:esp32]\n' }, ['sketch blink.ino 2', 'target uno', 'target esp32']],
  ['compiler', { 'Expr.g4': 'grammar Expr;\nexpr : term ;\nterm : INT ;\n' }, ['grammar Expr.g4 2']],
  ['formal-proofs', { 'A.lean': 'theorem one : 1 = 1 := rfl\n@[simp] lemma two (n : Nat) : n = n := by\n  sorry\n', 'B.v': 'Lemma three : True.\nProof. Admitted.\n' }, ['theorem one', 'theorem two todo', 'theorem three todo']],
  ['scientific', { 'f.m': 'function [a, b] = solve(x)\nend\n', 'g.jl': 'function step!(u)\nend\n', 'h.f90': 'subroutine flux(a)\nend subroutine flux\n' }, ['function solve', 'function step!', 'function flux']],
  ['api-spec', { 'a.proto': 'message User {}\nservice Users {\n  rpc Get(User) returns (User);\n}\n', 'openapi.yaml': 'paths:\n  /users:\n    get:\n    post:\n  /users/{id}:\n    get:\n' }, ['message User', 'service Users 1', 'path /users 2', 'path /users/{id} 1']],
  ['monorepo', { 'package.json': '{"name":"root"}', 'packages/a/package.json': '{\n  "name": "@x/a"\n}' }, ['package @x/a']],
  ['test-automation', { 'e2e/login.spec.ts': "test('a', () => {});\n  test.skip('b', () => {});\n" }, ['suite login.spec.ts 2']],
  ['machine-learning', { 'net.py': 'class Net(nn.Module):\n  pass\nclass Config(dict):\n  pass\n', 'train.py': '' }, ['network Net', 'training train.py']],
  ['data-pipeline', { 'dags/a.py': 'with DAG(\n  "daily_load",\n):\n', 'models/staging/users.sql': "select * from {{ ref('raw') }}" }, ['pipeline daily_load', 'transformation users.sql 1']],
  ['ai-app', { 'a.py': "MODEL = 'claude-opus-5-5'\nx = 'gpt-4o'", 'b.ts': 'const m = "anthropic/claude-opus-5-5"', 'prompts/system.md': '' }, ['llm claude-opus-5-5 x2', 'llm gpt-4o x1', 'prompt system.md']],
  ['mcp-server', { 'a.ts': 'server.registerTool("search", {})', 'b.py': '@mcp.tool()\nasync def fetch(url):\n' }, ['tool search', 'tool fetch']],
  ['bot', { 'a.js': "new SlashCommandBuilder().setName('ping')", 'b.py': '@bot.tree.command(name="x")\n@app.check\nasync def hello(ctx):\n' }, ['command ping', 'command hello']],
  ['component-library', { 'Button.stories.tsx': 'export const Primary = {};\nexport const Small = {};\n' }, ['story Button.stories.tsx 2']],
  ['dotfiles', { '.zshrc': '', 'nvim/init.lua': '', 'install.sh': '' }, ['config .zshrc', 'config init.lua', 'script init.lua', 'script install.sh']],
  ['static-site', { 'index.html': '' }, ['page index.html']],
  ['library', { 'index.html': '', 'run.sh': '' }, []],
];

for (const [type, files, expected] of PROJECTS) {
  test(`components of a project of type ${type}`, async () => {
    const { items, kinds } = await analyze(fakeContext(files), { type });
    assert.deepEqual(items.map((i) => [i.kind, i.name, i.holds ?? '', i.todo ? 'todo' : '', i.uses ? `x${i.uses}` : ''].filter((x) => x !== '').join(' ')), expected);
    assert.equal(kinds.reduce((n, k) => n + k.count, 0), items.length);
    if (items.length) assert.equal(items[0].creator, 'ann');
  });
}

test('every kind has a name on the site', () => {
  assert.deepEqual([...new Set(RULES.map((r) => r.kind))].sort(), Object.keys(KINDS).sort());
  for (const rule of RULES) if (rule.holds) assert.equal(typeof KINDS[rule.kind][1], 'function', rule.kind);
});
