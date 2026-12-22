/**
 * @file Records read in the details of the pull requests and issues (scripts/lib/item-facts.js): sizes, drafts, reviews,
 * requests and reopenings. Pure functions.
 */

import { median } from '../../../site/js/shared/item-stats.js';
import { byPerson, counts, mean, most, round, sum, values } from './people.js';

const DAY = 86400;

/** Pull requests or reviews under which an average says nothing. */
const MIN_ITEMS = 3;

/** Lines under which the ratio between deleted and added says nothing. */
const MIN_LINES = 100;

const size = (p) => p.add + p.del;

/**
 * Reviews given by somebody else than the author.
 * @param {object} p - Facts of a pull request.
 * @returns {object[]} Reviews, oldest first.
 */
export const peers = (p) => p.reviews.filter((r) => r.login !== p.login);

/**
 * Longest run of reviews of one person on a pull request without approving it.
 * @param {object[]} pulls - Pull requests.
 * @returns {{login: string, run: number}[]} One entry per person and pull request.
 */
function resistance(pulls) {
  return pulls.flatMap((p) => [...byPerson(peers(p))].map(([login, own]) => {
    let [run, best] = [0, 0];
    for (const r of own) {
      run = r.state === 'approved' ? 0 : run + 1;
      best = Math.max(best, run);
    }
    return { login, run: best };
  }));
}

/**
 * Time each person took to answer the requests for their review.
 * @param {object[]} pulls - Pull requests.
 * @returns {{login: string, time: number}[]} One entry per request answered, in seconds.
 */
const answers = (pulls) => pulls.flatMap((p) => p.requests.map(({ login, time }) => ({ login, time: p.reviews.find((r) => r.login === login && r.time >= time)?.time - time })).filter((a) => a.time >= 0));

/**
 * Reviews exchanged by the pairs who review each other.
 * @param {{login: string, author: string | null}[]} given - Reviews.
 * @returns {Array[]} [login, reviews, reviews, partner].
 */
function buddies(given) {
  const pairs = new Map();
  for (const { login, author } of given) {
    if (!author) continue;
    const [a, b] = [login, author].sort();
    const key = `${a} ${b}`;
    const pair = pairs.get(key) || pairs.set(key, { a, b, fromA: 0, fromB: 0 }).get(key);
    pair[login === a ? 'fromA' : 'fromB']++;
  }
  return [...pairs.values()].filter((p) => p.fromA && p.fromB).map((p) => [p.a, p.fromA + p.fromB, p.fromA + p.fromB, p.b]);
}

/**
 * Records about the size and the life of pull requests.
 * @param {object[]} pulls - Facts of the pull requests.
 * @returns {object[]} Records, see live.js.
 */
export function pullRecords(pulls) {
  const merged = pulls.filter((p) => p.merged);
  const people = byPerson(merged);
  return [
    { id: 'mammoth', values: values(people, (own) => most(own, size)) }, { id: 'feather', lowest: true, values: values(people, (own) => (own.length < MIN_ITEMS ? null : round(mean(own, size)))) },
    { id: 'draft', values: values(byPerson(pulls), (own) => sum(own, (p) => p.draft)) }, { id: 'oneshot', values: counts(merged.filter((p) => p.commits === 1)) },
    { id: 'slowburn', values: values(people, (own) => most(own, (p) => (p.started ? p.merged - p.started : 0))) },
    { id: 'wizard', values: values(byPerson(merged.filter((p) => size(p) >= MIN_LINES)), (own) => round(most(own, (p) => p.del / Math.max(1, p.add)), 1)) },
  ];
}

/**
 * Records about reviews and reopenings.
 * @param {object[]} pulls - Facts of the pull requests.
 * @param {object[]} issues - Facts of the issues.
 * @returns {object[]} Records, see live.js.
 */
export function reviewRecords(pulls, issues) {
  const given = pulls.flatMap((p) => peers(p).map((r) => ({ ...r, author: p.login })));
  const people = byPerson(given);
  const waited = byPerson(answers(pulls));
  const own = pulls.flatMap((p) => p.reviews.filter((r) => r.login === p.login).map((r) => ({ login: p.login, comments: Math.max(1, r.comments) })));
  const late = pulls.filter((p) => peers(p)[0]?.time - p.created > 2 * DAY).map((p) => peers(p)[0]);
  return [
    { id: 'sauron', values: counts(given) }, { id: 'flawless', values: counts(pulls.filter((p) => peers(p)[0]?.state === 'approved')) },
    { id: 'magnet', values: counts(given.map((r) => ({ login: r.author }))) }, { id: 'volunteer', values: counts(pulls.flatMap((p) => p.requests.filter((r) => r.login !== p.login))) },
    { id: 'buddies', values: buddies(given) }, { id: 'savior', values: counts(late) },
    { id: 'magnifier', values: values(people, (r) => (r.length < MIN_ITEMS ? null : round(mean(r, (x) => x.comments), 1))) }, { id: 'chatterbox', values: values(people, (r) => sum(r, (x) => x.comments)) },
    { id: 'warrior', values: values(byPerson(resistance(pulls)), (r) => most(r, (x) => x.run)) }, { id: 'narcissus', values: values(byPerson(own), (r) => sum(r, (x) => x.comments)) },
    { id: 'icecube', values: values(waited, (a) => round(mean(a, (x) => x.time))) }, { id: 'flash', lowest: true, values: values(waited, (a) => round(median(a.map((x) => x.time)))) },
    { id: 'dejavu', values: counts(issues.flatMap((i) => i.reopened.map((login) => ({ login })))) },
  ];
}
