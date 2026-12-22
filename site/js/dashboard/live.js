/**
 * @file Keeps an open dashboard up to date: looks for a newer data.json once an hour, at five past (10:05, 11:05…),
 * and when the visitor comes back to the tab.
 */

/** Minute of each hour at which the page looks for new data. */
const MINUTE = 5;

/**
 * Time left before the next check.
 * @param {Date} now - Current time.
 * @returns {number} Milliseconds until the visitor's clock is at MINUTE again, never 0.
 */
export function untilNextCheck(now) {
  const next = new Date(now);
  next.setMinutes(MINUTE, 0, 0);
  const left = next - now;
  return left > 0 ? left : left + 3600000;
}

/**
 * What to do with the data just read.
 * @param {object} shown - data.json on screen.
 * @param {object} found - data.json of the site now.
 * @returns {'keep'|'draw'|'reload'} "reload" when the code of the site changed too, or when the dashboard is no longer configured.
 */
export function updateFor(shown, found) {
  if (found.configured && found.generatedAt === shown.generatedAt) return 'keep';
  return found.configured && found.engine === shown.engine ? 'draw' : 'reload';
}

/**
 * Starts the checks.
 * @param {() => Promise<object>} read - Reads data.json; when it fails, the next check tries again.
 * @param {(found: object) => void} onData - Called with what was read.
 * @returns {void}
 */
export function watchData(read, onData) {
  const check = () => read().then(onData, () => {}); // offline, or being deployed
  const plan = () => setTimeout(() => {
    check();
    plan();
  }, untilNextCheck(new Date()));
  plan();
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) check();
  });
}
