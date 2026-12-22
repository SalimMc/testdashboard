/**
 * @file Board of the "Pull requests" section: one card per open pull request, in the column of its review state, with
 * the ones approved and merged during the current period, and who reviewed and merged what since it started.
 */

import { compactPull } from './items.js';
import { reviewEffort } from './review-effort.js';
import { readReviews } from './reviews.js';
import { unix } from './time.js';

/**
 * Identifies a pull request among those of a group.
 * @param {{repo?: string, number: number}} p - Pull request.
 * @returns {string} Key.
 */
export const pullKey = ({ repo, number }) => `${repo || ''}#${number}`;

/** Days without activity after which a pull request is stale. */
export const STALE_DAYS = 3;

/**
 * Latest state of each reviewer of a pull request, its author excluded. A comment never hides an earlier approval or
 * request for changes, and somebody asked again has to review again.
 * @param {{reviews: object[], requested: string[]}} details - From reviews.js.
 * @param {string} author - Login of the author.
 * @returns {{login: string, state: 'approved'|'changes'|'commented'|'requested'}[]} Reviewers.
 */
export function reviewersOf(details, author) {
  const states = new Map();
  for (const r of [...details.reviews].sort((a, b) => a.time - b.time)) {
    if (r.login !== author && !(r.state === 'commented' && states.has(r.login))) states.set(r.login, r.state);
  }
  for (const login of details.requested) if (login !== author) states.set(login, 'requested');
  return [...states].map(([login, state]) => ({ login, state }));
}

/**
 * Column of a pull request.
 * @param {boolean} draft - Whether it is a draft.
 * @param {{state: string}[]} reviewers - From reviewersOf().
 * @returns {'draft'|'review'|'changes'|'approved'} Column.
 */
export function columnOf(draft, reviewers) {
  if (draft) return 'draft';
  const has = (state) => reviewers.some((r) => r.state === state);
  return has('changes') ? 'changes' : has('approved') && !has('requested') ? 'approved' : 'review';
}

/**
 * Cards of one repository, with who reviewed and merged since a date.
 * @param {object} ctx - Repository context.
 * @param {number} since - Start of the current period, unix seconds.
 * @param {boolean} tagged - Whether the cards carry their repository (group dashboards).
 * @returns {Promise<{known: boolean, cards: object[], reviewed: object[], merged: object[], reviewers: [string, string[]][]}>} See readBoard().
 */
async function repoBoard(ctx, since, tagged) {
  const pulls = (await ctx.pulls()).filter((p) => !ctx.hidden(p.login));
  const { known, details } = await readReviews(ctx);
  const out = { known, cards: [], reviewed: [], merged: [], reviewers: [] };
  const repo = tagged ? ctx.repo : undefined;
  for (const p of pulls) {
    const d = details.get(p.number);
    const open = p.state === 'open';
    const mergedNow = p.merged_at && unix(p.merged_at) >= since;
    const reviewers = d ? reviewersOf(d, p.login) : [];
    if (d) {
      const about = { repo, author: p.login, add: d.add, del: d.del };
      const now = new Set(d.reviews.filter((r) => r.time >= since && r.login !== p.login).map((r) => r.login));
      for (const login of now) out.reviewed.push({ login, ...about, reviewers: [login] });
      if (mergedNow && p.login) out.merged.push({ n: p.number, login: p.login, ...about, reviewers: reviewers.map((r) => r.login) });
      out.reviewers.push([pullKey({ repo, number: p.number }), reviewers.map((r) => r.login)]);
    }
    const column = columnOf(Boolean(p.draft) && open, reviewers);
    if (!open && !(mergedNow && column === 'approved')) continue;
    out.cards.push({
      ...compactPull({ ...p, repo }), column, updated: p.updated_at, reviewers, checks: d?.checks || null,
      labels: (p.labels || []).slice(0, 4).map((l) => ({ name: l.name, color: l.color })),
      ...(d && { add: d.add, del: d.del, files: d.files, effort: reviewEffort(d.paths, d) }),
    });
  }
  return out;
}

/**
 * Reads the board of a repository or of a group.
 * @param {object} ctx - Repository or group context.
 * @param {number} now - Unix seconds.
 * @returns {Promise<{board: object, reviewers: Map<string, string[]>}>} The `board` of the section
 *   (scripts/analyzers/repo/pull-requests.js), and the reviewers of the pull requests that were read, by pullKey().
 */
export async function readBoard(ctx, now) {
  const since = ctx.period.start(now);
  const parts = await Promise.all((ctx.parts || [{ ctx }]).map((p) => repoBoard(p.ctx, since, Boolean(ctx.parts))));
  const all = (field) => parts.flatMap((p) => p[field]);
  const board = {
    since, staleDays: STALE_DAYS, reviewsKnown: parts.every((p) => p.known),
    cards: all('cards').sort((a, b) => unix(a.updated) - unix(b.updated)), // longest without activity first
    reviewed: all('reviewed'), merged: all('merged'),
  };
  return { board, reviewers: new Map(all('reviewers')) };
}
