/**
 * @file Movements made by JavaScript: cards that rise when they come into view, numbers that count up, small bursts. Those
 * of the style sheets are in css/motion.css. Nothing moves for people who ask for less motion.
 */

import { $$, fmtNum } from './format.js';

const COUNT_MS = 900;

/**
 * Whether the visitor asks for less motion.
 * @returns {boolean} True when nothing should move.
 */
export const isStill = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/**
 * Value shown while a number counts up: fast first, then slower.
 * @param {number} to - Final value.
 * @param {number} part - Part of the time spent, from 0 to 1.
 * @returns {number} Value with as many decimals as the final one.
 */
export function countAt(to, part) {
  const decimals = (String(to).split('.')[1] || '').length;
  return Number((to * (1 - (1 - Math.min(1, part)) ** 4)).toFixed(decimals));
}

/**
 * Makes the numbers of an element count up from zero. They are those written by counter().
 * @param {HTMLElement} el - Element.
 * @returns {void}
 */
function countUp(el) {
  for (const number of $$('[data-count]', el)) {
    const to = Number(number.dataset.count);
    const start = performance.now();
    const step = (now) => {
      const part = Math.max(0, (now - start) / COUNT_MS);
      number.textContent = fmtNum(part < 1 ? countAt(to, part) : to);
      if (part < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }
}

/**
 * A number that counts up when its card appears.
 * @param {number} n - Number.
 * @returns {string} HTML.
 */
export const counter = (n) => `<span data-count="${Number(n)}">${fmtNum(n)}</span>`;

/**
 * Makes the cards of a page that has just opened rise one after the other, each when it comes into view.
 * @param {HTMLElement} root - Page.
 * @returns {void}
 */
export function enter(root) {
  if (isStill()) return;
  const cards = $$('.card, .kpi, .hero, .pick-pills, h2.part, div.part', root).filter((el) => !el.parentElement.closest('.card, .hero, dialog'));
  const watcher = new IntersectionObserver((entries) => {
    entries.filter((e) => e.isIntersecting).forEach(({ target }, i) => {
      watcher.unobserve(target);
      target.style.setProperty('--wait', `${Math.min(i, 12) * 45}ms`);
      target.classList.add('in');
      countUp(target);
      target.addEventListener('animationend', (e) => {
        if (e.target === target) target.classList.remove('reveal', 'in');
      });
    });
  });
  for (const el of cards) {
    el.classList.add('reveal');
    watcher.observe(el);
  }
}

/**
 * Throws a few symbols around an element.
 * @param {HTMLElement} origin - Element they start from.
 * @param {string[]} symbols - Symbols, such as emojis.
 * @param {number} [n=14] - How many.
 * @returns {void}
 */
export function burst(origin, symbols, n = 14) {
  if (isStill()) return;
  const box = origin.getBoundingClientRect();
  const layer = document.createElement('div');
  layer.className = 'burst';
  Object.assign(layer.style, { left: `${box.left + box.width / 2}px`, top: `${box.top + box.height / 2}px` });
  layer.ariaHidden = 'true';
  (origin.closest('dialog') || document.body).append(layer); // a dialog is above the page
  const flights = Array.from({ length: n }, (_, i) => {
    const bit = document.createElement('span');
    bit.textContent = symbols[i % symbols.length];
    layer.append(bit);
    const angle = (i / n) * 2 * Math.PI + Math.random() * 0.4;
    const far = 90 + Math.random() * 90;
    const [x, y] = [Math.cos(angle) * far, Math.sin(angle) * far];
    const at = (dx, dy, scale) => `translate(-50%, -50%) translate(${dx}px, ${dy}px) rotate(${dx}deg) scale(${scale})`;
    return bit.animate([
      { transform: at(0, 0, 0.2), opacity: 1 },
      { transform: at(x, y - 30, 1), opacity: 1, offset: 0.5, easing: 'ease-in' },
      { transform: at(x * 1.15, y + 70, 0.7), opacity: 0 },
    ], { duration: 900 + Math.random() * 400, easing: 'cubic-bezier(.1, .8, .3, 1)' }).finished;
  });
  Promise.allSettled(flights).then(() => layer.remove());
}
