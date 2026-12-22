/**
 * @file Second screen (#live): a page to leave open next to the code. A big scene changes by itself (scenes.js, extras/); beside it, the
 * time, what happens on GitHub (feed.js), a focus timer (focus.js) and the music (corner.js). The edge of the screen glows with the state of
 * the checks. The controls appear when the pointer moves; the screen is kept on.
 */

import { fmtLongDay, fmtTime } from '../core/dates.js';
import { $, esc } from '../core/format.js';
import { t } from '../core/i18n.js';
import { drawToggle, iconButton, mediaIcon } from '../core/media.js';
import { enter } from '../core/motion.js';
import { followAccounts } from './accounts/follow.js';
import { ACCOUNT_SCENES } from './accounts/scene.js';
import { showTime } from './clock.js';
import { cornerHtml, wireCorner } from './corner.js';
import { createDeck, roundOf } from './extras/deck.js';
import { extraCards } from './extras/index.js';
import { dayFacts, wallFacts, wallRepos } from './facts.js';
import { followGitHub } from './feed.js';
import { wireFocus } from './focus.js';
import { createNews } from './news.js';
import { SCENES } from './scenes.js';
import { followVideos } from './videos/follow.js';

/** Hash of the page. */
export const WALL = 'live';

const SCENE_MS = 20000;
/** Time without moving after which the controls leave. */
const IDLE_MS = 3000;

/**
 * Frame of the page.
 * @returns {string} HTML.
 */
const frame = () => `<div class="wall"><section class="wall-stage"><div class="wall-scene"></div><nav class="wall-dots" aria-label="${esc(t('Scenes'))}"></nav></section>
  <aside class="wall-side"><header><div class="wall-time" dir="ltr"></div><div class="wall-date"></div><a class="wall-ci" target="_blank" rel="noopener" hidden></a></header>
    <section class="wall-feed"><h2><i class="live-dot"></i>${esc(t('Live on GitHub'))}</h2><ol class="feed"></ol></section>${cornerHtml()}</aside>
  <div class="wall-news" role="status"></div>
  <div class="wall-controls">${iconButton('do', 'pause', mediaIcon('pause'), t('Pause'))}${iconButton('do', 'full', '⛶', t('Full screen'))}
    <a class="btn" href="#"><span class="arrow">←</span> ${esc(t('Dashboard'))}</a></div></div>`;

/**
 * Changes the scene every few seconds, or on demand. Scenes without data are left out, and extra ones come between the others.
 * @param {HTMLElement} wall - Page.
 * @param {object} facts - Facts (facts.js); read again each time, since the live commits add to them.
 * @param {object} page - Page context.
 * @returns {{move: (by: number) => void, refresh: (changed: string[]) => void, pause: (on: boolean) => void, stop: () => void}} Controls;
 *   `refresh` draws the scene again when it is one of these, or when there was none.
 */
function runShow(wall, facts, page) {
  const dots = $('.wall-dots', wall);
  let names = [];
  let name;
  let turn = 0;
  let timer;
  let paused = false;
  const pick = createDeck();
  const show = (by) => {
    clearTimeout(timer);
    const cards = extraCards(facts, page, utcDay());
    const usual = Object.keys(SCENES).filter((id) => SCENES[id](facts, page, turn)); // GitHub can give one something to show
    names = roundOf(usual, Object.values(cards).some((list) => list.length));
    if (!names.length) { // a profile without activity: the rest of the page still lives
      name = null;
      dots.replaceChildren();
      $('.wall-scene', wall).innerHTML = `<div class="card"><div class="wall-empty"><span class="wall-icon">🌱</span><p>${esc(t('Nothing yet.'))}</p></div></div>`;
      return;
    }
    const index = Math.max(0, names.indexOf(name)) + by;
    if (index >= names.length) turn++;
    const at = (index + names.length) % names.length;
    name = names[at];
    const el = $('.wall-scene', wall);
    el.dataset.scene = name;
    el.innerHTML = `<div class="card">${SCENES[name]?.(facts, page, turn) ?? pick(`${turn} ${name}`, cards).draw()}</div>`;
    enter(el);
    dots.innerHTML = names.map((_, i) => `<button type="button" value="${i}" aria-label="${i + 1} / ${names.length}"${i === at ? ' aria-current="true"' : ''}><i></i></button>`).join('');
    if (!paused) timer = setTimeout(() => show(1), SCENE_MS);
  };
  dots.addEventListener('click', ({ target }) => target.closest('button') && show(Number(target.closest('button').value) - names.indexOf(name)));
  dots.style.setProperty('--scene', `${SCENE_MS}ms`);
  show(0);
  return {
    move: show,
    refresh: (changed) => (!name || changed.includes(name)) && show(0),
    pause: (on) => { paused = on; show(0); },
    stop: () => clearTimeout(timer),
  };
}

/**
 * Keeps the screen on while the page is visible, where the browser allows it.
 * @param {AbortSignal} signal - Ends it.
 * @returns {void}
 */
function stayAwake(signal) {
  let lock;
  const ask = async () => {
    if (document.hidden || !navigator.wakeLock) return;
    lock = await navigator.wakeLock.request('screen').catch(() => null); // refused on a low battery
    if (signal.aborted) lock?.release();
  };
  document.addEventListener('visibilitychange', ask, { signal });
  signal.addEventListener('abort', () => lock?.release());
  ask();
}

/**
 * Day of the numbers, which are counted in UTC.
 * @returns {string} YYYY-MM-DD.
 */
const utcDay = () => new Date().toISOString().slice(0, 10);

/**
 * Opens the page.
 * @param {HTMLElement} el - Element to fill.
 * @param {object} data - data.json content.
 * @param {object} page - Page context.
 * @returns {() => void} Closes it: timers, listeners and requests stop.
 */
export function openWall(el, data, page) {
  const end = new AbortController();
  const { signal } = end;
  el.innerHTML = frame();
  document.body.classList.add('wall-on');
  const wall = $('.wall', el);
  let day = utcDay();
  const facts = wallFacts(data, day);
  const show = runShow(wall, facts, page);
  const drawFocus = wireFocus(wall);
  wireCorner(wall, signal);

  const pause = $('[data-do=pause]', wall);
  const togglePause = () => {
    const on = wall.classList.toggle('paused');
    drawToggle(pause, on);
    show.pause(on);
  };
  const leaveFull = () => document.fullscreenElement && document.exitFullscreen();
  const toggleFull = () => leaveFull() || document.documentElement.requestFullscreen?.();
  pause.addEventListener('click', togglePause);
  wall.addEventListener('error', ({ target }) => target.matches('.sun img') && target.remove(), { capture: true }); // the name is under the picture
  $('[data-do=full]', wall).addEventListener('click', toggleFull);
  $('.wall-controls a', wall).addEventListener('click', leaveFull);
  document.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || (e.key === ' ' && e.target.matches('button, a'))) return; // space presses the button in focus
    const act = { ArrowRight: () => show.move(1), ArrowLeft: () => show.move(-1), ' ': togglePause, f: toggleFull }[e.key.length > 1 ? e.key : e.key.toLowerCase()];
    if (act) e.preventDefault();
    act?.();
  }, { signal });

  let idle;
  const wake = () => {
    clearTimeout(idle);
    wall.classList.remove('idle');
    idle = setTimeout(() => wall.classList.add('idle'), IDLE_MS);
  };
  for (const act of ['pointerdown', 'keydown']) document.addEventListener(act, wake, { signal });
  let last = '';
  document.addEventListener('pointermove', ({ screenX, screenY }) => { // browsers also send one when the page moves under a still pointer
    if (last !== (last = `${screenX} ${screenY}`)) wake();
  }, { signal });
  wake();

  const tick = () => {
    const now = new Date();
    if (showTime($('.wall-time', wall), fmtTime(now))) $('.wall-date', wall).textContent = fmtLongDay(now);
    if (day !== utcDay()) { // left open overnight: the count starts again
      day = utcDay();
      facts.today = dayFacts(data, day);
    }
    drawFocus();
  };
  tick();
  const seconds = setInterval(tick, 1000);
  stayAwake(signal);
  const announce = createNews($('.wall-news', wall), signal);
  followGitHub(wall, { repos: wallRepos(data), facts, page, since: data.generatedAt, signal, onChange: show.refresh, announce });
  if (facts.me) {
    followAccounts(facts.accounts, { signal, onChange: () => show.refresh(Object.keys(ACCOUNT_SCENES)), announce });
    followVideos(facts.videos, { signal, onChange: () => show.refresh(['videos']), announce });
  }

  return () => {
    end.abort();
    show.stop();
    clearInterval(seconds);
    clearTimeout(idle);
    document.body.classList.remove('wall-on');
  };
}
