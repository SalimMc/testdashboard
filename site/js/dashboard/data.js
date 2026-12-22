/**
 * @file Reads data.json. index.html loads this module apart, so that the first reading starts before the other modules are there.
 */

/**
 * Reads data.json. The browser asks whether it has changed, and only downloads it again when it has.
 * @returns {Promise<object>} Its content.
 */
export const readData = () => fetch('data.json', { cache: 'no-cache' }).then((r) => (r.ok ? r.json() : Promise.reject(new Error(`data.json: HTTP ${r.status}`))));

/** First reading. */
export const firstData = readData();
firstData.catch(() => {}); // told by main.js, in the language of the visitor
