/**
 * @file Languages of the interface. The English text is the key: t('Open issues') returns its translation, or the
 * English text itself. Dictionaries are in site/js/i18n/<language>/ and loaded on demand; a test checks that each of
 * them translates every text (tests/i18n.test.js). Data from GitHub (titles, names, labels) is never translated.
 */

/** Languages offered, with their own name; `locale` writes the numbers and the dates. */
export const LANGUAGES = [
  { id: 'en', name: 'English', locale: 'en-US' },
  { id: 'fr', name: 'Français', locale: 'fr-FR' },
  { id: 'es', name: 'Español', locale: 'es-ES' },
  { id: 'cs', code: 'CZ', name: 'Čeština', locale: 'cs-CZ' },
  { id: 'ar', name: 'العربية', locale: 'ar-u-nu-latn', rtl: true },
];

const KEY = 'dashboard-language';
let current = LANGUAGES[0];
let texts = {};

/**
 * Language in use.
 * @returns {{id: string, name: string, locale: string, rtl?: boolean}} Entry of LANGUAGES.
 */
export const language = () => current;

const formatters = new Map();

/**
 * Formatter of the language in use. Each one is kept: making one takes far longer than using it, and a page writes hundreds of dates.
 * @param {'DateTimeFormat'|'NumberFormat'|'PluralRules'|'RelativeTimeFormat'} kind - Class of Intl.
 * @param {object} [options] - Its options.
 * @returns {object} Formatter.
 */
export function intl(kind, options = {}) {
  const key = `${kind} ${current.locale} ${JSON.stringify(options)}`;
  if (!formatters.has(key)) formatters.set(key, new Intl[kind](current.locale, options));
  return formatters.get(key);
}

/**
 * Whether the page is read from right to left.
 * @returns {boolean} True in Arabic.
 */
export const isRtl = () => Boolean(current.rtl);

/**
 * Language to start with.
 * @param {string | null} saved - Language chosen before.
 * @param {readonly string[]} wanted - Languages of the browser, preferred first.
 * @returns {string} Language id: the choice, else the first browser language that is offered, else English.
 */
export function pickLanguage(saved, wanted) {
  const known = (id) => LANGUAGES.some((l) => l.id === id);
  return known(saved) ? saved : wanted.map((w) => w.slice(0, 2).toLowerCase()).find(known) || 'en';
}

/**
 * Writes the values of a text in place of {name}.
 * @param {string} text - Text.
 * @param {Record<string, unknown>} params - Values.
 * @returns {string} Filled text.
 */
const fill = (text, params) => text.replace(/\{(\w+)\}/g, (all, name) => (name in params ? String(params[name]) : all));

/**
 * Translates a text of the interface.
 * @param {string} key - English text, with {name} where values go.
 * @param {Record<string, unknown>} [params] - Values.
 * @returns {string} Plain text: escape it before inserting it in HTML.
 */
export const t = (key, params) => {
  const text = texts[key] ?? key;
  return params ? fill(text, params) : text;
};

/**
 * Marks a text that t() translates later, through a variable, so that the test of the dictionaries finds it.
 * @param {string} key - English text.
 * @returns {string} The same text.
 */
export const later = (key) => key;

/**
 * Writes a count with its word in the right plural form: count(3, 'commit') is "3 commits", "3 عمليات إيداع"…
 * @param {number} n - Count.
 * @param {string} word - English singular; dictionaries hold its forms under "# word", one per plural category.
 * @param {string} [many] - English plural, when it is not the word with an "s".
 * @returns {string} Plain text.
 */
export function count(n, word, many = `${word}s`) {
  const number = intl('NumberFormat').format(n);
  const forms = texts[`# ${word}`];
  if (!forms) return `${number} ${n === 1 ? word : many}`;
  return (forms[intl('PluralRules').select(n)] || forms.other).replace('#', number);
}

/**
 * Loads a language and applies it to the page (<html lang> and reading direction).
 * @param {string[]} parts - Files of site/js/i18n/<language>/ the page needs.
 * @param {string} [id] - Language; by default the one chosen before, or the browser's.
 * @returns {Promise<void>} Resolves when t() uses it.
 */
export async function loadLanguage(parts, id = pickLanguage(localStorage.getItem(KEY), navigator.languages)) {
  current = LANGUAGES.find((l) => l.id === id);
  const files = id === 'en' ? [] : await Promise.all(parts.map((part) => import(`../i18n/${id}/${part}.js`).catch(() => ({ default: {} })))); // the page still works in English
  texts = Object.assign({}, ...files.map((f) => f.default));
  Object.assign(document.documentElement, { lang: id, dir: current.rtl ? 'rtl' : 'ltr' });
}

/**
 * Uses a dictionary without a page, for tests.
 * @param {string} id - Language id.
 * @param {Record<string, string | Record<string, string>>} dictionary - Texts.
 * @returns {void}
 */
export function useDictionary(id, dictionary) {
  current = LANGUAGES.find((l) => l.id === id);
  texts = dictionary;
}

/**
 * Changes the language and remembers it.
 * @param {string[]} parts - See loadLanguage().
 * @param {string} id - Language.
 * @returns {Promise<void>} Resolves when t() uses it.
 */
export function chooseLanguage(parts, id) {
  localStorage.setItem(KEY, id);
  return loadLanguage(parts, id);
}

/**
 * Translates the fixed texts of a page: [data-t] elements, and their [data-t-title] attributes.
 * @param {ParentNode} [root=document] - Where to look.
 * @returns {void}
 */
export function translatePage(root = document) {
  for (const el of root.querySelectorAll('[data-t]')) el.textContent = t(el.dataset.t);
  for (const el of root.querySelectorAll('[data-t-title]')) Object.assign(el, { title: t(el.dataset.tTitle), ariaLabel: t(el.dataset.tTitle) });
}
