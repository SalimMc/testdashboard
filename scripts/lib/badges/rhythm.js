/**
 * @file Records about when people commit, and about odd numbers of lines. Pure functions: hours are those of the time
 * zone of the dashboard, weeks (or months) those of its settings.
 */

import { changed } from '../commit-facts.js';
import { byPerson, counts, mean, most, round, sum, values } from './people.js';

const DAY = 86400;
const HOUR = 3600;

/** Commits under which shares and averages say nothing about somebody. */
const MIN_COMMITS = 20;

/** Lines under which the balance between added and deleted says nothing. */
const MIN_LINES = 1000;

/** From one full moon to the next, and a known one (21 January 2000, 04:41 UTC), in seconds. */
const [MOON_MONTH, FULL_MOON] = [29.530588853 * DAY, 948429660];

/** Hour when a day of work starts: what is written before belongs to the evening. */
const MORNING = 5;

const tally = (items, key) => items.reduce((map, x) => map.set(key(x), (map.get(key(x)) || 0) + 1), new Map());
const highest = (map) => Math.max(0, ...map.values());

/**
 * Whether a number is prime.
 * @param {number} n - Number.
 * @returns {boolean} True for 2, 3, 5, 7, 11…
 */
export function isPrime(n) {
  if (n < 2) return false;
  for (let d = 2; d * d <= n; d++) if (n % d === 0) return false;
  return true;
}

/**
 * Whether a moment is within a day of a full moon (average cycle, right within a few hours).
 * @param {number} t - Unix seconds.
 * @returns {boolean} True under the full moon.
 */
export function underFullMoon(t) {
  const phase = (((t - FULL_MOON) % MOON_MONTH) + MOON_MONTH) % MOON_MONTH;
  return Math.min(phase, MOON_MONTH - phase) <= DAY;
}

/**
 * How far the hours of the commits are from their usual time, the day being a circle.
 * @param {number[]} hours - Hours with decimals.
 * @returns {number} Standard deviation in hours.
 */
export function hourSpread(hours) {
  const angles = hours.map((h) => (h / 24) * 2 * Math.PI);
  const r = Math.min(1, Math.hypot(mean(angles, Math.cos), mean(angles, Math.sin)));
  return (Math.sqrt(-2 * Math.log(Math.max(r, 1e-9))) * 24) / (2 * Math.PI);
}

/**
 * Records about the hours.
 * @param {object[]} commits - Commits of people without merges, oldest first.
 * @param {Function} clock - zonedClock().
 * @returns {object[]} Records, see live.js.
 */
export function hourRecords(commits, clock) {
  const people = byPerson(commits);
  const at = (c) => clock(c.time);
  const time = (c) => at(c).hour + at(c).minute / 60;
  const within = (from, to) => (c) => time(c) >= from && time(c) < to;
  const seconds = (c) => at(c).hour * HOUR + at(c).minute * 60 + (c.time % 60);
  const toMidnight = (c) => Math.min(seconds(c), DAY - seconds(c));
  const enough = (value) => (own) => (own.length < MIN_COMMITS ? null : value(own));
  const firstOfDay = (own) => { // `own` is in order: the first commit seen of a day is its first one
    const first = new Map();
    for (const c of own) {
      const day = time(c) < MORNING ? at(c).day - 1 : at(c).day;
      if (!first.has(day)) first.set(day, time(c) < MORNING ? time(c) + 24 : time(c));
    }
    return round(mean([...first.values()], (h) => h) * 60) * 60;
  };
  const shortNights = (own) => {
    const mornings = new Set(own.filter(within(5, 9)).map((c) => at(c).day));
    return new Set(own.filter(within(2, 5)).map((c) => at(c).day).filter((day) => mornings.has(day))).size;
  };
  return [
    { id: 'vampire', values: counts(commits.filter(within(2, 4))) },
    { id: 'nightshift', values: values(people, (own) => highest(tally(own.filter(within(0, 5)), (c) => at(c).day))) },
    { id: 'insomniac', values: values(people, shortNights) },
    { id: 'midnight', lowest: true, values: values(people, (own) => {
      const best = own.reduce((a, c) => (toMidnight(c) < toMidnight(a) ? c : a));
      return [toMidnight(best), seconds(best)];
    }) },
    { id: 'lateriser', values: values(people, enough(firstOfDay)) },
    { id: 'swissclock', lowest: true, values: values(people, enough((own) => round(hourSpread(own.map(time)), 1))) },
    { id: 'monday', lowest: true, values: values(people, enough((own) => round((100 * own.filter((c) => at(c).weekday === 0).length) / own.length))) },
    { id: 'fullmoon', values: counts(commits.filter((c) => underFullMoon(c.time))) },
    { id: 'salt', values: counts(commits.filter((c) => changed(c) > 0 && changed(c) === at(c).hour)) },
  ];
}

/**
 * Records about the periods of the dashboard (weeks or months).
 * @param {object[]} commits - Commits of people without merges, oldest first.
 * @param {import('../../../site/js/shared/period.js').Period} period - ctx.period.
 * @param {number} now - Unix seconds: the current period has no last commit yet.
 * @returns {object[]} Records, see live.js.
 */
export function periodRecords(commits, period, now) {
  const edges = new Map();
  for (const c of commits) {
    const start = period.start(c.time);
    edges.set(start, { first: edges.get(start)?.first || c, last: c });
  }
  const regularity = (own) => {
    const per = tally(own, (c) => period.start(c.time));
    const series = [];
    for (let p = period.start(own[0].time); p <= period.start(now); p = period.next(p)) series.push(per.get(p) || 0);
    if (own.length < MIN_COMMITS || series.length < 4) return null;
    const average = mean(series, (n) => n);
    return round((100 * Math.sqrt(mean(series, (n) => (n - average) ** 2))) / average);
  };
  const over = [...edges].filter(([start]) => start !== period.start(now)).map(([, e]) => e.last);
  return [
    { id: 'firstin', values: counts([...edges.values()].map((e) => e.first)) }, { id: 'sunset', values: counts(over) },
    { id: 'lastminute', values: counts(commits.filter((c) => period.next(period.start(c.time)) - c.time <= DAY)) },
    { id: 'metronome', lowest: true, values: values(byPerson(commits), regularity) },
  ];
}

/**
 * Records about numbers of lines and repeated messages.
 * @param {object[]} commits - Commits of people without merges, oldest first.
 * @returns {object[]} Records, see live.js.
 */
export function numberRecords(commits) {
  const people = byPerson(commits);
  const cleaningDays = (own) => {
    const days = new Map();
    for (const c of own) days.set(Math.floor(c.time / DAY), (days.get(Math.floor(c.time / DAY)) || 0) + c.del - c.add);
    return [...days.values()].filter((n) => n > 0).length;
  };
  const balance = (own) => {
    const total = sum(own, changed);
    const share = round((100 * sum(own, (c) => c.add)) / total);
    return total < MIN_LINES ? null : [Math.abs(share - 50), share];
  };
  const repeated = (own) => own.length - new Set(own.map((c) => c.subject.trim().toLowerCase().replace(/\s+/g, ' '))).size;
  const last = commits.at(-1);
  return [
    { id: 'yoyo', values: values(people, cleaningDays) }, { id: 'tightrope', lowest: true, values: values(people, balance) },
    { id: 'accountant', values: counts(commits.filter((c) => changed(c) >= 10 && changed(c) % 10 === 0)) }, { id: 'prime', values: counts(commits.filter((c) => isPrime(changed(c)))) },
    { id: 'parrot', values: values(people, repeated) }, { id: 'lastword', values: last ? [[last.login, most([last], (c) => c.time)]] : [] },
  ];
}
