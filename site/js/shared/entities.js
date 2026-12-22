/**
 * @file Entities of HTML and XML in plain texts of other sites. Shared between the browser and Node: standard JavaScript only.
 */

const NAMED = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };

/**
 * Text without its entities. The result is plain text: escape it before inserting it in HTML.
 * @param {string} text - For example "J&#252;rgen &amp; Co".
 * @returns {string} For example "Jürgen & Co"; unknown entities are left as they are.
 */
export const decodeEntities = (text) => String(text ?? '').replace(/&(?:#(\d{1,7})|#x([\da-f]{1,6})|(\w{2,4}));/gi, (all, decimal, hex, name) => {
  if (name) return NAMED[name.toLowerCase()] ?? all;
  const code = decimal ? Number(decimal) : parseInt(hex, 16);
  return code <= 0x10ffff ? String.fromCodePoint(code) : all;
});
