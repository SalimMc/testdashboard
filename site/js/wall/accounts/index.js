/**
 * @file The sites whose accounts the second screen of a person follows. One module per site turns its answers into the same facts,
 * which changes.js compares and scene.js draws. To add a site: its link in shared/link-lists.js, a module here.
 *
 * @typedef {object} Facts
 * @property {string} name - Name shown.
 * @property {string} [picture] - URL.
 * @property {{id: string, value: number, best?: number, trend?: number}[]} [ratings] - Ratings per speed of a game.
 * @property {{win: number, draw: number, loss: number}} [games] - Games finished.
 * @property {Record<string, number>} counts - Numbers: followers, members, reputation… (names: COUNTS in texts.js).
 * @property {object[]} lines - Last things that happened, newest first: icon, title or label (text to translate), note (text
 *   to translate), time (ISO), url, id.
 * @property {string[] | null} [fans] - Logins of the followers, when they are few.
 * @property {number} [wait] - Seconds the site asks to wait.
 *
 * @typedef {object} Reader
 * @property {number} every - Minutes between two readings of the site.
 * @property {(id: string, get: (url: string) => Promise<any>, before?: Facts) => Promise<Facts>} read - Reads an account; `before`:
 *   the facts already known, which can spare a request.
 */

import { chess } from './chess.js';
import { discord } from './discord.js';
import { github } from './github.js';
import { gitlab } from './gitlab.js';
import { lichess } from './lichess.js';
import { stackoverflow } from './stackoverflow.js';

/** Reader per site, with the keys of PLATFORMS (shared/link-lists.js). */
export const READERS = { chess, lichess, github, gitlab, stackoverflow, discord };
