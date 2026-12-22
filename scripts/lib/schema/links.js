/**
 * @file What ties the pieces of a data model together: which entity holds or names another one, which entity a collection
 * stores, and what the code does with a collection. Pure functions.
 */

const MANY = /\[\]|\b(Mutable)?(List|Set|Map|Array|Collection|Sequence|Record)\b|^\[/;

/** Calls on a Firestore document or collection, in the Android, web, Flutter and Apple libraries. */
const OPERATIONS = {
  reads: /\bgetDocs?\(|\.get\((?=\)|document|doc|ref)|\.getDocuments?\(/gi,
  listens: /addSnapshotListener|onSnapshot\(|\.snapshots\(/g,
  writes: /\b(?:setDoc|addDoc|updateDoc)\(|\b(?:transaction|batch|\w*document|doc|\w*ref|\w*collection)(?:\([^()\n]{0,80}\))?\s{0,20}\.(?:set|add|update|setData|updateData)\(/gi,
  deletes: /\bdeleteDoc\(|\b(?:transaction|batch|\w*document|doc|\w*ref|\w*collection)(?:\([^()\n]{0,80}\))?\s{0,20}\.delete\(/gi,
};

/**
 * Counts what a file does with its collections.
 * @param {string} text - Source.
 * @returns {{reads: number, listens: number, writes: number, deletes: number}} Calls of each kind.
 */
export const operationsOf = (text) => Object.fromEntries(Object.entries(OPERATIONS).map(([kind, pattern]) => [kind, (text.match(pattern) || []).length]));

/**
 * Links between entities: a field of the type of another one, or named after it (`userId`, `chatIds`, `author_id`).
 * @param {{name: string, fields: {name: string, type: string}[]}[]} entities - Entities.
 * @returns {{from: string, to: string, field: string, many: boolean, by: 'type'|'id'}[]} One link per field.
 */
export function relationsOf(entities) {
  const names = new Map(entities.map((e) => [e.name.toLowerCase(), e.name]));
  const out = [];
  for (const { name: from, fields } of entities) {
    for (const { name: field, type } of fields) {
      const held = (type.match(/\w+/g) || []).map((word) => entities.some((e) => e.name === word) && word).find(Boolean);
      const id = /^(\w+?)_?ids?\??$/i.exec(field);
      const to = held || (id && names.get(id[1].replaceAll('_', '').toLowerCase()));
      if (to && to !== from) out.push({ from, to, field, many: MANY.test(type) || (!held && /s\??$/i.test(field)), by: held ? 'type' : 'id' });
    }
  }
  return out;
}

/**
 * Entity stored in a collection: `chats` holds Chat, `objects` holds PlacedObject.
 * @param {string} collection - Name of the collection.
 * @param {{name: string}[]} entities - Entities.
 * @returns {string | null} Name of the entity; the shortest one when several end the same way.
 */
export function entityOf(collection, entities) {
  const name = collection.replace(/[-_]/g, '').toLowerCase();
  const singular = [name, name.replace(/s$/, ''), name.replace(/es$/, ''), name.replace(/ies$/, 'y')];
  return entities.map((e) => e.name).filter((n) => singular.some((s) => n.toLowerCase().endsWith(s))).sort((a, b) => a.length - b.length)[0] || null;
}
