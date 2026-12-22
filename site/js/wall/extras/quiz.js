/**
 * @file Extra scenes that ask a question about the dashboard, and answer it a few seconds later (css/wall-extras.css).
 */

import { fmtHour, weekdayName } from '../../core/dates.js';
import { baseName, esc, fmtNum } from '../../core/format.js';
import { later, t } from '../../core/i18n.js';
import { nameOf } from '../../core/ui.js';
import { scene } from '../scene.js';
import { questionsOf } from './facts.js';

/** Per question: its text, and how an answer is written. */
const QUESTIONS = {
  project: [later('Which project has the most commits?'), baseName],
  size: [later('Which project has the most lines of code?'), baseName],
  language: [later('Which language has the most lines?'), (name) => name],
  course: [later('Which course has the most words?'), (name) => name],
  weekday: [later('Which day of the week has the most commits?'), (day) => weekdayName(Number(day), 'long')],
  hour: [later('At what time are the most commits written?'), (hour) => fmtHour(Number(hour))],
  merger: [later('Who has merged the most pull requests?'), (login, page) => nameOf(login, page.people)],
};

/**
 * Cards of the questions.
 * @param {object} data - data.json content.
 * @param {object} page - Page context.
 * @returns {{id: string, draw: () => string}[]} Cards.
 */
export const quizCards = (data, page) => questionsOf(data).map(({ id, choices, right }) => ({
  id,
  draw: () => {
    const [question, write] = QUESTIONS[id];
    const most = Math.max(...choices.map(([, n]) => n));
    return scene(t('Take a guess'), `<div class="wall-quiz"><p class="wall-mood">${esc(t(question))}</p><ul>${choices.map(([name, n], i) => `<li${name === right ? ' class="right"' : ''} style="--i:${i};--far:${((n / most) * 100).toFixed(1)}%">
      <i></i><strong dir="auto">${esc(write(name, page))}</strong><b>${fmtNum(n)}</b></li>`).join('')}</ul><div class="quiz-time"><i></i></div></div>`);
  },
}));
