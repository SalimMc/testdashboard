/**
 * @file Memory of the GitHub facts already read, so that opening the setup page again costs no request: those the
 * build wrote in data.json, then those this browser has read (localStorage; public facts only).
 */

const STORAGE_KEY = 'dashboard-github';
const HOUR = 3600000;
const KEPT = 7 * 24 * HOUR; // older facts are forgotten

/** How long a fact is used without asking GitHub again. */
export const FRESH = Object.freeze({ short: HOUR, long: 24 * HOUR });

let facts = new Map();
let save = () => {};

/**
 * Starts the memory.
 * @param {Storage | null} storage - localStorage, or null when it cannot be used.
 * @param {{engine?: string, known?: Record<string, object>, generatedAt?: string}} data - data.json: facts saved by
 *   another engine version are dropped, since their form may have changed.
 * @param {number} [now] - Milliseconds.
 * @returns {void}
 */
export function openMemory(storage, { engine = null, known = {}, generatedAt }, now = Date.now()) {
  let saved = null;
  try {
    saved = JSON.parse(storage.getItem(STORAGE_KEY));
  } catch {
    // Nothing usable: start empty.
  }
  facts = new Map(Object.entries(saved?.engine === engine ? saved.facts : {}).filter(([, f]) => now - f.at < KEPT));
  const at = Date.parse(generatedAt);
  for (const [key, value] of Object.entries(known)) if (!(facts.get(key)?.at > at)) facts.set(key, { at, value });
  save = () => {
    try {
      storage.setItem(STORAGE_KEY, JSON.stringify({ engine, facts: Object.fromEntries(facts) }));
    } catch {
      // Storage full or forbidden: the facts last until the page closes.
    }
  };
}

/**
 * Gives a fact from the memory while it is fresh, otherwise reads it. When GitHub cannot answer (error marked
 * `unavailable`), an older value is better than none.
 * @param {string} key - factKey().
 * @param {number} fresh - Age up to which the memory is enough (FRESH).
 * @param {() => Promise<any>} read - Reads the fact.
 * @param {number} [now] - Milliseconds.
 * @returns {Promise<any>} The fact.
 */
export async function recall(key, fresh, read, now = Date.now()) {
  const known = facts.get(key);
  if (known && now - known.at < fresh) return known.value;
  try {
    const value = await read();
    facts.set(key, { at: now, value });
    save();
    return value;
  } catch (err) {
    if (known && err.unavailable) return known.value;
    throw err;
  }
}
