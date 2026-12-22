/**
 * @file What the extra scenes are made of, taken from data.json: the projects, the courses, the people, the weeks and the questions.
 * On the dashboard of a person, commits and lines are theirs. Pure functions.
 */

import { dataOf, ownerOf } from '../owner-facts.js';

/** Answers offered to a question. */
const CHOICES = 4;

const sum = (list) => list.reduce((a, b) => a + b, 0);

/**
 * Work of the person a dashboard is about.
 * @param {object} data - data.json content.
 * @returns {object | null | undefined} Data of the Work section; nothing when the dashboard is not about a person.
 */
const ownWork = (data) => ownerOf(data) && dataOf(data, 'work');

/**
 * Commits per day of the week and hour.
 * @param {object} data - data.json content.
 * @returns {number[][] | undefined} Seven days from Monday, of 24 hours.
 */
const heatmapOf = (data) => ownWork(data)?.heatmap || dataOf(data, 'activity')?.heatmap;

/**
 * Projects with what was done in each one.
 * @param {object} data - data.json content.
 * @returns {{repo: string, label?: string, language?: string, commits: number, lines?: number, people: number, merged?: number, weeks: number[]}[]}
 *   Projects with commits, the most active first.
 */
export function projectsOf(data) {
  const own = ownWork(data);
  const group = dataOf(data, 'projects');
  const known = new Map(group?.repos.map((r) => [r.repo, r]));
  const weeks = new Map((own || group)?.perRepo?.map((r) => [r.repo, r.commits]));
  return ((own || group)?.repos || []).filter((r) => r.commits).map((r) => {
    const all = known.get(r.repo);
    return {
      repo: r.repo, label: all?.label, language: all?.language, commits: r.commits, lines: all?.lines, people: all?.contributors || 0,
      merged: own ? r.prsMerged : all?.report?.merged, weeks: weeks.get(r.repo) || [],
    };
  }).sort((a, b) => b.commits - a.commits);
}

/**
 * Courses of every repository of notes.
 * @param {object} data - data.json content.
 * @returns {object[]} Courses with words (scripts/analyzers/repo/courses.js).
 */
export const coursesOf = (data) => data.sections.filter((s) => s.id === 'courses' && !s.error).flatMap((s) => s.data.courses).filter((c) => c.words);

/**
 * People to present: nobody on the dashboard of a person, which is about them.
 * @param {object} data - data.json content.
 * @returns {object[]} Contributors with the commits of their `weeks`.
 */
export function peopleOf(data) {
  const found = ownerOf(data) ? null : dataOf(data, 'contributors');
  const weeks = new Map(found?.weekly?.series?.map((s) => [s.login, s.commits]));
  return (found?.people || []).filter((p) => p.commits).map((p) => ({ ...p, weeks: weeks.get(p.login) || [] }));
}

/**
 * What was done in each period.
 * @param {object} data - data.json content.
 * @returns {{id: 'commits'|'added'|'merged'|'solved', starts: string[], values: number[]}[]} Series with something in two periods at least.
 */
export function rhythmsOf(data) {
  const own = ownWork(data);
  const periods = dataOf(data, 'activity')?.periods || [];
  const mine = (key) => own.weeks.map((_, i) => sum(own.perRepo.map((r) => r[key][i] || 0)));
  const all = (key) => periods.map((p) => p[key]);
  const [starts, series] = own?.perRepo ? [own.weeks, { commits: mine('commits'), added: mine('added'), merged: mine('merged') }]
    : [all('start'), { commits: all('commits'), added: all('add'), merged: all('prsMerged'), solved: all('issuesSolved') }];
  return Object.entries(series).map(([id, values]) => ({ id, starts, values })).filter((s) => s.values.filter(Boolean).length > 1);
}

/**
 * Numbers for the cards that say a single one.
 * @param {object} data - data.json content.
 * @returns {object} Numbers; undefined, null, NaN or 0 when they are not known.
 */
export function totalsOf(data) {
  const own = ownWork(data);
  const activity = dataOf(data, 'activity');
  const code = dataOf(data, 'code');
  const days = heatmapOf(data);
  const perDay = days?.map(sum);
  return {
    commits: own ? own.commits : sum(activity?.commits || []), written: own ? own.add : sum(activity?.added || []), deleted: own ? own.del : sum(activity?.deleted || []),
    activeDays: (own || activity)?.activeDays, perDay, night: days && sum(days.flatMap((day) => day.slice(0, 5))), weekend: perDay && (perDay[5] + perDay[6]) / sum(perDay),
    tests: code && code.testLines / (code.lines + code.testLines), hoursToMerge: (own || dataOf(data, 'pull-requests'))?.medianHoursToMerge, first: own?.first,
    words: sum(coursesOf(data).map((c) => c.words)),
  };
}

/**
 * Past days that mirror today: a week ago, a month ago…
 * @param {{days: [string, number][]} | null} work - Days of work (facts.js).
 * @param {string} today - Day, YYYY-MM-DD.
 * @returns {{ago: number, day: string, n: number}[]} Those with some work.
 */
export function memoriesOf(work, today) {
  const counts = new Map(work?.days);
  return [7, 30, 60, 100, 200, 365].map((ago) => {
    const day = new Date(Date.parse(today) - ago * 86400000).toISOString().slice(0, 10);
    return { ago, day, n: counts.get(day) || 0 };
  }).filter((m) => m.n);
}

/**
 * Makes a question of a ranking.
 * @param {string} id - Question.
 * @param {[string, number][]} ranking - Names and values.
 * @returns {{id: string, choices: [string, number][], right: string} | null} The answer among the next ones, in the order of their
 *   names; null when there are too few, or no single winner.
 */
export function questionOf(id, ranking) {
  const best = ranking.filter(([, n]) => n).sort((a, b) => b[1] - a[1]).slice(0, CHOICES);
  if (best.length < 3 || best[0][1] === best[1][1]) return null;
  return { id, right: best[0][0], choices: [...best].sort((a, b) => a[0].localeCompare(b[0], undefined, { numeric: true })) };
}

/**
 * Questions about the dashboard.
 * @param {object} data - data.json content.
 * @returns {object[]} Questions (questionOf()): `project`, `size`, `language`, `course`, `weekday` and `hour` (with indexes as names), `merger`.
 */
export function questionsOf(data) {
  const projects = projectsOf(data);
  const languages = ownWork(data)?.languages || dataOf(data, 'code')?.languages || [];
  const days = heatmapOf(data) || [];
  return [
    questionOf('project', projects.map((p) => [p.repo, p.commits])), questionOf('size', projects.map((p) => [p.repo, p.lines])),
    questionOf('language', languages.map((l) => [l.language, l.lines])), questionOf('course', coursesOf(data).map((c) => [c.title, c.words])),
    questionOf('weekday', days.map((day, i) => [String(i), sum(day)])), questionOf('hour', [...Array(24).keys()].map((h) => [String(h), sum(days.map((day) => day[h]))])),
    questionOf('merger', peopleOf(data).map((p) => [p.login, p.prsMerged])),
  ].filter(Boolean);
}
