/**
 * @file "Infrastructure" section: what is built, what runs and what is automated (scripts/lib/infra-files.js).
 *
 * Output:
 *   { images: [{ file, from: [image], ports: [text], creator, created, lastModified, commits }],
 *     services: [{ name, image: text | null, ports: [text], file }] (of the Compose files),
 *     resources: [{ tool, type, name: text | null, file }] (500 at most), types: [{ type, tool, count }] (of all of them, most frequent first),
 *     workflows: [{ name, file, triggers: [text], jobs: [text] }], totals: { resources } }
 */

import { readCompose, readDockerfile, readWorkflow, RESOURCE_FILES } from '../../lib/infra-files.js';
import { historyOf } from '../../lib/history.js';

const DOCKERFILE = /(^|\/)([\w.-]+\.)?Dockerfile(\.[\w.-]+)?$/;
const COMPOSE = /(^|\/)(docker-)?compose([.-][\w.-]+)?\.ya?ml$/;
const WORKFLOW = /^\.github\/workflows\/[^/]+\.ya?ml$/;
const MAX_FILES = 1500;
const LISTED = 500;

/**
 * Builds the section.
 * @param {object} ctx - Repository context.
 * @returns {Promise<object>} The section data described above.
 */
export async function analyze(ctx) {
  const histories = await ctx.histories();
  const paths = ctx.ownFiles();
  const read = (file) => ctx.readText(file) || '';
  const every = (re, reader) => paths.filter((p) => re.test(p)).map((file) => ({ file, ...reader(read(file)) }));
  const resources = RESOURCE_FILES.flatMap(([tool, re, reader]) => paths.filter((p) => re.test(p) && !WORKFLOW.test(p) && !COMPOSE.test(p)).slice(0, MAX_FILES)
    .flatMap((file) => reader(read(file)).map((r) => ({ tool, ...r, file }))));
  const types = new Map();
  for (const { tool, type } of resources) {
    const row = types.get(`${tool} ${type}`) || types.set(`${tool} ${type}`, { type, tool, count: 0 }).get(`${tool} ${type}`);
    row.count++;
  }
  return {
    images: every(DOCKERFILE, readDockerfile).map((i) => ({ ...i, ...historyOf(histories, i.file) })),
    services: paths.filter((p) => COMPOSE.test(p)).flatMap((file) => readCompose(read(file)).map((s) => ({ ...s, file }))),
    resources: resources.slice(0, LISTED), types: [...types.values()].sort((a, b) => b.count - a.count || a.type.localeCompare(b.type)),
    workflows: every(WORKFLOW, readWorkflow), totals: { resources: resources.length },
  };
}
