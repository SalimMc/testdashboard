/**
 * @file Records about files: who wrote what is in the code today, and how people move through the folders. Pure functions.
 *
 * "Wrote" means lines added, like the authors of the hotspots: `git blame` on every file would take minutes.
 */

import { isTestPath } from '../../../site/js/shared/languages.js';
import { fileActivity, ownersOf, rankHotspots } from '../hotspots.js';
import { focusFolder } from '../sources.js';
import { byPerson, counts, round, values } from './people.js';

const DAY = 86400;

/** Changes to files under which shares say nothing about somebody. */
const MIN_CHANGES = 50;

/** Lines deleted this soon after being added came back; a change this soon after somebody else's puts out a fire. */
const [BOOMERANG, FIRE, FORGOTTEN] = [7 * DAY, 3600, 30 * DAY];

/** Share of the lines from which a file belongs to somebody, and files at the top of the hotspots. */
const [OWNER_SHARE, HOT] = [80, 10];

/** Files written for one thing: [record, pattern]. */
const KINDS = [
  ['testlines', { test: isTestPath }], ['modellines', /(^|\/)(models?|entit(y|ies)|domain)\//i], ['designer', /(^|\/)(themes?|styles?|components|design|ui-kit)\/|\.(css|scss|sass|less)$/i], ['firebase', /firebase|firestore/i],
];

const folderOf = (path) => path.slice(0, path.lastIndexOf('/') + 1) || '/';

/**
 * Records about the files that exist today.
 * @param {object[]} commits - Commits of people without merges, oldest first.
 * @param {{lines: Map<string, number>, uses: Map<string, number>}} sources - readSources().
 * @param {Map<string, object>} histories - ctx.histories().
 * @param {{screen: string | null, viewModel: string | null}[]} screens - findScreenUnits().
 * @returns {object[]} Records, see live.js.
 */
export function codeRecords(commits, { lines, uses }, histories, screens) {
  const activity = fileActivity(commits, new Set(lines.keys()), commits.at(-1)?.time || 0);
  const written = (paths) => {
    const total = new Map();
    for (const path of paths) for (const [login, n] of activity.get(path)?.added || []) total.set(login, (total.get(login) || 0) + n);
    return [...total];
  };
  const owners = [...activity].map(([path, a]) => ({ path, ...ownersOf(a.added)[0] }));
  const hot = rankHotspots({ activity, lines, uses, isTest: isTestPath }).filter((h) => !h.test).slice(0, HOT).map((h) => h.path);
  const authored = (paths) => paths.map((path) => ({ path, login: histories.get(path)?.creator, t: histories.get(path)?.created }));
  const files = (u) => [u.screen, u.viewModel].filter(Boolean);
  const visited = screens.flatMap((u) => [...new Set(files(u).flatMap((path) => histories.get(path)?.authors || []))].map((login) => ({ login })));
  return [
    ...KINDS.map(([id, pattern]) => ({ id, values: written([...activity.keys()].filter((path) => pattern.test(path) && (id === 'testlines' || !isTestPath(path)))) })),
    { id: 'pyromaniac', values: written(hot) }, { id: 'landlord', values: counts(owners.filter((o) => o.share >= OWNER_SHARE)) },
    { id: 'gravity', values: values(byPerson(owners.filter((o) => !isTestPath(o.path))), (own) => Math.max(...own.map((o) => uses.get(o.path) || 0))) },
    { id: 'dinosaur', lowest: true, values: values(byPerson(authored([...lines.keys()])), (own) => Math.min(...own.map((f) => f.t))) },
    { id: 'screens', values: counts(authored(screens.map((u) => u.screen).filter(Boolean))) }, { id: 'viewmodels', values: counts(authored(screens.map((u) => u.viewModel).filter(Boolean))) },
    { id: 'nomad', values: counts(visited) },
  ];
}

/**
 * Walks through the changes in order and counts the habits of each person.
 * @param {object[]} commits - Commits, oldest first.
 * @param {(path: string) => string} partOf - Part of the project a file belongs to.
 * @returns {Map<string, object>} Per person: changes, tests, folders, parts, revived, copied, boomerang, fires, widest (folders in a day).
 */
export function habits(commits, partOf) {
  const people = new Map();
  const [last, founders, queues] = [new Map(), new Map(), new Map()];
  const start = () => ({ changes: 0, tests: 0, folders: new Map(), parts: new Set(), revived: 0, copied: 0, boomerang: 0, fires: 0, widest: 0, day: null, today: null });
  for (const { login, time, files } of commits) {
    const p = people.get(login) || people.set(login, start()).get(login);
    const day = Math.floor(time / DAY);
    if (day !== p.day) Object.assign(p, { day, today: new Set() });
    let fire = false;
    for (const { path, add, del } of files) {
      const folder = folderOf(path);
      const before = last.get(path);
      if (!founders.has(folder)) founders.set(folder, login);
      if (!before && founders.get(folder) !== login) p.copied++;
      if (before && time - before.time > FORGOTTEN) p.revived++;
      if (before && before.login !== login && time > before.time && time - before.time < FIRE) fire = true;
      p.changes++;
      p.tests += Number(isTestPath(path));
      p.folders.set(folder, (p.folders.get(folder) || 0) + 1);
      p.parts.add(partOf(path));
      p.today.add(folder);
      const key = `${login} ${path}`; // lines they added lately and did not delete yet, oldest first
      const queue = (queues.get(key) || []).filter((q) => time - q.time <= BOOMERANG);
      for (let left = del; left && queue.length;) {
        const used = Math.min(left, queue[0].lines);
        p.boomerang += used;
        left -= used;
        queue[0].lines -= used;
        if (!queue[0].lines) queue.shift();
      }
      if (add) queue.push({ time, lines: add });
      queues.set(key, queue);
      last.set(path, { login, time });
    }
    p.fires += Number(fire);
    p.widest = Math.max(p.widest, p.today.size);
  }
  return people;
}

/**
 * Records about the habits.
 * @param {object[]} commits - Commits of people without merges, oldest first.
 * @param {Map<string, number>} lines - Source files of today.
 * @returns {object[]} Records, see live.js.
 */
export function habitRecords(commits, lines) {
  const base = focusFolder(new Map([...lines].filter(([path]) => !isTestPath(path))));
  const partOf = (path) => (path.startsWith(base) ? path.slice(base.length) : path).split('/').slice(0, -1).slice(0, 2).join('/') || '/';
  const people = [...habits(commits, partOf)];
  const each = (id, value, more) => ({ id, ...more, values: people.map(([login, p]) => [login, ...[value(p)].flat()]).filter(([, v]) => v != null) });
  const share = (p) => round((100 * p.tests) / p.changes);
  return [
    each('folders', (p) => p.folders.size), each('tornado', (p) => p.widest), each('chameleon', (p) => p.parts.size),
    each('homebody', (p) => (p.changes < MIN_CHANGES ? null : round((100 * Math.max(...p.folders.values())) / p.changes))),
    each('doublelife', (p) => (p.changes < MIN_CHANGES || !p.tests ? null : [Math.abs(share(p) - 50), share(p)]), { lowest: true }),
    each('necromancer', (p) => p.revived), each('copycat', (p) => p.copied), each('boomerang', (p) => p.boomerang), each('firefighter', (p) => p.fires),
  ];
}
