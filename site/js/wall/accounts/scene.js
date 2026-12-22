/**
 * @file Scenes of the accounts of a person on other sites: four accounts each, with what changed since the last visit.
 */

import { ago, esc, fmtNum, fmtSigned } from '../../core/format.js';
import { t } from '../../core/i18n.js';
import { counter } from '../../core/motion.js';
import { LINK_LISTS, PLATFORMS } from '../../shared/link-lists.js';
import { scene } from '../scene.js';
import { COUNTS, SPEEDS } from './texts.js';

const PER_SCENE = 4;
/** Lines of an account that is alone on its scene, and of the others. */
const [MANY_LINES, FEW_LINES] = [4, 2];
/** Counts that go up and down all day: how they moved says nothing. */
const MOVING = ['today', 'online'];

/**
 * A number, and how it moved since the last visit.
 * @param {string} name - Name (plain text).
 * @param {number} value - Number.
 * @param {number | undefined} before - Number at the end of the last visit.
 * @param {string} [note] - Small text under it (plain text).
 * @returns {string} HTML.
 */
function number(name, value, before, note = '') {
  const by = before == null ? 0 : value - before;
  const moved = by ? ` <small class="${by > 0 ? 'up' : 'down'}" dir="ltr">${esc(fmtSigned(by))}</small>` : '';
  return `<div><dt>${esc(name)}</dt><dd>${counter(value)}${moved}</dd>${note ? `<span class="muted small">${esc(note)}</span>` : ''}</div>`;
}

/**
 * Bar of the games won, drawn and lost.
 * @param {{win: number, draw: number, loss: number}} games - Games.
 * @returns {string} HTML, empty without a game.
 */
function gamesBar({ win, draw, loss }) {
  const all = win + draw + loss;
  if (!all) return '';
  const part = (n, tone) => `<i style="width:${((n / all) * 100).toFixed(1)}%;--tone:var(--${tone})"></i>`;
  const text = t('{win} won · {draw} drawn · {loss} lost', { win: fmtNum(win), draw: fmtNum(draw), loss: fmtNum(loss) });
  return `<div class="account-games"><div>${part(win, 'ok')}${part(draw, 'muted')}${part(loss, 'bad')}</div><span class="muted small">${esc(text)}</span></div>`;
}

/**
 * One of the last things that happened.
 * @param {object} line - See Facts in index.js.
 * @returns {string} HTML.
 */
function lineHtml({ icon, title, label, note, time, url }) {
  const text = esc(label ? t(label) : title);
  const more = [note && t(note), time && ago(time)].filter(Boolean).join(' · ');
  return `<li><span>${icon}</span>${url ? `<a class="item" dir="auto" href="${esc(url)}" target="_blank" rel="noopener">${text}</a>` : `<span class="item" dir="auto">${text}</span>`}<span class="muted small">${esc(more)}</span></li>`;
}

/**
 * Card of an account.
 * @param {{platform: string, id: string, url: string}} account - Account.
 * @param {{now: object, base: object} | undefined} entry - What is remembered (follow.js); nothing when the link leads nowhere.
 * @param {number} i - Position.
 * @param {number} lines - Most lines.
 * @returns {string} HTML.
 */
function accountCard({ platform, id, url }, entry, i, lines) {
  const { now, base } = entry || {};
  const site = PLATFORMS[platform].name;
  const face = now?.picture ? `<img src="${esc(now.picture)}" alt="">` : `<span class="account-letter">${esc(site[0])}</span>`;
  const head = `<header>${face}<div><a href="${esc(url)}" target="_blank" rel="noopener"><bdi>${esc(now?.name || id)}</bdi></a><span class="muted">${esc(site)}</span></div></header>`;
  if (!now) return `<li style="--i:${i}">${head}<p class="muted">${esc(t('This account was not found.'))}</p></li>`;
  const noteOf = ({ best, trend }) => (best ? t('best {n}', { n: fmtNum(best) }) : trend ? t('trend {n}', { n: `\u200e${fmtSigned(trend)}` }) : '');
  const ratings = (now.ratings || []).map((r) => number(t(SPEEDS[r.id]), r.value, base.ratings?.find((b) => b.id === r.id)?.value, noteOf(r)));
  const counts = Object.entries(now.counts).filter(([key, n]) => COUNTS[key] && (n || (n === 0 && key === 'followers')))
    .map(([key, n]) => number(t(COUNTS[key]), n, MOVING.includes(key) ? undefined : base.counts[key]));
  return `<li style="--i:${i}">${head}<dl>${ratings.join('')}${counts.join('')}</dl>${now.games ? gamesBar(now.games) : ''}${now.lines.length ? `<ul>${now.lines.slice(0, lines).map(lineHtml).join('')}</ul>` : ''}</li>`;
}

/**
 * Scene of some accounts.
 * @param {number} at - Position of the scene.
 * @returns {(facts: object) => string} Scene: HTML, empty until something is known.
 */
const accountsScene = (at) => ({ accounts }) => {
  const known = (accounts?.list || []).filter((a) => accounts.state[a.url] || accounts.missing.has(a.url));
  const shown = known.slice(at * PER_SCENE, (at + 1) * PER_SCENE);
  if (!shown.length) return '';
  const lines = shown.length > 1 ? FEW_LINES : MANY_LINES;
  return scene(t('Your accounts'), `<ul class="wall-accounts" data-n="${shown.length}">${shown.map((a, i) => accountCard(a, accounts.state[a.url], i, lines)).join('')}</ul>`);
};

/** Scenes by name: as many as the longest list needs. */
export const ACCOUNT_SCENES = Object.fromEntries(Array.from({ length: Math.ceil(LINK_LISTS.accounts.max / PER_SCENE) }, (_, i) => [i ? `accounts${i + 1}` : 'accounts', accountsScene(i)]));
