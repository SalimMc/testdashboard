/**
 * @file Focus timer of the second screen: 25 minutes of work, then 5 of rest. It is kept in the browser, so it goes on when the
 * page is drawn again or reloaded.
 */

import { $, esc } from '../core/format.js';
import { t } from '../core/i18n.js';
import { burst } from '../core/motion.js';

const KEY = 'dashboard-focus';
const MINUTE = 60000;
/** Length of each phase. */
const PHASES = { work: 25 * MINUTE, rest: 5 * MINUTE };
/** A timer older than this was forgotten: it does not go on the next morning. */
const LONGEST = 8 * 60 * MINUTE;

/** When the timer was started (ms), or null. */
const startOf = () => Number(localStorage.getItem(KEY)) || null;

/**
 * Where a timer is.
 * @param {number | null} start - When it was started (ms), or null.
 * @param {number} now - Current time (ms).
 * @returns {{phase: 'idle'|'work'|'rest', left: number, part: number, round: number}} Phase, milliseconds left, part of the phase
 *   spent (0 to 1), and how many phases of work are finished.
 */
export function focusAt(start, now) {
  if (!start || start > now || now - start > LONGEST) return { phase: 'idle', left: PHASES.work, part: 0, round: 0 };
  const cycle = PHASES.work + PHASES.rest;
  const spent = (now - start) % cycle;
  const working = spent < PHASES.work;
  const gone = working ? spent : spent - PHASES.work;
  const length = working ? PHASES.work : PHASES.rest;
  return { phase: working ? 'work' : 'rest', left: length - gone, part: gone / length, round: Math.floor((now - start) / cycle) + (working ? 0 : 1) };
}

/**
 * Minutes and seconds left.
 * @param {number} ms - Milliseconds.
 * @returns {string} For example "24:59".
 */
export const clockOf = (ms) => [Math.floor(Math.ceil(ms / 1000) / 60), Math.ceil(ms / 1000) % 60].map((n) => String(n).padStart(2, '0')).join(':');

/**
 * The timer.
 * @returns {string} HTML; keep it going with wireFocus().
 */
export const focusHtml = () => `<button type="button" class="focus"><span class="focus-ring"><b dir="ltr"></b></span><span><strong></strong><span class="muted"></span></span></button>`;

/**
 * Starts and stops the timer on a click.
 * @param {HTMLElement} el - Element holding focusHtml().
 * @returns {() => void} Draws the timer; call it every second.
 */
export function wireFocus(el) {
  const button = $('.focus', el);
  let last = null;
  const draw = () => {
    const { phase, left, part, round } = focusAt(startOf(), Date.now());
    const texts = { idle: [t('Focus'), t('25 minutes, then a break')], work: [t('Focus'), t('Click to stop')], rest: [t('Break'), t('Stretch, drink, look far away')] };
    button.dataset.phase = phase;
    button.style.setProperty('--part', `${(part * 100).toFixed(2)}%`);
    $('b', button).textContent = clockOf(left);
    $('strong', button).textContent = `${texts[phase][0]}${round ? ` · ${'🍅'.repeat(Math.min(round, 6))}` : ''}`;
    $('.muted', button).innerHTML = esc(texts[phase][1]);
    if (last && last !== phase && phase !== 'idle' && last !== 'idle') burst(button, phase === 'rest' ? ['☕', '🌿', '🎉'] : ['🍅', '💪']);
    last = phase;
  };
  button.addEventListener('click', () => {
    if (focusAt(startOf(), Date.now()).phase === 'idle') localStorage.setItem(KEY, String(Date.now()));
    else localStorage.removeItem(KEY);
    draw();
  });
  draw();
  return draw;
}
