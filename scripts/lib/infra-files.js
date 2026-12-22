/**
 * @file Reads the files that describe servers and automation: Dockerfiles, Compose files, Kubernetes manifests, Terraform,
 * Bicep and GitHub workflows. Line by line, without a YAML library. Pure functions.
 */

const unquoted = (s) => s.trim().replace(/^["']|["']$/g, '');
const indent = (line) => line.length - line.trimStart().length;

/**
 * Children of a key in a YAML file, with their lines.
 * @param {string} yaml - File.
 * @param {string} key - Key at the first level.
 * @returns {{name: string, lines: string[]}[]} Direct children, in order.
 */
export function yamlChildren(yaml, key) {
  const lines = yaml.split(/\r?\n/).filter((l) => l.trim() && !l.trim().startsWith('#'));
  const start = lines.findIndex((l) => l.startsWith(`${key}:`));
  if (start < 0) return [];
  const out = [];
  let level = null;
  for (const line of lines.slice(start + 1)) {
    const at = indent(line);
    if (at === 0) break;
    level ??= at;
    const name = at === level && /^["']?([\w./-]+)["']?:/.exec(line.trim())?.[1];
    if (name) out.push({ name, lines: [line] });
    else out.at(-1)?.lines.push(line);
  }
  return out;
}

/**
 * Image built by a Dockerfile.
 * @param {string} source - File.
 * @returns {{from: string[], ports: string[]}} Images it starts from (its own stages left out) and ports it opens.
 */
export function readDockerfile(source) {
  const stages = [...source.matchAll(/^[ \t]*FROM\s+(?:--\S+\s+)*(\S+)(?:\s+AS\s+(\S+))?/gim)];
  const own = new Set(stages.map((m) => m[2]?.toLowerCase()));
  return {
    from: [...new Set(stages.map((m) => m[1]).filter((image) => !own.has(image.toLowerCase())))],
    ports: [...source.matchAll(/^[ \t]*EXPOSE\s+([^\n#]+)/gim)].flatMap((m) => m[1].trim().split(/\s+/)),
  };
}

/**
 * Services of a Compose file.
 * @param {string} source - File.
 * @returns {{name: string, image: string | null, ports: string[]}[]} Services; `image` is null when it is built here.
 */
export function readCompose(source) {
  return yamlChildren(source, 'services').map(({ name, lines }) => {
    const at = lines.findIndex((l) => /^[ \t]*ports:/.test(l));
    const ports = [];
    for (const l of at < 0 ? [] : lines.slice(at + 1)) {
      const port = /^[ \t]*-\s*["']?([\d.:${}\w/-]*\d[\w/}]*)["']?\s*$/.exec(l)?.[1];
      if (!port) break;
      ports.push(port);
    }
    const image = lines.map((l) => /^[ \t]*image:\s*(\S+)/.exec(l)?.[1]).find(Boolean);
    return { name, image: image ? unquoted(image) : null, ports };
  });
}

/**
 * Objects of a Kubernetes file.
 * @param {string} source - File, with one or several documents.
 * @returns {{type: string, name: string | null}[]} Objects; `name` is null when a template computes it.
 */
export function readKubernetes(source) {
  return source.split(/^---.*$/m).filter((doc) => /^apiVersion:/m.test(doc) && /^kind:/m.test(doc)).map((doc) => {
    const name = /^metadata:\s*\n(?:[ \t]+[^\n]*\n)*?[ \t]+name:[ \t]*([^\n#]+)/m.exec(`${doc}\n`)?.[1];
    return { type: unquoted(/^kind:\s*([^\n#]+)/m.exec(doc)[1]), name: name && !name.includes('{{') ? unquoted(name) : null };
  });
}

/**
 * Blocks of a Terraform file.
 * @param {string} source - File.
 * @returns {{type: string, name: string | null}[]} Resources (their type), data sources, modules, variables and outputs.
 */
export function readTerraform(source) {
  return [...source.matchAll(/^[ \t]*(resource|data|module|variable|output)\s+"([^"\n]+)"(?:\s+"([^"\n]+)")?/gm)]
    .map(([, block, first, second]) => (second ? { type: block === 'data' ? `data.${first}` : first, name: second } : { type: block, name: first }));
}

const readBicep = (source) => [...source.matchAll(/^[ \t]*resource\s+(\w+)\s+'([^'@\n]+)/gm)].map((m) => ({ type: m[2], name: m[1] }));

/**
 * A GitHub workflow.
 * @param {string} source - File.
 * @returns {{name: string | null, triggers: string[], jobs: string[]}} Its name, what starts it and its jobs.
 */
export function readWorkflow(source) {
  const inline = /^["']?on["']?:[ \t]*([^\n#]+)/m.exec(source)?.[1]?.trim();
  const listed = /^["']?on["']?:[ \t]*\n((?:[ \t]+-[^\n]*\n)+)/m.exec(`${source}\n`)?.[1];
  return {
    name: unquoted(/^name:\s*([^\n#]+)/m.exec(source)?.[1] || '') || null,
    triggers: inline ? inline.replace(/[[\]"']/g, '').split(',').map((s) => s.trim()).filter(Boolean)
      : listed ? [...listed.matchAll(/-\s*["']?(\w+)/g)].map((m) => m[1]) : yamlChildren(source, 'on').map((c) => c.name),
    jobs: yamlChildren(source, 'jobs').map((c) => c.name),
  };
}

/** Files that describe resources: [tool, file, reader]. */
export const RESOURCE_FILES = [
  ['Terraform', /\.tf$/, readTerraform], ['Bicep', /\.bicep$/, readBicep], ['Kubernetes', /\.ya?ml$/, readKubernetes],
];
