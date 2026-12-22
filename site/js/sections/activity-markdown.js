/**
 * @file A week (or month) of the "Activity" section written in Markdown, to paste in a GitHub issue, a wiki or a
 * chat: totals, people, repositories, merged pull requests, solved issues and new screens, as tables. No DOM here.
 */

import { fmtDate, fmtSpan } from '../core/dates.js';
import { baseName, fmtNum } from '../core/format.js';
import { count, t } from '../core/i18n.js';
import { itemUrl } from '../core/links.js';

const BAR = 10;

/**
 * Writes a GitHub text inside Markdown: its own marks are shown as they are, and an "@name" notifies nobody.
 * @param {string} s - Text.
 * @returns {string} Markdown of one line.
 */
export const mdText = (s) => String(s).replace(/\s+/g, ' ').replace(/[\\`*_[\]<>|]/g, '\\$&').replace(/@(?=\w)/g, '@\u200B');

/**
 * A Markdown table.
 * @param {string[]} head - Headers; one ending with ":" is a column of numbers, aligned to the end.
 * @param {string[][]} rows - Cells.
 * @returns {string} Markdown.
 */
export function mdTable(head, rows) {
  const line = (cells) => `| ${cells.join(' | ')} |`;
  return [line(head.map((h) => h.replace(/:$/, ''))), line(head.map((h) => (h.endsWith(':') ? '---:' : '---'))), ...rows.map(line)].join('\n');
}

/**
 * A share drawn with blocks: "██████░░░░ 60%".
 * @param {number} n - Part.
 * @param {number} total - Whole.
 * @returns {string} Text.
 */
function share(n, total) {
  const part = total ? n / total : 0;
  const full = Math.round(part * BAR);
  return `${'█'.repeat(full)}${'░'.repeat(BAR - full)} ${Math.round(part * 100)}%`;
}

/**
 * Writes a period.
 * @param {object} p - Entry of data.periods (scripts/lib/period-details.js).
 * @param {{title: string, url: string, page: object, hasScreens: boolean}} about - Title and address of the dashboard, page
 *   context (people, target) and whether the project has screens.
 * @returns {string} Markdown.
 */
export function activityMarkdown(p, { title, url, page, hasScreens }) {
  const name = (login) => {
    const person = login && page.people[login];
    return person?.url ? `[${mdText(person.name || login)}](${person.url})` : mdText(login || t('unknown'));
  };
  const item = (x) => `[#${x.n}](${itemUrl(page, x)}) ${mdText(x.title)}`;
  const withRepo = (row, x) => (page.target.kind === 'group' ? [...row, mdText(x.repo ? baseName(x.repo) : '')] : row);
  const repoHead = page.target.kind === 'group' ? [t('Repository')] : [];
  const part = (heading, table) => `### ${heading}\n\n${table}`;
  const ranking = (head, rows, cell) => mdTable([head, `${t('Commits')}:`, t('Share')], rows.map(([key, n]) => [cell(key), fmtNum(n), share(n, p.commits)]));

  const totals = [[t('Commits'), fmtNum(p.commits)], [t('Lines changed'), `+${fmtNum(p.add)} −${fmtNum(p.del)}`], [t('PRs merged'), fmtNum(p.prsMerged)],
    [t('PRs opened'), fmtNum(p.prsOpened)], [t('Issues closed'), fmtNum(p.issuesSolved)], ...(hasScreens ? [[t('New screens'), fmtNum(p.screens.length)]] : [])];
  return [
    `## 📊 ${mdText(title)} · ${fmtSpan(p)}`,
    mdTable(totals.map(([label]) => `${label}:`), [totals.map(([, value]) => `**${value}**`)]),
    p.people.length && part(`👥 ${t('Who worked')}`, ranking(t('Person'), p.people, name)),
    p.repos.length > 1 && part(`📁 ${t('Where')}`, ranking(t('Repository'), p.repos, (r) => `[${mdText(baseName(r))}](https://github.com/${r})`)),
    p.merged.length && part(`✅ ${t('Merged')} (${fmtNum(p.prsMerged)})`,
      mdTable([t('Pull request'), ...repoHead, t('Author'), t('Date')], p.merged.map((x) => [...withRepo([item(x)], x), name(x.login), fmtDate(x.merged)]))),
    p.solved.length && part(`🐛 ${t('Issues closed')} (${fmtNum(p.issuesSolved)})`,
      mdTable([t('Issue'), ...repoHead, t('Assigned to')], p.solved.map((x) => [...withRepo([item(x)], x), x.people.map(name).join(', ') || '—']))),
    p.screens.length && part(`📱 ${t('New screens')} (${fmtNum(p.screens.length)})`,
      mdTable([t('Screen'), t('Feature'), ...repoHead], p.screens.map((x) => withRepo([mdText(x.key), mdText(x.feature)], x)))),
    !p.commits && !p.prsMerged && !p.issuesSolved && `_${t('Nothing happened.')}_`,
    `<sub>[${t('Open the dashboard')}](${url})${p.commits ? ` · ${count(p.commits, 'commit')}` : ''}</sub>`,
  ].filter(Boolean).join('\n\n');
}
