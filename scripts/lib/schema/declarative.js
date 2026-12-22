/**
 * @file Schema readers for declarative schema files: Prisma models and SQL CREATE TABLE statements.
 * Every reader returns entities: { name, source, fields: [{ name, type }] }.
 */

/**
 * Splits a list on the commas that are not inside parentheses.
 * @param {string} body - Text between the outer parentheses, of a CREATE TABLE for example.
 * @param {string} [opening] - Characters that open a nested part.
 * @param {string} [closing] - Characters that close it.
 * @returns {string[]} Trimmed column or constraint definitions.
 */
export function splitTopLevel(body, opening = '(', closing = ')') {
  const out = [];
  let depth = 0;
  let current = '';
  for (const ch of body) {
    if (opening.includes(ch)) depth++;
    if (closing.includes(ch)) depth--;
    if (ch === ',' && depth === 0) {
      out.push(current.trim());
      current = '';
    } else current += ch;
  }
  if (current.trim()) out.push(current.trim());
  return out;
}

/**
 * Finds the end of a parenthesized block.
 * @param {string} text - Source text.
 * @param {number} open - Index of the opening parenthesis.
 * @param {string} [opening] - Character that opens the block.
 * @param {string} [closing] - Character that closes it.
 * @returns {number} Index of the matching closing parenthesis, or -1.
 */
export function matchingParen(text, open, opening = '(', closing = ')') {
  let depth = 0;
  for (let i = open; i < text.length; i++) {
    if (text[i] === opening) depth++;
    else if (text[i] === closing && --depth === 0) return i;
  }
  return -1;
}

const CONSTRAINT = /^(constraint|primary|foreign|unique|check|key|index|fulltext|spatial)\b/i;

/**
 * Reads the tables of SQL CREATE TABLE statements (comments are removed first).
 * @param {string} text - SQL source.
 * @returns {{name: string, source: string, fields: {name: string, type: string}[]}[]} Tables in file order.
 */
export function sqlTables(text) {
  const sql = text.replace(/--[^\n]*/g, '').replace(/\/\*[\s\S]*?\*\//g, '');
  const tables = [];
  const re = /create\s+(?:or\s+replace\s+)?(?:temp(?:orary)?\s+)?table\s+(?:if\s+not\s+exists\s+)?([`"[\]\w.]+)\s*\(/gi;
  for (const m of sql.matchAll(re)) {
    const open = m.index + m[0].length - 1;
    const close = matchingParen(sql, open);
    if (close < 0) continue;
    const fields = splitTopLevel(sql.slice(open + 1, close))
      .filter((col) => col && !CONSTRAINT.test(col))
      .map((col) => {
        const m = /^([`"[\]\w.]+)\s*(\w+(?:\s*\([^)]*\))?)?/.exec(col);
        return { name: (m?.[1] || col).replace(/[`"[\]]/g, ''), type: m?.[2] || '' };
      });
    tables.push({ name: m[1].replace(/[`"[\]]/g, ''), source: 'SQL', fields });
  }
  return tables;
}

/**
 * Reads the models of a Prisma schema.
 * @param {string} text - Content of schema.prisma.
 * @returns {{name: string, source: string, fields: {name: string, type: string}[]}[]} Models in file order.
 */
export function prismaModels(text) {
  const models = [];
  for (const m of text.matchAll(/^\s*model\s+(\w+)\s*\{([\s\S]*?)^\s*\}/gm)) {
    const fields = m[2].split('\n')
      .map((line) => line.replace(/\/\/.*$/, '').trim())
      .filter((line) => line && !line.startsWith('@@'))
      .map((line) => {
        const [name, type = ''] = line.split(/\s+/);
        return { name, type };
      });
    models.push({ name: m[1], source: 'Prisma', fields });
  }
  return models;
}
