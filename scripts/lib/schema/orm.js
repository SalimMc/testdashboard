/**
 * @file Schema readers for models declared in code: Django, SQLAlchemy, Room and JPA entities, Mongoose
 * models, and Firestore collection names. Regex based: good enough for a dashboard, never executed.
 * Every entity reader returns { name, source, fields: [{ name, type }] }.
 */

/**
 * Text of a Python class body: the indented lines following the class line.
 * @param {string} text - Source.
 * @param {number} start - Index just after the class line.
 * @returns {string} The body.
 */
function pythonBody(text, start) {
  const lines = text.slice(start).split('\n');
  const body = [];
  for (const line of lines.slice(1)) {
    if (line.trim() && !/^\s/.test(line)) break;
    body.push(line);
  }
  return body.join('\n');
}

/**
 * Django models (class X(models.Model)) and SQLAlchemy models (class X(Base) / class X(db.Model)).
 * @param {string} text - Python source.
 * @returns {{name: string, source: string, fields: {name: string, type: string}[]}[]} Models.
 */
export function pythonModels(text) {
  const out = [];
  for (const m of text.matchAll(/^class\s+(\w+)\(([^)]*)\):[^\n]*$/gm)) {
    const bases = m[2];
    const source = /models\.Model\b/.test(bases) ? 'Django' : /\b(Base|db\.Model|DeclarativeBase|SQLModel)\b/.test(bases) ? 'SQLAlchemy' : null;
    if (!source) continue;
    const body = pythonBody(text, m.index);
    const fields = [...body.matchAll(/^\s+(\w+)\s*(?::\s*[^=\n]+)?=\s*(?:models\.(\w+)|(?:db\.)?(?:Column|mapped_column|Field)\(\s*(\w+)?)/gm)]
      .map((f) => ({ name: f[1], type: f[2] || f[3] || '' }));
    out.push({ name: m[1], source, fields });
  }
  return out;
}

/**
 * Room (Android) and JPA entities: a class annotated with @Entity, fields from its constructor or body.
 * @param {string} text - Kotlin or Java source.
 * @returns {{name: string, source: string, fields: {name: string, type: string}[]}[]} Entities.
 */
export function jvmEntities(text) {
  const out = [];
  for (const m of text.matchAll(/@Entity\b[^\n]*\n(?:\s*@[^\n]*\n)*\s*(?:public\s+)?(?:data\s+)?class\s+(\w+)\s*(\(([\s\S]*?)\)\s*[{:]?|\{)/g)) {
    const kotlinParams = m[3] || '';
    const kt = [...kotlinParams.matchAll(/(?:val|var)\s+(\w+)\s*:\s*([\w<>?, ]+?)\s*(?:=|,|$)/gm)].map((f) => ({ name: f[1], type: f[2].trim() }));
    let fields = kt;
    if (!fields.length) {
      const body = text.slice(m.index, text.indexOf('}', m.index + m[0].length) + 1);
      fields = [...body.matchAll(/^\s*(?:private|protected|public)\s+([\w<>, ]+)\s+(\w+)\s*;/gm)].map((f) => ({ name: f[2], type: f[1].trim() }));
    }
    out.push({ name: m[1], source: /\bdata\s+class|val\s/.test(m[0]) ? 'Room' : 'JPA', fields });
  }
  return out;
}

/**
 * Mongoose models: mongoose.model('Name', schema).
 * @param {string} text - JavaScript or TypeScript source.
 * @returns {{name: string, source: string, fields: object[]}[]} Models (fields are not read).
 */
export function mongooseModels(text) {
  return [...text.matchAll(/\bmodel\(\s*['"`](\w+)['"`]\s*,/g)].map((m) => ({ name: m[1], source: 'Mongoose', fields: [] }));
}

/**
 * Upper-case string constants of a source file (const val USERS = "users", static final String X = "x"…),
 * used to resolve collection names passed as constants.
 * @param {string} text - Source in any language.
 * @returns {Record<string, string>} Constant name -> string value.
 */
export function stringConstants(text) {
  const out = {};
  const re = /\b(?:const\s+val|val|const|let|var|static\s+final\s+String|final\s+String)\s+([A-Z][A-Z0-9_]*)\s*(?::\s*String)?\s*=\s*["'`]([\w-]+)["'`]/g;
  for (const m of text.matchAll(re)) out[m[1]] = m[2];
  return out;
}

/**
 * Firestore / Firebase collection names used in code: collection("name"), .collection('name'),
 * collection(db, "name") or collection(USERS) when USERS is a known string constant.
 * @param {string} text - Source in any language.
 * @param {Record<string, string>} [constants] - Known constants (see stringConstants()).
 * @returns {string[]} Collection names, possibly repeated.
 */
export function firestoreCollections(text, constants = {}) {
  const re = /\bcollection(?:Group)?\(\s*(?:[\w.]+\s*,\s*)?(?:['"`]([\w-]+)['"`]|([A-Z][A-Z0-9_]*))\s*\)/g;
  return [...text.matchAll(re)].map((m) => m[1] || constants[m[2]]).filter(Boolean);
}
