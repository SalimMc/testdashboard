/**
 * @file Reads the classes that only hold data, for the projects whose database has no schema (Firestore): Kotlin data
 * classes, Swift Codable structures, TypeScript interfaces, and the enumerations next to them. Regex based, never executed.
 */

import { matchingParen, splitTopLevel } from './declarative.js';

/** Folders where a project keeps its models: the same classes elsewhere describe the interface. */
const MODEL_FOLDER = /(^|\/)(models?|entit(y|ies)|domain|schemas?)\//i;

const withoutComments = (text) => text.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/[^\n]*/g, '');

/**
 * Text of a block in braces.
 * @param {string} text - Source.
 * @param {number} open - Index of the opening brace.
 * @returns {string} The content; empty when the block never ends.
 */
function block(text, open) {
  const end = matchingParen(text, open, '{', '}');
  return end < 0 ? '' : text.slice(open + 1, end);
}

/**
 * Kotlin data classes written at the top of a file.
 * @param {string} text - Source without comments.
 * @returns {object[]} Entities.
 */
function kotlinClasses(text) {
  return [...text.matchAll(/^(?:(?:internal|public) )?data class (\w+)[^\n({]{0,60}\(/gm)].filter((m) => !/State$/.test(m[1])).map((m) => {
    const open = m.index + m[0].length - 1;
    const end = matchingParen(text, open);
    const params = end < 0 ? [] : splitTopLevel(text.slice(open + 1, end).replaceAll('->', '→'), '([{<', ')]}>');
    const fields = params.map((p) => /\b(?:val|var) (\w+)\s*:\s*([^=]+)/.exec(p)).filter(Boolean).map((f) => ({ name: f[1], type: f[2].trim().replace(/\s+/g, ' ').replaceAll('→', '->') }));
    return { name: m[1], source: 'Kotlin', fields };
  });
}

/**
 * Swift structures and classes that can be stored.
 * @param {string} text - Source without comments.
 * @returns {object[]} Entities.
 */
const swiftClasses = (text) => [...text.matchAll(/^(?:public )?(?:final )?(?:struct|class) (\w+)\s*:[^\n{]*\b(?:Codable|Decodable|Encodable|Identifiable)\b[^\n{]*\{/gm)].map((m) => ({
  name: m[1], source: 'Swift', fields: [...block(text, m.index + m[0].length - 1).matchAll(/^\s*(?:@\w+(?:\([^)\n]*\))? )?(?:public )?(?:let|var) (\w+)\s*:\s*([^={\n]+)(?![^\n]*\{)/gm)].map((f) => ({ name: f[1], type: f[2].trim() })),
}));

/**
 * TypeScript interfaces and object types.
 * @param {string} text - Source without comments.
 * @returns {object[]} Entities.
 */
const typescriptClasses = (text) => [...text.matchAll(/^(?:export )?(?:interface (\w+)[^\n{]*|type (\w+) = )\{/gm)].map((m) => ({
  name: m[1] || m[2], source: 'TypeScript', fields: [...block(text, m.index + m[0].length - 1).matchAll(/^\s*(?:readonly )?(\w+\??)\s*:\s*([^;,\n]+)/gm)].map((f) => ({ name: f[1], type: f[2].trim() })),
}));

const READERS = [[/\.kt$/, kotlinClasses], [/\.swift$/, swiftClasses], [/\.tsx?$/, typescriptClasses]];

/**
 * Data classes of a file of the model.
 * @param {string} file - Repository-relative path.
 * @param {string} text - Content.
 * @returns {{name: string, source: string, fields: {name: string, type: string}[]}[]} Classes; none outside the folders of the model.
 */
export function dataClasses(file, text) {
  const read = MODEL_FOLDER.test(file) && READERS.find(([pattern]) => pattern.test(file))?.[1];
  return read ? read(withoutComments(text)).filter((e) => e.fields.length) : [];
}

/**
 * Enumerations of a file of the model (Kotlin, Java, Swift, TypeScript).
 * @param {string} file - Repository-relative path.
 * @param {string} text - Content.
 * @returns {{name: string, values: string[]}[]} Enumerations with their values.
 */
export function enumerations(file, text) {
  if (!MODEL_FOLDER.test(file) || !/\.(kt|java|swift|tsx?)$/.test(file)) return [];
  const code = withoutComments(text);
  return [...code.matchAll(/^(?:export |public |internal )*enum (?:class )?(\w+)[^\n{]*\{/gm)].map((m) => {
    const body = block(code, m.index + m[0].length - 1);
    const values = file.endsWith('.swift') ? [...body.matchAll(/^\s*case ([^\n(=]+)/gm)].flatMap((c) => c[1].split(',')) : splitTopLevel(body.split(';')[0], '([{', ')]}').map((v) => /^\w*/.exec(v.replace(/^(?:@\w+(?:\([^)]*\))?\s+)+/, ''))[0]);
    return { name: m[1], values: values.map((v) => v.trim()).filter(Boolean) };
  }).filter((e) => e.values.length);
}
