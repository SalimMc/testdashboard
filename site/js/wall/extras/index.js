/**
 * @file Extra scenes of the second screen: cards that come between the usual scenes (scenes.js), another one each time, so that the
 * screen always has something new to say. Each kind of card gives what it has; deck.js picks the next one.
 */

import { memoryCards, numberCards, rhythmCards } from './numbers.js';
import { quizCards } from './quiz.js';
import { courseCards, medalCards, personCards, projectCards } from './zooms.js';

/**
 * Every card, per kind.
 * @param {object} facts - Facts (js/wall/facts.js).
 * @param {object} page - Page context.
 * @param {string} today - Day, YYYY-MM-DD.
 * @returns {Record<string, {id: string, draw: () => string}[]>} Cards; `draw` gives the HTML of the scene.
 */
export const extraCards = (facts, page, today) => ({
  number: numberCards(facts.data), memory: memoryCards(facts, today), rhythm: rhythmCards(facts.data), quiz: quizCards(facts.data, page), project: projectCards(facts.data),
  course: courseCards(facts.data), person: personCards(facts.data, page), medal: medalCards(facts.data),
});
