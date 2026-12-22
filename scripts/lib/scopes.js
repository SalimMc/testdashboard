/**
 * @file The same context seen through the filters of the page: one repository of a group, the person the dashboard is about, or
 * both. The sections made from commits run once per scope, because the page does not have the commits (docs/decisions.md, 29).
 */

import { once } from './context.js';
import { assigneesOf } from './items.js';
import { isTheirIssue } from '../../site/js/shared/item-rows.js';
import { viewKey } from '../../site/js/shared/views.js';

/**
 * A context with a part of its commits, pull requests and issues.
 * @param {object} ctx - Context everything else comes from.
 * @param {object} source - Context the lists come from.
 * @param {{commits?: Function, pulls?: Function, issues?: Function}} keep - Test of each list.
 * @returns {object} The context.
 */
function narrow(ctx, source, { commits, pulls = commits, issues = commits }) {
  const part = (name, test) => once(async () => (await source[name]()).filter(test));
  return { ...ctx, commits: part('commits', commits), pulls: part('pulls', pulls), issues: part('issues', issues) };
}

/**
 * Scopes of a context, the whole one excluded.
 * @param {object} ctx - Repository or group context; `owner`: login of the person the dashboard is about.
 * @returns {{key: string, ctx: object}[]} Contexts with their key (site/js/shared/views.js). `base` is the whole context of their
 *   repositories, `mine` says that only the work of the owner is in their lists.
 */
export function scopesOf(ctx) {
  const inGroup = ctx.parts?.length > 1 ? ctx.parts : [];
  const repos = inGroup.map((p) => ({ repo: p.repo, ctx: { ...narrow(p.ctx, ctx, { commits: (x) => x.repo === p.repo }), itemFacts: ctx.itemFacts, base: p.ctx } }));
  if (!ctx.owner) return repos.map((s) => ({ key: viewKey(s), ctx: s.ctx }));
  const { owner } = ctx;
  const theirs = (x) => x.login === owner;
  const own = [{ ctx }, ...repos].map((s) => ({
    repo: s.repo, mine: true,
    ctx: { ...narrow(s.ctx, s.ctx, { commits: theirs, issues: (i) => isTheirIssue({ login: i.login, people: assigneesOf(i, s.ctx.hidden) }, owner) }), base: s.ctx.base || ctx, mine: true },
  }));
  return [...repos, ...own].map((s) => ({ key: viewKey(s), ctx: s.ctx }));
}

/**
 * Runs a section on every scope that has something in it.
 * @param {object} ctx - Repository or group context.
 * @param {(scope: object) => Promise<object>} build - Builds the section of a context.
 * @returns {Promise<Record<string, object>>} `views` of the section: data per key.
 */
export async function buildViews(ctx, build) {
  const views = {};
  for (const { key, ctx: scope } of scopesOf(ctx)) {
    const lists = await Promise.all([scope.commits(), scope.pulls(), scope.issues()]);
    if (lists.some((list) => list.length)) views[key] = await build(scope);
  }
  return views;
}
