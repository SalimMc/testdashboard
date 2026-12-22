/**
 * @file "Contributions" section: the contribution calendar of the last year.
 *
 * With a token (always the case in GitHub Actions) the calendar comes from GraphQL, exactly as on the
 * GitHub profile (public contributions only). Without a token it falls back to the public events API,
 * which only covers the last 90 days and 300 events.
 *
 * Output:
 *   { source: "graphql"|"events", total, days: [[YYYY-MM-DD, count]],
 *     kinds: { commits, pullRequests, issues, reviews } | null, longestStreak, currentStreak }
 */

const QUERY = `query($login: String!) { user(login: $login) { contributionsCollection {
  totalCommitContributions totalPullRequestContributions totalIssueContributions totalPullRequestReviewContributions
  contributionCalendar { totalContributions weeks { contributionDays { date contributionCount } } } } } }`;

/**
 * Longest and current streaks of days with at least one contribution. The last day is not missing until it is over.
 * @param {[string, number][]} days - Days in chronological order.
 * @returns {{longest: number, current: number}} Streak lengths in days.
 */
export function streaks(days) {
  let longest = 0;
  let run = 0;
  for (const [, n] of days) {
    run = n > 0 ? run + 1 : 0;
    longest = Math.max(longest, run);
  }
  let current = 0;
  for (let i = days.length - (days.at(-1)?.[1] ? 1 : 2); i >= 0 && days[i][1] > 0; i--) current++;
  return { longest, current };
}

/**
 * Every day between the first and the last ones, with its count.
 * @param {Map<string, number>} counts - YYYY-MM-DD -> count.
 * @returns {[string, number][]} Days in order, 0 when nothing happened.
 */
export function daysBetween(counts) {
  if (!counts.size) return [];
  const sorted = [...counts.keys()].sort();
  const days = [];
  for (let t = Date.parse(sorted[0]); t <= Date.parse(sorted[sorted.length - 1]); t += 86400000) {
    const day = new Date(t).toISOString().slice(0, 10);
    days.push([day, counts.get(day) || 0]);
  }
  return days;
}

/**
 * Daily counts from public events (fallback without token).
 * @param {object[]} events - Items of GET /users/{login}/events/public.
 * @returns {[string, number][]} Every day from the oldest event to the newest, in order (0 when nothing happened).
 */
export function daysFromEvents(events) {
  const counts = new Map();
  for (const e of events) {
    const day = e.created_at.slice(0, 10);
    counts.set(day, (counts.get(day) || 0) + (e.type === 'PushEvent' ? e.payload?.size || 1 : 1));
  }
  return daysBetween(counts);
}

/**
 * Builds the contributions section.
 * @param {object} ctx - User context.
 * @returns {Promise<object>} The section data described above.
 */
export async function analyze(ctx) {
  if (ctx.gh.hasToken && ctx.user.type === 'User') {
    const data = await ctx.gh.graphql(QUERY, { login: ctx.login });
    const col = data.user.contributionsCollection;
    const days = col.contributionCalendar.weeks.flatMap((w) => w.contributionDays.map((d) => [d.date, d.contributionCount]));
    const s = streaks(days);
    return {
      source: 'graphql', total: col.contributionCalendar.totalContributions, days,
      kinds: { commits: col.totalCommitContributions, pullRequests: col.totalPullRequestContributions, issues: col.totalIssueContributions, reviews: col.totalPullRequestReviewContributions },
      longestStreak: s.longest, currentStreak: s.current,
    };
  }
  const events = await ctx.gh.rest(`/users/${ctx.login}/events/public?per_page=100`, { all: true, maxItems: 300 });
  const days = daysFromEvents(events);
  const s = streaks(days);
  return { source: 'events', total: days.reduce((n, d) => n + d[1], 0), days, kinds: null, longestStreak: s.longest, currentStreak: s.current };
}
