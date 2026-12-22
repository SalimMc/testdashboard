/**
 * @file "Data model" section for projects with a database.
 *
 * Entities come from schema files (Prisma, SQL) and from models in code (Django, SQLAlchemy, Room, JPA,
 * Mongoose), or from the data classes of the model folders (Kotlin, Swift, TypeScript); collections from Firestore
 * calls; migrations from files in migrations/ folders.
 *
 * Output:
 *   { technologies: [string] (from the detection),
 *     entities: [{ name, source, file, fields: [{ name, type }] (MAX_FIELDS at most), allFields, created, creator, changed, people }],
 *     enums: [{ name, file, values: [string] }],
 *     relations: [{ from, to, field, many, by: 'type' | 'id' }] (between entities, see scripts/lib/schema/links.js),
 *     collections: [{ name, refs, files, entity: string | null, paths, people, operations: { reads, listens, writes, deletes } }]
 *       (Firestore, most referenced first; operations: calls in the files that use the collection),
 *     history: { weeks: [YYYY-MM-DD], changes: [number] } (commits that touched the files of the model),
 *     migrations: { count, weeks: [YYYY-MM-DD], added: [number], latest: [{ file, created, creator }] } }
 */

import { dataClasses, enumerations } from '../../lib/schema/classes.js';
import { prismaModels, sqlTables } from '../../lib/schema/declarative.js';
import { entityOf, operationsOf, relationsOf } from '../../lib/schema/links.js';
import { firestoreCollections, jvmEntities, mongooseModels, pythonModels, stringConstants } from '../../lib/schema/orm.js';
import { periodSeries } from '../../lib/time.js';
import { isTestPath } from '../../../site/js/shared/languages.js';

const MAX_SCANNED = 1500;
const MAX_ENTITIES = 300;
const MAX_FIELDS = 40;
const MIGRATION = /(^|\/)(migrations?|db\/migrate|migrate)\/[^/]+\.(sql|py|rb|php|js|ts|kt|java|go)$/;

/**
 * Picks the entity readers that apply to a file.
 * @param {string} path - Repository-relative path.
 * @returns {((text: string) => object[])[]} Readers.
 */
export function readersFor(path) {
  if (/\.prisma$/.test(path)) return [prismaModels];
  if (/\.sql$/.test(path)) return [sqlTables];
  if (/\.py$/.test(path)) return [pythonModels];
  if (/\.(kt|java)$/.test(path)) return [jvmEntities];
  if (/\.(m|c)?[jt]s$/.test(path)) return [mongooseModels];
  return [];
}

/**
 * Who changed a set of files, once each.
 * @param {string[]} files - Paths.
 * @param {Map<string, object>} histories - ctx.histories().
 * @returns {string[]} Logins.
 */
const peopleOf = (files, histories) => [...new Set(files.flatMap((f) => histories.get(f)?.authors || []))];

/**
 * Reads the model in the sources.
 * @param {{file: string, text: string}[]} sources - Files.
 * @returns {{entities: object[], enums: object[], collections: object[]}} What was found, without the history of the files.
 */
export function readModel(sources) {
  const [entities, enums, collections] = [[], [], new Map()];
  const constants = Object.assign({}, ...sources.map((s) => stringConstants(s.text)));
  for (const { file, text } of sources) {
    const declared = readersFor(file).flatMap((read) => read(text));
    const classes = dataClasses(file, text).filter((c) => !declared.some((e) => e.name === c.name)); // an @Entity is also a data class
    for (const e of [...declared, ...classes]) entities.push({ ...e, file });
    for (const e of enumerations(file, text)) enums.push({ ...e, file });
    for (const name of firestoreCollections(text, constants)) {
      const c = collections.get(name) || collections.set(name, { name, refs: 0, files: new Map() }).get(name);
      c.refs++;
      c.files.set(file, operationsOf(text));
    }
  }
  return { entities: entities.slice(0, MAX_ENTITIES), enums: enums.slice(0, MAX_ENTITIES), collections: [...collections.values()].sort((a, b) => b.refs - a.refs) };
}

/**
 * Builds the data model section.
 * @param {object} ctx - Repository context.
 * @param {object} detection - Detection result (for the technology list).
 * @returns {Promise<object>} The section data described above.
 */
export async function analyze(ctx, detection) {
  const paths = ctx.ownFiles().filter((p) => !isTestPath(p));
  const sources = paths.filter((p) => /\.(prisma|sql|py|kt|java|m?[jt]s|cjs|dart|swift)$/.test(p))
    .filter((p) => !MIGRATION.test(p) || /\.sql$/.test(p)) // migration code repeats the models
    .slice(0, MAX_SCANNED)
    .map((file) => ({ file, text: ctx.readText(file) }))
    .filter((s) => s.text);
  const { entities, enums, collections } = readModel(sources);
  const histories = await ctx.histories();
  const dates = (file) => ({ created: histories.get(file)?.created ?? null, creator: histories.get(file)?.creator ?? null });
  const migrations = paths.filter((p) => MIGRATION.test(p)).map((file) => ({ file, ...dates(file) }));
  const dated = migrations.filter((m) => m.created);
  const series = periodSeries(dated.map((m) => ({ t: m.created })), {}, ctx.period);
  const files = new Set([...entities, ...enums].map((e) => e.file));
  const changes = (await ctx.commits()).filter((c) => !c.merge && c.files.some((f) => files.has(f.path)));
  const growth = periodSeries(changes.map((c) => ({ t: c.time })), {}, ctx.period);
  return {
    technologies: detection?.traits?.database || [],
    entities: entities.map((e) => ({ ...e, fields: e.fields.slice(0, MAX_FIELDS), allFields: e.fields.length, ...dates(e.file), changed: histories.get(e.file)?.lastModified ?? null, people: peopleOf([e.file], histories) })),
    enums,
    relations: relationsOf(entities),
    collections: collections.map(({ name, refs, files: used }) => ({
      name, refs, files: used.size, entity: entityOf(name, entities), paths: [...used.keys()].slice(0, 10), people: peopleOf([...used.keys()], histories),
      operations: Object.fromEntries(['reads', 'listens', 'writes', 'deletes'].map((kind) => [kind, [...used.values()].reduce((n, o) => n + o[kind], 0)])),
    })),
    history: { weeks: growth.map((p) => p.start), changes: growth.map((p) => p.v) },
    migrations: {
      count: migrations.length,
      weeks: series.map((p) => p.start),
      added: series.map((p) => p.v),
      latest: dated.sort((a, b) => b.created - a.created).slice(0, 15),
    },
  };
}
