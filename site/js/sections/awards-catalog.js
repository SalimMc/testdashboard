/**
 * @file Units of the badges and of the achievements; icons, names and rules of the moments (scripts/lib/badges/fixed.js) and of
 * the achievements (scripts/lib/milestones.js), by id. The achievements share the names of the records (awards-live.js) that are
 * about the same thing.
 */

import { fmtDate } from '../core/dates.js';
import { fmtNum } from '../core/format.js';
import { count, later, t } from '../core/i18n.js';
import { LIVE } from './awards-live.js';

const MINUTE = 60;
const HOUR = 3600;
const DAY = 86400;

/**
 * Writes a duration with its biggest unit.
 * @param {number} seconds - Duration.
 * @returns {string} For example "3 days".
 */
function duration(seconds) {
  if (seconds < 2 * MINUTE) return count(seconds, 'second');
  if (seconds < 2 * HOUR) return count(Math.round(seconds / MINUTE), 'minute');
  return seconds < 2 * DAY ? count(Math.round(seconds / HOUR), 'hour') : count(Math.round(seconds / DAY), 'day');
}

/**
 * Writes a time of the day.
 * @param {number} seconds - Seconds since midnight.
 * @param {number} parts - 2 for hours and minutes, 3 to add the seconds.
 * @returns {string} For example "14:05".
 */
const clock = (seconds, parts) => [Math.floor(seconds / HOUR) % 24, Math.floor(seconds / MINUTE) % 60, seconds % 60].slice(0, parts).map((n, i) => String(n).padStart(i ? 2 : 1, '0')).join(':');

/** Writes a value, by unit. */
export const UNITS = {
  commits: (n) => count(n, 'commit'), lines: (n) => count(n, 'line'), days: (n) => count(n, 'day'), files: (n) => count(n, 'file'), pulls: (n) => count(n, 'pull request'),
  issues: (n) => count(n, 'issue'), languages: (n) => count(n, 'language'), repos: (n) => count(n, 'repository', 'repositories'), years: (n) => count(n, 'year'), number: fmtNum, duration, date: fmtDate,
  folders: (n) => count(n, 'folder'), reviews: (n) => count(n, 'review'), periods: (n) => count(n, 'period'), percent: (n) => `${fmtNum(n)}%`, spread: (n) => `±${fmtNum(n)}%`,
  hours: (n) => t('±{n} h', { n: fmtNum(n) }), clock: (n) => clock(n, 2), instant: (n) => clock(n, 3),
};

/** Fixed badges: [icon, name, rule]; {n} is the jubilee. */
export const FIXED = {
  founder: ['🐣', later('Founder'), later('wrote the very first commit')],
  firstmerge: ['🩸', later('First blood'), later('author of the first merged pull request')],
  firstcritic: ['🧐', later('First critic'), later('gave the very first review')],
  genesis: ['📜', later('Genesis'), later('opened the very first issue')],
  firsttest: ['🔬', later('Patient zero'), later('wrote the first test')],
  firstscreen: ['🖼️', later('First screen'), later('created the first screen')],
  firstconflict: ['🔀', later('First conflict'), later('first to bring the main branch into their own to catch up')],
  baptism: ['💧', later('Baptism'), later('put the very first label on an issue')],
  pullbaptism: ['🔖', later('PR baptism'), later('put the very first label on a pull request')],
  firstrevert: ['⏪', later('First revert'), later('was the first to undo a commit')],
  funeral: ['⚰️', later('First funeral'), later('author of the first pull request closed without a merge')],
  opener: ['🔔', later('Opener of period {n}'), later('wrote the first commit of period {n}')],
  commitjubilee: ['🎉', later('Commit {n}'), later('wrote commit number {n}')],
  linejubilee: ['✍️', later('Line {n}'), later('wrote line number {n}')],
  pulljubilee: ['🎂', later('Pull request {n}'), later('opened pull request number {n}')],
  issuejubilee: ['🎈', later('Issue {n}'), later('opened issue number {n}')],
};

const named = (id, rule, unit) => [LIVE[id][0], LIVE[id][1], rule, unit || LIVE[id][3]];

/** Achievements: [icon, name, rule, unit]. */
export const ACHIEVEMENTS = {
  ...Object.fromEntries([
    ['commits', later('commits written')], ['lines', later('lines added')], ['deleted', later('lines deleted')], ['merged', later('pull requests merged')], ['solved', later('issues solved')], ['opened', later('issues opened')],
    ['streak', later('days in a row with a commit')], ['volcano', later('lines changed in one day')], ['burst', later('commits within 10 minutes')], ['night', later('commits between midnight and 5:00')],
    ['early', later('commits between 5:00 and 9:00')], ['weekend', later('commits on Saturdays and Sundays')], ['mirror', later('commits at a mirror time (11:11, 12:21, 12:34…)')],
    ['polyglot', later('languages written')], ['tests', later('commits touching tests')],
  ].map(([id, rule]) => [id, named(id, rule)])),
  bugs: named('bugs', later('commits that repair something'), 'commits'),
  activedays: ['📅', later('Regular'), later('days with a commit'), 'days'],
  marathon: ['🏃', later('Marathon'), later('commits in one day'), 'commits'],
  explorer: ['🧭', later('Explorer'), later('repositories of this dashboard with their commits'), 'repos'],
  quickmerge: ['🚀', later('Speedrunner'), later('pull requests merged within an hour'), 'pulls'],
  veteran: ['🎖️', later('Veteran'), later('years on GitHub'), 'years'],
  stars: ['⭐', later('Superstar'), later('stars received'), 'number'],
  followers: ['👥', later('Influencer'), later('followers'), 'number'],
};

/** Levels of an achievement, lowest first. */
export const LEVELS = [later('Bronze'), later('Silver'), later('Gold'), later('Diamond')];
