/**
 * @file What the second screen does every minute. Nothing runs while the page is hidden.
 */

const MINUTE = 60000;

/**
 * Runs a task now, then every minute, never twice at the same time.
 * @param {(minute: number) => Promise<void>} task - Task; receives how many times it has run before.
 * @param {AbortSignal} signal - Ends it.
 * @returns {void}
 */
export function everyMinute(task, signal) {
  let times = 0;
  let running = false;
  const run = async () => {
    if (document.hidden || running || signal.aborted) return;
    running = true;
    try {
      await task(times++);
    } finally {
      running = false;
    }
  };
  run();
  const timer = setInterval(run, MINUTE);
  document.addEventListener('visibilitychange', () => times || run(), { signal }); // opened in a tab nobody looked at yet
  signal.addEventListener('abort', () => clearInterval(timer));
}
